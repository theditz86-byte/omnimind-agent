/**
 * OmniMind Pet — HD 3D Living Pet & Signature Ultimate Engine v5.0 (Three.js WebGL)
 * - Crisp HD rendering with high-contrast PBR materials (stands out vividly on white pages!)
 * - Realistic notched 3D falling & fluttering sakura petals for Sakura Kitsune
 * - Tailored 3D atmospheric particles per premium skin (ZERO passive aura for Free User)
 * - ZERO lines obstructing the robot face (all rings strictly behind robot)
 * - Signature Cinematic 3D Ultimate Skill per skin via triggerUltimate():
 *     * Sakura Kitsune   -> 🌸 Senbon Sakura Storm
 *     * Midnight Gold    -> ✨ Seraphim Solar Judgment
 *     * Nova Quantum     -> ⚡ Quantum Overdrive
 *     * Emerald Hoodie   -> 👑 Royal Emerald Tempest
 *     * Free Omni Mini   -> 💫 Omni Pulse Wave
 */
(function () {
  if (window.OmniPet3D) return;

  function hexToInt(hex, fallback = 0x38bdf8) {
    if (typeof hex === "number") return hex;
    if (!hex || typeof hex !== "string") return fallback;
    const clean = hex.trim().replace("#", "");
    if (/^[0-9a-fA-F]{6}$/.test(clean)) return parseInt(clean, 16);
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return parseInt(
        clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2],
        16
      );
    }
    return fallback;
  }

  function hasPremiumAura(skin) {
    if (!skin) return false;
    const slug = (skin.slug || "").toLowerCase();
    if (slug.includes("classic") || slug === "omni-mini") return false;
    if (Number(skin.price || 0) > 0) return true;
    if (skin.is_limited) return true;
    if (skin.aura_effect && skin.aura_effect !== "none") return true;
    return false;
  }

  function resolveTheme(character, skin) {
    const slug = ((skin && skin.slug) || (character && character.slug) || "").toLowerCase();
    const isPremium = hasPremiumAura(skin);

    if (slug.includes("midnight") || slug.includes("gold") || slug.includes("obsidian")) {
      return {
        preset: "midnight_gold",
        isPremium: true,
        bodyColor: 0x131828,
        bodyMetalness: 0.78,
        bodyRoughness: 0.18,
        trimColor: 0xf5c84c,
        accentColor: 0xfbbf24,
        accentHex: "#fbbf24",
        secondaryHex: "#f59e0b",
        eyeColor: "#fde047",
        wingStyle: "seraphim",
        accessory: "halo",
        hasTails: false,
        permanentBlush: 0,
        ultimate: {
          id: "solar_judgment",
          icon: "✨",
          name: "Seraphim Solar Judgment",
          banner: "✨ SERAPHIM SOLAR JUDGMENT!",
        },
      };
    }

    if (slug.includes("sakura") || slug.includes("kitsune")) {
      return {
        preset: "sakura_kitsune",
        isPremium: true,
        // Richer pearl-blush ceramic with rose-gold trim so it pops cleanly on white pages!
        bodyColor: 0xf7d8e6,
        bodyMetalness: 0.28,
        bodyRoughness: 0.18,
        trimColor: 0xdb4b87,
        accentColor: 0xf43f85,
        accentHex: "#ec4899",
        secondaryHex: "#fbcfe8",
        eyeColor: "#ff7eb6",
        wingStyle: "fairy",
        accessory: "kitsune_sakura",
        hasTails: true,
        permanentBlush: 0.36,
        ultimate: {
          id: "sakura_storm",
          icon: "🌸",
          name: "Senbon Sakura Storm",
          banner: "🌸 SENBON SAKURA STORM!",
        },
      };
    }

    if (slug.includes("nova") || slug.includes("quantum") || slug.includes("mecha")) {
      return {
        preset: "nova_quantum",
        isPremium: true,
        bodyColor: 0x1a1738,
        bodyMetalness: 0.82,
        bodyRoughness: 0.16,
        trimColor: 0x38bdf8,
        accentColor: 0xa855f7,
        accentHex: "#a855f7",
        secondaryHex: "#38bdf8",
        eyeColor: "#c084fc",
        wingStyle: "quantum",
        accessory: "mecha_crest",
        hasTails: false,
        permanentBlush: 0,
        ultimate: {
          id: "quantum_overdrive",
          icon: "⚡",
          name: "Quantum Overdrive",
          banner: "⚡ QUANTUM OVERDRIVE!",
        },
      };
    }

    if (slug.includes("emerald") || slug.includes("hoodie")) {
      return {
        preset: "emerald_hoodie",
        isPremium: true,
        bodyColor: 0x065f46,
        bodyMetalness: 0.52,
        bodyRoughness: 0.24,
        trimColor: 0xfbbf24,
        accentColor: 0x10b981,
        accentHex: "#10b981",
        secondaryHex: "#fbbf24",
        eyeColor: "#34d399",
        wingStyle: "aero",
        accessory: "hoodie_crown",
        hasTails: false,
        permanentBlush: 0,
        ultimate: {
          id: "emerald_tempest",
          icon: "👑",
          name: "Royal Emerald Tempest",
          banner: "👑 ROYAL EMERALD TEMPEST!",
        },
      };
    }

    const primary = hexToInt(
      (skin && skin.primary_color) || (character && character.primary_color) || "#e2e8f0",
      0xe2e8f0
    );
    const accentHex =
      (skin && skin.accent_color) || (character && character.accent_color) || "#38bdf8";
    const accent = hexToInt(accentHex, 0x38bdf8);
    const acc = ((skin && skin.accessory) || "antenna").toLowerCase();

    return {
      preset: isPremium ? "custom_premium" : "free_classic",
      isPremium,
      bodyColor: isPremium ? primary : 0xeef4fb,
      bodyMetalness: isPremium ? 0.58 : 0.24,
      bodyRoughness: isPremium ? 0.2 : 0.18,
      trimColor: isPremium ? accent : 0x94a3b8,
      accentColor: accent,
      accentHex,
      secondaryHex: (skin && skin.secondary_color) || "#818cf8",
      eyeColor: accentHex,
      wingStyle: isPremium ? (acc === "wings" ? "quantum" : "aero") : "none",
      accessory: isPremium ? acc : "antenna",
      hasTails: false,
      permanentBlush: 0,
      ultimate: {
        id: "omni_pulse",
        icon: "💫",
        name: "Omni Pulse Wave",
        banner: "💫 OMNI PULSE WAVE!",
      },
    };
  }

  /**
   * High-definition 512x256 OLED Face Canvas for razor-sharp eyes & ultimate starlight mode!
   */
  function createFaceCanvas(eyeColor, permanentBlush = 0) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    function draw(state) {
      const {
        mood = "idle",
        blink = 0,
        lookX = 0,
        lookY = 0,
        time = 0,
        blush = 0,
        ultimateActive = false,
      } = state;

      ctx.clearRect(0, 0, 512, 256);

      const bg = ctx.createRadialGradient(256, 120, 24, 256, 128, 260);
      bg.addColorStop(0, ultimateActive ? "#1e1b4b" : "#111b30");
      bg.addColorStop(1, "#04070f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 256);

      const ox = lookX * 26;
      const oy = -lookY * 16;
      const lx = 168 + ox;
      const rx = 344 + ox;
      const cy = 126 + oy;

      ctx.save();
      ctx.shadowColor = eyeColor;
      ctx.shadowBlur = ultimateActive ? 42 : 30;
      ctx.fillStyle = eyeColor;
      ctx.strokeStyle = eyeColor;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (ultimateActive) {
        // Radiant 4-point starlight ultimate eyes!
        const pulse = 1 + 0.16 * Math.sin(time * 18);
        for (const ex of [lx, rx]) {
          ctx.save();
          ctx.translate(ex, cy);
          ctx.scale(pulse, pulse);
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const r = i % 2 === 0 ? 44 : 16;
            const a = (i / 8) * Math.PI * 2 + time * 3.5;
            if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (mood === "sleeping") {
        ctx.lineWidth = 14;
        for (const ex of [lx, rx]) {
          ctx.beginPath();
          ctx.arc(ex, cy + 4, 32, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      } else if (mood === "happy") {
        ctx.lineWidth = 16;
        for (const ex of [lx, rx]) {
          ctx.beginPath();
          ctx.arc(ex, cy + 20, 36, 1.15 * Math.PI, 1.85 * Math.PI);
          ctx.stroke();
        }
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(256 + ox * 0.6, cy + 38, 20, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else if (mood === "wink") {
        ctx.beginPath();
        ctx.ellipse(lx, cy, 36, 44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(lx - 10, cy - 12, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.arc(rx, cy + 16, 34, 1.15 * Math.PI, 1.85 * Math.PI);
        ctx.stroke();

        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(256 + ox * 0.5, cy + 36, 18, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else if (mood === "thinking") {
        const pulse = 0.82 + 0.22 * Math.sin(time * 7);
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.ellipse(lx, cy, 32, 24 * (1 - blink * 0.85), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(rx, cy, 30 * pulse, time * 5, time * 5 + Math.PI * 1.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(rx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (mood === "surprised") {
        for (const ex of [lx, rx]) {
          ctx.beginPath();
          ctx.ellipse(ex, cy, 40, 48, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.save();
          ctx.fillStyle = "#ffffff";
          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.arc(ex - 12, cy - 14, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        const openH = Math.max(5, 44 * (1 - blink));
        const leftScale = mood === "curious" ? 1.16 : 1.0;
        const rightScale = mood === "curious" ? 0.86 : 1.0;

        for (const e of [
          { x: lx, s: leftScale },
          { x: rx, s: rightScale },
        ]) {
          ctx.beginPath();
          ctx.ellipse(e.x, cy, 35 * e.s, openH * e.s, 0, 0, Math.PI * 2);
          ctx.fill();

          if (blink < 0.55) {
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(255,255,255,0.96)";
            ctx.beginPath();
            ctx.arc(e.x - 10 * e.s, cy - 12 * e.s, 10.5 * e.s, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.62)";
            ctx.beginPath();
            ctx.arc(e.x + 10 * e.s, cy + 12 * e.s, 5 * e.s, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      const bAlpha = Math.min(
        0.82,
        Math.max(permanentBlush, blush, mood === "happy" || mood === "wink" ? 0.62 : 0)
      );
      if (bAlpha > 0.02) {
        ctx.shadowBlur = 24;
        ctx.shadowColor = "#ec4899";
        ctx.fillStyle = `rgba(244, 114, 182, ${bAlpha})`;
        ctx.beginPath();
        ctx.ellipse(lx - 48, cy + 42, 24, 13, 0, 0, Math.PI * 2);
        ctx.ellipse(rx + 48, cy + 42, 24, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    draw({ mood: "idle", blink: 0, lookX: 0, lookY: 0, time: 0, blush: 0 });
    return { canvas, draw };
  }

  function createWingBlade(THREE, length, width, curve) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(length * 0.44, width * 0.98 + curve, length, width * 0.25);
    shape.quadraticCurveTo(length * 0.62, -width * 0.48, 0, -width * 0.22);
    shape.closePath();

    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
  }

  /**
   * Creates a realistic curved, notched single 3D Sakura Petal geometry!
   */
  function createSakuraPetalGeo(THREE, scale = 1.0) {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(-0.075 * scale, 0.06 * scale, -0.095 * scale, 0.18 * scale, -0.026 * scale, 0.23 * scale);
    // Signature sakura V-notch at tip
    s.lineTo(0, 0.185 * scale);
    s.lineTo(0.026 * scale, 0.23 * scale);
    s.bezierCurveTo(0.095 * scale, 0.18 * scale, 0.075 * scale, 0.06 * scale, 0, 0);

    const geo = new THREE.ShapeGeometry(s, 8);
    // Slight natural 3D cup curve so it catches studio light like a real petal!
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const zCurve = (x * x) * 1.4 - Math.sin((y / (0.23 * scale)) * Math.PI) * 0.025 * scale;
      pos.setZ(i, zCurve);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createSakuraBlossom(THREE) {
    const group = new THREE.Group();
    const petalGeo = createSakuraPetalGeo(THREE, 1.05);
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xff85b3,
      emissive: 0xdb2777,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(petalGeo, petalMat);
      p.rotation.z = (i / 5) * Math.PI * 2;
      p.rotation.x = 0.22;
      group.add(p);
    }

    const center = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 14, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
      })
    );
    center.position.z = 0.024;
    group.add(center);
    return group;
  }

  function createSoftGlowTexture(THREE, hexColor, softStop = 0.42) {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const col = new THREE.Color(hexColor);
    const r = Math.round(col.r * 255);
    const g = Math.round(col.g * 255);
    const b = Math.round(col.b * 255);
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, `rgba(${r},${g},${b},0.85)`);
    grad.addColorStop(softStop * 0.55, `rgba(${r},${g},${b},0.46)`);
    grad.addColorStop(softStop, `rgba(${r},${g},${b},0.18)`);
    grad.addColorStop(0.76, `rgba(${r},${g},${b},0.04)`);
    grad.addColorStop(1.0, `rgba(${r},${g},${b},0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  function createFresnelRimMaterial(THREE, colorHex, power = 2.85, intensity = 0.48) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uPower: { value: power },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uPower;
        uniform float uIntensity;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          float ndv = clamp(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 0.0, 1.0);
          float fresnel = pow(1.0 - ndv, uPower);
          float alpha = fresnel * uIntensity;
          gl_FragColor = vec4(uColor * (1.15 + fresnel * 0.55), alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
  }

  function createPetInstance(container, options = {}) {
    const THREE = window.THREE;
    if (!THREE || !container) return null;

    const width = options.width || 184;
    const height = options.height || 184;
    const theme = resolveTheme(options.character, options.skin);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 40);
    const baseCamZ = 4.9;
    camera.position.set(0, 0.1, baseCamZ);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    // Force minimum 2.5x Ultra HD supersampling so 3D robot is razor-sharp even on 100% Windows screens!
    renderer.setPixelRatio(Math.max(2.5, Math.min(window.devicePixelRatio || 1, 3.0)));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.pointerEvents = "none";
    canvas.draggable = false;

    container.innerHTML = "";
    container.appendChild(canvas);

    // ===== HD STUDIO 4-POINT LIGHTING (crisp depth & contrast on white backgrounds!) =====
    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(3.2, 4.6, 4.4);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(theme.accentColor, theme.isPremium ? 3.2 : 1.4, 14);
    rimLight.position.set(-2.6, 2.1, -1.5);
    scene.add(rimLight);

    const rimLightRight = new THREE.PointLight(
      hexToInt(theme.secondaryHex, theme.accentColor),
      theme.isPremium ? 2.4 : 0.95,
      14
    );
    rimLightRight.position.set(2.8, 1.5, -1.7);
    scene.add(rimLightRight);

    const underContrastLight = new THREE.DirectionalLight(0x1e293b, 0.5);
    underContrastLight.position.set(0, -4, 1.5);
    scene.add(underContrastLight);

    const ultLight = new THREE.PointLight(theme.accentColor, 0, 18);
    ultLight.position.set(0, 0.2, 2.4);
    scene.add(ultLight);

    // ===== ULTRA HD / 4D PHYSICAL MATERIALS + SUBTLE FRESNEL RIM OUTLINE =====
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: theme.bodyColor,
      metalness: theme.bodyMetalness,
      roughness: Math.max(0.12, theme.bodyRoughness - 0.04),
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      reflectivity: 0.92,
    });

    const baseRimIntensity = theme.isPremium
      ? theme.preset === "sakura_kitsune"
        ? 0.48
        : 0.58
      : 0.28;
    const fresnelRimMat = createFresnelRimMaterial(
      THREE,
      theme.isPremium ? theme.accentColor : 0x7dd3fc,
      2.85,
      baseRimIntensity
    );

    const trimMat = new THREE.MeshStandardMaterial({
      color: theme.trimColor,
      metalness: 0.85,
      roughness: 0.18,
    });

    const accentEmissiveMat = new THREE.MeshStandardMaterial({
      color: theme.accentColor,
      emissive: theme.accentColor,
      emissiveIntensity: 1.35,
      metalness: 0.25,
      roughness: 0.18,
    });

    const darkGlassMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      metalness: 0.92,
      roughness: 0.08,
    });

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const rootGroup = new THREE.Group();
    stageGroup.add(rootGroup);

    // ===== 1. TORSO =====
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, -0.44, 0);
    rootGroup.add(torsoGroup);

    const torsoGeo = new THREE.SphereGeometry(0.46, 48, 40);
    torsoGeo.scale(0.95, 1.08, 0.88);
    torsoGroup.add(new THREE.Mesh(torsoGeo, bodyMat));
    const torsoRimMesh = new THREE.Mesh(torsoGeo, fresnelRimMat);
    torsoRimMesh.scale.setScalar(1.022);
    torsoGroup.add(torsoRimMesh);

    const collarMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.044, 16, 40),
      trimMat
    );
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.y = 0.41;
    torsoGroup.add(collarMesh);

    const coreRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.026, 14, 32),
      trimMat
    );
    coreRing.position.set(0, 0.06, 0.39);
    torsoGroup.add(coreRing);

    const coreGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 24, 20),
      accentEmissiveMat
    );
    coreGlow.scale.set(1, 1, 0.45);
    coreGlow.position.set(0, 0.06, 0.385);
    torsoGroup.add(coreGlow);

    // Skin-Specific Sculpted Torso Details
    if (theme.preset === "sakura_kitsune") {
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: 0xe11d74,
        emissive: 0x9d174d,
        emissiveIntensity: 0.28,
        roughness: 0.28,
        metalness: 0.2,
      });
      const bowLoopGeo = new THREE.TorusGeometry(0.115, 0.042, 14, 28);
      const leftBow = new THREE.Mesh(bowLoopGeo, ribbonMat);
      leftBow.position.set(-0.13, 0.33, 0.36);
      leftBow.rotation.set(0.2, 0.35, 0.4);
      const rightBow = new THREE.Mesh(bowLoopGeo, ribbonMat);
      rightBow.position.set(0.13, 0.33, 0.36);
      rightBow.rotation.set(0.2, -0.35, -0.4);
      const goldBell = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 18, 16),
        new THREE.MeshStandardMaterial({
          color: 0xfde047,
          emissive: 0xd97706,
          emissiveIntensity: 0.45,
          metalness: 0.92,
          roughness: 0.14,
        })
      );
      goldBell.position.set(0, 0.31, 0.415);
      torsoGroup.add(leftBow, rightBow, goldBell);
    } else if (theme.preset === "nova_quantum") {
      const pauldronGeo = new THREE.SphereGeometry(0.18, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(pauldronGeo, trimMat);
        p.position.set(s * 0.52, 0.28, 0.02);
        p.rotation.z = -s * 0.42;
        torsoGroup.add(p);
      }
    } else if (theme.preset === "midnight_gold") {
      for (const s of [-1, 1]) {
        const ep = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 12, 24), trimMat);
        ep.position.set(s * 0.48, 0.28, 0.02);
        ep.rotation.set(Math.PI / 2, s * 0.35, 0);
        torsoGroup.add(ep);
      }
    } else if (theme.preset === "emerald_hoodie") {
      const cordGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10);
      for (const s of [-1, 1]) {
        const cord = new THREE.Mesh(cordGeo, trimMat);
        cord.position.set(s * 0.14, 0.22, 0.4);
        cord.rotation.z = s * 0.08;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), trimMat);
        tip.position.set(s * 0.15, 0.07, 0.41);
        torsoGroup.add(cord, tip);
      }
    }

    const thrusterRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.028, 12, 28),
      accentEmissiveMat
    );
    thrusterRing.rotation.x = Math.PI / 2;
    thrusterRing.position.set(0, -0.48, 0);
    torsoGroup.add(thrusterRing);

    const thrusterFlameMat = new THREE.MeshBasicMaterial({
      color: theme.accentColor,
      transparent: true,
      opacity: 0.44,
    });
    const thrusterFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.15, 0.32, 20),
      thrusterFlameMat
    );
    thrusterFlame.rotation.x = Math.PI;
    thrusterFlame.position.set(0, -0.66, 0);
    torsoGroup.add(thrusterFlame);

    // ===== 2. ARTICULATED ARMS =====
    const armGeo = new THREE.SphereGeometry(0.135, 24, 20);
    armGeo.scale(0.85, 1.55, 0.85);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.56, 0.14, 0.05);
    torsoGroup.add(leftArmPivot);
    const leftArmMesh = new THREE.Mesh(armGeo, bodyMat);
    leftArmMesh.position.set(0, -0.14, 0);
    leftArmPivot.add(leftArmMesh);
    const leftHandRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.018, 10, 20),
      accentEmissiveMat
    );
    leftHandRing.rotation.x = Math.PI / 2;
    leftHandRing.position.set(0, -0.25, 0);
    leftArmPivot.add(leftHandRing);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.56, 0.14, 0.05);
    torsoGroup.add(rightArmPivot);
    const rightArmMesh = new THREE.Mesh(armGeo, bodyMat);
    rightArmMesh.position.set(0, -0.14, 0);
    rightArmPivot.add(rightArmMesh);
    const rightHandRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.018, 10, 20),
      accentEmissiveMat
    );
    rightHandRing.rotation.x = Math.PI / 2;
    rightHandRing.position.set(0, -0.25, 0);
    rightArmPivot.add(rightHandRing);

    // ===== 3. ARTICULATED HEAD + HD 512px OLED VISOR =====
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.36, 0);
    rootGroup.add(headGroup);

    const headGeo = new THREE.SphereGeometry(0.56, 52, 44);
    headGeo.scale(1.12, 0.94, 0.96);
    headGroup.add(new THREE.Mesh(headGeo, bodyMat));
    const headRimMesh = new THREE.Mesh(headGeo, fresnelRimMat);
    headRimMesh.scale.setScalar(1.02);
    headGroup.add(headRimMesh);

    const earGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24);
    earGeo.rotateZ(Math.PI / 2);
    const leftEar = new THREE.Mesh(earGeo, trimMat);
    leftEar.position.set(-0.62, 0.02, 0);
    const rightEar = new THREE.Mesh(earGeo, trimMat);
    rightEar.position.set(0.62, 0.02, 0);
    headGroup.add(leftEar, rightEar);

    const earGlowGeo = new THREE.TorusGeometry(0.1, 0.018, 10, 24);
    earGlowGeo.rotateY(Math.PI / 2);
    const leftEarGlow = new THREE.Mesh(earGlowGeo, accentEmissiveMat);
    leftEarGlow.position.set(-0.67, 0.02, 0);
    const rightEarGlow = new THREE.Mesh(earGlowGeo, accentEmissiveMat);
    rightEarGlow.position.set(0.67, 0.02, 0);
    headGroup.add(leftEarGlow, rightEarGlow);

    const visorFrameGeo = new THREE.SphereGeometry(0.535, 40, 32, -0.88, 1.76, 1.05, 1.02);
    visorFrameGeo.scale(1.11, 0.94, 1.0);
    const visorFrame = new THREE.Mesh(visorFrameGeo, darkGlassMat);
    visorFrame.rotation.y = Math.PI / 2;
    headGroup.add(visorFrame);

    const faceCtrl = createFaceCanvas(theme.eyeColor, theme.permanentBlush);
    const faceTex = new THREE.CanvasTexture(faceCtrl.canvas);
    faceTex.generateMipmaps = false;
    faceTex.minFilter = THREE.LinearFilter;
    faceTex.magFilter = THREE.LinearFilter;
    faceTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true });
    const faceGeo = new THREE.SphereGeometry(0.543, 36, 28, -0.78, 1.56, 1.12, 0.88);
    faceGeo.scale(1.11, 0.94, 1.0);
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.rotation.y = Math.PI / 2;
    headGroup.add(faceMesh);

    // ===== 4. UNIQUE 3D HEAD ACCESSORIES =====
    let antennaPivot = null;
    let haloGroup = null;
    let crownGroup = null;
    let sakuraFlower = null;

    if (theme.accessory === "antenna") {
      antennaPivot = new THREE.Group();
      antennaPivot.position.set(0, 0.51, 0);
      headGroup.add(antennaPivot);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.22, 12), trimMat);
      stem.position.y = 0.11;
      const bobble = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), accentEmissiveMat);
      bobble.position.y = 0.24;
      antennaPivot.add(stem, bobble);
    } else if (theme.accessory === "halo") {
      haloGroup = new THREE.Group();
      haloGroup.position.set(0, 0.72, -0.04);
      headGroup.add(haloGroup);
      const goldGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.6,
        metalness: 0.92,
        roughness: 0.1,
      });
      const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.034, 16, 48), goldGlowMat);
      outerHalo.rotation.x = Math.PI / 2 - 0.12;
      const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 12, 36), goldGlowMat);
      innerHalo.rotation.x = Math.PI / 2 + 0.1;
      haloGroup.add(outerHalo, innerHalo);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldGlowMat);
        gem.position.set(Math.cos(a) * 0.44, 0.02, Math.sin(a) * 0.44);
        haloGroup.add(gem);
      }
    } else if (theme.accessory === "kitsune_sakura" || theme.accessory === "cat_ears") {
      const earConeGeo = new THREE.ConeGeometry(0.21, 0.48, 22);
      const innerEarGeo = new THREE.ConeGeometry(0.12, 0.32, 16);
      for (const side of [-1, 1]) {
        const earWrap = new THREE.Group();
        earWrap.position.set(side * 0.37, 0.54, -0.02);
        earWrap.rotation.z = -side * 0.34;
        earWrap.rotation.x = 0.08;
        const outer = new THREE.Mesh(earConeGeo, bodyMat);
        const inner = new THREE.Mesh(innerEarGeo, accentEmissiveMat);
        inner.position.set(0, -0.03, 0.075);
        earWrap.add(outer, inner);
        headGroup.add(earWrap);
      }
      sakuraFlower = createSakuraBlossom(THREE);
      sakuraFlower.position.set(0.36, 0.38, 0.36);
      sakuraFlower.rotation.set(-0.22, 0.45, -0.18);
      headGroup.add(sakuraFlower);

      const miniBlossom = createSakuraBlossom(THREE);
      miniBlossom.scale.setScalar(0.58);
      miniBlossom.position.set(-0.4, 0.35, 0.33);
      miniBlossom.rotation.set(-0.2, -0.5, 0.25);
      headGroup.add(miniBlossom);
    } else if (theme.accessory === "mecha_crest") {
      const hornGeo = new THREE.ConeGeometry(0.085, 0.42, 12);
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(hornGeo, accentEmissiveMat);
        horn.position.set(side * 0.38, 0.54, -0.02);
        horn.rotation.z = -side * 0.48;
        horn.rotation.x = -0.15;
        headGroup.add(horn);
      }
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), trimMat);
      crest.scale.set(0.85, 1.3, 0.5);
      crest.position.set(0, 0.46, 0.44);
      headGroup.add(crest);
    } else if (theme.accessory === "hoodie_crown" || theme.accessory === "crown") {
      if (theme.accessory === "hoodie_crown") {
        const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.085, 16, 40), bodyMat);
        hoodRim.position.set(0, 0.02, -0.08);
        headGroup.add(hoodRim);
      }
      crownGroup = new THREE.Group();
      crownGroup.position.set(0, 0.67, 0);
      headGroup.add(crownGroup);
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.48,
        metalness: 0.92,
        roughness: 0.14,
      });
      crownGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.13, 24), goldMat));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.18, 10), goldMat);
        spike.position.set(Math.cos(a) * 0.22, 0.13, Math.sin(a) * 0.22);
        crownGroup.add(spike);
      }
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), accentEmissiveMat);
      jewel.position.set(0, 0.02, 0.24);
      crownGroup.add(jewel);
    }

    // ===== 5. ARTICULATED 3D WINGS =====
    let leftWingPivot = null;
    let rightWingPivot = null;

    if (theme.wingStyle !== "none") {
      leftWingPivot = new THREE.Group();
      leftWingPivot.position.set(-0.34, 0.12, -0.34);
      torsoGroup.add(leftWingPivot);

      rightWingPivot = new THREE.Group();
      rightWingPivot.position.set(0.34, 0.12, -0.34);
      torsoGroup.add(rightWingPivot);

      const wingEnergyMat = new THREE.MeshStandardMaterial({
        color: theme.wingStyle === "fairy" ? 0xf472b6 : theme.accentColor,
        emissive: theme.wingStyle === "fairy" ? 0xdb2777 : theme.accentColor,
        emissiveIntensity: theme.wingStyle === "fairy" ? 0.55 : 1.15,
        metalness: 0.42,
        roughness: 0.16,
        transparent: true,
        opacity: theme.wingStyle === "fairy" ? 0.88 : 0.92,
        side: THREE.DoubleSide,
      });

      const wingFrameMat = new THREE.MeshStandardMaterial({
        color: theme.trimColor,
        metalness: 0.88,
        roughness: 0.16,
      });

      const featherConfigs =
        theme.wingStyle === "seraphim"
          ? [
              { len: 1.12, wid: 0.28, curve: 0.25, ry: 0.18, rz: 0.42, y: 0.24 },
              { len: 0.95, wid: 0.24, curve: 0.14, ry: 0.12, rz: 0.08, y: 0.06 },
              { len: 0.74, wid: 0.2, curve: 0.05, ry: 0.06, rz: -0.26, y: -0.1 },
            ]
          : theme.wingStyle === "fairy"
          ? [
              { len: 1.04, wid: 0.42, curve: 0.32, ry: 0.14, rz: 0.36, y: 0.18 },
              { len: 0.76, wid: 0.34, curve: -0.06, ry: 0.08, rz: -0.28, y: -0.08 },
            ]
          : [
              { len: 1.04, wid: 0.28, curve: 0.22, ry: 0.16, rz: 0.32, y: 0.16 },
              { len: 0.78, wid: 0.22, curve: 0.08, ry: 0.1, rz: -0.08, y: -0.04 },
            ];

      for (const cfg of featherConfigs) {
        const bladeGeo = createWingBlade(THREE, cfg.len, cfg.wid, cfg.curve);
        const rBlade = new THREE.Mesh(bladeGeo, wingEnergyMat);
        rBlade.position.set(0, cfg.y, 0);
        rBlade.rotation.set(0, -cfg.ry, cfg.rz);
        rightWingPivot.add(rBlade);

        const lBlade = new THREE.Mesh(bladeGeo, wingEnergyMat);
        lBlade.scale.x = -1;
        lBlade.position.set(0, cfg.y, 0);
        lBlade.rotation.set(0, cfg.ry, -cfg.rz);
        leftWingPivot.add(lBlade);

        if (cfg === featherConfigs[0]) {
          const spineGeo = new THREE.CylinderGeometry(0.024, 0.012, cfg.len * 0.74, 10);
          spineGeo.rotateZ(-Math.PI / 2);
          const rSpine = new THREE.Mesh(spineGeo, wingFrameMat);
          rSpine.position.set(cfg.len * 0.32, cfg.y + 0.14, 0.02);
          rSpine.rotation.z = cfg.rz + 0.25;
          rightWingPivot.add(rSpine);

          const lSpine = new THREE.Mesh(spineGeo, wingFrameMat);
          lSpine.position.set(-cfg.len * 0.32, cfg.y + 0.14, 0.02);
          lSpine.rotation.z = -(cfg.rz + 0.25);
          leftWingPivot.add(lSpine);
        }
      }
    }

    // ===== 6. SWAYING 3D KITSUNE TAILS =====
    const tails = [];
    if (theme.hasTails) {
      const tailGeo = new THREE.ConeGeometry(0.17, 0.76, 18);
      tailGeo.translate(0, 0.38, 0);
      for (const angle of [-0.56, 0, 0.56]) {
        const tPivot = new THREE.Group();
        tPivot.position.set(Math.sin(angle) * 0.22, -0.24, -0.4);
        tPivot.rotation.z = -angle;
        tPivot.rotation.x = -0.68;
        const tMesh = new THREE.Mesh(tailGeo, bodyMat);
        const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), accentEmissiveMat);
        tTip.position.y = 0.68;
        tPivot.add(tMesh, tTip);
        torsoGroup.add(tPivot);
        tails.push({ pivot: tPivot, baseZ: -angle });
      }
    }

    // ===== 7. VOLUMETRIC SOFT LIGHT AURA (CAHAYA SAMAR, ZERO RIGID RINGS!) + FLOATING PARTICLES =====
    let softAuraCore = null;
    let softAuraOuter = null;
    const auraTextures = [];
    const fallingPetals = [];
    const auraOrbiters = [];

    if (theme.isPremium) {
      // Soft dreamy volumetric glow strictly BEHIND the robot (no rigid circular rings!)
      const coreGlowTex = createSoftGlowTexture(THREE, theme.accentColor, 0.44);
      const outerGlowTex = createSoftGlowTexture(
        THREE,
        hexToInt(theme.secondaryHex, theme.accentColor),
        0.52
      );
      auraTextures.push(coreGlowTex, outerGlowTex);

      const coreOpacity = theme.preset === "sakura_kitsune" ? 0.34 : 0.42;
      const outerOpacity = theme.preset === "sakura_kitsune" ? 0.22 : 0.26;

      softAuraCore = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: coreGlowTex,
          transparent: true,
          opacity: coreOpacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      softAuraCore.position.set(0, 0.02, -0.95);
      softAuraCore.scale.set(2.65, 2.65, 1);
      stageGroup.add(softAuraCore);

      softAuraOuter = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: outerGlowTex,
          transparent: true,
          opacity: outerOpacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      softAuraOuter.position.set(0, -0.04, -1.18);
      softAuraOuter.scale.set(3.45, 3.25, 1);
      stageGroup.add(softAuraOuter);

      if (theme.preset === "sakura_kitsune") {
        // 22 REALISTIC 3D FALLING & FLUTTERING SAKURA PETALS!
        const pGeo = createSakuraPetalGeo(THREE, 0.95);
        const petalColors = [0xff85b3, 0xffb3d1, 0xf43f85, 0xffd6e7];
        for (let i = 0; i < 22; i++) {
          const pMat = new THREE.MeshStandardMaterial({
            color: petalColors[i % petalColors.length],
            emissive: 0xdb2777,
            emissiveIntensity: 0.25,
            roughness: 0.35,
            metalness: 0.05,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
          });
          const mesh = new THREE.Mesh(pGeo, pMat);
          const scale = 0.65 + (i % 4) * 0.2;
          mesh.scale.setScalar(scale);
          const x = (Math.random() - 0.5) * 2.6;
          const y = (Math.random() - 0.5) * 2.5;
          const z = i % 3 === 0 ? 0.45 + Math.random() * 0.35 : -0.3 - Math.random() * 0.6;
          mesh.position.set(x, y, z);
          stageGroup.add(mesh);
          fallingPetals.push({
            mesh,
            fallSpeed: 0.36 + Math.random() * 0.32,
            driftX: -0.18 - Math.random() * 0.22,
            swayAmp: 0.22 + Math.random() * 0.22,
            swayFreq: 1.5 + Math.random() * 1.4,
            phase: Math.random() * Math.PI * 2,
            rotSpeedX: (Math.random() - 0.5) * 2.8,
            rotSpeedY: (Math.random() - 0.5) * 2.6,
            rotSpeedZ: (Math.random() - 0.5) * 2.2,
          });
        }
      } else {
        // Ethereal soft luminous light-motes floating organically (no rigid ring path!)
        const moteTexA = createSoftGlowTexture(THREE, theme.accentColor, 0.5);
        const moteTexB = createSoftGlowTexture(
          THREE,
          hexToInt(theme.secondaryHex, 0xffffff),
          0.5
        );
        auraTextures.push(moteTexA, moteTexB);
        for (let i = 0; i < 14; i++) {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: i % 2 === 0 ? moteTexA : moteTexB,
              transparent: true,
              opacity: 0.72,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          const sz = 0.14 + (i % 4) * 0.055;
          sp.scale.set(sz, sz, 1);
          stageGroup.add(sp);
          auraOrbiters.push({
            mesh: sp,
            baseSize: sz,
            xAnchor: (Math.random() - 0.5) * 2.1,
            yStart: (Math.random() - 0.5) * 2.2,
            riseSpeed: 0.22 + Math.random() * 0.24,
            swayAmp: 0.16 + Math.random() * 0.18,
            swayFreq: 1.1 + Math.random() * 1.2,
            phase: (i / 14) * Math.PI * 2,
            zBase: i % 3 === 0 ? 0.32 : -0.65 - (i % 3) * 0.12,
          });
        }
      }
    }

    // ===== 8. CINEMATIC ULTIMATE VFX POOL (SHOCKWAVES + VORTEX PARTICLES) =====
    const ultShockwaves = [];
    const ultParticles = [];
    const burstParticles = [];
    const burstGeo = new THREE.OctahedronGeometry(0.075, 0);
    const ultPetalGeo = createSakuraPetalGeo(THREE, 1.25);

    function spawnBurst(count = 7, colorHex = theme.accentColor) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 1,
      });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(burstGeo, mat.clone());
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        m.position.set(Math.cos(a) * 0.42, 0.45 + Math.random() * 0.25, 0.25);
        stageGroup.add(m);
        burstParticles.push({
          mesh: m,
          vx: Math.cos(a) * (0.55 + Math.random() * 0.5),
          vy: 0.9 + Math.random() * 0.65,
          vz: (Math.random() - 0.5) * 0.3,
          life: 1.0,
        });
      }
    }

    function spawnShockwave(colorHex, delay = 0, maxScale = 2.6) {
      setTimeout(() => {
        if (state.disposed) return;
        const geo = new THREE.TorusGeometry(0.55, 0.045, 16, 64);
        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.95,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(0, 0.05, -0.2);
        stageGroup.add(mesh);
        ultShockwaves.push({ mesh, age: 0, duration: 1.15, maxScale });
      }, delay);
    }

    function spawnUltimateVortex() {
      const isSakura = theme.preset === "sakura_kitsune";
      const isGold = theme.preset === "midnight_gold";
      const isQuantum = theme.preset === "nova_quantum";
      const count = 42;
      const geo = isSakura
        ? ultPetalGeo
        : isQuantum
        ? new THREE.BoxGeometry(0.095, 0.095, 0.095)
        : new THREE.OctahedronGeometry(0.085, 0);

      for (let i = 0; i < count; i++) {
        const col =
          isSakura
            ? i % 2 === 0
              ? 0xff5c9d
              : 0xffc2dc
            : isGold
            ? i % 2 === 0
              ? 0xfde047
              : 0xf59e0b
            : i % 2 === 0
            ? theme.accentColor
            : hexToInt(theme.secondaryHex, 0xffffff);
        const mat = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 1,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(geo, mat);
        const angle = (i / count) * Math.PI * 2;
        const radius = 0.25 + (i % 5) * 0.12;
        mesh.position.set(Math.cos(angle) * radius, -0.7 + (i / count) * 1.4, Math.sin(angle) * radius);
        stageGroup.add(mesh);
        ultParticles.push({
          mesh,
          angle,
          radius,
          angularVel: (isSakura ? 4.2 : 5.6) * (i % 3 === 0 ? -1 : 1),
          expandVel: 0.42 + Math.random() * 0.35,
          vy: isSakura ? (Math.random() - 0.35) * 0.9 : 0.45 + Math.random() * 0.7,
          life: 1.0,
          decay: 0.32 + Math.random() * 0.14,
        });
      }
    }

    // ===== LIVING PET STATE MACHINE =====
    const state = {
      mood: options.mood || "idle",
      baseMood: options.mood || "idle",
      targetLookX: 0,
      targetLookY: 0,
      lookX: 0,
      lookY: 0,
      dragVelX: 0,
      dragVelY: 0,
      isDragging: false,
      isHovered: false,
      spinBoost: 0,
      jumpBoost: 0,
      doubleHopTimer: 0,
      waveTimer: 0,
      blush: 0,
      blinkProgress: 0,
      nextBlinkTime: 1.6 + Math.random() * 2.2,
      blinking: false,
      blinkDir: 1,
      ultimateTimer: 0,
      ultimateDuration: 3.4,
      lastInteractionAt: performance.now(),
      nextIdleActionAt: performance.now() + 4200,
      autoLookX: 0,
      autoLookY: 0,
      autoLookUntil: 0,
      disposed: false,
      paused: false,
    };

    const clock = new THREE.Clock();
    let rafId = null;

    function triggerUltimate() {
      if (state.disposed) return theme.ultimate;
      state.lastInteractionAt = performance.now();
      state.ultimateTimer = state.ultimateDuration;
      state.blush = 1.0;
      // Hand full 3-phase choreographed control to the per-skin Ultimate Pose engine
      state.spinBoost = 0;
      state.jumpBoost = 0;
      state.doubleHopTimer = 0;
      return theme.ultimate;
    }

    function triggerHappy(withSpin = false) {
      state.lastInteractionAt = performance.now();
      state.mood = "happy";
      state.blush = 1.0;
      state.jumpBoost = 1.0;
      state.waveTimer = 1.8;
      if (withSpin) state.spinBoost = Math.PI * 2;
      spawnBurst(withSpin ? 10 : 6, theme.accentColor);
      setTimeout(() => {
        if (!state.disposed && state.mood === "happy" && state.baseMood !== "happy") {
          state.mood = state.baseMood;
        }
      }, 2400);
    }

    function setMood(m) {
      state.lastInteractionAt = performance.now();
      state.baseMood = m || "idle";
      state.mood = state.baseMood;
      if (m === "happy") {
        state.blush = 0.85;
        state.jumpBoost = 0.7;
        state.waveTimer = 1.6;
        spawnBurst(7, theme.accentColor);
      } else if (m === "surprised") {
        state.jumpBoost = 0.85;
      }
    }

    function setCursorTarget(nx, ny) {
      state.targetLookX = Math.max(-1, Math.min(1, nx));
      state.targetLookY = Math.max(-1, Math.min(1, ny));
      if (
        (Math.abs(nx) > 0.05 || Math.abs(ny) > 0.05) &&
        state.mood === "sleeping" &&
        state.baseMood === "idle"
      ) {
        state.mood = "idle";
        state.jumpBoost = 0.35;
      }
    }

    function setDragVelocity(vx, vy, dragging) {
      state.isDragging = !!dragging;
      state.dragVelX = Math.max(-1.2, Math.min(1.2, vx));
      state.dragVelY = Math.max(-1.2, Math.min(1.2, vy));
      if (dragging) state.lastInteractionAt = performance.now();
    }

    function setHovered(h) {
      state.isHovered = !!h;
      if (h) {
        state.lastInteractionAt = performance.now();
        if (state.mood === "sleeping" && state.baseMood === "idle") {
          state.mood = "idle";
          state.waveTimer = 1.3;
        } else if (state.waveTimer <= 0) {
          state.waveTimer = 1.15;
        }
      }
    }

    function onVisibility() {
      state.paused = document.hidden;
      if (!state.paused) clock.getDelta();
    }
    document.addEventListener("visibilitychange", onVisibility);

    function animate() {
      if (state.disposed) return;
      rafId = requestAnimationFrame(animate);
      if (state.paused) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const now = performance.now();

      const ultActive = state.ultimateTimer > 0;
      if (ultActive) {
        state.ultimateTimer = Math.max(0, state.ultimateTimer - dt);
        const ultNorm = state.ultimateTimer / state.ultimateDuration;
        ultLight.intensity = Math.sin(ultNorm * Math.PI) * 5.2;
        // Subtle cinematic camera micro-zoom & pulse
        camera.position.z = baseCamZ - Math.sin(ultNorm * Math.PI) * 0.36;
      } else {
        ultLight.intensity *= 0.85;
        camera.position.z += (baseCamZ - camera.position.z) * Math.min(1, dt * 6);
      }

      // Autonomous in-place living pet animations
      const idleMs = now - state.lastInteractionAt;
      if (!ultActive && state.baseMood === "idle" && !state.isDragging && !state.isHovered) {
        if (idleMs > 60000 && state.mood !== "sleeping") {
          state.mood = "sleeping";
        } else if (state.mood === "idle" && now > state.nextIdleActionAt) {
          const roll = Math.random();
          if (roll < 0.25) {
            state.autoLookX = (Math.random() - 0.5) * 1.5;
            state.autoLookY = (Math.random() - 0.3) * 0.8;
            state.autoLookUntil = now + 2200;
            state.mood = "curious";
            setTimeout(() => {
              if (!state.disposed && state.mood === "curious") state.mood = state.baseMood;
            }, 2200);
          } else if (roll < 0.5) {
            state.waveTimer = 1.5;
            state.mood = "wink";
            state.blush = 0.7;
            setTimeout(() => {
              if (!state.disposed && state.mood === "wink") state.mood = state.baseMood;
            }, 1500);
          } else if (roll < 0.75) {
            state.doubleHopTimer = 1.1;
            spawnBurst(4, theme.accentColor);
          } else {
            state.mood = "happy";
            state.blush = 0.8;
            spawnBurst(5, theme.accentColor);
            setTimeout(() => {
              if (!state.disposed && state.mood === "happy" && state.baseMood !== "happy") {
                state.mood = state.baseMood;
              }
            }, 1600);
          }
          state.nextIdleActionAt = now + 4000 + Math.random() * 3500;
        }
      }

      // Blinking
      if (!ultActive && state.mood !== "sleeping" && state.mood !== "happy" && state.mood !== "wink") {
        state.nextBlinkTime -= dt;
        if (state.nextBlinkTime <= 0 && !state.blinking) {
          state.blinking = true;
          state.blinkDir = 1;
        }
        if (state.blinking) {
          state.blinkProgress += dt * 11.5 * state.blinkDir;
          if (state.blinkProgress >= 1) {
            state.blinkProgress = 1;
            state.blinkDir = -1;
          } else if (state.blinkProgress <= 0) {
            state.blinkProgress = 0;
            state.blinking = false;
            state.nextBlinkTime = Math.random() < 0.25 ? 0.2 : 2.1 + Math.random() * 3.0;
          }
        }
      } else {
        state.blinkProgress = 0;
      }

      const desiredLX = now < state.autoLookUntil ? state.autoLookX : state.targetLookX;
      const desiredLY = now < state.autoLookUntil ? state.autoLookY : state.targetLookY;
      state.lookX += (desiredLX - state.lookX) * Math.min(1, dt * 6.5);
      state.lookY += (desiredLY - state.lookY) * Math.min(1, dt * 6.5);

      state.blush = Math.max(0, state.blush - dt * 0.35);
      state.jumpBoost = Math.max(0, state.jumpBoost - dt * 2.1);
      state.doubleHopTimer = Math.max(0, state.doubleHopTimer - dt);
      state.waveTimer = Math.max(0, state.waveTimer - dt);
      if (!state.isDragging) {
        state.dragVelX *= Math.pow(0.08, dt);
        state.dragVelY *= Math.pow(0.08, dt);
      }

      const ultProg = ultActive ? 1 - state.ultimateTimer / state.ultimateDuration : 0;
      const uid = theme.ultimate.id;
      const hoverSpeed = ultActive ? 5.2 : state.mood === "sleeping" ? 1.15 : 2.15;
      const hoverAmp = ultActive ? 0.09 : state.mood === "sleeping" ? 0.05 : 0.11;
      const jumpY = Math.sin(state.jumpBoost * Math.PI) * 0.32;
      const doubleHopY =
        state.doubleHopTimer > 0
          ? Math.abs(Math.sin(state.doubleHopTimer * Math.PI * 2.2)) * 0.24
          : 0;

      // ===== 3-PHASE CHOREOGRAPHED ULTIMATE POSE ENGINE (v6.1) =====
      let ultX = 0;
      let ultY = 0;
      let ultBodyRotX = null;
      let ultBodyRotY = null;
      let ultBodyRotZ = null;
      let ultHeadX = null;
      let ultHeadY = null;
      let ultHeadZ = null;
      let ultLArmX = 0;
      let ultLArmZ = -0.22;
      let ultRArmX = 0;
      let ultRArmZ = 0.22;
      let ultWingMode = null; // "sakura_flutter" | "seraph_tuck" | "seraph_flare" | "jet_sweep" | "cyclone"

      const smoothLerp = Math.min(1, dt * 11);

      if (ultActive) {
        if (uid === "sakura_storm") {
          // 1. SAKURA KITSUNE: Shrine-Maiden Blossom Dance (Curtsy Gather -> S-Curve Ribbon Pirouette -> Graceful Bow)
          if (ultProg < 0.20) {
            const p1 = ultProg / 0.20;
            ultY = -0.10 * Math.sin(p1 * Math.PI);
            ultBodyRotY = -0.28 * p1;
            ultBodyRotZ = -0.16 * p1;
            ultBodyRotX = 0.12 * p1;
            ultHeadZ = 0.22 * p1;
            ultHeadX = 0.08 * p1;
            ultLArmZ = -0.85;
            ultLArmX = -0.58;
            ultRArmZ = 1.95;
            ultRArmX = -0.22;
            ultWingMode = "sakura_flutter";
          } else if (ultProg < 0.82) {
            const p2 = (ultProg - 0.20) / 0.62;
            const wave = Math.sin(p2 * Math.PI * 3.0);
            ultX = Math.sin(p2 * Math.PI * 2.0) * 0.26;
            ultY = Math.sin(p2 * Math.PI) * 0.24 + 0.10;
            // Smooth graceful 360-degree ballet pirouette
            ultBodyRotY = p2 * Math.PI * 2.0;
            ultBodyRotZ = Math.sin(p2 * Math.PI * 2.0) * 0.20;
            ultBodyRotX = -0.10;
            ultHeadZ = wave * 0.24;
            ultHeadX = -0.14;
            // Asymmetric S-curve shrine-maiden silk-ribbon arm sweep
            ultLArmZ = -1.65 - wave * 0.72;
            ultLArmX = -0.35 + Math.cos(p2 * Math.PI * 3.0) * 0.35;
            ultRArmZ = 1.65 - wave * 0.72;
            ultRArmX = -0.35 - Math.cos(p2 * Math.PI * 3.0) * 0.35;
            ultWingMode = "sakura_flutter";
          } else {
            const p3 = (ultProg - 0.82) / 0.18;
            const settle = 1 - p3;
            ultY = 0.08 * settle;
            ultBodyRotY = Math.PI * 2.0;
            ultBodyRotZ = 0.12 * settle;
            ultBodyRotX = 0.14 * Math.sin(p3 * Math.PI);
            ultHeadZ = -0.16 * settle;
            ultHeadX = 0.12 * Math.sin(p3 * Math.PI);
            ultLArmZ = -0.95 * settle - 0.22 * p3;
            ultRArmZ = 1.35 * settle + 0.22 * p3;
            ultWingMode = "sakura_flutter";
          }
        } else if (uid === "solar_judgment") {
          // 2. MIDNIGHT GOLD: Archangel Sanctum Invocation (Praying Charge -> Cruciform T-Pose Ascension -> Serene Descent)
          if (ultProg < 0.22) {
            const p1 = ultProg / 0.22;
            ultY = -0.12 * Math.sin(p1 * Math.PI * 0.5);
            ultBodyRotY = 0;
            ultBodyRotX = 0.16 * p1;
            ultBodyRotZ = 0;
            // Head bowed in solemn prayer
            ultHeadX = 0.34 * p1;
            ultHeadY = 0;
            ultHeadZ = 0;
            // Both arms folded inward over chest
            ultLArmZ = -0.58;
            ultLArmX = -0.92;
            ultRArmZ = 0.58;
            ultRArmX = -0.92;
            ultWingMode = "seraph_tuck";
          } else if (ultProg < 0.85) {
            const p2 = (ultProg - 0.22) / 0.63;
            const lift = Math.sin(Math.min(1, p2 * 1.15) * Math.PI * 0.5);
            ultY = 0.42 * lift + Math.sin(t * 4.5) * 0.03;
            // Majestic zero-spin frontal judgment pose
            ultBodyRotY = 0;
            ultBodyRotX = -0.20;
            ultBodyRotZ = 0;
            // Head tilted skyward toward heaven
            ultHeadX = -0.32;
            ultHeadY = 0;
            ultHeadZ = 0;
            // Cruciform Archangel T-Pose (arms spread wide open!)
            ultLArmZ = -1.56 + Math.sin(t * 6) * 0.05;
            ultLArmX = 0.20;
            ultRArmZ = 1.56 - Math.sin(t * 6) * 0.05;
            ultRArmX = 0.20;
            ultWingMode = "seraph_flare";
          } else {
            const p3 = (ultProg - 0.85) / 0.15;
            const settle = 1 - p3;
            ultY = 0.38 * settle;
            ultBodyRotY = 0;
            ultBodyRotX = -0.16 * settle;
            ultBodyRotZ = 0;
            ultHeadX = -0.22 * settle;
            ultLArmZ = -1.56 * settle - 0.22 * p3;
            ultRArmZ = 1.56 * settle + 0.22 * p3;
            ultWingMode = "seraph_flare";
          }
        } else if (uid === "quantum_overdrive") {
          // 3. NOVA QUANTUM: Cyber EMP Railgun Blast (Crouch Charge -> Dual-Palm Forward Thrust + Overdrive Spin -> Stabilize)
          if (ultProg < 0.26) {
            const p1 = ultProg / 0.26;
            ultX = Math.sin(t * 65) * 0.075 * p1;
            ultY = -0.22 * p1;
            ultBodyRotY = 0;
            ultBodyRotX = 0.28 * p1;
            ultBodyRotZ = Math.sin(t * 50) * 0.05;
            ultHeadX = -0.22 * p1;
            ultHeadZ = 0;
            // Arms pulled back charging plasma
            ultLArmZ = -0.58;
            ultLArmX = 0.82;
            ultRArmZ = 0.58;
            ultRArmX = 0.82;
            ultWingMode = "jet_sweep";
          } else if (ultProg < 0.82) {
            const p2 = (ultProg - 0.26) / 0.56;
            const burst = Math.exp(-p2 * 3.2);
            ultX = Math.sin(t * 48) * 0.045 * burst;
            ultY = 0.20 + Math.sin(p2 * Math.PI) * 0.14;
            // Mid-phase cyber overdrive spin (p2 0.38..0.75)
            const spinPhase = p2 > 0.38 && p2 < 0.76 ? (p2 - 0.38) / 0.38 : p2 >= 0.76 ? 1 : 0;
            ultBodyRotY = spinPhase * Math.PI * 2.0;
            // Explosive recoil lean back
            ultBodyRotX = -0.24 - burst * 0.14;
            ultBodyRotZ = 0;
            ultHeadX = 0.08;
            ultHeadZ = 0;
            // Dual-palm forward EMP railgun thrust!
            ultLArmZ = -0.18;
            ultLArmX = -1.62;
            ultRArmZ = 0.18;
            ultRArmX = -1.62;
            ultWingMode = "jet_sweep";
          } else {
            const p3 = (ultProg - 0.82) / 0.18;
            const settle = 1 - p3;
            ultY = 0.14 * settle;
            ultBodyRotY = Math.PI * 2.0;
            ultBodyRotX = -0.14 * settle;
            ultLArmX = -1.4 * settle;
            ultRArmX = -1.4 * settle;
            ultLArmZ = -0.22;
            ultRArmZ = 0.22;
          }
        } else if (uid === "emerald_tempest") {
          // 4. EMERALD HOODIE: Royal Cyclone Summoner (Wind-up -> One-Arm Sky-Pointing Spiral Conduct -> Stylish Land)
          if (ultProg < 0.18) {
            const p1 = ultProg / 0.18;
            ultY = -0.12 * p1;
            ultBodyRotY = -0.45 * p1;
            ultBodyRotZ = 0.18 * p1;
            ultBodyRotX = 0.12 * p1;
            ultHeadZ = -0.14 * p1;
            ultLArmZ = -0.52;
            ultLArmX = -0.35;
            ultRArmZ = 1.25;
            ultRArmX = -0.65;
            ultWingMode = "cyclone";
          } else if (ultProg < 0.84) {
            const p2 = (ultProg - 0.18) / 0.66;
            ultX = Math.cos(p2 * Math.PI * 6.0) * 0.22 * (1 - p2 * 0.65);
            ultY = Math.sin(p2 * Math.PI) * 0.34 + 0.08;
            // Rising 2-turn royal spiral
            ultBodyRotY = p2 * Math.PI * 4.0;
            ultBodyRotZ = -0.16;
            ultBodyRotX = -0.10;
            ultHeadZ = -0.20;
            ultHeadX = -0.18;
            // Right arm points straight to sky conducting tornado; left arm braced stylishly at hip!
            ultRArmZ = 2.92 + Math.sin(t * 10) * 0.14;
            ultRArmX = -0.16 + Math.cos(t * 10) * 0.14;
            ultLArmZ = -0.48;
            ultLArmX = -0.32;
            ultWingMode = "cyclone";
          } else {
            const p3 = (ultProg - 0.84) / 0.16;
            const settle = 1 - p3;
            ultY = 0.12 * settle;
            ultBodyRotY = Math.PI * 4.0;
            ultBodyRotZ = -0.12 * settle;
            ultRArmZ = 2.92 * settle + 0.22 * p3;
            ultLArmZ = -0.48 * settle - 0.22 * p3;
          }
        } else {
          // 5. OMNI MINI (FREE): Joyful 360-Degree Forward Somersault & Double Victory Cheer
          if (ultProg < 0.16) {
            const p1 = ultProg / 0.16;
            ultY = -0.16 * p1;
            ultBodyRotX = 0.28 * p1;
            ultBodyRotY = 0;
            ultBodyRotZ = 0;
            ultHeadX = 0.18 * p1;
            ultLArmZ = -0.45;
            ultLArmX = 0.65;
            ultRArmZ = 0.45;
            ultRArmX = 0.65;
          } else if (ultProg < 0.56) {
            const p2 = (ultProg - 0.16) / 0.40;
            // Full joyful 360-degree forward somersault flip!
            ultY = Math.sin(p2 * Math.PI) * 0.42;
            ultBodyRotX = p2 * Math.PI * 2.0;
            ultBodyRotY = 0;
            ultBodyRotZ = 0;
            ultHeadX = 0.25;
            ultLArmZ = -1.95;
            ultLArmX = -0.45;
            ultRArmZ = 1.95;
            ultRArmX = -0.45;
          } else {
            const p3 = (ultProg - 0.56) / 0.44;
            ultY = Math.abs(Math.sin(p3 * Math.PI * 2.0)) * 0.26 * (1 - p3 * 0.4);
            ultBodyRotX = 0;
            ultBodyRotY = Math.sin(p3 * Math.PI * 4.0) * 0.22;
            ultBodyRotZ = Math.sin(p3 * Math.PI * 4.0) * 0.14;
            ultHeadX = -0.12;
            ultHeadZ = Math.sin(p3 * Math.PI * 4.0) * 0.18;
            // Double-arm victory cheer!
            ultLArmZ = -2.55 + Math.sin(t * 16) * 0.24;
            ultLArmX = -0.15;
            ultRArmZ = 2.55 - Math.sin(t * 16) * 0.24;
            ultRArmX = -0.15;
          }
        }
      }

      rootGroup.position.y = Math.sin(t * hoverSpeed) * hoverAmp + jumpY + doubleHopY + ultY;
      rootGroup.position.x = Math.sin(t * 1.05) * 0.04 + ultX;

      if (ultActive && ultBodyRotY !== null) {
        rootGroup.rotation.y += (ultBodyRotY - rootGroup.rotation.y) * Math.min(1, dt * 10);
      } else if (state.spinBoost > 0.01) {
        const step = state.spinBoost * Math.min(1, dt * 6.8);
        rootGroup.rotation.y += step;
        state.spinBoost -= step;
      } else {
        // Normalize angle cleanly after full-turn ultimate spins
        rootGroup.rotation.y = ((rootGroup.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        const targetBodyY = state.lookX * 0.28 + state.dragVelX * 0.25;
        rootGroup.rotation.y += (targetBodyY - rootGroup.rotation.y) * Math.min(1, dt * 5.5);
      }

      if (ultActive && ultBodyRotX !== null) {
        if (uid === "omni_pulse" && ultProg >= 0.16 && ultProg < 0.56) {
          rootGroup.rotation.x = ultBodyRotX;
        } else {
          rootGroup.rotation.x += (ultBodyRotX - rootGroup.rotation.x) * smoothLerp;
        }
      } else {
        rootGroup.rotation.x = ((rootGroup.rotation.x + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        const targetPitchX = state.dragVelY * 0.2 + (state.mood === "sleeping" ? 0.14 : 0);
        rootGroup.rotation.x += (targetPitchX - rootGroup.rotation.x) * Math.min(1, dt * 8);
      }

      const targetBankZ =
        ultActive && ultBodyRotZ !== null
          ? ultBodyRotZ
          : -state.dragVelX * 0.36 + Math.sin(t * 1.35) * 0.045;
      rootGroup.rotation.z += (targetBankZ - rootGroup.rotation.z) * Math.min(1, dt * 8);

      const headTiltZ =
        ultActive && ultHeadZ !== null
          ? ultHeadZ
          : state.mood === "curious"
          ? 0.28
          : state.mood === "wink"
          ? -0.16
          : state.mood === "thinking"
          ? -0.18
          : Math.sin(t * 1.45) * 0.045;
      const targetHeadY = ultActive ? (ultHeadY !== null ? ultHeadY : 0) : state.lookX * 0.45;
      const targetHeadX =
        ultActive && ultHeadX !== null
          ? ultHeadX
          : state.mood === "sleeping"
          ? 0.24 + Math.sin(t * 1.15) * 0.05
          : -state.lookY * 0.32;
      headGroup.rotation.y += (targetHeadY - headGroup.rotation.y) * Math.min(1, dt * 8.5);
      headGroup.rotation.x += (targetHeadX - headGroup.rotation.x) * Math.min(1, dt * 8.5);
      headGroup.rotation.z += (headTiltZ - headGroup.rotation.z) * Math.min(1, dt * 7.5);

      if (antennaPivot) {
        antennaPivot.rotation.z = Math.sin(t * (ultActive ? 12 : 3.1)) * (ultActive ? 0.28 : 0.14) - state.dragVelX * 0.3;
      }
      if (haloGroup) {
        const haloBoost = ultActive && uid === "solar_judgment" && ultProg >= 0.22;
        haloGroup.rotation.y = t * (haloBoost ? 7.0 : ultActive ? 4.2 : 1.15);
        const targetHaloScale = haloBoost ? 1.65 : ultActive ? 1.25 : 1.0;
        haloGroup.scale.setScalar(haloGroup.scale.x + (targetHaloScale - haloGroup.scale.x) * smoothLerp);
        haloGroup.position.y = 0.72 + Math.sin(t * 2.6) * 0.035 + (haloBoost ? 0.24 : ultActive ? 0.10 : 0);
      }
      if (crownGroup) {
        const crownBoost = ultActive && uid === "emerald_tempest" && ultProg >= 0.18;
        crownGroup.rotation.y = t * (crownBoost ? 7.5 : ultActive ? 4.5 : 0.7);
        const targetCrownScale = crownBoost ? 1.38 : 1.0;
        crownGroup.scale.setScalar(crownGroup.scale.x + (targetCrownScale - crownGroup.scale.x) * smoothLerp);
        crownGroup.position.y = 0.67 + Math.sin(t * 2.8) * 0.035 + (crownBoost ? 0.30 : ultActive ? 0.16 : 0);
      }
      if (sakuraFlower) {
        sakuraFlower.rotation.z = -0.18 + Math.sin(t * (ultActive ? 9 : 2.5)) * (ultActive ? 0.22 : 0.1);
      }

      // Arms (Fully synced to 3-phase Ultimate Poses!)
      if (ultActive) {
        leftArmPivot.rotation.z += (ultLArmZ - leftArmPivot.rotation.z) * smoothLerp;
        leftArmPivot.rotation.x += (ultLArmX - leftArmPivot.rotation.x) * smoothLerp;
        rightArmPivot.rotation.z += (ultRArmZ - rightArmPivot.rotation.z) * smoothLerp;
        rightArmPivot.rotation.x += (ultRArmX - rightArmPivot.rotation.x) * smoothLerp;
      } else if (state.mood === "happy" || state.doubleHopTimer > 0) {
        leftArmPivot.rotation.x *= 0.85;
        rightArmPivot.rotation.x *= 0.85;
        leftArmPivot.rotation.z = -2.45 + Math.sin(t * 14) * 0.25;
        rightArmPivot.rotation.z = 2.45 - Math.sin(t * 14) * 0.25;
      } else if (state.waveTimer > 0) {
        leftArmPivot.rotation.x *= 0.85;
        rightArmPivot.rotation.x *= 0.85;
        rightArmPivot.rotation.z = 2.3 + Math.sin(t * 15) * 0.36;
        leftArmPivot.rotation.z = -0.2 + Math.sin(t * 2.2) * 0.08;
      } else if (state.mood === "thinking") {
        leftArmPivot.rotation.x *= 0.85;
        rightArmPivot.rotation.z = 1.05;
        rightArmPivot.rotation.x = -0.65;
        leftArmPivot.rotation.z = -0.18;
      } else {
        leftArmPivot.rotation.x *= 0.88;
        rightArmPivot.rotation.x *= 0.88;
        leftArmPivot.rotation.z = -0.22 + Math.sin(t * 2.2) * 0.11;
        rightArmPivot.rotation.z = 0.22 - Math.sin(t * 2.2) * 0.11;
      }

      // Articulated 3D Wings (Synced per Ultimate Pose!)
      if (leftWingPivot && rightWingPivot) {
        if (ultActive && ultWingMode === "seraph_tuck") {
          rightWingPivot.rotation.y += (-0.95 - rightWingPivot.rotation.y) * smoothLerp;
          leftWingPivot.rotation.y += (0.95 - leftWingPivot.rotation.y) * smoothLerp;
          rightWingPivot.rotation.z += (-0.28 - rightWingPivot.rotation.z) * smoothLerp;
          leftWingPivot.rotation.z += (0.28 - leftWingPivot.rotation.z) * smoothLerp;
        } else if (ultActive && ultWingMode === "seraph_flare") {
          // Wide-open majestic Archangel spread with subtle radiant tremor
          const tremor = Math.sin(t * 14) * 0.06;
          rightWingPivot.rotation.y += (0.08 + tremor - rightWingPivot.rotation.y) * smoothLerp;
          leftWingPivot.rotation.y += (-0.08 - tremor - leftWingPivot.rotation.y) * smoothLerp;
          rightWingPivot.rotation.z += (0.26 - rightWingPivot.rotation.z) * smoothLerp;
          leftWingPivot.rotation.z += (-0.26 - leftWingPivot.rotation.z) * smoothLerp;
        } else if (ultActive && ultWingMode === "jet_sweep") {
          // Swept back cyber jet-booster stance
          const vib = Math.sin(t * 40) * 0.05;
          rightWingPivot.rotation.y += (-0.78 + vib - rightWingPivot.rotation.y) * smoothLerp;
          leftWingPivot.rotation.y += (0.78 - vib - leftWingPivot.rotation.y) * smoothLerp;
          rightWingPivot.rotation.z += (-0.18 - rightWingPivot.rotation.z) * smoothLerp;
          leftWingPivot.rotation.z += (0.18 - leftWingPivot.rotation.z) * smoothLerp;
        } else {
          const fastFlap = ultActive || state.isDragging || state.mood === "happy" || state.doubleHopTimer > 0;
          const flapSpeed = ultWingMode === "sakura_flutter" ? 13 : ultWingMode === "cyclone" ? 18 : fastFlap ? 11 : state.isHovered ? 7.2 : state.mood === "sleeping" ? 1.5 : 4.0;
          const flapAmp = ultWingMode === "sakura_flutter" ? 0.56 : ultWingMode === "cyclone" ? 0.65 : state.mood === "sleeping" ? 0.12 : fastFlap ? 0.48 : 0.32;
          const flap = Math.sin(t * flapSpeed) * flapAmp;
          rightWingPivot.rotation.y = -0.22 - flap;
          leftWingPivot.rotation.y = 0.22 + flap;
          rightWingPivot.rotation.z = Math.cos(t * flapSpeed) * 0.11;
          leftWingPivot.rotation.z = -Math.cos(t * flapSpeed) * 0.11;
        }
      }

      // Kitsune Tails (Silk-ribbon ripple during Sakura Ultimate!)
      for (let i = 0; i < tails.length; i++) {
        const tailAmp = ultActive ? 0.48 : 0.19;
        tails[i].pivot.rotation.z = tails[i].baseZ + Math.sin(t * (ultActive ? 9.5 : 3.2) + i * 1.15) * tailAmp;
      }

      // Core & Thruster
      const pulse = (ultActive ? 1.25 : 0.9) + 0.25 * Math.sin(t * (ultActive ? 14 : 3.8));
      coreGlow.scale.set(pulse, pulse, 0.45);
      thrusterFlame.scale.set(
        0.88 + 0.18 * Math.sin(t * 14),
        (ultActive ? 1.4 : 0.85) + 0.25 * Math.cos(t * 18),
        0.88 + 0.18 * Math.sin(t * 14)
      );

      // Subtle 4D Fresnel Rim-Outline Breathing & Ultimate Charge Pulse
      const targetRim = ultActive
        ? baseRimIntensity + 0.48 + Math.sin(t * 14) * 0.12
        : baseRimIntensity + Math.sin(t * 2.4) * 0.05;
      fresnelRimMat.uniforms.uIntensity.value +=
        (targetRim - fresnelRimMat.uniforms.uIntensity.value) * Math.min(1, dt * 8);

      // Soft Volumetric Background Glow (Cahaya Samar — Zero Rigid Rings!)
      if (softAuraCore) {
        const corePulse = (ultActive ? 3.25 : 2.65) + Math.sin(t * 2.1) * 0.16;
        softAuraCore.scale.set(corePulse, corePulse, 1);
        softAuraCore.position.y = 0.02 + rootGroup.position.y * 0.55;
        softAuraCore.position.x = rootGroup.position.x * 0.55;
        const baseCoreOp = theme.preset === "sakura_kitsune" ? 0.34 : 0.42;
        softAuraCore.material.opacity = ultActive
          ? Math.min(0.82, baseCoreOp + 0.36)
          : baseCoreOp + Math.sin(t * 2.1) * 0.05;
      }
      if (softAuraOuter) {
        const outerPulse = (ultActive ? 4.05 : 3.45) + Math.cos(t * 1.55) * 0.2;
        softAuraOuter.scale.set(outerPulse, outerPulse * 0.94, 1);
        softAuraOuter.position.x = Math.sin(t * 0.8) * 0.12 + rootGroup.position.x * 0.35;
        softAuraOuter.position.y = -0.04 + Math.cos(t * 0.9) * 0.08 + rootGroup.position.y * 0.35;
        const baseOutOp = theme.preset === "sakura_kitsune" ? 0.22 : 0.26;
        softAuraOuter.material.opacity = ultActive
          ? Math.min(0.58, baseOutOp + 0.26)
          : baseOutOp + Math.cos(t * 1.55) * 0.04;
      }

      // REALISTIC FALLING & FLUTTERING 3D SAKURA PETALS!
      for (const p of fallingPetals) {
        const speedMul = ultActive ? 2.6 : 1.0;
        p.mesh.position.y -= p.fallSpeed * dt * speedMul;
        p.mesh.position.x +=
          (p.driftX + Math.sin(t * p.swayFreq + p.phase) * p.swayAmp) * dt * speedMul;
        p.mesh.rotation.x += p.rotSpeedX * dt * speedMul;
        p.mesh.rotation.y += p.rotSpeedY * dt * speedMul;
        p.mesh.rotation.z += p.rotSpeedZ * dt * speedMul;

        // Wrap seamlessly back to top-right when drifting out of frame
        if (p.mesh.position.y < -1.45 || p.mesh.position.x < -1.55) {
          p.mesh.position.y = 1.35 + Math.random() * 0.35;
          p.mesh.position.x = -0.6 + Math.random() * 2.1;
        }
      }

      // Ethereal rising & shimmering light-motes for premium skins
      for (const sp of auraOrbiters) {
        const speedMul = ultActive ? 2.8 : 1.0;
        sp.yStart += sp.riseSpeed * dt * speedMul;
        if (sp.yStart > 1.35) {
          sp.yStart = -1.25;
          sp.xAnchor = (Math.random() - 0.5) * 2.1;
        }
        const x = sp.xAnchor + Math.sin(t * sp.swayFreq + sp.phase) * sp.swayAmp;
        const z = sp.zBase + Math.cos(t * 1.6 + sp.phase) * 0.14;
        sp.mesh.position.set(x, sp.yStart, z);
        const twinkle = 0.72 + 0.28 * Math.sin(t * 3.8 + sp.phase);
        const s = sp.baseSize * (ultActive ? 1.35 : 1.0) * twinkle;
        sp.mesh.scale.set(s, s, 1);
        const edgeFade = 1 - Math.pow(Math.min(1, Math.abs(sp.yStart) / 1.35), 2);
        sp.mesh.material.opacity = edgeFade * (ultActive ? 0.92 : 0.72) * twinkle;
      }

      // Update Ultimate Shockwave Rings
      for (let i = ultShockwaves.length - 1; i >= 0; i--) {
        const sw = ultShockwaves[i];
        sw.age += dt;
        const prog = sw.age / sw.duration;
        if (prog >= 1) {
          stageGroup.remove(sw.mesh);
          sw.mesh.geometry.dispose();
          sw.mesh.material.dispose();
          ultShockwaves.splice(i, 1);
          continue;
        }
        const easeOut = 1 - Math.pow(1 - prog, 3);
        sw.mesh.scale.setScalar(0.5 + easeOut * sw.maxScale);
        sw.mesh.material.opacity = (1 - prog) * 0.92;
      }

      // Update Ultimate Vortex Particles
      for (let i = ultParticles.length - 1; i >= 0; i--) {
        const p = ultParticles[i];
        p.life -= dt * p.decay;
        if (p.life <= 0) {
          stageGroup.remove(p.mesh);
          p.mesh.material.dispose();
          ultParticles.splice(i, 1);
          continue;
        }
        p.angle += p.angularVel * dt;
        p.radius += p.expandVel * dt;
        p.mesh.position.x = Math.cos(p.angle) * p.radius;
        p.mesh.position.z = Math.sin(p.angle) * p.radius * 0.7;
        p.mesh.position.y += p.vy * dt;
        p.mesh.rotation.x += dt * 5;
        p.mesh.rotation.y += dt * 6;
        p.mesh.scale.setScalar(Math.min(1.15, p.life * 1.35));
        p.mesh.material.opacity = Math.min(1, p.life * 1.2);
      }

      // Burst particles
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const p = burstParticles[i];
        p.life -= dt * 1.1;
        if (p.life <= 0) {
          stageGroup.remove(p.mesh);
          p.mesh.material.dispose();
          burstParticles.splice(i, 1);
          continue;
        }
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.y += dt * 5;
        p.mesh.scale.setScalar(p.life);
        p.mesh.material.opacity = p.life;
      }

      faceCtrl.draw({
        mood: state.mood,
        blink: state.blinkProgress,
        lookX: state.lookX,
        lookY: state.lookY,
        time: t,
        blush: state.blush,
        ultimateActive: ultActive,
      });
      faceTex.needsUpdate = true;

      renderer.render(scene, camera);
    }

    animate();

    function resize(w, h) {
      if (state.disposed) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    function dispose() {
      if (state.disposed) return;
      state.disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      faceTex.dispose();
      auraTextures.forEach((tex) => tex.dispose());
      renderer.dispose();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    return {
      setMood,
      triggerHappy,
      triggerUltimate,
      getUltimateInfo: () => theme.ultimate,
      setCursorTarget,
      setDragVelocity,
      setHovered,
      resize,
      dispose,
      isPremium: theme.isPremium,
      accentHex: theme.accentHex,
      secondaryHex: theme.secondaryHex,
    };
  }

  window.OmniPet3D = {
    create: createPetInstance,
    hasPremiumAura,
    resolveTheme,
  };
})();
