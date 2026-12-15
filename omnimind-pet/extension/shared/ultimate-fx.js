/**
 * OmniMind Pet — Full-Viewport THICK HD Ultimate VFX & Premium Web Audio SFX Engine (v6.1)
 * - Ultra-lush, thick, multi-layered full-screen HD effects (zero square clipping!)
 * - Choreographed in exact phase-sync with each skin's unique 3D robot pose in pet3d-engine.js:
 *     1. sakura_storm      -> 145 lush multi-layered Sakura Petals + 5 thick silk wind ribbons + giant blooming 5-petal mandala + Pentatonic Harp/Wind Chimes
 *     2. solar_judgment    -> Blazing 2.2x-wide Heavenly 24K Gold Pillar + Triple Sacred Sun Mandala + 120 glowing feathers/sparks + Celestial Sub-Bass/Choir
 *     3. quantum_overdrive -> 10 thick white-core Neon Plasma Lightning Bolts + 5 thick Hex Cyber Shockwaves + 110 EMP light streaks + Sci-Fi Charge/EMP Drop
 *     4. emerald_tempest   -> 7 thick luminous Emerald-Gold Cyclone Tornado Ribbons + Base Vortex Ring + 110 gleaming crystals + Regal Fanfare
 *     5. omni_pulse        -> 4 thick glowing Cyan Plasma Shockwaves + 80 luminous starlight bursts + Glossy Harmonic Chime
 */
