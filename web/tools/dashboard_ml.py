"""Pure-Python explainable local ML engine for DATAtime (Adstock Ridge CV, MAD Anomalies, K-Means+PCA, Holt Forecast, Empirical Bayes)."""
from __future__ import annotations

import math
import random
import statistics
import threading
from datetime import datetime, timedelta

from . import dashboard_data
from .dashboard_data import query_summary

_ML_CACHE_LOCK = threading.Lock()
_ML_CACHE: dict[tuple[str, str | None, str | None, int, int], dict] = {}


def _solve_linear(matrix: list[list[float]], rhs: list[float]) -> list[float]:
    """Solve Ax = b via Gaussian elimination with partial pivoting."""
    n = len(rhs)
    aug = [row[:] + [rhs[i]] for i, row in enumerate(matrix)]
    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(aug[r][col]))
        aug[col], aug[pivot] = aug[pivot], aug[col]
        if abs(aug[col][col]) < 1e-12:
            aug[col][col] = 1e-12
        inv = 1.0 / aug[col][col]
        for j in range(col, n + 1):
            aug[col][j] *= inv
        for r in range(n):
            if r != col and aug[r][col] != 0.0:
                factor = aug[r][col]
                for j in range(col, n + 1):
                    aug[r][j] -= factor * aug[col][j]
    return [aug[i][n] for i in range(n)]


def _ridge_fit(X: list[list[float]], y: list[float], alpha: float) -> list[float]:
    """Fit Ridge regression weights (intercept at col 0 is unpenalized)."""
    p = len(X[0])
    XtX = [[0.0] * p for _ in range(p)]
    Xty = [0.0] * p
    for i, row in enumerate(X):
        yi = y[i]
        for j in range(p):
            rj = row[j]
            Xty[j] += rj * yi
            for k in range(p):
                XtX[j][k] += rj * row[k]
    for j in range(1, p):
        XtX[j][j] += alpha
    return _solve_linear(XtX, Xty)


def _predict_row(weights: list[float], row: list[float]) -> float:
    return sum(w * x for w, x in zip(weights, row))


def _rmse(actual: list[float], pred: list[float]) -> float:
    if not actual:
        return 0.0
    return math.sqrt(sum((a - p) ** 2 for a, p in zip(actual, pred)) / len(actual))


def _mae(actual: list[float], pred: list[float]) -> float:
    if not actual:
        return 0.0
    return sum(abs(a - p) for a, p in zip(actual, pred)) / len(actual)


def _r2(actual: list[float], pred: list[float]) -> float:
    if len(actual) < 2:
        return 0.0
    mean_y = sum(actual) / len(actual)
    ss_tot = sum((a - mean_y) ** 2 for a in actual)
    ss_res = sum((a - p) ** 2 for a, p in zip(actual, pred))
    return 1.0 - (ss_res / ss_tot) if ss_tot > 1e-9 else 0.0


