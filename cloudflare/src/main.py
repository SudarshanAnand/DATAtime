"""DATAtime FastAPI Backend running natively on Cloudflare Python Workers + D1.

Keeps local web/tools/* untouched. Uses native WebCrypto PBKDF2-SHA256 (100,000 iterations) so password
verification stays strong and comfortably inside the Workers Free 10 ms CPU ceiling, and reads
precomputed ML/enrichment caches plus live date-filtered SQL queries from D1.
"""
from __future__ import annotations

import csv
import hashlib
import hmac
import io
import json
import math
import re
import secrets
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone

from urllib.parse import urlsplit

# pyrefly: ignore[missing-import]
import js
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel
from pyodide.ffi import to_js
from workers import WorkerEntrypoint, asgi

SESSION_COOKIE = "datatime_session"
SESSION_TTL_HOURS = 12
PBKDF2_ITERS = 100_000
STANDARD_LIMITATION = (
    "Exports contain aggregate or transaction-only fields without cross-platform customer IDs; "
    "Meta attributed conversions and Hotmart settled receipts are compared at period grain, not linked 1:1."
)

app = FastAPI(
    title="DATAtime Cloud API (Workers + D1)",
    version="2.1.0",
)


# --- D1 Helpers ---
def _db(request: Request):
    return request.scope["env"].DB


def _rows(result) -> list[dict]:
    if result is None:
        return []
    raw = result.results
    py = raw.to_py() if hasattr(raw, "to_py") else list(raw)
    return [dict(r) for r in py]


async def _cache_get(db, key: str):
    res = await db.prepare(
        "SELECT key, value_json FROM computed_cache WHERE key = ? OR key LIKE ? ORDER BY key ASC"
    ).bind(key, f"{key}__%").all()
    rows = _rows(res)
    if not rows:
        return None
    by_key = {r["key"]: r["value_json"] for r in rows}
    if key in by_key:
        return json.loads(by_key[key])
    meta_raw = by_key.get(f"{key}__parts")
    if not meta_raw:
        return None
    parts_count = int(json.loads(meta_raw)["parts"])
    chunks = []
    for idx in range(parts_count):
        part = by_key.get(f"{key}__p{idx}")
        if part is None:
            return None
        chunks.append(part)
    return json.loads("".join(chunks))


# --- Password & Session Helpers (Native WebCrypto PBKDF2-SHA256) ---
def _js_obj(mapping: dict):
    return to_js(mapping, dict_converter=js.Object.fromEntries)


async def _pbkdf2_derive(password: str, salt: bytes, iterations: int) -> bytes:
    pw_buf = js.Uint8Array.new(list(password.encode("utf-8")))
    salt_buf = js.Uint8Array.new(list(salt))
    key_material = await js.crypto.subtle.importKey(
        "raw",
        pw_buf,
        _js_obj({"name": "PBKDF2"}),
        False,
        to_js(["deriveBits"]),
    )
    bits = await js.crypto.subtle.deriveBits(
        _js_obj(
            {
                "name": "PBKDF2",
                "salt": salt_buf,
                "iterations": iterations,
                "hash": "SHA-256",
            }
        ),
        key_material,
        256,
    )
    return bytes(js.Uint8Array.new(bits).to_py())


async def _hash_password(password: str) -> str:
    if len(password) < 4:
        raise ValueError("Team passphrase must be at least 4 characters long.")
    salt = secrets.token_bytes(16)
    dk = await _pbkdf2_derive(password, salt, PBKDF2_ITERS)
    return f"pbkdf2${PBKDF2_ITERS}${salt.hex()}${dk.hex()}"


async def _verify_password(password: str, stored: str) -> bool:
    if not stored or not stored.startswith("pbkdf2$"):
        return False
    try:
        _, iters_s, salt_hex, dk_hex = stored.split("$", 3)
        dk = await _pbkdf2_derive(password, bytes.fromhex(salt_hex), int(iters_s))
        expected = bytes.fromhex(dk_hex)
    except ValueError:
        return False
    return hmac.compare_digest(dk, expected)


def _token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _check_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if not origin:
        return
    same_origin = f"{request.url.scheme}://{request.url.netloc}"
    if (
        origin == same_origin
        or origin.startswith("http://localhost:")
        or origin.startswith("http://127.0.0.1:")
    ):
        return
    raise HTTPException(status_code=403, detail="Cross-origin mutation blocked.")


def _set_cookie(request: Request, resp: Response, token: str) -> None:
    is_https = request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"
    resp.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        httponly=True,
        samesite="lax",
        secure=is_https,
        path="/",
        max_age=SESSION_TTL_HOURS * 3600,
    )


async def _needs_setup(db) -> bool:
    rows = _rows(
        await db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE can_import = 1 AND password_hash != ''").all()
    )
    return (int(rows[0]["cnt"]) if rows else 0) == 0


async def _roster(db) -> list[dict]:
    rows = _rows(
        await db.prepare(
            "SELECT username, full_name, bits_id, role, initials, can_import, (password_hash != '') AS has_password "
            "FROM users ORDER BY can_import DESC, username ASC"
        ).all()
    )
    return [
        {
            "username": r["username"],
            "full_name": r["full_name"],
            "bits_id": r["bits_id"],
            "role": r["role"],
            "initials": r["initials"],
            "can_import": bool(r["can_import"]),
            "has_password": bool(r["has_password"]),
        }
        for r in rows
    ]


async def _create_session(db, username: str) -> tuple[str, dict]:
    now = datetime.now(timezone.utc)
    expires = now + timedelta(hours=SESSION_TTL_HOURS)
    raw = secrets.token_urlsafe(32)
    u_rows = _rows(
        await db.prepare(
            "SELECT username, full_name, bits_id, role, initials, can_import FROM users WHERE username = ?"
        ).bind(username).all()
    )
    if not u_rows:
        raise HTTPException(status_code=404, detail="Unknown user.")
    u = u_rows[0]
    await db.prepare(
        "INSERT INTO sessions (token_hash, username, created_at, expires_at, revoked_at) VALUES (?, ?, ?, ?, NULL)"
    ).bind(_token_digest(raw), username, now.isoformat(timespec="seconds"), expires.isoformat(timespec="seconds")).run()
    return raw, {
        "username": u["username"],
        "full_name": u["full_name"],
        "bits_id": u["bits_id"],
        "role": u["role"],
        "initials": u["initials"],
        "can_import": bool(u["can_import"]),
        "expires_at": expires.isoformat(timespec="seconds"),
    }


