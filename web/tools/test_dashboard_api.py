"""Integration checks for FastAPI endpoints, team authentication, local ML, and staging."""

import csv
import io
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from tools import dashboard_auth, dashboard_data
from tools.dashboard_api import app


class DashboardApiTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.old_data, self.old_db, self.old_pending, self.old_acct = (
            dashboard_data.DATA,
            dashboard_data.DB,
            dashboard_data.PENDING_DIR,
            dashboard_auth.ACCOUNT_DB,
        )
        dashboard_data.DATA = Path(self.temp.name) / "data"
        dashboard_data.DATA.mkdir()
        dashboard_data.DB = Path(self.temp.name) / "dashboard.sqlite"
        dashboard_data.PENDING_DIR = Path(self.temp.name) / "pending"
        dashboard_auth.ACCOUNT_DB = Path(self.temp.name) / "account.sqlite"
        dashboard_auth._FAILED_ATTEMPTS.clear()

        (dashboard_data.DATA / "Meta_Ads_Anonymized_EN.csv").write_text(
            "Day,Currency,Amount Spent (BRL),Impressions,Reach,Link Clicks,Purchases,Purchase Conversion Value\n"
            "2/10/2025,BRL,10,100,90,2,1,40\n"
            "5/10/2025,BRL,500,1000,900,40,0,0\n",
            encoding="utf-8",
        )
        (dashboard_data.DATA / "data_instagram.csv").write_text(
            "Date,Profile Visits,Views,Reach,Content Interactions,Instagram Link Clicks\n"
            "2025-02-10,30,40,50,-1,20\n",
            encoding="utf-8",
        )
        (dashboard_data.DATA / "Hotmart_Sales_Anonymized_EN.csv").write_text(
            "Sale Date,Settlement Currency,Amount Received by Producer,Status\n"
            "10/02/2025 01:02:03,BRL,355.13,Completed\n"
            "10/02/2025 09:30,BRL,88.70,Overdue\n"
            "10/02/2025 10:15,USD,49.00,Completed\n",
            encoding="utf-8",
        )
        dashboard_data.run_import()
        self.client = TestClient(app)

    def tearDown(self):
        dashboard_data.DATA, dashboard_data.DB, dashboard_data.PENDING_DIR, dashboard_auth.ACCOUNT_DB = (
            self.old_data,
            self.old_db,
            self.old_pending,
            self.old_acct,
        )
        dashboard_auth._FAILED_ATTEMPTS.clear()
        self.temp.cleanup()

    def test_summary_lineage_and_openapi(self):
        response = self.client.get("/api/summary?start=2025-02-01&end=2025-02-28")
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["has_data"])
        self.assertEqual(next(row for row in payload["by_source"] if row["source"] == "meta")["revenue"], 40)
        self.assertEqual(next(row for row in payload["imports"] if row["source"] == "hotmart_sales")["excluded_rows"], 1)
        paths = self.client.get("/openapi.json").json()["paths"]
        self.assertIn("/api/ml/insights", paths)
        self.assertIn("/api/lineage", paths)
        self.assertEqual(self.client.get("/api/lineage").status_code, 200)

    def test_export_hygiene_and_briefing(self):
        response = self.client.get("/api/export.csv?start=2025-02-01&end=2025-02-28")
        self.assertEqual(response.status_code, 200)
        rows = list(csv.DictReader(io.StringIO(response.text)))
        self.assertEqual(len(rows), 4)
        self.assertNotIn("Customer Email", rows[0])

        hygiene = self.client.get("/api/rejection-report.csv")
        self.assertEqual(hygiene.status_code, 200)
        hygiene_rows = list(csv.DictReader(io.StringIO(hygiene.text)))
        self.assertTrue(any(r["rule_code"] == "IG_NEGATIVE_INTERACTIONS" for r in hygiene_rows))

        briefing = self.client.get("/api/briefing.json")
        self.assertEqual(briefing.status_code, 200)
        self.assertEqual(briefing.json()["schema_version"], "datatime.briefing.v3")
        self.assertEqual(self.client.get("/api/summary?start=2025-03-01&end=2025-02-01").status_code, 422)

        ml_fc = self.client.get("/api/ml/reproducibility.csv?kind=forecast")
        self.assertEqual(ml_fc.status_code, 200)
        self.assertIn("segment,actual_brl,predicted_brl", ml_fc.text)
        ml_cl = self.client.get("/api/ml/reproducibility.csv?kind=clusters")
        self.assertEqual(ml_cl.status_code, 200)
        self.assertIn("cluster_id,cluster_name,pc1,pc2", ml_cl.text)
        self.assertEqual(self.client.get("/api/ml/reproducibility.csv?kind=invalid").status_code, 422)

    def test_team_auth_boundaries_switch_and_preferences(self):
        # Unauthenticated mutation rejected with 401
        self.assertEqual(self.client.put("/api/preferences", json={"currency": "USD"}).status_code, 401)

        # Examiner read-only session rejected with 403 on mutation
        ex = self.client.post("/api/auth/examiner")
        self.assertEqual(ex.status_code, 200)
        self.assertFalse(ex.json()["user"]["can_import"])
        self.assertEqual(self.client.put("/api/preferences", json={"currency": "USD"}).status_code, 403)
        self.client.post("/api/auth/logout")

        # Setup shared team passphrase & sign in as Victor
        setup = self.client.post("/api/auth/setup", json={"username": "victor", "password": "team-secret"})
        self.assertEqual(setup.status_code, 200)
        self.assertEqual(setup.json()["user"]["bits_id"], "2023EB03277")
        # Duplicate setup rejected
        self.assertEqual(self.client.post("/api/auth/setup", json={"username": "victor", "password": "other"}).status_code, 409)

        # Switch active teammate to Sudarshan
        sw = self.client.post("/api/auth/switch", json={"username": "sudarshan"})
        self.assertEqual(sw.status_code, 200)
        self.assertEqual(sw.json()["user"]["bits_id"], "2023EBCS094")

        pref_put = self.client.put("/api/preferences", json={"currency": "USD"})
        self.assertEqual(pref_put.status_code, 200)
        self.assertEqual(pref_put.json()["currency"], "USD")
        self.assertEqual(self.client.put("/api/preferences", json={"currency": "EUR"}).status_code, 422)

        # Logout revokes session
        self.assertEqual(self.client.post("/api/auth/logout").status_code, 204)
        self.assertEqual(self.client.put("/api/preferences", json={"currency": "BRL"}).status_code, 401)

    def test_enriched_hotmart_geo_and_unit_safety(self):
        # Write enriched Hotmart CSV with BRL + USD rows including FX conversion and dirty city
        (dashboard_data.DATA / "Hotmart_Sales_Anonymized_EN.csv").write_text(
            "Sale Date,Confirmation Date,Settlement Currency,Purchase Currency,Product Code,Affiliate Name,Status,Payment Type,Number of Installments,Coupon,Sold Product Price,Amount Received by Producer,Converted Amount Received by Producer,Converted Total Price,Estimated Coproducer Residual (BRL),Country,State,City,Neighborhood\n"
            "10/02/2025 10:00:00,10/02/2025 10:02:00,BRL,BRL,Course_A_CODE,Affiliate_0001,Completed,Pix,1,,500.00,300.00,,,157.00,Brazil,SP,São Paulo,Centro\n"
            "10/02/2025 11:00:00,10/02/2025 11:00:02,USD,EUR,Course_B_CODE,Affiliate_0001,Completed,Credit Card,1,,99.00,60.00,350.00,600.00,198.80,Portugal,PT,Lisboa,\n"
            "10/02/2025 12:00:00,,BRL,BRL,Course_A_CODE,Affiliate_0002,Overdue,Hotmart Installments,12,,300.00,180.00,,,93.40,Brazil,RJ,Rio de Janeiro,Tijuca\n",
            encoding="utf-8",
        )
        dashboard_data.run_import()
        flt = self.client.get("/api/hotmart/filter?recipient=combined&status=completed")
        self.assertEqual(flt.status_code, 200)
        by_cur = flt.json()["by_currency"]
        self.assertEqual(by_cur["BRL"]["display_value"], 457.00)
        # USD combined MUST use Converted Producer BRL (350) + Coprod BRL (198.80) = 548.80, NEVER USD 60 + 198.80
        self.assertEqual(by_cur["USD"]["display_value"], 548.80)
        self.assertEqual(by_cur["USD"]["display_currency"], "BRL")

        geo = self.client.get("/api/geography")
        self.assertEqual(geo.status_code, 200)
        self.assertTrue(geo.json()["available"])
        geo_csv = self.client.get("/api/geography.csv?currency=BRL&status=completed")
        self.assertEqual(geo_csv.status_code, 200)
        self.assertIn("Course_A_CODE", geo_csv.text)
        self.assertEqual(self.client.get("/api/hotmart/filter?recipient=bad").status_code, 422)

    def test_advisors_ask_and_mcp(self):
        adv = self.client.get("/api/advisors?roas_target=3.0")
        self.assertEqual(adv.status_code, 200)
        findings = adv.json()["findings"]
        self.assertTrue(any(f["id"] == "meta-zero-conversion-spend" for f in findings))

        ask = self.client.post("/api/ask", json={"question": "Why are Meta conversions 0 in May?"})
        self.assertEqual(ask.status_code, 200)
        self.assertIn("500.00", ask.json()["observation"])

        ask_scoped = self.client.post(
            "/api/ask",
            json={"question": "Why are Meta conversions 0 in May?", "start": "2025-02-01", "end": "2025-02-28"},
        )
        self.assertEqual(ask_scoped.status_code, 200)
        self.assertIn("500.00", ask_scoped.json()["observation"])

        self.assertEqual(self.client.post("/api/ask", json={"question": "hi", "start": "2025-05-01", "end": "2025-01-01"}).status_code, 422)
        greet = self.client.post("/api/ask", json={"question": "Hello!", "user_name": "Sudarshan"})
        self.assertEqual(greet.status_code, 200)
        self.assertEqual(greet.json()["retrieval_method"], "Greeting")
        self.assertIn("Sudarshan", greet.json()["observation"])
        self.assertTrue(len(greet.json()["actions"]) >= 1)

        enrich = self.client.get("/api/enrichment")
        self.assertEqual(enrich.status_code, 200)
        ej = enrich.json()
        self.assertTrue(ej["available"])
        self.assertIn("pareto_gini", ej)
        self.assertIn("launch_pulse", ej)
        self.assertIn("brazil_calendar", ej)
        self.assertIn("ig_views_breakpoint", ej)

        self.assertEqual(len(self.client.get("/api/mcp/tools").json()["tools"]), 5)
        mcp_res = self.client.post("/api/mcp/call", json={"tool": "get_funnel_dropoffs", "arguments": {}})
        self.assertEqual(mcp_res.status_code, 200)
        self.assertIn("hotmart_checkout_statuses", mcp_res.json()["result"])

    def test_authenticated_upload_stamps_teammate_actor(self):
        self.client.post("/api/auth/setup", json={"username": "sruti", "password": "team-secret"})
        csv_bytes = (
            b"Date,Profile Visits,Views,Reach,Content Interactions,Instagram Link Clicks\n"
            b"2025-02-10,55,70,80,12,9\n"
        )
        preview = self.client.post(
            "/api/imports/preview",
            data={"source": "instagram"},
            files={"file": ("ig.csv", csv_bytes, "text/csv")},
        )
        self.assertEqual(preview.status_code, 200)
        meta = preview.json()
        confirm = self.client.post(
            "/api/imports/confirm",
            json={"upload_id": meta["upload_id"], "sha256": meta["sha256"]},
        )
        self.assertEqual(confirm.status_code, 200)
        self.assertEqual(confirm.json()["actor_name"], "Sruti Ranjan Samanta Roy")
        self.assertEqual(confirm.json()["actor_roll"], "2023EB03024")
        # Double confirm rejected
        self.assertEqual(
            self.client.post(
                "/api/imports/confirm",
                json={"upload_id": meta["upload_id"], "sha256": meta["sha256"]},
            ).status_code,
            409,
        )


if __name__ == "__main__":
    unittest.main()
