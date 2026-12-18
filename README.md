# DATAtime: Omnichannel Marketing & Revenue Analytics

[![Live Demo](https://img.shields.io/badge/Live_Demo-app.datatime.workers.dev-7C3AED?style=flat-square)](https://app.datatime.workers.dev)
[![CI](https://github.com/SudarshanAnand/DATAtime/actions/workflows/ci.yml/badge.svg)](https://github.com/SudarshanAnand/DATAtime/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-D4F84F?style=flat-square&labelColor=1D1F38)](LICENSE)

**BSc Computer Science & AI Final Capstone Project (Academic Year 2026-2027)**  
**Birla Institute of Technology & Science (BITS), Pilani**

> **Live Demo:** **[https://app.datatime.workers.dev](https://app.datatime.workers.dev)**  
> Click **Examiner Preview (Read-Only)** on the entry gate to explore all views, ML model cards, CSV downloads, and the grounded analyst with no passphrase required. See [DEMO_GUIDE.md](DEMO_GUIDE.md) for a 5-minute walkthrough.

DATAtime is a privacy-first analytical workspace that transforms raw **Meta Ads**, **Instagram Organic**, and **Hotmart Sales** CSV exports into audited daily metrics, explainable pure-Python machine learning models, enriched launch and checkout analytics, and role-separated team access with zero paid external AI APIs.

---

## Project Team

| Member | BITS ID | Role |
|---|---|---|
| **Victor Goncalves De Antoni** | `2023EB03277` | Data & Pipeline Lead |
| **Sruti Ranjan Samanta Roy** | `2023EB03024` | Backend & QA Lead |
| **Sudarshan** | `2023EBCS094` | Frontend, AI & Architecture Lead |

**Supervisor / Batch Monitor:** Prof. Vamsi Bandi

---

## Dashboard Preview

| Geographic Sales Analysis (MapLibre GL + Positron) | Revenue Density Heatmap (WebGL) |
|---|---|
| ![DATAtime Geography Bubbles](screenshots/geography-bubbles.png) | ![DATAtime Geography Heatmap](screenshots/geography-heatmap.png) |

| São Paulo Drilldown & Real State Borders | Per-Capita Demand Index (IBGE 2022 Census) |
|---|---|
| ![Sao Paulo Zoom](screenshots/geography-sp-zoom.png) | ![Per-Capita State Index](screenshots/geography-percapita.png) |

| Overview (Hotmart Slice Filters & Currency Walls) | Geography Hygiene & IBGE Match Audit (`96.9%`) |
|---|---|
| ![DATAtime Overview](screenshots/01-overview.png) | ![Activity Geo Hygiene](screenshots/activity-geo-audit.png) |

| Insights (Waterfall, Heatmap & Enrichment Suite) | Local AI & ML Lab (`/advisors`) |
|---|---|
| ![DATAtime Insights Enriched](screenshots/insights-enriched.png) | ![Local ML Lab](screenshots/04-advisors.png) |

| Team Auth Gate & Examiner Mode | Conversational Grounded Analyst |
|---|---|
| ![Team Auth Gate](screenshots/00-team-auth-gate.png) | ![Chatbot Greeting](screenshots/chatbot-greeting.png) |

---

## Why DATAtime Exists (Enforced Accounting Rules)

Combining digital marketing exports inside spreadsheets silently creates misleading KPIs. DATAtime enforces these rules inside Python validation and SQLite queries before any chart renders:

1. **Meta attributed value is never added to Hotmart bank receipts:** `Meta Purchase Conversion Value` (BRL pixel attribution) and Hotmart `Amount Received by Producer` (settled cash) come from separate systems with no shared customer ID.
2. **Currencies are never summed together:** Hotmart BRL (`R$1,479,525.56`) and USD (`$2,959.07`) remain strictly separated. Meta Ads exports are BRL-only; FX exploration lives inside an explicitly labelled *Modelled Sandbox*.
3. **Daily Reach is never summed across days or ad rows:** People see content multiple times across days, so Instagram Reach displays single-day observations only (`92,613` on `2025-12-31`).
4. **No PII enters SQLite:** Customer names, emails, phone numbers, and transaction IDs are never stored in `dashboard.sqlite`.
5. **Spreadsheet formula injection is neutralized on CSV exports.**

---

## System Architecture

```text
Approved CSV Exports (Meta Ads, Instagram, Hotmart)
        |
        v
Python Validation & Aggregation (web/tools/dashboard_data.py)
  - Second & minute timestamp parsing (DD/MM/YYYY HH:MM[:SS])
  - Field-level quarantine for negative Instagram Content Interactions
  - Staged SHA-256 uploads with coverage shrink warnings
        |
        +------------------------------+
        v                              v
dashboard.sqlite                 account.sqlite
(Daily aggregates, ML cache,     (Salted scrypt team credentials,
 enrichments, audit trail)        HttpOnly session cookies, roles)
        |                              |
        +--------------+---------------+
                       v
        FastAPI Service (127.0.0.1:8787 / Cloudflare Workers + D1, 30 routes)
          - Typed summaries, lineage X-Ray, enrichment, geography & slice filters
          - Pure-Python ML suite (Holt, K-Means+PCA, Adstock, MAD, Bayes, Chi-square lift)
          - Conversational Okapi BM25 analyst + 5 read-only MCP tools
                       |
                       v
        Next.js 16 App Router UI (Port 3000 / Cloudflare Assets)
          - React 19, TypeScript 7, Tailwind CSS 4, Motion, MapLibre GL JS
          - 7 interactive views + Ctrl+K 5-stop Viva Tour + 13-slide team deck
```

---

## Verified 2025 Dataset Summary

All metrics below are reproduced directly by `npm run data:import` using the anonymized demo CSVs included in `web/data/`.

| Source | Accepted Rows | Excluded / Quarantined | Rejected | Key Verified Totals | Date Range |
|---|---:|---:|---:|---|---|
| **Meta Ads** (`Meta_Ads_Anonymized_EN.csv`) | `83,959` | `0` | `0` | Spend `R$372,942.93`, Impressions `23,405,944`, Link Clicks `213,183`, Purchases `2,754`, Attributed Value `R$899,829.07` (`2.41x` ROAS) | `2025-01-12` to `2025-12-31` |
| **Hotmart Sales** (`Hotmart_Sales_Anonymized_EN.csv`) | `6,433` completed | `3,459` non-completed tracked separately | `0` | BRL: `6,373` sales (`R$1,479,525.56`); USD: `60` sales (`$2,959.07`) | `2025-01-01` to `2025-12-31` |
| **Instagram Organic** (`data_instagram.csv`) | `365` days | `190` field-quarantined (`Content Interactions` nulled) | `0` | Visits `780,003`, Link Clicks `182,752`, Views `29,396,708` (active from `2025-06-14`), Latest Reach `92,613` (`2025-12-31`) | `2025-01-01` to `2025-12-31` |

### Progress From September Prototype to Final Build

| Area | September Baseline | Final Submission | Impact |
|---|---|---|---|
| Hotmart completed rows | `3,555` (`2,878` rejected) | `6,433` (`0` rejected) | `+2,878` real sales recovered via minute-timestamp parsing |
| Instagram accepted days | `175` (`190` days dropped) | `365` (`190` field-quarantined) | `+190` days saved with `780k` visits preserved |
| Authentication & roles | Static `DA` badge | Salted `scrypt` login + Examiner mode | Team-attributed imports + read-only evaluation |
| Local AI & ML | Static concept page | 4 ML models + BM25 analyst + 5 MCP tools | Zero paid cloud APIs |
| Automated tests | `7` Python tests | `16` Python unit tests + headless Chrome E2E | Auth, pipeline, geo/USD unit safety, ML, and API coverage |
| FastAPI surface | `3` read-only routes | `30` typed endpoints | Auth, Geo, Slice Filters, ML, lineage, enrichment, staging, exports |

---

## Application Views (7 Routes)

- **Overview (`/`):** Separate Hotmart BRL/USD and Instagram traffic cards, multi-dimension **Hotmart Slice Filters** (Producer vs. Estimated Coproducer, all 7 products, 2 affiliates, all statuses with strict BRL vs. USD unit safety), Meta attributed ROAS (`2.41x`) vs. Macro MER (`3.97x`), quarterly allocation, 12-month cross-source macro table, Attribution & FX Reality Sandbox, and one-click **SQL Lineage X-Ray** links.
- **Geographic Sales Analysis (`/geography`):** Production **MapLibre GL JS** map powered by free **OpenFreeMap Positron** vector tiles (with automatic offline **IBGE + Natural Earth GeoJSON** fallback), exact coordinates for `789` IBGE-verified Brazilian cities (`96.9%` direct match from `kelvins/municipios-brasileiros`), **Bubbles / WebGL Heatmap** toggle, floating bubble-anchored tooltips, numbered ranking panel with smooth `flyTo()` zoom, live monthly date slicing, `k>=5` masked neighborhood dropdown, plus 4 deep-dive tabs:
  - **Per-Capita & States:** IBGE 2022 Census demand index revealing **DF leads at `104.4` sales / 1M residents (`3.33x` Brazil average of `31.4`)**.
  - **Product Lift & AI:** Chi-square affinity matrix (`chi2 = 80.4, df=21, p < 0.001`: `BA -> Course B 1.75x`, `RJ -> Upgrade 1.53x`, `DF -> Course B 1.51x`, `RS -> Reading Club 02 1.24x`) framed honestly as Hotmart-grounded hypotheses (Meta Ads lacks regional columns).
  - **Payment & Latency:** `Hotmart Installments 50.6% overdue (R$36,142.86)` and `Bank Slip 5,299 min (~3.7d)` median confirm vs. `Card 0.02 min` and `Pix 2.0 min`.
  - **Bundles & FX:** `591` same-day `Course A + Reading Club 02` pairs (computed in memory before dropping buyer tokens) plus 10 isolated international purchase currencies.
- **Insights (`/insights`):** Unit economics, Meta daily performance chart (7d/14d/30d), Hotmart BRL/USD checkout status waterfall (`R$608,091.86` non-completed BRL pool), ticket-tier Pareto (`Core Offer R$200 to R$399` = `50.1%` volume, `75.0%` revenue), 7x24 checkout cadence heatmap (`Mon 10:00` leads volume, `Tue 19:00` leads revenue), plus the **6-card Data Enrichment Suite**:
  - **Pareto / Gini Concentration Curve:** `Gini 0.655`; `102` of `338` active days (`30.2%`) generate `80%` of settled BRL.
  - **Modelled What-If Simulator:** Interactive overdue recovery and peak-window spend-shift planning sliders (clearly labelled *Not Audited Totals*).
  - **Intraday Launch Pulse:** Switchable hourly bursts for top 5 revenue days with peak 15-minute window stats (`2025-06-09`: `616` orders, `R$107,450.48`, peak `23:45 to 23:59` with `25` sales).
  - **Monthly Checkout Risk Trend:** 12-month stacked bars splitting `Overdue %` vs `Canceled / Refunded / Chargeback %` vs `Expired %`.
  - **Zero-Spend Meta Lag Evidence & IG Views Breakpoint:** `3,930` Meta rows with `R$0` spend still yielded `186` lagged purchases (`R$53,755.96`), and `217` Instagram days report `Views = 0` before `2025-06-14` (`148` active days follow, peak `413,130` on `2025-11-18`).
  - **Brazil 2025 Calendar Overlay:** Compares 5th-business-day paydays (`12` days, avg `R$3,666.02`), national holidays (avg `R$2,554.03`), and regular days (avg `R$4,439.06`) alongside a 15-event holiday/retail table.
- **Activity & Data Hygiene (`/activity`):** 365-day completeness EKG strip, validation yield rings, SHA-256 import audit entries stamped with teammate `actor_name` and `actor_roll`, sanitized issue table, and Hygiene CSV download.
- **Local ML Lab, Advisors & MCP (`/advisors`):** Tabbed workspace with pure-Python ML visualizations, collapsible academic Model Cards, live threshold diagnostic rules, and a 5-tool read-only MCP sandbox.
- **Audited Reports (`/reports`):** Paginated timeline browser, monthly sales trajectory chart, source performance ledger, and privacy-safe CSV / JSON briefing downloads.
- **Capstone Presentation Deck (`/presentation`, Team Only):** Interactive 13-slide presentation panel featuring a high-resolution real South America + Brazil preview on Slide 8, keyboard shortcuts (`Arrow Left/Right`, `Space`, `N` notes, `G` grid, `F` fullscreen), full-size screenshot zoom lightbox, and landscape PDF printing. Hidden and blocked for `examiner` sessions.

### Global Interactive Features
- **Conversational Grounded Analyst (Floating Bot):** Personalized time-of-day greeting addressing the signed-in user, natural small-talk intents (`hi`, `hello`, `who are you`, `thanks`, `bye`), multi-turn message thread, Okapi BM25 retrieval over live SQLite and ML passages (with optional local Ollama phrasing hook via `DATATIME_OLLAMA_MODEL`), dynamic follow-up chips, and one-click action buttons (`Open Insights`, `Open ML Lab`, `Filter Jun 2025`, `Inspect SQL Lineage`).
- **Command Palette & Viva Tour (`Ctrl+K`):** Keyboard-first jump menu across views, audit proofs, and dialogs.

---

## Local Explainable AI & ML Suite (`web/tools/dashboard_ml.py`)

Every model runs locally in pure Python with zero third-party ML APIs and caches results per SQLite database modification time.

| Model | Verified Result (2025 Full Dataset) | Key Disclosure |
|---|---|---|
| **Multiplicative Weekday-Seasonal Holt Forecast (14d)** | 28d Walk-Forward MAE `R$11,021.94` vs naive baseline `R$12,217.37` (`-9.8%` improvement) | Empirical 80% / 95% intervals widen around unscheduled launch surges |
| **K-Means (`k=4`) + 2D PCA Regimes** | Mean Silhouette `0.486`, 2D PCA variance `86.3%` (`[61.6%, 24.7%]`) | Log1p z-scaled daily regimes: Launch Surge (`145d`), Evergreen (`157d`), Warm-Up (`38d`), Off-Cycle (`25d`) |
| **Adstock Carryover + Distributed-Lag Ridge (3-fold CV)** | CV RMSE `R$8,330.83` (`-0.6%` vs baseline), In-Sample `R² 0.187` | Low `R²` honestly reflects missing email/launch calendar inputs outside daily spend |
| **Modified Z-Score (MAD) Anomaly Detector** | `10` outlier days flagged (`|Z| >= 3.5`, e.g., `2025-06-09` Mod Z `64.8`) | Robust to heavy-tailed launch spikes compared with mean/std z-scores |
| **Empirical Bayes Overdue Recovery Scoring** | `R$16,709.55` total expected lift across `R$91,919.39` overdue pool | Beta-Binomial shrinkage across ticket tiers; overdue rows stay excluded from settled totals |

---

## FastAPI Contract (25 Endpoints)

Interactive OpenAPI docs run at `http://127.0.0.1:8787/docs`.

- **Health & Meta:** `GET /api/health`
- **Team Authentication:** `GET /api/auth/session`, `POST /api/auth/setup`, `POST /api/auth/login`, `POST /api/auth/examiner`, `POST /api/auth/switch`, `POST /api/auth/change-password`, `POST /api/auth/logout`
- **Analytics, ML & Lineage:** `GET /api/summary`, `GET /api/ml/insights`, `GET /api/lineage`, `GET /api/enrichment`, `GET /api/preferences`, `PUT /api/preferences` (team only)
- **Advisors, Chatbot & MCP:** `GET /api/advisors`, `POST /api/ask`, `GET /api/mcp/tools`, `POST /api/mcp/call`
- **Staged CSV Imports (team only):** `POST /api/imports/preview`, `POST /api/imports/confirm`, `DELETE /api/imports/{upload_id}`, `POST /api/imports/reset`
- **Exports:** `GET /api/export.csv`, `GET /api/rejection-report.csv`, `GET /api/briefing.json`

---

## Security & Role Separation

- **Salted `scrypt` Passwords:** Shared team passphrase is stored locally as a salted `scrypt` digest inside `.memory/dashboard/account.sqlite` (`n=16384, r=8, p=1`), never committed to Git and never hardcoded in source code.
- **Session Cookies & Brute-Force Protection:** `HttpOnly`, `SameSite=Lax` session cookies with persisted revocation (`sessions` table) and sliding-window `HTTP 429` throttling (`5` failed attempts per `60s`).
- **Role-Gated Writes:** `examiner` sessions inspect dashboards, ML Lab, Enrichment cards, and read-only MCP tools, while writes return `HTTP 403` and `/presentation` is hidden and blocked.
- **CSRF Origin Checks:** Mutations validate `Origin` against localhost or `DATATIME_PUBLIC_ORIGIN`.
- **Test Isolation:** `DATATIME_ACCOUNT_DB` lets tests use temporary SQLite auth files without touching real local credentials.

---

## Run Locally

Requirements: **Node.js 20.9+** and **Python 3.11+**.

### 1. Install dependencies & import the demo CSVs

```bash
cd web
npm ci
python -m venv .venv
```

Activate/install Python dependencies:

- **Windows PowerShell:**
  ```powershell
  .\.venv\Scripts\python.exe -m pip install -r requirements.txt
  npm run data:import
  ```
- **macOS / Linux:**
  ```bash
  .venv/bin/python -m pip install -r requirements.txt
  npm run data:import
  ```

### 2. Start the FastAPI backend and Next.js dashboard

Terminal 1 (API on `http://127.0.0.1:8787`):
```bash
cd web
npm run data:serve
```

Terminal 2 (Production UI on `http://localhost:3000`):
```bash
cd web
npm run build
npm run start
```

Open `http://localhost:3000`. On first launch, choose a shared team passphrase for **Victor**, **Sruti**, and **Sudarshan** (saved once locally in `.memory/dashboard/account.sqlite`), or click **Examiner Preview (Read-Only)** to explore without signing in.

*(Restart `npm run start` after every `npm run build` so served CSS/JS chunks stay in sync.)*

---

## Verification

```bash
cd web
# Windows: .\.venv\Scripts\python.exe -m unittest discover -s tools -p "test_*.py" -v
.venv/bin/python -m unittest discover -s tools -p "test_*.py" -v
npm run lint
npm run build
```

Latest verified results:
- **Python unit tests:** `15 / 15 passed` (auth, logout persistence, rate limiting, minute timestamps, field quarantine, staged upload shrink warning, ML suite, enrichment endpoint, chatbot greeting intent, CSV export hygiene, MCP tools).
- **TypeScript & Next.js build:** `tsc --noEmit` (`0` errors) and `next build` succeeded cleanly across all app routes.
- **Headless Chrome E2E (`1440x900`, `1280x900`, `390x844`):** Verified zero console errors, zero HTTP errors, zero runtime exceptions, zero horizontal overflow, Examiner read-only guards, team slide access, all 12 presentation slides, interactive ML Model Cards, and live chatbot greeting responses.

---

## Live Cloud Deployment (Cloudflare Python Workers + D1)

DATAtime runs **live at $0/month** on Cloudflare's Free tier inside [`cloudflare/`](cloudflare/):

- **URL:** [https://app.datatime.workers.dev](https://app.datatime.workers.dev) (Worker `app` on account subdomain `datatime.workers.dev`)
- **Frontend:** Next.js 16 static export (`NEXT_OUTPUT_EXPORT=1 npm run build`) served via Workers Static Assets (`run_worker_first: ["/api/*"]`)
- **Backend:** FastAPI running natively on Cloudflare Python Workers (`workers.asgi` + `pywrangler`)
- **Database:** Cloudflare D1 (`datatime-db`) with precomputed ML/enrichment caches plus live date-sliced SQL queries for `/api/summary`
- **Security:** Native WebCrypto **PBKDF2-SHA256 (`100,000` iterations)** in place of local `scrypt`, `HttpOnly` / `Secure` / `SameSite=Lax` cookies, exact same-origin CSRF checks, and read-only Examiner RBAC (`HTTP 403` on writes). See [SECURITY.md](SECURITY.md).
- **Free-plan trade-off:** Full 84k-row CSV uploads run through the local Python pipeline (`npm run data:import`) so the cloud Worker stays inside the `128 MB` memory limit (`HTTP 501` guard in production).

### Redeploying to Cloudflare
```powershell
cd web
$env:NEXT_OUTPUT_EXPORT = "1"; npm run build
Copy-Item -Recurse -Force out\* ..\cloudflare\public\
cd ..\cloudflare
..\web\.venv\Scripts\python.exe export_d1_seed.py
npx --yes wrangler d1 execute datatime-db --remote --yes --file=d1_seed_full.sql
.venv\Scripts\python.exe -m pywrangler deploy
```

*(Note: GitHub Pages only serves static files, so Cloudflare Workers + D1 hosts both the static Next.js frontend and FastAPI backend together on one origin.)*

---

## Repository Structure

```text
DATAtime/
  README.md                           # Full project documentation (this file)
  DEMO_GUIDE.md                       # 5-minute Examiner & Viva walkthrough
  SECURITY.md                         # Privacy, auth, RBAC & export safety policy
  LICENSE                             # MIT license
  .github/workflows/                  # CI checks & weekly live smoke test
  CAPSTONE_STATUS.md                  # Historical September implementation note
  VALIDATION_RESULTS.md               # Verification log (September baseline + Final build)
  Final_Study_Project_Report.pdf      # Formal capstone report PDF
  CAPSTONE_STATUS.pdf                 # Short status brief PDF
  Presentation_Slides.pdf             # Static 9-slide backup deck PDF
  Presentation_Editable.pptx          # Editable PowerPoint backup
  Original_Design_Report_Aug2026.pdf  # Initial August design proposal
  screenshots/                        # Full-page UI & slide deck captures
  cloudflare/                         # FastAPI Python Worker + D1 deployment config
    wrangler.jsonc                    # Worker bindings (DB, ASSETS, python_workers)
    pyproject.toml                    # Worker Python dependencies (FastAPI, pywrangler)
    export_d1_seed.py                 # Generates chunked D1 SQL seed (zero credentials)
    src/main.py                       # Cloud FastAPI Worker (WebCrypto PBKDF2 + D1)
  web/
    data/                             # Anonymized 2025 demo CSV exports (no PII)
    public/og-image.webp              # Branded OpenGraph social preview card
    public/presentation/              # WebP captures powering /presentation
    src/app/                          # Next.js 16 App Router pages & globals.css
    src/components/                   # Auth, ML charts, Insights enrichments, Slides, Chatbot
    src/data/                         # Typed API client, Context & metric helpers
    src/views/                        # Route view orchestrators
    tools/                            # FastAPI API, ETL, Auth, ML, Advisor/MCP & unit tests
    DATA_PIPELINE.md                  # Source schema & validation documentation
    README.md                         # Web app run & verification guide
```

---

## Known Limitations & Future Work

- **No cross-platform customer IDs:** Meta attributed conversions and Hotmart settled receipts are compared at period grain only, never claimed as 1:1 buyer attribution.
- **Missing email/launch calendar exports:** Adding anonymized ActiveCampaign send/open data would improve daily revenue modeling beyond the current Adstock Ridge `R² 0.187`.
- **Single-team local storage:** SQLite fits a local capstone review cleanly; multi-tenant production hosting would migrate to PostgreSQL, managed object storage, and enterprise SSO.
- **No autonomous campaign edits:** Diagnostics and simulations are strictly read-only and require human review.
