import json
import os
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from auth import (
    create_session,
    get_current_user,
    hash_password,
    require_admin,
    revoke_all_user_sessions,
    revoke_session_by_token,
    verify_password,
)
from ai_provider import check_rate_limit, generate_ai_reply, get_active_provider_info
from db import UPLOAD_DIR, db_cursor, parse_json_field, utc_now_iso
from seed import DEFAULT_SETTINGS, seed_database

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ADMIN_STUDIO_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "admin-studio"))
WEB_STORE_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "web-store"))
EXTENSION_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "extension"))

app = FastAPI(title="OmniMind Pet API", version="7.0.0")

_cors_env = os.environ.get("CORS_ORIGINS", "*").strip()
_allowed_origins = ["*"] if _cors_env == "*" else [o.strip() for o in _cors_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount uploaded modular assets
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/assets/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

if os.path.isdir(ADMIN_STUDIO_DIR):
    app.mount("/admin-static", StaticFiles(directory=ADMIN_STUDIO_DIR), name="admin-static")
if os.path.isdir(WEB_STORE_DIR):
    app.mount("/web-static", StaticFiles(directory=WEB_STORE_DIR), name="web-static")
if os.path.isdir(EXTENSION_DIR):
    app.mount("/shared-static", StaticFiles(directory=os.path.join(EXTENSION_DIR, "shared")), name="shared-static")
    libs_dir = os.path.join(EXTENSION_DIR, "libs")
    if os.path.isdir(libs_dir):
        app.mount("/libs-static", StaticFiles(directory=libs_dir), name="libs-static")


@app.on_event("startup")
def startup_event():
    seed_database()


@app.get("/api/health")
def health_check():
    ai_info = get_active_provider_info()
    return {
        "status": "ok",
        "version": "7.0.0",
        "ai_provider": ai_info["provider"],
        "ai_model": ai_info["model"],
        "ai_ready": ai_info["ready"],
    }


# ---------- Helper Functions ----------

def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or f"item-{secrets.token_hex(4)}"


def record_account_status_log(
    cur,
    user_id: str,
    field_changed: str,
    old_value: Any,
    new_value: Any,
    changed_by: str,
    reason: str = "",
) -> None:
    cur.execute(
        """
        INSERT INTO account_status_logs (id, user_id, field_changed, old_value, new_value, changed_by, reason, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            f"asl_{uuid.uuid4().hex[:12]}",
            user_id,
            field_changed,
            str(old_value) if old_value is not None else "",
            str(new_value) if new_value is not None else "",
            changed_by,
            reason,
            utc_now_iso(),
        ),
    )


def record_admin_audit(
    cur,
    admin_id: str,
    action: str,
    target_type: str,
    target_id: str,
    details: Dict[str, Any],
    ip_address: str = "",
) -> None:
    cur.execute(
        """
        INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, details_json, ip_address, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            f"aud_{uuid.uuid4().hex[:12]}",
            admin_id,
            action,
            target_type,
            target_id,
            json.dumps(details),
            ip_address,
            utc_now_iso(),
        ),
    )


def serialize_character(row) -> Dict[str, Any]:
    d = dict(row)
    return {
        "id": d["id"],
        "slug": d["slug"],
        "name": d["name"],
        "description": d["description"],
        "is_default_free": bool(d["is_default_free"]),
        "is_active": bool(d["is_active"]),
        "access_tier": d["access_tier"],
        "shape_config": parse_json_field(d["shape_config_json"], {}),
        "animations": parse_json_field(d["animations_json"], ["idle", "thinking", "happy", "sleeping"]),
        "expressions": parse_json_field(d["expressions_json"], ["neutral", "happy", "thinking", "sleepy"]),
        "asset_url": d.get("asset_url") or "",
        "created_at": d["created_at"],
        "updated_at": d["updated_at"],
    }


def serialize_skin(row, owned_ids: Optional[set] = None, is_admin: bool = False) -> Dict[str, Any]:
    d = dict(row)
    owned = bool(owned_ids and d["id"] in owned_ids)
    is_free = bool(d["is_free"])
    can_equip = is_admin or owned or (is_free and bool(d["is_active"]))
    return {
        "id": d["id"],
        "character_id": d["character_id"],
        "slug": d["slug"],
        "name": d["name"],
        "description": d["description"],
        "category": d["category"],
        "price_idr": d["price_idr"],
        "is_free": is_free,
        "is_limited_edition": bool(d["is_limited_edition"]),
        "event_tag": d.get("event_tag") or "",
        "stock_limit": d.get("stock_limit"),
        "stock_remaining": d.get("stock_remaining"),
        "is_active": bool(d["is_active"]),
        "marketplace_available": bool(d["marketplace_available"]),
        "visual_config": parse_json_field(d["visual_config_json"], {}),
        "owned": owned,
        "can_equip": can_equip,
        "admin_preview_unlocked": is_admin and not owned and not is_free,
        "created_at": d["created_at"],
        "updated_at": d["updated_at"],
    }


def get_default_free_character_and_skin(cur):
    cur.execute("SELECT * FROM characters WHERE is_default_free = 1 AND is_active = 1 LIMIT 1")
    ch = cur.fetchone()
    if not ch:
        cur.execute("SELECT * FROM characters WHERE is_active = 1 ORDER BY created_at ASC LIMIT 1")
        ch = cur.fetchone()
    if not ch:
        return None, None
    cur.execute(
        "SELECT * FROM skins WHERE character_id = ? AND is_free = 1 AND is_active = 1 ORDER BY created_at ASC LIMIT 1",
        (ch["id"],),
    )
    sk = cur.fetchone()
    if not sk:
        cur.execute("SELECT * FROM skins WHERE character_id = ? ORDER BY created_at ASC LIMIT 1", (ch["id"],))
        sk = cur.fetchone()
    return ch, sk


def build_user_bundle(user_id: str) -> Dict[str, Any]:
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM users WHERE id = ?", (user_id,))
        u = cur.fetchone()
        if not u:
            raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan.")

        is_admin = u["role"] == "admin"
        cur.execute("SELECT skin_id, acquired_via, acquired_at FROM user_entitlements WHERE user_id = ?", (user_id,))
        ent_rows = cur.fetchall()
        owned_skin_ids = {r["skin_id"] for r in ent_rows}

        # Resolve active character & skin (fallback to default free if missing)
        active_char = None
        active_skin = None
        if u["active_skin_id"]:
            cur.execute("SELECT * FROM skins WHERE id = ?", (u["active_skin_id"],))
            active_skin = cur.fetchone()
        if u["active_character_id"]:
            cur.execute("SELECT * FROM characters WHERE id = ?", (u["active_character_id"],))
            active_char = cur.fetchone()

        if not active_char or not active_skin:
            def_ch, def_sk = get_default_free_character_and_skin(cur)
            active_char = active_char or def_ch
            active_skin = active_skin or def_sk

        # Owned skins list (preserved permanently even if delisted/inactive/price changed)
        owned_skins = []
        if owned_skin_ids:
            placeholders = ",".join("?" for _ in owned_skin_ids)
            cur.execute(f"SELECT * FROM skins WHERE id IN ({placeholders}) ORDER BY created_at ASC", tuple(owned_skin_ids))
            for r in cur.fetchall():
                owned_skins.append(serialize_skin(r, owned_skin_ids, is_admin))

        return {
            "user": {
                "id": u["id"],
                "email": u["email"],
                "display_name": u["display_name"],
                "role": u["role"],
                "ai_plan": u["ai_plan"],
                "tier_label": "Admin" if is_admin else ("Premium" if u["ai_plan"] == "premium" else "Free"),
                "is_verified": bool(u["is_verified"]),
                "onboarding_completed": bool(u["onboarding_completed"]),
                "robot_nickname": u["robot_nickname"],
                "settings": {**DEFAULT_SETTINGS, **parse_json_field(u["settings_json"], {})},
                "active_character_id": active_char["id"] if active_char else None,
                "active_skin_id": active_skin["id"] if active_skin else None,
                "owned_skin_count": len(owned_skin_ids),
            },
            "active_character": serialize_character(active_char) if active_char else None,
            "active_skin": serialize_skin(active_skin, owned_skin_ids, is_admin) if active_skin else None,
            "owned_skin_ids": sorted(list(owned_skin_ids)),
            "owned_skins": owned_skins,
        }


