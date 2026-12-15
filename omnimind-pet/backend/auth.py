import base64
import hashlib
import hmac
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, Request, status

from db import db_cursor, parse_json_field, utc_now_iso

SECRET_KEY = os.environ.get("OMNIMIND_SECRET_KEY", "omnimind-pet-dev-secret-change-in-prod-2026")
TOKEN_TTL_HOURS = int(os.environ.get("OMNIMIND_TOKEN_TTL_HOURS", "168"))  # 7 days


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return f"scrypt${salt}${base64.b64encode(dk).decode('ascii')}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt, expected_b64 = stored_hash.split("$", 2)
        if scheme != "scrypt":
            return False
        dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
        actual_b64 = base64.b64encode(dk).decode("ascii")
        return hmac.compare_digest(actual_b64, expected_b64)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_signed_token(payload: Dict[str, Any]) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    h_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_b64}.{p_b64}".encode("ascii")
    sig = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{h_b64}.{p_b64}.{_b64url_encode(sig)}"


def verify_signed_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        h_b64, p_b64, s_b64 = parts
        signing_input = f"{h_b64}.{p_b64}".encode("ascii")
        expected_sig = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(s_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        payload = json.loads(_b64url_decode(p_b64).decode("utf-8"))
        exp = payload.get("exp")
        if exp is None or datetime.now(timezone.utc).timestamp() > float(exp):
            return None
        return payload
    except Exception:
        return None


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(user_id: str, device_info: str = "", ttl_hours: Optional[int] = None) -> Dict[str, str]:
    session_id = f"sess_{secrets.token_hex(12)}"
    now = datetime.now(timezone.utc)
    hours = TOKEN_TTL_HOURS if ttl_hours is None else ttl_hours
    expires_dt = now + timedelta(hours=hours)
    payload = {
        "sub": user_id,
        "sid": session_id,
        "iat": int(now.timestamp()),
        "exp": int(expires_dt.timestamp()),
    }
    token = create_signed_token(payload)
    t_hash = hash_token(token)
    with db_cursor() as (_, cur):
        cur.execute(
            """
            INSERT INTO sessions (id, user_id, token_hash, expires_at, revoked, device_info, created_at)
            VALUES (?, ?, ?, ?, 0, ?, ?)
            """,
            (session_id, user_id, t_hash, expires_dt.isoformat(), device_info[:200], utc_now_iso()),
        )
    return {"token": token, "session_id": session_id, "expires_at": expires_dt.isoformat()}


def revoke_session_by_token(token: str) -> None:
    t_hash = hash_token(token)
    with db_cursor() as (_, cur):
        cur.execute("UPDATE sessions SET revoked = 1 WHERE token_hash = ?", (t_hash,))


def revoke_all_user_sessions(user_id: str) -> None:
    with db_cursor() as (_, cur):
        cur.execute("UPDATE sessions SET revoked = 1 WHERE user_id = ?", (user_id,))


def extract_bearer_token(request: Request) -> str:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token autentikasi tidak ditemukan. Silakan login terlebih dahulu.",
        )
    return auth_header[7:].strip()


def get_current_user(request: Request) -> Dict[str, Any]:
    """
    Strictly validates Bearer token against signature AND active backend session table.
    Role and AI plan are ALWAYS loaded from the database (never from client headers,
    localStorage, or URL query parameters).
    """
    token = extract_bearer_token(request)
    payload = verify_signed_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesi tidak valid atau sudah kedaluwarsa. Silakan login kembali.",
        )

    t_hash = hash_token(token)
    with db_cursor() as (_, cur):
        cur.execute(
            """
            SELECT s.id AS session_id, s.expires_at, s.revoked, u.*
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            """,
            (t_hash,),
        )
        row = cur.fetchone()

    if not row or row["revoked"] == 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesi telah berakhir atau dicabut. Silakan login kembali.",
        )

    exp_dt = datetime.fromisoformat(row["expires_at"])
    if datetime.now(timezone.utc) > exp_dt:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesi telah kedaluwarsa. Silakan login kembali.",
        )

    user = dict(row)
    user["settings"] = parse_json_field(user.get("settings_json", "{}"), {})
    user["is_verified"] = bool(user["is_verified"])
    user["onboarding_completed"] = bool(user["onboarding_completed"])
    user["token"] = token
    return user


def require_admin(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    """
    Role-Based Access Control (RBAC): Admin privileges are verified strictly from
    the authoritative database user record.
    """
    if user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak. Hak akses Admin diperlukan dan diverifikasi melalui backend.",
        )
    return user