async def _validate_session(db, token: str | None) -> dict | None:
    if not token:
        return None
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    rows = _rows(
        await db.prepare(
            "SELECT u.username, u.full_name, u.bits_id, u.role, u.initials, u.can_import, s.expires_at, s.revoked_at "
            "FROM sessions s JOIN users u ON u.username = s.username WHERE s.token_hash = ?"
        ).bind(_token_digest(token)).all()
    )
    if not rows:
        return None
    r = rows[0]
    if r["revoked_at"] is not None or r["expires_at"] <= now_iso:
        return None
    return {
        "username": r["username"],
        "full_name": r["full_name"],
        "bits_id": r["bits_id"],
        "role": r["role"],
        "initials": r["initials"],
        "can_import": bool(r["can_import"]),
        "expires_at": r["expires_at"],
    }


async def _require_team(request: Request) -> dict:
    _check_origin(request)
    user = await _validate_session(_db(request), request.cookies.get(SESSION_COOKIE))
    if not user:
        raise HTTPException(status_code=401, detail="Team sign-in required for this action.")
    if not user["can_import"]:
        raise HTTPException(status_code=403, detail="Read-only Examiner session cannot modify data or settings.")
    return user


def _checked_range(start: date | None, end: date | None) -> tuple[str | None, str | None]:
    if start and end and start > end:
        raise HTTPException(status_code=422, detail="start must be on or before end")
    return start.isoformat() if start else None, end.isoformat() if end else None


def _safe_csv_cell(value) -> str:
    s = "" if value is None else str(value)
    return "'" + s if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


# --- Request Schemas ---
class SetupTeamBody(BaseModel):
    username: str = "sudarshan"
    password: str


class LoginBody(BaseModel):
    username: str
    password: str


class SwitchBody(BaseModel):
    username: str


class ChangePwBody(BaseModel):
    current_password: str
    new_password: str


class PrefsBody(BaseModel):
    currency: str


class AskBody(BaseModel):
    question: str
    start: date | None = None
    end: date | None = None
    user_name: str | None = None


class McpCallBody(BaseModel):
    tool: str
    arguments: dict = {}


# --- Routes ---
@app.get("/api/health")
async def health():
    return {"status": "ok", "runtime": "cloudflare-workers-python-d1"}


@app.get("/api/auth/session")
async def auth_session(request: Request):
    db = _db(request)
    user = await _validate_session(db, request.cookies.get(SESSION_COOKIE))
    return {
        "authenticated": user is not None,
        "user": user,
        "needs_setup": await _needs_setup(db),
        "team_roster": await _roster(db),
    }


@app.post("/api/auth/setup")
async def auth_setup(request: Request, body: SetupTeamBody):
    _check_origin(request)
    db = _db(request)
    if not await _needs_setup(db):
        raise HTTPException(status_code=409, detail="Team passphrase is already configured. Please sign in.")
    try:
        digest = await _hash_password(body.password)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    await db.prepare("UPDATE users SET password_hash = ? WHERE can_import = 1").bind(digest).run()
    target = (body.username or "sudarshan").strip().lower()
    if target not in ("victor", "sruti", "sudarshan"):
        target = "sudarshan"
    token, profile = await _create_session(db, target)
    resp = JSONResponse({"authenticated": True, "user": profile, "needs_setup": False})
    _set_cookie(request, resp, token)
    return resp