# ---------- Pydantic Schemas ----------

class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    display_name: str = Field(..., min_length=2, max_length=80)
    language: str = "id"


class VerifyRequest(BaseModel):
    email: str
    code: str


class LoginRequest(BaseModel):
    email: str
    password: str
    device_info: str = "Chrome Extension"


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    reset_code: str
    new_password: str = Field(..., min_length=6, max_length=128)


class CompleteOnboardingRequest(BaseModel):
    robot_nickname: str = Field(default="Omni", min_length=1, max_length=30)
    size: int = Field(default=76, ge=48, le=140)
    position: str = Field(default="bottom-right")
    floating_enabled: bool = True
    language: str = "id"


class UpdateSettingsRequest(BaseModel):
    robot_nickname: Optional[str] = Field(default=None, min_length=1, max_length=30)
    size: Optional[int] = Field(default=None, ge=48, le=140)
    position: Optional[str] = None
    floating_enabled: Optional[bool] = None
    language: Optional[str] = None
    sound_enabled: Optional[bool] = None
    auto_sleep_minutes: Optional[int] = Field(default=None, ge=1, le=120)


class EquipRequest(BaseModel):
    character_id: str
    skin_id: str


class PurchaseRequest(BaseModel):
    skin_id: str
    payment_method: str = "omnimind_pay"


class SubscriptionChangeRequest(BaseModel):
    ai_plan: str = Field(..., pattern="^(free|premium)$")


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)


class CharacterCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    description: str = ""
    access_tier: str = Field(default="premium", pattern="^(free|premium|admin_only)$")
    is_default_free: bool = False
    is_active: bool = True
    shape_config: Dict[str, Any] = Field(default_factory=dict)
    animations: List[str] = Field(default_factory=lambda: ["idle", "thinking", "happy", "sleeping"])
    expressions: List[str] = Field(default_factory=lambda: ["neutral", "happy", "thinking", "sleepy"])
    asset_url: str = ""


class CharacterUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    access_tier: Optional[str] = Field(default=None, pattern="^(free|premium|admin_only)$")
    is_active: Optional[bool] = None
    shape_config: Optional[Dict[str, Any]] = None
    animations: Optional[List[str]] = None
    expressions: Optional[List[str]] = None
    asset_url: Optional[str] = None


class SkinCreateRequest(BaseModel):
    character_id: str
    name: str = Field(..., min_length=2, max_length=80)
    description: str = ""
    category: str = "standard"
    price_idr: int = Field(default=0, ge=0)
    is_free: bool = False
    is_limited_edition: bool = False
    event_tag: str = ""
    stock_limit: Optional[int] = Field(default=None, ge=1)
    is_active: bool = True
    marketplace_available: bool = True
    visual_config: Dict[str, Any] = Field(default_factory=dict)


class SkinUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    price_idr: Optional[int] = Field(default=None, ge=0)
    is_free: Optional[bool] = None
    is_limited_edition: Optional[bool] = None
    event_tag: Optional[str] = None
    stock_limit: Optional[int] = Field(default=None, ge=0)
    stock_remaining: Optional[int] = Field(default=None, ge=0)
    is_active: Optional[bool] = None
    marketplace_available: Optional[bool] = None
    visual_config: Optional[Dict[str, Any]] = None


class AdminUserStatusRequest(BaseModel):
    role: Optional[str] = Field(default=None, pattern="^(user|admin)$")
    ai_plan: Optional[str] = Field(default=None, pattern="^(free|premium)$")
    reason: str = "Admin adjustment"


# ---------- Root & Admin Studio Static Entry ----------

@app.get("/")
def root():
    store_index = os.path.join(WEB_STORE_DIR, "index.html")
    if os.path.isfile(store_index):
        return FileResponse(store_index)
    return {
        "service": "OmniMind Pet Backend API",
        "status": "running",
        "admin_studio_url": "/admin",
        "docs_url": "/docs",
    }


@app.get("/api/public/catalog")
def public_catalog():
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM characters WHERE is_active = 1 ORDER BY is_default_free DESC, created_at ASC")
        characters = [serialize_character(r) for r in cur.fetchall()]
        char_map = {c["id"]: c for c in characters}
        cur.execute(
            """
            SELECT * FROM skins
            WHERE is_active = 1 AND marketplace_available = 1
            ORDER BY is_limited_edition DESC, is_free ASC, price_idr DESC
            """
        )
        skins = []
        for r in cur.fetchall():
            item = serialize_skin(r, set(), False)
            item["character_name"] = char_map.get(item["character_id"], {}).get("name", "Omni Mini")
            skins.append(item)
    return {"characters": characters, "skins": skins}


@app.get("/admin")
def admin_studio_page():
    index_path = os.path.join(ADMIN_STUDIO_DIR, "index.html")
    if not os.path.isfile(index_path):
        raise HTTPException(status_code=404, detail="Admin Character Studio tidak ditemukan.")
    return FileResponse(index_path)


# ---------- 1. AUTHENTICATION & ONBOARDING ----------

@app.post("/api/auth/register", status_code=201)
def register(payload: RegisterRequest):
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Format email tidak valid.")

    now = utc_now_iso()
    user_id = f"usr_{uuid.uuid4().hex[:12]}"
    verification_code = f"{secrets.randbelow(900000) + 100000}"
    settings = {**DEFAULT_SETTINGS, "language": payload.language}

    with db_cursor() as (_, cur):
        cur.execute("SELECT id FROM users WHERE email = ?", (email,))
        if cur.fetchone():
            raise HTTPException(status_code=409, detail="Email sudah terdaftar. Silakan login sebagai Pengguna Lama.")

        def_ch, def_sk = get_default_free_character_and_skin(cur)
        def_char_id = def_ch["id"] if def_ch else None
        def_skin_id = def_sk["id"] if def_sk else None

        # Role is ALWAYS 'user' and ai_plan is ALWAYS 'free' on public registration
        cur.execute(
            """
            INSERT INTO users (
                id, email, password_hash, display_name, role, ai_plan,
                is_verified, verification_code, onboarding_completed,
                active_character_id, active_skin_id, robot_nickname,
                settings_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, 'user', 'free', 0, ?, 0, ?, ?, 'Omni', ?, ?, ?)
            """,
            (
                user_id,
                email,
                hash_password(payload.password),
                payload.display_name.strip(),
                verification_code,
                def_char_id,
                def_skin_id,
                json.dumps(settings),
                now,
                now,
            ),
        )

        if def_skin_id:
            cur.execute(
                """
                INSERT OR IGNORE INTO user_entitlements (id, user_id, skin_id, acquired_via, acquired_at)
                VALUES (?, ?, ?, 'default_free', ?)
                """,
                (f"ent_{uuid.uuid4().hex[:12]}", user_id, def_skin_id, now),
            )

        record_account_status_log(cur, user_id, "account_created", "", "user/free", user_id, "New user registration")

    return {
        "message": "Akun berhasil dibuat. Masukkan kode verifikasi untuk mengaktifkan akun.",
        "user_id": user_id,
        "email": email,
        "verification_required": True,
        # Returned in dev/local mode so user can test verification immediately without SMTP
        "dev_verification_code": verification_code,
    }


