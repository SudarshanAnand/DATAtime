"""FastAPI contract for validated DATAtime aggregates, team auth, local ML, lineage, and MCP."""

from __future__ import annotations

import csv
import io
import json
import os
from datetime import date, datetime, timezone

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from .dashboard_advisor import MCP_TOOLS, answer_question, call_mcp_tool, generate_findings
from .dashboard_auth import (
    SESSION_COOKIE,
    SESSION_TTL_HOURS,
    authenticate_user,
    change_team_password,
    create_session,
    list_team_roster,
    needs_team_setup,
    revoke_session,
    set_team_password,
    validate_session,
)
from .dashboard_data import (
    MAX_UPLOAD_BYTES,
    cancel_upload,
    confirm_upload,
    get_preferences,
    query_enrichment,
    query_geography,
    query_geography_monthly_export,
    query_hotmart_overview_filter,
    query_issues,
    query_lineage,
    query_summary,
    run_import,
    set_preference,
    stage_upload_preview,
)
from .dashboard_ml import compute_ml_suite


class SourceSummary(BaseModel):
    source: str
    currency: str | None = None
    ad_spend: float | None = None
    impressions: float | None = None
    link_clicks: float | None = None
    purchases: float | None = None
    revenue: float | None = None
    profile_visits: float | None = None
    views: float | None = None
    interactions: float | None = None
    ad_rows: int = 0
    zero_spend_purchases: float = 0.0


class ImportAudit(BaseModel):
    source: str
    filename: str
    sha256: str
    imported_at: str
    accepted_rows: int
    rejected_rows: int
    excluded_rows: int
    quarantined_fields: int = 0
    status_counts: str
    min_date: str | None = None
    max_date: str | None = None
    notes: str
    actor_name: str = "Local CLI"
    actor_roll: str = "CLI"


class DailyMetric(SourceSummary):
    day: str
    reach: float | None = None


class DateRange(BaseModel):
    start: str | None = None
    end: str | None = None


class LatestReach(BaseModel):
    day: str
    reach: float | None = None


class StatusRow(BaseModel):
    currency: str
    status: str
    count: int
    amount: float


class MonthlyStatusRow(StatusRow):
    month: str


class TicketTierRow(BaseModel):
    currency: str
    tier_code: str
    tier_label: str
    sort_order: int
    count: int
    amount: float


class HeatmapCell(BaseModel):
    currency: str
    weekday: int
    hour: int
    count: int
    amount: float


class IssueCount(BaseModel):
    source: str
    rule_code: str
    disposition: str
    count: int


class IssueItem(BaseModel):
    source: str
    row_number: int
    day: str | None = None
    rule_code: str
    disposition: str
    message: str


class CalendarDay(BaseModel):
    day: str
    meta: str
    instagram: str
    hotmart: str


class CalendarCoverage(BaseModel):
    min_date: str | None = None
    max_date: str | None = None
    days: list[CalendarDay] = Field(default_factory=list)


class SummaryResponse(BaseModel):
    available: bool
    has_data: bool = False
    message: str | None = None
    range: DateRange | None = None
    preferences: dict[str, str] = Field(default_factory=dict)
    by_source: list[SourceSummary] = Field(default_factory=list)
    imports: list[ImportAudit] = Field(default_factory=list)
    trends: list[DailyMetric] = Field(default_factory=list)
    hotmart_statuses: list[StatusRow] = Field(default_factory=list)
    hotmart_status_monthly: list[MonthlyStatusRow] = Field(default_factory=list)
    hotmart_ticket_tiers: list[TicketTierRow] = Field(default_factory=list)
    hotmart_hourly_heatmap: list[HeatmapCell] = Field(default_factory=list)
    issue_summary: list[IssueCount] = Field(default_factory=list)
    recent_issues: list[IssueItem] = Field(default_factory=list)
    calendar_coverage: CalendarCoverage | None = None
    latest_instagram_reach: LatestReach | None = None
    definitions: dict[str, str] = Field(default_factory=dict)


class ConfirmUploadRequest(BaseModel):
    upload_id: str
    sha256: str


