(function () {
  const API_BASE = window.location.origin;
  let adminToken = sessionStorage.getItem("omnimind_admin_token") || "";
  let charactersCache = [];
  let livePreviewPet = null;
  const mountedAdminPets = [];

  function disposeAdminPets() {
    while (mountedAdminPets.length) {
      const p = mountedAdminPets.pop();
      try {
        p && p.dispose && p.dispose();
      } catch (_) {}
    }
  }

  function mountAdminPet3D(stageEl, charObj, skinObj, size, mood) {
    if (!stageEl) return null;
    stageEl.innerHTML = "";
    stageEl.style.width = `${size}px`;
    stageEl.style.height = `${size}px`;
    stageEl.style.margin = "0 auto";
    if (window.OmniPet3D) {
      const pet = window.OmniPet3D.create(stageEl, {
        width: size,
        height: size,
        character: charObj,
        skin: skinObj || null,
        mood: mood || "idle",
      });
      stageEl.style.cursor = "pointer";
      stageEl.onmouseenter = () => pet && pet.setHovered && pet.setHovered(true);
      stageEl.onmouseleave = () => pet && pet.setHovered && pet.setHovered(false);
      stageEl.onclick = () => pet && pet.triggerHappy && pet.triggerHappy(true);
      return pet;
    }
    if (window.OmniMindRenderer) {
      OmniMindRenderer.renderInto(stageEl, charObj, skinObj || null, { size, animation: mood || "idle", apiBase: API_BASE });
    }
    return null;
  }

  const loginGate = document.getElementById("loginGate");
  const studioApp = document.getElementById("studioApp");
  const loginAlert = document.getElementById("loginAlert");
  const studioAlert = document.getElementById("studioAlert");

  function showStudioAlert(msg, type = "success") {
    studioAlert.textContent = msg;
    studioAlert.className = `alert ${type}`;
    setTimeout(() => studioAlert.classList.add("hidden"), 4000);
  }

  async function api(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (!(options.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }
    if (adminToken) headers["Authorization"] = `Bearer ${adminToken}`;
    const res = await fetch(`${API_BASE}${path}`, {
      method: options.method || "GET",
      headers,
      body: options.body instanceof FormData ? options.body : options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
    return data;
  }

  function updateLiveCharacterPreview() {
    const mockChar = {
      name: document.getElementById("chName").value || "Preview Bot",
      asset_url: document.getElementById("chAssetUrl").value || "",
      shape_config: {
        head_shape: document.getElementById("chHead").value,
        antenna: document.getElementById("chAntenna").value,
        material: document.getElementById("chMaterial").value,
        primary_color: document.getElementById("chPrimary").value,
        secondary_color: document.getElementById("chSecondary").value,
        accent_color: document.getElementById("chAccent").value,
        visor_color: "#0F172A",
      },
    };
    const stage = document.getElementById("charLiveStage");
    if (livePreviewPet) {
      try {
        livePreviewPet.dispose();
      } catch (_) {}
      livePreviewPet = null;
    }
    const animVal = document.getElementById("previewAnim").value;
    const moodMap = { idle: "idle", thinking: "thinking", happy: "happy", sleeping: "sleep", levitate: "happy", hologram_pulse: "thinking", sparkle_spin: "happy" };
    livePreviewPet = mountAdminPet3D(stage, mockChar, null, 200, moodMap[animVal] || "idle");
  }

  async function loadAllAdminData() {
    const [ov, chRes, skRes, uRes, txRes, audRes, ordRes] = await Promise.all([
      api("/api/admin/overview"),
      api("/api/admin/characters"),
      api("/api/admin/skins"),
      api("/api/admin/users"),
      api("/api/admin/transactions"),
      api("/api/admin/audit-logs"),
      api("/api/admin/orders"),
    ]);

    // 0. QRIS Payment Verification Queue
    const ordList = document.getElementById("qrisOrdersList");
    if (ordList) {
      const orders = ordRes.orders || [];
      if (!orders.length) {
        ordList.innerHTML = '<div class="card muted">Belum ada pesanan QRIS masuk.</div>';
      } else {
        ordList.innerHTML = orders
          .map((o) => {
            const stBadge =
              o.status === "waiting_verification"
                ? '<span class="pill warn">⏳ Menunggu Verifikasi</span>'
                : o.status === "approved"
                ? '<span class="pill">✅ Disetujui</span>'
                : o.status === "rejected"
                ? '<span class="pill" style="background:rgba(239,68,68,.2);color:#fca5a5;">❌ Ditolak</span>'
                : '<span class="pill">Menunggu Bukti</span>';
            const proofHtml = o.proof_url
              ? `<a href="${o.proof_url}" target="_blank" style="display:inline-block;margin-top:8px;"><img src="${o.proof_url}" alt="Bukti QRIS" style="max-height:140px;border-radius:10px;border:1px solid rgba(148,163,184,.3);" /></a>`
              : '<div class="muted-sm" style="margin-top:6px;">Pembeli belum mengunggah bukti transfer.</div>';
            const actBtns =
              o.status !== "approved"
                ? `<div style="display:flex;gap:8px;margin-top:10px;">
                    <button class="btn btn-primary btn-sm ord-act-btn" data-id="${o.id}" data-act="approve">✅ Setujui &amp; Aktifkan Skin</button>
                    <button class="btn btn-secondary btn-sm ord-act-btn" data-id="${o.id}" data-act="reject">❌ Tolak</button>
                  </div>`
                : "";
            return `
              <div class="card">
                <div class="item-head">
                  <strong>${o.skin_name} — Rp ${Number(o.total_pay_idr).toLocaleString("id-ID")}</strong>
                  ${stBadge}
                </div>
                <div class="muted-sm">Pembeli: ${o.user_name} (${o.user_email}) • Order ID: ${o.id}</div>
                <div class="muted-sm">Pengirim: ${o.payer_name || "-"} • Catatan: ${o.payer_note || "-"}</div>
                ${proofHtml}
                ${actBtns}
              </div>`;
          })
          .join("");
        ordList.querySelectorAll(".ord-act-btn").forEach((btn) => {
          btn.addEventListener("click", async () => {
            try {
              const res = await api(`/api/admin/orders/${btn.dataset.id}/review`, {
                method: "POST",
                body: { action: btn.dataset.act, note: btn.dataset.act === "approve" ? "QRIS cocok" : "Dana belum masuk" },
              });
              showStudioAlert(
                res.status === "approved"
                  ? "Pembayaran QRIS disetujui! Skin kini aktif permanen di akun pembeli."
                  : "Pesanan QRIS ditolak."
              );
              await loadAllAdminData();
            } catch (err) {
              showStudioAlert(err.message, "error");
            }
          });
        });
      }
    }

    // 1. Overview KPIs
    const s = ov.stats;
    document.getElementById("kpiGrid").innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Total Pengguna</div><div class="kpi-val">${s.total_users}</div></div>
      <div class="kpi-card"><div class="kpi-label">Pengguna Premium</div><div class="kpi-val">${s.premium_users}</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Karakter</div><div class="kpi-val">${s.total_characters}</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Skin</div><div class="kpi-val">${s.total_skins}</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Transaksi</div><div class="kpi-val">${s.total_transactions}</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Pendapatan</div><div class="kpi-val">Rp ${Number(s.total_revenue_idr).toLocaleString("id-ID")}</div></div>
    `;

    // 2. Characters List + Dropdown for Skin Form
    charactersCache = chRes.characters || [];
    const skCharSelect = document.getElementById("skCharId");
    skCharSelect.innerHTML = charactersCache.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");

    disposeAdminPets();
    const chList = document.getElementById("charactersList");
    chList.innerHTML = "";
    for (const c of charactersCache) {
      const card = document.createElement("div");
      card.className = "item-card";
      const stage = document.createElement("div");
      stage.style.display = "flex";
      stage.style.justifyContent = "center";
      const chPet = mountAdminPet3D(stage, c, null, 128, "idle");
      if (chPet) mountedAdminPets.push(chPet);
      card.appendChild(stage);
      card.insertAdjacentHTML(
        "beforeend",
        `
        <div class="item-head">
          <strong>${c.name}</strong>
          ${c.is_default_free ? `<span class="pill">Default Free</span>` : `<span class="pill warn">${c.access_tier}</span>`}
        </div>
        <div class="muted">${c.description || "-"}</div>
        <button class="btn btn-secondary btn-sm set-default-btn" data-id="${c.id}" ${c.is_default_free ? "disabled" : ""}>
          ${c.is_default_free ? "Karakter Default Free Aktif" : "Jadikan Default Free"}
        </button>
      `
      );
      chList.appendChild(card);
    }

    chList.querySelectorAll(".set-default-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const res = await api(`/api/admin/characters/${btn.dataset.id}/set-default`, { method: "POST" });
          showStudioAlert(res.message);
          await loadAllAdminData();
        } catch (err) {
          showStudioAlert(err.message, "error");
        }
      });
    });

    // 3. Skins Catalog Manager
    const charMap = {};
    charactersCache.forEach((c) => (charMap[c.id] = c));
    const skList = document.getElementById("skinsList");
    skList.innerHTML = "";
    for (const sk of skRes.skins || []) {
      const card = document.createElement("div");
      card.className = "item-card";
      const stage = document.createElement("div");
      stage.style.display = "flex";
      stage.style.justifyContent = "center";
      const skPet = mountAdminPet3D(stage, charMap[sk.character_id], sk, 128, "idle");
      if (skPet) mountedAdminPets.push(skPet);
      card.appendChild(stage);
      card.insertAdjacentHTML(
        "beforeend",
        `
        <div class="item-head">
          <strong>${sk.name}</strong>
          <span class="pill ${sk.is_active ? "" : "off"}">${sk.is_active ? "Aktif" : "Nonaktif"}</span>
        </div>
        <div class="muted">${sk.character_name} • ${sk.is_free ? "GRATIS" : `Rp ${Number(sk.price_idr).toLocaleString("id-ID")}`}</div>
        <div class="muted-sm">Marketplace: ${sk.marketplace_available ? "Tersedia" : "Disembunyikan"} ${sk.is_limited_edition ? `• Limited (${sk.stock_remaining ?? "-"})` : ""}</div>
        <div class="grid-2">
          <button class="btn btn-secondary btn-sm toggle-active-btn" data-id="${sk.id}" data-active="${sk.is_active}">
            ${sk.is_active ? "Nonaktifkan" : "Aktifkan"}
          </button>
          <button class="btn btn-secondary btn-sm toggle-market-btn" data-id="${sk.id}" data-mkt="${sk.marketplace_available}">
            ${sk.marketplace_available ? "Tarik dr Pasar" : "Tampilkan"}
          </button>
        </div>
      `
      );
      skList.appendChild(card);
    }

    skList.querySelectorAll(".toggle-active-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const next = btn.dataset.active !== "true";
          const res = await api(`/api/admin/skins/${btn.dataset.id}`, {
            method: "PATCH",
            body: { is_active: next },
          });
          showStudioAlert(res.message);
          await loadAllAdminData();
        } catch (err) {
          showStudioAlert(err.message, "error");
        }
      });
    });

    skList.querySelectorAll(".toggle-market-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const next = btn.dataset.mkt !== "true";
          const res = await api(`/api/admin/skins/${btn.dataset.id}`, {
            method: "PATCH",
            body: { marketplace_available: next },
          });
          showStudioAlert(res.message);
          await loadAllAdminData();
        } catch (err) {
          showStudioAlert(err.message, "error");
        }
      });
    });

    // 4. Users & Transactions Tables
    document.getElementById("usersTable").innerHTML = `
      <thead><tr><th>Email</th><th>Nama</th><th>Role</th><th>AI Plan</th><th>Koleksi Skin</th></tr></thead>
      <tbody>
        ${(uRes.users || [])
          .map(
            (u) => `<tr>
              <td>${u.email}</td>
              <td>${u.display_name}</td>
              <td><strong>${u.role}</strong></td>
              <td>${u.ai_plan}</td>
              <td>${u.owned_skins_count} skin (${(u.owned_skins || []).map((x) => x.name).join(", ") || "-"})</td>
            </tr>`
          )
          .join("")}
      </tbody>
    `;

    document.getElementById("txTable").innerHTML = `
      <thead><tr><th>Resi</th><th>Pengguna</th><th>Skin</th><th>Nominal</th><th>Status</th><th>Waktu</th></tr></thead>
      <tbody>
        ${(txRes.transactions || [])
          .map(
            (t) => `<tr>
              <td><code>${t.receipt_code}</code></td>
              <td>${t.user_email}</td>
              <td>${t.skin_name}</td>
              <td>Rp ${Number(t.amount_idr).toLocaleString("id-ID")}</td>
              <td>${t.status}</td>
              <td>${t.created_at.slice(0, 19).replace("T", " ")}</td>
            </tr>`
          )
          .join("") || `<tr><td colspan="6" class="muted">Belum ada transaksi.</td></tr>`}
      </tbody>
    `;

    // 5. Audit & Account Status Logs
    document.getElementById("auditTable").innerHTML = `
      <thead><tr><th>Waktu</th><th>Admin</th><th>Aksi</th><th>Target</th><th>Detail</th></tr></thead>
      <tbody>
        ${(audRes.audit_logs || [])
          .map(
            (a) => `<tr>
              <td>${a.created_at.slice(0, 19).replace("T", " ")}</td>
              <td>${a.admin_email}</td>
              <td><strong>${a.action}</strong></td>
              <td>${a.target_type}:${a.target_id}</td>
              <td><code>${JSON.stringify(a.details)}</code></td>
            </tr>`
          )
          .join("") || `<tr><td colspan="5" class="muted">Belum ada log audit admin.</td></tr>`}
      </tbody>
    `;

    document.getElementById("statusLogTable").innerHTML = `
      <thead><tr><th>Waktu</th><th>Pengguna</th><th>Field</th><th>Lama → Baru</th><th>Alasan</th></tr></thead>
      <tbody>
        ${(audRes.account_status_logs || [])
          .map(
            (l) => `<tr>
              <td>${l.created_at.slice(0, 19).replace("T", " ")}</td>
              <td>${l.user_email}</td>
              <td>${l.field_changed}</td>
              <td>${l.old_value} → <strong>${l.new_value}</strong></td>
              <td>${l.reason}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    `;
  }

  async function verifyAndEnterStudio() {
    if (!adminToken) return;
    try {
      const me = await api("/api/auth/me");
      if (me.user.role !== "admin") {
        throw new Error("Akun ini bukan Admin. Akses Admin Character Studio ditolak oleh backend.");
      }
      document.getElementById("adminEmailDisplay").textContent = me.user.email;
      loginGate.classList.add("hidden");
      studioApp.classList.remove("hidden");
      updateLiveCharacterPreview();
      await loadAllAdminData();
    } catch (err) {
      adminToken = "";
      sessionStorage.removeItem("omnimind_admin_token");
      loginAlert.textContent = err.message;
      loginAlert.className = "alert error";
    }
  }

  // Event Listeners
  document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    loginAlert.classList.add("hidden");
    try {
      const email = document.getElementById("adminEmail").value.trim();
      const password = document.getElementById("adminPassword").value;
      const res = await api("/api/auth/login", {
        method: "POST",
        body: { email, password, device_info: "Admin Character Studio Web" },
      });
      if (res.user.role !== "admin") {
        throw new Error("Akses ditolak: akun tidak memiliki role Admin di backend.");
      }
      adminToken = res.session.token;
      sessionStorage.setItem("omnimind_admin_token", adminToken);
      await verifyAndEnterStudio();
    } catch (err) {
      loginAlert.textContent = err.message;
      loginAlert.className = "alert error";
    }
  });

  document.getElementById("btnAdminLogout").addEventListener("click", async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch (_) {}
    adminToken = "";
    sessionStorage.removeItem("omnimind_admin_token");
    studioApp.classList.add("hidden");
    loginGate.classList.remove("hidden");
  });

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`sec-${btn.dataset.section}`).classList.add("active");
    });
  });

  ["chHead", "chAntenna", "chMaterial", "chPrimary", "chSecondary", "chAccent", "previewAnim", "previewExp"].forEach(
    (id) => document.getElementById(id).addEventListener("input", updateLiveCharacterPreview)
  );

  // Modular Asset Upload
  document.getElementById("chAssetFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const statusEl = document.getElementById("chAssetStatus");
    statusEl.textContent = "Mengunggah aset...";
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api("/api/admin/assets/upload", { method: "POST", body: fd });
      document.getElementById("chAssetUrl").value = res.asset_url;
      statusEl.textContent = `Terunggah: ${res.asset_url}`;
      updateLiveCharacterPreview();
    } catch (err) {
      statusEl.textContent = `Gagal unggah: ${err.message}`;
    }
  });

  // Create Character
  document.getElementById("charForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: document.getElementById("chName").value.trim(),
        description: document.getElementById("chDesc").value.trim(),
        access_tier: document.getElementById("chTier").value,
        is_default_free: document.getElementById("chDefaultFree").checked,
        asset_url: document.getElementById("chAssetUrl").value.trim(),
        shape_config: {
          head_shape: document.getElementById("chHead").value,
          antenna: document.getElementById("chAntenna").value,
          material: document.getElementById("chMaterial").value,
          primary_color: document.getElementById("chPrimary").value,
          secondary_color: document.getElementById("chSecondary").value,
          accent_color: document.getElementById("chAccent").value,
          visor_color: "#0F172A",
        },
        animations: ["idle", "thinking", "happy", "sleeping", "levitate"],
        expressions: ["neutral", "happy", "thinking", "sleepy", "excited", "wink"],
      };
      const res = await api("/api/admin/characters", { method: "POST", body: payload });
      showStudioAlert(res.message);
      e.target.reset();
      document.getElementById("chAssetUrl").value = "";
      document.getElementById("chAssetStatus").textContent = "";
      updateLiveCharacterPreview();
      await loadAllAdminData();
    } catch (err) {
      showStudioAlert(err.message, "error");
    }
  });

  // Create Skin
  document.getElementById("skinForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const isLtd = document.getElementById("skIsLtd").checked;
      const stockVal = document.getElementById("skStock").value;
      const payload = {
        character_id: document.getElementById("skCharId").value,
        name: document.getElementById("skName").value.trim(),
        description: document.getElementById("skDesc").value.trim(),
        category: document.getElementById("skCategory").value,
        price_idr: Number(document.getElementById("skPrice").value || 0),
        is_free: document.getElementById("skIsFree").checked,
        is_limited_edition: isLtd,
        event_tag: document.getElementById("skEventTag").value.trim(),
        stock_limit: isLtd && stockVal ? Number(stockVal) : null,
        marketplace_available: document.getElementById("skMarket").checked,
        visual_config: {
          primary_color: document.getElementById("skPrimary").value,
          secondary_color: "#334155",
          accent_color: document.getElementById("skAccent").value,
          visor_color: "#020617",
          effect: document.getElementById("skEffect").value,
          accessory: document.getElementById("skAccessory").value,
        },
      };
      const res = await api("/api/admin/skins", { method: "POST", body: payload });
      showStudioAlert(res.message);
      e.target.reset();
      await loadAllAdminData();
    } catch (err) {
      showStudioAlert(err.message, "error");
    }
  });

  verifyAndEnterStudio();
})();