@app.post("/api/auth/verify")
def verify_account(payload: VerifyRequest):
    email = payload.email.strip().lower()
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM users WHERE email = ?", (email,))
        u = cur.fetchone()
        if not u:
            raise HTTPException(status_code=404, detail="Akun tidak ditemukan.")
        if u["is_verified"] == 1:
            session = create_session(u["id"], "Chrome Extension (Verified)")
            return {"verified": True, "session": session, **build_user_bundle(u["id"])}
        if not u["verification_code"] or u["verification_code"] != payload.code.strip():
            raise HTTPException(status_code=400, detail="Kode verifikasi salah.")

        cur.execute(
            "UPDATE users SET is_verified = 1, verification_code = NULL, updated_at = ? WHERE id = ?",
            (utc_now_iso(), u["id"]),
        )
        record_account_status_log(cur, u["id"], "is_verified", "0", "1", u["id"], "Email verification completed")

    session = create_session(u["id"], "Chrome Extension (Onboarding)")
    return {
        "verified": True,
        "message": "Akun berhasil diverifikasi!",
        "session": session,
        **build_user_bundle(u["id"]),
    }


@app.post("/api/auth/login")
def login(payload: LoginRequest):
    email = payload.email.strip().lower()
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM users WHERE email = ?", (email,))
        u = cur.fetchone()

    if not u or not verify_password(payload.password, u["password_hash"]):
        raise HTTPException(status_code=401, detail="Email atau password salah.")

    if u["is_verified"] == 0:
        raise HTTPException(
            status_code=403,
            detail="Akun belum diverifikasi. Silakan masukkan kode verifikasi terlebih dahulu.",
        )

    session = create_session(u["id"], payload.device_info)
    return {
        "message": "Login berhasil. Data karakter, skin, dan pengaturan telah dipulihkan.",
        "session": session,
        **build_user_bundle(u["id"]),
    }


@app.post("/api/auth/logout")
def logout(user: Dict[str, Any] = Depends(get_current_user)):
    revoke_session_by_token(user["token"])
    return {"message": "Logout berhasil. Sesi telah dicabut."}


@app.get("/api/auth/me")
def get_me(user: Dict[str, Any] = Depends(get_current_user)):
    return build_user_bundle(user["id"])


@app.post("/api/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest):
    email = payload.email.strip().lower()
    with db_cursor() as (_, cur):
        cur.execute("SELECT id FROM users WHERE email = ?", (email,))
        u = cur.fetchone()
        if not u:
            raise HTTPException(status_code=404, detail="Email tidak terdaftar.")
        code = f"{secrets.randbelow(900000) + 100000}"
        exp = (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat()
        cur.execute(
            """
            INSERT INTO password_resets (id, user_id, reset_code, expires_at, used, created_at)
            VALUES (?, ?, ?, ?, 0, ?)
            """,
            (f"rst_{uuid.uuid4().hex[:12]}", u["id"], code, exp, utc_now_iso()),
        )
    return {
        "message": "Kode pemulihan akun telah dibuat (berlaku 30 menit).",
        "email": email,
        "dev_reset_code": code,
    }


@app.post("/api/auth/reset-password")
def reset_password(payload: ResetPasswordRequest):
    email = payload.email.strip().lower()
    with db_cursor() as (_, cur):
        cur.execute("SELECT id FROM users WHERE email = ?", (email,))
        u = cur.fetchone()
        if not u:
            raise HTTPException(status_code=404, detail="Akun tidak ditemukan.")
        cur.execute(
            """
            SELECT * FROM password_resets
            WHERE user_id = ? AND reset_code = ? AND used = 0
            ORDER BY created_at DESC LIMIT 1
            """,
            (u["id"], payload.reset_code.strip()),
        )
        rst = cur.fetchone()
        if not rst:
            raise HTTPException(status_code=400, detail="Kode reset tidak valid atau sudah digunakan.")
        if datetime.now(timezone.utc) > datetime.fromisoformat(rst["expires_at"]):
            raise HTTPException(status_code=400, detail="Kode reset sudah kedaluwarsa.")

        cur.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(payload.new_password), utc_now_iso(), u["id"]),
        )
        cur.execute("UPDATE password_resets SET used = 1 WHERE id = ?", (rst["id"],))
        record_account_status_log(cur, u["id"], "password_reset", "old", "updated", u["id"], "User password recovery")

    revoke_all_user_sessions(u["id"])
    return {"message": "Password berhasil diperbarui. Silakan login dengan password baru Anda."}