class PreferencesRequest(BaseModel):
    currency: str


class AskRequest(BaseModel):
    question: str
    start: date | None = None
    end: date | None = None
    user_name: str | None = None


class McpCallRequest(BaseModel):
    tool: str
    arguments: dict = Field(default_factory=dict)


class LoginRequest(BaseModel):
    username: str
    password: str


class SetupTeamRequest(BaseModel):
    username: str = "sudarshan"
    password: str


class SwitchMemberRequest(BaseModel):
    username: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


app = FastAPI(
    title="DATAtime Analytical & Local ML API",
    description="Validated marketing aggregates, scrypt team authentication, explainable local ML models, lineage inspection, and read-only MCP tools.",
    version="2.1.0",
)


def _cookie_secure() -> bool:
    return os.environ.get("DATATIME_COOKIE_SECURE", "0") == "1"


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        httponly=True,
        samesite="lax",
        secure=_cookie_secure(),
        path="/",
        max_age=SESSION_TTL_HOURS * 3600,
    )


def _check_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if not origin:
        return
    allowed = os.environ.get("DATATIME_PUBLIC_ORIGIN", "").strip()
    if allowed and origin == allowed:
        return
    if origin.startswith("http://localhost:") or origin.startswith("http://127.0.0.1:") or origin.startswith("http://testserver"):
        return
    raise HTTPException(status_code=403, detail="Cross-origin mutation blocked.")


def _require_team_member(request: Request) -> dict:
    _check_origin(request)
    token = request.cookies.get(SESSION_COOKIE)
    user = validate_session(token)
    if not user:
        raise HTTPException(status_code=401, detail="Team sign-in required for this action.")
    if not user.get("can_import"):
        raise HTTPException(status_code=403, detail="Read-only Examiner session cannot modify data or settings.")
    return user


def checked_range(start: date | None, end: date | None) -> tuple[str | None, str | None]:
    if start and end and start > end:
        raise HTTPException(status_code=422, detail="start must be on or before end")
    return start.isoformat() if start else None, end.isoformat() if end else None


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# --- Team Authentication Endpoints ---
@app.get("/api/auth/session")
def read_session(request: Request) -> dict:
    token = request.cookies.get(SESSION_COOKIE)
    user = validate_session(token)
    return {
        "authenticated": user is not None,
        "user": user,
        "needs_setup": needs_team_setup(),
        "team_roster": list_team_roster(),
    }


@app.post("/api/auth/setup")
def setup_team_password(request: Request, body: SetupTeamRequest) -> JSONResponse:
    _check_origin(request)
    if not needs_team_setup():
        raise HTTPException(status_code=409, detail="Team passphrase is already configured. Please sign in.")
    try:
        set_team_password(body.password)
        target = (body.username or "sudarshan").strip().lower()
        if target not in ("victor", "sruti", "sudarshan"):
            target = "sudarshan"
        token, profile = create_session(target)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    resp = JSONResponse({"authenticated": True, "user": profile, "needs_setup": False})
    _set_session_cookie(resp, token)
    return resp


@app.post("/api/auth/login")
def login_team(request: Request, body: LoginRequest) -> JSONResponse:
    _check_origin(request)
    if needs_team_setup():
        raise HTTPException(status_code=409, detail="Shared team passphrase is not initialized yet.")
    client_ip = request.client.host if request.client else "local"
    try:
        token, profile = authenticate_user(body.username, body.password, client_key=client_ip)
    except PermissionError as exc:
        raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": "60"}) from exc
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    resp = JSONResponse({"authenticated": True, "user": profile})
    _set_session_cookie(resp, token)
    return resp


@app.post("/api/auth/examiner")
def login_examiner(request: Request) -> JSONResponse:
    _check_origin(request)
    token, profile = create_session("examiner")
    resp = JSONResponse({"authenticated": True, "user": profile})
    _set_session_cookie(resp, token)
    return resp


