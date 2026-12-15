(function () {
  let pet3d = null;
  let currentData = null;
  let bannerTimer = null;

  const titleEl = document.getElementById("deskTitle");
  const hostEl = document.getElementById("deskCanvasHost");
  const bannerEl = document.getElementById("deskBanner");
  const ultBtn = document.getElementById("btnDeskUlt");
  const elusBtn = document.getElementById("btnDeskElus");
  const pipBtn = document.getElementById("btnAlwaysOnTop");
  const hintEl = document.getElementById("deskHint");

  function showBanner(text) {
    bannerEl.textContent = text;
    bannerEl.classList.add("show");
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => bannerEl.classList.remove("show"), 2900);
  }

  function mountPet(data) {
    currentData = data || {};
    const nick = currentData.nickname || "Omni";
    const skin = currentData.skin || null;
    const ch = currentData.character || null;
    titleEl.textContent = `${nick} • Desktop 3D`;

    if (pet3d) {
      try { pet3d.dispose(); } catch (_) {}
      pet3d = null;
    }

    if (window.OmniPet3D && window.THREE) {
      pet3d = window.OmniPet3D.create(hostEl, {
        width: 196,
        height: 196,
        character: ch,
        skin: skin,
        mood: "idle",
      });
      if (pet3d && pet3d.getUltimateInfo) {
        const u = pet3d.getUltimateInfo();
        ultBtn.textContent = `${u.icon} Ultimate`;
      }
    }
  }

  function runUlt(targetWin) {
    if (!pet3d) return;
    const u = pet3d.triggerUltimate();
    showBanner(u.banner || `${u.icon} ${u.name}!`);
    if (window.OmniUltimateFX) {
      const rect = hostEl.getBoundingClientRect();
      window.OmniUltimateFX.trigger(
        u.id,
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
    }
  }

  ultBtn.addEventListener("click", () => runUlt(window));
  elusBtn.addEventListener("click", () => {
    if (pet3d) pet3d.triggerHappy(true);
    if (window.OmniUltimateFX) window.OmniUltimateFX.playSoftChirpSFX();
    showBanner("Hehe~ senang dielus! 💖");
  });

  window.addEventListener("pointermove", (e) => {
    if (!pet3d) return;
    const rect = hostEl.getBoundingClientRect();
    if (!rect.width) return;
    const nx = (e.clientX - (rect.left + rect.width / 2)) / 140;
    const ny = -(e.clientY - (rect.top + rect.height / 2)) / 140;
    pet3d.setCursorTarget(nx, ny);
  }, { passive: true });

  // Chrome 116+ Document Picture-in-Picture -> REAL Always-On-Top over Windows Desktop!
  pipBtn.addEventListener("click", async () => {
    if (!("documentPictureInPicture" in window)) {
      hintEl.textContent = "Jendela mini ini sudah aktif di Desktop! (Browser ini tidak mendukung PiP Dokumen).";
      return;
    }
    try {
      const pipWin = await window.documentPictureInPicture.requestWindow({
        width: 256,
        height: 296,
      });
      // Clone styles into PiP window
      document.querySelectorAll("style").forEach((s) => {
        pipWin.document.head.appendChild(s.cloneNode(true));
      });
      pipWin.document.body.appendChild(document.getElementById("deskStage"));
      pipWin.document.body.appendChild(ultBtn.parentElement.parentElement);
      pipBtn.textContent = "✅ Aktif di Desktop";
      hintEl.textContent = "Always-on-Top aktif! Omni tetap tampil di atas Desktop & semua aplikasi.";

      pipWin.addEventListener("pointermove", (e) => {
        if (!pet3d) return;
        const rect = hostEl.getBoundingClientRect();
        if (!rect.width) return;
        pet3d.setCursorTarget(
          (e.clientX - (rect.left + rect.width / 2)) / 140,
          -(e.clientY - (rect.top + rect.height / 2)) / 140
        );
      }, { passive: true });

      pipWin.addEventListener("pagehide", () => {
        window.location.reload();
      });
    } catch (err) {
      hintEl.textContent = "Gagal masuk Always-on-Top: " + (err && err.message ? err.message : "coba lagi.");
    }
  });

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(["cachedPetRender"], (res) => {
      mountPet(res.cachedPetRender || {});
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.cachedPetRender) {
        mountPet(changes.cachedPetRender.newValue || {});
      }
    });
  } else {
    mountPet({});
  }
})();
