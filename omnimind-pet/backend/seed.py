import json
import uuid

from auth import hash_password
from db import db_cursor, init_db, utc_now_iso

DEFAULT_SETTINGS = {
    "size": 76,
    "position": "bottom-right",
    "floating_enabled": True,
    "language": "id",
    "sound_enabled": False,
    "auto_sleep_minutes": 10,
}


def seed_database() -> None:
    init_db()
    now = utc_now_iso()

    with db_cursor() as (_, cur):
        # 1. Seed Users (Admin, Premium, Free) if not present
        users_seed = [
            (
                "usr_admin_001",
                "admin@omnimind.ai",
                hash_password("AdminOmni#2026"),
                "OmniMind Administrator",
                "admin",
                "premium",
                1,
                1,
                "Omni Prime",
            ),
            (
                "usr_premium_001",
                "premium@omnimind.ai",
                hash_password("Premium#2026"),
                "Raka Pratama (Premium)",
                "user",
                "premium",
                1,
                1,
                "Nova",
            ),
            (
                "usr_free_001",
                "free@omnimind.ai",
                hash_password("FreeUser#2026"),
                "Sinta Dewi (Free)",
                "user",
                "free",
                1,
                1,
                "Mimi",
            ),
        ]
        for uid, email, pw_hash, name, role, plan, verified, onboarded, nick in users_seed:
            cur.execute("SELECT id FROM users WHERE email = ?", (email,))
            if not cur.fetchone():
                cur.execute(
                    """
                    INSERT INTO users (
                        id, email, password_hash, display_name, role, ai_plan,
                        is_verified, onboarding_completed, robot_nickname,
                        settings_json, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        email,
                        pw_hash,
                        name,
                        role,
                        plan,
                        verified,
                        onboarded,
                        nick,
                        json.dumps(DEFAULT_SETTINGS),
                        now,
                        now,
                    ),
                )

        # 2. Seed Characters (1 Free Default Minimalist + 2 Premium Collectible Characters)
        characters_seed = [
            {
                "id": "char_omni_mini",
                "slug": "omni-mini",
                "name": "Omni Mini",
                "description": "Robot AI Agent minimalis default untuk semua pengguna. Bersih, ringan, dan menggemaskan.",
                "is_default_free": 1,
                "is_active": 1,
                "access_tier": "free",
                "shape_config": {
                    "head_shape": "rounded_pill",
                    "body_shape": "capsule",
                    "antenna": "single_orb",
                    "eye_style": "minimal_dot",
                    "material": "matte",
                    "primary_color": "#F8FAFC",
                    "secondary_color": "#E2E8F0",
                    "accent_color": "#0EA5E9",
                    "visor_color": "#0F172A",
                },
                "animations": ["idle", "thinking", "happy", "sleeping"],
                "expressions": ["neutral", "happy", "thinking", "sleepy"],
                "asset_url": "",
            },
            {
                "id": "char_nova_mecha",
                "slug": "nova-mecha",
                "name": "Nova Mecha",
                "description": "Robot futuristik bergaya mecha kompak dengan visor LED dinamis dan efek melayang.",
                "is_default_free": 0,
                "is_active": 1,
                "access_tier": "premium",
                "shape_config": {
                    "head_shape": "hex_visor",
                    "body_shape": "armored_core",
                    "antenna": "twin_fins",
                    "eye_style": "led_bar",
                    "material": "metallic",
                    "primary_color": "#1E293B",
                    "secondary_color": "#334155",
                    "accent_color": "#8B5CF6",
                    "visor_color": "#020617",
                },
                "animations": ["idle", "thinking", "happy", "sleeping", "levitate", "hologram_pulse"],
                "expressions": ["neutral", "happy", "thinking", "sleepy", "excited", "wink"],
                "asset_url": "",
            },
            {
                "id": "char_aether_kitsune",
                "slug": "aether-kitsune",
                "name": "Aether Kitsune-Bot",
                "description": "Pendamping AI berbentuk rubah cyber dengan telinga holo-neon dan animasi eksklusif.",
                "is_default_free": 0,
                "is_active": 1,
                "access_tier": "premium",
                "shape_config": {
                    "head_shape": "fox_ears",
                    "body_shape": "floating_orb",
                    "antenna": "holo_ears",
                    "eye_style": "star_eyes",
                    "material": "glass",
                    "primary_color": "#FFF1F2",
                    "secondary_color": "#FECDD3",
                    "accent_color": "#F43F5E",
                    "visor_color": "#1E1B4B",
                },
                "animations": ["idle", "thinking", "happy", "sleeping", "levitate", "sparkle_spin"],
                "expressions": ["neutral", "happy", "thinking", "sleepy", "excited", "love", "wink"],
                "asset_url": "",
            },
        ]

        for ch in characters_seed:
            cur.execute("SELECT id FROM characters WHERE id = ?", (ch["id"],))
            if not cur.fetchone():
                cur.execute(
                    """
                    INSERT INTO characters (
                        id, slug, name, description, is_default_free, is_active,
                        access_tier, shape_config_json, animations_json, expressions_json,
                        asset_url, created_by, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        ch["id"],
                        ch["slug"],
                        ch["name"],
                        ch["description"],
                        ch["is_default_free"],
                        ch["is_active"],
                        ch["access_tier"],
                        json.dumps(ch["shape_config"]),
                        json.dumps(ch["animations"]),
                        json.dumps(ch["expressions"]),
                        ch["asset_url"],
                        "usr_admin_001",
                        now,
                        now,
                    ),
                )

        # 3. Seed Skins (Free Default + Premium Cosmetic + Accessories + Limited Edition)
        skins_seed = [
            {
                "id": "skin_omni_classic",
                "character_id": "char_omni_mini",
                "slug": "omni-classic-minimal",
                "name": "Classic Minimal White",
                "description": "Tampilan minimalis bawaan Omni Mini. Bersih, modern, dan gratis selamanya.",
                "category": "standard",
                "price_idr": 0,
                "is_free": 1,
                "is_limited_edition": 0,
                "event_tag": "",
                "stock_limit": None,
                "stock_remaining": None,
                "is_active": 1,
                "marketplace_available": 1,
                "visual_config": {
                    "primary_color": "#F8FAFC",
                    "secondary_color": "#E2E8F0",
                    "accent_color": "#0EA5E9",
                    "visor_color": "#0F172A",
                    "material": "matte",
                    "effect": "none",
                    "accessory": "none",
                },
            },
            {
                "id": "skin_omni_emerald_hoodie",
                "character_id": "char_omni_mini",
                "slug": "omni-emerald-hoodie",
                "name": "Emerald Cyber Hoodie",
                "description": "Kostum hoodie zamrud dengan aksen emas metalik untuk Omni Mini.",
                "category": "costume",
                "price_idr": 29000,
                "is_free": 0,
                "is_limited_edition": 0,
                "event_tag": "",
                "stock_limit": None,
                "stock_remaining": None,
                "is_active": 1,
                "marketplace_available": 1,
                "visual_config": {
                    "primary_color": "#065F46",
                    "secondary_color": "#047857",
                    "accent_color": "#F59E0B",
                    "visor_color": "#022C22",
                    "material": "metallic",
                    "effect": "soft_glow",
                    "accessory": "gold_crown",
                    "extra_animations": ["levitate"],
                    "extra_expressions": ["excited", "wink"],
                },
            },
            {
                "id": "skin_nova_quantum",
                "character_id": "char_nova_mecha",
                "slug": "nova-quantum-violet",
                "name": "Nova Quantum Violet",
                "description": "Skin premium Nova Mecha dengan aura kuantum dan animasi hologram eksklusif.",
                "category": "effect",
                "price_idr": 49000,
                "is_free": 0,
                "is_limited_edition": 0,
                "event_tag": "",
                "stock_limit": None,
                "stock_remaining": None,
                "is_active": 1,
                "marketplace_available": 1,
                "visual_config": {
                    "primary_color": "#1E1B4B",
                    "secondary_color": "#312E81",
                    "accent_color": "#A78BFA",
                    "visor_color": "#09090B",
                    "material": "neon",
                    "effect": "quantum_aura",
                    "accessory": "cyber_halo",
                    "extra_animations": ["levitate", "hologram_pulse"],
                    "extra_expressions": ["excited", "wink"],
                },
            },
            {
                "id": "skin_kitsune_sakura_ltd",
                "character_id": "char_aether_kitsune",
                "slug": "kitsune-sakura-limited-2026",
                "name": "Sakura Festival Kitsune (Limited)",
                "description": "Edisi terbatas Festival Sakura dengan efek kelopak bunga dan ekspresi cinta.",
                "category": "limited_event",
                "price_idr": 79000,
                "is_free": 0,
                "is_limited_edition": 1,
                "event_tag": "SAKURA_2026",
                "stock_limit": 100,
                "stock_remaining": 42,
                "is_active": 1,
                "marketplace_available": 1,
                "visual_config": {
                    "primary_color": "#FFF1F2",
                    "secondary_color": "#FDA4AF",
                    "accent_color": "#E11D48",
                    "visor_color": "#31102F",
                    "material": "glass",
                    "effect": "sakura_petals",
                    "accessory": "sakura_bow",
                    "extra_animations": ["levitate", "sparkle_spin"],
                    "extra_expressions": ["love", "excited", "wink"],
                },
            },
            {
                "id": "skin_omni_midnight_gold",
                "character_id": "char_omni_mini",
                "slug": "omni-midnight-gold",
                "name": "Midnight Obsidian & Gold",
                "description": "Aksesori halo emas dengan bodi obsidian elegan untuk tampilan premium minimalis.",
                "category": "accessory",
                "price_idr": 35000,
                "is_free": 0,
                "is_limited_edition": 0,
                "event_tag": "",
                "stock_limit": None,
                "stock_remaining": None,
                "is_active": 1,
                "marketplace_available": 1,
                "visual_config": {
                    "primary_color": "#0F172A",
                    "secondary_color": "#1E293B",
                    "accent_color": "#FBBF24",
                    "visor_color": "#020617",
                    "material": "metallic",
                    "effect": "soft_glow",
                    "accessory": "cyber_halo",
                    "extra_animations": ["levitate"],
                    "extra_expressions": ["wink"],
                },
            },
        ]

        for sk in skins_seed:
            cur.execute("SELECT id FROM skins WHERE id = ?", (sk["id"],))
            if not cur.fetchone():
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
                        sk["id"],
                        sk["character_id"],
                        sk["slug"],
                        sk["name"],
                        sk["description"],
                        sk["category"],
                        sk["price_idr"],
                        sk["is_free"],
                        sk["is_limited_edition"],
                        sk["event_tag"],
                        sk["stock_limit"],
                        sk["stock_remaining"],
                        sk["is_active"],
                        sk["marketplace_available"],
                        json.dumps(sk["visual_config"]),
                        "usr_admin_001",
                        now,
                        now,
                    ),
                )

        # 4. Grant default & starter entitlements and assign active character/skin
        starter_assignments = [
            ("usr_admin_001", "char_nova_mecha", "skin_nova_quantum", ["skin_omni_classic"]),
            (
                "usr_premium_001",
                "char_nova_mecha",
                "skin_nova_quantum",
                ["skin_omni_classic", "skin_nova_quantum", "skin_omni_emerald_hoodie"],
            ),
            ("usr_free_001", "char_omni_mini", "skin_omni_classic", ["skin_omni_classic"]),
        ]
        for uid, char_id, skin_id, owned_list in starter_assignments:
            cur.execute(
                "UPDATE users SET active_character_id = COALESCE(active_character_id, ?), active_skin_id = COALESCE(active_skin_id, ?) WHERE id = ?",
                (char_id, skin_id, uid),
            )
            for sid in owned_list:
                cur.execute(
                    """
                    INSERT OR IGNORE INTO user_entitlements (id, user_id, skin_id, acquired_via, acquired_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        f"ent_{uuid.uuid4().hex[:12]}",
                        uid,
                        sid,
                        "default_free" if sid == "skin_omni_classic" else "purchase",
                        now,
                    ),
                )


if __name__ == "__main__":
    seed_database()
    print("OmniMind Pet database seeded successfully.")
