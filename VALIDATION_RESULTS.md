# DATAtime Validation Record

**Latest update:** 18 December 2026 (Final Capstone Submission)  
**Historical baseline:** 23 September 2026 (initial read-only prototype)

## Final Build Automated Checks

| Command or Check | Result |
|---|---|
| `npm run lint` in `web/` | Passed: `tsc --noEmit` (`0` errors) |
| `npm run build` in `web/` | Passed: Next.js 16 Turbopack build generated all app routes cleanly |
| `npm run data:import` in `web/` | Passed: populated `dashboard.sqlite` (`83,959` Meta, `365` IG, `6,433` Hotmart completed, `3,459` non-completed excluded, `190` IG field quarantines, `0` rejected) |
| `.venv/bin/python -m unittest discover -s tools -p "test_*.py" -v` | Passed: `15` tests, `0` failures |
| Em-dash / en-dash audit across `web/src` & `web/tools` | Passed: `0` bigger dashes in code, SQLite tier labels, or rendered DOM |
| Secret / PII scan before GitHub push | Passed: `0` tokens, emails, private keys, or plaintext team passphrases in tracked files |

### Unit Test Coverage (`15` tests)
- `test_dashboard_auth.py` (3): salted `scrypt` hashing, login/revocation, HTTP 429 rate limiting, passphrase rotation, logout persistence & Examiner isolation.
- `test_dashboard_data.py` (6): minute-precision timestamps, non-completed status tracking, Instagram field quarantine, currency separation, reach non-aggregation, staged preview/shrink/confirm/cancel.
- `test_dashboard_api.py` (5): summary/lineage/OpenAPI, export CSV hygiene & briefing JSON, team auth boundaries & preferences, Advisors/BM25/greetings/enrichment/MCP, teammate actor stamping on upload.
- `test_dashboard_ml.py` (1): full pure-Python ML suite execution and validation checks.

## Headless Chrome Browser Verification

Verified across `1440x900`, `1280x900`, and `390x844` viewports against the running Next.js production server and FastAPI backend:
- **Routes:** `/`, `/insights`, `/activity`, `/advisors`, `/reports`, and `/presentation` loaded cleanly with `0` console errors, `0` HTTP `>= 400` responses, `0` runtime exceptions, and `0` horizontal overflow.
- **Role isolation:** Examiner Preview hid `Slides` in desktop/mobile navbars and `Ctrl+K`, blocked direct `/presentation` access with the Team Access Only notice, and displayed the read-only guard inside CSV Import. Team login revealed `Slides` and persisted `needs_setup: false` after logout.
- **Enrichment & Chatbot:** Verified all 6 enrichment cards on `/insights` (Pareto/Gini `0.655`, What-If Simulator, Launch Pulse `2025-06-09`, Monthly Risk Trend, Zero-Spend Meta Lag `186` sales / `R$53,755.96`, IG Views Breakpoint `2025-06-14`, Brazil 2025 Calendar Overlay) plus personalized chatbot welcome, `"Hello"` greeting intent, and BM25 routing for Pareto, Brazil paydays, June vs November, and zero-spend lag queries.

## Known Boundaries

- Local prototype validated on the packaged anonymized 2025 CSV exports (`web/data/`).
- No person-level cross-platform IDs exist, so Meta attributed revenue and Hotmart settled revenue are never merged or linked 1:1.
- ActiveCampaign email exports are not yet available, which limits daily Adstock Ridge `R²` (`0.187`).
- Production multi-tenant cloud hosting (PostgreSQL, SSO, TLS termination) is future work beyond local capstone evaluation.

*(Always restart `npm run start` after running `npm run build` so served assets stay synchronized.)*
