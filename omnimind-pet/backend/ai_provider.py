"""
OmniMind Pet — Production Multi-Provider AI Engine (v7.0)
Supports:
  1. Google Gemini API (GEMINI_API_KEY, default: gemini-2.5-flash)
  2. OpenAI / OpenAI-Compatible API (OPENAI_API_KEY + optional OPENAI_BASE_URL, e.g. Groq/DeepSeek/OpenRouter)
  3. Graceful Local Fallback (when no API key is configured, e.g. offline dev / CI tests)
Zero external SDK dependencies (uses Python stdlib urllib for maximum portability & fast cold-starts).
"""
import json
import os
import re
import time
import urllib.error
import urllib.request
from collections import defaultdict, deque
from typing import Any, Dict, List, Tuple

# Lightweight .env loader (no python-dotenv required)
def load_dotenv_file() -> None:
    env_candidates = [
        os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"),
        os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".env")),
    ]
    for path in env_candidates:
        if not os.path.isfile(path):
            continue
        try:
            with open(path, "r", encoding="utf-8") as f:
                for raw in f:
                    line = raw.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    k, v = line.split("=", 1)
                    k = k.strip()
                    v = v.strip().strip('"').strip("'")
                    if k and k not in os.environ:
                        os.environ[k] = v
        except Exception:
            pass


load_dotenv_file()

# Per-user sliding-window rate limiter
_RATE_BUCKETS: Dict[str, deque] = defaultdict(deque)


def check_rate_limit(user_id: str) -> Tuple[bool, int]:
    limit = int(os.environ.get("AI_RATE_LIMIT_PER_MIN", "20"))
    if limit <= 0:
        return True, 0
    now = time.monotonic()
    q = _RATE_BUCKETS[user_id]
    while q and now - q[0] > 60.0:
        q.popleft()
    if len(q) >= limit:
        retry_after = max(1, int(60.0 - (now - q[0])))
        return False, retry_after
    q.append(now)
    return True, 0


def get_active_provider_info() -> Dict[str, Any]:
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if gemini_key:
        model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
        return {"provider": "gemini", "model": model, "ready": True}
    if openai_key:
        model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"
        return {"provider": "openai", "model": model, "ready": True}
    return {"provider": "local_fallback", "model": "omnimind-local-v7", "ready": False}


def _infer_emotion(user_msg: str, reply: str) -> str:
    low_u = user_msg.lower()
    low_r = reply.lower()
    if any(w in low_u for w in ["tidur", "sleep", "istirahat", "ngantuk"]):
        return "sleepy"
    if any(w in low_u for w in ["kode", "code", "bug", "error", "analisis", "jelaskan", "poin_aksi"]):
        return "thinking"
    if any(w in low_r for w in ["maaf", "error", "gagal"]):
        return "thinking"
    return "happy"


def _build_system_prompt(user: Dict[str, Any], nickname: str) -> str:
    display_name = user.get("display_name") or "Pengguna"
    lang = (user.get("settings") or {}).get("language", "id") if isinstance(user.get("settings"), dict) else "id"
    lang_note = "Gunakan Bahasa Indonesia yang ramah, ringkas, cerdas, dan langsung ke inti." if lang != "en" else "Respond in clear, friendly, concise English."
    return (
        f"Kamu adalah {nickname}, asisten AI pendamping 3D OmniMind milik {display_name}. "
        f"{lang_note} "
        "Jika pesan diawali [RINGKAS_HALAMAN], buat ringkasan 3-5 poin padat dari konten halaman tersebut. "
        "Jika diawali [POIN_AKSI], ekstrak langkah aksi konkret yang bisa langsung dikerjakan. "
        "Jika diawali [JELASKAN], jelaskan konsep/teks dengan bahasa sederhana dan contoh nyata."
    )


