#!/usr/bin/env python3
"""Extract a zero-PII, k-anonymized Hotmart CSV and pre-aggregated bundle counts from a 41-col XLSX export.

Never stores or emits Customer Name, Document, Email, Area Code, Phone, Postal Code,
Address, Number, Complement, Transaction ID, Producer Document, or Checkout Key.
"""
from __future__ import annotations

import argparse
import csv
import datetime
import json
import re
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = Path(__file__).resolve().parents[1] / "data"

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
BRAZIL_STATE_CODES = {
    "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT",
    "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
}
KNOWN_CITY_TYPOS: dict[str, tuple[str, str | None]] = {
    "blumenaus": ("Blumenau", "SC"),
    "santa cataria": ("Blumenau (state/typo)", "SC"),
    "santa catarina": ("Unresolved city (state entered)", None),
}
NEIGHBORHOOD_AS_CITY = {
    "interlagos": ("São Paulo", "SP"),
    "perdizes": ("São Paulo", "SP"),
    "campo limpo": ("São Paulo", "SP"),
    "siqueira": ("Fortaleza", "CE"),
    "porto da madeira": ("Recife", "PE"),
    "cremação": ("Belém", "PA"),
    "inconfidência": ("Belo Horizonte", "MG"),
    "guará": ("Brasília", "DF"),
}


