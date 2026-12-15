"""
End-to-End Automated Test Suite for OmniMind Pet System
Verifies all 9 implementation stages:
1. New User & Existing User Onboarding
2. Authentication, Verification, Session Revocation & Password Recovery
3. Default Free User Robot & Unrestricted Core AI Chat
4. Modular Character & Skin System
5. RBAC & Security (Free/Premium/Admin separation, no client/URL bypass)
6. Admin Character Studio (Create Character, Modular Asset Upload, Set Default Free)
7. Marketplace & Limited Edition Transactions
8. Permanent Cosmetic Entitlement Persistence (across plan downgrade, price change, delist, re-login)
9. Audit Logs & Account Status Logs
"""
import os
import sys
import tempfile

# Use an isolated temporary database for clean reproducible testing
tmp_dir = tempfile.mkdtemp(prefix="omnimind_test_")
os.environ["OMNIMIND_DB_PATH"] = os.path.join(tmp_dir, "test_omnimind.db")
os.environ["OMNIMIND_UPLOAD_DIR"] = os.path.join(tmp_dir, "uploads")

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

from fastapi.testclient import TestClient  # noqa: E402
from main import app  # noqa: E402
from seed import seed_database  # noqa: E402


def run_all_tests():
    seed_database()
    client = TestClient(app)

    print("=== TAHAP 1 & 2: Registrasi Pengguna Baru, Verifikasi & Onboarding ===")
    r = client.post(
        "/api/auth/register",
        json={
            "email": "budi.baru@example.com",
            "password": "Password123!",
            "display_name": "Budi Santoso",
            "language": "id",
        },
    )
    assert r.status_code == 201, r.text
    reg_data = r.json()
    assert reg_data["verification_required"] is True
    vcode = reg_data["dev_verification_code"]

    # Login before verification must fail
    r_unv = client.post("/api/auth/login", json={"email": "budi.baru@example.com", "password": "Password123!"})
    assert r_unv.status_code == 403

    # Verify account
    r_ver = client.post("/api/auth/verify", json={"email": "budi.baru@example.com", "code": vcode})
    assert r_ver.status_code == 200, r_ver.text
    ver_data = r_ver.json()
    user_token = ver_data["session"]["token"]
    u_headers = {"Authorization": f"Bearer {user_token}"}
    assert ver_data["user"]["role"] == "user"
    assert ver_data["user"]["ai_plan"] == "free"
    assert ver_data["user"]["onboarding_completed"] is False
    assert ver_data["active_character"]["is_default_free"] is True

    # Complete onboarding
    r_ob = client.post(
        "/api/onboarding/complete",
        headers=u_headers,
        json={
            "robot_nickname": "BudiBot",
            "size": 84,
            "position": "bottom-left",
            "floating_enabled": True,
            "language": "id",
        },
    )
    assert r_ob.status_code == 200, r_ob.text
    assert r_ob.json()["user"]["onboarding_completed"] is True
    assert r_ob.json()["user"]["robot_nickname"] == "BudiBot"
    print("PASS: Onboarding Pengguna Baru & verifikasi berhasil.")

    print("=== TAHAP 3: Robot Default Free User & Akses Penuh AI Chat ===")
    r_chat = client.post("/api/ai/chat", headers=u_headers, json={"message": "Halo OmniMind, bantu ringkas tugas hari ini"})
    assert r_chat.status_code == 200, r_chat.text
    assert r_chat.json()["ai_capability_tier"] == "full_unrestricted"
    print("PASS: Free User mendapat akses AI penuh tanpa penurunan kualitas.")

    print("=== TAHAP 4 & 5: Keamanan RBAC (Free tidak bisa jadi Admin/equip skin tak dimiliki) ===")
    # Attempt to access Admin endpoint with Free token (even with forged query params/headers)
    r_hack = client.get("/api/admin/overview?admin=true&role=admin", headers={**u_headers, "X-Role": "admin"})
    assert r_hack.status_code == 403, f"Expected 403, got {r_hack.status_code}"

    # Attempt to equip unowned premium skin
    r_equip_fail = client.post(
        "/api/pet/equip",
        headers=u_headers,
        json={"character_id": "char_nova_mecha", "skin_id": "skin_nova_quantum"},
    )
    assert r_equip_fail.status_code == 403, f"Expected 403, got {r_equip_fail.status_code}"
    print("PASS: RBAC backend & perlindungan kepemilikan skin berjalan ketat.")

    print("=== TAHAP 6: Admin Login, Character Studio, Upload Aset Modular & Preview Semua Skin ===")
    r_adm = client.post("/api/auth/login", json={"email": "admin@omnimind.ai", "password": "AdminOmni#2026"})
    assert r_adm.status_code == 200, r_adm.text
    admin_token = r_adm.json()["session"]["token"]
    a_headers = {"Authorization": f"Bearer {admin_token}"}
    assert r_adm.json()["user"]["role"] == "admin"

    # Admin can equip/test any skin without purchasing it
    r_adm_test = client.post(
        "/api/pet/equip",
        headers=a_headers,
        json={"character_id": "char_aether_kitsune", "skin_id": "skin_kitsune_sakura_ltd"},
    )
    assert r_adm_test.status_code == 200, r_adm_test.text

    # Admin uploads modular SVG asset
    svg_bytes = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#0ea5e9"/></svg>'
    r_up = client.post(
        "/api/admin/assets/upload",
        headers=a_headers,
        files={"file": ("lumina_bot.svg", svg_bytes, "image/svg+xml")},
    )
    assert r_up.status_code == 200, r_up.text
    asset_url = r_up.json()["asset_url"]
    assert asset_url.startswith("/assets/uploads/")

    # Admin creates new character & limited skin in Character Studio
    r_ch = client.post(
        "/api/admin/characters",
        headers=a_headers,
        json={
            "name": "Lumina Bot",
            "description": "Karakter modular baru dari Character Studio",
            "access_tier": "premium",
            "asset_url": asset_url,
            "shape_config": {"head_shape": "rounded_pill", "primary_color": "#0EA5E9"},
        },
    )
    assert r_ch.status_code == 201, r_ch.text
    new_char_id = r_ch.json()["character"]["id"]

    r_sk = client.post(
        "/api/admin/skins",
        headers=a_headers,
        json={
            "character_id": new_char_id,
            "name": "Lumina Starlight Limited",
            "description": "Skin limited event",
            "category": "limited_event",
            "price_idr": 55000,
            "is_free": False,
            "is_limited_edition": True,
            "event_tag": "STARLIGHT_2026",
            "stock_limit": 5,
            "marketplace_available": True,
        },
    )
    assert r_sk.status_code == 201, r_sk.text
    new_skin_id = r_sk.json()["skin"]["id"]
    print("PASS: Character Studio, upload aset modular, dan pembuatan skin berhasil.")

    print("=== TAHAP 7 & 8: Transaksi QRIS Ketat, Verifikasi Admin & Entitlement Permanen ===")
    # 7a. Direct unpaid purchase of a paid skin MUST be blocked (402 Payment Required)!
    r_unpaid = client.post("/api/marketplace/purchase", headers=u_headers, json={"skin_id": new_skin_id})
    assert r_unpaid.status_code == 402, f"Expected 402 unpaid block, got {r_unpaid.status_code}: {r_unpaid.text}"

    # 7b. Create QRIS order with unique code & merchant QRIS
    r_ord = client.post("/api/orders/create", headers=u_headers, json={"skin_id": new_skin_id})
    assert r_ord.status_code == 200, r_ord.text
    ord_data = r_ord.json()
    assert ord_data["merchant_name"] == "GALERY ESHAL, FLORIST"
    order_id = ord_data["order"]["id"]
    assert ord_data["order"]["total_pay_idr"] > 55000

    # 7c. Upload transfer proof -> status waiting_verification, skin STILL NOT owned!
    r_proof = client.post(
        f"/api/orders/{order_id}/proof",
        headers=u_headers,
        data={"payer_name": "Budi Santoso", "payer_note": "GoPay QRIS"},
        files={"proof_file": ("bukti.png", b"\x89PNG\r\n\x1a\nFAKEPROOF", "image/png")},
    )
    assert r_proof.status_code == 200, r_proof.text
    assert r_proof.json()["order"]["status"] == "waiting_verification"
    r_me_before = client.get("/api/auth/me", headers=u_headers).json()
    assert new_skin_id not in r_me_before["owned_skin_ids"], "Skin must stay locked before Admin approves!"

    # 7d. Non-admin CANNOT approve order (403 Forbidden)
    assert client.post(f"/api/admin/orders/{order_id}/review", headers=u_headers, json={"action": "approve"}).status_code == 403

    # 7e. Admin approves QRIS order -> permanent entitlement unlocked!
    r_app = client.post(f"/api/admin/orders/{order_id}/review", headers=a_headers, json={"action": "approve", "note": "Mutasi cocok"})
    assert r_app.status_code == 200, r_app.text
    r_me_after = client.get("/api/auth/me", headers=u_headers).json()
    assert new_skin_id in r_me_after["owned_skin_ids"]

    # Now user equips the purchased skin
    r_eq = client.post("/api/pet/equip", headers=u_headers, json={"character_id": new_char_id, "skin_id": new_skin_id})
    assert r_eq.status_code == 200, r_eq.text

    # Upgrade to Premium then downgrade back to Free — owned skin MUST remain!
    assert client.post("/api/user/subscription", headers=u_headers, json={"ai_plan": "premium"}).status_code == 200
    r_down = client.post("/api/user/subscription", headers=u_headers, json={"ai_plan": "free"})
    assert r_down.status_code == 200
    assert new_skin_id in r_down.json()["owned_skin_ids"]

    # Admin changes price AND disables/delists the skin from marketplace — user's owned entitlement MUST NOT be deleted!
    r_mod = client.patch(
        f"/api/admin/skins/{new_skin_id}",
        headers=a_headers,
        json={"price_idr": 99000, "is_active": False, "marketplace_available": False},
    )
    assert r_mod.status_code == 200, r_mod.text

    # Simulate user logging out & reinstalling on a new device (Existing User Login)
    assert client.post("/api/auth/logout", headers=u_headers).status_code == 200
    # Old token must now be rejected (401)
    assert client.get("/api/auth/me", headers=u_headers).status_code == 401

    # Password recovery flow
    r_fg = client.post("/api/auth/forgot-password", json={"email": "budi.baru@example.com"})
    assert r_fg.status_code == 200
    rst_code = r_fg.json()["dev_reset_code"]
    r_rs = client.post(
        "/api/auth/reset-password",
        json={"email": "budi.baru@example.com", "reset_code": rst_code, "new_password": "NewPassword456!"},
    )
    assert r_rs.status_code == 200

    # Login on "new device" with new password -> restores character, owned skin, nickname, settings, onboarding_completed
    r_relogin = client.post(
        "/api/auth/login",
        json={"email": "budi.baru@example.com", "password": "NewPassword456!", "device_info": "New Laptop Chrome"},
    )
    assert r_relogin.status_code == 200, r_relogin.text
    restored = r_relogin.json()
    assert restored["user"]["onboarding_completed"] is True
    assert restored["user"]["robot_nickname"] == "BudiBot"
    assert restored["user"]["settings"]["position"] == "bottom-left"
    assert new_skin_id in restored["owned_skin_ids"]
    print("PASS: Entitlement permanen, pemulihan akun, dan login lintas perangkat terverifikasi.")

    print("=== TAHAP 9: Verifikasi Audit Log & Account Status Log ===")
    r_logs = client.get("/api/admin/audit-logs", headers=a_headers)
    assert r_logs.status_code == 200, r_logs.text
    audit_actions = [x["action"] for x in r_logs.json()["audit_logs"]]
    assert "CREATE_CHARACTER" in audit_actions
    assert "CREATE_SKIN" in audit_actions
    assert "UPDATE_SKIN" in audit_actions
    assert "UPLOAD_ASSET" in audit_actions
    status_fields = [x["field_changed"] for x in r_logs.json()["account_status_logs"]]
    assert "ai_plan" in status_fields
    assert "password_reset" in status_fields
    print("PASS: Seluruh Audit Log Admin dan Log Perubahan Status Akun tercatat sempurna.")
    print("\nSEMUA 9 TAHAP PENGUJIAN OMNIMIND PET LULUS 100%!")


if __name__ == "__main__":
    run_all_tests()
