import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from tools import dashboard_data, dashboard_ml


class DashboardMlTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old_data, self.old_db = dashboard_data.DATA, dashboard_data.DB
        dashboard_data.DATA = Path(self.tmp.name) / "data"
        dashboard_data.DATA.mkdir()
        dashboard_data.DB = Path(self.tmp.name) / "dashboard.sqlite"

        start = date(2025, 1, 1)
        meta_lines = ["Day,Currency,Amount Spent (BRL),Impressions,Reach,Link Clicks,Purchases,Purchase Conversion Value"]
        ig_lines = ["Date,Profile Visits,Views,Reach,Content Interactions,Instagram Link Clicks"]
        hm_lines = ["Sale Date,Settlement Currency,Amount Received by Producer,Status"]

        for i in range(90):
            d = start + timedelta(days=i)
            spend = 2000.0 if i in (30, 31) else (400.0 if i % 7 == 0 else 150.0)
            purchases = 0 if i in (30, 31) else max(1, int(spend / 100))
            rev = 0.0 if i in (30, 31) else purchases * 320.0
            meta_lines.append(f"{d.month}/{d.day}/{d.year},BRL,{spend},10000,8000,120,{purchases},{rev}")
            ig_lines.append(f"{d.isoformat()},{800 + (i % 5) * 100},5000,20000,400,{90 + i % 20}")
            hm_amt = 1200.0 if i in (32, 33) else (500.0 if d.weekday() == 0 else 220.0)
            hm_lines.append(f"{d.strftime('%d/%m/%Y')} 10:15,BRL,{hm_amt},Completed")
            if i % 4 == 0:
                hm_lines.append(f"{d.strftime('%d/%m/%Y')} 14:30,BRL,95.0,Overdue")

        (dashboard_data.DATA / "Meta_Ads_Anonymized_EN.csv").write_text("\n".join(meta_lines) + "\n", encoding="utf-8")
        (dashboard_data.DATA / "data_instagram.csv").write_text("\n".join(ig_lines) + "\n", encoding="utf-8")
        (dashboard_data.DATA / "Hotmart_Sales_Anonymized_EN.csv").write_text("\n".join(hm_lines) + "\n", encoding="utf-8")
        dashboard_data.run_import()

    def tearDown(self):
        dashboard_data.DATA, dashboard_data.DB = self.old_data, self.old_db
        self.tmp.cleanup()

    def test_ml_suite_models_execute_and_validate(self):
        res = dashboard_ml.compute_ml_suite(None, None)
        self.assertTrue(res["available"])
        self.assertEqual(res["observations"], 90)
        self.assertTrue(res["adstock_ridge"]["available"])
        self.assertEqual(len(res["adstock_ridge"]["saturation_curve"]), 7)
        self.assertTrue(res["mad_anomalies"]["available"])
        self.assertTrue(any(a["signal"] == "Zero-Conversion Spend Spike" for a in res["mad_anomalies"]["anomalies"]))
        self.assertTrue(res["kmeans_pca"]["available"])
        self.assertEqual(len(res["kmeans_pca"]["clusters"]), 4)
        self.assertEqual(len(res["kmeans_pca"]["points"]), 90)
        self.assertTrue(res["holt_forecast"]["available"])
        self.assertEqual(len(res["holt_forecast"]["forecast"]), 14)
        self.assertTrue(res["recovery_scoring"]["available"])


if __name__ == "__main__":
    unittest.main()
