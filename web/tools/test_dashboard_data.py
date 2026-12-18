import importlib.util
import tempfile
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location("dashboard_data", Path(__file__).with_name("dashboard_data.py"))
module = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(module)


class DashboardDataTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old_data, self.old_db, self.old_pending = module.DATA, module.DB, module.PENDING_DIR
        module.DATA = Path(self.tmp.name) / "data"
        module.DATA.mkdir()
        module.DB = Path(self.tmp.name) / "db.sqlite"
        module.PENDING_DIR = Path(self.tmp.name) / "pending"

    def tearDown(self):
        module.DATA, module.DB, module.PENDING_DIR = self.old_data, self.old_db, self.old_pending
        self.tmp.cleanup()

    def write(self, name, body):
        (module.DATA / name).write_text(body, encoding="utf8")

    def test_instagram_field_quarantine_and_currency_separation(self):
        self.write(
            "Meta_Ads_Anonymized_EN.csv",
            "Day,Currency,Amount Spent (BRL),Impressions,Reach,Link Clicks,Purchases,Purchase Conversion Value\n"
            "2/10/2025,BRL,10,100,90,2,1,40\n",
        )
        self.write(
            "data_instagram.csv",
            "Date,Profile Visits,Views,Reach,Content Interactions,Instagram Link Clicks\n"
            "2025-02-10,30,40,50,-1,20\n"
            "2025-02-11,30,40,50,10,20\n"
            "bad-date,30,40,50,10,20\n",
        )
        self.write(
            "Hotmart_Sales_Anonymized_EN.csv",
            "Sale Date,Settlement Currency,Amount Received by Producer,Status\n"
            "10/02/2025 01:02:03,USD,8,Completed\n"
            "11/02/2025 09:30,BRL,355.13,Completed\n",
        )
        module.run_import()
        result = module.query_summary("2025-02-01", "2025-02-28")
        self.assertTrue(result["available"])
        ig_audit = next(x for x in result["imports"] if x["source"] == "instagram")
        self.assertEqual(ig_audit["accepted_rows"], 2)
        self.assertEqual(ig_audit["quarantined_fields"], 1)
        self.assertEqual(ig_audit["rejected_rows"], 1)
        ig_sum = next(x for x in result["by_source"] if x["source"] == "instagram")
        self.assertEqual(ig_sum["profile_visits"], 60)
        self.assertEqual(ig_sum["link_clicks"], 40)
        self.assertEqual(ig_sum["interactions"], 10)
        self.assertEqual(
            {(x["source"], x["currency"]) for x in result["by_source"]},
            {("meta", "BRL"), ("instagram", None), ("hotmart_sales", "USD"), ("hotmart_sales", "BRL")},
        )

    def test_no_import_is_explicitly_unavailable(self):
        self.assertFalse(module.query_summary(None, None)["available"])

    def test_minute_timestamps_and_status_tracking(self):
        self.write(
            "Hotmart_Sales_Anonymized_EN.csv",
            "Sale Date,Settlement Currency,Amount Received by Producer,Status\n"
            "10/02/2025 01:02:03,BRL,100,Completed\n"
            "10/02/2025 09:30,BRL,250,Completed\n"
            "10/02/2025 10:15,BRL,80,Overdue\n"
            "10/02/2025 11:00,BRL,50,Refunded\n"
            "not-a-date,BRL,8,Completed\n",
        )
        module.run_import()
        summary = module.query_summary(None, None)
        audit = next(x for x in summary["imports"] if x["source"] == "hotmart_sales")
        self.assertEqual((audit["accepted_rows"], audit["excluded_rows"], audit["rejected_rows"]), (2, 2, 1))
        hm_brl = next(x for x in summary["by_source"] if x["source"] == "hotmart_sales" and x["currency"] == "BRL")
        self.assertEqual(hm_brl["revenue"], 350)
        self.assertEqual(hm_brl["purchases"], 2)
        self.assertTrue(any(s["status"] == "overdue" and s["amount"] == 80 for s in summary["hotmart_statuses"]))
        self.assertTrue(any(h["hour"] == 9 and h["count"] == 1 for h in summary["hotmart_hourly_heatmap"]))
        self.assertFalse(module.query_summary("2030-01-01", "2030-01-02")["has_data"])

    def test_reach_is_not_aggregated(self):
        self.write(
            "data_instagram.csv",
            "Date,Profile Visits,Views,Reach,Content Interactions,Instagram Link Clicks\n"
            "2025-02-10,3,4,5,1,2\n2025-02-11,3,4,7,1,2\n",
        )
        module.run_import()
        row = next(x for x in module.query_summary(None, None)["by_source"] if x["source"] == "instagram")
        self.assertNotIn("reach", row)

    def test_meta_reach_is_not_emitted_in_daily_trends(self):
        self.write(
            "Meta_Ads_Anonymized_EN.csv",
            "Day,Currency,Amount Spent (BRL),Impressions,Reach,Link Clicks,Purchases,Purchase Conversion Value\n"
            "2/10/2025,BRL,10,100,90,2,1,40\n2/10/2025,BRL,0,0,0,0,1,40\n",
        )
        module.run_import()
        trend = module.query_summary(None, None)["trends"][0]
        self.assertNotIn("reach", trend)
        self.assertEqual(trend["zero_spend_purchases"], 1)

    def test_upload_preview_shrink_warning_confirm_and_cancel(self):
        self.write(
            "data_instagram.csv",
            "Date,Profile Visits,Views,Reach,Content Interactions,Instagram Link Clicks\n"
            "2025-02-01,10,20,30,5,1\n2025-02-02,10,20,30,5,1\n2025-02-03,10,20,30,5,1\n",
        )
        module.run_import()
        short_csv = (
            b"Date,Profile Visits,Views,Reach,Content Interactions,Instagram Link Clicks\n"
            b"2025-02-02,99,20,30,5,1\n"
        )
        preview = module.stage_upload_preview("instagram", "short.csv", short_csv)
        self.assertIsNotNone(preview["shrink_warning"])
        self.assertTrue(module.cancel_upload(preview["upload_id"]))
        with self.assertRaises(FileNotFoundError):
            module.confirm_upload(preview["upload_id"], preview["sha256"])

        preview2 = module.stage_upload_preview("instagram", "short.csv", short_csv)
        committed = module.confirm_upload(preview2["upload_id"], preview2["sha256"])
        self.assertEqual(committed["accepted_rows"], 1)
        with self.assertRaises(FileNotFoundError):
            module.confirm_upload(preview2["upload_id"], preview2["sha256"])


if __name__ == "__main__":
    unittest.main()
