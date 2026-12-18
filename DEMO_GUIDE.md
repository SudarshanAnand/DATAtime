# 5-Minute Examiner & Viva Demo Guide

**Live Demo:** https://app.datatime.workers.dev

No passphrase is required to review the live dashboard. Click **Examiner Preview (Read-Only)** on the entry gate to inspect all metrics, charts, ML model cards, and reports safely.

---

## Step-by-Step Walkthrough

### 1. Enforced Accounting Walls (`/` Overview, ~1 min)
- Confirm the 4 headline KPIs remain strictly separated:
  - **Meta Ad Spend (BRL):** `R$372,942.93` (attributed value `R$899,829.07`, `2.41x` ROAS)
  - **Hotmart Settled (BRL):** `R$1,479,525.56` across `6,373` completed sales
  - **Hotmart Settled (USD):** `$2,959.07` across `60` completed sales
  - **Instagram Organic Traffic:** `780,003` profile visits (`182,752` bio link clicks; Reach shown strictly unaggregated)
- Click **Inspect quarantine SQL** or any KPI lineage link to inspect the exact SQLite/D1 query and guardrail.
- Try changing currency preferences or opening `/presentation/`: Examiner Preview stays strictly read-only and hides the internal team deck.

### 2. Data Enrichment & Risk Intelligence (`/insights/`, ~1 min)
- **Hotmart Checkout Waterfall & Recovery:** `3,442` non-completed BRL attempts (`R$608,091.86`), kept separate from settled revenue (`1,718` Overdue worth `R$91,919.39`).
- **Pareto / Gini Concentration:** Gini `0.655`; `30.2%` of active days drive `80%` of settled BRL.
- **Zero-Spend Meta Lag Evidence:** `186` lagged purchases (`R$53,755.96`) on `R$0` same-day spend rows.
- **Brazil 2025 Calendar Overlay:** compares 5th-business-day paydays against national holidays and normal days.

### 3. Pure-Python ML Lab & Reproducibility (`/advisors/`, ~1.5 min)
- Inspect the 5 local statistical/ML engines and open each collapsible **Model Card** for equations, validation scores, and limitations:
  1. **14-Day Seasonal Holt Forecast** (walk-forward MAE `R$11,021.94`, `9.8%` lower error vs naive baseline)
  2. **K-Means (k=4) + 2D PCA Regimes** (Silhouette `0.486`, `86.3%` variance explained)
  3. **Meta Adstock Carryover + Hill Saturation** (3-fold CV RMSE `R$8,330.83`, in-sample R2 `0.187`)
  4. **Robust MAD Anomaly Detector** (`|Z| >= 3.5`, `10` outlier days flagged)
  5. **Empirical Bayes Overdue Recovery Pool** (`R$91.9k` pool, `R$16,709.55` expected lift)
- Click **Forecast CSV** or **Clusters CSV** at the top of the ML Lab panel to verify every forecast interval and PCA cluster assignment in Excel or Python.
- Switch to the **Read-Only MCP Sandbox** tab and run any of the 5 allowlisted tools.

### 4. Hygiene & SHA-256 Provenance (`/activity/` & `/reports/`, ~1 min)
- Review the 365-day coverage strip (`2025-01-01` to `2025-12-31`), validation health rings, field-level quarantine records (negative Instagram Content Interactions), and SHA-256 import hashes.
- Open the floating **Grounded Dataset Analyst** button (bottom-right), say `"Hello"`, then ask `"Compare Brazil paydays vs holidays"` or `"Explain Pareto revenue concentration"` to inspect Okapi BM25 retrieval scores and action pills.
- Download sanitized CSV/JSON exports from `/reports/` (`Summary CSV`, `Daily CSV`, `Hygiene CSV`, `Briefing JSON`).

---

## Local Full-Pipeline Mode (Optional)
Full 84k-row CSV uploads run locally (Cloudflare Free Workers limit memory to `128 MB`, so cloud imports return `HTTP 501` by design):

```powershell
cd web
npm run data:import
npm run data:serve
npm run build
npm run start
```
