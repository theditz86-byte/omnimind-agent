/**
 * OmniMind Pet — HD 3D Living Pet Orb & Signature Ultimate HUD (v5.0)
 * - Stays politely in place (no disruptive auto-roaming across screen)
 * - Refined non-glaring contrast mist behind 3D canvas so robot & falling 3D sakura petals
 *   stand out crisply in HD even on pure white pages (ZERO aura for Free User)
 * - 1-click Signature Ultimate Skill button right beside the name pill AND inside the HUD
 *   with cinematic skill banner + 3D shockwave/vortex animation unique to every skin!
 * - Real-time 3D head & eye cursor tracking, petting reaction, physics drag, real-time uninstall cleanup
 */
(function () {
  const EXISTING_HOST = document.getElementById("omnimind-floating-pet-host");
  if (EXISTING_HOST) EXISTING_HOST.remove();
  if (window.__OMNIMIND_PET_CLEANUP__) {
    try {
      window.__OMNIMIND_PET_CLEANUP__();
    } catch (_) {}
  }

  let currentRender = null;
  let savedPosRatio = null;
  let lastStageSize = 180;
  let hostEl = null;
  let shadowRoot = null;
  let pet3d = null;
  let hudOpen = false;
  let isAlive = true;
  let lifecyclePort = null;
  let watchdogTimer = null;
  let globalPointerMoveHandler = null;

  const PET_CHIRPS = [
    "Hehe~ geli! ✨",
    "Siap bantu kamu! 💫",
    "Senang main bareng! 💙",
    "Ada yang bisa aku ringkas? ⚡",
    "Energi penuh! 🌟",
  ];

  function isExtensionAlive() {
    try {
      return typeof chrome !== "undefined" && Boolean(chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function safeStorageGet(keys, cb) {
    if (!isExtensionAlive()) {
      removeFloating();
      return;
    }
    try {
      chrome.storage.local.get(keys, (res) => {
        if (chrome.runtime && chrome.runtime.lastError) return;
        cb(res || {});
      });
    } catch (_) {
      removeFloating();
    }
  }

  function safeStorageSet(obj) {
    if (!isExtensionAlive()) {
      removeFloating();
      return;
    }
    try {
      chrome.storage.local.set(obj);
    } catch (_) {
      removeFloating();
    }
  }

  function normalizePayload(raw) {
    if (!raw) return null;
    if (raw.user) {
      return {
        nickname: raw.user.robot_nickname || "Omni",
        settings: raw.user.settings || {},
        character: raw.active_character || null,
        skin: raw.active_skin || null,
        tierLabel: raw.user.tier_label || "Free",
      };
    }
    if (raw.character || raw.skin || raw.settings) {
      return {
        nickname: raw.nickname || (raw.settings && raw.settings.pet_nickname) || "Omni",
        settings: raw.settings || {},
        character: raw.character || raw.active_character || null,
        skin: raw.skin || raw.active_skin || null,
        tierLabel: raw.tierLabel || "Free",
      };
    }
    return null;
  }

  function setupLifecycleWatcher() {
    if (!isExtensionAlive()) {
      removeFloating();
      return;
    }
    try {
      lifecyclePort = chrome.runtime.connect({ name: "omnimind-lifecycle" });
      lifecyclePort.onDisconnect.addListener(() => {
        setTimeout(() => {
          if (!isExtensionAlive()) {
            removeFloating();
          } else if (isAlive) {
            setupLifecycleWatcher();
          }
        }, 250);
      });
    } catch (_) {
      removeFloating();
    }

    if (!watchdogTimer) {
      watchdogTimer = setInterval(() => {
        if (!isExtensionAlive()) removeFloating();
      }, 1200);
    }
  }

  function getThemeInfo(data) {
    const skin = data && data.skin;
    const ch = data && data.character;
    if (window.OmniPet3D && typeof window.OmniPet3D.resolveTheme === "function") {
      const t = window.OmniPet3D.resolveTheme(ch, skin);
      return {
        accent: t.accentHex,
        secondary: t.secondaryHex,
        isPremium: t.isPremium,
        preset: t.preset,
        ultimate: t.ultimate,
      };
    }
    return {
      accent: (skin && skin.accent_color) || "#38bdf8",
      secondary: "#818cf8",
      isPremium: Boolean(skin && (Number(skin.price || 0) > 0 || skin.is_limited)),
      preset: "free_classic",
      ultimate: { id: "omni_pulse", icon: "💫", name: "Omni Pulse Wave", banner: "💫 OMNI PULSE WAVE!" },
    };
  }

  function disposePet3D() {
    if (pet3d) {
      try {
        pet3d.dispose();
      } catch (_) {}
      pet3d = null;
    }
  }

  function removeFloating() {
    isAlive = false;
    disposePet3D();
    if (globalPointerMoveHandler) {
      window.removeEventListener("pointermove", globalPointerMoveHandler);
      globalPointerMoveHandler = null;
    }
    if (watchdogTimer) {
      clearInterval(watchdogTimer);
      watchdogTimer = null;
    }
    if (lifecyclePort) {
      try {
        lifecyclePort.disconnect();
      } catch (_) {}
      lifecyclePort = null;
    }
    if (hostEl) {
      hostEl.remove();
      hostEl = null;
      shadowRoot = null;
    }
    const stray = document.getElementById("omnimind-floating-pet-host");
    if (stray) stray.remove();
  }

  window.__OMNIMIND_PET_CLEANUP__ = removeFloating;

  function computeInitialPos(settings, stageSize) {
    lastStageSize = stageSize;
    const pad = 18;
    const maxX = Math.max(pad, window.innerWidth - stageSize - pad);
    const maxY = Math.max(pad, window.innerHeight - stageSize - 32);
    if (savedPosRatio && Number.isFinite(savedPosRatio.rx) && Number.isFinite(savedPosRatio.ry)) {
      return {
        x: Math.round(pad + Math.max(0, Math.min(1, savedPosRatio.rx)) * Math.max(0, maxX - pad)),
        y: Math.round(pad + Math.max(0, Math.min(1, savedPosRatio.ry)) * Math.max(0, maxY - pad)),
      };
    }
    const pos = (settings && settings.position) || "bottom-right";
    if (pos === "bottom-left") return { x: pad, y: maxY };
    if (pos === "top-right") return { x: maxX, y: pad };
    if (pos === "top-left") return { x: pad, y: pad };
    return { x: maxX, y: maxY };
  }

  function applySyncedPos() {
    if (!hostEl || !savedPosRatio) return;
    const { x, y } = computeInitialPos(currentRender && currentRender.settings, lastStageSize);
    hostEl.style.left = `${x}px`;
    hostEl.style.top = `${y}px`;
  }

  function buildFloating(rawPayload) {
    if (!isExtensionAlive()) {
      removeFloating();
      return;
    }
    const data = normalizePayload(rawPayload);
    if (!data || (data.settings && data.settings.floating_enabled === false)) {
      disposePet3D();
      if (hostEl) {
        hostEl.remove();
        hostEl = null;
        shadowRoot = null;
      }
      return;
    }

    currentRender = data;
    const baseSize = Number(data.settings.size || data.settings.pet_size || 98);
    const stageSize = Math.max(158, Math.min(224, Math.round(baseSize * 1.85)));
    const { accent, secondary, isPremium, preset, ultimate } = getThemeInfo(data);
    const nickname = data.nickname || "Omni";
    const skinName = (data.skin && data.skin.name) || "Omni Mini";
    const tierLabel = data.tierLabel || "Free";

    const { x: posX, y: posY } = computeInitialPos(data.settings, stageSize);

    if (!hostEl) {
      hostEl = document.createElement("div");
      hostEl.id = "omnimind-floating-pet-host";
      hostEl.style.position = "fixed";
      hostEl.style.zIndex = "2147483645";
      hostEl.style.left = `${posX}px`;
      hostEl.style.top = `${posY}px`;
      hostEl.style.userSelect = "none";
      hostEl.style.webkitUserSelect = "none";
      hostEl.style.webkitUserDrag = "none";
      hostEl.draggable = false;
      hostEl.style.touchAction = "none";
      document.documentElement.appendChild(hostEl);
      shadowRoot = hostEl.attachShadow({ mode: "open" });
    } else {
      hostEl.style.left = `${posX}px`;
      hostEl.style.top = `${posY}px`;
    }

    disposePet3D();

    // Soft, refined non-glaring mist (never screams neon blob on white pages!)
    const auraSoftOpacity = preset === "sakura_kitsune" ? "0.24" : "0.34";

    shadowRoot.innerHTML = `
      <style>
        :host {
          all: initial;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          --accent: ${accent};
          --secondary: ${secondary};
        }
        * {
          box-sizing: border-box;
          user-select: none;
          -webkit-user-select: none;
          -webkit-user-drag: none;
        }

        .om-anchor {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .om-orb-stage {
          position: relative;
          width: ${stageSize}px;
          height: ${stageSize}px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: grab;
          overflow: visible;
          transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .om-orb-stage:hover { transform: translateY(-2px); }
        .om-orb-stage.dragging { cursor: grabbing; transform: scale(1.07); }

        /* Refined Luxury Mist & Subtle Contrast Rim (ZERO for Free User) */
        .om-aura-mist {
          position: absolute;
          width: 82%;
          height: 82%;
          border-radius: 50%;
          background: radial-gradient(circle,
            rgba(15, 23, 42, 0.20) 0%,
            color-mix(in srgb, var(--accent) 32%, transparent) 46%,
            transparent 76%);
          filter: blur(14px);
          opacity: ${auraSoftOpacity};
          pointer-events: none;
          z-index: 0;
          animation: omMistBreathe 4.2s ease-in-out infinite;
        }
        .om-orb-stage.ult-active .om-aura-mist {
          opacity: 0.9;
          transform: scale(1.22);
          transition: all 0.35s ease;
        }
        @keyframes omMistBreathe {
          0%, 100% { transform: scale(0.95); }
          50%      { transform: scale(1.08); }
        }

        .om-ripple {
          position: absolute;
          width: 68%;
          height: 68%;
          border-radius: 50%;
          border: 2.5px solid var(--accent);
          opacity: 0;
          pointer-events: none;
          z-index: 1;
        }
        .om-ripple.active {
          animation: omSonar 0.72s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes omSonar {
          0%   { transform: scale(0.75); opacity: 0.95; }
          100% { transform: scale(1.68); opacity: 0; }
        }

        .om-canvas-host {
          position: relative;
          width: 100%;
          height: 100%;
          z-index: 2;
          pointer-events: none;
          /* Keep pure hardware WebGL rasterization (no CSS filter blur!) */
          image-rendering: -webkit-optimize-contrast;
        }

        /* Cinematic Ultimate Skill Banner / Speech Chirp */
        .om-chirp {
          position: absolute;
          bottom: calc(100% - 6px);
          left: 50%;
          transform: translateX(-50%) translateY(8px) scale(0.9);
          background: rgba(10, 15, 30, 0.94);
          color: #f8fafc;
          border: 1px solid color-mix(in srgb, var(--accent) 70%, rgba(255,255,255,0.22));
          border-radius: 999px;
          padding: 5px 13px;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
          pointer-events: none;
          opacity: 0;
          z-index: 6;
          box-shadow: 0 10px 24px rgba(2, 6, 23, 0.5);
          transition: opacity 0.22s ease, transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .om-chirp.show {
          opacity: 1;
          transform: translateX(-50%) translateY(0) scale(1);
        }
        .om-chirp.ultimate {
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.96), color-mix(in srgb, var(--accent) 42%, #0f172a));
          border: 1.5px solid var(--accent);
          color: #ffffff;
          letter-spacing: 0.4px;
          font-size: 11.5px;
          padding: 6px 15px;
          box-shadow: 0 0 22px color-mix(in srgb, var(--accent) 65%, transparent), 0 10px 26px rgba(2, 6, 23, 0.65);
        }

        /* Compact Control Bar: Name Pill + 1-Click Ultimate Skill Trigger */
        .om-pill-row {
          margin-top: -10px;
          position: relative;
          z-index: 4;
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .om-name-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          background: rgba(10, 15, 30, 0.9);
          color: #f8fafc;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.25px;
          padding: 4px 11px;
          border-radius: 999px;
          border: 1px solid ${
            isPremium
              ? "color-mix(in srgb, var(--accent) 65%, rgba(255,255,255,0.2))"
              : "rgba(255,255,255,0.18)"
          };
          box-shadow: 0 6px 16px rgba(2, 6, 23, 0.42);
          backdrop-filter: blur(8px);
          cursor: pointer;
        }
        .om-live-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--accent);
          box-shadow: 0 0 8px var(--accent);
        }

        .om-ult-mini-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 1px solid color-mix(in srgb, var(--accent) 80%, white);
          background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--secondary) 75%, #0f172a));
          color: #ffffff;
          font-size: 12px;
          line-height: 1;
          cursor: pointer;
          box-shadow: 0 4px 14px color-mix(in srgb, var(--accent) 55%, transparent);
          transition: transform 0.18s ease, box-shadow 0.18s ease;
        }
        .om-ult-mini-btn:hover {
          transform: scale(1.16) rotate(10deg);
          box-shadow: 0 0 18px var(--accent);
        }
        .om-ult-mini-btn:active {
          transform: scale(0.92);
        }

        /* ===== LUXURY AI COMMAND HUD ===== */
        .om-hud {
          position: absolute;
          bottom: calc(100% + 6px);
          right: 0;
          width: 324px;
          background: linear-gradient(155deg, rgba(11, 16, 30, 0.96), rgba(18, 25, 46, 0.94));
          border: 1px solid color-mix(in srgb, var(--accent) 45%, rgba(255,255,255,0.16));
          border-radius: 20px;
          box-shadow: 0 24px 54px rgba(2, 6, 23, 0.65),
                      0 0 28px color-mix(in srgb, var(--accent) 22%, transparent);
          backdrop-filter: blur(20px);
          color: #f8fafc;
          overflow: hidden;
          opacity: 0;
          transform: translateY(12px) scale(0.94);
          pointer-events: none;
          transition: opacity 0.24s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
          z-index: 10;
        }
        .om-hud.open {
          opacity: 1;
          transform: translateY(0) scale(1);
          pointer-events: auto;
        }
        .om-hud.flip-down { bottom: auto; top: calc(100% + 10px); }
        .om-hud.flip-right { right: auto; left: 0; }

        .om-hud-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 14px;
          border-bottom: 1px solid rgba(255,255,255,0.08);
          background: linear-gradient(90deg, color-mix(in srgb, var(--accent) 18%, transparent), transparent);
        }
        .om-hud-title { font-size: 13px; font-weight: 800; color: #fff; }
        .om-hud-sub { font-size: 10.5px; color: #94a3b8; margin-top: 1px; }
        .om-hud-close {
          background: rgba(255,255,255,0.08);
          border: none;
          color: #cbd5e1;
          width: 26px;
          height: 26px;
          border-radius: 50%;
          cursor: pointer;
          font-size: 13px;
          display: grid;
          place-items: center;
        }
        .om-hud-close:hover { background: rgba(255,255,255,0.18); color: #fff; }

        .om-hud-body {
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          gap: 9px;
        }

        /* Signature Ultimate Button inside HUD */
        .om-ult-btn {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 9px 12px;
          border-radius: 12px;
          border: 1px solid color-mix(in srgb, var(--accent) 75%, white);
          background: linear-gradient(135deg,
            color-mix(in srgb, var(--accent) 34%, rgba(15,23,42,0.92)),
            color-mix(in srgb, var(--secondary) 24%, rgba(15,23,42,0.92)));
          color: #ffffff;
          font-size: 11.5px;
          font-weight: 800;
          cursor: pointer;
          box-shadow: 0 6px 18px color-mix(in srgb, var(--accent) 28%, transparent);
          transition: transform 0.16s ease, box-shadow 0.2s ease;
        }
        .om-ult-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 8px 22px color-mix(in srgb, var(--accent) 48%, transparent);
        }
        .om-ult-tag {
          font-size: 9.5px;
          padding: 2px 7px;
          border-radius: 999px;
          background: rgba(255,255,255,0.18);
          letter-spacing: 0.5px;
        }

        .om-quick-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 7px;
        }
        .om-cmd-btn {
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.1);
          color: #e2e8f0;
          border-radius: 11px;
          padding: 8px 9px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          text-align: left;
          transition: all 0.18s ease;
        }
        .om-cmd-btn:hover {
          background: color-mix(in srgb, var(--accent) 22%, rgba(255,255,255,0.08));
          border-color: var(--accent);
          color: #fff;
          transform: translateY(-1px);
        }

        .om-mood-bar { display: flex; gap: 5px; }
        .om-mood-btn {
          flex: 1;
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.09);
          color: #cbd5e1;
          border-radius: 8px;
          padding: 5px 4px;
          font-size: 10.5px;
          font-weight: 600;
          cursor: pointer;
        }
        .om-mood-btn:hover { border-color: var(--accent); color: #fff; }

        .om-reply {
          background: rgba(2, 6, 23, 0.55);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 12px;
          padding: 9px 11px;
          font-size: 11.5px;
          line-height: 1.5;
          color: #e2e8f0;
          max-height: 140px;
          overflow-y: auto;
          user-select: text;
          -webkit-user-select: text;
          white-space: pre-wrap;
        }
        .om-form { display: flex; gap: 6px; }
        .om-input {
          flex: 1;
          background: rgba(2, 6, 23, 0.65);
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 10px;
          padding: 8px 10px;
          color: #fff;
          font-size: 11.5px;
          outline: none;
          user-select: text;
          -webkit-user-select: text;
        }
        .om-input:focus { border-color: var(--accent); }
        .om-send {
          background: linear-gradient(135deg, var(--accent), var(--secondary));
          border: none;
          color: #090d16;
          font-weight: 800;
          font-size: 11.5px;
          padding: 0 12px;
          border-radius: 10px;
          cursor: pointer;
        }
        .om-hud-foot {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 14px 10px;
          border-top: 1px solid rgba(255,255,255,0.07);
          font-size: 10.5px;
          color: #94a3b8;
        }
        .om-link-btn {
          background: none;
          border: none;
          color: var(--accent);
          font-size: 10.5px;
          font-weight: 700;
          cursor: pointer;
          padding: 0;
        }
      </style>

      <div class="om-anchor">
        <div class="om-hud" id="omHud">
          <div class="om-hud-head">
            <div>
              <div class="om-hud-title">${nickname} • 3D HD Companion</div>
              <div class="om-hud-sub">${skinName} (${tierLabel})</div>
            </div>
            <button class="om-hud-close" id="omCloseHud">✕</button>
          </div>
          <div class="om-hud-body">
            <button class="om-ult-btn" id="omUltHudBtn">
              <span>${ultimate.icon} ${ultimate.name}</span>
              <span class="om-ult-tag">ULTIMATE</span>
            </button>
            <div class="om-quick-grid">
              <button class="om-cmd-btn" data-cmd="ringkas">📄 Ringkas Halaman</button>
              <button class="om-cmd-btn" data-cmd="poin">✅ Poin Aksi</button>
              <button class="om-cmd-btn" data-cmd="jelaskan">💡 Jelaskan Konteks</button>
              <button class="om-cmd-btn" data-cmd="elus">💖 Elus Robot</button>
            </div>
            <div class="om-mood-bar">
              <button class="om-mood-btn" data-mood="idle">😊 Idle</button>
              <button class="om-mood-btn" data-mood="happy">🤩 Happy</button>
              <button class="om-mood-btn" data-mood="thinking">🤔 Think</button>
              <button class="om-mood-btn" data-mood="sleeping">😴 Sleep</button>
            </div>
            <div class="om-reply" id="omReply">Halo! Aku ${nickname} versi 3D HD. Tekan tombol ${ultimate.icon} untuk mengeluarkan jurus Ultimate, atau pilih perintah AI di atas!</div>
            <form class="om-form" id="omForm">
              <input class="om-input" id="omInput" placeholder="Tanya atau beri perintah ke Omni..." autocomplete="off" />
              <button class="om-send" type="submit">Kirim</button>
            </form>
          </div>
          <div class="om-hud-foot">
            <button class="om-link-btn" id="omOpenDesktop">🖥️ Mode Desktop</button>
            <button class="om-link-btn" id="omOpenDash">Buka Dashboard ↗</button>
          </div>
        </div>

        <div class="om-chirp" id="omChirp"></div>

        <div class="om-orb-stage" id="omOrbStage" draggable="false">
          ${isPremium ? '<div class="om-aura-mist"></div>' : ""}
          <div class="om-ripple" id="omRipple"></div>
          <div class="om-canvas-host" id="omCanvasHost"></div>
        </div>

        <div class="om-pill-row">
          <div class="om-name-pill" id="omNamePill">
            <span class="om-live-dot"></span>
            <span>${nickname}</span>
          </div>
          <button class="om-ult-mini-btn" id="omUltMiniBtn" aria-label="Ultimate">${ultimate.icon}</button>
        </div>
      </div>
    `;

    const orbStage = shadowRoot.getElementById("omOrbStage");
    const canvasHost = shadowRoot.getElementById("omCanvasHost");
    const namePill = shadowRoot.getElementById("omNamePill");
    const ultMiniBtn = shadowRoot.getElementById("omUltMiniBtn");
    const ultHudBtn = shadowRoot.getElementById("omUltHudBtn");
    const ripple = shadowRoot.getElementById("omRipple");
    const chirpEl = shadowRoot.getElementById("omChirp");
    const hud = shadowRoot.getElementById("omHud");
    const replyEl = shadowRoot.getElementById("omReply");
    const formEl = shadowRoot.getElementById("omForm");
    const inputEl = shadowRoot.getElementById("omInput");

    let hibernateTimer = null;

    function mountPetWebGL() {
      if (pet3d || !isAlive || document.hidden) return;
      if (window.OmniPet3D && window.THREE) {
        try {
          pet3d = window.OmniPet3D.create(canvasHost, {
            width: stageSize,
            height: stageSize,
            character: data.character,
            skin: data.skin,
            mood: "idle",
          });
        } catch (_) {
          pet3d = null;
        }
      }
    }

    // Smart Multi-Tab WebGL Lifecycle: only hold GPU/WebGL on the visible active tab!
    if (!document.hidden) {
      mountPetWebGL();
    }

    if (window.__omniVisHandler) {
      document.removeEventListener("visibilitychange", window.__omniVisHandler);
    }
    window.__omniVisHandler = () => {
      if (!isAlive) return;
      if (document.hidden) {
        if (hibernateTimer) clearTimeout(hibernateTimer);
        hibernateTimer = setTimeout(() => {
          if (document.hidden && pet3d) {
            disposePet3D();
            if (canvasHost) canvasHost.innerHTML = "";
          }
        }, 3500);
      } else {
        if (hibernateTimer) {
          clearTimeout(hibernateTimer);
          hibernateTimer = null;
        }
        if (!pet3d) mountPetWebGL();
      }
    };
    document.addEventListener("visibilitychange", window.__omniVisHandler);

    if (!pet3d && window.OmniMindRenderer) {
      window.OmniMindRenderer.renderInto(canvasHost, data.character, data.skin, {
        size: Math.round(stageSize * 0.78),
        animation: "idle",
      });
    }

    let chirpTimer = null;
    function showChirp(text, isUltimate = false) {
      chirpEl.textContent = text;
      chirpEl.classList.toggle("ultimate", Boolean(isUltimate));
      chirpEl.classList.add("show");
      if (chirpTimer) clearTimeout(chirpTimer);
      chirpTimer = setTimeout(() => {
        chirpEl.classList.remove("show");
        chirpEl.classList.remove("ultimate");
      }, isUltimate ? 3100 : 2000);
    }

    function triggerSonar() {
      ripple.classList.remove("active");
      void ripple.offsetWidth;
      ripple.classList.add("active");
    }

    function unleashUltimate() {
      triggerSonar();
      orbStage.classList.add("ult-active");
      setTimeout(() => orbStage.classList.remove("ult-active"), 3200);
      const info = pet3d && pet3d.triggerUltimate ? pet3d.triggerUltimate() : ultimate;
      showChirp(info.banner || `${info.icon} ${info.name}!`, true);
      if (window.OmniUltimateFX && hostEl) {
        const rect = orbStage.getBoundingClientRect();
        window.OmniUltimateFX.trigger(
          info.id,
          rect.left + rect.width / 2,
          rect.top + rect.height / 2
        );
      }
    }

    ultMiniBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      unleashUltimate();
    });

    ultHudBtn.addEventListener("click", () => {
      toggleHud(false);
      unleashUltimate();
    });

    function positionHud() {
      const rect = hostEl.getBoundingClientRect();
      hud.classList.toggle("flip-down", rect.top < 380);
      hud.classList.toggle("flip-right", rect.right < 350);
    }

    function toggleHud(force) {
      hudOpen = typeof force === "boolean" ? force : !hudOpen;
      if (hudOpen) {
        positionHud();
        hud.classList.add("open");
        if (pet3d) pet3d.setHovered(true);
      } else {
        hud.classList.remove("open");
      }
    }

    if (globalPointerMoveHandler) {
      window.removeEventListener("pointermove", globalPointerMoveHandler);
    }
    let cursorInRange = false;
    globalPointerMoveHandler = (e) => {
      if (!pet3d || !hostEl || !isAlive) return;
      const rect = hostEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.44;
      const rawDx = e.clientX - cx;
      const rawDy = e.clientY - cy;
      const dist = Math.hypot(rawDx, rawDy);
      const trackRadius = Math.max(stageSize * 0.9, 125);
      if (dist <= trackRadius) {
        cursorInRange = true;
        const dx = rawDx / trackRadius;
        const dy = -rawDy / trackRadius;
        pet3d.setCursorTarget(dx, dy);
      } else if (cursorInRange) {
        cursorInRange = false;
        pet3d.setCursorTarget(0, 0);
      }
    };
    window.addEventListener("pointermove", globalPointerMoveHandler, { passive: true });

    // Petting / Elus-elus detector
    let petRubCount = 0;
    let lastRubX = 0;
    let lastRubDir = 0;
    let lastRubReset = 0;
    let dragging = false;

    orbStage.addEventListener("pointerenter", () => {
      if (pet3d) pet3d.setHovered(true);
    });
    orbStage.addEventListener("pointerleave", () => {
      if (pet3d) pet3d.setHovered(false);
      petRubCount = 0;
    });
    orbStage.addEventListener("pointermove", (e) => {
      if (dragging) return;
      const now = performance.now();
      if (now - lastRubReset > 1200) petRubCount = 0;
      const dx = e.clientX - lastRubX;
      if (Math.abs(dx) > 6) {
        const dir = dx > 0 ? 1 : -1;
        if (lastRubDir !== 0 && dir !== lastRubDir) {
          petRubCount++;
          lastRubReset = now;
          if (petRubCount >= 4) {
            petRubCount = 0;
            triggerSonar();
            if (pet3d) pet3d.triggerHappy(false);
            if (window.OmniUltimateFX) window.OmniUltimateFX.playSoftChirpSFX();
            showChirp(PET_CHIRPS[Math.floor(Math.random() * PET_CHIRPS.length)]);
          }
        }
        lastRubDir = dir;
        lastRubX = e.clientX;
      }
    });

    orbStage.addEventListener("dragstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    });

    let moved = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;
    let prevClientX = 0;
    let prevClientY = 0;

    orbStage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      prevClientX = e.clientX;
      prevClientY = e.clientY;
      const rect = hostEl.getBoundingClientRect();
      origLeft = rect.left;
      origTop = rect.top;
      orbStage.classList.add("dragging");
      try {
        orbStage.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    orbStage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;

      const vx = (e.clientX - prevClientX) / 14;
      const vy = (e.clientY - prevClientY) / 14;
      prevClientX = e.clientX;
      prevClientY = e.clientY;
      if (pet3d) pet3d.setDragVelocity(vx, vy, true);

      const maxX = Math.max(8, window.innerWidth - stageSize - 8);
      const maxY = Math.max(8, window.innerHeight - stageSize - 16);
      const nextX = Math.max(8, Math.min(maxX, origLeft + dx));
      const nextY = Math.max(8, Math.min(maxY, origTop + dy));
      hostEl.style.left = `${nextX}px`;
      hostEl.style.top = `${nextY}px`;
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      orbStage.classList.remove("dragging");
      if (pet3d) pet3d.setDragVelocity(0, 0, false);
      try {
        orbStage.releasePointerCapture(e.pointerId);
      } catch (_) {}

      if (moved) {
        const rect = hostEl.getBoundingClientRect();
        const pad = 18;
        const maxX = Math.max(pad + 1, window.innerWidth - stageSize - pad);
        const maxY = Math.max(pad + 1, window.innerHeight - stageSize - 32);
        savedPosRatio = {
          rx: Math.max(0, Math.min(1, (rect.left - pad) / (maxX - pad))),
          ry: Math.max(0, Math.min(1, (rect.top - pad) / (maxY - pad))),
        };
        safeStorageSet({ omnimindPetPosition: savedPosRatio });
        positionHud();
      } else {
        triggerSonar();
        toggleHud();
      }
    }

    orbStage.addEventListener("pointerup", endDrag);
    orbStage.addEventListener("pointercancel", endDrag);

    orbStage.addEventListener("dblclick", (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerSonar();
      if (pet3d) pet3d.triggerHappy(true);
      showChirp("Wuuush! Putar 360° ✨");
    });

    namePill.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerSonar();
      toggleHud();
    });

    shadowRoot.getElementById("omCloseHud").addEventListener("click", () => toggleHud(false));
    shadowRoot.getElementById("omOpenDesktop").addEventListener("click", () => {
      if (!isExtensionAlive()) return removeFloating();
      chrome.runtime.sendMessage({ type: "OMNIMIND_OPEN_DESKTOP_MODE" });
    });
    shadowRoot.getElementById("omOpenDash").addEventListener("click", () => {
      if (!isExtensionAlive()) return removeFloating();
      chrome.runtime.sendMessage({ type: "OMNIMIND_OPEN_DASHBOARD" });
    });

    shadowRoot.querySelectorAll(".om-mood-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.dataset.mood;
        if (pet3d) pet3d.setMood(m);
        if (m === "happy") showChirp("Yeay! Senang banget! 🤩");
        else if (m === "sleeping") showChirp("Zzz... istirahat dulu 😴");
        else if (m === "thinking") showChirp("Hmm, lagi mikir keras... 🤔");
        else showChirp("Siap sedia! ✨");
      });
    });

    async function runAiCommand(promptText) {
      if (!isExtensionAlive()) return removeFloating();
      replyEl.textContent = "⏳ Omni sedang menganalisis...";
      if (pet3d) pet3d.setMood("thinking");
      try {
        const res = await new Promise((resolve) => {
          chrome.runtime.sendMessage(
            { type: "OMNIMIND_AI_COMMAND", prompt: promptText },
            (r) => resolve(r || { ok: false, error: "Tidak ada respons dari worker." })
          );
        });
        if (res.ok && res.data && res.data.reply) {
          replyEl.textContent = res.data.reply;
          if (pet3d) pet3d.triggerHappy(false);
        } else {
          replyEl.textContent = `⚠️ ${res.error || "Gagal terhubung ke backend OmniMind."}`;
          if (pet3d) pet3d.setMood("idle");
        }
      } catch (err) {
        replyEl.textContent = `⚠️ ${err.message || "Koneksi terputus."}`;
        if (pet3d) pet3d.setMood("idle");
      }
    }

    function getPageSnippet() {
      const title = document.title || location.hostname;
      const bodyText = (document.body && document.body.innerText ? document.body.innerText : "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1200);
      return `Judul: ${title}\nKonten: ${bodyText}`;
    }

    shadowRoot.querySelectorAll(".om-cmd-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cmd = btn.dataset.cmd;
        if (cmd === "elus") {
          triggerSonar();
          if (pet3d) pet3d.triggerHappy(true);
          showChirp(PET_CHIRPS[Math.floor(Math.random() * PET_CHIRPS.length)]);
          replyEl.textContent = `💖 ${nickname} senang banget dielus! Ekspresinya langsung ceria dan berputar 360°.`;
          return;
        }
        const ctx = getPageSnippet();
        if (cmd === "ringkas") runAiCommand(`[RINGKAS_HALAMAN]\n${ctx}`);
        else if (cmd === "poin") runAiCommand(`[POIN_AKSI]\n${ctx}`);
        else if (cmd === "jelaskan") runAiCommand(`[JELASKAN]\n${ctx}`);
      });
    });

    formEl.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = inputEl.value.trim();
      if (!q) return;
      inputEl.value = "";
      runAiCommand(q);
    });
  }

  if (isExtensionAlive()) {
    setupLifecycleWatcher();

    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg) return;
      if (msg.type === "OMNIMIND_SYNC_PET" && (msg.bundle || msg.state)) {
        buildFloating(msg.bundle || msg.state);
      }
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if (changes.omnimindPetPosition && changes.omnimindPetPosition.newValue) {
        savedPosRatio = changes.omnimindPetPosition.newValue;
        applySyncedPos();
      }
      if (changes.cachedPetRender) {
        buildFloating(changes.cachedPetRender.newValue);
      }
    });

    window.addEventListener("resize", () => applySyncedPos(), { passive: true });

    safeStorageGet(["cachedPetRender", "omnimindPetPosition"], (res) => {
      if (res.omnimindPetPosition) {
        savedPosRatio = res.omnimindPetPosition;
      }
      if (res.cachedPetRender) {
        buildFloating(res.cachedPetRender);
      }
    });
  }
})();
