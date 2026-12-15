/**
 * OmniMind Pet API Client
 * Security Principle:
 * - Stores ONLY the backend-issued Bearer session token in chrome.storage.local.
 * - NEVER trusts localStorage or client flags for Free/Premium/Admin privileges.
 * - Authoritative user tier, role, and skin entitlements are ALWAYS fetched from backend.
 */
(function (global) {
  const DEFAULT_API_BASE = "http://127.0.0.1:8765";

  async function getStorage(keys) {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
    }
    const out = {};
    for (const k of Array.isArray(keys) ? keys : [keys]) {
      const raw = global.localStorage.getItem(`omnimind_${k}`);
      out[k] = raw ? JSON.parse(raw) : undefined;
    }
    return out;
  }

  async function setStorage(obj) {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
    }
    for (const [k, v] of Object.entries(obj)) {
      global.localStorage.setItem(`omnimind_${k}`, JSON.stringify(v));
    }
  }

  async function removeStorage(keys) {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => chrome.storage.local.remove(keys, resolve));
    }
    for (const k of Array.isArray(keys) ? keys : [keys]) {
      global.localStorage.removeItem(`omnimind_${k}`);
    }
  }

  async function getApiBase() {
    const data = await getStorage(["apiBase"]);
    return (data.apiBase || DEFAULT_API_BASE).replace(/\/+$/, "");
  }

  async function setApiBase(url) {
    const clean = String(url || DEFAULT_API_BASE).trim().replace(/\/+$/, "");
    await setStorage({ apiBase: clean || DEFAULT_API_BASE });
    return clean || DEFAULT_API_BASE;
  }

  async function checkHealth(customBase) {
    const base = (customBase || (await getApiBase())).trim().replace(/\/+$/, "");
    const res = await fetch(`${base}/api/health`, { method: "GET" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  }

  async function getToken() {
    const data = await getStorage(["sessionToken"]);
    return data.sessionToken || null;
  }

  async function saveToken(token) {
    await setStorage({ sessionToken: token });
  }

  async function clearSession() {
    await removeStorage(["sessionToken", "cachedPetRender"]);
  }

  async function request(path, options = {}) {
    const base = await getApiBase();
    const token = await getToken();
    const headers = Object.assign({ "Content-Type": "application/json" }, options.headers || {});
    if (token && !options.skipAuth) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`${base}${path}`, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }

    if (!res.ok) {
      if (res.status === 401 && !options.skipAuth) {
        await clearSession();
      }
      const err = new Error(data.detail || `HTTP ${res.status}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function syncPetToTabs(bundle) {
    // Store minimal visual render payload for floating-pet content script
    if (bundle && bundle.user) {
      await setStorage({
        cachedPetRender: {
          nickname: bundle.user.robot_nickname,
          settings: bundle.user.settings,
          character: bundle.active_character,
          skin: bundle.active_skin,
          tierLabel: bundle.user.tier_label,
        },
      });
    }
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        chrome.runtime.sendMessage({ type: "OMNIMIND_SYNC_PET", bundle });
      } catch (_) {}
    }
  }

  global.OmniMindAPI = {
    DEFAULT_API_BASE,
    getApiBase,
    setApiBase,
    checkHealth,
    getToken,
    saveToken,
    clearSession,
    getStorage,
    setStorage,
    syncPetToTabs,
    // Auth & Onboarding
    register: (payload) => request("/api/auth/register", { method: "POST", body: payload, skipAuth: true }),
    verify: (payload) => request("/api/auth/verify", { method: "POST", body: payload, skipAuth: true }),
    login: (payload) => request("/api/auth/login", { method: "POST", body: payload, skipAuth: true }),
    logout: async () => {
      try {
        await request("/api/auth/logout", { method: "POST" });
      } finally {
        await clearSession();
      }
    },
    me: () => request("/api/auth/me"),
    forgotPassword: (email) => request("/api/auth/forgot-password", { method: "POST", body: { email }, skipAuth: true }),
    resetPassword: (payload) => request("/api/auth/reset-password", { method: "POST", body: payload, skipAuth: true }),
    completeOnboarding: (payload) => request("/api/onboarding/complete", { method: "POST", body: payload }),
    // Pet, Settings, AI Chat
    getPetState: () => request("/api/pet/state"),
    updateSettings: (payload) => request("/api/pet/settings", { method: "PATCH", body: payload }),
    equip: (character_id, skin_id) => request("/api/pet/equip", { method: "POST", body: { character_id, skin_id } }),
    chat: (message) => request("/api/ai/chat", { method: "POST", body: { message } }),
    chatHistory: () => request("/api/ai/history"),
    // Marketplace & Inventory
    getCatalog: () => request("/api/marketplace/catalog"),
    getInventory: () => request("/api/user/inventory"),
    purchaseSkin: (skin_id, payment_method = "omnimind_pay") =>
      request("/api/marketplace/purchase", { method: "POST", body: { skin_id, payment_method } }),
    changeSubscription: (ai_plan) =>
      request("/api/user/subscription", { method: "POST", body: { ai_plan } }),
  };
})(typeof window !== "undefined" ? window : self);
