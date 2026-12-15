(function () {
  let currentBundle = null;
  let currentCatalog = null;

  const viewLoading = document.getElementById("view-loading");
  const viewGate = document.getElementById("view-auth-gate");
  const viewDash = document.getElementById("view-dashboard");
  const dashAlert = document.getElementById("dashAlert");
  const gateAlert = document.getElementById("gateAlert");

  function showDashAlert(msg, type = "success") {
    dashAlert.textContent = msg;
    dashAlert.className = `alert ${type}`;
    setTimeout(() => dashAlert.classList.add("hidden"), 3500);
  }

  function showView(name) {
    viewLoading.classList.add("hidden");
    viewGate.classList.add("hidden");
    viewDash.classList.add("hidden");
    if (name === "loading") viewLoading.classList.remove("hidden");
    if (name === "gate") viewGate.classList.remove("hidden");
    if (name === "dash") viewDash.classList.remove("hidden");
  }

  let dashPet3D = null;
  let dashPetKey = "";
  let cardPets3D = [];
  let collectionCardSlots = [];
  let marketplaceCardSlots = [];
  let activeTabName = "chat";

  function disposeCardPets3D() {
    for (const p of cardPets3D) {
      try { p.dispose(); } catch (_) {}
    }
    cardPets3D = [];
  }

  function mountCardPetsForTab(tabName) {
    disposeCardPets3D();
    if (!window.OmniPet3D || !window.THREE) return;
    const slots = tabName === "collection" ? collectionCardSlots : tabName === "marketplace" ? marketplaceCardSlots : [];
    for (const slot of slots) {
      if (!slot.stageEl || !slot.stageEl.isConnected) continue;
      slot.stageEl.style.width = "124px";
      slot.stageEl.style.height = "124px";
      slot.stageEl.style.overflow = "visible";
      slot.stageEl.style.cursor = "pointer";
      try {
        const inst = window.OmniPet3D.create(slot.stageEl, {
          width: 124,
          height: 124,
          character: slot.character,
          skin: slot.skin,
          mood: "idle",
        });
        if (inst) {
          cardPets3D.push(inst);
          slot.cardEl.onmouseenter = () => inst.setHovered(true);
          slot.cardEl.onmouseleave = () => inst.setHovered(false);
          slot.stageEl.onclick = (e) => {
            e.stopPropagation();
            if (inst.triggerUltimate) {
              const info = inst.triggerUltimate();
              if (window.OmniUltimateFX) {
                const r = slot.stageEl.getBoundingClientRect();
                window.OmniUltimateFX.trigger(info.id, r.left + r.width / 2, r.top + r.height / 2);
              }
            }
          };
        }
      } catch (_) {}
    }
  }

  function renderActiveRobot(animation = "idle", expression = "neutral") {
    if (!currentBundle) return;
    const stage = document.getElementById("dashRobotStage");
    if (window.OmniPet3D && window.THREE) {
      const skinId = (currentBundle.active_skin && currentBundle.active_skin.id) || "none";
      const charId = (currentBundle.active_character && currentBundle.active_character.id) || "none";
      const key = `${charId}:${skinId}`;
      if (!dashPet3D || dashPetKey !== key) {
        if (dashPet3D) {
          try { dashPet3D.dispose(); } catch (_) {}
        }
        stage.style.width = "128px";
        stage.style.height = "128px";
        dashPet3D = window.OmniPet3D.create(stage, {
          width: 128,
          height: 128,
          character: currentBundle.active_character,
          skin: currentBundle.active_skin,
          mood: "idle",
        });
        dashPetKey = key;
        const ultBtn = document.getElementById("btnUltSkill");
        if (ultBtn && dashPet3D && dashPet3D.getUltimateInfo) {
          const info = dashPet3D.getUltimateInfo();
          ultBtn.textContent = `${info.icon} ${info.name}`;
        }
      }
      if (animation === "sparkle_spin" || animation === "dance") {
        dashPet3D.triggerHappy(true);
      } else if (animation === "happy") {
        dashPet3D.setMood("happy");
      } else if (animation === "thinking") {
        dashPet3D.setMood("thinking");
      } else if (animation === "sleeping") {
        dashPet3D.setMood("sleeping");
      } else {
        dashPet3D.setMood("idle");
      }
      return;
    }
    OmniMindRenderer.renderInto(
      stage,
      currentBundle.active_character,
      currentBundle.active_skin,
      { size: 104, animation, expression }
    );
  }

  
  const ultBtnEl = document.getElementById("btnUltSkill");
  if (ultBtnEl) {
    ultBtnEl.addEventListener("click", () => {
      if (dashPet3D && dashPet3D.triggerUltimate) {
        const info = dashPet3D.triggerUltimate();
        showDashAlert(info.banner || `${info.icon} ${info.name}!`, "success");
        if (window.OmniUltimateFX) {
          const st = document.getElementById("dashRobotStage");
          const r = st ? st.getBoundingClientRect() : { left: window.innerWidth / 2, top: 140, width: 0, height: 0 };
          window.OmniUltimateFX.trigger(info.id, r.left + r.width / 2, r.top + r.height / 2);
        }
      }
    });
  }

  window.addEventListener("pointermove", (e) => {
    if (!dashPet3D) return;
    const stage = document.getElementById("dashRobotStage");
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width) return;
    const nx = (e.clientX - (rect.left + rect.width / 2)) / 180;
    const ny = -(e.clientY - (rect.top + rect.height / 2)) / 180;
    dashPet3D.setCursorTarget(nx, ny);
  }, { passive: true });

  function renderDashboardState(bundle) {
    currentBundle = bundle;
    const u = bundle.user;
    document.getElementById("dashNickname").textContent = u.robot_nickname || "Omni";

    const badge = document.getElementById("dashTierBadge");
    badge.textContent = u.tier_label;
    badge.className = `tier-badge ${u.role === "admin" ? "admin" : u.ai_plan === "premium" ? "premium" : ""}`;

    const adminBtn = document.getElementById("btnAdminStudio");
    if (u.role === "admin") {
      adminBtn.classList.remove("hidden");
    } else {
      adminBtn.classList.add("hidden");
    }

    document.getElementById("dashCharName").textContent =
      (bundle.active_character && bundle.active_character.name) || "Omni Mini";
    document.getElementById("dashSkinName").textContent =
      (bundle.active_skin && bundle.active_skin.name) || "Classic Minimal White";

    renderActiveRobot("idle", "neutral");

    const s = u.settings || {};
    document.getElementById("setNickname").value = u.robot_nickname || "Omni";
    document.getElementById("setSize").value = s.size || 78;
    document.getElementById("setSizeVal").textContent = s.size || 78;
    document.getElementById("setPosition").value = s.position || "bottom-right";
    document.getElementById("setFloating").checked = s.floating_enabled !== false;
    document.getElementById("planLabel").textContent = u.ai_plan.toUpperCase();
  }

  async function loadCatalogAndRender() {
    currentCatalog = await OmniMindAPI.getCatalog();
    const charMap = {};
    (currentCatalog.characters || []).forEach((c) => (charMap[c.id] = c));

    const isAdmin = currentBundle.user.role === "admin";
    const activeSkinId = currentBundle.user.active_skin_id;

    const colHint = document.getElementById("collectionHint");
    colHint.textContent = isAdmin
      ? "Mode Admin aktif: Anda dapat menguji seluruh karakter & skin 3D tanpa pembelian."
      : `Anda memiliki ${currentBundle.owned_skin_ids.length} skin 3D terikat permanen pada akun ini.`;

    disposeCardPets3D();
    collectionCardSlots = [];
    marketplaceCardSlots = [];

    const colGrid = document.getElementById("collectionGrid");
    colGrid.innerHTML = "";
    const usableSkins = (currentCatalog.skins || []).filter((s) => s.can_equip);

    for (const skin of usableSkins) {
      const card = document.createElement("div");
      card.className = `skin-card ${skin.id === activeSkinId ? "equipped" : ""}`;
      const stage = document.createElement("div");
      stage.className = "card-3d-stage";
      if (!window.OmniPet3D || !window.THREE) {
        OmniMindRenderer.renderInto(stage, charMap[skin.character_id], skin, { size: 102, animation: "idle" });
      }
      card.appendChild(stage);
      collectionCardSlots.push({ cardEl: card, stageEl: stage, character: charMap[skin.character_id], skin });
      card.insertAdjacentHTML(
        "beforeend",
        `
        <div class="skin-name">${skin.name}</div>
        <div class="skin-sub">${skin.character_name}</div>
        ${skin.admin_preview_unlocked ? `<span class="badge-ltd">Admin Test</span>` : ""}
        <button class="btn btn-sm ${skin.id === activeSkinId ? "btn-secondary" : "btn-primary"} equip-btn"
                data-char="${skin.character_id}" data-skin="${skin.id}"
                ${skin.id === activeSkinId ? "disabled" : ""}>
          ${skin.id === activeSkinId ? "Aktif" : "Pakai"}
        </button>
      `
      );
      colGrid.appendChild(card);
    }

    const mktGrid = document.getElementById("marketplaceGrid");
    mktGrid.innerHTML = "";
    const marketSkins = (currentCatalog.skins || []).filter((s) => s.marketplace_available && s.is_active);

    for (const skin of marketSkins) {
      const card = document.createElement("div");
      card.className = "skin-card";
      const stage = document.createElement("div");
      stage.className = "card-3d-stage";
      if (!window.OmniPet3D || !window.THREE) {
        OmniMindRenderer.renderInto(stage, charMap[skin.character_id], skin, { size: 102, animation: "idle" });
      }
      card.appendChild(stage);
      marketplaceCardSlots.push({ cardEl: card, stageEl: stage, character: charMap[skin.character_id], skin });
      const priceText = skin.is_free ? "GRATIS" : `Rp ${Number(skin.price_idr).toLocaleString("id-ID")}`;
      const stockInfo =
        skin.is_limited_edition && skin.stock_remaining !== null ? ` • Sisa ${skin.stock_remaining}` : "";
      card.insertAdjacentHTML(
        "beforeend",
        `
        ${skin.is_limited_edition ? `<span class="badge-ltd">LIMITED ${skin.event_tag || ""}</span>` : ""}
        <div class="skin-name">${skin.name}</div>
        <div class="skin-sub">${priceText}${stockInfo}</div>
        <button class="btn btn-sm ${skin.owned ? "btn-secondary" : "btn-primary"} buy-btn"
                data-skin="${skin.id}" ${skin.owned ? "disabled" : ""}>
          ${skin.owned ? "Sudah Dimiliki" : skin.is_free ? "Klaim Gratis" : "Beli Skin"}
        </button>
      `
      );
      mktGrid.appendChild(card);
    }

    colGrid.querySelectorAll(".equip-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const res = await OmniMindAPI.equip(btn.dataset.char, btn.dataset.skin);
          await OmniMindAPI.syncPetToTabs(res);
          renderDashboardState(res);
          await loadCatalogAndRender();
          mountCardPetsForTab(activeTabName);
          showDashAlert(res.message, "success");
        } catch (err) {
          showDashAlert(err.message, "error");
        }
      });
    });

    mktGrid.querySelectorAll(".buy-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const res = await OmniMindAPI.purchaseSkin(btn.dataset.skin);
          await OmniMindAPI.syncPetToTabs(res);
          renderDashboardState(res);
          await loadCatalogAndRender();
          mountCardPetsForTab(activeTabName);
          showDashAlert(res.message, "success");
        } catch (err) {
          if (err.status === 402) {
            const base = await OmniMindAPI.getApiBase();
            showDashAlert("Membuka halaman pembayaran QRIS resmi...", "success");
            window.open(`${base}/#marketplace`, "_blank");
          } else {
            showDashAlert(err.message, "error");
          }
        }
      });
    });
  }

  async function loadChatHistory() {
    const box = document.getElementById("chatMessages");
    box.innerHTML = "";
    try {
      const res = await OmniMindAPI.chatHistory();
      if (!res.messages || res.messages.length === 0) {
        box.innerHTML = `<div class="msg assistant">Halo! Aku ${currentBundle.user.robot_nickname}. Tanyakan apa saja — fitur AI penuh aktif untuk semua pengguna!</div>`;
        return;
      }
      for (const m of res.messages) {
        const div = document.createElement("div");
        div.className = `msg ${m.role}`;
        div.textContent = m.content;
        box.appendChild(div);
      }
      box.scrollTop = box.scrollHeight;
    } catch (_) {}
  }

  async function init() {
    showView("loading");
    const token = await OmniMindAPI.getToken();
    if (!token) {
      OmniMindRenderer.renderInto(document.getElementById("gateRobot"), null, null, {
        size: 96,
        animation: "idle",
        expression: "neutral",
      });
      showView("gate");
      return;
    }

    try {
      const bundle = await OmniMindAPI.me();
      if (!bundle.user.onboarding_completed) {
        window.location.href = "../onboarding/onboarding.html";
        return;
      }
      await OmniMindAPI.syncPetToTabs(bundle);
      renderDashboardState(bundle);
      showView("dash");
      await Promise.all([loadCatalogAndRender(), loadChatHistory()]);
      mountCardPetsForTab(activeTabName);
    } catch (_) {
      OmniMindRenderer.renderInto(document.getElementById("gateRobot"), null, null, {
        size: 96,
        animation: "sleeping",
        expression: "sleepy",
      });
      showView("gate");
    }
  }

  document.getElementById("quickLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    gateAlert.classList.add("hidden");
    try {
      const email = document.getElementById("gateEmail").value.trim();
      const password = document.getElementById("gatePassword").value;
      const res = await OmniMindAPI.login({ email, password, device_info: "Extension Popup" });
      await OmniMindAPI.saveToken(res.session.token);
      await OmniMindAPI.syncPetToTabs(res);
      await init();
    } catch (err) {
      gateAlert.textContent = err.message;
      gateAlert.className = "alert error";
    }
  });

  document.getElementById("btnOpenOnboarding").addEventListener("click", () => {
    window.location.href = "../onboarding/onboarding.html";
  });

  const deskBtn = document.getElementById("btnDesktopMode");
  if (deskBtn) {
    deskBtn.addEventListener("click", () => {
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: "OMNIMIND_OPEN_DESKTOP_MODE" });
      }
    });
  }

  document.getElementById("btnLogout").addEventListener("click", async () => {
    await OmniMindAPI.logout();
    await init();
  });

  document.getElementById("btnAdminStudio").addEventListener("click", async () => {
    const base = await OmniMindAPI.getApiBase();
    window.open(`${base}/admin`, "_blank");
  });

  document.querySelectorAll(".tab").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      tabBtn.classList.add("active");
      activeTabName = tabBtn.dataset.tab;
      document.getElementById(`tab-${activeTabName}`).classList.add("active");
      mountCardPetsForTab(activeTabName);
    });
  });

  document.querySelectorAll(".anim-btn").forEach((btn) => {
    btn.addEventListener("click", () => renderActiveRobot(btn.dataset.anim, btn.dataset.exp));
  });

  document.getElementById("chatForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("chatInput");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";

    const box = document.getElementById("chatMessages");
    const uDiv = document.createElement("div");
    uDiv.className = "msg user";
    uDiv.textContent = text;
    box.appendChild(uDiv);
    box.scrollTop = box.scrollHeight;

    renderActiveRobot("thinking", "thinking");
    try {
      const res = await OmniMindAPI.chat(text);
      const aDiv = document.createElement("div");
      aDiv.className = "msg assistant";
      aDiv.textContent = res.reply;
      box.appendChild(aDiv);
      box.scrollTop = box.scrollHeight;
      renderActiveRobot(res.emotion === "sleepy" ? "sleeping" : "happy", res.emotion || "happy");
      setTimeout(() => renderActiveRobot("idle", "neutral"), 2200);
    } catch (err) {
      showDashAlert(err.message, "error");
      renderActiveRobot("idle", "neutral");
    }
  });

  const setSize = document.getElementById("setSize");
  setSize.addEventListener("input", () => {
    document.getElementById("setSizeVal").textContent = setSize.value;
  });

  document.getElementById("settingsForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await OmniMindAPI.updateSettings({
        robot_nickname: document.getElementById("setNickname").value.trim(),
        size: Number(setSize.value),
        position: document.getElementById("setPosition").value,
        floating_enabled: document.getElementById("setFloating").checked,
      });
      await OmniMindAPI.syncPetToTabs(res);
      renderDashboardState(res);
      showDashAlert(res.message, "success");
    } catch (err) {
      showDashAlert(err.message, "error");
    }
  });

  document.getElementById("btnTogglePlan").addEventListener("click", async () => {
    if (!currentBundle) return;
    const nextPlan = currentBundle.user.ai_plan === "free" ? "premium" : "free";
    try {
      const res = await OmniMindAPI.changeSubscription(nextPlan);
      renderDashboardState(res);
      showDashAlert(res.message, "success");
    } catch (err) {
      showDashAlert(err.message, "error");
    }
  });


  // ===== Cloud Server URL & Health Check (v7.0) =====
  async function initServerSettingsUI() {
    const input = document.getElementById("setApiBase");
    const statusEl = document.getElementById("serverHealthLabel");
    if (!input || !statusEl) return;
    const base = await OmniMindAPI.getApiBase();
    input.value = base;
    try {
      const h = await OmniMindAPI.checkHealth(base);
      const aiTxt = h.ai_ready ? `${h.ai_provider} (${h.ai_model})` : "Mode Lokal (isi GEMINI_API_KEY di server)";
      statusEl.textContent = `🟢 Terhubung v${h.version || "7.0"} • AI: ${aiTxt}`;
      statusEl.style.color = "#34d399";
    } catch (_) {
      statusEl.textContent = "🔴 Server belum terjangkau — pastikan backend aktif.";
      statusEl.style.color = "#f87171";
    }
  }

  const btnTestServer = document.getElementById("btnTestServer");
  if (btnTestServer) {
    btnTestServer.addEventListener("click", async () => {
      const input = document.getElementById("setApiBase");
      const statusEl = document.getElementById("serverHealthLabel");
      const url = (input.value || "").trim().replace(/\/+$/, "");
      if (!url) return;
      statusEl.textContent = "⏳ Memeriksa koneksi server...";
      statusEl.style.color = "#94a3b8";
      try {
        const h = await OmniMindAPI.checkHealth(url);
        await OmniMindAPI.setApiBase(url);
        const aiTxt = h.ai_ready ? `${h.ai_provider} (${h.ai_model})` : "Mode Lokal";
        statusEl.textContent = `🟢 Tersimpan! v${h.version || "7.0"} • AI: ${aiTxt}`;
        statusEl.style.color = "#34d399";
      } catch (err) {
        statusEl.textContent = `🔴 Gagal terhubung ke ${url} (${err.message})`;
        statusEl.style.color = "#f87171";
      }
    });
  }
  initServerSettingsUI();

  init();
})();
