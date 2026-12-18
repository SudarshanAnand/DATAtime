# DATAtime: Capstone implementation update

**Date:** 23 September 2026 | **Project:** Marketing analytics dashboard using validated exports

This update accompanies the original DATAtime design report dated August 2026. The design
report describes the proposed system and records the earlier proof of concept. Its statements
that the backend and database were not yet implemented refer to that earlier stage. The
implementation below is the submitted prototype.

## Objective and approach

The aim was to turn the original dashboard screens into a working local analytical prototype
without changing their visual design. We used the three approved source types available for
this demonstration: Meta Ads, Instagram, and Hotmart sales. Python validates the CSV exports
and stores only daily aggregates and import audit records in SQLite. FastAPI returns those
aggregates to a Next.js dashboard. The UI shows source-specific values and permits date
filtering and CSV export.

```text
Approved CSV exports → Python validation/aggregation → SQLite daily metrics
                                                    ↓
                                    FastAPI read-only endpoints
                                                    ↓
                                   Next.js App Router dashboard
```

## Implemented stack

| Part | Submitted implementation |
|---|---|
| Frontend | Next.js 16.3.6 App Router, React 19, TypeScript 7.0.2, Tailwind CSS 4 |
| Backend | FastAPI 0.141.1 with typed date parameters and generated OpenAPI documentation |
| Data preparation | Python standard-library CSV validation and daily aggregation |
| Analytical storage | Local SQLite; generated database excluded from source package |
| API | `GET /api/summary`, `GET /api/export.csv`, `GET /api/health` |
| Views | Overview, Insights, Activity, AI Advisors concept, Reports |

The UI keeps the original page layout, colors, typography, cards, and chart styles. The
numbers and labels now reflect imported data. The Next.js server proxies `/api` to FastAPI,
so the browser uses one origin on port 3000. The API stays bound to local loopback on 8787.

## Data handling and results

The included demo files are reduced copies of the approved exports. They contain only the
columns the importer reads. Customer names, contact details, transaction IDs, and other
unused fields are omitted from the submission archive. Importing the demo files reproduces
the selected dashboard aggregates and validation counts.

| Source | Accepted | Rejected | Valid status exclusions | Use |
|---|---:|---:|---:|---|
| Meta Ads | 83,959 | 0 | 0 | BRL spend, impressions, clicks, attributed purchases/value |
| Instagram | 175 | 190 | 0 | Daily organic activity; negative interactions rejected |
| Hotmart sales | 3,555 | 2,878 | 3,459 | Completed purchases and producer receipts by settlement currency |

Meta attributed conversion value is kept separate from Hotmart producer receipts. ROAS uses
only Meta attributed BRL value divided by Meta BRL spend. Instagram reach is reported by
day; adding reach across days would not represent unique people. The dashboard does not
claim that the source systems are reconciled at the customer or campaign level.

## Verification

- Next.js production build and TypeScript type check passed.
- Seven Python tests passed: importer validation, currency separation, reach handling,
  API response, date validation, CSV export, and OpenAPI presence.
- All five routes loaded in a headless browser without JavaScript or HTTP errors.
- The packaged reduced CSVs were reimported and compared against the original source
  aggregates and daily trends before the archive was finalized.
- The dashboard and `/api/summary` were reached through the local-network address.

## Scope limits

The current application is a read-only analytical prototype. The AI Advisors page is a
clearly labeled concept; it does not run recommendation models or automatically change
campaigns. ActiveCampaign processing, customer-level linkage, AI inference, MCP tools,
automated reconciliation, and production authentication are described in the design report
but are not claimed as implemented here. The FastAPI process and Next.js server run locally
for the capstone demonstration.

## How to review

Open `web/README.md` for installation and run commands. After starting both servers, open
`http://localhost:3000` for the dashboard and `http://127.0.0.1:8787/docs` for the API
contract. The `screenshots/` folder contains the five submitted dashboard views. The
original design report PDF is included as background for the project's rationale and
proposed future work.