@app.post("/api/onboarding/complete")
def complete_onboarding(payload: CompleteOnboardingRequest, user: Dict[str, Any] = Depends(get_current_user)):
    valid_positions = {"bottom-right", "bottom-left", "top-right", "top-left"}
    pos = payload.position if payload.position in valid_positions else "bottom-right"
    merged_settings = {
        **DEFAULT_SETTINGS,
        **user.get("settings", {}),
        "size": payload.size,
        "position": pos,
        "floating_enabled": payload.floating_enabled,
        "language": payload.language,
    }
    with db_cursor() as (_, cur):
        cur.execute(
            """
            UPDATE users
            SET onboarding_completed = 1,
                robot_nickname = ?,
                settings_json = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (payload.robot_nickname.strip(), json.dumps(merged_settings), utc_now_iso(), user["id"]),
        )
        record_account_status_log(
            cur, user["id"], "onboarding_completed", "0", "1", user["id"], "First-time onboarding completed"
        )
    return {"message": "Onboarding selesai! Selamat datang di OmniMind.", **build_user_bundle(user["id"])}


# ---------- 2. USER PET STATE, PREFERENCES & FULL AI CHAT ----------

@app.get("/api/pet/state")
def get_pet_state(user: Dict[str, Any] = Depends(get_current_user)):
    return build_user_bundle(user["id"])


@app.patch("/api/pet/settings")
def update_pet_settings(payload: UpdateSettingsRequest, user: Dict[str, Any] = Depends(get_current_user)):
    settings = {**DEFAULT_SETTINGS, **user.get("settings", {})}
    if payload.size is not None:
        settings["size"] = payload.size
    if payload.position is not None:
        if payload.position not in {"bottom-right", "bottom-left", "top-right", "top-left"}:
            raise HTTPException(status_code=400, detail="Posisi floating robot tidak valid.")
        settings["position"] = payload.position
    if payload.floating_enabled is not None:
        settings["floating_enabled"] = payload.floating_enabled
    if payload.language is not None:
        settings["language"] = payload.language
    if payload.sound_enabled is not None:
        settings["sound_enabled"] = payload.sound_enabled
    if payload.auto_sleep_minutes is not None:
        settings["auto_sleep_minutes"] = payload.auto_sleep_minutes

    nickname = payload.robot_nickname.strip() if payload.robot_nickname else user["robot_nickname"]
    with db_cursor() as (_, cur):
        cur.execute(
            "UPDATE users SET robot_nickname = ?, settings_json = ?, updated_at = ? WHERE id = ?",
            (nickname, json.dumps(settings), utc_now_iso(), user["id"]),
        )
    return {"message": "Pengaturan robot berhasil disimpan.", **build_user_bundle(user["id"])}


@app.post("/api/pet/equip")
def equip_pet(payload: EquipRequest, user: Dict[str, Any] = Depends(get_current_user)):
    is_admin = user["role"] == "admin"
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM characters WHERE id = ?", (payload.character_id,))
        ch = cur.fetchone()
        if not ch:
            raise HTTPException(status_code=404, detail="Karakter tidak ditemukan.")
        cur.execute("SELECT * FROM skins WHERE id = ?", (payload.skin_id,))
        sk = cur.fetchone()
        if not sk:
            raise HTTPException(status_code=404, detail="Skin tidak ditemukan.")
        if sk["character_id"] != ch["id"]:
            raise HTTPException(status_code=400, detail="Skin ini tidak cocok dengan karakter yang dipilih.")

        if not is_admin:
            cur.execute(
                "SELECT id FROM user_entitlements WHERE user_id = ? AND skin_id = ?",
                (user["id"], sk["id"]),
            )
            owned = cur.fetchone() is not None
            if not owned and not (sk["is_free"] == 1 and sk["is_active"] == 1):
                raise HTTPException(
                    status_code=403,
                    detail="Anda belum memiliki skin ini. Silakan beli di Marketplace terlebih dahulu.",
                )

        cur.execute(
            "UPDATE users SET active_character_id = ?, active_skin_id = ?, updated_at = ? WHERE id = ?",
            (ch["id"], sk["id"], utc_now_iso(), user["id"]),
        )
    return {"message": f"Karakter {ch['name']} dengan skin {sk['name']} aktif!", **build_user_bundle(user["id"])}


@app.post("/api/ai/chat")
def ai_chat(payload: ChatRequest, user: Dict[str, Any] = Depends(get_current_user)):
    """
    Core AI capability is NEVER downgraded or locked for Free users.
    Free, Premium, and Admin all receive identical high-quality AI assistance.
    """
    msg = payload.message.strip()
    ok, retry_after = check_rate_limit(user["id"])
    if not ok:
        raise HTTPException(
            status_code=429,
            detail=f"Batas kecepatan AI tercapai. Coba lagi dalam {retry_after} detik.",
        )

    nickname = user.get("robot_nickname") or "Omni"

    # Fetch recent conversation turns for real multi-turn AI memory
    with db_cursor() as (_, cur):
        cur.execute(
            "SELECT role, content FROM chat_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 8",
            (user["id"],),
        )
        recent_history = [dict(r) for r in reversed(cur.fetchall())]

    ai_res = generate_ai_reply(user, nickname, msg, recent_history)
    reply = ai_res["reply"]
    emotion = ai_res["emotion"]

    now = utc_now_iso()
    with db_cursor() as (_, cur):
        cur.execute(
            "INSERT INTO chat_history (id, user_id, role, content, emotion, created_at) VALUES (?, ?, 'user', ?, 'neutral', ?)",
            (f"msg_{uuid.uuid4().hex[:12]}", user["id"], msg, now),
        )
        cur.execute(
            "INSERT INTO chat_history (id, user_id, role, content, emotion, created_at) VALUES (?, ?, 'assistant', ?, ?, ?)",
            (f"msg_{uuid.uuid4().hex[:12]}", user["id"], reply, emotion, now),
        )

    return {
        "reply": reply,
        "emotion": emotion,
        "ai_capability_tier": "full_unrestricted",
        "ai_provider": ai_res["provider"],
        "ai_model": ai_res["model"],
        "robot_nickname": nickname,
    }


@app.get("/api/ai/history")
def ai_history(user: Dict[str, Any] = Depends(get_current_user)):
    with db_cursor() as (_, cur):
        cur.execute(
            "SELECT id, role, content, emotion, created_at FROM chat_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
            (user["id"],),
        )
        rows = [dict(r) for r in reversed(cur.fetchall())]
    return {"messages": rows}


# ---------- 3. MARKETPLACE, TRANSACTIONS & ENTITLEMENTS ----------

@app.get("/api/marketplace/catalog")
def marketplace_catalog(user: Dict[str, Any] = Depends(get_current_user)):
    is_admin = user["role"] == "admin"
    with db_cursor() as (_, cur):
        cur.execute("SELECT skin_id FROM user_entitlements WHERE user_id = ?", (user["id"],))
        owned_ids = {r["skin_id"] for r in cur.fetchall()}

        if is_admin:
            cur.execute("SELECT * FROM characters ORDER BY is_default_free DESC, created_at ASC")
        else:
            cur.execute("SELECT * FROM characters WHERE is_active = 1 ORDER BY is_default_free DESC, created_at ASC")
        characters = [serialize_character(r) for r in cur.fetchall()]
        char_map = {c["id"]: c for c in characters}

        if is_admin:
            cur.execute("SELECT * FROM skins ORDER BY is_free DESC, is_limited_edition DESC, price_idr ASC")
        else:
            cur.execute(
                """
                SELECT * FROM skins
                WHERE (is_active = 1 AND marketplace_available = 1)
                   OR id IN (SELECT skin_id FROM user_entitlements WHERE user_id = ?)
                ORDER BY is_free DESC, is_limited_edition DESC, price_idr ASC
                """,
                (user["id"],),
            )
        skins = []
        for r in cur.fetchall():
            item = serialize_skin(r, owned_ids, is_admin)
            item["character_name"] = char_map.get(item["character_id"], {}).get("name", "Unknown")
            skins.append(item)

    return {"characters": characters, "skins": skins, "is_admin_preview": is_admin}


@app.get("/api/user/inventory")
def user_inventory(user: Dict[str, Any] = Depends(get_current_user)):
    is_admin = user["role"] == "admin"
    with db_cursor() as (_, cur):
        cur.execute(
            """
            SELECT s.*, e.acquired_via, e.acquired_at, c.name AS character_name
            FROM user_entitlements e
            JOIN skins s ON s.id = e.skin_id
            JOIN characters c ON c.id = s.character_id
            WHERE e.user_id = ?
            ORDER BY e.acquired_at DESC
            """,
            (user["id"],),
        )
        owned_rows = cur.fetchall()
        owned_ids = {r["id"] for r in owned_rows}
        inventory = []
        for r in owned_rows:
            item = serialize_skin(r, owned_ids, is_admin)
            item["acquired_via"] = r["acquired_via"]
            item["acquired_at"] = r["acquired_at"]
            item["character_name"] = r["character_name"]
            inventory.append(item)

        cur.execute(
            """
            SELECT t.*, s.name AS skin_name
            FROM transactions t
            JOIN skins s ON s.id = t.skin_id
            WHERE t.user_id = ?
            ORDER BY t.created_at DESC
            """,
            (user["id"],),
        )
        txns = [dict(r) for r in cur.fetchall()]

    return {"inventory": inventory, "transactions": txns, "ai_plan": user["ai_plan"]}


@app.post("/api/marketplace/purchase")
def purchase_skin(payload: PurchaseRequest, user: Dict[str, Any] = Depends(get_current_user)):
    """
    Cosmetic skin purchase is independent of AI subscription plan.
    Once purchased, entitlement is permanently bound to user_id.
    """
    now = utc_now_iso()
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM skins WHERE id = ?", (payload.skin_id,))
        sk = cur.fetchone()
        if not sk:
            raise HTTPException(status_code=404, detail="Skin tidak ditemukan.")
        if sk["is_active"] != 1 or sk["marketplace_available"] != 1:
            raise HTTPException(status_code=400, detail="Skin ini sedang tidak tersedia di Marketplace.")

        # STRICT QRIS SECURITY: Paid skins CANNOT be claimed without verified QRIS payment!
        if sk["is_free"] != 1 and int(sk["price_idr"] or 0) > 0:
            raise HTTPException(
                status_code=402,
                detail="Pembayaran QRIS terverifikasi diperlukan. Silakan scan QRIS dan unggah bukti transfer melalui halaman Checkout.",
            )

        cur.execute(
            "SELECT id FROM user_entitlements WHERE user_id = ? AND skin_id = ?",
            (user["id"], sk["id"]),
        )
        if cur.fetchone():
            raise HTTPException(status_code=409, detail="Anda sudah memiliki skin ini.")

        if sk["is_limited_edition"] == 1 and sk["stock_limit"] is not None:
            remaining = sk["stock_remaining"] if sk["stock_remaining"] is not None else 0
            if remaining <= 0:
                raise HTTPException(status_code=400, detail="Stok skin edisi terbatas ini sudah habis.")
            cur.execute(
                "UPDATE skins SET stock_remaining = stock_remaining - 1, updated_at = ? WHERE id = ?",
                (now, sk["id"]),
            )

        tx_id = f"tx_{uuid.uuid4().hex[:12]}"
        receipt_code = f"OMNI-{secrets.token_hex(4).upper()}"
        amount = 0 if sk["is_free"] == 1 else sk["price_idr"]

        cur.execute(
            """
            INSERT INTO transactions (id, user_id, skin_id, amount_idr, currency, payment_method, status, receipt_code, created_at)
            VALUES (?, ?, ?, ?, 'IDR', ?, 'completed', ?, ?)
            """,
            (tx_id, user["id"], sk["id"], amount, payload.payment_method, receipt_code, now),
        )
        cur.execute(
            """
            INSERT INTO user_entitlements (id, user_id, skin_id, acquired_via, transaction_id, acquired_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                f"ent_{uuid.uuid4().hex[:12]}",
                user["id"],
                sk["id"],
                "free_claim" if amount == 0 else "purchase",
                tx_id,
                now,
            ),
        )

    return {
        "message": f"Berhasil mendapatkan skin '{sk['name']}'! Entitlement terikat permanen pada akun Anda.",
        "transaction": {
            "id": tx_id,
            "receipt_code": receipt_code,
            "skin_id": sk["id"],
            "skin_name": sk["name"],
            "amount_idr": amount,
            "status": "completed",
        },
        **build_user_bundle(user["id"]),
    }




