(function () {
  const TOKEN_KEY = "omnimind_web_token";
  let currentBundle = null;
  let catalogData = { characters: [], skins: [] };
  let activeFilter = "all";
  let heroPet = null;
  let heroActiveSkin = null;
  let pendingRegEmail = "";
  let pendingBuySkin = null;
  const mountedCardPets = new Map();

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }
  function setToken(t) {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    const tok = getToken();
    if (tok && !opts.skipAuth) headers["Authorization"] = `Bearer ${tok}`;
    const res = await fetch(path, {
      method: opts.method || "GET",
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && !opts.skipAuth) setToken("");
      throw new Error(data.detail || `HTTP ${res.status}`);
    }
    return data;
  }

  function showNotice(el, msg, type = "success") {
    el.textContent = msg;
    el.className = `notice ${type}`;
  }

  function clearCardPets() {
    mountedCardPets.forEach((pet) => {
      try {
        pet.dispose();
      } catch (_) {}
    });
    mountedCardPets.clear();
  }

  function mountHeroPet(charObj, skinObj) {
    const stage = document.getElementById("heroPetStage");
    if (heroPet) {
      try {
        heroPet.dispose();
      } catch (_) {}
      heroPet = null;
    }
    stage.innerHTML = "";
    heroActiveSkin = skinObj;
    document.getElementById("heroSkinName").textContent = skinObj ? skinObj.name : "Omni Mini";
    if (window.OmniPet3D) {
      heroPet = window.OmniPet3D.create(stage, {
        width: 260,
        height: 260,
        character: charObj,
        skin: skinObj,
        mood: "idle",
      });
      stage.onmouseenter = () => heroPet && heroPet.setHovered(true);
      stage.onmouseleave = () => heroPet && heroPet.setHovered(false);
      stage.onclick = () => heroPet && heroPet.triggerHappy(true);
    }
  }

  function triggerPetUltimate(petInst, stageEl) {
    if (!petInst) return;
    const info = petInst.triggerUltimate();
    if (window.OmniUltimateFX && stageEl) {
      const rect = stageEl.getBoundingClientRect();
      window.OmniUltimateFX.trigger(info.id, rect.left + rect.width / 2, rect.top + rect.height / 2);
    }
  }

  function renderHeroSwitcher() {
    const wrap = document.getElementById("heroSwitcher");
    wrap.innerHTML = "";
    const charMap = {};
    catalogData.characters.forEach((c) => (charMap[c.id] = c));
    const list = catalogData.skins.slice(0, 5);
    list.forEach((sk, idx) => {
      const btn = document.createElement("button");
      btn.className = `sw-chip ${heroActiveSkin && heroActiveSkin.id === sk.id ? "active" : ""}`;
      btn.textContent = sk.name.split(" ").slice(0, 2).join(" ");
      btn.addEventListener("click", () => {
        mountHeroPet(charMap[sk.character_id], sk);
        renderHeroSwitcher();
      });
      wrap.appendChild(btn);
      if (!heroActiveSkin && (sk.slug.includes("sakura") || idx === 0)) {
        mountHeroPet(charMap[sk.character_id], sk);
      }
    });
  }

  function renderMarketplace() {
    clearCardPets();
    const grid = document.getElementById("marketGrid");
    grid.innerHTML = "";
    const charMap = {};
    catalogData.characters.forEach((c) => (charMap[c.id] = c));

    const ownedIds = new Set((currentBundle && currentBundle.owned_skin_ids) || []);
    const activeSkinId = currentBundle && currentBundle.user ? currentBundle.user.active_skin_id : null;

    const filtered = catalogData.skins.filter((s) => {
      if (activeFilter === "limited") return s.is_limited_edition;
      if (activeFilter === "free") return s.is_free;
      return true;
    });

    filtered.forEach((skin) => {
      const ch = charMap[skin.character_id];
      const isOwned = ownedIds.has(skin.id) || skin.owned;
      const isActive = activeSkinId === skin.id;

      const card = document.createElement("div");
      card.className = "skin-card";

      const badgeHtml = skin.is_limited_edition
        ? `<span class="badge badge-limited">Limited Edition</span>`
        : skin.is_free
        ? `<span class="badge badge-free">Gratis</span>`
        : `<span class="badge badge-std">Premium 3D</span>`;

      const priceHtml = skin.is_free
        ? "Gratis"
        : `Rp ${Number(skin.price_idr).toLocaleString("id-ID")}`;

      card.innerHTML = `
        <div class="skin-badges">
          ${badgeHtml}
          <span class="muted" style="font-size:11px;">${skin.character_name || (ch && ch.name) || "Omni"}</span>
        </div>
        <div class="card-pet-stage"></div>
        <div class="skin-title">${skin.name}</div>
        <div class="skin-sub">${skin.description || "Skin 3D eksklusif OmniMind"}</div>
        <div class="skin-price">${priceHtml}</div>
        <div class="card-actions">
          <button class="btn btn-ult btn-sm btn-try-ult">⚡ Ultimate</button>
          <button class="btn ${isOwned ? "btn-owned" : "btn-primary"} btn-sm btn-buy-act">
            ${isActive ? "Sedang Dipakai" : isOwned ? "Pakai Skin" : skin.is_free ? "Gratis" : "Beli Skin"}
          </button>
        </div>
      `;
      grid.appendChild(card);

      const stageEl = card.querySelector(".card-pet-stage");
      let petInst = null;
      if (window.OmniPet3D) {
        petInst = window.OmniPet3D.create(stageEl, {
          width: 176,
          height: 176,
          character: ch,
          skin,
          mood: "idle",
        });
        mountedCardPets.set(stageEl, petInst);
        stageEl.onmouseenter = () => petInst.setHovered(true);
        stageEl.onmouseleave = () => petInst.setHovered(false);
        stageEl.onclick = () => petInst.triggerHappy(true);
      }

      card.querySelector(".btn-try-ult").addEventListener("click", () => {
        triggerPetUltimate(petInst, stageEl);
      });

      const buyBtn = card.querySelector(".btn-buy-act");
      buyBtn.addEventListener("click", async () => {
        if (!currentBundle) {
          openAuthModal("login");
          return;
        }
        if (isOwned || skin.is_free) {
          if (isActive) return;
          try {
            const res = await api("/api/pet/equip", {
              method: "POST",
              body: { character_id: skin.character_id, skin_id: skin.id },
            });
            currentBundle = res;
            showNotice(document.getElementById("storeNotice"), `Skin "${skin.name}" aktif! Otomatis sinkron ke ekstensi Chrome.`, "success");
            renderMarketplace();
            renderCollection();
          } catch (err) {
            showNotice(document.getElementById("storeNotice"), err.message, "error");
          }
        } else {
          openCheckoutModal(skin);
        }
      });
    });
  }

  function renderCollection() {
    const sec = document.getElementById("koleksi");
    const grid = document.getElementById("collectionGrid");
    if (!currentBundle || !currentBundle.owned_skins) {
      sec.classList.add("hidden");
      return;
    }
    sec.classList.remove("hidden");
    grid.innerHTML = "";
    const activeId = currentBundle.user.active_skin_id;

    currentBundle.owned_skins.forEach((skin) => {
      const card = document.createElement("div");
      card.className = "skin-card";
      const isActive = skin.id === activeId;
      card.innerHTML = `
        <div class="skin-badges">
          <span class="badge badge-free">Dimiliki Permanen</span>
        </div>
        <div class="skin-title" style="margin-top:8px;">${skin.name}</div>
        <div class="skin-sub">${skin.description || ""}</div>
        <button class="btn ${isActive ? "btn-owned" : "btn-primary"} btn-sm" style="width:100%;margin-top:10px;">
          ${isActive ? "Aktif Sekarang" : "Pakai Skin Ini"}
        </button>
      `;
      card.querySelector("button").addEventListener("click", async () => {
        if (isActive) return;
        const res = await api("/api/pet/equip", {
          method: "POST",
          body: { character_id: skin.character_id, skin_id: skin.id },
        });
        currentBundle = res;
        renderMarketplace();
        renderCollection();
      });
      grid.appendChild(card);
    });
  }

  function updateNavUser() {
    const chip = document.getElementById("userChip");
    const btnAuth = document.getElementById("btnOpenAuth");
    const btnOut = document.getElementById("btnLogoutWeb");
    const navKol = document.getElementById("navKoleksi");
    const navAdm = document.getElementById("navAdmin");

    if (currentBundle && currentBundle.user) {
      const u = currentBundle.user;
      chip.textContent = `${u.display_name} (${u.tier_label})`;
      chip.classList.remove("hidden");
      btnAuth.classList.add("hidden");
      btnOut.classList.remove("hidden");
      navKol.classList.remove("hidden");
      if (u.role === "admin") navAdm.classList.remove("hidden");
      else navAdm.classList.add("hidden");
    } else {
      chip.classList.add("hidden");
      btnAuth.classList.remove("hidden");
      btnOut.classList.add("hidden");
      navKol.classList.add("hidden");
      navAdm.classList.add("hidden");
    }
  }

  // Modals
  function openAuthModal(tab = "login") {
    document.getElementById("authModal").classList.remove("hidden");
    document.getElementById("authAlert").classList.add("hidden");
    switchAuthTab(tab);
  }
  function closeAuthModal() {
    document.getElementById("authModal").classList.add("hidden");
  }
  function switchAuthTab(tab) {
    document.querySelectorAll(".m-tab").forEach((b) => b.classList.toggle("active", b.dataset.mtab === tab));
    document.getElementById("webLoginForm").classList.toggle("hidden", tab !== "login");
    document.getElementById("webRegForm").classList.toggle("hidden", tab !== "register");
    document.getElementById("webVerifyForm").classList.toggle("hidden", tab !== "verify");
  }

  let activeQrisOrder = null;

  async function openCheckoutModal(skin) {
    pendingBuySkin = skin;
    activeQrisOrder = null;
    const alertEl = document.getElementById("checkoutAlert");
    alertEl.classList.add("hidden");
    document.getElementById("checkoutSummary").innerHTML = "⏳ Membuat kode unik pesanan QRIS...";
    document.getElementById("checkoutModal").classList.remove("hidden");
    try {
      const res = await api("/api/orders/create", {
        method: "POST",
        body: { skin_id: skin.id, payment_method: "qris" },
      });
      activeQrisOrder = res.order;
      document.getElementById("qrisImg").src = res.qris_url || "/web-static/assets/qris-merchant.jpg";
      document.getElementById("checkoutSummary").innerHTML = `
        <div><strong>Item:</strong> ${res.skin_name}</div>
        <div><strong>Merchant QRIS:</strong> ${res.merchant_name}</div>
        <div><strong>ID Pesanan:</strong> <code>${res.order.id}</code></div>
        <div style="margin-top:6px;font-size:16px;color:#38bdf8;"><strong>Total Transfer Pas: Rp ${Number(res.order.total_pay_idr).toLocaleString("id-ID")}</strong></div>
        <div style="font-size:12px;color:#94a3b8;">(Harga Rp ${Number(res.order.amount_idr).toLocaleString("id-ID")} + Kode Unik Rp ${res.order.unique_code})</div>
      `;
    } catch (err) {
      showNotice(alertEl, err.message, "error");
    }
  }
  function closeCheckoutModal() {
    document.getElementById("checkoutModal").classList.add("hidden");
    pendingBuySkin = null;
  }

  // Events
  document.getElementById("btnOpenAuth").addEventListener("click", () => openAuthModal("login"));
  document.getElementById("btnCloseAuth").addEventListener("click", closeAuthModal);
  document.getElementById("authBackdrop").addEventListener("click", closeAuthModal);
  document.querySelectorAll(".m-tab").forEach((b) =>
    b.addEventListener("click", () => switchAuthTab(b.dataset.mtab))
  );

  document.getElementById("btnCloseCheckout").addEventListener("click", closeCheckoutModal);
  document.getElementById("checkoutBackdrop").addEventListener("click", closeCheckoutModal);

  document.getElementById("btnHeroUltimate").addEventListener("click", () => {
    triggerPetUltimate(heroPet, document.getElementById("heroPetStage"));
  });

  document.querySelectorAll(".pill").forEach((p) => {
    p.addEventListener("click", () => {
      document.querySelectorAll(".pill").forEach((x) => x.classList.remove("active"));
      p.classList.add("active");
      activeFilter = p.dataset.filter;
      renderMarketplace();
    });
  });

  document.getElementById("btnLogoutWeb").addEventListener("click", async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch (_) {}
    setToken("");
    currentBundle = null;
    await loadAll();
  });

  document.getElementById("webLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/auth/login", {
        method: "POST",
        skipAuth: true,
        body: {
          email: document.getElementById("wLoginEmail").value.trim(),
          password: document.getElementById("wLoginPass").value,
          device_info: "OmniMind Web Storefront",
        },
      });
      setToken(res.session.token);
      closeAuthModal();
      await loadAll();
    } catch (err) {
      showNotice(document.getElementById("authAlert"), err.message, "error");
    }
  });

  document.getElementById("webRegForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/auth/register", {
        method: "POST",
        skipAuth: true,
        body: {
          display_name: document.getElementById("wRegName").value.trim(),
          email: document.getElementById("wRegEmail").value.trim(),
          password: document.getElementById("wRegPass").value,
          language: "id",
        },
      });
      pendingRegEmail = res.email;
      document.getElementById("wVerifyHint").textContent = res.dev_verification_code
        ? `Kode verifikasi kamu: ${res.dev_verification_code}`
        : `Masukkan kode verifikasi yang dikirim ke ${pendingRegEmail}`;
      switchAuthTab("verify");
    } catch (err) {
      showNotice(document.getElementById("authAlert"), err.message, "error");
    }
  });

  document.getElementById("webVerifyForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/auth/verify", {
        method: "POST",
        skipAuth: true,
        body: { email: pendingRegEmail, code: document.getElementById("wVerifyCode").value.trim() },
      });
      setToken(res.session.token);
      closeAuthModal();
      await loadAll();
    } catch (err) {
      showNotice(document.getElementById("authAlert"), err.message, "error");
    }
  });

  document.getElementById("qrisProofForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeQrisOrder) return;
    const alertEl = document.getElementById("checkoutAlert");
    const fileInput = document.getElementById("proofFile");
    if (!fileInput.files || !fileInput.files[0]) {
      showNotice(alertEl, "Pilih file screenshot bukti transfer QRIS terlebih dahulu.", "error");
      return;
    }
    try {
      const fd = new FormData();
      fd.append("payer_name", document.getElementById("payerName").value.trim());
      fd.append("payer_note", document.getElementById("payerNote").value.trim());
      fd.append("proof_file", fileInput.files[0]);

      const res = await fetch(`/api/orders/${activeQrisOrder.id}/proof`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);

      const boughtName = pendingBuySkin ? pendingBuySkin.name : "Skin";
      e.target.reset();
      closeCheckoutModal();
      showNotice(
        document.getElementById("storeNotice"),
        `⏳ Bukti QRIS untuk "${boughtName}" terkirim! Menunggu verifikasi Admin sebelum skin aktif permanen.`,
        "success"
      );
      await loadAll();
    } catch (err) {
      showNotice(alertEl, err.message, "error");
    }
  });

  async function loadAll() {
    if (getToken()) {
      try {
        currentBundle = await api("/api/auth/me");
      } catch (_) {
        currentBundle = null;
      }
    }
    if (currentBundle) {
      catalogData = await api("/api/marketplace/catalog");
    } else {
      catalogData = await api("/api/public/catalog", { skipAuth: true });
    }
    updateNavUser();
    renderHeroSwitcher();
    renderMarketplace();
    renderCollection();
    await renderMyOrders();
  }

  async function renderMyOrders() {
    const box = document.getElementById("myOrdersBox");
    if (!box) return;
    if (!currentBundle) {
      box.innerHTML = "";
      return;
    }
    try {
      const res = await api("/api/orders/my");
      const orders = res.orders || [];
      if (!orders.length) {
        box.innerHTML = "";
        return;
      }
      const badge = (st) =>
        st === "approved"
          ? '<span class="badge badge-free">✅ Disetujui</span>'
          : st === "waiting_verification"
          ? '<span class="badge badge-std">⏳ Menunggu Verifikasi Admin</span>'
          : st === "rejected"
          ? '<span class="badge badge-limited">❌ Ditolak</span>'
          : '<span class="badge badge-std">💳 Menunggu Bukti Transfer</span>';
      box.innerHTML = `
        <div class="feature-card" style="padding:16px;">
          <h3 style="margin:0 0 10px;font-size:15px;">Status Pesanan QRIS Saya</h3>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${orders
              .map(
                (o) => `
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(2,6,23,0.45);font-size:13px;">
                <div><strong>${o.skin_name}</strong> • Rp ${Number(o.total_pay_idr).toLocaleString("id-ID")} <span class="muted">(${o.id})</span></div>
                <div>${badge(o.status)}</div>
              </div>`
              )
              .join("")}
          </div>
        </div>
      `;
    } catch (_) {
      box.innerHTML = "";
    }
  }

  loadAll();
})();
