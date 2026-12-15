(function () {
  const I18N = {
    id: {
      greeting:
        '"Halo! Senang bertemu denganmu. Aku OmniMind, asisten AI yang siap menemanimu melakukan banyak hal."',
      heroTitle: "Meet Your AI Companion",
      heroDesc:
        "Asisten AI cerdas dengan robot pendamping interaktif. Mulai gratis dengan AI penuh tanpa batas fungsi inti, atau pulihkan akun serta koleksi skin yang sudah kamu miliki.",
      newUser: "Saya Pengguna Baru",
      existingUser: "Saya Sudah Punya Akun",
    },
    en: {
      greeting:
        '"Hi! Nice to meet you. I am OmniMind, your AI companion ready to help you get things done."',
      heroTitle: "Meet Your AI Companion",
      heroDesc:
        "A smart AI assistant with an interactive companion robot. Start free with full core AI capabilities, or sign in to restore your account and skin collection.",
      newUser: "I'm a New User",
      existingUser: "I Already Have an Account",
    },
  };

  const DEFAULT_FREE_CHAR = {
    id: "char_omni_mini",
    slug: "omni-mini",
    shape_config: {
      head_shape: "rounded_pill",
      antenna: "single_orb",
      primary_color: "#F8FAFC",
      secondary_color: "#E2E8F0",
      accent_color: "#0EA5E9",
      visor_color: "#0F172A",
    },
  };

  let pendingEmail = "";
  let pendingCustomize = {
    robot_nickname: "Omni",
    size: 76,
    position: "bottom-right",
    floating_enabled: true,
    language: "id",
  };

  const alertBox = document.getElementById("alertBox");

  function showAlert(msg, type = "error") {
    alertBox.textContent = msg;
    alertBox.className = `alert ${type}`;
  }

  function clearAlert() {
    alertBox.className = "alert hidden";
  }

  function goStep(stepId) {
    clearAlert();
    document.querySelectorAll(".step").forEach((el) => el.classList.remove("active"));
    const target = document.getElementById(stepId);
    if (target) target.classList.add("active");
  }

  function applyLanguage(lang) {
    const t = I18N[lang] || I18N.id;
    document.getElementById("welcomeGreeting").textContent = t.greeting;
    document.getElementById("heroTitle").textContent = t.heroTitle;
    document.getElementById("heroDesc").textContent = t.heroDesc;
    document.getElementById("btnNewUser").textContent = t.newUser;
    document.getElementById("btnExistingUser").textContent = t.existingUser;
    pendingCustomize.language = lang;
  }

  function openDashboard() {
    window.location.href = "../popup/popup.html";
  }

  const mountedPets3D = new Map();

  function mountOnboardingPet3D(container, character, skin, size, mood = "idle") {
    if (!container) return null;
    if (mountedPets3D.has(container)) {
      try {
        mountedPets3D.get(container).dispose();
      } catch (_) {}
      mountedPets3D.delete(container);
    }
    container.innerHTML = "";
    container.style.width = `${size}px`;
    container.style.height = `${size}px`;
    container.style.margin = "0 auto";
    container.style.display = "flex";
    container.style.alignItems = "center";
    container.style.justifyContent = "center";

    if (window.OmniPet3D && typeof window.OmniPet3D.create === "function") {
      try {
        const pet = window.OmniPet3D.create(container, {
          character: character || DEFAULT_FREE_CHAR,
          skin: skin || null,
          width: size,
          height: size,
          mood,
        });
        container.style.cursor = "pointer";
        container.onmouseenter = () => pet.setHovered(true);
        container.onmouseleave = () => pet.setHovered(false);
        container.onclick = () => pet.triggerHappy(true);
        mountedPets3D.set(container, pet);
        return pet;
      } catch (_) {
        // Fallback to static renderer below if WebGL unavailable
      }
    }
    OmniMindRenderer.renderInto(container, character || DEFAULT_FREE_CHAR, skin || null, {
      size,
      animation: mood,
      expression: "happy",
    });
    return null;
  }

  // Subtle global cursor tracking for active onboarding 3D robots
  window.addEventListener(
    "pointermove",
    (e) => {
      mountedPets3D.forEach((pet, el) => {
        if (!el.isConnected) return;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const rawDx = e.clientX - (rect.left + rect.width / 2);
        const rawDy = e.clientY - (rect.top + rect.height / 2);
        const radius = Math.max(rect.width * 0.95, 130);
        if (Math.hypot(rawDx, rawDy) <= radius) {
          pet.setCursorTarget(rawDx / radius, -rawDy / radius);
        } else {
          pet.setCursorTarget(0, 0);
        }
      });
    },
    { passive: true }
  );

  window.addEventListener("beforeunload", () => {
    mountedPets3D.forEach((pet) => {
      try {
        pet.dispose();
      } catch (_) {}
    });
    mountedPets3D.clear();
  });

  // Render greeting robot on Welcome screen
  mountOnboardingPet3D(document.getElementById("welcomeRobot"), DEFAULT_FREE_CHAR, null, 156, "idle");

  // Check if user already has a valid session and completed onboarding
  (async function checkExistingSession() {
    const token = await OmniMindAPI.getToken();
    if (!token) return;
    try {
      const bundle = await OmniMindAPI.me();
      await OmniMindAPI.syncPetToTabs(bundle);
      if (bundle.user && bundle.user.onboarding_completed) {
        openDashboard();
      } else {
        mountOnboardingPet3D(
          document.getElementById("freeRobotStage"),
          bundle.active_character || DEFAULT_FREE_CHAR,
          bundle.active_skin,
          120,
          "idle"
        );
        goStep("step-customize");
      }
    } catch (_) {
      // Expired or invalid session — stay on welcome/login
    }
  })();

  document.getElementById("langSelect").addEventListener("change", (e) => applyLanguage(e.target.value));
  document.getElementById("btnNewUser").addEventListener("click", () => goStep("step-register"));
  document.getElementById("btnExistingUser").addEventListener("click", () => goStep("step-login"));
  document.querySelectorAll(".back-welcome").forEach((btn) =>
    btn.addEventListener("click", () => goStep("step-welcome"))
  );
  document.getElementById("btnForgot").addEventListener("click", () => goStep("step-forgot"));
  document.getElementById("btnBackLogin").addEventListener("click", () => goStep("step-login"));

  // Step 1: Register
  document.getElementById("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();
    try {
      const display_name = document.getElementById("regName").value.trim();
      const email = document.getElementById("regEmail").value.trim();
      const password = document.getElementById("regPassword").value;
      const language = document.getElementById("langSelect").value;

      const res = await OmniMindAPI.register({ display_name, email, password, language });
      pendingEmail = res.email;
      document.getElementById("verifyEmailLabel").textContent = pendingEmail;
      if (res.dev_verification_code) {
        const hint = document.getElementById("devCodeHint");
        hint.textContent = `Kode Verifikasi (Mode Lokal/Dev): ${res.dev_verification_code}`;
        hint.classList.remove("hidden");
      }
      goStep("step-verify");
      showAlert("Akun dibuat! Masukkan kode verifikasi untuk melanjutkan.", "success");
    } catch (err) {
      showAlert(err.message);
    }
  });

  // Step 2: Verify Account
  document.getElementById("verifyForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();
    try {
      const code = document.getElementById("verifyCode").value.trim();
      const res = await OmniMindAPI.verify({ email: pendingEmail, code });
      await OmniMindAPI.saveToken(res.session.token);
      await OmniMindAPI.syncPetToTabs(res);

      mountOnboardingPet3D(
        document.getElementById("freeRobotStage"),
        res.active_character || DEFAULT_FREE_CHAR,
        res.active_skin,
        120,
        "happy"
      );
      goStep("step-customize");
      showAlert("Akun berhasil diverifikasi! Sekarang atur robot Free kamu.", "success");
    } catch (err) {
      showAlert(err.message);
    }
  });

  // Step 3 & 4: Customize Free Default Robot
  const sizeSlider = document.getElementById("obSize");
  const sizeVal = document.getElementById("obSizeVal");
  sizeSlider.addEventListener("input", () => {
    sizeVal.textContent = sizeSlider.value;
  });

  document.getElementById("customizeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();
    pendingCustomize = {
      robot_nickname: document.getElementById("obNickname").value.trim() || "Omni",
      size: Number(sizeSlider.value),
      position: document.getElementById("obPosition").value,
      floating_enabled: document.getElementById("obFloating").checked,
      language: document.getElementById("langSelect").value,
    };

    // Load optional non-pushy marketplace preview
    try {
      const catalog = await OmniMindAPI.getCatalog();
      const grid = document.getElementById("marketPreviewGrid");
      grid.innerHTML = "";
      const paidPreview = (catalog.skins || []).filter((s) => !s.is_free).slice(0, 2);
      const charMap = {};
      (catalog.characters || []).forEach((c) => (charMap[c.id] = c));

      // Dispose any previously mounted Step-5 preview 3D robots
      Array.from(mountedPets3D.keys()).forEach((el) => {
        if (!el.isConnected || el.closest("#marketPreviewGrid")) {
          try {
            mountedPets3D.get(el).dispose();
          } catch (_) {}
          mountedPets3D.delete(el);
        }
      });

      for (const skin of paidPreview) {
        const card = document.createElement("div");
        card.className = "preview-item";
        const stage = document.createElement("div");
        stage.className = "preview-stage-3d";
        card.appendChild(stage);
        card.insertAdjacentHTML(
          "beforeend",
          `<div class="title">${skin.name}</div><div class="price">Rp ${Number(skin.price_idr).toLocaleString("id-ID")} (Opsional)</div>`
        );
        grid.appendChild(card);
        mountOnboardingPet3D(stage, charMap[skin.character_id], skin, 128, "idle");
      }
    } catch (_) {}

    goStep("step-market-intro");
  });

  // Step 5: Complete Onboarding -> Enter Dashboard
  document.getElementById("btnFinishOnboarding").addEventListener("click", async () => {
    clearAlert();
    try {
      const res = await OmniMindAPI.completeOnboarding(pendingCustomize);
      await OmniMindAPI.syncPetToTabs(res);
      openDashboard();
    } catch (err) {
      showAlert(err.message);
    }
  });

  // Flow 2: Existing User Login & Automatic Restoration
  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();
    try {
      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;
      const res = await OmniMindAPI.login({ email, password, device_info: "OmniMind Extension" });
      await OmniMindAPI.saveToken(res.session.token);
      await OmniMindAPI.syncPetToTabs(res);
      showAlert("Berhasil masuk! Memulihkan karakter, skin, dan pengaturan...", "success");
      setTimeout(() => {
        if (res.user && res.user.onboarding_completed) {
          openDashboard();
        } else {
          goStep("step-customize");
        }
      }, 450);
    } catch (err) {
      showAlert(err.message);
    }
  });

  // Password Recovery
  document.getElementById("forgotRequestForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();
    try {
      const email = document.getElementById("forgotEmail").value.trim();
      const res = await OmniMindAPI.forgotPassword(email);
      const hint = document.getElementById("devResetHint");
      hint.textContent = `Kode Reset (Mode Lokal/Dev): ${res.dev_reset_code}`;
      hint.classList.remove("hidden");
      document.getElementById("resetConfirmForm").classList.remove("hidden");
      showAlert("Kode pemulihan dibuat. Silakan masukkan kode dan password baru.", "success");
    } catch (err) {
      showAlert(err.message);
    }
  });

  document.getElementById("resetConfirmForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();
    try {
      const email = document.getElementById("forgotEmail").value.trim();
      const reset_code = document.getElementById("resetCode").value.trim();
      const new_password = document.getElementById("resetNewPassword").value;
      await OmniMindAPI.resetPassword({ email, reset_code, new_password });
      showAlert("Password berhasil direset! Silakan login dengan password baru.", "success");
      document.getElementById("loginEmail").value = email;
      goStep("step-login");
    } catch (err) {
      showAlert(err.message);
    }
  });
})();
