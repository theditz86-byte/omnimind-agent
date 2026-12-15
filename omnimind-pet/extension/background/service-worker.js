/**
 * OmniMind Pet Background Service Worker (v4.0)
 * - Opens Premium First-Time Activation Onboarding on install.
 * - Auto-injects Three.js + Living 3D Pet Engine into open http/https tabs.
 * - Proxies AI Command HUD requests from HTTPS webpages to the local backend
 *   (avoiding Mixed Content / Private Network Access blocks).
 * - Exposes lifecycle port so Floating Pet auto-cleans immediately on uninstall/disable.
 */
const DEFAULT_API_BASE = "http://127.0.0.1:8765";

async function injectOrbIntoTab(tab) {
  if (!tab || !tab.id || !tab.url) return;
  if (!tab.url.startsWith("http://") && !tab.url.startsWith("https://")) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [
        "libs/three.min.js",
        "shared/pet3d-engine.js",
        "shared/robot-renderer.js",
        "shared/ultimate-fx.js",
        "content/floating-pet.js",
      ],
    });
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.tabs.create({
      url: chrome.runtime.getURL("onboarding/onboarding.html"),
    });
  }
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs) injectOrbIntoTab(tab);
  });
});

async function callBackendFromWorker(path, method = "GET", body = null) {
  const stored = await chrome.storage.local.get(["sessionToken", "apiBase"]);
  const base = stored.apiBase || DEFAULT_API_BASE;
  const token = stored.sessionToken;
  if (!token) {
    throw new Error("Sesi belum aktif. Silakan login lewat ikon OmniMind di toolbar.");
  }

  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `HTTP ${res.status}`);
  }
  return data;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === "OMNIMIND_SYNC_PET") {
    chrome.tabs.query({}, async (tabs) => {
      for (const tab of tabs) {
        if (!tab.id || !tab.url || (!tab.url.startsWith("http://") && !tab.url.startsWith("https://"))) {
          continue;
        }
        try {
          await chrome.tabs.sendMessage(tab.id, message);
        } catch (_) {
          await injectOrbIntoTab(tab);
          chrome.tabs.sendMessage(tab.id, message).catch(() => {});
        }
      }
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === "OMNIMIND_AI_COMMAND") {
    callBackendFromWorker("/api/ai/chat", "POST", { message: message.prompt })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "OMNIMIND_OPEN_DASHBOARD") {
    chrome.tabs.create({
      url: chrome.runtime.getURL("popup/popup.html"),
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === "OMNIMIND_OPEN_DESKTOP_MODE") {
    chrome.windows.create({
      url: chrome.runtime.getURL("popup/desktop.html"),
      type: "popup",
      width: 280,
      height: 345,
      focused: true,
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === "OMNIMIND_OPEN_ONBOARDING") {
    chrome.tabs.create({
      url: chrome.runtime.getURL("onboarding/onboarding.html"),
    });
    sendResponse({ ok: true });
    return true;
  }
});

// Lifecycle port so content scripts detect uninstall/disable/reload immediately
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === "omnimind-lifecycle") {
    port.onDisconnect.addListener(() => {});
  }
});
