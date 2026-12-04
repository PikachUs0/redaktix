/**
 * Licensing & Freemium Gatekeeper — 100% standalone, zero-dependency ES module.
 *
 * Enforces Free vs. Pro tier limits and manages a lifetime license purchased
 * through Polar.sh, using only the PUBLIC Customer Portal License API (no secret
 * keys or backend ever required).
 *
 * Portability contract:
 * - No imports other than its sibling stylesheet `../css/license-modal.css`.
 * - Copy `license.js` + `license-modal.css` unchanged into another Vite/ES-module
 *   product and call `createLicenseManager(config)` with that product's config.
 * - The UI is injected at runtime and scoped under `.ls-license-modal-*`, so it
 *   never collides with host application styles.
 *
 * NOTE: this module performs network requests (Polar.sh) only when its
 * activation / validation / deactivation methods are called. Importing it — or
 * calling the read-only gatekeeper methods — never touches the network.
 */

// Vite resolves and inlines the stylesheet as a string; it is injected lazily the
// first time a modal is mounted. Keeping the CSS in its own file (and inlining it
// here) is what makes the module self-contained and copy-paste portable.
import licenseModalStyles from "../css/license-modal.css?inline";

/**
 * Polar.sh public Customer Portal License API base.
 *
 * These endpoints are built for public clients (browsers / desktop apps): they
 * are unauthenticated and only need the organization id, so license activation
 * works 100% client-side with zero backend.
 */
const LICENSE_API_BASE = "https://api.polar.sh/v1/customer-portal/license-keys";

/** License statuses Polar reports that force a local Pro revocation. */
const REVOKING_STATUSES = new Set(["revoked", "disabled", "expired"]);

/**
 * Default configuration. Used verbatim for the Redaktix singleton and as a base
 * that other products override through `createLicenseManager(config)`.
 */
export const DEFAULT_LICENSE_CONFIG = Object.freeze({
  appId: "redaktix",
  storageKey: "redaktix_pro_license_v1",
  checkoutUrl: "https://buy.polar.sh/polar_cl_5sdKawfVYM88ArCy7BkmW9EvddkAQvnYCxzr416QN3J",
  organizationId: "ab075395-cb04-4b06-8a28-79d389173b72",
  freePageLimit: 3,
  revalidationIntervalMs: 7 * 24 * 60 * 60 * 1000, // 7-day offline PWA grace period
});

