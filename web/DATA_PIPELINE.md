# Dashboard Data Pipeline

The application stores validated daily aggregates and enrichment tables in a local SQLite database (`../.memory/dashboard/dashboard.sqlite`) and keeps team credentials separately in `../.memory/dashboard/account.sqlite`. Both database files are Git-ignored. No customer names, emails, phone numbers, or transaction IDs are ever stored.

```bash
npm run data:import
npm run data:serve
npm run start
```

The Next.js App Router server proxies `/api/*` to FastAPI at `127.0.0.1:8787`. Interactive OpenAPI documentation runs at `http://127.0.0.1:8787/docs`.

## Sources and Validation Rules

| Source | Accepted Rows | Validation & Handling | Dashboard Use |
|---|---|---|---|
| **Meta Ads** (`Meta_Ads_Anonymized_EN.csv`) | `83,959` | BRL rows only; `MM/DD/YYYY` dates; negative spend/delivery rejected; blank clicks/purchases treated as zero; `zero_spend_purchases` and `meta_zero_spend_monthly` tracked separately | Spend, impressions, link clicks, attributed purchases/value, ROAS, zero-spend lag analysis |
| **Instagram** (`data_instagram.csv`) | `365` days | ISO `YYYY-MM-DD` dates; negative `Content Interactions` (`190` rows) are **field-quarantined** (set to `NULL`) while preserving valid visits, views, reach, and link clicks | Visits, views (`2025-06-14` onward), single-day reach (`2025-12-31`), link clicks, quarantine audit |
| **Hotmart Sales** (`Hotmart_Sales_Anonymized_EN.csv`) | `6,433` completed (`3,459` non-completed excluded separately) | Parses both `DD/MM/YYYY HH:MM:SS` and `DD/MM/YYYY HH:MM` timestamps; groups completed receipts strictly by currency (`BRL` / `USD`); records non-completed statuses, 7x24 heatmap, ticket tiers, and 15-min launch pulse | Settled BRL/USD revenue, checkout leakage waterfall, price-band Pareto, intraday burst timeline |

## Accounting & Grain Rules

- `Meta Purchase Conversion Value` is advertising attribution in BRL. It is **never added** to Hotmart `Amount Received by Producer`.
- **Hotmart BRL and USD** remain separate across every table, API response, chart, and CSV export.
- **ROAS** uses only `Meta attributed BRL value / Meta BRL spend` (undefined when spend is zero). **Macro MER** divides `Hotmart BRL receipts / Meta BRL spend` and is explicitly labelled as a period-level ratio, not 1:1 attribution.
- **Reach** is shown as single-day observations only and is never summed across days or Meta ad rows.

## SQLite Tables

- `imports`: SHA-256 hash, accepted/excluded/quarantined/rejected counts, date coverage, `actor_name`, `actor_roll`
- `daily_metrics`: daily aggregates per `(source, day, currency)`
- `hotmart_status_daily`: daily checkout counts and amounts for all statuses
- `hotmart_hourly_heatmap`: 7x24 completed transaction cadence per currency
- `hotmart_ticket_tiers`: privacy-safe price bands (`Micro`, `Entry R$50 to R$199`, `Core Offer R$200 to R$399`, `Premium R$400+`, `USD Standard`, `USD Plus`)
- `hotmart_launch_pulse`: 15-minute intraday transaction bins for peak launch analysis
- `meta_zero_spend_monthly`: monthly rows, purchases, and attributed value on `R$0` spend Meta rows
- `import_issues`: sanitized row-level exclusions and field quarantines
- `preferences`: persisted workspace settings (team-gated writes)

## Staged Uploads & Recovery

Web uploads via `POST /api/imports/preview` stage the file in memory/temp with a 15-minute TTL, compute SHA-256, verify required columns, and flag coverage shrink warnings before `POST /api/imports/confirm` atomically replaces only that source.

To rebuild `dashboard.sqlite` cleanly from `web/data/`, delete only `.memory/dashboard/dashboard.sqlite` (leaving `account.sqlite` intact) and run `npm run data:import`.

## Verification

```bash
# Windows: .\.venv\Scripts\python.exe -m unittest discover -s tools -p "test_*.py" -v
.venv/bin/python -m unittest discover -s tools -p "test_*.py" -v
```