# ---------- 3B. STRICT QRIS PAYMENT ORDERS & ADMIN VERIFICATION ----------

class CreateOrderRequest(BaseModel):
    skin_id: str
    payment_method: str = "qris"


class ReviewOrderRequest(BaseModel):
    action: str = Field(..., pattern="^(approve|reject)$")
    note: str = ""


@app.post("/api/orders/create")
def create_payment_order(payload: CreateOrderRequest, user: Dict[str, Any] = Depends(get_current_user)):
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM skins WHERE id = ?", (payload.skin_id,))
        skin = cur.fetchone()
        if not skin or skin["is_active"] != 1 or skin["marketplace_available"] != 1:
            raise HTTPException(status_code=404, detail="Skin tidak tersedia di Marketplace.")
        if skin["is_free"] == 1 or int(skin["price_idr"] or 0) <= 0:
            raise HTTPException(status_code=400, detail="Skin gratis tidak memerlukan pembayaran QRIS.")

        cur.execute(
            "SELECT id FROM user_entitlements WHERE user_id = ? AND skin_id = ?",
            (user["id"], skin["id"]),
        )
        if cur.fetchone():
            raise HTTPException(status_code=409, detail="Skin ini sudah kamu miliki secara permanen.")

        if skin["stock_remaining"] is not None and skin["stock_remaining"] <= 0:
            raise HTTPException(status_code=400, detail="Stok skin edisi terbatas sudah habis.")

        cur.execute(
            """
            SELECT * FROM payment_orders
            WHERE user_id = ? AND skin_id = ? AND status IN ('pending_payment', 'waiting_verification')
            ORDER BY created_at DESC LIMIT 1
            """,
            (user["id"], skin["id"]),
        )
        existing = cur.fetchone()
        if existing:
            order = dict(existing)
        else:
            unique_code = 101 + secrets.randbelow(880)
            amount = int(skin["price_idr"])
            total_pay = amount + unique_code
            order_id = f"ord_{uuid.uuid4().hex[:10]}"
            now = utc_now_iso()
            cur.execute(
                """
                INSERT INTO payment_orders
                (id, user_id, skin_id, amount_idr, unique_code, total_pay_idr, payment_method, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, 'qris', 'pending_payment', ?, ?)
                """,
                (order_id, user["id"], skin["id"], amount, unique_code, total_pay, now, now),
            )
            cur.execute("SELECT * FROM payment_orders WHERE id = ?", (order_id,))
            order = dict(cur.fetchone())

    return {
        "order": order,
        "skin_name": skin["name"],
        "qris_url": "/web-static/assets/qris-merchant.jpg",
        "merchant_name": "GALERY ESHAL, FLORIST",
        "merchant_nmid": "ID1025460570100",
    }


@app.post("/api/orders/{order_id}/proof")
async def upload_payment_proof(
    order_id: str,
    payer_name: str = Form(""),
    payer_note: str = Form(""),
    proof_file: UploadFile = File(...),
    user: Dict[str, Any] = Depends(get_current_user),
):
    ext = os.path.splitext(proof_file.filename or "")[1].lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(status_code=400, detail="Format bukti transfer harus JPG, PNG, atau WebP.")

    content = await proof_file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="File bukti transfer kosong.")
    if len(content) > 6 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Ukuran file bukti maksimal 6 MB.")

    proof_dir = os.path.join(UPLOAD_DIR, "proofs")
    os.makedirs(proof_dir, exist_ok=True)
    fname = f"proof_{order_id}_{secrets.token_hex(4)}{ext}"
    with open(os.path.join(proof_dir, fname), "wb") as f:
        f.write(content)
    proof_url = f"/assets/uploads/proofs/{fname}"

    now = utc_now_iso()
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM payment_orders WHERE id = ? AND user_id = ?", (order_id, user["id"]))
        order = cur.fetchone()
        if not order:
            raise HTTPException(status_code=404, detail="Pesanan tidak ditemukan.")
        if order["status"] == "approved":
            raise HTTPException(status_code=400, detail="Pesanan ini sudah disetujui.")

        cur.execute(
            """
            UPDATE payment_orders
            SET proof_url = ?, payer_name = ?, payer_note = ?, status = 'waiting_verification', updated_at = ?
            WHERE id = ?
            """,
            (proof_url, payer_name.strip()[:80], payer_note.strip()[:240], now, order_id),
        )
        cur.execute("SELECT * FROM payment_orders WHERE id = ?", (order_id,))
        updated = dict(cur.fetchone())

    return {
        "order": updated,
        "message": "Bukti transfer QRIS berhasil dikirim! Skin otomatis aktif setelah diverifikasi Admin.",
    }


