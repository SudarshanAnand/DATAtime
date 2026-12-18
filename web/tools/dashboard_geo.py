"""Enriched Hotmart dimension, geography, payment friction, bundle, FX, and Chi-square lift analytics."""
from __future__ import annotations

import csv
import json
import math
import sqlite3
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parents[1] / "data"

PRODUCT_LABELS: dict[str, str] = {
    "Course_A_CODE": "Course A",
    "Course_A_Upgrade_CODE": "Course A Upgrade",
    "Course_B_CODE": "Course B",
    "Course_C_CODE": "Course C",
    "Reading_Club_Collection_01_CODE": "Reading Club 01",
    "Reading_Club_Collection_02_CODE": "Reading Club 02",
    "Reading_Club_Collection_03_CODE": "Reading Club 03",
}

# Official IBGE 2022 Demographic Census population per Brazilian state (total 203,080,756)
IBGE_STATE_POP_2022: dict[str, int] = {
    "SP": 44411238, "MG": 20539989, "RJ": 16055174, "BA": 14141626,
    "PR": 11444380, "RS": 10882965, "PE": 9058931,  "CE": 8794957,
    "PA": 8120131,  "SC": 7610361,  "GO": 7056495,  "MA": 6776699,
    "PB": 3974687,  "AM": 3941613,  "ES": 3833712,  "MT": 3658649,
    "RN": 3302729,  "PI": 3271199,  "AL": 3127683,  "DF": 2817381,
    "MS": 2757013,  "SE": 2210004,  "RO": 1581196,  "TO": 1511460,
    "AC": 830018,   "AP": 733759,   "RR": 636707,
}


def product_label(code: str) -> str:
    return PRODUCT_LABELS.get(code, code.replace("_CODE", "").replace("_", " "))


def _parse_dt(value: str, formats: tuple[str, ...]) -> datetime | None:
    s = (value or "").strip()
    if not s:
        return None
    for fmt in formats:
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def _num(value: str) -> float:
    cleaned = (value or "").strip().replace(",", "")
    if not cleaned:
        return 0.0
    try:
        v = float(cleaned)
        return v if math.isfinite(v) else 0.0
    except ValueError:
        return 0.0


def _chi2_p_approx(chi2: float, df: int) -> float:
    """Upper-tail p-value for Chi-square distribution using series/Wilson-Hilferty approximation."""
    if df <= 0 or chi2 <= 0:
        return 1.0
    # Wilson-Hilferty cube-root transformation to standard normal
    z = ((chi2 / df) ** (1.0 / 3.0) - (1.0 - 2.0 / (9.0 * df))) / math.sqrt(2.0 / (9.0 * df))
    return 0.5 * math.erfc(z / math.sqrt(2.0))


def _percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, max(0, int(round(pct * (len(sorted_vals) - 1)))))
    return round(sorted_vals[idx], 2)