def _call_gemini(system_prompt: str, history: List[Dict[str, str]], message: str, api_key: str, model: str) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    contents = []
    for h in history[-8:]:
        role = "model" if h.get("role") == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": str(h.get("content", ""))[:2000]}]})
    contents.append({"role": "user", "parts": [{"text": message[:6000]}]})

    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 900},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    candidates = data.get("candidates") or []
    if not candidates:
        raise RuntimeError("Gemini returned empty candidates")
    parts = (candidates[0].get("content") or {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts).strip()
    if not text:
        raise RuntimeError("Gemini returned empty text")
    return text


def _call_openai_compat(system_prompt: str, history: List[Dict[str, str]], message: str, api_key: str, model: str) -> str:
    base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    url = f"{base_url}/chat/completions"
    messages = [{"role": "system", "content": system_prompt}]
    for h in history[-8:]:
        role = "assistant" if h.get("role") == "assistant" else "user"
        messages.append({"role": role, "content": str(h.get("content", ""))[:2000]})
    messages.append({"role": "user", "content": message[:6000]})

    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": 900,
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    choices = data.get("choices") or []
    if not choices:
        raise RuntimeError("OpenAI-compatible endpoint returned empty choices")
    text = ((choices[0].get("message") or {}).get("content") or "").strip()
    if not text:
        raise RuntimeError("OpenAI-compatible endpoint returned empty content")
    return text


def _local_fallback_reply(user: Dict[str, Any], nickname: str, msg: str) -> Tuple[str, str]:
    lower = msg.lower()
    if msg.startswith("[RINGKAS_HALAMAN]"):
        body_part = msg.replace("[RINGKAS_HALAMAN]", "").strip()
        title_txt = body_part.split("| Konten:")[0].replace("Judul:", "").strip()
        content_txt = body_part.split("| Konten:")[1].strip() if "| Konten:" in body_part else body_part
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", content_txt) if len(s.strip()) > 25][:3]
        bullets = "\n".join(f"• {s[:160]}" for s in sentences) if sentences else f"• {content_txt[:220]}"
        return f"Ringkasan Cepat — {title_txt or 'Halaman Aktif'}:\n{bullets}", "happy"
    if msg.startswith("[POIN_AKSI]"):
        body_part = msg.replace("[POIN_AKSI]", "").strip()
        title_txt = body_part.split("| Konten:")[0].replace("Judul:", "").strip()
        content_txt = body_part.split("| Konten:")[1].strip() if "| Konten:" in body_part else body_part
        words = len(content_txt.split())
        return (
            f"Poin Aksi ({title_txt or 'Halaman Ini'}, ~{words} kata terbaca):\n"
            "1. Identifikasi inti informasi atau keputusan utama pada bagian pembuka halaman.\n"
            "2. Tandai data/angka penting lalu simpan ke catatan kerja Anda.\n"
            "3. Ketik pertanyaan spesifik di sini jika ingin kubantu buatkan draf balasan atau laporan."
        ), "thinking"
    if msg.startswith("[JELASKAN]"):
        body_part = msg.replace("[JELASKAN]", "").strip()
        content_txt = body_part.split("| Konten:")[1].strip() if "| Konten:" in body_part else body_part
        preview = content_txt[:240]
        return (
            f"Penjelasan Ringkas ({nickname}):\n"
            f'Inti teks yang Anda sorot/buka membahas: "{preview}..."\n'
            "Jika ingin diterjemahkan atau dijelaskan lebih teknis, ketik perintah lanjutannya di bawah."
        ), "happy"
    if any(w in lower for w in ["halo", "hai", "hello", "hi", "selamat"]):
        return (
            f"Halo {user['display_name']}! Aku {nickname}, asisten AI OmniMind kamu. "
            "Apa yang ingin kita kerjakan hari ini — merangkum artikel, menyusun ide, menulis email, atau riset cepat?"
        ), "happy"
    if any(w in lower for w in ["ringkas", "rangkum", "summarize", "summary"]):
        return (
            "Siap! Tempelkan teks atau poin utama yang ingin diringkas, dan aku akan menyusunnya menjadi "
            "ringkasan terstruktur lengkap dengan poin aksi utamanya."
        ), "thinking"
    if any(w in lower for w in ["kode", "code", "bug", "error", "python", "javascript"]):
        return (
            "Bagus, mari kita bedah masalah teknisnya! Kirimkan potongan kode atau pesan error-nya di sini, "
            "nanti aku bantu identifikasi akar penyebab dan solusi terbersihnya."
        ), "thinking"
    if any(w in lower for w in ["skin", "karakter", "marketplace", "premium"]):
        return (
            "Semua kemampuan AI inti di OmniMind selalu terbuka penuh untuk akun Free maupun Premium! "
            "Jika ingin mengganti gaya visualku, kamu bisa melihat koleksi kosmetik opsional di tab Marketplace."
        ), "happy"
    if any(w in lower for w in ["tidur", "sleep", "istirahat"]):
        return "Baik, aku akan masuk mode hemat dan beristirahat sebentar. Panggil aku kapan saja ya!", "sleepy"
    return (
        f"[{nickname} • Full AI Access] Aku menerima permintaanmu: \"{msg[:140]}\". "
        "Langkah praktis yang bisa langsung kamu lakukan: (1) tentukan tujuan utama dan batasan waktunya, "
        "(2) pecah menjadi 2–3 sub-tugas prioritas, lalu (3) beri tahu bagian mana yang ingin kubantu draf atau analisis lebih lanjut."
    ), "happy"


def generate_ai_reply(
    user: Dict[str, Any],
    nickname: str,
    message: str,
    history: List[Dict[str, str]],
) -> Dict[str, Any]:
    info = get_active_provider_info()
    system_prompt = _build_system_prompt(user, nickname)

    if info["provider"] == "gemini":
        try:
            text = _call_gemini(
                system_prompt,
                history,
                message,
                os.environ["GEMINI_API_KEY"].strip(),
                info["model"],
            )
            return {
                "reply": text,
                "emotion": _infer_emotion(message, text),
                "provider": "gemini",
                "model": info["model"],
            }
        except Exception as exc:
            fallback_text, emotion = _local_fallback_reply(user, nickname, message)
            return {
                "reply": f"{fallback_text}\n\n(Catatan: Koneksi Gemini sementara dialihkan ke mode lokal — {type(exc).__name__})",
                "emotion": emotion,
                "provider": "local_fallback",
                "model": "omnimind-local-v7",
            }

    if info["provider"] == "openai":
        try:
            text = _call_openai_compat(
                system_prompt,
                history,
                message,
                os.environ["OPENAI_API_KEY"].strip(),
                info["model"],
            )
            return {
                "reply": text,
                "emotion": _infer_emotion(message, text),
                "provider": "openai",
                "model": info["model"],
            }
        except Exception as exc:
            fallback_text, emotion = _local_fallback_reply(user, nickname, message)
            return {
                "reply": f"{fallback_text}\n\n(Catatan: Koneksi AI sementara dialihkan ke mode lokal — {type(exc).__name__})",
                "emotion": emotion,
                "provider": "local_fallback",
                "model": "omnimind-local-v7",
            }

    fallback_text, emotion = _local_fallback_reply(user, nickname, message)
    return {
        "reply": fallback_text,
        "emotion": emotion,
        "provider": "local_fallback",
        "model": "omnimind-local-v7",
    }