@app.get("/api/orders/my")
def list_my_orders(user: Dict[str, Any] = Depends(get_current_user)):
    with db_cursor() as (_, cur):
        cur.execute(
            """
            SELECT o.*, s.name AS skin_name
            FROM payment_orders o
            JOIN skins s ON s.id = o.skin_id
            WHERE o.user_id = ?
            ORDER BY o.created_at DESC LIMIT 20
            """,
            (user["id"],),
        )
        rows = [dict(r) for r in cur.fetchall()]
    return {"orders": rows}


@app.get("/api/admin/orders")
def admin_list_orders(admin: Dict[str, Any] = Depends(require_admin)):
    with db_cursor() as (_, cur):
        cur.execute(
            """
            SELECT o.*, u.email AS user_email, u.display_name AS user_name, s.name AS skin_name
            FROM payment_orders o
            JOIN users u ON u.id = o.user_id
            JOIN skins s ON s.id = o.skin_id
            ORDER BY
              CASE o.status
                WHEN 'waiting_verification' THEN 0
                WHEN 'pending_payment' THEN 1
                ELSE 2
              END,
              o.created_at DESC
            LIMIT 100
            """
        )
        rows = [dict(r) for r in cur.fetchall()]
    return {"orders": rows}


@app.post("/api/admin/orders/{order_id}/review")
def admin_review_order(
    order_id: str,
    payload: ReviewOrderRequest,
    request: Request,
    admin: Dict[str, Any] = Depends(require_admin),
):
    now = utc_now_iso()
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM payment_orders WHERE id = ?", (order_id,))
        order = cur.fetchone()
        if not order:
            raise HTTPException(status_code=404, detail="Pesanan tidak ditemukan.")
        if order["status"] == "approved":
            raise HTTPException(status_code=400, detail="Pesanan sudah disetujui sebelumnya.")

        if payload.action == "reject":
            cur.execute(
                """
                UPDATE payment_orders
                SET status = 'rejected', reviewed_by = ?, review_note = ?, updated_at = ?
                WHERE id = ?
                """,
                (admin["id"], payload.note.strip() or "Bukti transfer belum valid / dana belum masuk.", now, order_id),
            )
            record_admin_audit(
                cur,
                admin["id"],
                "REJECT_QRIS_ORDER",
                "payment_order",
                order_id,
                {"user_id": order["user_id"], "skin_id": order["skin_id"], "note": payload.note},
                request.client.host if request.client else "",
            )
            return {"status": "rejected", "order_id": order_id}

        cur.execute("SELECT * FROM skins WHERE id = ?", (order["skin_id"],))
        skin = cur.fetchone()
        if not skin:
            raise HTTPException(status_code=404, detail="Skin tidak ditemukan.")

        tx_id = f"tx_{uuid.uuid4().hex[:12]}"
        receipt_code = f"QRIS-{secrets.token_hex(4).upper()}"
        cur.execute(
            """
            INSERT INTO transactions (id, user_id, skin_id, amount_idr, payment_method, status, receipt_code, created_at)
            VALUES (?, ?, ?, ?, 'qris_verified', 'completed', ?, ?)
            """,
            (tx_id, order["user_id"], order["skin_id"], order["total_pay_idr"], receipt_code, now),
        )
        cur.execute(
            """
            INSERT OR IGNORE INTO user_entitlements (id, user_id, skin_id, acquired_via, transaction_id, acquired_at)
            VALUES (?, ?, ?, 'purchase', ?, ?)
            """,
            (f"ent_{uuid.uuid4().hex[:12]}", order["user_id"], order["skin_id"], tx_id, now),
        )
        if skin["stock_remaining"] is not None and skin["stock_remaining"] > 0:
            cur.execute(
                "UPDATE skins SET stock_remaining = stock_remaining - 1, updated_at = ? WHERE id = ?",
                (now, skin["id"]),
            )
        cur.execute(
            """
            UPDATE payment_orders
            SET status = 'approved', reviewed_by = ?, review_note = ?, updated_at = ?
            WHERE id = ?
            """,
            (admin["id"], payload.note.strip() or "Pembayaran QRIS terverifikasi.", now, order_id),
        )
        record_admin_audit(
            cur,
            admin["id"],
            "APPROVE_QRIS_ORDER",
            "payment_order",
            order_id,
            {"user_id": order["user_id"], "skin_id": order["skin_id"], "total_pay_idr": order["total_pay_idr"], "receipt": receipt_code},
            request.client.host if request.client else "",
        )

    return {"status": "approved", "order_id": order_id, "transaction_id": tx_id, "receipt_code": receipt_code}


@app.post("/api/user/subscription")
def update_user_subscription(payload: SubscriptionChangeRequest, user: Dict[str, Any] = Depends(get_current_user)):
    """
    Changes AI subscription plan (free <-> premium) while preserving 100% of owned cosmetic skins.
    """
    old_plan = user["ai_plan"]
    new_plan = payload.ai_plan
    if old_plan != new_plan:
        with db_cursor() as (_, cur):
            cur.execute(
                "UPDATE users SET ai_plan = ?, updated_at = ? WHERE id = ?",
                (new_plan, utc_now_iso(), user["id"]),
            )
            record_account_status_log(
                cur, user["id"], "ai_plan", old_plan, new_plan, user["id"], "User changed AI subscription plan"
            )
    return {
        "message": f"Status langganan AI diperbarui ke {new_plan.upper()}. Seluruh koleksi skin Anda tetap aman.",
        **build_user_bundle(user["id"]),
    }


# ---------- 4. ADMIN DASHBOARD & CHARACTER STUDIO (RBAC PROTECTED) ----------

@app.get("/api/admin/overview")
def admin_overview(admin: Dict[str, Any] = Depends(require_admin)):
    with db_cursor() as (_, cur):
        total_users = cur.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        premium_users = cur.execute("SELECT COUNT(*) FROM users WHERE ai_plan = 'premium'").fetchone()[0]
        total_characters = cur.execute("SELECT COUNT(*) FROM characters").fetchone()[0]
        total_skins = cur.execute("SELECT COUNT(*) FROM skins").fetchone()[0]
        total_tx = cur.execute("SELECT COUNT(*) FROM transactions WHERE status = 'completed'").fetchone()[0]
        total_rev = cur.execute(
            "SELECT COALESCE(SUM(amount_idr), 0) FROM transactions WHERE status = 'completed'"
        ).fetchone()[0]
    return {
        "stats": {
            "total_users": total_users,
            "premium_users": premium_users,
            "total_characters": total_characters,
            "total_skins": total_skins,
            "total_transactions": total_tx,
            "total_revenue_idr": total_rev,
        }
    }