def ensure_geo_tables(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS hotmart_dim_daily (
          day TEXT NOT NULL,
          currency TEXT NOT NULL,
          product_code TEXT NOT NULL,
          affiliate TEXT NOT NULL,
          status TEXT NOT NULL,
          payment_type TEXT NOT NULL,
          purchase_currency TEXT NOT NULL,
          row_count INTEGER NOT NULL,
          producer_sum REAL NOT NULL,
          coproducer_est_brl_sum REAL NOT NULL,
          converted_producer_brl_sum REAL NOT NULL,
          negative_coprod_rows INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY(day, currency, product_code, affiliate, status, payment_type, purchase_currency)
        );
        CREATE TABLE IF NOT EXISTS hotmart_geo_agg (
          country TEXT NOT NULL,
          state TEXT NOT NULL,
          city TEXT NOT NULL,
          product_code TEXT NOT NULL,
          affiliate TEXT NOT NULL,
          status TEXT NOT NULL,
          currency TEXT NOT NULL,
          row_count INTEGER NOT NULL,
          producer_sum REAL NOT NULL,
          coproducer_est_brl_sum REAL NOT NULL,
          converted_producer_brl_sum REAL NOT NULL,
          PRIMARY KEY(country, state, city, product_code, affiliate, status, currency)
        );
        CREATE TABLE IF NOT EXISTS hotmart_neighborhood_agg (
          state TEXT NOT NULL,
          city TEXT NOT NULL,
          neighborhood TEXT NOT NULL,
          status TEXT NOT NULL,
          currency TEXT NOT NULL,
          row_count INTEGER NOT NULL,
          producer_sum REAL NOT NULL,
          coproducer_est_brl_sum REAL NOT NULL,
          PRIMARY KEY(state, city, neighborhood, status, currency)
        );
        CREATE TABLE IF NOT EXISTS hotmart_payment_latency (
          payment_type TEXT PRIMARY KEY,
          completed_count INTEGER NOT NULL,
          median_minutes REAL NOT NULL,
          p90_minutes REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS hotmart_bundles_agg (
          product_a TEXT NOT NULL,
          product_b TEXT NOT NULL,
          co_purchase_days INTEGER NOT NULL,
          PRIMARY KEY(product_a, product_b)
        );
        CREATE TABLE IF NOT EXISTS hotmart_fx_breakdown (
          purchase_currency TEXT NOT NULL,
          settlement_currency TEXT NOT NULL,
          status TEXT NOT NULL,
          row_count INTEGER NOT NULL,
          sold_price_sum REAL NOT NULL,
          producer_settlement_sum REAL NOT NULL,
          converted_producer_brl_sum REAL NOT NULL,
          coproducer_est_brl_sum REAL NOT NULL,
          PRIMARY KEY(purchase_currency, settlement_currency, status)
        );
        CREATE TABLE IF NOT EXISTS hotmart_geo_meta (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS hotmart_geo_monthly (
          month TEXT NOT NULL,
          country TEXT NOT NULL,
          state TEXT NOT NULL,
          city TEXT NOT NULL,
          status TEXT NOT NULL,
          currency TEXT NOT NULL,
          row_count INTEGER NOT NULL,
          producer_sum REAL NOT NULL,
          coproducer_est_brl_sum REAL NOT NULL,
          converted_producer_brl_sum REAL NOT NULL,
          PRIMARY KEY(month, country, state, city, status, currency)
        );
        """
    )


def parse_hotmart_enriched(raw_rows: list[dict[str, str]], fieldnames: list[str], formats: tuple[str, ...]) -> dict | None:
    """Aggregate optional enriched Hotmart columns if present; return None for legacy 4-col CSVs."""
    if "Product Code" not in fieldnames and "City" not in fieldnames and "State" not in fieldnames:
        return None

    dim_daily: dict[tuple[str, str, str, str, str, str, str], list[float]] = {}
    geo_agg: dict[tuple[str, str, str, str, str, str, str], list[float]] = {}
    geo_monthly: dict[tuple[str, str, str, str, str, str], list[float]] = {}
    nb_agg: dict[tuple[str, str, str, str, str], list[float]] = {}
    fx_agg: dict[tuple[str, str, str], list[float]] = {}
    lat_map: dict[str, list[float]] = defaultdict(list)
    coupon_counts: Counter[str] = Counter()
    installment_counts: Counter[str] = Counter()
    negative_coprod_rows = 0

    for row in raw_rows:
        sale_dt = _parse_dt(row.get("Sale Date", ""), formats)
        if not sale_dt:
            continue
        day = sale_dt.date().isoformat()
        currency = (row.get("Settlement Currency") or "").strip() or "BRL"
        purchase_cur = (row.get("Purchase Currency") or "").strip() or currency
        status = (row.get("Status") or "").strip().lower()
        if not status:
            continue
        prod = (row.get("Product Code") or "").strip() or "Unknown"
        aff = (row.get("Affiliate Name") or "").strip() or "Unknown"
        pay = (row.get("Payment Type") or "").strip() or "Unknown"
        country = (row.get("Country") or "").strip() or "Unknown"
        state = (row.get("State") or "").strip() or "Unknown"
        city = (row.get("City") or "").strip() or "Unknown"
        nb = (row.get("Neighborhood") or "").strip()

        prod_amt = max(0.0, _num(row.get("Amount Received by Producer", "")))
        conv_prod = max(0.0, _num(row.get("Converted Amount Received by Producer", "")))
        coprod_raw = _num(row.get("Estimated Coproducer Residual (BRL)", ""))
        is_neg_coprod = 1.0 if coprod_raw < 0 else 0.0
        if coprod_raw < 0:
            negative_coprod_rows += 1
        # Keep raw sum for transparent audit while flagging negative rows
        coprod_val = coprod_raw

        sold_price = max(0.0, _num(row.get("Sold Product Price", "")))

        dk = (day, currency, prod, aff, status, pay, purchase_cur)
        dbk = dim_daily.setdefault(dk, [0.0, 0.0, 0.0, 0.0, 0.0])
        dbk[0] += 1.0
        dbk[1] += prod_amt
        dbk[2] += coprod_val
        dbk[3] += conv_prod
        dbk[4] += is_neg_coprod

        gk = (country, state, city, prod, aff, status, currency)
        gbk = geo_agg.setdefault(gk, [0.0, 0.0, 0.0, 0.0])
        gbk[0] += 1.0
        gbk[1] += prod_amt
        gbk[2] += coprod_val
        gbk[3] += conv_prod

        mk = (day[:7], country, state, city, status, currency)
        mbk = geo_monthly.setdefault(mk, [0.0, 0.0, 0.0, 0.0])
        mbk[0] += 1.0
        mbk[1] += prod_amt
        mbk[2] += coprod_val
        mbk[3] += conv_prod

        if nb and country == "Brazil":
            nk = (state, city, nb, status, currency)
            nbk = nb_agg.setdefault(nk, [0.0, 0.0, 0.0])
            nbk[0] += 1.0
            nbk[1] += prod_amt
            nbk[2] += coprod_val

        fk = (purchase_cur, currency, status)
        fbk = fx_agg.setdefault(fk, [0.0, 0.0, 0.0, 0.0, 0.0])
        fbk[0] += 1.0
        fbk[1] += sold_price
        fbk[2] += prod_amt
        fbk[3] += conv_prod
        fbk[4] += coprod_val

        if status == "completed":
            conf_dt = _parse_dt(row.get("Confirmation Date", ""), formats)
            if conf_dt and conf_dt >= sale_dt:
                lat_map[pay].append((conf_dt - sale_dt).total_seconds() / 60.0)
            cpn = (row.get("Coupon") or "").strip()
            if cpn:
                coupon_counts[cpn] += 1
            inst = (row.get("Number of Installments") or "").strip()
            if inst:
                installment_counts[inst] += 1

    latency_rows = []
    for pay, vals in sorted(lat_map.items(), key=lambda kv: -len(kv[1])):
        sv = sorted(vals)
        latency_rows.append((pay, len(sv), _percentile(sv, 0.5), _percentile(sv, 0.9)))

    bundles: list[tuple[str, str, int]] = []
    bundles_path = DATA_DIR / "Hotmart_Bundles_Agg.csv"
    if bundles_path.exists():
        with bundles_path.open("r", encoding="utf-8-sig", newline="") as f:
            for br in csv.DictReader(f):
                pa = (br.get("product_a") or "").strip()
                pb = (br.get("product_b") or "").strip()
                if pa and pb:
                    bundles.append((pa, pb, int(float(br.get("co_purchase_days") or 0))))

    geo_audit = {}
    audit_path = DATA_DIR / "Hotmart_Geo_Audit.json"
    if audit_path.exists():
        geo_audit = json.loads(audit_path.read_text(encoding="utf-8"))

    return {
        "dim_daily": dim_daily,
        "geo_agg": geo_agg,
        "geo_monthly": geo_monthly,
        "nb_agg": nb_agg,
        "fx_agg": fx_agg,
        "latency": latency_rows,
        "bundles": bundles,
        "meta": {
            "geo_audit": geo_audit,
            "coupons_completed": dict(coupon_counts.most_common(12)),
            "installments_completed": dict(installment_counts.most_common(12)),
            "negative_coprod_rows": negative_coprod_rows,
        },
    }


def write_geo_tables(conn: sqlite3.Connection, parsed_geo: dict | None) -> None:
    ensure_geo_tables(conn)
    for tbl in (
        "hotmart_dim_daily",
        "hotmart_geo_agg",
        "hotmart_geo_monthly",
        "hotmart_neighborhood_agg",
        "hotmart_payment_latency",
        "hotmart_bundles_agg",
        "hotmart_fx_breakdown",
        "hotmart_geo_meta",
    ):
        conn.execute(f"DELETE FROM {tbl}")
    if not parsed_geo:
        return

    conn.executemany(
        "INSERT INTO hotmart_dim_daily VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (*k, int(v[0]), round(v[1], 2), round(v[2], 2), round(v[3], 2), int(v[4]))
            for k, v in parsed_geo["dim_daily"].items()
        ],
    )
    conn.executemany(
        "INSERT INTO hotmart_geo_agg VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (*k, int(v[0]), round(v[1], 2), round(v[2], 2), round(v[3], 2))
            for k, v in parsed_geo["geo_agg"].items()
        ],
    )
    if parsed_geo.get("geo_monthly"):
        conn.executemany(
            "INSERT INTO hotmart_geo_monthly VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                (*k, int(v[0]), round(v[1], 2), round(v[2], 2), round(v[3], 2))
                for k, v in parsed_geo["geo_monthly"].items()
            ],
        )
    conn.executemany(
        "INSERT INTO hotmart_neighborhood_agg VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (*k, int(v[0]), round(v[1], 2), round(v[2], 2))
            for k, v in parsed_geo["nb_agg"].items()
        ],
    )
    conn.executemany(
        "INSERT INTO hotmart_payment_latency VALUES (?, ?, ?, ?)",
        parsed_geo["latency"],
    )
    conn.executemany(
        "INSERT INTO hotmart_bundles_agg VALUES (?, ?, ?)",
        parsed_geo["bundles"],
    )
    conn.executemany(
        "INSERT INTO hotmart_fx_breakdown VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (*k, int(v[0]), round(v[1], 2), round(v[2], 2), round(v[3], 2), round(v[4], 2))
            for k, v in parsed_geo["fx_agg"].items()
        ],
    )
    conn.executemany(
        "INSERT INTO hotmart_geo_meta VALUES (?, ?)",
        [(k, json.dumps(v, ensure_ascii=False)) for k, v in parsed_geo["meta"].items()],
    )


def _has_geo_tables(conn: sqlite3.Connection) -> bool:
    row = conn.execute(
        "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='hotmart_dim_daily'"
    ).fetchone()
    if not row or row[0] == 0:
        return False
    cnt = conn.execute("SELECT COUNT(*) FROM hotmart_dim_daily").fetchone()
    return bool(cnt and cnt[0] > 0)


def query_hotmart_filter(
    conn: sqlite3.Connection,
    start: str | None = None,
    end: str | None = None,
    recipient: str = "producer",
    product: str = "ALL",
    affiliate: str = "ALL",
    status: str = "completed",
) -> dict:
    if not _has_geo_tables(conn):
        return {"available": False, "options": {"products": [], "affiliates": [], "statuses": []}}

    where: list[str] = []
    args: list[str] = []
    if start:
        where.append("day >= ?")
        args.append(start)
    if end:
        where.append("day <= ?")
        args.append(end)
    if product and product != "ALL":
        where.append("product_code = ?")
        args.append(product)
    if affiliate and affiliate != "ALL":
        where.append("affiliate = ?")
        args.append(affiliate)
    if status and status != "ALL":
        where.append("status = ?")
        args.append(status.lower())
    clause = (" WHERE " + " AND ".join(where)) if where else ""

    rows = conn.execute(
        f"""
        SELECT currency,
               SUM(row_count) AS cnt,
               ROUND(SUM(producer_sum), 2) AS prod_sum,
               ROUND(SUM(coproducer_est_brl_sum), 2) AS coprod_brl,
               ROUND(SUM(converted_producer_brl_sum), 2) AS conv_prod_brl,
               SUM(negative_coprod_rows) AS neg_coprod
        FROM hotmart_dim_daily{clause}
        GROUP BY currency
        """,
        args,
    ).fetchall()

    by_cur: dict[str, dict] = {}
    for r in rows:
        cur = r["currency"]
        prod_sum = float(r["prod_sum"] or 0.0)
        coprod_brl = float(r["coprod_brl"] or 0.0)
        conv_prod_brl = float(r["conv_prod_brl"] or 0.0)
        if cur == "BRL":
            display_val = (
                prod_sum
                if recipient == "producer"
                else (coprod_brl if recipient == "coproducer" else prod_sum + coprod_brl)
            )
            display_currency = "BRL"
        else:
            # Never add USD K + BRL L together!
            if recipient == "producer":
                display_val = prod_sum
                display_currency = "USD"
            elif recipient == "coproducer":
                display_val = coprod_brl
                display_currency = "BRL"
            else:
                display_val = conv_prod_brl + coprod_brl
                display_currency = "BRL"
        by_cur[cur] = {
            "currency": cur,
            "count": int(r["cnt"] or 0),
            "producer_native": round(prod_sum, 2),
            "coproducer_est_brl": round(coprod_brl, 2),
            "converted_producer_brl": round(conv_prod_brl, 2),
            "display_value": round(display_val, 2),
            "display_currency": display_currency,
            "negative_coprod_rows": int(r["neg_coprod"] or 0),
        }

    products = [
        {"code": r[0], "label": product_label(r[0]), "count": int(r[1])}
        for r in conn.execute(
            "SELECT product_code, SUM(row_count) c FROM hotmart_dim_daily GROUP BY product_code ORDER BY c DESC"
        )
    ]
    affiliates = [
        {"name": r[0], "count": int(r[1])}
        for r in conn.execute(
            "SELECT affiliate, SUM(row_count) c FROM hotmart_dim_daily GROUP BY affiliate ORDER BY c DESC"
        )
    ]
    statuses = [
        {"status": r[0], "count": int(r[1])}
        for r in conn.execute(
            "SELECT status, SUM(row_count) c FROM hotmart_dim_daily GROUP BY status ORDER BY c DESC"
        )
    ]
    return {
        "available": True,
        "filters": {
            "start": start,
            "end": end,
            "recipient": recipient,
            "product": product,
            "affiliate": affiliate,
            "status": status,
        },
        "by_currency": by_cur,
        "options": {"products": products, "affiliates": affiliates, "statuses": statuses},
        "coproducer_disclaimer": (
            "Coproducer figures are Estimated Coproducer Residual in BRL derived from (H*0.918)-2-K "
            "(or (R*0.918)-2-P on FX sales). USD Producer K is never added directly to BRL coproducer figures."
        ),
    }


def _recipient_value(row_currency: str, recipient: str, prod_sum: float, coprod_brl: float, conv_prod_brl: float) -> float:
    if row_currency == "BRL":
        if recipient == "coproducer":
            return coprod_brl
        if recipient == "combined":
            return prod_sum + coprod_brl
        return prod_sum
    # Non-BRL (USD settled): only return BRL-equivalent when explicitly viewing coproducer/combined FX est.
    if recipient == "coproducer":
        return coprod_brl
    if recipient == "combined":
        return conv_prod_brl + coprod_brl
    return prod_sum


def query_geography_payload(conn: sqlite3.Connection) -> dict:
    """Build complete compact geography, product-affinity, payment-friction, bundle, FX, and audit payload."""
    if not _has_geo_tables(conn):
        return {"available": False}

    # Compact raw geo rows for instant client-side filtering & zero-latency map updates on both local + Cloudflare Free
    raw_geo = [
        {
            "country": r["country"],
            "state": r["state"],
            "city": r["city"],
            "product": r["product_code"],
            "affiliate": r["affiliate"],
            "status": r["status"],
            "currency": r["currency"],
            "count": int(r["row_count"]),
            "producer": round(float(r["producer_sum"]), 2),
            "coprod_brl": round(float(r["coproducer_est_brl_sum"]), 2),
            "conv_prod_brl": round(float(r["converted_producer_brl_sum"]), 2),
        }
        for r in conn.execute("SELECT * FROM hotmart_geo_agg")
    ]

    # Pre-aggregated k>=5 neighborhoods (only 540 real + Others buckets)
    neighborhoods = [
        {
            "state": r["state"],
            "city": r["city"],
            "neighborhood": r["neighborhood"],
            "status": r["status"],
            "currency": r["currency"],
            "count": int(r["row_count"]),
            "producer": round(float(r["producer_sum"]), 2),
            "coprod_brl": round(float(r["coproducer_est_brl_sum"]), 2),
        }
        for r in conn.execute("SELECT * FROM hotmart_neighborhood_agg")
    ]

    # Global BRL refund prior for Empirical Bayes smoothing (prior strength m = 25)
    tot_brl = conn.execute(
        "SELECT status, SUM(row_count) c FROM hotmart_geo_agg WHERE currency='BRL' AND status IN ('completed','refunded') GROUP BY status"
    ).fetchall()
    tot_map = {r["status"]: int(r["c"]) for r in tot_brl}
    global_comp = tot_map.get("completed", 0)
    global_ref = tot_map.get("refunded", 0)
    global_ref_rate = global_ref / max(1, global_comp + global_ref)

    # Product x State Affinity Matrix (Top 8 BR states x Top 4 products, Completed BRL)
    top_states = [
        r[0]
        for r in conn.execute(
            "SELECT state, SUM(row_count) c FROM hotmart_geo_agg WHERE country='Brazil' AND currency='BRL' AND status='completed' AND state != 'Unknown' GROUP BY state ORDER BY c DESC LIMIT 8"
        )
    ]
    top_products = [
        r[0]
        for r in conn.execute(
            "SELECT product_code, SUM(row_count) c FROM hotmart_geo_agg WHERE country='Brazil' AND currency='BRL' AND status='completed' GROUP BY product_code ORDER BY c DESC LIMIT 4"
        )
    ]
    mat_rows = conn.execute(
        "SELECT state, product_code, SUM(row_count) c FROM hotmart_geo_agg WHERE country='Brazil' AND currency='BRL' AND status='completed' GROUP BY state, product_code"
    ).fetchall()
    mat_lookup: dict[tuple[str, str], int] = {(r["state"], r["product_code"]): int(r["c"]) for r in mat_rows}

    row_tots = {st: sum(mat_lookup.get((st, p), 0) for p in top_products) for st in top_states}
    col_tots = {p: sum(mat_lookup.get((st, p), 0) for st in top_states) for p in top_products}
    grand = max(1, sum(row_tots.values()))
    chi2 = 0.0
    affinity_cells = []
    top_recs = []
    for st in top_states:
        st_tot = max(1, row_tots[st])
        best_prod = None
        for p in top_products:
            obs = mat_lookup.get((st, p), 0)
            exp = row_tots[st] * col_tots[p] / grand
            if exp > 0:
                chi2 += ((obs - exp) ** 2) / exp
            obs_share = obs / st_tot
            base_share = col_tots[p] / grand
            lift = obs_share / base_share if base_share > 0 else 1.0
            cell = {
                "state": st,
                "product": p,
                "product_label": product_label(p),
                "count": obs,
                "share_pct": round(obs_share * 100.0, 1),
                "baseline_pct": round(base_share * 100.0, 1),
                "lift": round(lift, 2),
            }
            affinity_cells.append(cell)
            if obs >= 15 and (best_prod is None or lift > best_prod["lift"]):
                best_prod = cell
        if best_prod and best_prod["lift"] >= 1.12:
            top_recs.append(best_prod)

    df = max(1, (len(top_states) - 1) * (len(top_products) - 1))
    p_val = _chi2_p_approx(chi2, df)
    top_recs.sort(key=lambda x: -x["lift"])

    # Payment friction (BRL statuses by payment method) + latency
    pay_rows = conn.execute(
        """
        SELECT payment_type, status, SUM(row_count) cnt, ROUND(SUM(producer_sum), 2) amt
        FROM hotmart_dim_daily
        WHERE currency='BRL'
        GROUP BY payment_type, status
        """
    ).fetchall()
    pay_buckets: dict[str, dict] = {}
    for r in pay_rows:
        pt = r["payment_type"]
        b = pay_buckets.setdefault(
            pt,
            {
                "payment_type": pt,
                "total": 0,
                "completed": 0,
                "completed_brl": 0.0,
                "overdue": 0,
                "overdue_brl": 0.0,
                "canceled": 0,
                "canceled_brl": 0.0,
                "expired": 0,
                "expired_brl": 0.0,
                "refunded": 0,
                "refunded_brl": 0.0,
                "chargeback": 0,
            },
        )
        st = r["status"]
        cnt = int(r["cnt"])
        amt = float(r["amt"])
        b["total"] += cnt
        if st in b:
            b[st] += cnt
        if f"{st}_brl" in b:
            b[f"{st}_brl"] = round(b[f"{st}_brl"] + amt, 2)

    lat_map = {
        r["payment_type"]: {
            "completed_count": int(r["completed_count"]),
            "median_minutes": float(r["median_minutes"]),
            "p90_minutes": float(r["p90_minutes"]),
        }
        for r in conn.execute("SELECT * FROM hotmart_payment_latency")
    }
    payment_friction = []
    for b in sorted(pay_buckets.values(), key=lambda x: -x["total"]):
        tot = max(1, b["total"])
        lat = lat_map.get(b["payment_type"], {"completed_count": 0, "median_minutes": 0.0, "p90_minutes": 0.0})
        payment_friction.append(
            {
                **b,
                "overdue_pct": round(b["overdue"] / tot * 100.0, 1),
                "canceled_pct": round(b["canceled"] / tot * 100.0, 1),
                "expired_pct": round(b["expired"] / tot * 100.0, 1),
                "completion_pct": round(b["completed"] / tot * 100.0, 1),
                "median_confirm_min": lat["median_minutes"],
                "p90_confirm_min": lat["p90_minutes"],
            }
        )

    bundles = [
        {
            "product_a": r["product_a"],
            "label_a": product_label(r["product_a"]),
            "product_b": r["product_b"],
            "label_b": product_label(r["product_b"]),
            "co_purchase_days": int(r["co_purchase_days"]),
        }
        for r in conn.execute("SELECT * FROM hotmart_bundles_agg ORDER BY co_purchase_days DESC LIMIT 10")
    ]

    fx_rows = [
        {
            "purchase_currency": r["purchase_currency"],
            "settlement_currency": r["settlement_currency"],
            "status": r["status"],
            "count": int(r["row_count"]),
            "sold_price_sum": round(float(r["sold_price_sum"]), 2),
            "producer_settlement_sum": round(float(r["producer_settlement_sum"]), 2),
            "converted_producer_brl_sum": round(float(r["converted_producer_brl_sum"]), 2),
            "coproducer_est_brl_sum": round(float(r["coproducer_est_brl_sum"]), 2),
        }
        for r in conn.execute(
            "SELECT * FROM hotmart_fx_breakdown WHERE purchase_currency != 'BRL' ORDER BY row_count DESC"
        )
    ]

    meta_kv = {
        r["key"]: json.loads(r["value_json"])
        for r in conn.execute("SELECT key, value_json FROM hotmart_geo_meta")
    }

    products = [
        {"code": r[0], "label": product_label(r[0]), "count": int(r[1])}
        for r in conn.execute("SELECT product_code, SUM(row_count) c FROM hotmart_dim_daily GROUP BY product_code ORDER BY c DESC")
    ]
    affiliates = [
        {"name": r[0], "count": int(r[1])}
        for r in conn.execute("SELECT affiliate, SUM(row_count) c FROM hotmart_dim_daily GROUP BY affiliate ORDER BY c DESC")
    ]
    statuses = [
        {"status": r[0], "count": int(r[1])}
        for r in conn.execute("SELECT status, SUM(row_count) c FROM hotmart_dim_daily GROUP BY status ORDER BY c DESC")
    ]

    # Per-capita state penetration (IBGE 2022 Census, Completed BRL)
    br_state_rows = conn.execute(
        """
        SELECT state, SUM(row_count) cnt, ROUND(SUM(producer_sum), 2) rev
        FROM hotmart_geo_agg
        WHERE country='Brazil' AND currency='BRL' AND status='completed' AND state != 'Unknown'
        GROUP BY state
        """
    ).fetchall()
    nat_orders = sum(int(r["cnt"]) for r in br_state_rows)
    nat_pop = sum(IBGE_STATE_POP_2022.values())
    nat_per_1m = (nat_orders / max(1, nat_pop)) * 1_000_000.0
    per_capita_states = []
    for r in br_state_rows:
        st = r["state"]
        pop = IBGE_STATE_POP_2022.get(st)
        if not pop:
            continue
        cnt = int(r["cnt"])
        rev = float(r["rev"])
        orders_per_1m = (cnt / pop) * 1_000_000.0
        rev_per_100k = (rev / pop) * 100_000.0
        per_capita_states.append(
            {
                "state": st,
                "population": pop,
                "completed_orders": cnt,
                "producer_brl": round(rev, 2),
                "orders_per_1m": round(orders_per_1m, 1),
                "brl_per_100k": round(rev_per_100k, 2),
                "index_vs_br": round(orders_per_1m / max(0.1, nat_per_1m), 2),
            }
        )
    per_capita_states.sort(key=lambda x: -x["orders_per_1m"])

    return {
        "available": True,
        "global_refund_prior": {
            "completed": global_comp,
            "refunded": global_ref,
            "rate_pct": round(global_ref_rate * 100.0, 2),
            "prior_strength_m": 25,
        },
        "options": {"products": products, "affiliates": affiliates, "statuses": statuses},
        "per_capita_states": per_capita_states,
        "national_orders_per_1m": round(nat_per_1m, 1),
        "affinity": {
            "states": top_states,
            "products": [{"code": p, "label": product_label(p)} for p in top_products],
            "chi_square": round(chi2, 2),
            "df": df,
            "p_value": round(p_val, 6),
            "sample_size": grand,
            "cells": affinity_cells,
            "top_hypotheses": top_recs[:6],
            "caveat": (
                "Meta Ads exports do not contain state, city, or product columns. These lifts are "
                "Hotmart-grounded audience hypotheses rather than proven regional Meta ROAS."
            ),
        },
        "payment_friction": payment_friction,
        "bundles": bundles,
        "fx_international": fx_rows,
        "geo_audit": meta_kv.get("geo_audit", {}),
        "coupons_completed": meta_kv.get("coupons_completed", {}),
        "installments_completed": meta_kv.get("installments_completed", {}),
        "negative_coprod_rows": meta_kv.get("negative_coprod_rows", 0),
        "geo_rows": raw_geo,
        "neighborhoods": neighborhoods,
    }


def query_hotmart_monthly_dims(conn: sqlite3.Connection) -> dict:
    """Compact monthly rollup of Hotmart dimensions so Cloudflare Workers can filter Overview instantaneously."""
    if not _has_geo_tables(conn):
        return {"available": False, "rows": [], "options": {"products": [], "affiliates": [], "statuses": []}}
    rows = [
        [
            r["month"],
            r["currency"],
            r["product_code"],
            r["affiliate"],
            r["status"],
            int(r["cnt"]),
            round(float(r["prod"]), 2),
            round(float(r["coprod"]), 2),
            round(float(r["conv"]), 2),
            int(r["neg"]),
        ]
        for r in conn.execute(
            """
            SELECT substr(day, 1, 7) AS month, currency, product_code, affiliate, status,
                   SUM(row_count) cnt, SUM(producer_sum) prod,
                   SUM(coproducer_est_brl_sum) coprod,
                   SUM(converted_producer_brl_sum) conv,
                   SUM(negative_coprod_rows) neg
            FROM hotmart_dim_daily
            GROUP BY month, currency, product_code, affiliate, status
            """
        )
    ]
    products = [
        {"code": r[0], "label": product_label(r[0]), "count": int(r[1])}
        for r in conn.execute("SELECT product_code, SUM(row_count) c FROM hotmart_dim_daily GROUP BY product_code ORDER BY c DESC")
    ]
    affiliates = [
        {"name": r[0], "count": int(r[1])}
        for r in conn.execute("SELECT affiliate, SUM(row_count) c FROM hotmart_dim_daily GROUP BY affiliate ORDER BY c DESC")
    ]
    statuses = [
        {"status": r[0], "count": int(r[1])}
        for r in conn.execute("SELECT status, SUM(row_count) c FROM hotmart_dim_daily GROUP BY status ORDER BY c DESC")
    ]
    return {
        "available": True,
        "columns": ["month", "currency", "product", "affiliate", "status", "count", "producer", "coprod_brl", "conv_prod_brl", "neg_coprod"],
        "rows": rows,
        "options": {"products": products, "affiliates": affiliates, "statuses": statuses},
    }


def query_hotmart_geo_monthly(conn: sqlite3.Connection) -> dict:
    """Compact monthly geo rollup so /geography slices Date Ranges live on local SQLite & Cloudflare D1."""
    if not _has_geo_tables(conn):
        return {"available": False, "rows": []}
    exists = conn.execute(
        "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='hotmart_geo_monthly'"
    ).fetchone()
    if not exists or exists[0] == 0:
        return {"available": False, "rows": []}
    rows = [
        [
            r["month"],
            r["country"],
            r["state"],
            r["city"],
            r["status"],
            r["currency"],
            int(r["row_count"]),
            round(float(r["producer_sum"]), 2),
            round(float(r["coproducer_est_brl_sum"]), 2),
            round(float(r["converted_producer_brl_sum"]), 2),
        ]
        for r in conn.execute("SELECT * FROM hotmart_geo_monthly")
    ]
    return {
        "available": True,
        "columns": ["month", "country", "state", "city", "status", "currency", "count", "producer", "coprod_brl", "conv_prod_brl"],
        "rows": rows,
    }
