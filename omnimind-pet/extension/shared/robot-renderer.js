/**
 * OmniMind Free-Floating 3D Transparent Robot Renderer (v3.0)
 * - ZERO circular crop: robots & majestic 3D wings float 100% freely on transparent RGBA cutouts!
 * - Free User / Classic Free Skin: clean minimalist 3D robot, ZERO aura
 * - Premium / Paid / Limited Skin: vivid silhouette-hugging luminous aura (pops on both light & dark pages!)
 * - Silky-smooth sinusoidal 60fps animations (zero stiff/jerky keyframes)
 * - Strict draggable="false" & pointer-events:none on images
 */
(function (global) {
  let uidCounter = 0;

  const PRESET_3D_MAP = {
    skin_omni_classic: "omni_classic.webp",
    "omni-classic-minimal": "omni_classic.webp",
    skin_omni_emerald_hoodie: "emerald_hoodie.webp",
    "omni-emerald-hoodie": "emerald_hoodie.webp",
    skin_omni_midnight_gold: "midnight_gold.webp",
    "omni-midnight-gold": "midnight_gold.webp",
    skin_nova_quantum: "nova_quantum.webp",
    "nova-quantum-violet": "nova_quantum.webp",
    skin_kitsune_sakura_ltd: "sakura_kitsune.webp",
    "kitsune-sakura-limited-2026": "sakura_kitsune.webp",
    char_omni_mini: "omni_classic.webp",
    char_nova_mecha: "nova_quantum.webp",
    char_aether_kitsune: "sakura_kitsune.webp",
  };

  const CSS_TEXT = `
    .omni-robot-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      -webkit-user-select: none;
      -webkit-user-drag: none;
      perspective: 900px;
      overflow: visible;
    }
    .omni-free-body {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      transform-style: preserve-3d;
      will-change: transform, filter;
      pointer-events: none;
      overflow: visible;
    }
    .omni-3d-cutout {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
      user-select: none;
      -webkit-user-select: none;
      -webkit-user-drag: none;
      pointer-events: none;
    }
    .omni-premium-glow {
      animation: omni-aura-breathe 3.2s ease-in-out infinite;
    }
    @keyframes omni-aura-breathe {
      0%, 100% {
        filter:
          drop-shadow(0 0 6px var(--aura-color, #38BDF8))
          drop-shadow(0 0 18px var(--aura-soft, rgba(56,189,248,0.75)))
          drop-shadow(0 10px 14px rgba(2, 6, 23, 0.35));
      }
      50% {
        filter:
          drop-shadow(0 0 12px var(--aura-color, #38BDF8))
          drop-shadow(0 0 28px var(--aura-soft, rgba(56,189,248,0.95)))
          drop-shadow(0 14px 18px rgba(2, 6, 23, 0.25));
      }
    }
    .omni-free-shadow {
      filter: drop-shadow(0 10px 14px rgba(15, 23, 42, 0.24));
    }

    .omni-exp-pill {
      position: absolute;
      top: 0;
      right: 0;
      font-size: 12px;
      line-height: 1;
      padding: 4px 6px;
      border-radius: 999px;
      background: rgba(9, 14, 28, 0.9);
      border: 1px solid rgba(255, 255, 255, 0.22);
      color: #f8fafc;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
      pointer-events: none;
      animation: omni-pill-float 2.2s ease-in-out infinite;
    }
    @keyframes omni-pill-float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-4px); }
    }

    /* SILKY-SMOOTH SINUSOIDAL 60FPS ANIMATIONS (ZERO STIFFNESS) */
    .omni-anim-idle .omni-motion-target,
    .omni-anim-levitate .omni-motion-target {
      animation: omni-silk-float 4.2s cubic-bezier(0.45, 0, 0.55, 1) infinite;
    }
    .omni-anim-happy .omni-motion-target {
      animation: omni-silk-happy 1.4s cubic-bezier(0.45, 0, 0.55, 1) infinite;
    }
    .omni-anim-thinking .omni-motion-target {
      animation: omni-silk-think 2.8s cubic-bezier(0.45, 0, 0.55, 1) infinite;
    }
    .omni-anim-sleeping .omni-motion-target {
      animation: omni-silk-sleep 4.6s cubic-bezier(0.45, 0, 0.55, 1) infinite;
      opacity: 0.9;
    }
    .omni-anim-dance .omni-motion-target {
      animation: omni-silk-dance 1.8s cubic-bezier(0.45, 0, 0.55, 1) infinite;
    }
    .omni-anim-peek .omni-motion-target {
      animation: omni-silk-peek 2.2s cubic-bezier(0.45, 0, 0.55, 1) infinite;
    }
    .omni-anim-sparkle_spin .omni-motion-target,
    .omni-anim-hologram_pulse .omni-motion-target {
      animation: omni-silk-spin 2.2s cubic-bezier(0.37, 0, 0.63, 1) infinite;
    }

    /* Organic floating + subtle wing-breathing scale */
    @keyframes omni-silk-float {
      0%, 100% { transform: translate3d(0, 0px, 0) rotate(0deg) scale(1, 1); }
      25% { transform: translate3d(0, -5px, 0) rotate(-1.6deg) scale(1.025, 0.99); }
      50% { transform: translate3d(0, -8px, 0) rotate(0deg) scale(1, 1.015); }
      75% { transform: translate3d(0, -4px, 0) rotate(1.6deg) scale(1.02, 0.995); }
    }
    @keyframes omni-silk-happy {
      0%, 100% { transform: translate3d(0, 0px, 0) scale(1, 1) rotate(0deg); }
      35% { transform: translate3d(0, -10px, 0) scale(1.04, 1.04) rotate(-3.5deg); }
      70% { transform: translate3d(0, -6px, 0) scale(1.02, 1.02) rotate(3.5deg); }
    }
    @keyframes omni-silk-think {
      0%, 100% { transform: translate3d(0, 0px, 0) rotate(0deg); }
      30% { transform: translate3d(-2px, -4px, 0) rotate(-5deg); }
      70% { transform: translate3d(2px, -4px, 0) rotate(5deg); }
    }
    @keyframes omni-silk-sleep {
      0%, 100% { transform: translate3d(0, 2px, 0) scale(1, 0.98) rotate(-2deg); }
      50% { transform: translate3d(0, 6px, 0) scale(1.02, 0.95) rotate(-3.5deg); }
    }
    @keyframes omni-silk-dance {
      0%, 100% { transform: translate3d(0, 0px, 0) rotate(0deg) scale(1); }
      25% { transform: translate3d(-4px, -7px, 0) rotate(-6deg) scale(1.04); }
      50% { transform: translate3d(0, -2px, 0) rotate(0deg) scale(0.98); }
      75% { transform: translate3d(4px, -7px, 0) rotate(6deg) scale(1.04); }
    }
    @keyframes omni-silk-peek {
      0%, 100% { transform: translate3d(0, 0px, 0) scale(1) rotate(0deg); }
      45% { transform: translate3d(0, -6px, 0) scale(1.07) rotate(-4deg); }
      75% { transform: translate3d(0, -4px, 0) scale(1.05) rotate(3deg); }
    }
    @keyframes omni-silk-spin {
      0% { transform: translate3d(0, 0px, 0) rotateY(0deg) scale(1); }
      50% { transform: translate3d(0, -9px, 0) rotateY(180deg) scale(1.06); }
      100% { transform: translate3d(0, 0px, 0) rotateY(360deg) scale(1); }
    }
  `;

  function ensureStyles(root = document) {
    const target = root instanceof ShadowRoot ? root : root.head || root.documentElement;
    if (!target || target.querySelector("#omni-robot-renderer-css")) return;
    const style = document.createElement("style");
    style.id = "omni-robot-renderer-css";
    style.textContent = CSS_TEXT;
    target.appendChild(style);
  }

  function isPremiumSkin(skin) {
    if (!skin) return false;
    if (skin.is_free === true) return false;
    if (skin.id === "skin_omni_classic" || skin.slug === "omni-classic-minimal") return false;
    return true;
  }

  function resolvePreset3DUrl(character, skin, apiBase) {
    const key =
      (skin && (PRESET_3D_MAP[skin.id] || PRESET_3D_MAP[skin.slug])) ||
      (character && (PRESET_3D_MAP[character.id] || PRESET_3D_MAP[character.slug])) ||
      (!character && !skin ? "omni_classic.webp" : null);

    if (!key) return null;

    if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getURL === "function") {
      try {
        return chrome.runtime.getURL(`assets/robots/${key}`);
      } catch (_) {}
    }
    return `${apiBase}/assets/uploads/presets/${key}`;
  }

  function expressionBadge(expression) {
    if (expression === "thinking") return `<span class="omni-exp-pill">💭</span>`;
    if (expression === "sleepy") return `<span class="omni-exp-pill">💤</span>`;
    if (expression === "excited" || expression === "happy") return `<span class="omni-exp-pill">✨</span>`;
    if (expression === "love") return `<span class="omni-exp-pill">💖</span>`;
    return "";
  }

  function buildSVG(character, skin, options = {}) {
    uidCounter += 1;
    const pfx = `o3d_${uidCounter}`;
    const shape = (character && character.shape_config) || {};
    const vis = (skin && skin.visual_config) || {};

    const primary = vis.primary_color || shape.primary_color || "#F8FAFC";
    const secondary = vis.secondary_color || shape.secondary_color || "#CBD5E1";
    const accent = vis.accent_color || shape.accent_color || "#38BDF8";
    const visor = vis.visor_color || shape.visor_color || "#020617";
    const expression = options.expression || "neutral";
    const animation = options.animation || "idle";
    const size = options.size || 104;
    const apiBase = options.apiBase || "http://127.0.0.1:8765";
    const hasAura = isPremiumSkin(skin);

    const glowClass = hasAura ? "omni-premium-glow" : "omni-free-shadow";
    const auraVars = `--aura-color:${accent};--aura-soft:${accent}cc;`;

    // 1. Custom uploaded asset from Admin Character Studio
    const customAssetUrl = vis.custom_asset_url || (character && character.asset_url) || "";
    if (customAssetUrl && !options.forceVector) {
      const fullUrl = customAssetUrl.startsWith("http") ? customAssetUrl : `${apiBase}${customAssetUrl}`;
      return `
        <div class="omni-robot-wrap omni-anim-${animation}" style="width:${size}px;height:${size}px;${auraVars}">
          <div class="omni-free-body omni-motion-target">
            <img src="${fullUrl}" alt="OmniMind Robot" class="omni-3d-cutout ${glowClass}" style="width:100%;height:100%;object-fit:contain;display:block;" draggable="false" />
          </div>
          ${expressionBadge(expression)}
        </div>
      `;
    }

    // 2. True Transparent RGBA 3D Studio-Rendered Mascots (Wings float 100% freely!)
    if (!options.forceVector) {
      const presetUrl = resolvePreset3DUrl(character, skin, apiBase);
      if (presetUrl) {
        return `
          <div class="omni-robot-wrap omni-anim-${animation}" style="width:${size}px;height:${size}px;${auraVars}">
            <div class="omni-free-body omni-motion-target">
              <img src="${presetUrl}" alt="OmniMind 3D Companion" class="omni-3d-cutout ${glowClass}" style="width:100%;height:100%;object-fit:contain;display:block;" draggable="false" />
            </div>
            ${expressionBadge(expression)}
          </div>
        `;
      }
    }

    // 3. Dynamic Procedural SVG Fallback for Custom Admin Studio creations
    const headShape = shape.head_shape || "rounded_pill";
    const headMain =
      headShape === "hex_visor"
        ? `<polygon points="28,28 92,28 101,52 92,75 28,75 19,52" fill="url(#${pfx}_shell)" stroke="${accent}" stroke-opacity="0.5" stroke-width="2.2"/>`
        : `<rect x="23" y="25" width="74" height="50" rx="24" fill="url(#${pfx}_shell)" stroke="${accent}" stroke-opacity="0.5" stroke-width="2.2"/>`;

    return `
      <div class="omni-robot-wrap omni-anim-${animation}" style="width:${size}px;height:${size}px;${auraVars}">
        <svg class="omni-3d-cutout omni-motion-target ${glowClass}" viewBox="0 0 120 124" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="${pfx}_shell" cx="32%" cy="22%" r="78%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
              <stop offset="30%" stop-color="${primary}"/>
              <stop offset="88%" stop-color="${secondary}"/>
              <stop offset="100%" stop-color="#0F172A" stop-opacity="0.5"/>
            </radialGradient>
            <linearGradient id="${pfx}_visor" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#1E293B"/>
              <stop offset="50%" stop-color="${visor}"/>
              <stop offset="100%" stop-color="#020617"/>
            </linearGradient>
          </defs>
          <circle cx="60" cy="12" r="5.5" fill="${accent}"/>
          <rect x="37" y="77" width="46" height="29" rx="15" fill="url(#${pfx}_shell)"/>
          <circle cx="60" cy="91" r="4.5" fill="${accent}"/>
          ${headMain}
          <rect x="32" y="36" width="56" height="31" rx="14" fill="url(#${pfx}_visor)"/>
          <circle cx="46" cy="52" r="5.2" fill="${accent}"/>
          <circle cx="74" cy="52" r="5.2" fill="${accent}"/>
        </svg>
      </div>
    `;
  }

  function renderInto(container, character, skin, options = {}) {
    if (!container) return;
    const rootNode = container.getRootNode ? container.getRootNode() : document;
    const isShadow = typeof ShadowRoot !== "undefined" && rootNode instanceof ShadowRoot;
    ensureStyles(isShadow ? rootNode : document);
    container.innerHTML = buildSVG(character, skin, options);
  }

  global.OmniMindRenderer = {
    ensureStyles,
    isPremiumSkin,
    buildSVG,
    renderInto,
  };
})(typeof window !== "undefined" ? window : self);
