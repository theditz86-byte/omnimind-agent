import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("OMNIMIND_DB_PATH", os.path.join(BASE_DIR, "omnimind.db"))
UPLOAD_DIR = os.environ.get("OMNIMIND_UPLOAD_DIR", os.path.join(BASE_DIR, "uploads"))

os.makedirs(UPLOAD_DIR, exist_ok=True)


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_cursor():
    conn = get_connection()
    try:
        cur = conn.cursor()
        yield conn, cur
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with db_cursor() as (_, cur):
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                display_name TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
                ai_plan TEXT NOT NULL DEFAULT 'free' CHECK(ai_plan IN ('free', 'premium')),
                is_verified INTEGER NOT NULL DEFAULT 0,
                verification_code TEXT,
                onboarding_completed INTEGER NOT NULL DEFAULT 0,
                active_character_id TEXT,
                active_skin_id TEXT,
                robot_nickname TEXT NOT NULL DEFAULT 'Omni',
                settings_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                token_hash TEXT UNIQUE NOT NULL,
                expires_at TEXT NOT NULL,
                revoked INTEGER NOT NULL DEFAULT 0,
                device_info TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS password_resets (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                reset_code TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS characters (
                id TEXT PRIMARY KEY,
                slug TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                is_default_free INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                access_tier TEXT NOT NULL DEFAULT 'free' CHECK(access_tier IN ('free', 'premium', 'admin_only')),
                shape_config_json TEXT NOT NULL DEFAULT '{}',
                animations_json TEXT NOT NULL DEFAULT '[]',
                expressions_json TEXT NOT NULL DEFAULT '[]',
                asset_url TEXT DEFAULT '',
                created_by TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS skins (
                id TEXT PRIMARY KEY,
                character_id TEXT NOT NULL,
                slug TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                category TEXT NOT NULL DEFAULT 'standard',
                price_idr INTEGER NOT NULL DEFAULT 0,
                is_free INTEGER NOT NULL DEFAULT 0,
                is_limited_edition INTEGER NOT NULL DEFAULT 0,
                event_tag TEXT DEFAULT '',
                stock_limit INTEGER,
                stock_remaining INTEGER,
                is_active INTEGER NOT NULL DEFAULT 1,
                marketplace_available INTEGER NOT NULL DEFAULT 1,
                visual_config_json TEXT NOT NULL DEFAULT '{}',
                created_by TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS payment_orders (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                skin_id TEXT NOT NULL,
                amount_idr INTEGER NOT NULL,
                unique_code INTEGER NOT NULL,
                total_pay_idr INTEGER NOT NULL,
                payment_method TEXT NOT NULL DEFAULT 'qris',
                proof_url TEXT DEFAULT '',
                payer_name TEXT DEFAULT '',
                payer_note TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'pending_payment' CHECK(status IN ('pending_payment', 'waiting_verification', 'approved', 'rejected')),
                reviewed_by TEXT DEFAULT '',
                review_note TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (skin_id) REFERENCES skins(id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS transactions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                skin_id TEXT NOT NULL,
                amount_idr INTEGER NOT NULL DEFAULT 0,
                currency TEXT NOT NULL DEFAULT 'IDR',
                payment_method TEXT NOT NULL DEFAULT 'omnimind_pay',
                status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('pending', 'completed', 'failed', 'refunded')),
                receipt_code TEXT UNIQUE NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (skin_id) REFERENCES skins(id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS user_entitlements (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                skin_id TEXT NOT NULL,
                acquired_via TEXT NOT NULL DEFAULT 'purchase',
                transaction_id TEXT,
                acquired_at TEXT NOT NULL,
                UNIQUE(user_id, skin_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (skin_id) REFERENCES skins(id) ON DELETE RESTRICT,
                FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS account_status_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                field_changed TEXT NOT NULL,
                old_value TEXT,
                new_value TEXT,
                changed_by TEXT,
                reason TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS admin_audit_logs (
                id TEXT PRIMARY KEY,
                admin_id TEXT NOT NULL,
                action TEXT NOT NULL,
                target_type TEXT NOT NULL,
                target_id TEXT NOT NULL,
                details_json TEXT NOT NULL DEFAULT '{}',
                ip_address TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS chat_history (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                emotion TEXT DEFAULT 'neutral',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )


def parse_json_field(raw: str, default):
    if not raw:
        return default
    try:
        return json.loads(raw)
    except Exception:
        return default