@app.get("/api/admin/characters")
def admin_list_characters(admin: Dict[str, Any] = Depends(require_admin)):
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM characters ORDER BY is_default_free DESC, created_at DESC")
        rows = [serialize_character(r) for r in cur.fetchall()]
    return {"characters": rows}


@app.post("/api/admin/characters", status_code=201)
def admin_create_character(
    payload: CharacterCreateRequest,
    request: Request,
    admin: Dict[str, Any] = Depends(require_admin),
):
    char_id = f"char_{uuid.uuid4().hex[:10]}"
    slug = f"{slugify(payload.name)}-{secrets.token_hex(2)}"
    now = utc_now_iso()
    ip = request.client.host if request.client else ""

    with db_cursor() as (_, cur):
        if payload.is_default_free:
            cur.execute("UPDATE characters SET is_default_free = 0")

        cur.execute(
            """
            INSERT INTO characters (
                id, slug, name, description, is_default_free, is_active,
                access_tier, shape_config_json, animations_json, expressions_json,
                asset_url, created_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                char_id,
                slug,
                payload.name.strip(),
                payload.description.strip(),
                1 if payload.is_default_free else 0,
                1 if payload.is_active else 0,
                payload.access_tier,
                json.dumps(payload.shape_config),
                json.dumps(payload.animations),
                json.dumps(payload.expressions),
                payload.asset_url.strip(),
                admin["id"],
                now,
                now,
            ),
        )
        record_admin_audit(
            cur,
            admin["id"],
            "CREATE_CHARACTER",
            "character",
            char_id,
            {"name": payload.name, "access_tier": payload.access_tier, "is_default_free": payload.is_default_free},
            ip,
        )
        cur.execute("SELECT * FROM characters WHERE id = ?", (char_id,))
        created = serialize_character(cur.fetchone())
    return {"message": "Karakter baru berhasil dibuat di Character Studio.", "character": created}


@app.patch("/api/admin/characters/{char_id}")
def admin_update_character(
    char_id: str,
    payload: CharacterUpdateRequest,
    request: Request,
    admin: Dict[str, Any] = Depends(require_admin),
):
    ip = request.client.host if request.client else ""
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM characters WHERE id = ?", (char_id,))
        existing = cur.fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Karakter tidak ditemukan.")

        updates = {}
        if payload.name is not None:
            updates["name"] = payload.name.strip()
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.access_tier is not None:
            updates["access_tier"] = payload.access_tier
        if payload.is_active is not None:
            updates["is_active"] = 1 if payload.is_active else 0
        if payload.shape_config is not None:
            updates["shape_config_json"] = json.dumps(payload.shape_config)
        if payload.animations is not None:
            updates["animations_json"] = json.dumps(payload.animations)
        if payload.expressions is not None:
            updates["expressions_json"] = json.dumps(payload.expressions)
        if payload.asset_url is not None:
            updates["asset_url"] = payload.asset_url.strip()

        if updates:
            updates["updated_at"] = utc_now_iso()
            set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
            cur.execute(f"UPDATE characters SET {set_clause} WHERE id = ?", (*updates.values(), char_id))
            record_admin_audit(cur, admin["id"], "UPDATE_CHARACTER", "character", char_id, updates, ip)

        cur.execute("SELECT * FROM characters WHERE id = ?", (char_id,))
        updated = serialize_character(cur.fetchone())
    return {"message": "Karakter berhasil diperbarui.", "character": updated}


@app.post("/api/admin/characters/{char_id}/set-default")
def admin_set_default_character(
    char_id: str,
    request: Request,
    admin: Dict[str, Any] = Depends(require_admin),
):
    ip = request.client.host if request.client else ""
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM characters WHERE id = ?", (char_id,))
        ch = cur.fetchone()
        if not ch:
            raise HTTPException(status_code=404, detail="Karakter tidak ditemukan.")
        cur.execute("UPDATE characters SET is_default_free = 0")
        cur.execute(
            "UPDATE characters SET is_default_free = 1, is_active = 1, updated_at = ? WHERE id = ?",
            (utc_now_iso(), char_id),
        )
        record_admin_audit(
            cur, admin["id"], "SET_DEFAULT_FREE_CHARACTER", "character", char_id, {"name": ch["name"]}, ip
        )
    return {"message": f"'{ch['name']}' ditetapkan sebagai karakter default Free User."}


@app.get("/api/admin/skins")
def admin_list_skins(admin: Dict[str, Any] = Depends(require_admin)):
    with db_cursor() as (_, cur):
        cur.execute(
            """
            SELECT s.*, c.name AS character_name
            FROM skins s
            JOIN characters c ON c.id = s.character_id
            ORDER BY s.created_at DESC
            """
        )
        rows = []
        for r in cur.fetchall():
            item = serialize_skin(r, set(), True)
            item["character_name"] = r["character_name"]
            rows.append(item)
    return {"skins": rows}


@app.post("/api/admin/skins", status_code=201)
def admin_create_skin(
    payload: SkinCreateRequest,
    request: Request,
    admin: Dict[str, Any] = Depends(require_admin),
):
    skin_id = f"skin_{uuid.uuid4().hex[:10]}"
    slug = f"{slugify(payload.name)}-{secrets.token_hex(2)}"
    now = utc_now_iso()
    ip = request.client.host if request.client else ""
    price = 0 if payload.is_free else payload.price_idr
    stock_rem = payload.stock_limit if payload.is_limited_edition else None

    with db_cursor() as (_, cur):
        cur.execute("SELECT id FROM characters WHERE id = ?", (payload.character_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Karakter induk tidak ditemukan.")

        cur.execute(
            """
            INSERT INTO skins (
                id, character_id, slug, name, description, category,
                price_idr, is_free, is_limited_edition, event_tag,
                stock_limit, stock_remaining, is_active, marketplace_available,
                visual_config_json, created_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                skin_id,
                payload.character_id,
                slug,
                payload.name.strip(),
                payload.description.strip(),
                payload.category,
                price,
                1 if payload.is_free else 0,
                1 if payload.is_limited_edition else 0,
                payload.event_tag.strip(),
                payload.stock_limit if payload.is_limited_edition else None,
                stock_rem,
                1 if payload.is_active else 0,
                1 if payload.marketplace_available else 0,
                json.dumps(payload.visual_config),
                admin["id"],
                now,
                now,
            ),
        )
        record_admin_audit(
            cur,
            admin["id"],
            "CREATE_SKIN",
            "skin",
            skin_id,
            {
                "name": payload.name,
                "price_idr": price,
                "is_free": payload.is_free,
                "is_limited_edition": payload.is_limited_edition,
            },
            ip,
        )
        cur.execute("SELECT * FROM skins WHERE id = ?", (skin_id,))
        created = serialize_skin(cur.fetchone(), set(), True)
    return {"message": "Skin baru berhasil ditambahkan.", "skin": created}


