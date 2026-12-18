# DATAtime Web Application

Frontend and backend source for the **DATAtime** BITS Pilani BSc CS & AI Capstone project.

- **Frontend:** Next.js 16.3.6 App Router, React 19, TypeScript 7, Tailwind CSS 4, Motion
- **Backend:** FastAPI 0.141.1, Uvicorn 0.53.0, pure-Python ETL, local ML engine, Okapi BM25 analyst, read-only MCP tools
- **Storage:** Local SQLite (`../.memory/dashboard/dashboard.sqlite` for analytics, `../.memory/dashboard/account.sqlite` for salted `scrypt` team credentials; both git-ignored)

## Quick Start

Requires **Node.js 20.9+** and **Python 3.11+**.

```bash
npm ci
python -m venv .venv
# Windows: .\.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv/bin/python -m pip install -r requirements.txt
npm run data:import
```

Start the FastAPI backend and Next.js production server in two terminals:

```bash
npm run data:serve
```

```bash
npm run build
npm run start
```

Open `http://localhost:3000`. Next.js proxies `/api/*` requests to FastAPI on `http://127.0.0.1:8787`, where OpenAPI docs are available at `http://127.0.0.1:8787/docs`.

*(If you run `npm run build` again, restart `npm run start` so new CSS/JS chunks resolve correctly.)*

## Verify

```bash
npm run lint
npm run build
# Windows: .\.venv\Scripts\python.exe -m unittest discover -s tools -p "test_*.py" -v
.venv/bin/python -m unittest discover -s tools -p "test_*.py" -v
```

## Key Features

- **Team Auth & Role Separation:** Shared `scrypt`-hashed passphrase for Victor, Sruti, and Sudarshan (stored in `account.sqlite`, set on first launch) plus a read-only **Examiner Preview**.
- **6 Routes:** Overview (`/`), Insights + Enrichment Suite (`/insights`), Activity & Data Hygiene (`/activity`), Local AI & ML Lab + MCP (`/advisors`), Audited Reports (`/reports`), and Team-Only 12-Slide Presentation (`/presentation`).
- **Conversational Grounded Analyst:** Floating local chatbot with personalized greetings, small-talk intents, multi-turn thread, Okapi BM25 evidence, and one-click action pills.

See [../README.md](../README.md) for the full capstone overview and [DATA_PIPELINE.md](DATA_PIPELINE.md) for exact CSV validation and SQLite rules.
