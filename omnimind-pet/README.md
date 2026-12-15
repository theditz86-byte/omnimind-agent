# OmniMind Pet — User Tiers, Admin Character Studio & First-Time Onboarding

Sistem nyata full-stack **OmniMind Pet** yang terdiri dari:
1. **Backend API & Database (`backend/`)** — FastAPI + SQLite3 dengan autentikasi JWT/sesi backend, scrypt password hashing, RBAC Admin ketat, sistem entitlement skin permanen (terpisah dari status langganan AI), mesin transaksi marketplace, unggah aset modular, dan audit log.
2. **Chrome Extension MV3 (`extension/`)** — Halaman pembuka premium (*Meet Your AI Companion*), alur aktivasi pertama Pengguna Baru (9 langkah) & Pengguna Lama (pemulihan otomatis + Lupa Password), dashboard utama (AI Chat penuh untuk Free & Premium, Koleksi, Marketplace, Pengaturan), serta **Floating Robot Mini** (Shadow DOM) di setiap halaman web.
3. **Admin Dashboard & Character Studio (`admin-studio/`)** — Panel khusus Admin (diakses di `http://127.0.0.1:8765/admin`) dengan *Live Preview* sebelum publikasi, unggah aset SVG/PNG modular, penetapan karakter default Free User, kontrol skin gratis/berbayar/limited edition/marketplace, inspeksi pengguna & transaksi, serta Audit Log.

---

## Cara Menjalankan Sistem

### 1. Jalankan Backend Server
Pastikan Python 3.10+ terpasang:
```bash
cd backend
pip install -r requirements.txt
python3 main.py
```
Server berjalan di `http://127.0.0.1:8765`:
- API Docs (Swagger): `http://127.0.0.1:8765/docs`
- **Admin Character Studio**: `http://127.0.0.1:8765/admin`

### 2. Pasang Chrome Extension
1. Buka Google Chrome dan kunjungi `chrome://extensions/`.
2. Aktifkan **Developer mode** di pojok kanan atas.
3. Klik **Load unpacked** lalu pilih folder `extension/`.
4. Saat pertama kali dipasang, tab pembuka **Meet Your AI Companion** akan terbuka otomatis.

### 3. Akun Uji Bawaan (Seeded)
| Tier / Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@omnimind.ai` | `AdminOmni#2026` |
| **Premium User** | `premium@omnimind.ai` | `Premium#2026` |
| **Free User** | `free@omnimind.ai` | `FreeUser#2026` |

*(Catatan: Untuk Pengguna Baru, kode verifikasi email dan kode reset password ditampilkan sementara pada kotak petunjuk mode lokal agar langsung dapat diuji tanpa konfigurasi SMTP.)*

### 4. Jalankan Pengujian Otomatis (9 Tahap)
```bash
python3 tests/test_system.py
```
