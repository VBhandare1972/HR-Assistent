from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .database import get_conn, utc_now_iso


_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
_PBKDF2_ITERATIONS = 200_000
_SESSION_TTL_DAYS = 7

_bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    name: str
    email: str
    role: str


def normalize_email(email: str) -> str:
    return email.strip().lower()


def validate_registration_fields(name: str, email: str, password: str) -> tuple[str, str]:
    clean_name = " ".join(name.strip().split())
    if len(clean_name) < 2 or len(clean_name) > 80:
        raise ValueError("Full name must be between 2 and 80 characters.")

    clean_email = normalize_email(email)
    if not _EMAIL_RE.match(clean_email):
        raise ValueError("Please enter a valid email address.")

    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if len(password) > 128:
        raise ValueError("Password must be 128 characters or fewer.")

    return clean_name, clean_email


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        _PBKDF2_ITERATIONS,
    )
    return f"pbkdf2_sha256${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt_hex, digest_hex = stored_hash.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except Exception:
        return False

    actual = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        _PBKDF2_ITERATIONS,
    )
    return hmac.compare_digest(actual, expected)


def create_session_token(user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=_SESSION_TTL_DAYS)
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO sessions (token, user_id, created_at, expires_at)
            VALUES (?, ?, ?, ?)
            """,
            (token, user_id, now.isoformat(), expires.isoformat()),
        )
    return token


def revoke_session_token(token: str) -> None:
    with get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> AuthenticatedUser:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please sign in to access the AI Assistant.",
        )

    token = credentials.credentials
    now_iso = utc_now_iso()
    with get_conn() as conn:
        row = conn.execute(
            """
            SELECT u.id, u.name, u.email, u.role, s.expires_at
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
        if not row:
            raise HTTPException(
                status_code=401,
                detail="Your session is invalid or has expired. Please sign in again.",
            )
        if row["expires_at"] <= now_iso:
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            raise HTTPException(
                status_code=401,
                detail="Your session has expired. Please sign in again.",
            )

    return AuthenticatedUser(
        id=row["id"],
        name=row["name"],
        email=row["email"],
        role=row["role"],
    )
