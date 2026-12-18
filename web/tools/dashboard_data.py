#!/usr/bin/env python3
"""Validate approved CSVs and store privacy-safe daily dashboard aggregates."""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import sqlite3
import sys
import uuid
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    from .dashboard_geo import (
        ensure_geo_tables,
        parse_hotmart_enriched,
        query_geography_payload,
        query_hotmart_filter,
        query_hotmart_geo_monthly,
        query_hotmart_monthly_dims,
        write_geo_tables,
    )
except ImportError:
    from tools.dashboard_geo import (
        ensure_geo_tables,
        parse_hotmart_enriched,
        query_geography_payload,
        query_hotmart_filter,
        query_hotmart_geo_monthly,
        query_hotmart_monthly_dims,
        write_geo_tables,
    )

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(__file__).resolve().parents[1] / "data"
DB = ROOT / ".memory" / "dashboard" / "dashboard.sqlite"
PENDING_DIR = ROOT / ".memory" / "dashboard" / "pending"

MAX_UPLOAD_BYTES = 64 * 1024 * 1024
PREVIEW_TTL_SECONDS = 15 * 60
MAX_STORED_ISSUES = 500

SOURCES: dict[str, tuple[str, tuple[str, ...]]] = {
    "meta": ("Meta_Ads_Anonymized_EN.csv", ("%m/%d/%Y",)),
    "instagram": ("data_instagram.csv", ("%Y-%m-%d",)),
    "hotmart_sales": (
        "Hotmart_Sales_Anonymized_EN.csv",
        ("%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M"),
    ),
}

REQUIRED_COLUMNS: dict[str, tuple[str, ...]] = {
    "meta": ("Day", "Currency", "Amount Spent (BRL)", "Impressions", "Reach"),
    "instagram": (
        "Date",
        "Profile Visits",
        "Views",
        "Reach",
        "Content Interactions",
        "Instagram Link Clicks",
    ),
    "hotmart_sales": (
        "Sale Date",
        "Settlement Currency",
        "Amount Received by Producer",
        "Status",
    ),
}

SOURCE_NOTES: dict[str, str] = {
    "meta": "Meta metrics are BRL and attributed; revenue is not merged with Hotmart settlement revenue.",
    "instagram": (
        "Daily organic metrics; negative interaction values are field-quarantined "
        "so valid visits, reach, views, and link clicks remain intact."
    ),
    "hotmart_sales": (
        "Completed sales (second- and minute-precision timestamps) grouped by currency; "
        "non-completed statuses are tracked separately in checkout status breakdowns."
    ),
}


def number(value: str) -> float | None:
    """Parse finite numeric values from CSV strings, stripping commas."""
    cleaned = (value or "").strip().replace(",", "")
    if not cleaned:
        return None
    try:
        parsed = float(cleaned)
        return parsed if parsed == parsed and abs(parsed) != float("inf") else None
    except ValueError:
        return None


def datetime_for(value: str, formats: tuple[str, ...]) -> datetime | None:
    """Parse a timestamp string against one or more accepted format strings."""
    cleaned = (value or "").strip()
    if not cleaned:
        return None
    for fmt in formats:
        try:
            return datetime.strptime(cleaned, fmt)
        except ValueError:
            continue
    return None


def date_for(value: str, fmt: str | tuple[str, ...]) -> str | None:
    """Parse a date/timestamp string into an ISO YYYY-MM-DD date."""
    formats = (fmt,) if isinstance(fmt, str) else fmt
    parsed = datetime_for(value, formats)
    return parsed.date().isoformat() if parsed else None


def ticket_tier_for(amount: float, currency: str) -> tuple[str, str, int]:
    """Bucket completed transaction amounts into privacy-safe price bands."""
    if currency == "BRL":
        if amount < 50:
            return ("micro", "Micro / Bump (< R$50)", 1)
        if amount < 200:
            return ("entry", "Entry (R$50 to R$199)", 2)
        if amount < 400:
            return ("core", "Core Offer (R$200 to R$399)", 3)
        return ("premium", "Premium / Bundle (R$400+)", 4)
    if amount < 50:
        return ("usd_standard", "USD Standard (< $50)", 5)
    return ("usd_plus", "USD Plus ($50+)", 6)


def connect(read_only: bool = False) -> sqlite3.Connection:
    """Open SQLite connection and ensure analytical + audit tables exist."""
    if read_only:
        connection = sqlite3.connect(DB.as_uri() + "?mode=ro", uri=True)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA query_only = ON")
        return connection
    DB.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB)
    connection.row_factory = sqlite3.Row
    connection.executescript("""
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS imports (
        source TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        imported_at TEXT NOT NULL,
        accepted_rows INTEGER NOT NULL,
        rejected_rows INTEGER NOT NULL,
        min_date TEXT,
        max_date TEXT,
        notes TEXT NOT NULL,
        excluded_rows INTEGER NOT NULL DEFAULT 0,
        status_counts TEXT NOT NULL DEFAULT '{}',
        quarantined_fields INTEGER NOT NULL DEFAULT 0,
        actor_name TEXT NOT NULL DEFAULT 'Local CLI',
        actor_roll TEXT NOT NULL DEFAULT 'CLI'
      );
      CREATE TABLE IF NOT EXISTS daily_metrics (
        source TEXT NOT NULL,
        day TEXT NOT NULL,
        currency TEXT,
        ad_spend REAL,
        impressions REAL,
        reach REAL,
        link_clicks REAL,
        purchases REAL,
        attributed_revenue REAL,
        profile_visits REAL,
        views REAL,
        interactions REAL,
        ad_rows INTEGER NOT NULL DEFAULT 0,
        zero_spend_purchases REAL NOT NULL DEFAULT 0,
        PRIMARY KEY(source, day, currency)
      );
      CREATE TABLE IF NOT EXISTS hotmart_status_daily (
        day TEXT NOT NULL,
        currency TEXT NOT NULL,
        status TEXT NOT NULL,
        row_count INTEGER NOT NULL,
        amount_sum REAL NOT NULL,
        PRIMARY KEY(day, currency, status)
      );
      CREATE TABLE IF NOT EXISTS hotmart_hourly_heatmap (
        currency TEXT NOT NULL,
        weekday INTEGER NOT NULL,
        hour INTEGER NOT NULL,
        completed_count INTEGER NOT NULL,
        completed_amount REAL NOT NULL,
        PRIMARY KEY(currency, weekday, hour)
      );
      CREATE TABLE IF NOT EXISTS hotmart_ticket_tiers (
        day TEXT NOT NULL,
        currency TEXT NOT NULL,
        tier_code TEXT NOT NULL,
        tier_label TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        tx_count INTEGER NOT NULL,
        amount_sum REAL NOT NULL,
        PRIMARY KEY(day, currency, tier_code)
      );
      CREATE TABLE IF NOT EXISTS hotmart_launch_pulse (
        day TEXT NOT NULL,
        currency TEXT NOT NULL,
        slot_minute INTEGER NOT NULL,
        tx_count INTEGER NOT NULL,
        amount_sum REAL NOT NULL,
        PRIMARY KEY(day, currency, slot_minute)
      );
      CREATE TABLE IF NOT EXISTS meta_zero_spend_monthly (
        month TEXT PRIMARY KEY,
        zero_spend_rows INTEGER NOT NULL,
        zero_spend_purchases REAL NOT NULL,
        zero_spend_value REAL NOT NULL
      );
      CREATE TABLE IF NOT EXISTS import_issues (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source TEXT NOT NULL,
        row_number INTEGER NOT NULL,
        day TEXT,
        rule_code TEXT NOT NULL,
        disposition TEXT NOT NULL,
        message TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS preferences (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    """)
    import_cols = {row[1] for row in connection.execute("PRAGMA table_info(imports)")}
    if "excluded_rows" not in import_cols:
        connection.execute("ALTER TABLE imports ADD COLUMN excluded_rows INTEGER NOT NULL DEFAULT 0")
    if "status_counts" not in import_cols:
        connection.execute("ALTER TABLE imports ADD COLUMN status_counts TEXT NOT NULL DEFAULT '{}'")
    if "quarantined_fields" not in import_cols:
        connection.execute("ALTER TABLE imports ADD COLUMN quarantined_fields INTEGER NOT NULL DEFAULT 0")
    if "actor_name" not in import_cols:
        connection.execute("ALTER TABLE imports ADD COLUMN actor_name TEXT NOT NULL DEFAULT 'Local CLI'")
    if "actor_roll" not in import_cols:
        connection.execute("ALTER TABLE imports ADD COLUMN actor_roll TEXT NOT NULL DEFAULT 'CLI'")

    metric_cols = {row[1] for row in connection.execute("PRAGMA table_info(daily_metrics)")}
    if "ad_rows" not in metric_cols:
        connection.execute("ALTER TABLE daily_metrics ADD COLUMN ad_rows INTEGER NOT NULL DEFAULT 0")
    if "zero_spend_purchases" not in metric_cols:
        connection.execute("ALTER TABLE daily_metrics ADD COLUMN zero_spend_purchases REAL NOT NULL DEFAULT 0")
    ensure_geo_tables(connection)
    return connection