/** Product copy shown inside the modal. Overridable via config.branding. */
const DEFAULT_BRANDING = Object.freeze({
  productName: "Redaktix",
  proPriceLabel: "$24",
  proPriceNote: "one-time · lifetime license",
  freePlanName: "Free",
  proPlanName: "Pro",
  freeFeatures: [
    "Up to {limit} pages per file",
    "On-device PII & secret detection",
    "Blackout redaction + clean export",
  ],
  proFeatures: [
    "Unlimited pages per file",
    "Batch ZIP export",
    "Custom regex rules",
    "Priority support",
  ],
});

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function safeLocalStorage() {
  try {
    const ls = globalThis.localStorage;
    // Touch the API so private-mode browsers that throw are caught here.
    const probe = "__ls_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

function readJson(storage, key) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeJson(storage, key, value) {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Mask a license key for display: `ABCD-…-WXYZ`. */
function maskLicenseKey(key) {
  const value = String(key || "");
  if (value.length <= 10) return value ? `${value.slice(0, 2)}••••` : "";
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

/** Copy shown for license statuses that block activation. */
const ACTIVATION_ERROR_MESSAGES = Object.freeze({
  revoked: "This license has been revoked and can’t be activated.",
  disabled: "This license has been disabled and can’t be activated.",
  expired: "This license has expired. Please renew it and try again.",
  invalid: "That license key wasn’t recognized. Check the key and try again.",
});

/** Copy shown when validation revokes local Pro access. */
const VALIDATION_ERROR_MESSAGES = Object.freeze({
  revoked: "This license has been revoked. Pro features were disabled.",
  disabled: "This license has been disabled. Pro features were disabled.",
  expired: "This license has expired. Pro features were disabled.",
  invalid: "That license key wasn’t recognized. Pro features were disabled.",
});

/**
 * Technical strings Polar returns for generic failures. They mean nothing to a
 * buyer, so they are dropped in favour of product copy.
 */
const GENERIC_ERROR_MESSAGES = new Set([
  "not found",
  "resource not found",
  "resourcenotfound",
  "request validation error",
  "requestvalidationerror",
  "validation error",
  "unprocessable entity",
  "bad request",
  "internal server error",
  "forbidden",
  "unauthorized",
]);

/** Reject stack traces and unbounded payloads so internals never reach the UI. */
function isLeakyMessage(message) {
  return (
    message.length > 200 ||
    /\n\s*at\s+\S/.test(message) ||
    /\bat\s+\S+\s+\(/.test(message)
  );
}

function toFriendlyMessage(raw) {
  if (typeof raw !== "string") return null;
  const message = raw.trim();
  if (!message) return null;
  const normalized = message.toLowerCase().replace(/[\s_-]+/g, " ").trim();
  if (GENERIC_ERROR_MESSAGES.has(normalized)) return null;
  if (isLeakyMessage(message)) return null;
  return message;
}

/** Pull a human-readable message out of a Polar.sh error payload (`{ detail }`). */
function extractError(data) {
  if (!data || typeof data !== "object") return null;
  if (typeof data.detail === "string") return toFriendlyMessage(data.detail);
  if (typeof data.error === "string") return toFriendlyMessage(data.error);
  const first = Array.isArray(data.errors) ? data.errors[0] : null;
  if (first && typeof first.detail === "string") return toFriendlyMessage(first.detail);
  if (first && typeof first.title === "string") return toFriendlyMessage(first.title);
  return null;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/* ------------------------------------------------------------------ */
/* Factory                                                             */
/* ------------------------------------------------------------------ */

/**
 * Create an isolated license manager bound to `config`.
 *
 * @param {Partial<typeof DEFAULT_LICENSE_CONFIG> & { branding?: object }} [config]
 * @returns {{
 *   config: object,
 *   isPro: () => boolean,
 *   getLicenseInfo: () => object | null,
 *   canProcessPageCount: (pageCount: number) => boolean,
 *   canUseBatchExport: () => boolean,
 *   canUseCustomRegex: () => boolean,
 *   onStatusChange: (cb: (info: object | null) => void) => (() => void),
 *   activateLicense: (licenseKey: string) => Promise<{ok: boolean, message: string}>,
 *   validateLicense: (silent?: boolean) => Promise<{ok: boolean, status: string, message: string}>,
 *   deactivateLicense: () => Promise<{ok: boolean, message: string}>,
 *   shouldRevalidate: () => boolean,
 *   init: () => Promise<object | null>,
 *   openModal: (reasonText?: string) => void,
 *   closeModal: () => void,
 * }}
 */
export function createLicenseManager(config = {}) {
  const cfg = { ...DEFAULT_LICENSE_CONFIG, ...config };
  const branding = { ...DEFAULT_BRANDING, ...(isPlainObject(config.branding) ? config.branding : {}) };
  const storage = safeLocalStorage();

  /** @type {Set<(info: object | null) => void>} */
  const listeners = new Set();

  // Modal DOM refs (created lazily on first openModal call).
  let modalRoot = null;
  let modalCard = null;
  let modalReason = null;
  let modalBody = null;
  let modalFoot = null;
  let modalFeedback = null;
  let lastFocusedElement = null;
  let isClosing = false;
  let stylesInjected = false;

  /* ----------------------------- state ----------------------------- */

  function readState() {
    const state = readJson(storage, cfg.storageKey);
    if (!state || typeof state.licenseKey !== "string" || !state.licenseKey) return null;
    return state;
  }

  function writeState(state) {
    return writeJson(storage, cfg.storageKey, state);
  }

  function clearState() {
    try {
      storage?.removeItem(cfg.storageKey);
    } catch {
      /* ignore */
    }
  }

  function emitStatusChange() {
    const info = getLicenseInfo();
    for (const listener of listeners) {
      try {
        listener(info);
      } catch {
        /* a bad listener must never break the license flow */
      }
    }
  }

  /* --------------------------- gatekeeper -------------------------- */

  /** True when a locally stored, trusted license is active. */
  function isPro() {
    const state = readState();
    return Boolean(state && state.status === "active");
  }

  /**
   * Sanitized license metadata for UI display. The raw key is never returned —
   * only a masked form — and returns `null` for free tier.
   */
  function getLicenseInfo() {
    const state = readState();
    if (!state) return null;
    const lastValidatedAt = Number(state.lastValidatedAt) || null;
    const ageMs = lastValidatedAt ? Date.now() - lastValidatedAt : Number.POSITIVE_INFINITY;
    return {
      appId: cfg.appId,
      status: state.status,
      customerEmail: state.customerEmail || null,
      activatedAt: Number(state.activatedAt) || null,
      lastValidatedAt,
      instanceId: state.instanceId || null,
      maskedLicenseKey: maskLicenseKey(state.licenseKey),
      // PWA offline hint: still Pro, but has not revalidated within the interval.
      stale: state.status === "active" && ageMs >= cfg.revalidationIntervalMs,
      graceRemainingMs: Number.isFinite(ageMs)
        ? Math.max(0, cfg.revalidationIntervalMs - ageMs)
        : cfg.revalidationIntervalMs,
    };
  }

  function canProcessPageCount(pageCount) {
    if (isPro()) return true;
    const count = Number(pageCount);
    return Number.isFinite(count) && count <= cfg.freePageLimit;
  }

  function canUseBatchExport() {
    return isPro();
  }

  function canUseCustomRegex() {
    return isPro();
  }

  /**
   * Subscribe to tier changes (activation, deactivation, revocation, refresh).
   * @returns {() => void} unsubscribe
   */
  function onStatusChange(callback) {
    if (typeof callback !== "function") return () => {};
    listeners.add(callback);
    return () => listeners.delete(callback);
  }

  /* ------------------------- network helpers ------------------------ */

  /**
   * POST a JSON body to the Polar Customer Portal license API.
   * Returns the raw `response` (for status-code branching) plus the parsed body
   * (null for `204 No Content` or non-JSON error responses).
   */
  async function postJson(path, payload) {
    const body = {};
    for (const [key, value] of Object.entries(payload)) {
      if (value !== undefined && value !== null && value !== "") body[key] = value;
    }
    const response = await fetch(`${LICENSE_API_BASE}${path}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    return { response, data };
  }

  /** Stable, human-readable activation label registered with Polar.sh. */
  function deviceLabel() {
    let host = "device";
    try {
      host = globalThis.location?.hostname || host;
    } catch {
      /* ignore */
    }
    let deviceId = "unknown";
    try {
      const deviceKey = `${cfg.storageKey}_device`;
      deviceId = storage?.getItem(deviceKey) || "";
      if (!deviceId) {
        deviceId = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2, 10);
        storage?.setItem(deviceKey, deviceId);
      }
    } catch {
      /* ignore */
    }
    return `${cfg.appId} · ${host} · ${deviceId.slice(0, 8)}`;
  }

  /* ---------------------------- actions ---------------------------- */

  /**
   * Activate a license key on this device and persist the Pro state.
   * @returns {Promise<{ok: boolean, message: string}>}
   */
  async function activateLicense(licenseKey) {
    const key = String(licenseKey ?? "").trim();
    if (!key) return { ok: false, message: "Please enter your license key." };

    let response;
    let data;
    try {
      ({ response, data } = await postJson("/activate", {
        key,
        organization_id: cfg.organizationId,
        label: deviceLabel(),
      }));
    } catch {
      return {
        ok: false,
        message: "Could not reach the license server. Check your connection and try again.",
      };
    }

    // Polar returns the created activation on success; its license key carries
    // `status: "granted"`. A 403 means the key is revoked/disabled/expired or
    // has reached its activation limit (the `detail` string names the reason).
    const status = String(data?.license_key?.status || "").toLowerCase();
    const activated = Boolean(response?.ok && data && (data.id || status === "granted"));
    if (!activated || (status && status !== "granted")) {
      const fallback = ACTIVATION_ERROR_MESSAGES[status]
        || (response?.status === 404
          ? ACTIVATION_ERROR_MESSAGES.invalid
          : "We couldn’t activate this license right now. Please try again.");
      return { ok: false, message: extractError(data) || fallback };
    }

    const now = Date.now();
    writeState({
      licenseKey: key,
      instanceId: data?.id ? String(data.id) : null,
      status: "active",
      customerEmail: data?.license_key?.customer?.email || null,
      activatedAt: now,
      lastValidatedAt: now,
    });
    emitStatusChange();

    return { ok: true, message: "Pro activated on this device. Thank you!" };
  }

  /**
   * Re-validate the stored license against the server.
   *
   * - `revoked` / `expired` / `disabled` (or a 404) → revoke local Pro state.
   * - Network error / offline → PRESERVE Pro state (7-day offline grace period).
   *
   * @param {boolean} [silent=true] Suppress UI-oriented copy when true.
   * @returns {Promise<{ok: boolean, status: string, message: string}>}
   */
  async function validateLicense(silent = true) {
    const state = readState();
    if (!state) return { ok: false, status: "none", message: "No license stored on this device." };

    let response;
    let data;
    try {
      ({ response, data } = await postJson("/validate", {
        key: state.licenseKey,
        organization_id: cfg.organizationId,
        activation_id: state.instanceId || undefined,
      }));
    } catch {
      // Offline / network failure: keep Pro unlocked, just note the staleness.
      return {
        ok: false,
        status: "offline",
        message: "Offline — Pro stays unlocked during the grace period.",
      };
    }

    const status = String(data?.status || "").toLowerCase();

    if (response.ok && status === "granted") {
      writeState({
        ...state,
        status: "active",
        lastValidatedAt: Date.now(),
        instanceId: data?.activation?.id ? String(data.activation.id) : state.instanceId || null,
        customerEmail: data?.customer?.email || state.customerEmail || null,
      });
      emitStatusChange();
      return { ok: true, status: "active", message: silent ? "" : "License is valid." };
    }

    // Definitive "no access": a revocation status, or a 404 for an unknown
    // key/activation (Polar documents 404 as "do not retry").
    if (REVOKING_STATUSES.has(status) || response.status === 404) {
      const resolved = REVOKING_STATUSES.has(status) ? status : "invalid";
      clearState();
      emitStatusChange();
      return {
        ok: false,
        status: resolved,
        message: extractError(data) || VALIDATION_ERROR_MESSAGES[resolved]
          || "License is no longer valid. Pro features were disabled.",
      };
    }

    // Transient / server-side failure (400, 403, 5xx): keep Pro during grace.
    return {
      ok: false,
      status: status || "error",
      message: extractError(data)
        || "License could not be validated. Please check your connection and try again.",
    };
  }

  /**
   * Deactivate this device (frees the Polar.sh activation slot) and clear the
   * local Pro state. Local state is cleared even if the server is unreachable.
   * @returns {Promise<{ok: boolean, message: string}>}
   */
  async function deactivateLicense() {
    const state = readState();
    let message = "Pro deactivated on this device.";

    if (state) {
      try {
        const { response, data } = await postJson("/deactivate", {
          key: state.licenseKey,
          organization_id: cfg.organizationId,
          activation_id: state.instanceId || undefined,
        });
        // Polar responds with 204 No Content on success (empty body).
        if (!response.ok) {
          message = extractError(data) || "Deactivated on this device; the server couldn’t be reached.";
        }
      } catch {
        message = "Deactivated on this device; the license server couldn’t be reached.";
      }
    }

    clearState();
    emitStatusChange();
    return { ok: true, message };
  }

  /** True when an active license has not been revalidated within the interval. */
  function shouldRevalidate() {
    const state = readState();
    if (!state || state.status !== "active") return false;
    const lastValidatedAt = Number(state.lastValidatedAt) || 0;
    return Date.now() - lastValidatedAt >= cfg.revalidationIntervalMs;
  }

  /** Revalidate silently if the grace interval has elapsed. Safe to call on boot. */
  async function init() {
    if (shouldRevalidate()) {
      await validateLicense(true).catch(() => {});
    }
    return getLicenseInfo();
  }

  /* ----------------------------- modal ----------------------------- */

  function ensureStyles() {
    if (stylesInjected || typeof document === "undefined") return;
    stylesInjected = true;
    const id = `ls-license-modal-styles-${cfg.appId}`;
    if (document.getElementById(id)) return;
    const style = document.createElement("style");
    style.id = id;
    style.textContent = licenseModalStyles;
    document.head.append(style);
  }

  const CLOSE_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  const CHECK_ICON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;

  function featureList(items, modifier) {
    return `<ul class="ls-license-modal-list ls-license-modal-list-${modifier}">${items
      .map((item) => `<li>${modifier === "pro" ? CHECK_ICON : CHECK_ICON}<span>${item}</span></li>`)
      .join("")}</ul>`;
  }

  function buildModal() {
    ensureStyles();

    const backdrop = document.createElement("div");
    backdrop.className = "ls-license-modal-backdrop";
    backdrop.id = `ls-license-modal-${cfg.appId}`;
    backdrop.hidden = true;

    const card = document.createElement("div");
    card.className = "ls-license-modal";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "ls-license-modal-title");

    card.innerHTML = `
      <header class="ls-license-modal-header">
        <div>
          <p class="ls-license-modal-eyebrow">${branding.productName} · Licensing</p>
          <h2 class="ls-license-modal-title" id="ls-license-modal-title">Unlock ${branding.productName} Pro</h2>
        </div>
        <button type="button" class="ls-license-modal-close" data-ls-close aria-label="Close dialog">${CLOSE_ICON}</button>
      </header>
      <p class="ls-license-modal-reason" data-ls-reason hidden></p>
      <div class="ls-license-modal-body" data-ls-body></div>
      <div class="ls-license-modal-foot" data-ls-foot></div>
    `;

    backdrop.append(card);
    document.body.append(backdrop);

    modalRoot = backdrop;
    modalCard = card;
    modalReason = card.querySelector("[data-ls-reason]");
    modalBody = card.querySelector("[data-ls-body]");
    modalFoot = card.querySelector("[data-ls-foot]");

    card.querySelector("[data-ls-close]").addEventListener("click", () => closeModal());
    backdrop.addEventListener("mousedown", (event) => {
      if (event.target === backdrop) closeModal();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeModal();
      }
    });
  }

  function renderFreeView() {
    // Restore the default free-plan warning unless a specific reason is shown
    // (e.g. after deactivating inside the dialog).
    if (modalReason) {
      if (!modalReason.textContent) {
        modalReason.textContent = `Free plan is limited to ${cfg.freePageLimit} pages per file. Unlock unlimited pages & batch ZIP export.`;
      }
      modalReason.hidden = false;
    }
    modalBody.innerHTML = `
      <div class="ls-license-modal-grid">
        <section class="ls-license-modal-plan ls-license-modal-plan-free">
          <h3 class="ls-license-modal-plan-name">${branding.freePlanName}</h3>
          <p class="ls-license-modal-plan-price"><span>$0</span></p>
          ${featureList(
            branding.freeFeatures.map((f) => f.replace("{limit}", String(cfg.freePageLimit))),
            "free"
          )}
        </section>
        <section class="ls-license-modal-plan ls-license-modal-plan-pro">
          <span class="ls-license-modal-plan-badge">Most popular</span>
          <h3 class="ls-license-modal-plan-name">${branding.proPlanName}</h3>
          <p class="ls-license-modal-plan-price"><span>${branding.proPriceLabel}</span><em>${branding.proPriceNote}</em></p>
          ${featureList(branding.proFeatures, "pro")}
        </section>
      </div>
      <a class="ls-license-modal-cta" data-ls-checkout href="#" target="_blank" rel="noopener">Get ${branding.productName} Pro — ${branding.proPriceLabel}</a>
      <form class="ls-license-modal-form" data-ls-form novalidate>
        <label class="ls-license-modal-label" for="ls-license-modal-key">Already purchased? Enter your license key</label>
        <div class="ls-license-modal-field">
          <input class="ls-license-modal-input" id="ls-license-modal-key" data-ls-key type="text"
                 inputmode="text" autocomplete="off" spellcheck="false"
                 placeholder="XXXX-XXXX-XXXX-XXXX" aria-describedby="ls-license-modal-feedback" />
          <button class="ls-license-modal-btn" type="submit" data-ls-activate>Activate License</button>
        </div>
      </form>
      <p class="ls-license-modal-feedback" id="ls-license-modal-feedback" data-ls-feedback role="status" hidden></p>
    `;

    const checkout = modalBody.querySelector("[data-ls-checkout]");
    checkout.href = cfg.checkoutUrl;

    const form = modalBody.querySelector("[data-ls-form]");
    const input = modalBody.querySelector("[data-ls-key]");
    const submit = modalBody.querySelector("[data-ls-activate]");
    modalFeedback = modalBody.querySelector("[data-ls-feedback]");

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      setFeedback("");
      setLoading(submit, input, true);
      let result;
      try {
        result = await activateLicense(input.value);
      } catch {
        result = { ok: false, message: "Something went wrong. Please try again." };
      }
      setLoading(submit, input, false);
      if (result.ok) {
        renderProView(result.message);
        return;
      }
      setFeedback(result.message, "error");
    });
  }

  function renderProView(successMessage) {
    const info = getLicenseInfo();
    // The free-plan page-limit warning is meaningless once Pro is active.
    if (modalReason) {
      modalReason.hidden = true;
      modalReason.textContent = "";
    }
    const email = info?.customerEmail ? `<span class="ls-license-modal-email">${info.customerEmail}</span>` : "";
    modalBody.innerHTML = `
      <div class="ls-license-modal-active">
        <span class="ls-license-modal-badge-status">${CHECK_ICON} Pro active</span>
        <p class="ls-license-modal-active-key">
          <span class="ls-license-modal-label">License</span>
          <code data-ls-masked>${info?.maskedLicenseKey || "••••"}</code>
        </p>
        ${email}
        <p class="ls-license-modal-active-note">
          This device is activated. Pro features — unlimited pages, batch ZIP export and custom regex —
          are unlocked.
          ${info?.stale ? "<br /><strong>Offline for a while:</strong> reconnect to refresh your license." : ""}
        </p>
      </div>
      <p class="ls-license-modal-feedback" data-ls-feedback role="status" hidden></p>
      <button class="ls-license-modal-btn ls-license-modal-btn-ghost" type="button" data-ls-deactivate>
        Deactivate on this device
      </button>
    `;

    modalFeedback = modalBody.querySelector("[data-ls-feedback]");
    if (successMessage) setFeedback(successMessage, "success");

    const deactivate = modalBody.querySelector("[data-ls-deactivate]");
    deactivate.addEventListener("click", async () => {
      if (deactivate.disabled) return;
      setLoading(deactivate, null, true, "Deactivating…");
      let result;
      try {
        result = await deactivateLicense();
      } catch {
        result = { ok: true, message: "Deactivated on this device." };
      }
      setLoading(deactivate, null, false);
      renderFreeView();
      setFeedback(result.message, "success");
    });
  }

  function setLoading(button, input, loading, label = "Activating…") {
    if (button) {
      button.disabled = loading;
      button.dataset.label = button.dataset.label || button.textContent;
      button.innerHTML = loading
        ? `<span class="ls-license-modal-spinner" aria-hidden="true"></span>${label}`
        : button.dataset.label;
    }
    if (input) input.disabled = loading;
  }

  function setFeedback(message, tone = "info") {
    if (!modalFeedback) return;
    if (!message) {
      modalFeedback.hidden = true;
      modalFeedback.textContent = "";
      return;
    }
    modalFeedback.hidden = false;
    modalFeedback.textContent = message;
    modalFeedback.dataset.tone = tone;
  }

  /** Open (or re-open) the upgrade / activation dialog. */
  function openModal(reasonText) {
    if (typeof document === "undefined") return;
    if (!modalRoot) buildModal();

    const reason = String(reasonText || "").trim();
    if (reason) {
      modalReason.textContent = reason;
      modalReason.hidden = false;
    } else {
      modalReason.textContent = `Free plan is limited to ${cfg.freePageLimit} pages per file. Unlock unlimited pages & batch ZIP export.`;
      modalReason.hidden = false;
    }

    if (isPro()) {
      renderProView("");
    } else {
      renderFreeView();
    }

    lastFocusedElement = document.activeElement;
    isClosing = false;
    modalRoot.hidden = false;
    modalRoot.classList.remove("is-closing");
    requestAnimationFrame(() => {
      const focusTarget =
        modalBody.querySelector("[data-ls-key]")
        || modalBody.querySelector("[data-ls-deactivate]")
        || modalCard.querySelector("[data-ls-close]");
      focusTarget?.focus();
    });
    document.addEventListener("keydown", onDocumentKeydown, true);
  }

  /** Close the dialog (Escape and backdrop-click use the same path). */
  function closeModal() {
    if (!modalRoot || modalRoot.hidden || isClosing) return;
    isClosing = true;
    modalRoot.classList.add("is-closing");
    const finish = () => {
      if (!modalRoot) return;
      modalRoot.hidden = true;
      modalRoot.classList.remove("is-closing");
      isClosing = false;
    };
    // Let the fade-out animation finish, then hide.
    modalRoot.addEventListener("animationend", finish, { once: true });
    setTimeout(finish, 220);
    document.removeEventListener("keydown", onDocumentKeydown, true);
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
  }

  function onDocumentKeydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeModal();
    }
  }

  return {
    config: Object.freeze({ ...cfg, branding: Object.freeze({ ...branding }) }),
    isPro,
    getLicenseInfo,
    canProcessPageCount,
    canUseBatchExport,
    canUseCustomRegex,
    onStatusChange,
    activateLicense,
    validateLicense,
    deactivateLicense,
    shouldRevalidate,
    init,
    openModal,
    closeModal,
  };
}

/**
 * Pre-configured singleton for Redaktix. Import this directly:
 * `import { licenseManager } from "./license.js";`
 */
export const licenseManager = createLicenseManager(DEFAULT_LICENSE_CONFIG);

export default licenseManager;