(function () {
  if (window.OmniUltimateFX) return;

  let audioCtx = null;

  function getAudioCtx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function createMasterBus(ctx, masterGainVal = 0.32) {
    const master = ctx.createGain();
    master.gain.value = masterGainVal;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;

    const delayL = ctx.createDelay(0.5);
    delayL.delayTime.value = 0.14;
    const delayR = ctx.createDelay(0.5);
    delayR.delayTime.value = 0.21;
    const fb = ctx.createGain();
    fb.gain.value = 0.36;
    const wet = ctx.createGain();
    wet.gain.value = 0.34;

    master.connect(comp);
    master.connect(delayL);
    delayL.connect(delayR);
    delayR.connect(fb);
    fb.connect(delayL);
    delayL.connect(wet);
    delayR.connect(wet);
    wet.connect(comp);
    comp.connect(ctx.destination);
    return master;
  }

  function playNoiseSweep(ctx, dest, startFreq, endFreq, duration, delay = 0, vol = 0.28, q = 2.5) {
    const now = ctx.currentTime + delay;
    const bufSize = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + duration * 0.22);
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  function playTone(ctx, dest, freq, type, duration, delay = 0, vol = 0.22, slideTo = null) {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + duration);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.04, duration * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0006, now + duration);

    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function playUltimateSFX(ultId) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const bus = createMasterBus(ctx, 0.32);

    if (ultId === "sakura_storm") {
      playNoiseSweep(ctx, bus, 420, 2800, 1.4, 0, 0.3, 3.0);
      playNoiseSweep(ctx, bus, 2100, 520, 1.6, 0.85, 0.22, 2.2);
      const notes = [523.25, 587.33, 659.25, 783.99, 1046.5, 1174.66, 1318.5, 1567.98, 2093.0];
      notes.forEach((f, i) => {
        playTone(ctx, bus, f, "triangle", 1.2, i * 0.075, 0.17);
        playTone(ctx, bus, f * 2, "sine", 0.9, i * 0.075 + 0.02, 0.08);
      });
      [523.25, 659.25, 1046.5].forEach((f) => playTone(ctx, bus, f, "sine", 1.7, 0.72, 0.12));
    } else if (ultId === "solar_judgment") {
      // Phase 1 charge -> Phase 2 (0.85s) massive heavenly beam drop!
      playNoiseSweep(ctx, bus, 180, 1600, 0.85, 0, 0.24, 2.2);
      playTone(ctx, bus, 160, "sine", 2.0, 0.78, 0.48, 38);
      const chord = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => {
        playTone(ctx, bus, f, "triangle", 2.2, 0.78 + i * 0.04, 0.15);
        playTone(ctx, bus, f * 1.004, "sawtooth", 1.9, 0.8 + i * 0.04, 0.045);
      });
      [1567.98, 2093.0, 2637.02].forEach((f, i) => {
        playTone(ctx, bus, f, "sine", 1.5, 1.05 + i * 0.12, 0.1);
      });
    } else if (ultId === "quantum_overdrive") {
      // Phase 1 crouch-charge (0..0.9s) -> Phase 2 EMP railgun blast!
      playTone(ctx, bus, 140, "sawtooth", 0.9, 0, 0.15, 1650);
      playNoiseSweep(ctx, bus, 350, 5200, 0.88, 0, 0.28, 4.0);
      playTone(ctx, bus, 210, "sine", 1.15, 0.88, 0.52, 34);
      playNoiseSweep(ctx, bus, 3600, 160, 0.95, 0.88, 0.38, 1.3);
      const arp = [440, 659.25, 880, 1174.66, 1318.5, 1760, 1318.5, 880];
      arp.forEach((f, i) => {
        playTone(ctx, bus, f, "square", 0.3, 0.92 + i * 0.065, 0.08);
        playTone(ctx, bus, f * 1.5, "sine", 0.38, 0.92 + i * 0.065, 0.09);
      });
    } else if (ultId === "emerald_tempest") {
      playNoiseSweep(ctx, bus, 240, 2600, 1.5, 0, 0.34, 2.6);
      playNoiseSweep(ctx, bus, 2000, 380, 1.4, 0.75, 0.25, 3.0);
      const fanfare = [329.63, 440, 554.37, 659.25, 880];
      fanfare.forEach((f, i) => {
        playTone(ctx, bus, f, "triangle", 1.3, i * 0.09, 0.18);
        playTone(ctx, bus, f * 2, "sine", 0.95, i * 0.09 + 0.03, 0.08);
      });
      [1318.5, 1760, 2217.46].forEach((f, i) => {
        playTone(ctx, bus, f, "sine", 1.2, 0.6 + i * 0.12, 0.1);
      });
    } else {
      playTone(ctx, bus, 523.25, "sine", 0.95, 0, 0.24, 1046.5);
      playTone(ctx, bus, 783.99, "triangle", 1.15, 0.12, 0.18);
      playTone(ctx, bus, 1046.5, "sine", 1.35, 0.24, 0.18);
      playTone(ctx, bus, 1567.98, "sine", 1.25, 0.38, 0.12);
    }
  }

  function playSoftChirpSFX() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const bus = createMasterBus(ctx, 0.14);
    playTone(ctx, bus, 784, "sine", 0.16, 0, 0.18, 1046.5);
    playTone(ctx, bus, 1174.6, "sine", 0.2, 0.07, 0.14);
  }

  function drawSakuraPetal2D(ctx, size, color) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-size * 0.58, -size * 0.35, -size * 0.68, -size * 1.12, -size * 0.17, -size * 1.38);
    ctx.lineTo(0, -size * 1.06);
    ctx.lineTo(size * 0.17, -size * 1.38);
    ctx.bezierCurveTo(size * 0.68, -size * 1.12, size * 0.58, -size * 0.35, 0, 0);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawThickLightning(ctx, x1, y1, x2, y2, depth, outerColor) {
    const pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
    for (let d = 0; d < depth; d++) {
      const next = [pts[0]];
      const spread = 42 / (d + 1);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        next.push({
          x: (a.x + b.x) / 2 + (Math.random() - 0.5) * spread,
          y: (a.y + b.y) / 2 + (Math.random() - 0.5) * spread,
        });
        next.push(b);
      }
      pts.length = 0;
      pts.push(...next);
    }
    // Outer thick neon glow pass
    ctx.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.strokeStyle = outerColor;
    ctx.lineWidth = 8.5;
    ctx.shadowColor = outerColor;
    ctx.shadowBlur = 24;
    ctx.stroke();

    // Inner razor-bright white-hot plasma core pass
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.6;
    ctx.shadowBlur = 8;
    ctx.stroke();
  }

  function playVisualOverlay(ultId, originX, originY) {
    const canvas = document.createElement("canvas");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    canvas.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483644;";
    document.documentElement.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const startTime = performance.now();
    const duration = 3400;
    const particles = [];

    if (ultId === "sakura_storm") {
      // 145 lush multi-layered sakura petals sweeping across 950px!
      const colors = ["#ff66ad", "#ffa6d0", "#f43f85", "#ffd6ea", "#fb7185"];
      for (let i = 0; i < 145; i++) {
        const burst = i < 45;
        particles.push({
          x: burst ? originX + (Math.random() - 0.5) * 90 : originX + 260 + Math.random() * 580,
          y: burst ? originY + (Math.random() - 0.5) * 90 : originY - 380 + Math.random() * 580,
          vx: -(250 + Math.random() * 440),
          vy: 100 + Math.random() * 230,
          size: 9 + Math.random() * 14,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          phase: Math.random() * Math.PI * 2,
          color: colors[i % colors.length],
        });
      }
    } else if (ultId === "solar_judgment") {
      // 120 bright golden celestial feathers & solar embers rising through the heavenly pillar
      for (let i = 0; i < 120; i++) {
        particles.push({
          x: originX + (Math.random() - 0.5) * 440,
          y: originY + 240 - Math.random() * 460,
          vx: (Math.random() - 0.5) * 85,
          vy: -(110 + Math.random() * 260),
          size: 6 + Math.random() * 12,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 4.5,
          color: i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? "#fde047" : "#f59e0b",
        });
      }
    } else if (ultId === "quantum_overdrive") {
      // 110 high-speed EMP neon streaks bursting radially after Phase 1 charge!
      for (let i = 0; i < 110; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 280 + Math.random() * 620;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          len: 22 + Math.random() * 42,
          angle: a,
          color: i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? "#c084fc" : "#38bdf8",
        });
      }
    } else if (ultId === "emerald_tempest") {
      // 115 gleaming emerald crystal shards & golden sparks spiraling skyward
      for (let i = 0; i < 115; i++) {
        particles.push({
          angle: Math.random() * Math.PI * 2,
          radius: 35 + Math.random() * 270,
          y: originY + 180 - Math.random() * 240,
          vy: -(130 + Math.random() * 250),
          vAngle: 3.8 + Math.random() * 4.2,
          size: 7 + Math.random() * 12,
          color: i % 3 === 0 ? "#fde047" : i % 2 === 0 ? "#10b981" : "#6ee7b7",
        });
      }
    } else {
      // 85 glowing cyan starlight orbs
      for (let i = 0; i < 85; i++) {
        const a = (i / 85) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 140 + Math.random() * 340;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 4 + Math.random() * 9,
          color: i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? "#38bdf8" : "#7dd3fc",
        });
      }
    }

    let last = startTime;

    function frame(now) {
      const elapsed = now - startTime;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = elapsed / duration;

      if (p >= 1) {
        canvas.remove();
        return;
      }

      ctx.clearRect(0, 0, W, H);
      const fadeIn = Math.min(1, p * 5.5);
      const fadeOut = Math.max(0, 1 - Math.max(0, (p - 0.74) / 0.26));
      const alpha = fadeIn * fadeOut;

      ctx.save();

      if (ultId === "sakura_storm") {
        // Thick glowing rose-blush aura flash behind robot
        const flashR = 160 + p * 260;
        const flashG = ctx.createRadialGradient(originX, originY, 15, originX, originY, flashR);
        flashG.addColorStop(0, `rgba(255, 130, 190, ${alpha * 0.55})`);
        flashG.addColorStop(0.5, `rgba(244, 63, 133, ${alpha * 0.28})`);
        flashG.addColorStop(1, "rgba(244, 63, 133, 0)");
        ctx.fillStyle = flashG;
        ctx.beginPath();
        ctx.arc(originX, originY, flashR, 0, Math.PI * 2);
        ctx.fill();

        // Giant blooming 5-petal sakura mandala (rich & thick!)
        const mandalaR = 110 + p * 360;
        ctx.save();
        ctx.translate(originX, originY);
        ctx.rotate(p * 1.5);
        ctx.globalAlpha = alpha * 0.65;
        ctx.shadowColor = "#f43f85";
        ctx.shadowBlur = 22;
        for (let i = 0; i < 5; i++) {
          ctx.rotate((Math.PI * 2) / 5);
          const grad = ctx.createRadialGradient(0, -mandalaR * 0.45, 10, 0, -mandalaR * 0.45, mandalaR * 0.6);
          grad.addColorStop(0, "rgba(255, 224, 240, 0.95)");
          grad.addColorStop(0.6, "rgba(244, 114, 182, 0.55)");
          grad.addColorStop(1, "rgba(244, 63, 133, 0)");
          drawSakuraPetal2D(ctx, mandalaR * 0.74, grad);
        }
        ctx.restore();

        // 5 THICK glowing silk wind-ribbons sweeping diagonally across 950px!
        ctx.save();
        ctx.globalAlpha = alpha * 0.8;
        ctx.lineCap = "round";
        for (let r = 0; r < 5; r++) {
          ctx.strokeStyle = r % 2 === 0 ? "#ff85c0" : "#ffd6ea";
          ctx.shadowColor = "#ec4899";
          ctx.shadowBlur = 18;
          ctx.lineWidth = 4.5 + (r % 3) * 2.5;
          ctx.beginPath();
          for (let s = 0; s <= 28; s++) {
            const frac = s / 28;
            const rx = originX + 440 - frac * 940 - p * 220;
            const ry = originY - 260 + frac * 420 + Math.sin(frac * 8 + p * 11 + r * 1.7) * 42 + (r - 2) * 46;
            if (s === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
          }
          ctx.stroke();
        }
        ctx.restore();

        // 145 lush sweeping sakura petals
        ctx.globalAlpha = alpha * 0.96;
        for (const pt of particles) {
          pt.x += pt.vx * dt;
          pt.y += (pt.vy + Math.sin(p * 14 + pt.phase) * 85) * dt;
          pt.rot += pt.vrot * dt;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.scale(1, 0.55 + 0.45 * Math.cos(p * 12 + pt.phase));
          ctx.shadowColor = "rgba(219, 39, 119, 0.55)";
          ctx.shadowBlur = 8;
          drawSakuraPetal2D(ctx, pt.size, pt.color);
          ctx.restore();
        }
      } else if (ultId === "solar_judgment") {
        // Phase 1 (0..0.24): Charging golden halo gather; Phase 2 (0.24..1.0): MASSIVE BLAZING HEAVENLY PILLAR!
        const impactP = Math.max(0, (p - 0.22) / 0.78);
        if (impactP > 0) {
          const beamW = (210 + Math.sin(p * 18) * 28) * Math.sin(Math.min(1, impactP * 1.15) * Math.PI);
          const beamGrad = ctx.createLinearGradient(originX - beamW, 0, originX + beamW, 0);
          beamGrad.addColorStop(0, "rgba(251, 191, 36, 0)");
          beamGrad.addColorStop(0.22, "rgba(245, 158, 11, 0.48)");
          beamGrad.addColorStop(0.42, "rgba(253, 224, 71, 0.85)");
          beamGrad.addColorStop(0.5, "rgba(255, 255, 245, 0.96)");
          beamGrad.addColorStop(0.58, "rgba(253, 224, 71, 0.85)");
          beamGrad.addColorStop(0.78, "rgba(245, 158, 11, 0.48)");
          beamGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
          ctx.globalAlpha = alpha;
          ctx.fillStyle = beamGrad;
          ctx.fillRect(originX - beamW, 0, beamW * 2, H);

          // Base solar explosion ring
          const baseGrad = ctx.createRadialGradient(originX, originY, 20, originX, originY, 280);
          baseGrad.addColorStop(0, `rgba(255, 253, 230, ${alpha * 0.85})`);
          baseGrad.addColorStop(0.45, `rgba(251, 191, 36, ${alpha * 0.48})`);
          baseGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
          ctx.fillStyle = baseGrad;
          ctx.beginPath();
          ctx.arc(originX, originY, 280, 0, Math.PI * 2);
          ctx.fill();
        }

        // Triple Concentric Sacred Golden Mandala (thick glowing strokes!)
        ctx.save();
        ctx.translate(originX, originY);
        ctx.rotate(p * 1.3);
        const crestR = 110 + p * 260;
        ctx.strokeStyle = "#fde047";
        ctx.shadowColor = "#f59e0b";
        ctx.shadowBlur = 24;
        ctx.globalAlpha = alpha * 0.92;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(0, 0, crestR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, crestR * 0.76, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * crestR * 0.72, Math.sin(a) * crestR * 0.72);
          ctx.lineTo(Math.cos(a) * crestR * 1.38, Math.sin(a) * crestR * 1.38);
          ctx.stroke();
        }
        ctx.restore();

        // 120 rising golden celestial feathers & sparks
        ctx.globalAlpha = alpha;
        for (const pt of particles) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.rot += pt.vrot * dt;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.fillStyle = pt.color;
          ctx.shadowColor = "#fbbf24";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(0, -pt.size);
          ctx.lineTo(pt.size * 0.55, 0);
          ctx.lineTo(0, pt.size);
          ctx.lineTo(-pt.size * 0.55, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (ultId === "quantum_overdrive") {
        // Phase 1 (0..0.28): Imploding plasma charge ring; Phase 2 (0.28..1.0): MASSIVE EMP BLAST!
        if (p < 0.28) {
          const chargeR = 260 * (1 - p / 0.28) + 45;
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 6;
          ctx.shadowColor = "#a855f7";
          ctx.shadowBlur = 24;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(originX, originY, chargeR, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const blastP = (p - 0.28) / 0.72;
          // 5 THICK Hexagonal Cyber Shockwaves!
          for (let k = 0; k < 5; k++) {
            const prog = Math.max(0, Math.min(1, blastP * 1.65 - k * 0.14));
            if (prog <= 0 || prog >= 1) continue;
            const rad = 60 + prog * 480;
            ctx.save();
            ctx.translate(originX, originY);
            ctx.rotate(k * 0.3 + blastP * 0.7);
            ctx.globalAlpha = (1 - prog) * 0.94;
            ctx.strokeStyle = k % 2 === 0 ? "#a855f7" : "#38bdf8";
            ctx.lineWidth = 7.5 * (1 - prog) + 2;
            ctx.shadowColor = ctx.strokeStyle;
            ctx.shadowBlur = 24;
            ctx.beginPath();
            for (let s = 0; s < 6; s++) {
              const a = (s / 6) * Math.PI * 2;
              if (s === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
              else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }

          // 10 THICK White-Core Plasma Lightning Bolts arcing 480px!
          if (blastP < 0.78) {
            ctx.save();
            ctx.globalAlpha = alpha * 0.96;
            for (let b = 0; b < 10; b++) {
              const ang = (b / 10) * Math.PI * 2 + Math.sin(p * 24 + b) * 0.35;
              const len = 240 + Math.random() * 260;
              drawThickLightning(
                ctx,
                originX,
                originY,
                originX + Math.cos(ang) * len,
                originY + Math.sin(ang) * len,
                3,
                b % 2 === 0 ? "#38bdf8" : "#c084fc"
              );
            }
            ctx.restore();
          }

          // 110 High-speed EMP light-streaks
          ctx.globalAlpha = alpha * 0.95;
          for (const pt of particles) {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            ctx.strokeStyle = pt.color;
            ctx.shadowColor = pt.color;
            ctx.shadowBlur = 12;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(pt.x - Math.cos(pt.angle) * pt.len, pt.y - Math.sin(pt.angle) * pt.len);
            ctx.stroke();
          }
        }
      } else if (ultId === "emerald_tempest") {
        // Thick glowing emerald vortex base flare
        const vg = ctx.createRadialGradient(originX, originY + 50, 15, originX, originY + 50, 260);
        vg.addColorStop(0, `rgba(16, 185, 129, ${alpha * 0.65})`);
        vg.addColorStop(0.5, `rgba(251, 191, 36, ${alpha * 0.25})`);
        vg.addColorStop(1, "rgba(16, 185, 129, 0)");
        ctx.fillStyle = vg;
        ctx.beginPath();
        ctx.arc(originX, originY + 50, 260, 0, Math.PI * 2);
        ctx.fill();

        // 7 THICK Luminous Emerald & Gold Cyclone Tornado Ribbons sweeping skyward!
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.lineCap = "round";
        for (let r = 0; r < 7; r++) {
          ctx.strokeStyle = r % 3 === 0 ? "#fde047" : r % 2 === 0 ? "#10b981" : "#6ee7b7";
          ctx.lineWidth = 5.5 + (r % 3) * 2.5;
          ctx.shadowColor = ctx.strokeStyle;
          ctx.shadowBlur = 22;
          ctx.beginPath();
          for (let s = 0; s <= 36; s++) {
            const frac = s / 36;
            const yPos = originY + 190 - frac * 560;
            const coneR = 52 + frac * 260;
            const ang = frac * 11 + p * 13 + (r * Math.PI * 2) / 7;
            const xPos = originX + Math.cos(ang) * coneR;
            if (s === 0) ctx.moveTo(xPos, yPos);
            else ctx.lineTo(xPos, yPos);
          }
          ctx.stroke();
        }
        ctx.restore();

        // 115 Gleaming Emerald Crystals & Gold Sparks
        ctx.globalAlpha = alpha;
        for (const pt of particles) {
          pt.angle += pt.vAngle * dt;
          pt.y += pt.vy * dt;
          pt.radius += 55 * dt;
          const px = originX + Math.cos(pt.angle) * pt.radius;
          const py = pt.y;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(pt.angle);
          ctx.fillStyle = pt.color;
          ctx.shadowColor = pt.color;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(0, -pt.size);
          ctx.lineTo(pt.size * 0.65, 0);
          ctx.lineTo(0, pt.size);
          ctx.lineTo(-pt.size * 0.65, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else {
        // 4 THICK Glowing Cyan Sonar Shockwaves + 85 bright starlight orbs
        for (let k = 0; k < 4; k++) {
          const prog = Math.max(0, Math.min(1, p * 1.55 - k * 0.16));
          if (prog <= 0 || prog >= 1) continue;
          const rad = 55 + prog * 420;
          ctx.globalAlpha = (1 - prog) * 0.92;
          ctx.strokeStyle = k % 2 === 0 ? "#38bdf8" : "#bae6fd";
          ctx.lineWidth = 8.5 * (1 - prog) + 2;
          ctx.shadowColor = "#0ea5e9";
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.arc(originX, originY, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = alpha;
        for (const pt of particles) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          ctx.fillStyle = pt.color;
          ctx.shadowColor = "#38bdf8";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  function trigger(ultId, originX, originY) {
    playUltimateSFX(ultId);
    playVisualOverlay(ultId, originX, originY);
  }

  window.OmniUltimateFX = {
    trigger,
    playUltimateSFX,
    playSoftChirpSFX,
  };
})();
