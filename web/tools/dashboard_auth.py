#!/usr/bin/env python3
"""Salted scrypt team authentication, session revocation, and role separation for DATAtime."""
from __future__ import annotations

import argparse
import getpass
import hashlib
import hmac
import os
import secrets
import sqlite3
import time
from collections import defaultdict
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ACCOUNT_DB = ROOT / ".memory" / "dashboard" / "account.sqlite"
SESSION_COOKIE = "datatime_session"
SESSION_TTL_HOURS = 12

TEAM_PROFILES = [
    {
        "username": "victor",
        "full_name": "Victor Goncalves De Antoni",
        "bits_id": "2023EB03277",
        "role": "Data & Pipeline Lead",
        "initials": "VD",
        "can_import": 1,
    },
    {
        "username": "sruti",
        "full_name": "Sruti Ranjan Samanta Roy",
        "bits_id": "2023EB03024",
        "role": "Backend & QA Lead",
        "initials": "SR",
        "can_import": 1,
    },
    {
        "username": "sudarshan",
        "full_name": "Sudarshan",
        "bits_id": "2023EBCS094",
        "role": "Frontend, AI & Architecture Lead",
        "initials": "SU",
        "can_import": 1,
    },
    {
        "username": "examiner",
        "full_name": "Prof. Vamsi Bandi (Reviewer)",
        "bits_id": "Supervisor / Batch Monitor",
        "role": "Read-Only Examiner",
        "initials": "EX",
        "can_import": 0,
    },
]

# Sliding-window brute-force guard (max 5 failed attempts per 60 seconds per client key)
_FAILED_ATTEMPTS: dict[str, list[float]] = defaultdict(list)
RATE_LIMIT_MAX = 5
RATE_LIMIT_WINDOW_S = 60.0