@app.patch("/api/admin/skins/{skin_id}")
def admin_update_skin(
    skin_id: str,
    payload: SkinUpdateRequest,
    request: Request,
    admin: Dict[str, Any] = Depends(require_admin),
):
    """
    Updating skin price, active status, or marketplace availability NEVER deletes
    existing user_entitlements.
    """
    ip = request.client.host if request.client else ""
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM skins WHERE id = ?", (skin_id,))
        existing = cur.fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Skin tidak ditemukan.")

        updates = {}
        if payload.name is not None:
            updates["name"] = payload.name.strip()
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.category is not None:
            updates["category"] = payload.category
        if payload.price_idr is not None:
            updates["price_idr"] = payload.price_idr
        if payload.is_free is not None:
            updates["is_free"] = 1 if payload.is_free else 0
            if payload.is_free:
                updates["price_idr"] = 0
        if payload.is_limited_edition is not None:
            updates["is_limited_edition"] = 1 if payload.is_limited_edition else 0
        if payload.event_tag is not None:
            updates["event_tag"] = payload.event_tag.strip()
        if payload.stock_limit is not None:
            updates["stock_limit"] = payload.stock_limit
        if payload.stock_remaining is not None:
            updates["stock_remaining"] = payload.stock_remaining
        if payload.is_active is not None:
            updates["is_active"] = 1 if payload.is_active else 0
        if payload.marketplace_available is not None:
            updates["marketplace_available"] = 1 if payload.marketplace_available else 0
        if payload.visual_config is not None:
            updates["visual_config_json"] = json.dumps(payload.visual_config)

        if updates:
            updates["updated_at"] = utc_now_iso()
            set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
            cur.execute(f"UPDATE skins SET {set_clause} WHERE id = ?", (*updates.values(), skin_id))
            record_admin_audit(cur, admin["id"], "UPDATE_SKIN", "skin", skin_id, updates, ip)

        cur.execute("SELECT * FROM skins WHERE id = ?", (skin_id,))
        updated = serialize_skin(cur.fetchone(), set(), True)
    return {
        "message": "Skin berhasil diperbarui. Koleksi pengguna yang sudah membeli tetap terlindungi.",
        "skin": updated,
    }


@app.post("/api/admin/assets/upload")
async def admin_upload_asset(
    request: Request,
    file: UploadFile = File(...),
    admin: Dict[str, Any] = Depends(require_admin),
):
    allowed_ext = {".svg", ".png", ".webp", ".jpg", ".jpeg", ".json"}
    orig_name = file.filename or "asset.svg"
    _, ext = os.path.splitext(orig_name.lower())
    if ext not in allowed_ext:
        raise HTTPException(
            status_code=400,
            detail=f"Format file tidak didukung ({ext}). Gunakan SVG, PNG, WebP, JPG, atau JSON animasi.",
        )

    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Ukuran file maksimal 5MB.")

    safe_filename = f"asset_{uuid.uuid4().hex[:12]}{ext}"
    dest_path = os.path.join(UPLOAD_DIR, safe_filename)
    with open(dest_path, "wb") as f:
        f.write(content)

    asset_url = f"/assets/uploads/{safe_filename}"
    ip = request.client.host if request.client else ""
    with db_cursor() as (_, cur):
        record_admin_audit(
            cur,
            admin["id"],
            "UPLOAD_ASSET",
            "asset",
            safe_filename,
            {"original_name": orig_name, "size_bytes": len(content), "asset_url": asset_url},
            ip,
        )
    return {"message": "Aset modular berhasil diunggah.", "asset_url": asset_url, "filename": safe_filename}


@app.get("/api/admin/users")
def admin_list_users(admin: Dict[str, Any] = Depends(require_admin)):
    with db_cursor() as (_, cur):
        cur.execute(
            """
            SELECT u.id, u.email, u.display_name, u.role, u.ai_plan, u.is_verified,
                   u.onboarding_completed, u.robot_nickname, u.created_at,
                   (SELECT COUNT(*) FROM user_entitlements e WHERE e.user_id = u.id) AS owned_skins_count
            FROM users u
            ORDER BY u.created_at DESC
            """
        )
        users = []
        for r in cur.fetchall():
            u = dict(r)
            cur.execute(
                """
                SELECT s.id, s.name, e.acquired_via, e.acquired_at
                FROM user_entitlements e
                JOIN skins s ON s.id = e.skin_id
                WHERE e.user_id = ?
                """,
                (u["id"],),
            )
            u["owned_skins"] = [dict(x) for x in cur.fetchall()]
            users.append(u)
    return {"users": users}


@app.patch("/api/admin/users/{target_user_id}/status")
def admin_update_user_status(
    target_user_id: str,
    payload: AdminUserStatusRequest,
    request: Request,
    admin: Dict[str, Any] = Depends(require_admin),
):
    ip = request.client.host if request.client else ""
    with db_cursor() as (_, cur):
        cur.execute("SELECT * FROM users WHERE id = ?", (target_user_id,))
        target = cur.fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan.")

        changes = {}
        if payload.role is not None and payload.role != target["role"]:
            cur.execute("UPDATE users SET role = ?, updated_at = ? WHERE id = ?", (payload.role, utc_now_iso(), target_user_id))
            record_account_status_log(
                cur, target_user_id, "role", target["role"], payload.role, admin["id"], payload.reason
            )
            changes["role"] = {"old": target["role"], "new": payload.role}

        if payload.ai_plan is not None and payload.ai_plan != target["ai_plan"]:
            cur.execute("UPDATE users SET ai_plan = ?, updated_at = ? WHERE id = ?", (payload.ai_plan, utc_now_iso(), target_user_id))
            record_account_status_log(
                cur, target_user_id, "ai_plan", target["ai_plan"], payload.ai_plan, admin["id"], payload.reason
            )
            changes["ai_plan"] = {"old": target["ai_plan"], "new": payload.ai_plan}

        if changes:
            record_admin_audit(cur, admin["id"], "UPDATE_USER_STATUS", "user", target_user_id, changes, ip)

    return {"message": "Status pengguna berhasil diperbarui dan dicatat.", "changes": changes}


@app.get("/api/admin/transactions")
def admin_list_transactions(admin: Dict[str, Any] = Depends(require_admin)):
    with db_cursor() as (_, cur):
        cur.execute(
            """
            SELECT t.*, u.email AS user_email, u.display_name AS user_name, s.name AS skin_name
            FROM transactions t
            JOIN users u ON u.id = t.user_id
            JOIN skins s ON s.id = t.skin_id
            ORDER BY t.created_at DESC
            LIMIT 200
            """
        )
        txns = [dict(r) for r in cur.fetchall()]
    return {"transactions": txns}


@app.get("/api/admin/audit-logs")
def admin_list_audit_logs(admin: Dict[str, Any] = Depends(require_admin)):
    with db_cursor() as (_, cur):
        cur.execute(
            """
            SELECT a.*, u.email AS admin_email
            FROM admin_audit_logs a
            JOIN users u ON u.id = a.admin_id
            ORDER BY a.created_at DESC
            LIMIT 200
            """
        )
        logs = []
        for r in cur.fetchall():
            d = dict(r)
            d["details"] = parse_json_field(d.pop("details_json", "{}"), {})
            logs.append(d)

        cur.execute(
            """
            SELECT l.*, u.email AS user_email
            FROM account_status_logs l
            JOIN users u ON u.id = l.user_id
            ORDER BY l.created_at DESC
            LIMIT 100
            """
        )
        status_logs = [dict(r) for r in cur.fetchall()]
    return {"audit_logs": logs, "account_status_logs": status_logs}


if __name__ == "__main__":
    import uvicorn

    seed_database()
    uvicorn.run("main:app", host="127.0.0.1", port=8765, reload=False)
