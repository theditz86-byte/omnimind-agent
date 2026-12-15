# Panduan Deploy Cloud & Aktivasi AI Sungguhan — OmniMind Pet v7.0

## 1. Dapatkan API Key AI (Gratis untuk Mulai)
- **Google Gemini (Disarankan)**: Buka https://aistudio.google.com/apikey lalu buat API Key baru.
- **Alternatif OpenAI / Groq / DeepSeek**: Siapkan `OPENAI_API_KEY` dan `OPENAI_BASE_URL`.

### Menjalankan Lokal dengan AI Sungguhan
1. Salin `backend/.env.example` menjadi `backend/.env`.
2. Isi `GEMINI_API_KEY=AIza...` di dalam `backend/.env`.
3. Jalankan backend seperti biasa:
   ```bash
   uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8765
   ```
4. Cek status di `http://127.0.0.1:8765/api/health` — pastikan `"ai_ready": true`.

## 2. Deploy Backend ke Server Cloud (Render / Railway / VPS)
### Opsi A — Render.com (Paling Mudah, 1-Klik via `render.yaml`)
1. Unggah folder `omnimind-pet` ke repositori GitHub pribadi.
2. Buka https://dashboard.render.com → **New** → **Blueprint** → pilih repo tersebut.
3. Masukkan `GEMINI_API_KEY` pada Environment Variables lalu klik **Apply**.
4. Salin URL layanan yang dihasilkan, misalnya `https://omnimind-pet-api.onrender.com`.

### Opsi B — Railway.app
1. Buka https://railway.app → **New Project** → **Deploy from GitHub repo**.
2. Railway otomatis membaca `Dockerfile` dan `railway.json`.
3. Tambahkan Volume di mount path `/data` dan isi variable `GEMINI_API_KEY`.

### Opsi C — VPS / Docker Sendiri
```bash
docker build -t omnimind-pet .
docker run -d --name omnimind-api -p 8765:8765 \
  -v omnimind_data:/data \
  -e GEMINI_API_KEY="AIza..." \
  omnimind-pet
```

## 3. Hubungkan Chrome Extension ke Server Cloud
1. Buka Dashboard OmniMind di Chrome → masuk tab **Pengaturan**.
2. Di bagian **Server Backend / Cloud URL**, tempel URL server cloud Anda (contoh: `https://omnimind-pet-api.onrender.com`).
3. Klik **Tes & Simpan Server** hingga muncul status hijau `Terhubung • AI: gemini (gemini-2.5-flash)`.
4. Login ulang satu kali agar sesi langsung terhubung ke server cloud!
