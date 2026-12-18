#!/usr/bin/env python3
"""Generate clean D1 SQL seed file from local validated dashboard.sqlite + precomputed JSON caches.

Every SQL statement stays well under D1's 100 KB statement limit.
Use --analytics-only when updating a live D1 database so existing team credentials & sessions are preserved!
"""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "web"))

from tools.dashboard_advisor import MCP_TOOLS, generate_findings
from tools.dashboard_auth import TEAM_PROFILES
from tools.dashboard_data import (
    DB,
    query_enrichment,
    query_geography,
    query_geography_monthly_export,
    query_hotmart_monthly_dims_export,
    query_lineage,
    query_summary,
)
from tools.dashboard_ml import compute_ml_suite

OUT_FULL = ROOT / "cloudflare" / "d1_seed_full.sql"
OUT_ANALYTICS = ROOT / "cloudflare" / "d1_seed_analytics_only.sql"
MAX_CHUNK_CHARS = 58_000


def sql_val(v) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def _chunk_cache_lines(key: str, payload) -> list[str]:
    encoded = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
    out = [f"DELETE FROM computed_cache WHERE key = {sql_val(key)} OR key LIKE {sql_val(key + '__%')};"]
    if len(encoded) <= MAX_CHUNK_CHARS:
        out.append(
            f"INSERT OR REPLACE INTO computed_cache (key, value_json) VALUES ({sql_val(key)}, {sql_val(encoded)});"
        )
    else:
        parts = [encoded[i : i + MAX_CHUNK_CHARS] for i in range(0, len(encoded), MAX_CHUNK_CHARS)]
        out.append(
            f"INSERT OR REPLACE INTO computed_cache (key, value_json) VALUES ({sql_val(key + '__parts')}, {sql_val(json.dumps({'parts': len(parts)}))});"
        )
        for idx, chunk in enumerate(parts):
            out.append(
                f"INSERT OR REPLACE INTO computed_cache (key, value_json) VALUES ({sql_val(f'{key}__p{idx}')}, {sql_val(chunk)});"
            )
        print(f"Chunked {key} into {len(parts)} rows ({round(len(encoded.encode('utf-8')) / 1024, 1)} KB)")
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--analytics-only", action="store_true", help="Preserve live users, sessions, and preferences tables.")
    args = ap.parse_args()

    if not DB.exists():
        raise FileNotFoundError(f"Run npm run data:import first; missing {DB}")

    lines: list[str] = []
    if args.analytics_only:
        lines.extend([
            "CREATE TABLE IF NOT EXISTS computed_cache (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);",
            "DELETE FROM import_issues;",
            "DELETE FROM imports;",
        ])
    else:
        lines.extend([
            "DROP TABLE IF EXISTS computed_cache;",
            "DROP TABLE IF EXISTS sessions;",
            "DROP TABLE IF EXISTS users;",
            "DROP TABLE IF EXISTS preferences;",
            "DROP TABLE IF EXISTS import_issues;",
            "DROP TABLE IF EXISTS meta_zero_spend_monthly;",
            "DROP TABLE IF EXISTS hotmart_launch_pulse;",
            "DROP TABLE IF EXISTS hotmart_ticket_tiers;",
            "DROP TABLE IF EXISTS hotmart_hourly_heatmap;",
            "DROP TABLE IF EXISTS hotmart_status_daily;",
            "DROP TABLE IF EXISTS daily_metrics;",
            "DROP TABLE IF EXISTS imports;",
            "CREATE TABLE imports (source TEXT PRIMARY KEY, filename TEXT NOT NULL, sha256 TEXT NOT NULL, imported_at TEXT NOT NULL, accepted_rows INTEGER NOT NULL, rejected_rows INTEGER NOT NULL, min_date TEXT, max_date TEXT, notes TEXT NOT NULL, excluded_rows INTEGER NOT NULL DEFAULT 0, status_counts TEXT NOT NULL DEFAULT '{}', quarantined_fields INTEGER NOT NULL DEFAULT 0, actor_name TEXT NOT NULL DEFAULT 'Local CLI', actor_roll TEXT NOT NULL DEFAULT 'CLI');",
            "CREATE TABLE daily_metrics (source TEXT NOT NULL, day TEXT NOT NULL, currency TEXT, ad_spend REAL, impressions REAL, reach REAL, link_clicks REAL, purchases REAL, attributed_revenue REAL, profile_visits REAL, views REAL, interactions REAL, ad_rows INTEGER NOT NULL DEFAULT 0, zero_spend_purchases REAL NOT NULL DEFAULT 0);",
            "CREATE INDEX idx_dm_src_day ON daily_metrics(source, day);",
            "CREATE TABLE hotmart_status_daily (day TEXT NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL, row_count INTEGER NOT NULL, amount_sum REAL NOT NULL, PRIMARY KEY(day, currency, status));",
            "CREATE TABLE hotmart_hourly_heatmap (currency TEXT NOT NULL, weekday INTEGER NOT NULL, hour INTEGER NOT NULL, completed_count INTEGER NOT NULL, completed_amount REAL NOT NULL, PRIMARY KEY(currency, weekday, hour));",
            "CREATE TABLE hotmart_ticket_tiers (day TEXT NOT NULL, currency TEXT NOT NULL, tier_code TEXT NOT NULL, tier_label TEXT NOT NULL, sort_order INTEGER NOT NULL, tx_count INTEGER NOT NULL, amount_sum REAL NOT NULL, PRIMARY KEY(day, currency, tier_code));",
            "CREATE TABLE hotmart_launch_pulse (day TEXT NOT NULL, currency TEXT NOT NULL, slot_minute INTEGER NOT NULL, tx_count INTEGER NOT NULL, amount_sum REAL NOT NULL, PRIMARY KEY(day, currency, slot_minute));",
            "CREATE TABLE meta_zero_spend_monthly (month TEXT PRIMARY KEY, zero_spend_rows INTEGER NOT NULL, zero_spend_purchases REAL NOT NULL, zero_spend_value REAL NOT NULL);",
            "CREATE TABLE import_issues (id INTEGER PRIMARY KEY, source TEXT NOT NULL, row_number INTEGER NOT NULL, day TEXT, rule_code TEXT NOT NULL, disposition TEXT NOT NULL, message TEXT NOT NULL);",
            "CREATE TABLE preferences (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);",
            "CREATE TABLE users (username TEXT PRIMARY KEY, full_name TEXT NOT NULL, bits_id TEXT NOT NULL, role TEXT NOT NULL, initials TEXT NOT NULL, can_import INTEGER NOT NULL, password_hash TEXT NOT NULL DEFAULT '');",
            "CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT);",
            "CREATE TABLE computed_cache (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);",
        ])

    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    tables = (
        ("imports", "import_issues")
        if args.analytics_only
        else (
            "imports",
            "daily_metrics",
            "hotmart_status_daily",
            "hotmart_hourly_heatmap",
            "hotmart_ticket_tiers",
            "hotmart_launch_pulse",
            "meta_zero_spend_monthly",
            "import_issues",
            "preferences",
        )
    )
    for tbl in tables:
        rows = conn.execute(f"SELECT * FROM {tbl}").fetchall()
        for r in rows:
            cols = list(r.keys())
            vals = ", ".join(sql_val(r[c]) for c in cols)
            lines.append(f"INSERT INTO {tbl} ({', '.join(cols)}) VALUES ({vals});")
    conn.close()

    if not args.analytics_only:
        for prof in TEAM_PROFILES:
            lines.append(
                "INSERT INTO users (username, full_name, bits_id, role, initials, can_import, password_hash) VALUES ("
                + ", ".join(sql_val(prof[k]) for k in ("username", "full_name", "bits_id", "role", "initials", "can_import"))
                + ", '');"
            )

    geo_full = query_geography()
    nb_rows = geo_full.pop("neighborhoods", []) if geo_full.get("available") else []

    # Compact positional encoding for neighborhoods to keep D1 cache small
    nb_compact = {
        "available": geo_full.get("available", False),
        "columns": ["state", "city", "neighborhood", "status", "currency", "count", "producer", "coprod_brl"],
        "rows": [
            [r["state"], r["city"], r["neighborhood"], r["status"], r["currency"], r["count"], r["producer"], r["coprod_brl"]]
            for r in nb_rows
        ],
    }

    caches = {
        "summary_all": query_summary(None, None),
        "ml_all": compute_ml_suite(None, None),
        "enrichment_all": query_enrichment(None, None),
        "lineage": query_lineage(),
        "advisors_default": {
            "thresholds": {"roas_target": 2.5, "ctr_floor_pct": 0.75, "overdue_alert_pct": 15.0},
            "findings": generate_findings(None, None),
        },
        "mcp_tools": {"protocol": "mcp-read-only-v1", "tools": MCP_TOOLS},
        "hotmart_monthly_dims": query_hotmart_monthly_dims_export(),
        "geography_all": geo_full,
        "geography_neighborhoods": nb_compact,
        "geography_monthly": query_geography_monthly_export(),
    }

    for key, payload in caches.items():
        lines.extend(_chunk_cache_lines(key, payload))

    out_path = OUT_ANALYTICS if args.analytics_only else OUT_FULL
    sql_text = "\n".join(lines) + "\n"
    out_path.write_text(sql_text, encoding="utf-8")
    max_stmt = max(len(s.encode("utf-8")) for s in lines)
    print(f"Wrote {out_path} ({round(len(sql_text.encode('utf-8')) / 1024, 1)} KB, {len(lines)} statements, max stmt {round(max_stmt / 1024, 1)} KB)")


if __name__ == "__main__":
    main()
