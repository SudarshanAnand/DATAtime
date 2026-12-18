# Security & Privacy Policy

DATAtime is built as a privacy-first analytical workspace for BITS Pilani BSc Computer Science & AI capstone evaluation.

## Data Minimization & Zero-PII Storage
- Raw customer names, email addresses, phone numbers, and transaction IDs are never written into `dashboard.sqlite` or Cloudflare D1.
- Only daily aggregates, anonymized ticket-tier distributions, hourly histograms, and sanitized field-quarantine records enter the analytical database.
- Local runtime databases (`.memory/`, `*.sqlite`), generated D1 seed files, and Wrangler cache folders (`.wrangler/`) are excluded from git via `.gitignore`.

## Authentication & Role Isolation
- **Local runtime (`web/tools/dashboard_auth.py`):** salted `scrypt` password hashing (`account.sqlite`), per-IP rate limiting on repeated failures, and server-side session revocation.
- **Cloudflare Workers runtime (`cloudflare/src/main.py`):** native WebCrypto **PBKDF2-SHA256 (`100,000` iterations)** executed outside the Python WASM CPU budget, with sessions stored in D1.
- **Session cookies:** `HttpOnly`, `SameSite=Lax`, and `Secure` over HTTPS (`12h` TTL).
- **CSRF defense:** mutating endpoints enforce exact same-origin validation (plus `localhost`/`127.0.0.1` for local development).
- **Role-based access control:** Examiner Preview is strictly read-only (`HTTP 403` on preference updates, switches, and import routes) and cannot view the internal team `/presentation/` slide deck.

## Export & Query Safety
- All SQL statements use parameterized bindings (`?`).
- CSV downloads (`/api/export.csv`, `/api/rejection-report.csv`, `/api/ml/reproducibility.csv`) neutralize spreadsheet formula injection by prefixing cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r`.
- The read-only MCP sandbox exposes only 5 bounded analytical tools with arbitrary SQL and mutations disabled.

## Reporting Issues
If you discover a security or privacy issue in this repository, please open a private report with the maintainers via GitHub Security Advisories instead of posting credentials, tokens, or personal data in public issues.