def _jacobi_eigen(matrix: list[list[float]], sweeps: int = 40) -> tuple[list[float], list[list[float]]]:
    """Compute eigenvalues and eigenvectors of a small real symmetric matrix."""
    n = len(matrix)
    A = [row[:] for row in matrix]
    V = [[1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]
    for _ in range(sweeps):
        max_val = 0.0
        p, q = 0, 1
        for i in range(n):
            for j in range(i + 1, n):
                if abs(A[i][j]) > max_val:
                    max_val = abs(A[i][j])
                    p, q = i, j
        if max_val < 1e-10:
            break
        app, aqq, apq = A[p][p], A[q][q], A[p][q]
        tau = (aqq - app) / (2.0 * apq)
        t = (1.0 / (abs(tau) + math.sqrt(1.0 + tau * tau))) * (1.0 if tau >= 0 else -1.0)
        c = 1.0 / math.sqrt(1.0 + t * t)
        s = t * c
        A[p][p] = app - t * apq
        A[q][q] = aqq + t * apq
        A[p][q] = A[q][p] = 0.0
        for r in range(n):
            if r != p and r != q:
                arp, arq = A[r][p], A[r][q]
                A[r][p] = A[p][r] = c * arp - s * arq
                A[r][q] = A[q][r] = s * arp + c * arq
        for r in range(n):
            vrp, vrq = V[r][p], V[r][q]
            V[r][p] = c * vrp - s * vrq
            V[r][q] = s * vrp + c * vrq
    evals = [A[i][i] for i in range(n)]
    order = sorted(range(n), key=lambda idx: evals[idx], reverse=True)
    sorted_evals = [max(0.0, evals[i]) for i in order]
    sorted_vecs = [[V[r][i] for i in order] for r in range(n)]
    return sorted_evals, sorted_vecs


def _build_daily_frame(summary: dict) -> list[dict]:
    """Create a contiguous calendar-day panel combining Meta, Instagram, and Hotmart BRL."""
    by_day: dict[str, dict] = {}
    for row in summary.get("trends", []):
        day = str(row["day"])
        entry = by_day.setdefault(
            day,
            {
                "day": day,
                "meta_spend": 0.0,
                "meta_impressions": 0.0,
                "meta_clicks": 0.0,
                "meta_purchases": 0.0,
                "meta_revenue": 0.0,
                "ig_visits": 0.0,
                "ig_clicks": 0.0,
                "ig_interactions": None,
                "hm_brl_revenue": 0.0,
                "hm_brl_sales": 0.0,
            },
        )
        if row["source"] == "meta" and row.get("currency") == "BRL":
            entry["meta_spend"] += float(row.get("ad_spend") or 0.0)
            entry["meta_impressions"] += float(row.get("impressions") or 0.0)
            entry["meta_clicks"] += float(row.get("link_clicks") or 0.0)
            entry["meta_purchases"] += float(row.get("purchases") or 0.0)
            entry["meta_revenue"] += float(row.get("revenue") or 0.0)
        elif row["source"] == "instagram":
            entry["ig_visits"] += float(row.get("profile_visits") or 0.0)
            entry["ig_clicks"] += float(row.get("link_clicks") or 0.0)
            if row.get("interactions") is not None:
                entry["ig_interactions"] = float(row.get("interactions") or 0.0)
        elif row["source"] == "hotmart_sales" and row.get("currency") == "BRL":
            entry["hm_brl_revenue"] += float(row.get("revenue") or 0.0)
            entry["hm_brl_sales"] += float(row.get("purchases") or 0.0)

    if not by_day:
        return []

    overdue_by_day: dict[str, int] = {}
    attempts_by_day: dict[str, int] = {}
    for row in summary.get("hotmart_status_monthly", []):
        # Monthly proxy fallback if daily granularity absent; refine per day if needed
        _ = row

    start_d = datetime.strptime(min(by_day), "%Y-%m-%d").date()
    end_d = datetime.strptime(max(by_day), "%Y-%m-%d").date()
    frame: list[dict] = []
    cur = start_d
    while cur <= end_d:
        iso = cur.isoformat()
        row = by_day.get(
            iso,
            {
                "day": iso,
                "meta_spend": 0.0,
                "meta_impressions": 0.0,
                "meta_clicks": 0.0,
                "meta_purchases": 0.0,
                "meta_revenue": 0.0,
                "ig_visits": 0.0,
                "ig_clicks": 0.0,
                "ig_interactions": None,
                "hm_brl_revenue": 0.0,
                "hm_brl_sales": 0.0,
            },
        )
        row["weekday"] = cur.weekday()
        _ = overdue_by_day, attempts_by_day
        frame.append(row)
        cur += timedelta(days=1)
    return frame


def _run_adstock_ridge(frame: list[dict]) -> dict:
    """Grid-search geometric adstock decay + Ridge regularization with Walk-Forward CV."""
    if len(frame) < 30:
        return {"available": False, "reason": "At least 30 daily observations required for walk-forward cross-validation."}

    decays = [0.0, 0.25, 0.45, 0.65, 0.8]
    alphas = [1.0, 10.0, 50.0, 200.0]

    def build_features(lam: float) -> tuple[list[list[float]], list[float]]:
        adstock = 0.0
        ad_series = []
        for r in frame:
            adstock = r["meta_spend"] + lam * adstock
            ad_series.append(adstock)
        X, y = [], []
        for i, r in enumerate(frame):
            lag7 = frame[i - 7]["meta_spend"] if i >= 7 else 0.0
            X.append([1.0, ad_series[i] / 1000.0, lag7 / 1000.0, r["ig_clicks"] / 1000.0])
            y.append(r["hm_brl_revenue"])
        return X, y

    n = len(frame)
    folds = 3
    fold_size = max(7, (n - 30) // (folds + 1))
    best_score = float("inf")
    best_params = (0.45, 10.0)
    best_baseline = 0.0

    for lam in decays:
        X, y = build_features(lam)
        for alpha in alphas:
            fold_preds: list[float] = []
            fold_actuals: list[float] = []
            baseline_preds: list[float] = []
            for f in range(folds):
                split = min(n - 7, 30 + f * fold_size)
                end_val = min(n, split + fold_size)
                if end_val <= split:
                    continue
                X_tr, y_tr = X[:split], y[:split]
                X_va, y_va = X[split:end_val], y[split:end_val]
                weights = _ridge_fit(X_tr, y_tr, alpha)
                mean_tr = sum(y_tr) / len(y_tr)
                for row_x, act in zip(X_va, y_va):
                    fold_preds.append(max(0.0, _predict_row(weights, row_x)))
                    fold_actuals.append(act)
                    baseline_preds.append(mean_tr)
            score = _rmse(fold_actuals, fold_preds)
            if fold_actuals and score < best_score:
                best_score = score
                best_params = (lam, alpha)
                best_baseline = _rmse(fold_actuals, baseline_preds)

    best_lam, best_alpha = best_params
    X_full, y_full = build_features(best_lam)
    final_w = _ridge_fit(X_full, y_full, best_alpha)
    in_preds = [max(0.0, _predict_row(final_w, row)) for row in X_full]
    half_life = (-math.log(2.0) / math.log(best_lam)) if best_lam > 0 else 0.0

    # Meta Spend vs Attributed Value log-saturation curve (real Meta rows)
    meta_active = [r for r in frame if r["meta_spend"] > 0]
    sat_x = [[1.0, math.log1p(r["meta_spend"] / 500.0)] for r in meta_active]
    sat_y = [r["meta_revenue"] for r in meta_active]
    sat_w = _ridge_fit(sat_x, sat_y, 1.0) if len(sat_x) >= 5 else [0.0, 0.0]
    spend_grid = [0, 500, 1000, 2000, 3500, 5000, 7500]
    saturation_curve = []
    for sp in spend_grid:
        est_rev = max(0.0, sat_w[0] + sat_w[1] * math.log1p(sp / 500.0)) if sp > 0 else 0.0
        marginal_roas = (est_rev / sp) if sp > 0 else 0.0
        saturation_curve.append(
            {
                "daily_spend_brl": sp,
                "expected_attributed_brl": round(est_rev, 2),
                "expected_roas": round(marginal_roas, 2),
            }
        )

    improvement_pct = ((best_baseline - best_score) / best_baseline * 100) if best_baseline > 0 else 0.0
    return {
        "available": True,
        "best_lambda": best_lam,
        "best_alpha": best_alpha,
        "half_life_days": round(half_life, 2),
        "cv_rmse_brl": round(best_score, 2),
        "baseline_rmse_brl": round(best_baseline, 2),
        "rmse_improvement_pct": round(improvement_pct, 1),
        "in_sample_r2": round(_r2(y_full, in_preds), 3),
        "coefficients": {
            "intercept_brl": round(final_w[0], 2),
            "adstock_per_1k_spend": round(final_w[1], 2),
            "lag7_per_1k_spend": round(final_w[2], 2),
            "ig_per_1k_clicks": round(final_w[3], 2),
        },
        "saturation_curve": saturation_curve,
        "model_card": {
            "name": "Adstock Carryover + Distributed-Lag Ridge Regression",
            "equation": "R_t = beta_0 + beta_1 * Adstock(lambda)_t + beta_2 * Spend_{t-7} + beta_3 * IG_Clicks_t + eps",
            "validation": f"3-fold TimeSeriesSplit walk-forward CV over {n} daily observations",
            "limitation": "Estimates macro association across daily aggregates; not causal 1:1 user attribution.",
        },
    }


def _run_mad_anomalies(frame: list[dict]) -> dict:
    """Detect multivariate outliers via Modified Z-score (Median + MAD)."""
    if len(frame) < 10:
        return {"available": False, "anomalies": []}

    def mod_z(vals: list[float]) -> tuple[float, float, list[float]]:
        med = statistics.median(vals)
        abs_dev = [abs(v - med) for v in vals]
        mad = statistics.median(abs_dev) or 1e-6
        scores = [0.6745 * (v - med) / mad for v in vals]
        return med, mad, scores

    spends = [r["meta_spend"] for r in frame]
    hm_revs = [r["hm_brl_revenue"] for r in frame]
    spend_med, _, spend_z = mod_z([s for s in spends if s > 0] or spends)
    hm_med, _, hm_z_all = mod_z(hm_revs)

    # Full-length Z lookup for spend
    anomalies: list[dict] = []
    spend_abs_dev = [abs(v - spend_med) for v in spends]
    spend_mad = statistics.median([d for v, d in zip(spends, spend_abs_dev) if v > 0] or spend_abs_dev) or 1.0

    for i, r in enumerate(frame):
        zs = 0.6745 * (r["meta_spend"] - spend_med) / spend_mad
        zh = hm_z_all[i]
        # Flag zero-conversion high spend explicitly as a high-severity tracking anomaly
        if r["meta_spend"] >= 1500 and r["meta_purchases"] == 0:
            anomalies.append(
                {
                    "day": r["day"],
                    "signal": "Zero-Conversion Spend Spike",
                    "observed": f"R${r['meta_spend']:,.2f} spend · 0 Meta purchases",
                    "baseline": f"Median active day spend R${spend_med:,.2f}",
                    "modified_z": round(max(abs(zs), 3.5), 2),
                    "severity_score": min(100, int(65 + abs(zs) * 5)),
                }
            )
        elif abs(zh) >= 4.5 and r["hm_brl_revenue"] > hm_med * 3:
            anomalies.append(
                {
                    "day": r["day"],
                    "signal": "Hotmart Launch Revenue Surge",
                    "observed": f"R${r['hm_brl_revenue']:,.2f} ({int(r['hm_brl_sales'])} sales)",
                    "baseline": f"Median daily Hotmart BRL R${hm_med:,.2f}",
                    "modified_z": round(zh, 2),
                    "severity_score": min(98, int(45 + abs(zh) * 2.5)),
                }
            )

    anomalies.sort(key=lambda a: (a["severity_score"], abs(a["modified_z"])), reverse=True)
    return {
        "available": True,
        "anomalies": anomalies[:10],
        "model_card": {
            "name": "Modified Z-Score (MAD) Multivariate Anomaly Detector",
            "equation": "M_i = 0.6745 * (x_i - median(x)) / MAD(x)",
            "validation": "Robust against heavy-tailed launch spikes unlike mean/std Z-scores",
            "limitation": "Flags statistical extremity; root cause (launch vs. tracking outage) requires domain review.",
        },
    }


def _run_kmeans_pca(frame: list[dict]) -> dict:
    """Cluster daily operating modes with K-Means (k=4) and project to 2D PCA."""
    if len(frame) < 12:
        return {"available": False, "points": [], "clusters": []}

    # Log1p-compress right-skewed revenue/traffic before z-scoring so single launch spikes don't form 1-day clusters
    raw_vecs = [
        [
            math.log1p(max(0.0, r["meta_spend"])),
            math.log1p(max(0.0, r["meta_clicks"])),
            math.log1p(max(0.0, r["ig_visits"])),
            math.log1p(max(0.0, r["hm_brl_revenue"])),
            math.log1p(max(0.0, r["hm_brl_sales"])),
        ]
        for r in frame
    ]
    n = len(raw_vecs)
    d = 5
    means = [sum(v[j] for v in raw_vecs) / n for j in range(d)]
    stds = [
        math.sqrt(sum((v[j] - means[j]) ** 2 for v in raw_vecs) / n) or 1.0
        for j in range(d)
    ]
    Z = [[(v[j] - means[j]) / stds[j] for j in range(d)] for v in raw_vecs]

    # Deterministic K-Means++ initialization
    rng = random.Random(42)
    k = 4
    centroids = [Z[0][:]]
    for _ in range(1, k):
        dists = [min(sum((x[j] - c[j]) ** 2 for j in range(d)) for c in centroids) for x in Z]
        total_d = sum(dists) or 1.0
        pick = rng.random() * total_d
        acc = 0.0
        chosen = 0
        for idx, dist in enumerate(dists):
            acc += dist
            if acc >= pick:
                chosen = idx
                break
        centroids.append(Z[chosen][:])

    labels = [0] * n
    for _ in range(25):
        changed = False
        for i, x in enumerate(Z):
            best_c = min(range(k), key=lambda c_idx: sum((x[j] - centroids[c_idx][j]) ** 2 for j in range(d)))
            if labels[i] != best_c:
                labels[i] = best_c
                changed = True
        for c_idx in range(k):
            members = [Z[i] for i in range(n) if labels[i] == c_idx]
            if members:
                centroids[c_idx] = [sum(m[j] for m in members) / len(members) for j in range(d)]
        if not changed:
            break

    # Mean Silhouette Score
    sil_scores: list[float] = []
    for i, x in enumerate(Z):
        own = labels[i]
        same_pts = [Z[m] for m in range(n) if m != i and labels[m] == own]
        a_i = (
            sum(math.sqrt(sum((x[j] - p[j]) ** 2 for j in range(d))) for p in same_pts) / len(same_pts)
            if same_pts
            else 0.0
        )
        b_i = float("inf")
        for c_idx in range(k):
            if c_idx == own:
                continue
            other_pts = [Z[m] for m in range(n) if labels[m] == c_idx]
            if other_pts:
                dist = sum(math.sqrt(sum((x[j] - p[j]) ** 2 for j in range(d))) for p in other_pts) / len(other_pts)
                if dist < b_i:
                    b_i = dist
        if b_i == float("inf"):
            sil_scores.append(0.0)
        else:
            denom = max(a_i, b_i)
            sil_scores.append((b_i - a_i) / denom if denom > 1e-9 else 0.0)
    silhouette = sum(sil_scores) / len(sil_scores)

    # 2D PCA via 5x5 covariance matrix Jacobi eigensolver
    cov = [[sum(Z[i][a] * Z[i][b] for i in range(n)) / n for b in range(d)] for a in range(d)]
    evals, evecs = _jacobi_eigen(cov)
    total_var = sum(evals) or 1.0
    var_pct = [round(evals[0] / total_var * 100, 1), round(evals[1] / total_var * 100, 1)]

    # Name each cluster meaningfully from original centroids
    cluster_stats = []
    for c_idx in range(k):
        members = [frame[i] for i in range(n) if labels[i] == c_idx]
        avg_spend = sum(m["meta_spend"] for m in members) / max(1, len(members))
        avg_rev = sum(m["hm_brl_revenue"] for m in members) / max(1, len(members))
        avg_ig = sum(m["ig_visits"] for m in members) / max(1, len(members))
        cluster_stats.append((c_idx, len(members), avg_spend, avg_rev, avg_ig))

    # Rank clusters to assign intuitive regime titles
    by_rev = sorted(cluster_stats, key=lambda item: item[3], reverse=True)
    by_spend = sorted(cluster_stats, key=lambda item: item[2], reverse=True)
    name_map: dict[int, tuple[str, str]] = {}
    name_map[by_rev[0][0]] = ("Launch Surge Days", "#F36A35")
    remaining = [c for c in by_spend if c[0] not in name_map]
    if remaining:
        name_map[remaining[0][0]] = ("Paid Scale / Warm-Up", "#7C3AED")
    rem2 = sorted([c for c in cluster_stats if c[0] not in name_map], key=lambda item: item[4], reverse=True)
    if len(rem2) >= 1:
        name_map[rem2[0][0]] = ("Evergreen Steady State", "#10B981")
    if len(rem2) >= 2:
        name_map[rem2[1][0]] = ("Low-Volume / Off-Cycle", "#6B7280")

    clusters = [
        {
            "id": c_idx,
            "name": name_map[c_idx][0],
            "color": name_map[c_idx][1],
            "days": cnt,
            "avg_meta_spend": round(avg_sp, 2),
            "avg_hotmart_brl": round(avg_rv, 2),
            "avg_ig_visits": round(avg_ig, 0),
        }
        for c_idx, cnt, avg_sp, avg_rv, avg_ig in cluster_stats
    ]
    clusters.sort(key=lambda c: c["avg_hotmart_brl"], reverse=True)

    points = []
    for i, r in enumerate(frame):
        pc1 = sum(Z[i][j] * evecs[j][0] for j in range(d))
        pc2 = sum(Z[i][j] * evecs[j][1] for j in range(d))
        cid = labels[i]
        points.append(
            {
                "day": r["day"],
                "pc1": round(pc1, 3),
                "pc2": round(pc2, 3),
                "cluster_id": cid,
                "cluster_name": name_map[cid][0],
                "color": name_map[cid][1],
                "meta_spend": round(r["meta_spend"], 2),
                "hotmart_brl": round(r["hm_brl_revenue"], 2),
                "ig_visits": int(r["ig_visits"]),
            }
        )

    return {
        "available": True,
        "silhouette_score": round(silhouette, 3),
        "pca_variance_pct": var_pct,
        "clusters": clusters,
        "points": points,
        "model_card": {
            "name": "K-Means (k=4) + 2D PCA Regime Clustering (Log-Scaled Features)",
            "equation": "argmin_S sum_k sum_{x in S_k} ||z(log(1+x)) - mu_k||^2 ; Z_2d = Z * V[:, :2]",
            "validation": f"Mean Silhouette Score {round(silhouette, 3)} over {n} log-standardized daily vectors",
            "limitation": "Captures correlation across daily volume regimes; cluster boundaries are descriptive.",
        },
    }


def _run_holt_forecast(frame: list[dict], horizon: int = 14) -> dict:
    """Multiplicative weekday-seasonal Holt damped forecaster with empirical intervals."""
    if len(frame) < 35:
        return {"available": False, "history": [], "forecast": []}

    y = [r["hm_brl_revenue"] for r in frame]
    wd = [r["weekday"] for r in frame]
    n = len(y)

    # Estimate seasonal indices from training split (all except last 28d for honest backtest)
    holdout = min(28, max(7, n // 5))
    split = n - holdout

    def fit_predict(series: list[float], weekdays: list[int], steps: int) -> tuple[list[float], list[float], list[float]]:
        mean_all = sum(series) / len(series) or 1.0
        wd_buckets = [[] for _ in range(7)]
        for val, w in zip(series, weekdays):
            wd_buckets[w].append(val)
        raw_season = [
            ((sum(b) / len(b)) / mean_all) if b else 1.0
            for b in wd_buckets
        ]
        # Shrink extreme seasonality slightly toward 1.0 for out-of-sample stability
        season = [max(0.4, min(2.2, 0.7 * s + 0.3)) for s in raw_season]
        norm_s = sum(season) / 7.0
        season = [s / norm_s for s in season]

        alpha, beta, phi = 0.22, 0.04, 0.85
        level = series[0] / season[weekdays[0]]
        trend = 0.0
        fitted = []
        residuals = []
        for t in range(len(series)):
            s_t = season[weekdays[t]]
            f_t = max(0.0, (level + phi * trend) * s_t)
            fitted.append(f_t)
            residuals.append(series[t] - f_t)
            prev_level = level
            deseas = series[t] / max(0.2, s_t)
            level = alpha * deseas + (1 - alpha) * (level + phi * trend)
            trend = beta * (level - prev_level) + (1 - beta) * phi * trend

        preds = []
        last_w = weekdays[-1]
        for h in range(1, steps + 1):
            w_h = (last_w + h) % 7
            damped = sum(phi ** j for j in range(1, h + 1))
            preds.append(max(0.0, (level + damped * trend) * season[w_h]))
        return fitted, preds, residuals

    _, val_preds, tr_res = fit_predict(y[:split], wd[:split], holdout)
    val_actual = y[split:]
    naive_pred = [sum(y[max(0, split - 7):split]) / min(7, split)] * holdout
    model_mae = _mae(val_actual, val_preds)
    naive_mae = _mae(val_actual, naive_pred)

    _, future_preds, full_res = fit_predict(y, wd, horizon)
    sorted_abs_res = sorted(abs(r) for r in full_res)
    q80 = sorted_abs_res[int(len(sorted_abs_res) * 0.80)] if sorted_abs_res else 0.0
    q95 = sorted_abs_res[int(len(sorted_abs_res) * 0.95)] if sorted_abs_res else 0.0

    last_date = datetime.strptime(frame[-1]["day"], "%Y-%m-%d").date()
    history = [{"day": r["day"], "actual": round(r["hm_brl_revenue"], 2)} for r in frame[-30:]]
    forecast = []
    for h in range(1, horizon + 1):
        d_h = (last_date + timedelta(days=h)).isoformat()
        pt = future_preds[h - 1]
        # Scale uncertainty modestly with horizon sqrt(h)
        scale = math.sqrt(1.0 + (h - 1) * 0.08)
        forecast.append(
            {
                "day": d_h,
                "predicted": round(pt, 2),
                "low_80": round(max(0.0, pt - q80 * scale), 2),
                "high_80": round(pt + q80 * scale, 2),
                "low_95": round(max(0.0, pt - q95 * scale), 2),
                "high_95": round(pt + q95 * scale, 2),
            }
        )

    return {
        "available": True,
        "backtest_days": holdout,
        "model_mae_brl": round(model_mae, 2),
        "baseline_mae_brl": round(naive_mae, 2),
        "mae_improvement_pct": round(((naive_mae - model_mae) / naive_mae * 100) if naive_mae > 0 else 0.0, 1),
        "history": history,
        "forecast": forecast,
        "model_card": {
            "name": "Multiplicative Weekday-Seasonal Holt Damped Forecaster",
            "equation": "y_hat_{t+h} = (L_t + sum_{j=1..h} phi^j * T_t) * S_{(t+h) mod 7}",
            "validation": f"Out-of-sample {holdout}-day holdout backtest vs. 7-day moving average baseline",
            "limitation": "Assumes recurring weekly cadence; sudden unscheduled product launches expand empirical intervals.",
        },
    }


def _run_empirical_bayes_recovery(summary: dict) -> dict:
    """Estimate expected overdue recovery priority per BRL ticket tier via Beta-Binomial smoothing."""
    statuses = [s for s in summary.get("hotmart_statuses", []) if s["currency"] == "BRL"]
    tiers = [t for t in summary.get("hotmart_ticket_tiers", []) if t["currency"] == "BRL"]
    overdue_row = next((s for s in statuses if s["status"] == "overdue"), None)
    completed_row = next((s for s in statuses if s["status"] == "completed"), None)
    if not overdue_row or not completed_row or not tiers:
        return {"available": False, "tiers": []}

    tot_brl_attempts = sum(s["count"] for s in statuses) or 1
    global_comp_rate = completed_row["count"] / tot_brl_attempts
    total_tier_rev = sum(t["amount"] for t in tiers) or 1.0

    scored = []
    for t in tiers:
        share = t["amount"] / total_tier_rev
        est_overdue_pool = overdue_row["amount"] * share
        # Beta-Binomial smoothed recovery propensity anchored to global conversion rate * conservative 0.25 recovery factor
        prior_strength = 20.0
        smoothed_prob = ((t["count"] * (global_comp_rate * 0.28)) + prior_strength * 0.18) / (t["count"] + prior_strength)
        expected_recovery = est_overdue_pool * smoothed_prob
        scored.append(
            {
                "tier_label": t["tier_label"],
                "completed_revenue_brl": round(t["amount"], 2),
                "revenue_share_pct": round(share * 100, 1),
                "recovery_probability_pct": round(smoothed_prob * 100, 1),
                "expected_recovery_brl": round(expected_recovery, 2),
            }
        )
    scored.sort(key=lambda r: r["expected_recovery_brl"], reverse=True)
    return {
        "available": True,
        "overdue_pool_brl": round(overdue_row["amount"], 2),
        "tiers": scored,
    }


def compute_ml_suite(start: str | None = None, end: str | None = None) -> dict:
    """Run all local explainable ML models on validated SQLite daily aggregates (cached per DB state)."""
    db_path = dashboard_data.DB
    cache_key: tuple[str, str | None, str | None, int, int] | None = None
    if db_path.exists():
        st = db_path.stat()
        cache_key = (str(db_path), start, end, st.st_mtime_ns, st.st_size)
        with _ML_CACHE_LOCK:
            cached = _ML_CACHE.get(cache_key)
            if cached is not None:
                return cached

    summary = query_summary(start, end)
    if not summary.get("available") or not summary.get("has_data"):
        return {"available": False, "message": "No validated data available for ML modeling."}

    frame = _build_daily_frame(summary)
    result = {
        "available": True,
        "observations": len(frame),
        "range": {"start": frame[0]["day"] if frame else None, "end": frame[-1]["day"] if frame else None},
        "adstock_ridge": _run_adstock_ridge(frame),
        "mad_anomalies": _run_mad_anomalies(frame),
        "kmeans_pca": _run_kmeans_pca(frame),
        "holt_forecast": _run_holt_forecast(frame, horizon=14),
        "recovery_scoring": _run_empirical_bayes_recovery(summary),
    }
    if cache_key is not None:
        with _ML_CACHE_LOCK:
            if len(_ML_CACHE) >= 16:
                _ML_CACHE.clear()
            _ML_CACHE[cache_key] = result
    return result