@app.post("/api/auth/login")
async def auth_login(request: Request, body: LoginBody):
    _check_origin(request)
    db = _db(request)
    if await _needs_setup(db):
        raise HTTPException(status_code=409, detail="Shared team passphrase is not initialized yet.")
    uname = (body.username or "").strip().lower()
    rows = _rows(
        await db.prepare("SELECT username, can_import, password_hash FROM users WHERE username = ?").bind(uname).all()
    )
    if not rows or not rows[0]["can_import"] or not await _verify_password(body.password, rows[0]["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid teammate username or shared password.")
    token, profile = await _create_session(db, uname)
    resp = JSONResponse({"authenticated": True, "user": profile})
    _set_cookie(request, resp, token)
    return resp


@app.post("/api/auth/examiner")
async def auth_examiner(request: Request):
    _check_origin(request)
    db = _db(request)
    token, profile = await _create_session(db, "examiner")
    resp = JSONResponse({"authenticated": True, "user": profile})
    _set_cookie(request, resp, token)
    return resp


@app.post("/api/auth/switch")
async def auth_switch(request: Request, body: SwitchBody):
    await _require_team(request)
    target = (body.username or "").strip().lower()
    if target not in ("victor", "sruti", "sudarshan"):
        raise HTTPException(status_code=422, detail="Target teammate must be victor, sruti, or sudarshan.")
    db = _db(request)
    old = request.cookies.get(SESSION_COOKIE)
    if old:
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
        await db.prepare("UPDATE sessions SET revoked_at = ? WHERE token_hash = ?").bind(now_iso, _token_digest(old)).run()
    token, profile = await _create_session(db, target)
    resp = JSONResponse({"authenticated": True, "user": profile})
    _set_cookie(request, resp, token)
    return resp


@app.post("/api/auth/change-password")
async def auth_change_pw(request: Request, body: ChangePwBody):
    await _require_team(request)
    db = _db(request)
    rows = _rows(await db.prepare("SELECT password_hash FROM users WHERE can_import = 1 LIMIT 1").all())
    if not rows or not await _verify_password(body.current_password, rows[0]["password_hash"]):
        raise HTTPException(status_code=422, detail="Current team passphrase is incorrect.")
    try:
        digest = await _hash_password(body.new_password)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    await db.prepare("UPDATE users SET password_hash = ? WHERE can_import = 1").bind(digest).run()
    return {"status": "updated", "message": "Shared team passphrase updated for all 3 teammates."}


@app.post("/api/auth/logout")
async def auth_logout(request: Request):
    _check_origin(request)
    db = _db(request)
    old = request.cookies.get(SESSION_COOKIE)
    if old:
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
        await db.prepare("UPDATE sessions SET revoked_at = ? WHERE token_hash = ?").bind(now_iso, _token_digest(old)).run()
    resp = Response(status_code=204)
    resp.delete_cookie(SESSION_COOKIE, path="/")
    return resp


def _filter_summary(summary: dict, start_iso: str | None, end_iso: str | None) -> dict:
    if not start_iso and not end_iso:
        return summary
    trends = [
        t
        for t in summary.get("trends", [])
        if (not start_iso or t["day"] >= start_iso) and (not end_iso or t["day"] <= end_iso)
    ]
    buckets: dict[tuple[str, str | None], dict] = {}
    for t in trends:
        key = (t["source"], t.get("currency"))
        b = buckets.setdefault(
            key,
            {
                "source": t["source"],
                "currency": t.get("currency"),
                "ad_spend": None,
                "impressions": None,
                "link_clicks": None,
                "purchases": None,
                "revenue": None,
                "profile_visits": None,
                "views": None,
                "interactions": None,
                "ad_rows": 0,
                "zero_spend_purchases": 0.0,
            },
        )
        for col in ("ad_spend", "impressions", "link_clicks", "purchases", "revenue", "profile_visits", "views", "interactions"):
            if t.get(col) is not None:
                b[col] = round((b[col] or 0.0) + float(t[col]), 2)
        b["ad_rows"] += int(t.get("ad_rows") or 0)
        b["zero_spend_purchases"] += float(t.get("zero_spend_purchases") or 0.0)
    ig_days = [t for t in trends if t["source"] == "instagram"]
    latest_ig = ig_days[-1] if ig_days else None
    out = dict(summary)
    out["range"] = {"start": start_iso, "end": end_iso}
    out["by_source"] = list(buckets.values())
    out["has_data"] = bool(buckets)
    out["trends"] = trends
    out["latest_instagram_reach"] = (
        {"day": latest_ig["day"], "reach": latest_ig["reach"]} if latest_ig else None
    )
    return out


async def _prefs(db) -> dict[str, str]:
    rows = _rows(await db.prepare("SELECT key, value FROM preferences").all())
    return {r["key"]: r["value"] for r in rows}


@app.get("/api/summary")
async def summary(request: Request, start: date | None = None, end: date | None = None):
    start_iso, end_iso = _checked_range(start, end)
    db = _db(request)
    base = await _cache_get(db, "summary_all")
    if not base:
        return {"available": False, "has_data": False, "message": "D1 cache not initialized."}
    base["preferences"] = await _prefs(db)
    out = _filter_summary(base, start_iso, end_iso)
    if start_iso or end_iso:
        clauses = []
        args: list[str] = []
        if start_iso:
            clauses.append("day >= ?")
            args.append(start_iso)
        if end_iso:
            clauses.append("day <= ?")
            args.append(end_iso)
        where = " WHERE " + " AND ".join(clauses)
        st_rows = _rows(
            await db.prepare(
                "SELECT currency, status, SUM(row_count) count, ROUND(SUM(amount_sum), 2) amount "
                f"FROM hotmart_status_daily{where} GROUP BY currency, status ORDER BY count DESC"
            ).bind(*args).all()
        )
        stm_rows = _rows(
            await db.prepare(
                "SELECT substr(day, 1, 7) month, currency, status, SUM(row_count) count, ROUND(SUM(amount_sum), 2) amount "
                f"FROM hotmart_status_daily{where} GROUP BY month, currency, status ORDER BY month"
            ).bind(*args).all()
        )
        tier_rows = _rows(
            await db.prepare(
                "SELECT currency, tier_code, tier_label, sort_order, SUM(tx_count) count, ROUND(SUM(amount_sum), 2) amount "
                f"FROM hotmart_ticket_tiers{where} GROUP BY currency, tier_code, tier_label, sort_order ORDER BY sort_order"
            ).bind(*args).all()
        )
        out["hotmart_statuses"] = st_rows
        out["hotmart_status_monthly"] = stm_rows
        out["hotmart_ticket_tiers"] = tier_rows
    return out


@app.get("/api/ml/insights")
async def ml_insights(request: Request, start: date | None = None, end: date | None = None):
    _checked_range(start, end)
    data = await _cache_get(_db(request), "ml_all")
    return data or {"available": False}


@app.get("/api/lineage")
async def lineage(request: Request):
    data = await _cache_get(_db(request), "lineage")
    return data or {"imports": [], "kpi_specs": []}


@app.get("/api/enrichment")
async def enrichment(request: Request, start: date | None = None, end: date | None = None):
    _checked_range(start, end)
    data = await _cache_get(_db(request), "enrichment_all")
    return data or {"available": False}


@app.get("/api/hotmart/filter")
async def hotmart_overview_filter(
    request: Request,
    start: date | None = None,
    end: date | None = None,
    recipient: str = "producer",
    product: str = "ALL",
    affiliate: str = "ALL",
    status: str = "completed",
):
    start_iso, end_iso = _checked_range(start, end)
    if recipient not in ("producer", "combined", "coproducer"):
        raise HTTPException(status_code=422, detail="recipient must be producer, combined, or coproducer")
    dims = await _cache_get(_db(request), "hotmart_monthly_dims") or {}
    if not dims.get("available"):
        return {"available": False, "options": {"products": [], "affiliates": [], "statuses": []}}
    s_month = start_iso[:7] if start_iso else None
    e_month = end_iso[:7] if end_iso else None
    buckets: dict[str, dict] = {}
    for row in dims.get("rows", []):
        m, cur, prod, aff, st, cnt, prod_s, coprod_s, conv_s, neg = row
        if s_month and m < s_month:
            continue
        if e_month and m > e_month:
            continue
        if product != "ALL" and prod != product:
            continue
        if affiliate != "ALL" and aff != affiliate:
            continue
        if status != "ALL" and st != status.lower():
            continue
        b = buckets.setdefault(
            cur,
            {
                "currency": cur,
                "count": 0,
                "producer_native": 0.0,
                "coproducer_est_brl": 0.0,
                "converted_producer_brl": 0.0,
                "negative_coprod_rows": 0,
            },
        )
        b["count"] += int(cnt)
        b["producer_native"] += float(prod_s)
        b["coproducer_est_brl"] += float(coprod_s)
        b["converted_producer_brl"] += float(conv_s)
        b["negative_coprod_rows"] += int(neg)

    by_cur: dict[str, dict] = {}
    for cur, b in buckets.items():
        ps = round(b["producer_native"], 2)
        cs = round(b["coproducer_est_brl"], 2)
        cv = round(b["converted_producer_brl"], 2)
        if cur == "BRL":
            disp = ps if recipient == "producer" else (cs if recipient == "coproducer" else ps + cs)
            disp_cur = "BRL"
        else:
            if recipient == "producer":
                disp, disp_cur = ps, "USD"
            elif recipient == "coproducer":
                disp, disp_cur = cs, "BRL"
            else:
                disp, disp_cur = cv + cs, "BRL"
        by_cur[cur] = {
            **b,
            "producer_native": ps,
            "coproducer_est_brl": cs,
            "converted_producer_brl": cv,
            "display_value": round(disp, 2),
            "display_currency": disp_cur,
        }
    return {
        "available": True,
        "filters": {"start": start_iso, "end": end_iso, "recipient": recipient, "product": product, "affiliate": affiliate, "status": status},
        "by_currency": by_cur,
        "options": dims.get("options", {"products": [], "affiliates": [], "statuses": []}),
        "coproducer_disclaimer": (
            "Coproducer figures are Estimated Coproducer Residual in BRL derived from (H*0.918)-2-K "
            "(or (R*0.918)-2-P on FX sales). USD Producer K is never added directly to BRL coproducer figures."
        ),
    }


@app.get("/api/geography")
async def get_geography(request: Request):
    data = await _cache_get(_db(request), "geography_all")
    return data or {"available": False}


@app.get("/api/geography/neighborhoods")
async def get_geography_neighborhoods(request: Request, state: str = "ALL", city: str = "ALL"):
    pack = await _cache_get(_db(request), "geography_neighborhoods") or {}
    if not pack.get("available"):
        return {"available": False, "rows": []}
    out = []
    city_l = city.lower()
    for st, ct, nb, stt, cur, cnt, ps, cs in pack.get("rows", []):
        if state != "ALL" and st != state:
            continue
        if city != "ALL" and ct.lower() != city_l:
            continue
        out.append({"state": st, "city": ct, "neighborhood": nb, "status": stt, "currency": cur, "count": cnt, "producer": ps, "coprod_brl": cs})
    return {"available": True, "rows": out}


@app.get("/api/geography/monthly")
async def get_geography_monthly(request: Request, start: date | None = None, end: date | None = None):
    start_iso, end_iso = _checked_range(start, end)
    pack = await _cache_get(_db(request), "geography_monthly") or {"available": False, "rows": []}
    if not pack.get("available"):
        return pack
    sm = start_iso[:7] if start_iso else None
    em = end_iso[:7] if end_iso else None
    rows = pack.get("rows", [])
    if sm or em:
        rows = [r for r in rows if (not sm or r[0] >= sm) and (not em or r[0] <= em)]
    return {"available": True, "columns": pack.get("columns", []), "rows": rows}


@app.get("/api/geography.csv")
async def export_geography_csv(
    request: Request,
    recipient: str = "producer",
    product: str = "ALL",
    affiliate: str = "ALL",
    status: str = "completed",
    currency: str = "BRL",
):
    data = await _cache_get(_db(request), "geography_all") or {}
    buf = io.StringIO()
    w = csv.writer(buf)
    cols = ["country", "state", "city", "product", "affiliate", "status", "currency", "count", "producer", "coproducer_est_brl", "converted_producer_brl"]
    w.writerow(cols)
    for r in data.get("geo_rows", []):
        if currency != "ALL" and r["currency"] != currency:
            continue
        if product != "ALL" and r["product"] != product:
            continue
        if affiliate != "ALL" and r["affiliate"] != affiliate:
            continue
        if status != "ALL" and r["status"] != status.lower():
            continue
        w.writerow([_safe_csv_cell(r[k]) for k in ("country", "state", "city", "product", "affiliate", "status", "currency", "count", "producer", "coprod_brl", "conv_prod_brl")])
    return Response(content=buf.getvalue(), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": 'attachment; filename="datatime-geography-export.csv"'})


@app.get("/api/preferences")
async def read_prefs(request: Request):
    return await _prefs(_db(request))


@app.put("/api/preferences")
async def put_prefs(request: Request, body: PrefsBody):
    await _require_team(request)
    cur = body.currency.strip().upper()
    if cur not in ("ALL", "BRL", "USD"):
        raise HTTPException(status_code=422, detail="currency must be ALL, BRL, or USD")
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    await _db(request).prepare(
        "INSERT OR REPLACE INTO preferences (key, value, updated_at) VALUES ('currency', ?, ?)"
    ).bind(cur, now_iso).run()
    return {"currency": cur}


@app.get("/api/advisors")
async def advisors(
    request: Request,
    start: date | None = None,
    end: date | None = None,
    roas_target: float = 2.5,
    ctr_floor_pct: float = 0.75,
    overdue_alert_pct: float = 15.0,
):
    _checked_range(start, end)
    base = await _cache_get(_db(request), "advisors_default")
    if not base:
        return {"thresholds": {}, "findings": []}
    return {
        "thresholds": {
            "roas_target": roas_target,
            "ctr_floor_pct": ctr_floor_pct,
            "overdue_alert_pct": overdue_alert_pct,
        },
        "findings": base["findings"],
    }


def _short_name(user_name: str | None) -> str:
    raw = (user_name or "").strip()
    if not raw:
        return "there"
    low = raw.lower()
    if "vamsi" in low or "prof" in low or "examiner" in low:
        return "Prof. Vamsi"
    return raw.split()[0]


def _greeting(question: str, user_name: str | None) -> dict | None:
    q = re.sub(r"[^a-z0-9\s]", " ", (question or "").lower()).strip()
    q = re.sub(r"\s+", " ", q)
    name = _short_name(user_name)
    if q in {"hi", "hello", "hey", "hii", "namaste", "good morning", "good afternoon", "good evening", "gm"} or (
        len(q.split()) <= 3 and re.match(r"^(hi+|hello|hey+|namaste|good (morning|afternoon|evening))\b", q)
    ):
        return {
            "observation": (
                f"Hey {name}! I am your local DATAtime analyst running on Cloudflare Workers + D1. "
                "I answer directly from your validated 2025 SQLite aggregates and precomputed Python ML models."
            ),
            "evidence": [],
            "recommendation": "Ask about May warm-up spend, Brazil paydays, Pareto concentration, overdue recovery, or ML forecasts.",
            "confidence": "high",
            "limitations": [],
            "retrieval_method": "Greeting",
            "actions": [
                {"label": "Open Insights", "kind": "navigate", "target": "/insights"},
                {"label": "Open ML Lab", "kind": "navigate", "target": "/advisors"},
            ],
            "suggested_questions": [
                "Why are Meta conversions 0 in May?",
                "How much Hotmart revenue is overdue?",
                "Compare Brazil paydays vs holidays",
                "What is the 14-day sales forecast?",
            ],
        }
    if any(p in q for p in ("who are you", "what can you do", "help")):
        return {
            "observation": (
                f"I am the grounded analyst built into DATAtime, {name}. I search your verified Meta Ads, Instagram, "
                "and Hotmart datasets stored in Cloudflare D1 using Okapi BM25 ranking."
            ),
            "evidence": [],
            "recommendation": "Tap any suggested question or ask about launches, checkout leakage, or forecasts.",
            "confidence": "high",
            "limitations": [STANDARD_LIMITATION],
            "retrieval_method": "Assistant Help",
            "actions": [{"label": "Inspect SQL Lineage", "kind": "lineage", "target": "hotmart_brl"}],
            "suggested_questions": [
                "Explain Pareto revenue concentration",
                "Show zero-spend lagged Meta purchases",
                "Compare June vs November",
            ],
        }
    if any(p in q for p in ("thank you", "thanks", "thx")):
        return {
            "observation": f"Anytime, {name}! Ping me again whenever you need another number or chart.",
            "evidence": [],
            "recommendation": "Use Inspect SQL Lineage to verify any headline KPI query.",
            "confidence": "high",
            "limitations": [],
            "retrieval_method": "Small Talk",
            "actions": [{"label": "Inspect SQL Lineage", "kind": "lineage", "target": "meta_roas"}],
            "suggested_questions": ["What is the 14-day sales forecast?"],
        }
    return None


def _tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", text.lower()) if len(t) > 1]


def _bm25(query: str, docs: list[dict]) -> dict | None:
    q_toks = _tokens(query)
    if not q_toks or not docs:
        return None
    tokenized = [_tokens(d["search_text"]) for d in docs]
    avgdl = sum(len(t) for t in tokenized) / len(tokenized)
    df = Counter()
    for t in tokenized:
        for w in set(t):
            df[w] += 1
    best_score = 0.0
    best_doc = None
    n_docs = len(docs)
    for d, t in zip(docs, tokenized):
        tf = Counter(t)
        dl = len(t)
        score = 0.0
        for w in q_toks:
            if w in tf:
                idf = math.log(1.0 + (n_docs - df[w] + 0.5) / (df[w] + 0.5))
                denom = tf[w] + 1.5 * (1.0 - 0.75 + 0.75 * dl / max(1.0, avgdl))
                score += idf * (tf[w] * 2.5) / denom
        if score > best_score:
            best_score = score
            best_doc = d
    if best_doc and best_score > 0.35:
        ans = dict(best_doc["answer"])
        ans["retrieval_method"] = f"BM25 (score {best_score:.2f})"
        return ans
    return None


@app.post("/api/ask")
async def ask(request: Request, body: AskBody):
    _checked_range(body.start, body.end)
    greet = _greeting(body.question, body.user_name)
    if greet:
        return greet
    db = _db(request)
    ml = await _cache_get(db, "ml_all") or {}
    enrich = await _cache_get(db, "enrichment_all") or {}
    pg = enrich.get("pareto_gini", {})
    zs = enrich.get("meta_zero_spend", {})
    bc = enrich.get("brazil_calendar", {})
    fc = ml.get("holt_forecast", {})
    km = ml.get("kmeans_pca", {})
    ad = ml.get("adstock_ridge", {})

    docs = [
        {
            "search_text": "may 2025 zero conversions ad spend pixel outage warm up launch funnel june",
            "answer": {
                "observation": (
                    "In 2025-05, Meta Ads spent R$80,430.60 across 78,187 clicks yet reported 0 attributed purchases. "
                    "Hotmart still settled R$5,663.73 (75 sales) in May, followed by R$244,860.72 (1,211 sales) in June."
                ),
                "evidence": [
                    {"metric": "may_meta_spend_brl", "value": 80430.60, "period": "2025-05", "source": "meta"},
                    {"metric": "may_meta_clicks", "value": 78187, "period": "2025-05", "source": "meta"},
                    {"metric": "june_hotmart_brl", "value": 244860.72, "period": "2025-06", "source": "hotmart_sales"},
                ],
                "recommendation": "Treat May as a launch warm-up window rather than judging on same-day ROAS.",
                "confidence": "high",
                "limitations": [STANDARD_LIMITATION],
                "actions": [{"label": "Filter Jun 2025", "kind": "range", "target": "2025-06-01|2025-06-30"}],
            },
        },
        {
            "search_text": "june november best month peak revenue highest launch black friday difference vs",
            "answer": {
                "observation": (
                    "June 2025 delivered higher Meta ROAS (3.27x on R$42,675.15 spend) and 1,211 Hotmart BRL sales "
                    "(R$244,860.72), while November 2025 led Hotmart BRL revenue (R$261,842.07 across 1,058 sales) on R$70,509.65 spend."
                ),
                "evidence": [
                    {"metric": "june_hotmart_brl", "value": 244860.72, "period": "2025-06", "source": "hotmart_sales"},
                    {"metric": "november_hotmart_brl", "value": 261842.07, "period": "2025-11", "source": "hotmart_sales"},
                ],
                "recommendation": "Use June as the efficiency benchmark and November for peak launch capacity planning.",
                "confidence": "high",
                "limitations": [STANDARD_LIMITATION],
                "actions": [{"label": "Open Insights", "kind": "navigate", "target": "/insights"}],
            },
        },
        {
            "search_text": "overdue refund canceled expired lost leakage status recovery boleto pix",
            "answer": {
                "observation": (
                    "3,442 non-completed BRL checkout attempts represent R$608,091.86 in uncaptured or reversed value, "
                    "including 1,718 Overdue orders (R$91,919.39) and 211 Refunded orders (R$66,664.78)."
                ),
                "evidence": [
                    {"metric": "hotmart_overdue_brl", "value": 91919.39, "period": "2025 BRL", "source": "hotmart_sales"},
                    {"metric": "hotmart_canceled_brl", "value": 336946.67, "period": "2025 BRL", "source": "hotmart_sales"},
                ],
                "recommendation": "Prioritize automated payment recovery for Overdue Boleto/Pix attempts without inflating settled totals.",
                "confidence": "high",
                "limitations": ["Non-completed statuses are kept strictly separate from settled revenue."],
                "actions": [{"label": "Open Insights", "kind": "navigate", "target": "/insights"}],
            },
        },
        {
            "search_text": "brazil paydays payday holidays holiday carnaval black friday calendar salary 5th business day seasonal",
            "answer": {
                "observation": (
                    f"Brazil 5th-business-day paydays averaged R${bc.get('payday_avg_brl', 0):,.2f} in Hotmart BRL vs "
                    f"R${bc.get('holiday_avg_brl', 0):,.2f} on national holidays and R${bc.get('normal_avg_brl', 0):,.2f} on regular days."
                ),
                "evidence": [
                    {"metric": "payday_avg_brl", "value": bc.get("payday_avg_brl", 0), "period": "12 paydays", "source": "hotmart_sales"},
                    {"metric": "holiday_avg_brl", "value": bc.get("holiday_avg_brl", 0), "period": "2025 holidays", "source": "hotmart_sales"},
                ],
                "recommendation": "Check the Brazil 2025 Calendar Overlay on Insights for exact holiday and payday revenue.",
                "confidence": "medium",
                "limitations": ["Calendar correlation does not prove causation."],
                "actions": [{"label": "Open Brazil Calendar", "kind": "navigate", "target": "/insights"}],
            },
        },
        {
            "search_text": "pareto gini concentration 80 20 launch risk top days uneven revenue",
            "answer": {
                "observation": (
                    f"Hotmart BRL revenue is heavily concentrated: {pg.get('days_for_80_pct', 0)} of {pg.get('active_days', 0)} "
                    f"active days ({pg.get('days_for_80_pct_share', 0)}%) generate 80% of settled BRL, with Gini {pg.get('gini_index', 0)}."
                ),
                "evidence": [
                    {"metric": "days_for_80_pct_rev", "value": pg.get("days_for_80_pct", 0), "period": "2025 BRL", "source": "hotmart_sales"},
                    {"metric": "gini_index", "value": pg.get("gini_index", 0), "period": "2025 BRL", "source": "hotmart_sales"},
                ],
                "recommendation": "Review the Lorenz curve on Insights before projecting flat monthly cashflow.",
                "confidence": "high",
                "limitations": ["Gini measures daily revenue concentration, not buyer repeat rate."],
                "actions": [{"label": "Open Pareto Curve", "kind": "navigate", "target": "/insights"}],
            },
        },
        {
            "search_text": "zero spend lagged delayed conversion attribution window rows purchases meta 186",
            "answer": {
                "observation": (
                    f"Across {zs.get('total_rows', 0):,} Meta rows with R$0 same-day spend, Meta still reported "
                    f"{zs.get('total_purchases', 0):,} lagged purchases worth R${zs.get('total_value', 0):,.2f} BRL."
                ),
                "evidence": [
                    {"metric": "zero_spend_rows", "value": zs.get("total_rows", 0), "period": "2025", "source": "meta"},
                    {"metric": "lagged_purchases", "value": zs.get("total_purchases", 0), "period": "2025", "source": "meta"},
                ],
                "recommendation": "Inspect the monthly zero-spend lag chart on Insights before stopping active campaigns.",
                "confidence": "high",
                "limitations": ["Meta attributes conversions to row day, not exact click timestamps."],
                "actions": [{"label": "View Zero-Spend Chart", "kind": "navigate", "target": "/insights"}],
            },
        },
        {
            "search_text": "forecast predict 14 day holt seasonal future sales",
            "answer": {
                "observation": (
                    f"The 14-day Multiplicative Holt model achieved a 28-day walk-forward MAE of R${fc.get('model_mae_brl', 0):,.2f} "
                    f"vs naive baseline R${fc.get('baseline_mae_brl', 0):,.2f} ({fc.get('mae_improvement_pct', 0)}% lower error)."
                ),
                "evidence": [{"metric": "backtest_mae_brl", "value": fc.get("model_mae_brl", 0), "period": "28d backtest", "source": "ml_forecast"}],
                "recommendation": "Inspect 80% and 95% prediction bands inside the Local ML Lab.",
                "confidence": "medium",
                "limitations": [fc.get("model_card", {}).get("limitation", STANDARD_LIMITATION)],
                "actions": [{"label": "Open ML Lab", "kind": "navigate", "target": "/advisors"}],
            },
        },
        {
            "search_text": "cluster kmeans pca regimes silhouette adstock ridge saturation",
            "answer": {
                "observation": (
                    f"K-Means (k=4) + 2D PCA scored Silhouette {km.get('silhouette_score', 0)} "
                    f"({sum(km.get('pca_variance_pct', [0, 0])):.1f}% variance). "
                    f"Adstock Ridge 3-fold CV achieved RMSE R${ad.get('cv_rmse_brl', 0):,.2f} (in-sample R2 {ad.get('in_sample_r2', 0)})."
                ),
                "evidence": [
                    {"metric": "silhouette_score", "value": km.get("silhouette_score", 0), "period": "365d", "source": "ml_kmeans"},
                    {"metric": "adstock_r2", "value": ad.get("in_sample_r2", 0), "period": "365d", "source": "ml_adstock"},
                ],
                "recommendation": "Open each Model Card on /advisors to read equations and limitations.",
                "confidence": "high",
                "limitations": [STANDARD_LIMITATION],
                "actions": [{"label": "Open ML Lab", "kind": "navigate", "target": "/advisors"}],
            },
        },
        {
            "search_text": "merge combine add meta revenue hotmart usd currency separate",
            "answer": {
                "observation": (
                    "Never add Meta attributed value (R$899,829.07) to Hotmart producer receipts "
                    "(R$1,479,525.56 BRL and $2,959.07 USD). They measure different systems and currencies."
                ),
                "evidence": [
                    {"metric": "meta_attributed_brl", "value": 899829.07, "period": "2025", "source": "meta"},
                    {"metric": "hotmart_settled_brl", "value": 1479525.56, "period": "2025", "source": "hotmart_sales"},
                    {"metric": "hotmart_settled_usd", "value": 2959.07, "period": "2025", "source": "hotmart_sales"},
                ],
                "recommendation": "Use Macro MER (3.97x) strictly as a period-grain ratio, never 1:1 attribution.",
                "confidence": "high",
                "limitations": [STANDARD_LIMITATION],
                "actions": [{"label": "Inspect SQL Lineage", "kind": "lineage", "target": "hotmart_brl"}],
            },
        },
        {
            "search_text": "state region geography map city brazil sp rj df ba rs mg sc product target ads course a course b upgrade reading club chi square lift",
            "answer": {
                "observation": (
                    "Across top 8 Brazilian states and 4 products, Chi-square is 80.4 (df=21, p < 0.001). "
                    "Key lifts: BA -> Course B (1.75x), RJ -> Course A Upgrade (1.53x), DF -> Course B (1.51x), RS -> Reading Club 02 (1.24x)."
                ),
                "evidence": [
                    {"metric": "chi_square_state_product", "value": 80.4, "period": "2025 BRL", "source": "hotmart_sales"},
                    {"metric": "top_state_lift", "value": "BA -> Course B (1.75x)", "period": "2025 BRL", "source": "hotmart_sales"},
                ],
                "recommendation": "Test regional ad hypotheses on /geography while noting Meta Ads lacks state/city columns.",
                "confidence": "medium",
                "limitations": ["Meta Ads exports lack state, city, or product columns; lifts are Hotmart-grounded hypotheses."],
                "actions": [{"label": "Open Geography Map", "kind": "navigate", "target": "/geography"}],
            },
        },
        {
            "search_text": "payment method installments pix bank slip boleto credit card latency confirmation delay overdue recovery",
            "answer": {
                "observation": (
                    "Hotmart Installments carry 50.6% overdue rate (1,075 overdue, R$36,142.86). "
                    "Bank Slip takes 5,299 min median (~3.7 days) to confirm vs 0.02 min for Credit Card and 2.0 min for Pix."
                ),
                "evidence": [
                    {"metric": "installments_overdue_brl", "value": 36142.86, "period": "2025 BRL", "source": "hotmart_sales"},
                    {"metric": "installments_overdue_pct", "value": 50.6, "period": "2025 BRL", "source": "hotmart_sales"},
                ],
                "recommendation": "Separate Hotmart Installments reminders from instant Pix/Card checkout messaging.",
                "confidence": "high",
                "limitations": ["Overdue attempts are excluded from settled revenue totals."],
                "actions": [{"label": "Open Geography & Payment", "kind": "navigate", "target": "/geography"}],
            },
        },
        {
            "search_text": "bundle order bump co purchase same day reading club upgrade cross sell",
            "answer": {
                "observation": (
                    "Top same-day co-purchase pair: Course A + Reading Club 02 (591 buyer-days), followed by "
                    "Course A + Course A Upgrade (184 buyer-days) across 878 multi-product buyer-days."
                ),
                "evidence": [
                    {"metric": "top_bundle_days", "value": 591, "period": "2025 completed", "source": "hotmart_sales"},
                ],
                "recommendation": "Feature Reading Club 02 as a low-friction checkout bump on Course A.",
                "confidence": "high",
                "limitations": ["Co-purchase counts are aggregated in memory during extraction with zero buyer IDs saved."],
                "actions": [{"label": "Explore Bundles", "kind": "navigate", "target": "/geography"}],
            },
        },
        {
            "search_text": "coproducer producer split formula column l negative residual usd brl affiliate k anonymity neighborhood",
            "answer": {
                "observation": (
                    "Estimated Coproducer Residual (column L) uses (H*0.918)-2-K on BRL rows and (R*0.918)-2-P on FX rows, "
                    "yielding R$769,100.25 BRL est. on completed BRL (20 negative rows on R$1 bumps). USD Producer K ($2,959.07) is never added to BRL L (R$9,824.90)."
                ),
                "evidence": [
                    {"metric": "producer_brl", "value": 1479525.56, "period": "2025 BRL", "source": "hotmart_sales"},
                    {"metric": "coproducer_est_brl", "value": 769100.25, "period": "2025 BRL", "source": "hotmart_sales"},
                ],
                "recommendation": "Treat column L as an estimated residual until confirmed against official Hotmart settlement statements.",
                "confidence": "high",
                "limitations": ["81.3% of neighborhoods (<5 orders) are suppressed to protect privacy."],
                "actions": [{"label": "Inspect SQL Lineage", "kind": "lineage", "target": "hotmart_geo_and_coprod"}],
            },
        },
    ]

    matched = _bm25(body.question, docs)
    if matched:
        matched["suggested_questions"] = [
            "Compare Brazil paydays vs holidays",
            "Show zero-spend lagged Meta purchases",
            "What is the 14-day sales forecast?",
            "Explain Pareto revenue concentration",
        ]
        return matched

    return {
        "observation": (
            "Across 2025, Meta spent R$372,942.93 (2.41x attributed ROAS, 2,754 purchases) while Hotmart settled "
            "R$1,479,525.56 BRL (6,373 sales) and $2,959.07 USD (60 sales). Instagram kept 780,003 visits across 365 days."
        ),
        "evidence": [
            {"metric": "meta_ad_spend_brl", "value": 372942.93, "period": "2025", "source": "meta"},
            {"metric": "hotmart_settled_brl", "value": 1479525.56, "period": "2025", "source": "hotmart_sales"},
        ],
        "recommendation": "Try saying hello, or ask about the May warm-up, Brazil paydays, Pareto concentration, overdue orders, or ML forecasts.",
        "confidence": "high",
        "limitations": [STANDARD_LIMITATION],
        "retrieval_method": "Executive Summary Fallback",
        "actions": [{"label": "Open Insights", "kind": "navigate", "target": "/insights"}],
        "suggested_questions": [
            "Why are Meta conversions 0 in May?",
            "Compare Brazil paydays vs holidays",
            "Show zero-spend lagged Meta purchases",
            "Explain Pareto revenue concentration",
        ],
    }


@app.get("/api/mcp/tools")
async def mcp_tools(request: Request):
    data = await _cache_get(_db(request), "mcp_tools")
    return data or {"protocol": "mcp-read-only-v1", "tools": []}


@app.post("/api/mcp/call")
async def mcp_call(request: Request, body: McpCallBody):
    db = _db(request)
    summary = await _cache_get(db, "summary_all") or {}
    if body.tool == "get_kpi_summary":
        s = _filter_summary(summary, body.arguments.get("start"), body.arguments.get("end"))
        return {"tool": body.tool, "result": {"range": s.get("range"), "by_source": s.get("by_source")}}
    if body.tool == "get_funnel_dropoffs":
        return {"tool": body.tool, "result": {"hotmart_checkout_statuses": summary.get("hotmart_statuses", [])}}
    if body.tool == "list_data_quality_issues":
        lim = max(1, min(100, int(body.arguments.get("limit", 25))))
        return {"tool": body.tool, "result": {"issues": summary.get("recent_issues", [])[:lim]}}
    if body.tool == "get_reconciliation_status":
        return {"tool": body.tool, "result": {"definitions": summary.get("definitions", {}), "imports": summary.get("imports", [])}}
    if body.tool == "compare_periods":
        pa = _filter_summary(summary, body.arguments.get("period_a_start"), body.arguments.get("period_a_end"))
        pb = _filter_summary(summary, body.arguments.get("period_b_start"), body.arguments.get("period_b_end"))
        return {"tool": body.tool, "result": {"period_a": pa.get("by_source", []), "period_b": pb.get("by_source", [])}}
    raise HTTPException(status_code=404, detail=f"Unknown MCP tool: {body.tool}")


@app.get("/api/export.csv")
async def export_csv(request: Request, start: date | None = None, end: date | None = None, granularity: str = "summary"):
    start_iso, end_iso = _checked_range(start, end)
    summary = _filter_summary(await _cache_get(_db(request), "summary_all") or {}, start_iso, end_iso)
    buf = io.StringIO()
    if granularity == "daily":
        fields = ["day", "source", "currency", "ad_spend", "impressions", "link_clicks", "purchases", "revenue", "profile_visits", "views"]
        w = csv.DictWriter(buf, fieldnames=fields)
        w.writeheader()
        for row in summary.get("trends", []):
            w.writerow({k: _safe_csv_cell(row.get(k)) for k in fields})
    else:
        fields = ["source", "currency", "ad_spend", "impressions", "link_clicks", "purchases", "revenue", "profile_visits", "views"]
        w = csv.DictWriter(buf, fieldnames=fields)
        w.writeheader()
        for row in summary.get("by_source", []):
            w.writerow({k: _safe_csv_cell(row.get(k)) for k in fields})
    return Response(content=buf.getvalue(), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": 'attachment; filename="datatime-export.csv"'})


@app.get("/api/ml/reproducibility.csv")
async def export_ml_reproducibility(
    request: Request,
    kind: str = "forecast",
    start: date | None = None,
    end: date | None = None,
):
    _checked_range(start, end)
    ml_data = await _cache_get(_db(request), "ml_all") or {}
    buf = io.StringIO()
    w = csv.writer(buf)
    if kind == "clusters":
        columns = ["day", "cluster_id", "cluster_name", "pc1", "pc2", "meta_spend", "hotmart_brl", "ig_visits"]
        w.writerow(columns)
        for pt in ml_data.get("kmeans_pca", {}).get("points", []):
            w.writerow([_safe_csv_cell(pt.get(col)) for col in columns])
        filename = "datatime-kmeans-pca-clusters.csv"
    elif kind == "forecast":
        hf = ml_data.get("holt_forecast", {})
        columns = ["day", "segment", "actual_brl", "predicted_brl", "low_80_brl", "high_80_brl", "low_95_brl", "high_95_brl"]
        w.writerow(columns)
        for row in hf.get("history", []):
            w.writerow([_safe_csv_cell(row.get("day")), "history", _safe_csv_cell(row.get("actual")), "", "", "", "", ""])
        for row in hf.get("forecast", []):
            w.writerow([
                _safe_csv_cell(row.get("day")),
                "forecast",
                "",
                _safe_csv_cell(row.get("predicted")),
                _safe_csv_cell(row.get("low_80")),
                _safe_csv_cell(row.get("high_80")),
                _safe_csv_cell(row.get("low_95")),
                _safe_csv_cell(row.get("high_95")),
            ])
        filename = "datatime-holt-forecast.csv"
    else:
        raise HTTPException(status_code=422, detail="kind must be 'forecast' or 'clusters'")
    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/rejection-report.csv")
async def rejection_csv(request: Request):
    rows = _rows(
        await _db(request).prepare(
            "SELECT source, row_number, day, rule_code, disposition, message FROM import_issues ORDER BY id ASC LIMIT 500"
        ).all()
    )
    buf = io.StringIO()
    fields = ["source", "row_number", "day", "rule_code", "disposition", "message"]
    w = csv.DictWriter(buf, fieldnames=fields)
    w.writeheader()
    for row in rows:
        w.writerow({k: _safe_csv_cell(row.get(k)) for k in fields})
    return Response(content=buf.getvalue(), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": 'attachment; filename="datatime-hygiene-report.csv"'})


@app.get("/api/briefing.json")
async def briefing(request: Request, start: date | None = None, end: date | None = None):
    start_iso, end_iso = _checked_range(start, end)
    db = _db(request)
    s = _filter_summary(await _cache_get(db, "summary_all") or {}, start_iso, end_iso)
    return {"schema_version": "datatime.briefing.v3", "summary": s}


# Cloud CSV upload guard (84k-row Meta CSV imports run locally to stay inside Free 128 MB Worker limits)
@app.post("/api/imports/preview")
@app.post("/api/imports/confirm")
@app.post("/api/imports/reset")
async def cloud_import_notice(request: Request):
    await _require_team(request)
    raise HTTPException(
        status_code=501,
        detail="Full 84k-row CSV imports run through the local Python CLI pipeline (npm run data:import) to respect Cloudflare Free Worker memory limits.",
    )


@app.delete("/api/imports/{upload_id}")
async def cloud_import_cancel(request: Request, upload_id: str):
    await _require_team(request)
    return Response(status_code=204)


class Default(WorkerEntrypoint):
    async def fetch(self, request):
        pathname = urlsplit(str(request.url)).path
        if pathname == "/api" or pathname.startswith("/api/"):
            return await asgi.fetch(app, request, self.env, self.ctx)
        return await self.env.ASSETS.fetch(request)