def hash_password(password: str, salt: bytes | None = None) -> str:
    """Create a salted scrypt digest suitable for SQLite storage."""
    if len(password) < 4:
        raise ValueError("Team passphrase must be at least 4 characters long.")
    raw_salt = salt if salt is not None else secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=raw_salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt${raw_salt.hex()}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification against a stored scrypt$<salt>$<digest> string."""
    if not stored_hash or not stored_hash.startswith("scrypt$"):
        return False
    try:
        _, salt_hex, dk_hex = stored_hash.split("$", 2)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(dk_hex)
    except ValueError:
        return False
    actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=len(expected))
    return hmac.compare_digest(actual, expected)


def _token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _account_db_path() -> Path:
    override = os.environ.get("DATATIME_ACCOUNT_DB", "").strip()
    return Path(override) if override else ACCOUNT_DB


def connect_account() -> sqlite3.Connection:
    """Open account.sqlite and guarantee user + session schema + team profiles."""
    db_path = _account_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.executescript(
        """
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS users (
          username TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          bits_id TEXT NOT NULL,
          role TEXT NOT NULL,
          initials TEXT NOT NULL,
          can_import INTEGER NOT NULL,
          password_hash TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          revoked_at TEXT
        );
        """
    )

    env_hash = os.environ.get("DATATIME_TEAM_PASSWORD_HASH", "").strip()
    env_plain = os.environ.get("DATATIME_TEAM_PASSWORD", "").strip()
    initial_hash = env_hash if env_hash.startswith("scrypt$") else (hash_password(env_plain) if env_plain else "")

    for profile in TEAM_PROFILES:
        existing = conn.execute("SELECT username, password_hash FROM users WHERE username = ?", (profile["username"],)).fetchone()
        if not existing:
            pw_hash = initial_hash if profile["can_import"] else ""
            conn.execute(
                "INSERT INTO users (username, full_name, bits_id, role, initials, can_import, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    profile["username"],
                    profile["full_name"],
                    profile["bits_id"],
                    profile["role"],
                    profile["initials"],
                    profile["can_import"],
                    pw_hash,
                ),
            )
        elif profile["can_import"] and not existing["password_hash"] and initial_hash:
            conn.execute("UPDATE users SET password_hash = ? WHERE username = ?", (initial_hash, profile["username"]))

    conn.commit()
    return conn


def needs_team_setup() -> bool:
    """Return True when no team member has a configured password hash yet."""
    with closing(connect_account()) as conn:
        row = conn.execute("SELECT COUNT(*) AS cnt FROM users WHERE can_import = 1 AND password_hash != ''").fetchone()
        return (row["cnt"] if row else 0) == 0


def set_team_password(password: str) -> list[dict]:
    """Set or update the shared scrypt password hash for all 3 team members."""
    digest = hash_password(password)
    with closing(connect_account()) as conn, conn:
        conn.execute("UPDATE users SET password_hash = ? WHERE can_import = 1", (digest,))
    return list_team_roster()


def list_team_roster() -> list[dict]:
    """Return public teammate + examiner metadata (never exposing password hashes)."""
    with closing(connect_account()) as conn:
        rows = conn.execute(
            "SELECT username, full_name, bits_id, role, initials, can_import, (password_hash != '') AS has_password "
            "FROM users ORDER BY can_import DESC, username ASC"
        ).fetchall()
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


def check_rate_limit(client_key: str) -> None:
    """Raise PermissionError if client exceeded failed login attempts within window."""
    now = time.monotonic()
    recent = [t for t in _FAILED_ATTEMPTS[client_key] if now - t < RATE_LIMIT_WINDOW_S]
    _FAILED_ATTEMPTS[client_key] = recent
    if len(recent) >= RATE_LIMIT_MAX:
        raise PermissionError("Too many failed login attempts. Wait 60 seconds and try again.")


def record_failed_attempt(client_key: str) -> None:
    _FAILED_ATTEMPTS[client_key].append(time.monotonic())


def clear_rate_limit(client_key: str) -> None:
    _FAILED_ATTEMPTS.pop(client_key, None)


def create_session(username: str) -> tuple[str, dict]:
    """Create a persisted session token and return (raw_token, user_profile)."""
    now = datetime.now(timezone.utc)
    expires = now + timedelta(hours=SESSION_TTL_HOURS)
    raw_token = secrets.token_urlsafe(32)
    with closing(connect_account()) as conn, conn:
        user = conn.execute(
            "SELECT username, full_name, bits_id, role, initials, can_import FROM users WHERE username = ?",
            (username,),
        ).fetchone()
        if not user:
            raise KeyError("Unknown user")
        conn.execute(
            "INSERT INTO sessions (token_hash, username, created_at, expires_at, revoked_at) VALUES (?, ?, ?, ?, NULL)",
            (_token_digest(raw_token), username, now.isoformat(timespec="seconds"), expires.isoformat(timespec="seconds")),
        )
        profile = {
            "username": user["username"],
            "full_name": user["full_name"],
            "bits_id": user["bits_id"],
            "role": user["role"],
            "initials": user["initials"],
            "can_import": bool(user["can_import"]),
            "expires_at": expires.isoformat(timespec="seconds"),
        }
    return raw_token, profile


def authenticate_user(username: str, password: str, client_key: str = "local") -> tuple[str, dict]:
    """Verify credentials against scrypt hash with brute-force rate limiting."""
    check_rate_limit(client_key)
    uname = (username or "").strip().lower()
    with closing(connect_account()) as conn:
        user = conn.execute(
            "SELECT username, can_import, password_hash FROM users WHERE username = ?",
            (uname,),
        ).fetchone()
        if not user or not user["can_import"] or not user["password_hash"] or not verify_password(password, user["password_hash"]):
            record_failed_attempt(client_key)
            raise ValueError("Invalid teammate username or shared password.")
    clear_rate_limit(client_key)
    return create_session(uname)


def validate_session(raw_token: str | None) -> dict | None:
    """Return active non-revoked, non-expired user session or None."""
    if not raw_token:
        return None
    digest = _token_digest(raw_token)
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with closing(connect_account()) as conn:
        row = conn.execute(
            """
            SELECT u.username, u.full_name, u.bits_id, u.role, u.initials, u.can_import, s.expires_at, s.revoked_at
            FROM sessions s
            JOIN users u ON u.username = s.username
            WHERE s.token_hash = ?
            """,
            (digest,),
        ).fetchone()
        if not row or row["revoked_at"] is not None or row["expires_at"] <= now_iso:
            return None
        return {
            "username": row["username"],
            "full_name": row["full_name"],
            "bits_id": row["bits_id"],
            "role": row["role"],
            "initials": row["initials"],
            "can_import": bool(row["can_import"]),
            "expires_at": row["expires_at"],
        }


def revoke_session(raw_token: str | None) -> None:
    """Mark a session token as revoked so it can never be reused."""
    if not raw_token:
        return
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with closing(connect_account()) as conn, conn:
        conn.execute(
            "UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL",
            (now_iso, _token_digest(raw_token)),
        )


def change_team_password(current_password: str, new_password: str) -> None:
    """Rotate the shared team password after verifying the current one."""
    with closing(connect_account()) as conn:
        row = conn.execute("SELECT password_hash FROM users WHERE can_import = 1 LIMIT 1").fetchone()
        if not row or not row["password_hash"] or not verify_password(current_password, row["password_hash"]):
            raise ValueError("Current team passphrase is incorrect.")
    set_team_password(new_password)


def main() -> None:
    parser = argparse.ArgumentParser(description="DATAtime team authentication helper")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("set-team-password")
    sub.add_parser("roster")
    args = parser.parse_args()
    if args.cmd == "set-team-password":
        pw = getpass.getpass("Enter shared passphrase for Victor, Sruti, and Sudarshan: ")
        pw2 = getpass.getpass("Confirm passphrase: ")
        if pw != pw2:
            raise SystemExit("Passphrases did not match.")
        set_team_password(pw)
        print(f"Shared team passphrase hash saved in {ACCOUNT_DB}")
    else:
        for member in list_team_roster():
            print(f"{member['username']:10s} | {member['full_name']} ({member['bits_id']}) | has_password={member['has_password']}")


if __name__ == "__main__":
    main()