@app.post("/api/auth/switch")
def switch_team_member(request: Request, body: SwitchMemberRequest) -> JSONResponse:
    _require_team_member(request)
    target = (body.username or "").strip().lower()
    if target not in ("victor", "sruti", "sudarshan"):
        raise HTTPException(status_code=422, detail="Target teammate must be victor, sruti, or sudarshan.")
    revoke_session(request.cookies.get(SESSION_COOKIE))
    token, profile = create_session(target)
    resp = JSONResponse({"authenticated": True, "user": profile})
    _set_session_cookie(resp, token)
    return resp


@app.post("/api/auth/change-password")
def rotate_team_password(request: Request, body: ChangePasswordRequest) -> dict[str, str]:
    _require_team_member(request)
    try:
        change_team_password(body.current_password, body.new_password)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"status": "updated", "message": "Shared team passphrase updated for all 3 teammates."}


@app.post("/api/auth/logout")
def logout_team(request: Request) -> Response:
    _check_origin(request)
    revoke_session(request.cookies.get(SESSION_COOKIE))
    resp = Response(status_code=204)
    resp.delete_cookie(SESSION_COOKIE, path="/")
    return resp


# --- Core Analytics & ML Endpoints ---
@app.get("/api/summary", response_model=SummaryResponse)
def summary(start: date | None = None, end: date | None = None) -> dict:
    start_iso, end_iso = checked_range(start, end)
    return query_summary(start_iso, end_iso)


@app.get("/api/ml/insights")
def ml_insights(start: date | None = None, end: date | None = None) -> dict:
    start_iso, end_iso = checked_range(start, end)
    return compute_ml_suite(start_iso, end_iso)


@app.get("/api/lineage")
def lineage() -> dict:
    return query_lineage()


@app.get("/api/enrichment")
def enrichment(start: date | None = None, end: date | None = None) -> dict:
    start_iso, end_iso = checked_range(start, end)
    return query_enrichment(start_iso, end_iso)


@app.get("/api/preferences")
def read_preferences() -> dict[str, str]:
    return get_preferences()


@app.put("/api/preferences")
def update_preferences(request: Request, body: PreferencesRequest) -> dict[str, str]:
    _require_team_member(request)
    try:
        return set_preference("currency", body.currency)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/advisors")
def advisors(
    start: date | None = None,
    end: date | None = None,
    roas_target: float = 2.5,
    ctr_floor_pct: float = 0.75,
    overdue_alert_pct: float = 15.0,
) -> dict:
    start_iso, end_iso = checked_range(start, end)
    findings = generate_findings(
        start=start_iso,
        end=end_iso,
        roas_target=roas_target,
        ctr_floor_pct=ctr_floor_pct,
        overdue_alert_pct=overdue_alert_pct,
    )
    return {
        "thresholds": {
            "roas_target": roas_target,
            "ctr_floor_pct": ctr_floor_pct,
            "overdue_alert_pct": overdue_alert_pct,
        },
        "findings": findings,
    }


@app.post("/api/ask")
def ask_assistant(body: AskRequest) -> dict:
    start_iso, end_iso = checked_range(body.start, body.end)
    return answer_question(body.question, start_iso, end_iso, user_name=body.user_name)


@app.get("/api/mcp/tools")
def list_mcp_tools() -> dict:
    return {"protocol": "mcp-read-only-v1", "tools": MCP_TOOLS}