def _record_issue(
    issues: list[tuple[str, int, str | None, str, str, str]],
    source: str,
    row_number: int,
    day: str | None,
    rule_code: str,
    disposition: str,
    message: str,
) -> None:
    if len(issues) < MAX_STORED_ISSUES:
        issues.append((source, row_number, day, rule_code, disposition, message))


def parse_csv_bytes(source: str, filename: str, raw: bytes, formats: tuple[str, ...] | None = None) -> dict:
    """Validate and aggregate CSV bytes in memory without mutating SQLite."""
    if source not in SOURCES:
        raise ValueError(f"Unsupported source: {source}")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise ValueError(f"File exceeds {MAX_UPLOAD_BYTES} byte limit")

    active_formats = formats or SOURCES[source][1]
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValueError("File must be valid UTF-8 CSV") from exc

    reader = csv.DictReader(io.StringIO(text, newline=""))
    fieldnames = reader.fieldnames or []
    missing = [col for col in REQUIRED_COLUMNS[source] if col not in fieldnames]
    if missing:
        raise ValueError(f"Missing required columns for {source}: {', '.join(missing)}")

    expected_width = len(fieldnames)
    accepted = rejected = excluded = quarantined_fields = 0
    status_counts: dict[str, int] = {}
    days: list[str] = []
    aggregate: dict[tuple[str, str | None], dict[str, float]] = {}
    status_daily: dict[tuple[str, str, str], list[float]] = {}
    hourly_heatmap: dict[tuple[str, int, int], list[float]] = {}
    ticket_tiers: dict[tuple[str, str, str], tuple[str, int, list[float]]] = {}
    launch_pulse: dict[tuple[str, str, int], list[float]] = {}
    zero_spend_monthly: dict[str, list[float]] = {}
    hotmart_enriched_rows: list[dict[str, str]] = []
    has_hotmart_enriched = source == "hotmart_sales" and (
        "Product Code" in fieldnames or "City" in fieldnames or "State" in fieldnames
    )
    issues: list[tuple[str, int, str | None, str, str, str]] = []

    for row_number, row in enumerate(reader, start=2):
        # Detect truncated or over-wide rows cleanly
        if None in row or any(row[col] is None for col in REQUIRED_COLUMNS[source]):
            rejected += 1
            _record_issue(issues, source, row_number, None, "ROW_MALFORMED", "rejected", "Row has missing or extra columns.")
            continue
        if len(row) > expected_width:
            rejected += 1
            _record_issue(issues, source, row_number, None, "ROW_MALFORMED", "rejected", "Row exceeds expected column count.")
            continue

        if source == "meta":
            day = date_for(row.get("Day", ""), active_formats)
            currency = row.get("Currency", "").strip() or None
            values: dict[str, float | None] = {
                "ad_spend": number(row.get("Amount Spent (BRL)", "")),
                "impressions": number(row.get("Impressions", "")),
                "reach": number(row.get("Reach", "")),
                "link_clicks": number(row.get("Link Clicks", "")),
                "purchases": number(row.get("Purchases", "")),
                "attributed_revenue": number(row.get("Purchase Conversion Value", "")),
            }
            valid = (
                day is not None
                and currency == "BRL"
                and all(values[k] is not None and values[k] >= 0 for k in ("ad_spend", "impressions", "reach"))
            )
            if not valid:
                rejected += 1
                _record_issue(issues, source, row_number, day, "META_ROW_INVALID", "rejected", "Invalid date, currency, or negative spend/delivery metric.")
                continue
            values.pop("reach")
            clicks = max(0.0, values["link_clicks"] or 0.0)
            purchases = max(0.0, values["purchases"] or 0.0)
            revenue = max(0.0, values["attributed_revenue"] or 0.0)
            spend = values["ad_spend"] or 0.0
            if any(abs(v) > 1e12 for v in (spend, values["impressions"] or 0.0, clicks, purchases, revenue)):
                rejected += 1
                _record_issue(issues, source, row_number, day, "VALUE_OUT_OF_BOUNDS", "rejected", "Numeric value exceeded safe magnitude limit.")
                continue
            clean_values: dict[str, float | None] = {
                "ad_spend": spend,
                "impressions": values["impressions"],
                "link_clicks": clicks,
                "purchases": purchases,
                "attributed_revenue": revenue,
                "ad_rows": 1.0,
                "zero_spend_purchases": purchases if spend == 0.0 and purchases > 0.0 else 0.0,
            }
            if spend == 0.0 and day is not None:
                ym = day[:7]
                zb = zero_spend_monthly.setdefault(ym, [0.0, 0.0, 0.0])
                zb[0] += 1.0
                zb[1] += purchases
                zb[2] += revenue
        elif source == "instagram":
            day = date_for(row.get("Date", ""), active_formats)
            currency = None
            raw_vals = {
                "profile_visits": number(row.get("Profile Visits", "")),
                "views": number(row.get("Views", "")),
                "reach": number(row.get("Reach", "")),
                "interactions": number(row.get("Content Interactions", "")),
                "link_clicks": number(row.get("Instagram Link Clicks", "")),
            }
            core_valid = (
                day is not None
                and all(raw_vals[k] is not None and raw_vals[k] >= 0 for k in ("profile_visits", "views", "reach", "link_clicks"))
                and raw_vals["interactions"] is not None
            )
            if not core_valid:
                rejected += 1
                _record_issue(issues, source, row_number, day, "IG_ROW_INVALID", "rejected", "Invalid date or negative/missing core delivery field.")
                continue
            clean_values = {
                "profile_visits": raw_vals["profile_visits"],
                "views": raw_vals["views"],
                "reach": raw_vals["reach"],
                "link_clicks": raw_vals["link_clicks"],
                "interactions": raw_vals["interactions"],
            }
            # Field-level quarantine: negative Content Interactions does not invalidate
            # valid Profile Visits, Views, Reach, or Link Clicks recorded on the same day.
            if raw_vals["interactions"] is not None and raw_vals["interactions"] < 0:
                quarantined_fields += 1
                clean_values["interactions"] = None
                _record_issue(
                    issues,
                    source,
                    row_number,
                    day,
                    "IG_NEGATIVE_INTERACTIONS",
                    "field_quarantined",
                    f"Negative Content Interactions ({int(raw_vals['interactions'])}) quarantined; visits, reach, views, and clicks retained.",
                )
        else:
            parsed_dt = datetime_for(row.get("Sale Date", ""), active_formats)
            day = parsed_dt.date().isoformat() if parsed_dt else None
            currency = row.get("Settlement Currency", "").strip() or None
            status = row.get("Status", "").strip().lower()
            amount = number(row.get("Amount Received by Producer", ""))
            if has_hotmart_enriched and day is not None and currency is not None and status:
                hotmart_enriched_rows.append(row)

            if day is not None and currency is not None and status and status != "completed":
                excluded += 1
                status_counts[status] = status_counts.get(status, 0) + 1
                amt_val = max(0.0, amount or 0.0)
                sd_bucket = status_daily.setdefault((day, currency, status), [0.0, 0.0])
                sd_bucket[0] += 1.0
                sd_bucket[1] += amt_val
                _record_issue(issues, source, row_number, day, f"HOTMART_STATUS_{status.upper()}", "excluded", f"Non-completed transaction ({status}) excluded from settled revenue.")
                continue

            valid = parsed_dt is not None and day is not None and currency is not None and amount is not None and amount >= 0 and status == "completed"
            if not valid or amount is None or abs(amount) > 1e12:
                rejected += 1
                _record_issue(issues, source, row_number, day, "HOTMART_ROW_INVALID", "rejected", "Invalid timestamp, missing currency/amount, or blank status.")
                continue

            clean_values = {"attributed_revenue": amount, "purchases": 1.0}
            status_counts["completed"] = status_counts.get("completed", 0) + 1
            sd_bucket = status_daily.setdefault((day, currency, "completed"), [0.0, 0.0])
            sd_bucket[0] += 1.0
            sd_bucket[1] += amount

            hm_bucket = hourly_heatmap.setdefault((currency, parsed_dt.weekday(), parsed_dt.hour), [0.0, 0.0])
            hm_bucket[0] += 1.0
            hm_bucket[1] += amount

            slot_minute = (parsed_dt.hour * 60 + parsed_dt.minute) // 15 * 15
            lp_bucket = launch_pulse.setdefault((day, currency, slot_minute), [0.0, 0.0])
            lp_bucket[0] += 1.0
            lp_bucket[1] += amount

            tier_code, tier_label, sort_order = ticket_tier_for(amount, currency)
            if (day, currency, tier_code) not in ticket_tiers:
                ticket_tiers[(day, currency, tier_code)] = (tier_label, sort_order, [0.0, 0.0])
            ticket_tiers[(day, currency, tier_code)][2][0] += 1.0
            ticket_tiers[(day, currency, tier_code)][2][1] += amount

        accepted += 1
        assert day is not None
        days.append(day)
        bucket = aggregate.setdefault((day, currency), {})
        for key, value in clean_values.items():
            if value is not None:
                bucket[key] = bucket.get(key, 0.0) + value

    if accepted == 0:
        raise ValueError(f"No usable rows found in {filename} for source {source}")

    hotmart_geo = (
        parse_hotmart_enriched(hotmart_enriched_rows, fieldnames, active_formats)
        if has_hotmart_enriched
        else None
    )

    return {
        "source": source,
        "filename": filename,
        "sha256": hashlib.sha256(raw).hexdigest(),
        "accepted_rows": accepted,
        "rejected_rows": rejected,
        "excluded_rows": excluded,
        "quarantined_fields": quarantined_fields,
        "status_counts": status_counts,
        "min_date": min(days),
        "max_date": max(days),
        "unique_days": len(set(days)),
        "notes": SOURCE_NOTES[source],
        "aggregate": aggregate,
        "status_daily": status_daily,
        "hourly_heatmap": hourly_heatmap,
        "ticket_tiers": ticket_tiers,
        "launch_pulse": launch_pulse,
        "zero_spend_monthly": zero_spend_monthly,
        "hotmart_geo": hotmart_geo,
        "issues": issues,
    }