def parse_excel_dt(value: str | None) -> datetime.datetime | None:
    if not value:
        return None
    s = str(value).strip()
    if not s:
        return None
    try:
        fv = float(s)
        return datetime.datetime(1899, 12, 30) + datetime.timedelta(days=fv)
    except ValueError:
        pass
    for fmt in ("%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%d/%m/%Y", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def fmt_num(value: str | None) -> str:
    if value is None or str(value).strip() == "":
        return ""
    try:
        return f"{round(float(value), 2):.2f}"
    except ValueError:
        return ""


def read_xlsx_rows(xlsx_path: Path) -> list[dict[str, str]]:
    with zipfile.ZipFile(xlsx_path) as z:
        sst: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            sr = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in sr.findall("m:si", NS):
                sst.append(
                    "".join(
                        t.text or ""
                        for t in si.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")
                    )
                )
        ws = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
        out: list[dict[str, str]] = []
        headers: dict[str, str] = {}
        for idx, row in enumerate(ws.findall(".//m:sheetData/m:row", NS)):
            rd: dict[str, str] = {}
            for c in row.findall("m:c", NS):
                ref = c.attrib["r"]
                col = re.match(r"[A-Z]+", ref).group(0)
                t = c.attrib.get("t")
                v = c.find("m:v", NS)
                if t == "s" and v is not None:
                    val = sst[int(v.text)]
                elif t == "inlineStr":
                    val = "".join(
                        x.text or ""
                        for x in c.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")
                    )
                elif v is not None and v.text is not None:
                    val = v.text
                else:
                    val = ""
                rd[col] = val
            if idx == 0:
                headers = rd
                continue
            if not rd.get("W", "").strip():
                continue
            out.append({col: rd.get(col, "") for col in headers})
        return out


def title_city(raw: str) -> str:
    s = re.sub(r"\s+", " ", (raw or "").strip())
    if not s:
        return "Unknown"
    lower_words = {"de", "da", "do", "das", "dos", "e"}
    parts = s.split(" ")
    fixed = []
    for i, w in enumerate(parts):
        wl = w.lower()
        if i > 0 and wl in lower_words:
            fixed.append(wl)
        else:
            # Capitalize segments split by hyphen or apostrophe (e.g., Ji-Paraná, D'Oeste)
            segs = re.split(r"([-'])", w)
            cap_segs = [
                seg if seg in ("-", "'") else (seg[:1].upper() + seg[1:].lower() if seg.isupper() or seg.islower() else seg)
                for seg in segs
            ]
            fixed.append("".join(cap_segs))
    return " ".join(fixed)


def clean_geo_row(city_raw: str, state_raw: str, neighborhood_raw: str, country_raw: str) -> tuple[str, str, str, str, list[str]]:
    flags: list[str] = []
    country = (country_raw or "").strip() or "Unknown"
    state = (state_raw or "").strip()
    city = (city_raw or "").strip()
    nb = re.sub(r"\s+", " ", (neighborhood_raw or "").strip())

    city_norm = title_city(city)
    if city_raw != city or (city and city != city_norm):
        flags.append("case_or_space_trimmed")
    city_key = city_norm.lower()

    if country == "Brazil":
        state_up = state.upper()
        if not state_up or state_up not in BRAZIL_STATE_CODES:
            state = "Unknown"
            flags.append("missing_or_invalid_state")
        else:
            state = state_up

        if city_key == "santa catarina" and state != "SC":
            flags.append("state_conflict")
            city_norm = "Unresolved city (state entered)"
        elif city_key in KNOWN_CITY_TYPOS:
            mapped_city, expected_st = KNOWN_CITY_TYPOS[city_key]
            if expected_st and state != expected_st:
                flags.append("state_conflict")
                state = expected_st
            else:
                flags.append("city_typo_normalized")
            city_norm = mapped_city
        elif city_key in NEIGHBORHOOD_AS_CITY:
            mapped_city, expected_st = NEIGHBORHOOD_AS_CITY[city_key]
            if not nb:
                nb = city_norm
            city_norm = mapped_city
            if state == "Unknown":
                state = expected_st
            flags.append("neighborhood_in_city")
        elif city_key == "centro":
            if not nb:
                nb = "Centro"
            city_norm = "Unresolved (Centro)"
            flags.append("neighborhood_in_city")
    else:
        if re.fullmatch(r"\d+", city_norm):
            city_norm = "Unresolved (numeric)"
            flags.append("intl_corrupt_city")
        elif country == "United States" and city_key == "brussels" and state.lower() == "california":
            city_norm = "Unresolved (mismatch)"
            flags.append("intl_corrupt_city")
        if not state:
            state = "INTL"
            flags.append("missing_or_invalid_state")

    return country, state, city_norm, (title_city(nb) if nb else ""), flags


def extract(xlsx_path: Path, out_dir: Path) -> None:
    rows = read_xlsx_rows(xlsx_path)
    out_dir.mkdir(parents=True, exist_ok=True)

    # First pass: compute bundle pairs (in memory only, Customer Name never written!) and neighborhood counts for k >= 5
    day_buyer_prods: dict[tuple[str, str], set[str]] = defaultdict(set)
    nb_counts: Counter[tuple[str, str, str]] = Counter()
    geo_flag_counts: Counter[str] = Counter()
    raw_city_set: set[str] = set()
    clean_city_set: set[str] = set()
    typo_examples: list[dict[str, str]] = []
    seen_examples: set[tuple[str, str, str]] = set()
    negative_coprod_count = 0

    cleaned_rows: list[dict[str, str]] = []
    for r in rows:
        sale_dt = parse_excel_dt(r.get("W"))
        if not sale_dt:
            continue
        conf_dt = parse_excel_dt(r.get("X"))
        sale_str = sale_dt.strftime("%d/%m/%Y %H:%M:%S")
        conf_str = conf_dt.strftime("%d/%m/%Y %H:%M:%S") if conf_dt else ""
        status = (r.get("Y") or "").strip()
        prod = (r.get("B") or "").strip() or "Unknown"
        buyer_tok = (r.get("Z") or "").strip()
        if status.lower() == "completed" and buyer_tok:
            day_buyer_prods[(sale_dt.strftime("%Y-%m-%d"), buyer_tok)].add(prod)

        raw_city = r.get("AF") or ""
        raw_state = r.get("AG") or ""
        raw_nb = r.get("AH") or ""
        raw_country = r.get("AI") or ""
        raw_city_set.add(raw_city)
        country, state, city, nb, flags = clean_geo_row(raw_city, raw_state, raw_nb, raw_country)
        clean_city_set.add(city)
        for fl in flags:
            geo_flag_counts[fl] += 1
        if flags:
            ex_key = (raw_city, raw_state, flags[0])
            is_high_signal = flags[0] in ("city_typo_normalized", "state_conflict", "intl_corrupt_city", "neighborhood_in_city")
            if ex_key not in seen_examples and flags[0] != "missing_or_invalid_state" and (is_high_signal or len(typo_examples) < 10):
                seen_examples.add(ex_key)
                typo_examples.append(
                    {
                        "raw": f"{raw_city!r}, {raw_state or '(blank)'}, {raw_country}",
                        "cleaned": f"{city}, {state}, {country}",
                        "rule": flags[0],
                    }
                )

        if nb:
            nb_counts[(state, city, nb)] += 1

        coprod_str = fmt_num(r.get("L"))
        if coprod_str:
            try:
                if float(coprod_str) < 0:
                    negative_coprod_count += 1
            except ValueError:
                pass

        cleaned_rows.append(
            {
                "Sale Date": sale_str,
                "Confirmation Date": conf_str,
                "Settlement Currency": (r.get("J") or "").strip(),
                "Purchase Currency": (r.get("G") or "").strip(),
                "Product Code": prod,
                "Affiliate Name": (r.get("E") or "").strip() or "Unknown",
                "Status": status,
                "Payment Type": (r.get("V") or "").strip() or "Unknown",
                "Number of Installments": (r.get("S") or "").strip(),
                "Coupon": (r.get("O") or "").strip(),
                "Sold Product Price": fmt_num(r.get("H")),
                "Amount Received by Producer": fmt_num(r.get("K")),
                "Converted Amount Received by Producer": fmt_num(r.get("P")),
                "Converted Total Price": fmt_num(r.get("R")),
                "Estimated Coproducer Residual (BRL)": coprod_str,
                "Country": country,
                "State": state,
                "City": city,
                "Neighborhood": nb,
                "_nb_key": f"{state}|{city}|{nb}",
            }
        )

    # Apply k-anonymity suppression (k >= 5) on Neighborhood before writing ANY public CSV
    suppressed_nb_rows = 0
    suppressed_nb_buckets = sum(1 for v in nb_counts.values() if v < 5)
    for cr in cleaned_rows:
        nb = cr["Neighborhood"]
        if nb:
            state, city = cr["State"], cr["City"]
            if nb_counts[(state, city, nb)] < 5:
                cr["Neighborhood"] = "Other (<5 orders)"
                suppressed_nb_rows += 1
        cr.pop("_nb_key", None)

    out_csv = out_dir / "Hotmart_Sales_Anonymized_EN.csv"
    fieldnames = [
        "Sale Date",
        "Confirmation Date",
        "Settlement Currency",
        "Purchase Currency",
        "Product Code",
        "Affiliate Name",
        "Status",
        "Payment Type",
        "Number of Installments",
        "Coupon",
        "Sold Product Price",
        "Amount Received by Producer",
        "Converted Amount Received by Producer",
        "Converted Total Price",
        "Estimated Coproducer Residual (BRL)",
        "Country",
        "State",
        "City",
        "Neighborhood",
    ]
    with out_csv.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(cleaned_rows)

    # Compute anonymized same-day multi-product bundle counts (zero buyer tokens retained)
    pair_counts: Counter[tuple[str, str]] = Counter()
    multi_product_days = 0
    for prods in day_buyer_prods.values():
        if len(prods) > 1:
            multi_product_days += 1
            plist = sorted(prods)
            for i in range(len(plist)):
                for j in range(i + 1, len(plist)):
                    pair_counts[(plist[i], plist[j])] += 1

    bundles_csv = out_dir / "Hotmart_Bundles_Agg.csv"
    with bundles_csv.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["product_a", "product_b", "co_purchase_days"])
        for (pa, pb), cnt in pair_counts.most_common():
            w.writerow([pa, pb, cnt])

    # Prioritize high-signal cleaning examples for examiner showcase
    priority = {"intl_corrupt_city": 0, "state_conflict": 1, "city_typo_normalized": 2, "neighborhood_in_city": 3, "case_or_space_trimmed": 4}
    typo_examples.sort(key=lambda e: priority.get(e["rule"], 9))

    # Write compact zero-PII geography hygiene audit JSON (for Raw vs Cleaned showcase on /activity)
    audit_json = out_dir / "Hotmart_Geo_Audit.json"
    audit_payload = {
        "total_rows": len(cleaned_rows),
        "raw_city_variants": len(raw_city_set),
        "cleaned_city_variants": len(clean_city_set),
        "flag_counts": dict(geo_flag_counts),
        "neighborhood_buckets_total": len(nb_counts),
        "neighborhood_buckets_suppressed_lt5": suppressed_nb_buckets,
        "neighborhood_rows_suppressed_lt5": suppressed_nb_rows,
        "negative_coproducer_formula_rows": negative_coprod_count,
        "same_day_multi_product_events": multi_product_days,
        "coproducer_formula_note": (
            "Column L was derived via (H * 0.918) - 2 - K for BRL rows and (R * 0.918) - 2 - P "
            "for FX rows. It is treated strictly as an Estimated Coproducer Residual in BRL."
        ),
        "examples": typo_examples[:12],
    }
    audit_json.write_text(json.dumps(audit_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    # Sanity check totals
    comp_brl = [r for r in cleaned_rows if r["Settlement Currency"] == "BRL" and r["Status"].lower() == "completed"]
    comp_usd = [r for r in cleaned_rows if r["Settlement Currency"] == "USD" and r["Status"].lower() == "completed"]
    print(f"Wrote {out_csv} ({len(cleaned_rows)} rows, 19 zero-PII columns)")
    print(f"  Completed BRL: n={len(comp_brl)}, K={sum(float(r['Amount Received by Producer'] or 0) for r in comp_brl):,.2f}, L_est={sum(float(r['Estimated Coproducer Residual (BRL)'] or 0) for r in comp_brl):,.2f}")
    print(f"  Completed USD: n={len(comp_usd)}, K_usd={sum(float(r['Amount Received by Producer'] or 0) for r in comp_usd):,.2f}, P_brl={sum(float(r['Converted Amount Received by Producer'] or 0) for r in comp_usd):,.2f}, L_brl={sum(float(r['Estimated Coproducer Residual (BRL)'] or 0) for r in comp_usd):,.2f}")
    print(f"Wrote {bundles_csv} ({len(pair_counts)} pairs, {multi_product_days} multi-product buyer-days)")
    print(f"Wrote {audit_json} (suppressed {suppressed_nb_buckets}/{len(nb_counts)} <5 neighborhood buckets, {suppressed_nb_rows} rows)")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("xlsx", type=Path)
    ap.add_argument("--out", type=Path, default=DATA_DIR)
    args = ap.parse_args()
    extract(args.xlsx, args.out)