@app.post("/api/mcp/call")
def invoke_mcp_tool(body: McpCallRequest) -> dict:
    try:
        return {"tool": body.tool, "readOnly": True, "result": call_mcp_tool(body.tool, body.arguments)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# --- Protected Import & Staging Endpoints ---
@app.post("/api/imports/preview")
async def preview_import(
    request: Request,
    source: str = Form(...),
    file: UploadFile = File(...),
) -> dict:
    _require_team_member(request)
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit() and int(content_length) > MAX_UPLOAD_BYTES + 65536:
        raise HTTPException(status_code=413, detail="Upload exceeds 64 MiB size limit.")

    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Upload exceeds 64 MiB size limit.")
        chunks.append(chunk)
    raw = b"".join(chunks)
    if not raw:
        raise HTTPException(status_code=422, detail="Uploaded CSV file is empty.")

    try:
        return stage_upload_preview(source, file.filename or f"{source}.csv", raw)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/imports/confirm")
def confirm_import(request: Request, body: ConfirmUploadRequest) -> dict:
    user = _require_team_member(request)
    try:
        return confirm_upload(
            body.upload_id,
            body.sha256,
            actor_name=user["full_name"],
            actor_roll=user["bits_id"],
        )
    except (FileNotFoundError, TimeoutError) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.delete("/api/imports/{upload_id}")
def abort_import(request: Request, upload_id: str) -> Response:
    _require_team_member(request)
    existed = cancel_upload(upload_id)
    if not existed:
        raise HTTPException(status_code=404, detail="Pending upload not found.")
    return Response(status_code=204)


@app.post("/api/imports/reset")
def reset_demo_imports(request: Request) -> dict:
    user = _require_team_member(request)
    run_import(actor_name=user["full_name"], actor_roll=user["bits_id"])
    return {"status": "reset", "message": f"Restored packaged demo CSV datasets (by {user['full_name']})."}


def _safe_csv_cell(value) -> str:
    s = "" if value is None else str(value)
    return "'" + s if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


@app.get("/api/export.csv")
def export_csv(start: date | None = None, end: date | None = None, granularity: str = "summary") -> Response:
    start_iso, end_iso = checked_range(start, end)
    data = query_summary(start_iso, end_iso)
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    if granularity == "daily":
        rows = data.get("trends", [])
        columns = [
            "day", "source", "currency", "ad_spend", "impressions", "reach",
            "link_clicks", "purchases", "revenue", "profile_visits", "views", "interactions",
        ]
        filename = "datatime-daily-trends.csv"
    else:
        rows = data.get("by_source", [])
        columns = [
            "source", "currency", "ad_spend", "impressions", "link_clicks",
            "purchases", "revenue", "profile_visits", "views", "interactions",
        ]
        filename = "datatime-summary.csv"

    writer.writerow(columns)
    for row in rows:
        writer.writerow([_safe_csv_cell(row.get(column)) for column in columns])
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/ml/reproducibility.csv")
def export_ml_reproducibility(
    kind: str = "forecast",
    start: date | None = None,
    end: date | None = None,
) -> Response:
    start_iso, end_iso = checked_range(start, end)
    ml_data = compute_ml_suite(start_iso, end_iso)
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    if kind == "clusters":
        columns = ["day", "cluster_id", "cluster_name", "pc1", "pc2", "meta_spend", "hotmart_brl", "ig_visits"]
        writer.writerow(columns)
        for pt in ml_data.get("kmeans_pca", {}).get("points", []):
            writer.writerow([_safe_csv_cell(pt.get(col)) for col in columns])
        filename = "datatime-kmeans-pca-clusters.csv"
    elif kind == "forecast":
        hf = ml_data.get("holt_forecast", {})
        columns = ["day", "segment", "actual_brl", "predicted_brl", "low_80_brl", "high_80_brl", "low_95_brl", "high_95_brl"]
        writer.writerow(columns)
        for row in hf.get("history", []):
            writer.writerow([_safe_csv_cell(row.get("day")), "history", _safe_csv_cell(row.get("actual")), "", "", "", "", ""])
        for row in hf.get("forecast", []):
            writer.writerow([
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
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/rejection-report.csv")
def export_rejection_report() -> Response:
    issues = query_issues(limit=1000)
    columns = ["source", "row_number", "day", "rule_code", "disposition", "message"]
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(columns)
    for row in issues:
        writer.writerow([_safe_csv_cell(row.get(col)) for col in columns])
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="datatime-hygiene-report.csv"'},
    )


@app.get("/api/briefing.json")
def export_briefing(start: date | None = None, end: date | None = None) -> JSONResponse:
    start_iso, end_iso = checked_range(start, end)
    summary_data = query_summary(start_iso, end_iso)
    findings = generate_findings(start=start_iso, end=end_iso)
    ml_data = compute_ml_suite(start_iso, end_iso)
    payload = {
        "schema_version": "datatime.briefing.v3",
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "range": {"start": start_iso, "end": end_iso},
        "definitions": summary_data.get("definitions", {}),
        "imports": summary_data.get("imports", []),
        "by_source": summary_data.get("by_source", []),
        "hotmart_statuses": summary_data.get("hotmart_statuses", []),
        "findings": findings,
        "ml_summary": {
            "adstock_half_life_days": ml_data.get("adstock_ridge", {}).get("half_life_days"),
            "kmeans_silhouette": ml_data.get("kmeans_pca", {}).get("silhouette_score"),
            "forecast_mae_brl": ml_data.get("holt_forecast", {}).get("model_mae_brl"),
        },
    }
    return JSONResponse(
        content=json.loads(json.dumps(payload)),
        headers={"Content-Disposition": 'attachment; filename="datatime-audited-briefing.json"'},
    )


@app.get("/api/hotmart/filter")
def hotmart_overview_filter(
    start: date | None = None,
    end: date | None = None,
    recipient: str = "producer",
    product: str = "ALL",
    affiliate: str = "ALL",
    status: str = "completed",
) -> dict:
    start_iso, end_iso = checked_range(start, end)
    if recipient not in ("producer", "combined", "coproducer"):
        raise HTTPException(status_code=422, detail="recipient must be producer, combined, or coproducer")
    return query_hotmart_overview_filter(
        start=start_iso,
        end=end_iso,
        recipient=recipient,
        product=product,
        affiliate=affiliate,
        status=status,
    )


@app.get("/api/geography")
def get_geography() -> dict:
    data = query_geography()
    if not data.get("available"):
        return {"available": False}
    out = dict(data)
    out.pop("neighborhoods", None)
    return out


@app.get("/api/geography/neighborhoods")
def get_geography_neighborhoods(state: str = "ALL", city: str = "ALL") -> dict:
    data = query_geography()
    if not data.get("available"):
        return {"available": False, "rows": []}
    rows = data.get("neighborhoods", [])
    if state and state != "ALL":
        rows = [r for r in rows if r["state"] == state]
    if city and city != "ALL":
        rows = [r for r in rows if r["city"].lower() == city.lower()]
    return {"available": True, "rows": rows}


@app.get("/api/geography/monthly")
def get_geography_monthly(start: date | None = None, end: date | None = None) -> dict:
    start_iso, end_iso = checked_range(start, end)
    return query_geography_monthly_export(start_iso, end_iso)


@app.get("/api/geography.csv")
def export_geography_csv(
    recipient: str = "producer",
    product: str = "ALL",
    affiliate: str = "ALL",
    status: str = "completed",
    currency: str = "BRL",
) -> Response:
    if recipient not in ("producer", "combined", "coproducer"):
        raise HTTPException(status_code=422, detail="recipient must be producer, combined, or coproducer")
    data = query_geography()
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    columns = ["country", "state", "city", "product", "affiliate", "status", "currency", "count", "producer", "coproducer_est_brl", "converted_producer_brl"]
    writer.writerow(columns)
    for r in data.get("geo_rows", []):
        if currency != "ALL" and r["currency"] != currency:
            continue
        if product != "ALL" and r["product"] != product:
            continue
        if affiliate != "ALL" and r["affiliate"] != affiliate:
            continue
        if status != "ALL" and r["status"] != status.lower():
            continue
        writer.writerow([
            _safe_csv_cell(r["country"]),
            _safe_csv_cell(r["state"]),
            _safe_csv_cell(r["city"]),
            _safe_csv_cell(r["product"]),
            _safe_csv_cell(r["affiliate"]),
            _safe_csv_cell(r["status"]),
            _safe_csv_cell(r["currency"]),
            _safe_csv_cell(r["count"]),
            _safe_csv_cell(r["producer"]),
            _safe_csv_cell(r["coprod_brl"]),
            _safe_csv_cell(r["conv_prod_brl"]),
        ])
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="datatime-geography-export.csv"'},
    )