def commit_parsed_source(
    conn: sqlite3.Connection,
    parsed: dict,
    actor_name: str = "Local CLI",
    actor_roll: str = "CLI",
) -> None:
    """Atomically replace a single source inside an open SQLite transaction."""
    source = parsed["source"]
    conn.execute("DELETE FROM daily_metrics WHERE source = ?", (source,))
    conn.execute("DELETE FROM import_issues WHERE source = ?", (source,))
    if source == "hotmart_sales":
        conn.execute("DELETE FROM hotmart_status_daily")
        conn.execute("DELETE FROM hotmart_hourly_heatmap")
        conn.execute("DELETE FROM hotmart_ticket_tiers")
        conn.execute("DELETE FROM hotmart_launch_pulse")
    if source == "meta":
        conn.execute("DELETE FROM meta_zero_spend_monthly")

    for (day, currency), values in parsed["aggregate"].items():
        fields = {"source": source, "day": day, "currency": currency, **values}
        cols = [k for k, v in fields.items() if v is not None]
        conn.execute(
            f"INSERT INTO daily_metrics ({','.join(cols)}) VALUES ({','.join('?' for _ in cols)})",
            [fields[k] for k in cols],
        )

    if source == "meta" and parsed.get("zero_spend_monthly"):
        conn.executemany(
            "INSERT INTO meta_zero_spend_monthly (month, zero_spend_rows, zero_spend_purchases, zero_spend_value) VALUES (?, ?, ?, ?)",
            [
                (month, int(vals[0]), vals[1], round(vals[2], 2))
                for month, vals in sorted(parsed["zero_spend_monthly"].items())
            ],
        )

    if source == "hotmart_sales":
        conn.executemany(
            "INSERT INTO hotmart_status_daily (day, currency, status, row_count, amount_sum) VALUES (?, ?, ?, ?, ?)",
            [(day, cur, st, int(vals[0]), round(vals[1], 2)) for (day, cur, st), vals in parsed["status_daily"].items()],
        )
        conn.executemany(
            "INSERT INTO hotmart_hourly_heatmap (currency, weekday, hour, completed_count, completed_amount) VALUES (?, ?, ?, ?, ?)",
            [(cur, wd, hr, int(vals[0]), round(vals[1], 2)) for (cur, wd, hr), vals in parsed["hourly_heatmap"].items()],
        )
        conn.executemany(
            "INSERT INTO hotmart_ticket_tiers (day, currency, tier_code, tier_label, sort_order, tx_count, amount_sum) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [(day, cur, tc, label, order, int(vals[0]), round(vals[1], 2)) for (day, cur, tc), (label, order, vals) in parsed["ticket_tiers"].items()],
        )
        if parsed.get("launch_pulse"):
            conn.executemany(
                "INSERT INTO hotmart_launch_pulse (day, currency, slot_minute, tx_count, amount_sum) VALUES (?, ?, ?, ?, ?)",
                [
                    (day, cur, slot, int(vals[0]), round(vals[1], 2))
                    for (day, cur, slot), vals in parsed["launch_pulse"].items()
                ],
            )
        write_geo_tables(conn, parsed.get("hotmart_geo"))

    conn.executemany(
        "INSERT INTO import_issues (source, row_number, day, rule_code, disposition, message) VALUES (?, ?, ?, ?, ?, ?)",
        parsed["issues"],
    )

    conn.execute(
        """
        INSERT OR REPLACE INTO imports (
          source, filename, sha256, imported_at, accepted_rows, rejected_rows,
          min_date, max_date, notes, excluded_rows, status_counts, quarantined_fields,
          actor_name, actor_roll
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            source,
            parsed["filename"],
            parsed["sha256"],
            datetime.now(timezone.utc).isoformat(timespec="seconds"),
            parsed["accepted_rows"],
            parsed["rejected_rows"],
            parsed["min_date"],
            parsed["max_date"],
            parsed["notes"],
            parsed["excluded_rows"],
            json.dumps(parsed["status_counts"], sort_keys=True),
            parsed["quarantined_fields"],
            actor_name,
            actor_roll,
        ),
    )


def import_source(
    conn: sqlite3.Connection,
    source: str,
    filename: str,
    fmt: str | tuple[str, ...],
    actor_name: str = "Local CLI",
    actor_roll: str = "CLI",
) -> None:
    """Read a packaged/local CSV file from DATA and commit its aggregates."""
    path = DATA / filename
    if not path.exists():
        print(f"warning: {path} is absent; {source} was not imported", file=sys.stderr)
        return
    formats = (fmt,) if isinstance(fmt, str) else fmt
    parsed = parse_csv_bytes(source, filename, path.read_bytes(), formats=formats)
    commit_parsed_source(conn, parsed, actor_name=actor_name, actor_roll=actor_roll)


def run_import(actor_name: str = "Local CLI", actor_roll: str = "CLI") -> None:
    """Import all configured local CSV sources into SQLite."""
    with closing(connect()) as conn, conn:
        for source, (filename, formats) in SOURCES.items():
            import_source(conn, source, filename, formats, actor_name=actor_name, actor_roll=actor_roll)
    print(f"Imported dashboard aggregates into {DB}")


def stage_upload_preview(source: str, filename: str, raw: bytes) -> dict:
    """Validate an uploaded CSV, check date-coverage shrink risk, and stage for confirmation."""
    parsed = parse_csv_bytes(source, filename, raw)
    PENDING_DIR.mkdir(parents=True, exist_ok=True)
    upload_id = uuid.uuid4().hex
    now = datetime.now(timezone.utc)
    expires_at = (now + timedelta(seconds=PREVIEW_TTL_SECONDS)).isoformat(timespec="seconds")

    shrink_warning: str | None = None
    if DB.exists():
        with closing(connect(read_only=True)) as conn:
            existing = conn.execute("SELECT min_date, max_date, accepted_rows FROM imports WHERE source = ?", (source,)).fetchone()
            if existing:
                if existing["min_date"] and parsed["min_date"] > existing["min_date"]:
                    shrink_warning = (
                        f"New file starts at {parsed['min_date']}, later than current history ({existing['min_date']}). "
                        "Confirming will replace older records."
                    )
                elif existing["max_date"] and parsed["max_date"] < existing["max_date"]:
                    shrink_warning = (
                        f"New file ends at {parsed['max_date']}, earlier than current history ({existing['max_date']}). "
                        "Confirming will remove newer records."
                    )
                elif existing["accepted_rows"] and parsed["accepted_rows"] < existing["accepted_rows"] * 0.8:
                    shrink_warning = (
                        f"Accepted rows ({parsed['accepted_rows']:,}) are more than 20% lower than "
                        f"the active import ({existing['accepted_rows']:,})."
                    )

    raw_path = PENDING_DIR / f"{upload_id}.csv"
    meta_path = PENDING_DIR / f"{upload_id}.json"
    raw_path.write_bytes(raw)
    meta = {
        "upload_id": upload_id,
        "source": source,
        "filename": filename,
        "sha256": parsed["sha256"],
        "bytes": len(raw),
        "created_at": now.isoformat(timespec="seconds"),
        "expires_at": expires_at,
        "accepted_rows": parsed["accepted_rows"],
        "rejected_rows": parsed["rejected_rows"],
        "excluded_rows": parsed["excluded_rows"],
        "quarantined_fields": parsed["quarantined_fields"],
        "status_counts": parsed["status_counts"],
        "min_date": parsed["min_date"],
        "max_date": parsed["max_date"],
        "unique_days": parsed["unique_days"],
        "shrink_warning": shrink_warning,
        "sample_issues": [
            {"row_number": r[1], "day": r[2], "rule_code": r[3], "disposition": r[4], "message": r[5]}
            for r in parsed["issues"][:10]
        ],
    }
    meta_path.write_text(json.dumps(meta), encoding="utf-8")
    return meta


def confirm_upload(
    upload_id: str,
    expected_sha256: str,
    actor_name: str = "Local Analyst",
    actor_roll: str = "TEAM",
) -> dict:
    """Verify staged preview identity & TTL, then atomically replace that source."""
    meta_path = PENDING_DIR / f"{upload_id}.json"
    raw_path = PENDING_DIR / f"{upload_id}.csv"
    if not meta_path.exists() or not raw_path.exists():
        raise FileNotFoundError("Staged upload not found or already finalized.")
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    if datetime.now(timezone.utc) > datetime.fromisoformat(meta["expires_at"]):
        meta_path.unlink(missing_ok=True)
        raw_path.unlink(missing_ok=True)
        raise TimeoutError("Preview expired after 15 minutes. Please validate the file again.")

    raw = raw_path.read_bytes()
    actual_sha256 = hashlib.sha256(raw).hexdigest()
    if actual_sha256 != expected_sha256 or actual_sha256 != meta["sha256"]:
        raise ValueError("File digest mismatch; staged file failed integrity verification.")

    parsed = parse_csv_bytes(meta["source"], meta["filename"], raw)
    with closing(connect()) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        commit_parsed_source(conn, parsed, actor_name=actor_name, actor_roll=actor_roll)

    meta_path.unlink(missing_ok=True)
    raw_path.unlink(missing_ok=True)
    return {
        "status": "committed",
        "source": parsed["source"],
        "accepted_rows": parsed["accepted_rows"],
        "rejected_rows": parsed["rejected_rows"],
        "excluded_rows": parsed["excluded_rows"],
        "quarantined_fields": parsed["quarantined_fields"],
        "sha256": parsed["sha256"],
        "actor_name": actor_name,
        "actor_roll": actor_roll,
    }


def cancel_upload(upload_id: str) -> bool:
    """Discard a pending staged upload and return whether it existed."""
    meta_path = PENDING_DIR / f"{upload_id}.json"
    raw_path = PENDING_DIR / f"{upload_id}.csv"
    existed = meta_path.exists() or raw_path.exists()
    meta_path.unlink(missing_ok=True)
    raw_path.unlink(missing_ok=True)
    return existed


def get_preferences() -> dict[str, str]:
    """Read persisted UI preferences such as selected currency view."""
    defaults = {"currency": "ALL"}
    if not DB.exists():
        return defaults
    with closing(connect(read_only=True)) as conn:
        rows = conn.execute("SELECT key, value FROM preferences").fetchall()
        for row in rows:
            defaults[row["key"]] = row["value"]
    return defaults


def set_preference(key: str, value: str) -> dict[str, str]:
    """Persist a validated preference in SQLite."""
    if key == "currency" and value not in ("ALL", "BRL", "USD"):
        raise ValueError("Currency preference must be ALL, BRL, or USD.")
    with closing(connect()) as conn, conn:
        conn.execute(
            "INSERT OR REPLACE INTO preferences (key, value, updated_at) VALUES (?, ?, ?)",
            (key, value, datetime.now(timezone.utc).isoformat(timespec="seconds")),
        )
    return get_preferences()


def _calendar_coverage(trends: list[dict], imports: list[dict]) -> dict:
    """Build compact per-day coverage flags across all days between min and max imported dates."""
    bounds = [d for item in imports for d in (item.get("min_date"), item.get("max_date")) if d]
    if not bounds:
        return {"min_date": None, "max_date": None, "days": []}
    start_d = datetime.strptime(min(bounds), "%Y-%m-%d").date()
    end_d = datetime.strptime(max(bounds), "%Y-%m-%d").date()

    by_day_source: dict[tuple[str, str], dict] = {}
    for t in trends:
        by_day_source[(t["day"], t["source"])] = t

    days_list = []
    cur = start_d
    while cur <= end_d:
        iso = cur.isoformat()
        m_row = by_day_source.get((iso, "meta"))
        ig_row = by_day_source.get((iso, "instagram"))
        hm_row = by_day_source.get((iso, "hotmart_sales"))

        meta_state = "missing"
        if m_row:
            if (m_row.get("ad_spend") or 0) > 0 and (m_row.get("purchases") or 0) == 0:
                meta_state = "zero_conv"
            else:
                meta_state = "ok"

        ig_state = "missing"
        if ig_row:
            ig_state = "quarantined" if ig_row.get("interactions") is None else "ok"

        hm_state = "ok" if hm_row else "missing"
        days_list.append({"day": iso, "meta": meta_state, "instagram": ig_state, "hotmart": hm_state})
        cur += timedelta(days=1)

    return {"min_date": start_d.isoformat(), "max_date": end_d.isoformat(), "days": days_list}


def query_summary(start: str | None, end: str | None) -> dict:
    """Query validated daily aggregates, Hotmart analytics, and audit summaries."""
    if not DB.exists():
        return {"available": False, "message": "No local import found. Run: npm run data:import"}
    where, args = [], []
    if start:
        where.append("day >= ?")
        args.append(start)
    if end:
        where.append("day <= ?")
        args.append(end)
    clause = " WHERE " + " AND ".join(where) if where else ""

    with closing(connect(read_only=True)) as conn:
        rows = conn.execute(
            """
            SELECT source, currency,
                   SUM(ad_spend) ad_spend,
                   SUM(impressions) impressions,
                   SUM(link_clicks) link_clicks,
                   SUM(purchases) purchases,
                   SUM(attributed_revenue) revenue,
                   SUM(profile_visits) profile_visits,
                   SUM(views) views,
                   SUM(interactions) interactions,
                   SUM(ad_rows) ad_rows,
                   SUM(zero_spend_purchases) zero_spend_purchases
            FROM daily_metrics
            """ + clause + " GROUP BY source, currency",
            args,
        ).fetchall()

        imports = [dict(row) for row in conn.execute("SELECT * FROM imports ORDER BY source")]
        trends = [
            dict(row)
            for row in conn.execute(
                """
                SELECT day, source, currency,
                       SUM(ad_spend) ad_spend,
                       SUM(impressions) impressions,
                       SUM(link_clicks) link_clicks,
                       SUM(purchases) purchases,
                       SUM(attributed_revenue) revenue,
                       SUM(profile_visits) profile_visits,
                       SUM(views) views,
                       SUM(reach) reach,
                       SUM(interactions) interactions,
                       SUM(ad_rows) ad_rows,
                       SUM(zero_spend_purchases) zero_spend_purchases
                FROM daily_metrics
                """ + clause + " GROUP BY day, source, currency ORDER BY day",
                args,
            )
        ]

        hm_statuses = [
            dict(row)
            for row in conn.execute(
                "SELECT currency, status, SUM(row_count) count, ROUND(SUM(amount_sum), 2) amount "
                "FROM hotmart_status_daily" + clause + " GROUP BY currency, status ORDER BY count DESC",
                args,
            )
        ]
        hm_status_monthly = [
            dict(row)
            for row in conn.execute(
                "SELECT substr(day, 1, 7) month, currency, status, SUM(row_count) count, ROUND(SUM(amount_sum), 2) amount "
                "FROM hotmart_status_daily" + clause + " GROUP BY month, currency, status ORDER BY month",
                args,
            )
        ]
        hm_tiers = [
            dict(row)
            for row in conn.execute(
                "SELECT currency, tier_code, tier_label, sort_order, SUM(tx_count) count, ROUND(SUM(amount_sum), 2) amount "
                "FROM hotmart_ticket_tiers" + clause + " GROUP BY currency, tier_code, tier_label, sort_order ORDER BY sort_order",
                args,
            )
        ]
        hm_heatmap = [
            dict(row)
            for row in conn.execute(
                "SELECT currency, weekday, hour, completed_count count, ROUND(completed_amount, 2) amount "
                "FROM hotmart_hourly_heatmap ORDER BY currency, weekday, hour"
            )
        ]
        issue_summary = [
            dict(row)
            for row in conn.execute(
                "SELECT source, rule_code, disposition, COUNT(*) count FROM import_issues "
                "GROUP BY source, rule_code, disposition ORDER BY count DESC"
            )
        ]
        recent_issues = [
            dict(row)
            for row in conn.execute(
                "SELECT source, row_number, day, rule_code, disposition, message "
                "FROM import_issues ORDER BY id ASC LIMIT 60"
            )
        ]
        full_trends = trends if not clause else [
            dict(row)
            for row in conn.execute(
                "SELECT day, source, interactions, ad_spend, purchases FROM daily_metrics ORDER BY day"
            )
        ]
        pref_rows = conn.execute("SELECT key, value FROM preferences").fetchall()
        prefs = {"currency": "ALL", **{r["key"]: r["value"] for r in pref_rows}}

    for trend in trends:
        if trend["source"] == "meta":
            trend.pop("reach", None)

    by_source = [
        {key: (round(value, 2) if isinstance(value, float) else value) for key, value in dict(row).items()}
        for row in rows
    ]
    instagram_days = [row for row in trends if row["source"] == "instagram"]
    latest_instagram = instagram_days[-1] if instagram_days else None

    return {
        "available": True,
        "has_data": bool(by_source),
        "range": {"start": start, "end": end},
        "preferences": prefs,
        "by_source": by_source,
        "imports": imports,
        "trends": trends,
        "hotmart_statuses": hm_statuses,
        "hotmart_status_monthly": hm_status_monthly,
        "hotmart_ticket_tiers": hm_tiers,
        "hotmart_hourly_heatmap": hm_heatmap,
        "issue_summary": issue_summary,
        "recent_issues": recent_issues,
        "calendar_coverage": _calendar_coverage(full_trends, imports),
        "latest_instagram_reach": (
            {"day": latest_instagram["day"], "reach": latest_instagram["reach"]}
            if latest_instagram
            else None
        ),
        "definitions": {
            "reach": "Reach is not aggregated across daily Instagram observations or Meta ad rows because it is not a unique audience total at that grain.",
            "meta_revenue": "Meta Purchase Conversion Value (BRL, attributed)",
            "hotmart_revenue": "Completed Hotmart Amount Received by Producer, grouped by settlement currency",
            "roas": "Meta attributed revenue / Meta ad spend; unavailable when spend is zero",
            "mer": "Aggregate Hotmart BRL receipts / Meta BRL ad spend (macro blend ratio; not customer-level attribution)",
        },
    }


def query_issues(limit: int = 500) -> list[dict]:
    """Return sanitized validation, exclusion, and field-quarantine records."""
    if not DB.exists():
        return []
    with closing(connect(read_only=True)) as conn:
        return [
            dict(row)
            for row in conn.execute(
                "SELECT source, row_number, day, rule_code, disposition, message FROM import_issues ORDER BY id ASC LIMIT ?",
                (limit,),
            )
        ]


def query_lineage() -> dict:
    """Return full KPI-to-CSV-to-SQL lineage specifications for X-Ray inspection."""
    imports = []
    if DB.exists():
        with closing(connect(read_only=True)) as conn:
            imports = [dict(row) for row in conn.execute("SELECT * FROM imports ORDER BY source")]

    return {
        "database_path": ".memory/dashboard/dashboard.sqlite (aggregates) + account.sqlite (auth)",
        "imports": imports,
        "kpi_specs": [
            {
                "id": "hotmart_brl",
                "label": "Hotmart Settled Revenue (BRL)",
                "csv_file": "Hotmart_Sales_Anonymized_EN.csv",
                "csv_columns": ["Sale Date", "Settlement Currency", "Amount Received by Producer", "Status"],
                "validation_rule": "Accepts %d/%m/%Y %H:%M:%S and %d/%m/%Y %H:%M where Status == 'completed' & Currency == 'BRL'. Recovers 2,845 BRL minute-precision sales.",
                "sql_query": "SELECT SUM(attributed_revenue), SUM(purchases) FROM daily_metrics WHERE source='hotmart_sales' AND currency='BRL'",
                "guardrail": "Never merged with Meta Purchase Conversion Value or USD settlements.",
            },
            {
                "id": "meta_roas",
                "label": "Meta Attributed ROAS & Spend",
                "csv_file": "Meta_Ads_Anonymized_EN.csv",
                "csv_columns": ["Day", "Currency", "Amount Spent (BRL)", "Impressions", "Reach", "Link Clicks", "Purchases", "Purchase Conversion Value"],
                "validation_rule": "Requires valid %m/%d/%Y date, BRL currency, and non-negative spend/impressions/reach. Blank clicks/purchases = 0.0.",
                "sql_query": "SELECT SUM(attributed_revenue) / NULLIF(SUM(ad_spend), 0) FROM daily_metrics WHERE source='meta' AND currency='BRL'",
                "guardrail": "Reach is validated per row but omitted from daily sums to prevent double-counting.",
            },
            {
                "id": "instagram_organic",
                "label": "Instagram Organic Traffic",
                "csv_file": "data_instagram.csv",
                "csv_columns": ["Date", "Profile Visits", "Views", "Reach", "Content Interactions", "Instagram Link Clicks"],
                "validation_rule": "Field-level quarantine: negative Content Interactions sets interactions=NULL on 190 rows while retaining valid Visits, Views, Reach, and Link Clicks.",
                "sql_query": "SELECT SUM(profile_visits), SUM(link_clicks), SUM(views) FROM daily_metrics WHERE source='instagram'",
                "guardrail": "Daily Reach is never summed across days; latest single-day observation is shown separately.",
            },
            {
                "id": "hotmart_geo_and_coprod",
                "label": "Hotmart Geography, Products & Est. Coproducer Split",
                "csv_file": "Hotmart_Sales_Anonymized_EN.csv",
                "csv_columns": ["Product Code", "Affiliate Name", "Payment Type", "Purchase Currency", "Country", "State", "City", "Neighborhood (k>=5)", "Estimated Coproducer Residual (BRL)"],
                "validation_rule": "PII columns stripped before storage; neighborhoods with <5 orders rolled into 'Other (<5 orders)'; dirty city strings normalized and audited. Column L formula: (H*0.918)-2-K (BRL) or (R*0.918)-2-P (FX BRL).",
                "sql_query": "SELECT state, city, SUM(row_count), SUM(producer_sum), SUM(coproducer_est_brl_sum) FROM hotmart_geo_agg WHERE status='completed' GROUP BY state, city",
                "guardrail": "USD Producer K is never summed with BRL Coproducer L; Meta Ads has no regional columns so lifts are framed as hypotheses.",
            },
        ],
    }


def query_geography() -> dict:
    """Return full geography, product-affinity, payment-friction, bundle, FX, and audit payload."""
    if not DB.exists():
        return {"available": False}
    with closing(connect(read_only=True)) as conn:
        return query_geography_payload(conn)


def query_hotmart_overview_filter(
    start: str | None = None,
    end: str | None = None,
    recipient: str = "producer",
    product: str = "ALL",
    affiliate: str = "ALL",
    status: str = "completed",
) -> dict:
    """Filter Hotmart Overview headline cards by recipient split, product, affiliate, and status."""
    if not DB.exists():
        return {"available": False, "options": {"products": [], "affiliates": [], "statuses": []}}
    with closing(connect(read_only=True)) as conn:
        return query_hotmart_filter(conn, start, end, recipient, product, affiliate, status)


def query_hotmart_monthly_dims_export() -> dict:
    """Export compact monthly dimension rollups for Cloudflare Workers D1 caching."""
    if not DB.exists():
        return {"available": False, "rows": [], "options": {"products": [], "affiliates": [], "statuses": []}}
    with closing(connect(read_only=True)) as conn:
        return query_hotmart_monthly_dims(conn)


def query_geography_monthly_export(start: str | None = None, end: str | None = None) -> dict:
    """Return monthly geo rollup rows optionally bounded by start/end ISO dates."""
    if not DB.exists():
        return {"available": False, "rows": []}
    with closing(connect(read_only=True)) as conn:
        pack = query_hotmart_geo_monthly(conn)
    if not pack.get("available"):
        return pack
    sm = start[:7] if start else None
    em = end[:7] if end else None
    if sm or em:
        pack["rows"] = [r for r in pack["rows"] if (not sm or r[0] >= sm) and (not em or r[0] <= em)]
    return pack


BRAZIL_HOLIDAYS_2025: list[tuple[str, str, str]] = [
    ("2025-01-01", "New Year's Day", "holiday"),
    ("2025-03-04", "Carnaval", "holiday"),
    ("2025-04-18", "Good Friday", "holiday"),
    ("2025-04-21", "Tiradentes Day", "holiday"),
    ("2025-05-01", "Labour Day", "holiday"),
    ("2025-05-11", "Dia das Maes (Mother's Day)", "retail"),
    ("2025-06-12", "Dia dos Namorados", "retail"),
    ("2025-06-19", "Corpus Christi", "holiday"),
    ("2025-09-07", "Independence Day", "holiday"),
    ("2025-10-12", "Nossa Senhora Aparecida", "holiday"),
    ("2025-11-02", "All Souls' Day", "holiday"),
    ("2025-11-15", "Republic Day", "holiday"),
    ("2025-11-20", "Black Consciousness Day", "holiday"),
    ("2025-11-28", "Black Friday", "retail"),
    ("2025-12-25", "Christmas Day", "holiday"),
]


def _brazil_paydays_2025() -> set[str]:
    """Compute the 5th business day (Mon-Fri excluding national holidays) for each month of 2025."""
    holiday_set = {d for d, _, kind in BRAZIL_HOLIDAYS_2025 if kind == "holiday"}
    paydays: set[str] = set()
    for month in range(1, 13):
        biz = 0
        cur = datetime(2025, month, 1)
        while cur.month == month:
            iso = cur.date().isoformat()
            if cur.weekday() < 5 and iso not in holiday_set:
                biz += 1
                if biz == 5:
                    paydays.add(iso)
                    break
            cur += timedelta(days=1)
    return paydays


def query_enrichment(start: str | None = None, end: str | None = None) -> dict:
    """Return enriched analytics: Pareto/Gini curve, launch burst pulse, monthly risk, zero-spend lag, IG breakpoint, Brazil calendar."""
    if not DB.exists():
        return {"available": False}

    # Ensure newer enrichment tables exist on read without forcing writes
    with closing(connect(read_only=True)) as conn:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        where, params = ["source = 'hotmart_sales'", "currency = 'BRL'"], []
        if start:
            where.append("day >= ?")
            params.append(start)
        if end:
            where.append("day <= ?")
            params.append(end)
        hm_daily = [
            dict(r)
            for r in conn.execute(
                f"SELECT day, purchases, attributed_revenue FROM daily_metrics WHERE {' AND '.join(where)} ORDER BY day ASC",
                params,
            )
        ]

        # 1. Pareto / Gini concentration curve on completed Hotmart BRL days
        revs = sorted((float(r["attributed_revenue"] or 0.0) for r in hm_daily), reverse=True)
        total_rev = sum(revs) or 1.0
        n_days = len(revs)
        pareto_points: list[dict] = [{"day_pct": 0.0, "rev_pct": 0.0}]
        days_for_80 = n_days
        cum = 0.0
        found_80 = False
        for i, val in enumerate(revs, start=1):
            cum += val
            rev_pct = (cum / total_rev) * 100.0
            day_pct = (i / n_days) * 100.0
            if not found_80 and rev_pct >= 80.0:
                days_for_80 = i
                found_80 = True
            if n_days <= 40 or i % max(1, n_days // 36) == 0 or i == n_days:
                pareto_points.append({"day_pct": round(day_pct, 1), "rev_pct": round(rev_pct, 1)})
        # Standard Gini index on ascending daily revenues
        asc = sorted(revs)
        gini = 0.0
        if n_days > 1 and total_rev > 0:
            gini = (2.0 * sum((idx + 1) * v for idx, v in enumerate(asc))) / (n_days * total_rev) - (n_days + 1.0) / n_days
            gini = max(0.0, min(1.0, gini))

        # 2. Monthly checkout risk trend (overdue vs canceled/refunded/chargeback)
        st_where, st_params = ["currency = 'BRL'"], []
        if start:
            st_where.append("day >= ?")
            st_params.append(start)
        if end:
            st_where.append("day <= ?")
            st_params.append(end)
        st_rows = conn.execute(
            f"""
            SELECT substr(day, 1, 7) AS month, status, SUM(row_count) AS cnt, SUM(amount_sum) AS amt
            FROM hotmart_status_daily
            WHERE {' AND '.join(st_where)}
            GROUP BY month, status
            ORDER BY month ASC
            """,
            st_params,
        ).fetchall()
        month_buckets: dict[str, dict] = {}
        for r in st_rows:
            mb = month_buckets.setdefault(
                r["month"],
                {
                    "month": r["month"],
                    "completed": 0,
                    "completed_brl": 0.0,
                    "overdue": 0,
                    "overdue_brl": 0.0,
                    "canceled": 0,
                    "expired": 0,
                    "refunded": 0,
                    "chargeback": 0,
                    "loss_brl": 0.0,
                },
            )
            st = r["status"]
            cnt = int(r["cnt"] or 0)
            amt = float(r["amt"] or 0.0)
            if st == "completed":
                mb["completed"] += cnt
                mb["completed_brl"] += amt
            elif st == "overdue":
                mb["overdue"] += cnt
                mb["overdue_brl"] += amt
            elif st in ("canceled", "expired", "refunded", "chargeback"):
                mb[st] += cnt
                mb["loss_brl"] += amt
        monthly_risk = []
        for mb in month_buckets.values():
            attempts = mb["completed"] + mb["overdue"] + mb["canceled"] + mb["expired"] + mb["refunded"] + mb["chargeback"]
            denom = max(1, attempts)
            rev_cnt = mb["refunded"] + mb["chargeback"]
            monthly_risk.append(
                {
                    **mb,
                    "attempts": attempts,
                    "completed_brl": round(mb["completed_brl"], 2),
                    "overdue_brl": round(mb["overdue_brl"], 2),
                    "loss_brl": round(mb["loss_brl"], 2),
                    "overdue_pct": round((mb["overdue"] / denom) * 100.0, 1),
                    "refund_cancel_pct": round(((mb["canceled"] + rev_cnt) / denom) * 100.0, 1),
                    "expired_pct": round((mb["expired"] / denom) * 100.0, 1),
                    "aov_brl": round(mb["completed_brl"] / mb["completed"], 2) if mb["completed"] > 0 else 0.0,
                }
            )

        # 3. Top launch days 15-minute intraday pulse
        launch_days: list[dict] = []
        if "hotmart_launch_pulse" in tables:
            top_days = sorted(hm_daily, key=lambda r: float(r["attributed_revenue"] or 0.0), reverse=True)[:5]
            for td in top_days:
                d_str = td["day"]
                bins = conn.execute(
                    "SELECT slot_minute, tx_count, amount_sum FROM hotmart_launch_pulse WHERE day = ? AND currency = 'BRL' ORDER BY slot_minute ASC",
                    (d_str,),
                ).fetchall()
                if not bins:
                    continue
                by_slot = {int(b["slot_minute"]): (int(b["tx_count"]), float(b["amount_sum"])) for b in bins}
                # Emit hourly bars (0..23) + peak 15-min burst metadata for crisp chart readability
                hourly = []
                for hr in range(24):
                    hc = sum(by_slot.get(hr * 60 + m, (0, 0.0))[0] for m in (0, 15, 30, 45))
                    ha = sum(by_slot.get(hr * 60 + m, (0, 0.0))[1] for m in (0, 15, 30, 45))
                    hourly.append({"hour": hr, "count": hc, "amount": round(ha, 2)})
                peak_slot, (peak_cnt, peak_amt) = max(by_slot.items(), key=lambda kv: kv[1][0])
                ph, pm = divmod(peak_slot, 60)
                launch_days.append(
                    {
                        "day": d_str,
                        "total_orders": int(td["purchases"] or 0),
                        "total_brl": round(float(td["attributed_revenue"] or 0.0), 2),
                        "peak_15m_label": f"{ph:02d}:{pm:02d} to {ph:02d}:{pm + 14:02d}",
                        "peak_15m_orders": peak_cnt,
                        "peak_15m_brl": round(peak_amt, 2),
                        "hourly": hourly,
                    }
                )

        # 4. Meta zero-spend lagged purchases monthly table
        meta_zero_spend: list[dict] = []
        if "meta_zero_spend_monthly" in tables:
            zs_rows = conn.execute(
                "SELECT month, zero_spend_rows, zero_spend_purchases, zero_spend_value FROM meta_zero_spend_monthly ORDER BY month ASC"
            ).fetchall()
            meta_zero_spend = [
                {
                    "month": r["month"],
                    "zero_spend_rows": int(r["zero_spend_rows"]),
                    "zero_spend_purchases": int(r["zero_spend_purchases"]),
                    "zero_spend_value": round(float(r["zero_spend_value"]), 2),
                }
                for r in zs_rows
            ]

        # 5. Instagram Views schema breakpoint
        ig_rows = conn.execute(
            "SELECT day, COALESCE(views, 0) AS views FROM daily_metrics WHERE source = 'instagram' ORDER BY day ASC"
        ).fetchall()
        zero_views_days = sum(1 for r in ig_rows if float(r["views"]) == 0.0)
        nonzero_ig = [r for r in ig_rows if float(r["views"]) > 0.0]
        peak_ig = max(nonzero_ig, key=lambda r: float(r["views"])) if nonzero_ig else None
        ig_breakpoint = {
            "total_days": len(ig_rows),
            "zero_views_days": zero_views_days,
            "active_views_days": len(nonzero_ig),
            "first_active_date": nonzero_ig[0]["day"] if nonzero_ig else None,
            "peak_views_date": peak_ig["day"] if peak_ig else None,
            "peak_views_count": int(peak_ig["views"]) if peak_ig else 0,
        }

        # 6. Brazil 2025 Holidays & 5th-business-day Paydays overlay
        hm_map = {r["day"]: (int(r["purchases"] or 0), float(r["attributed_revenue"] or 0.0)) for r in hm_daily}
        paydays = _brazil_paydays_2025()
        avg_daily_brl = (sum(r[1] for r in hm_map.values()) / max(1, len(hm_map))) if hm_map else 0.0
        payday_brl = [hm_map[d][1] for d in sorted(paydays) if d in hm_map]
        holiday_only = [hm_map[d][1] for d, _, kind in BRAZIL_HOLIDAYS_2025 if kind == "holiday" and d in hm_map]
        normal_brl = [
            v
            for d, (_, v) in hm_map.items()
            if d not in paydays and d not in {x[0] for x in BRAZIL_HOLIDAYS_2025}
        ]
        brazil_events = [
            {
                "day": d,
                "name": name,
                "kind": kind,
                "orders": hm_map.get(d, (0, 0.0))[0],
                "hotmart_brl": round(hm_map.get(d, (0, 0.0))[1], 2),
            }
            for d, name, kind in BRAZIL_HOLIDAYS_2025
        ]
        brazil_summary = {
            "payday_count": len(payday_brl),
            "payday_avg_brl": round(sum(payday_brl) / max(1, len(payday_brl)), 2),
            "holiday_avg_brl": round(sum(holiday_only) / max(1, len(holiday_only)), 2),
            "normal_avg_brl": round(sum(normal_brl) / max(1, len(normal_brl)), 2),
            "overall_avg_brl": round(avg_daily_brl, 2),
            "payday_dates": sorted(paydays),
            "events": brazil_events,
        }

        overdue_pool_row = conn.execute(
            "SELECT COALESCE(SUM(row_count), 0) AS cnt, COALESCE(SUM(amount_sum), 0) AS amt FROM hotmart_status_daily WHERE currency = 'BRL' AND status = 'overdue'"
        ).fetchone()
        meta_tot_row = conn.execute(
            "SELECT COALESCE(SUM(ad_spend), 0) AS spend, COALESCE(SUM(attributed_revenue), 0) AS rev FROM daily_metrics WHERE source = 'meta' AND currency = 'BRL'"
        ).fetchone()

    return {
        "available": True,
        "pareto_gini": {
            "gini_index": round(gini, 3),
            "active_days": n_days,
            "days_for_80_pct": days_for_80,
            "days_for_80_pct_share": round((days_for_80 / max(1, n_days)) * 100.0, 1),
            "total_brl": round(total_rev, 2) if n_days > 0 else 0.0,
            "curve": pareto_points,
        },
        "monthly_risk": monthly_risk,
        "launch_pulse": launch_days,
        "meta_zero_spend": {
            "total_rows": sum(m["zero_spend_rows"] for m in meta_zero_spend),
            "total_purchases": sum(m["zero_spend_purchases"] for m in meta_zero_spend),
            "total_value": round(sum(m["zero_spend_value"] for m in meta_zero_spend), 2),
            "months": meta_zero_spend,
        },
        "ig_views_breakpoint": ig_breakpoint,
        "brazil_calendar": brazil_summary,
        "simulator_inputs": {
            "overdue_orders": int(overdue_pool_row["cnt"]) if overdue_pool_row else 0,
            "overdue_pool_brl": round(float(overdue_pool_row["amt"]), 2) if overdue_pool_row else 0.0,
            "settled_brl": round(total_rev, 2) if n_days > 0 else 0.0,
            "meta_spend_brl": round(float(meta_tot_row["spend"]), 2) if meta_tot_row else 0.0,
            "meta_attributed_brl": round(float(meta_tot_row["rev"]), 2) if meta_tot_row else 0.0,
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("import")
    serve = sub.add_parser("serve")
    serve.add_argument("--port", type=int, default=8787)
    args = parser.parse_args()
    if args.command == "import":
        run_import()
    else:
        import uvicorn

        uvicorn.run("tools.dashboard_api:app", host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
