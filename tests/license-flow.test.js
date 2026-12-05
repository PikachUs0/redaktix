/**
 * License activation flow — Polar.sh public Customer Portal License API.
 *
 * The module imports its stylesheet with Vite's `?inline` suffix, which Node
 * cannot resolve. A synchronous resolve hook stubs it so the pure logic can be
 * exercised without a bundler.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join, resolve } from "node:path";
import { beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith("?inline")) {
      return {
        url: "data:text/javascript,export%20default%20''",
        format: "module",
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

function makeStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

globalThis.localStorage = makeStorage();

const { createLicenseManager, DEFAULT_LICENSE_CONFIG } = await import("../src/js/license.js");

const ORG_ID = "ab075395-cb04-4b06-8a28-79d389173b72";
const CHECKOUT_URL =
  "https://buy.polar.sh/polar_cl_5sdKawfVYM88ArCy7BkmW9EvddkAQvnYCxzr416QN3J";

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function createManager(overrides = {}) {
  return createLicenseManager({
    ...DEFAULT_LICENSE_CONFIG,
    storageKey: `test_license_${Math.random().toString(36).slice(2)}`,
    ...overrides,
  });
}

const originalFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.fetch = originalFetch;
});

describe("license config", () => {
  it("ships the Redaktix Polar checkout URL and organization id", () => {
    assert.equal(DEFAULT_LICENSE_CONFIG.checkoutUrl, CHECKOUT_URL);
    assert.equal(DEFAULT_LICENSE_CONFIG.organizationId, ORG_ID);
  });
});

describe("license activation — request shape", () => {
  it("sends organization_id to /activate and /validate", async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body) });
      if (String(url).endsWith("/activate")) {
        return jsonResponse(200, {
          id: "activation_1",
          license_key: { status: "granted", customer: { email: "buyer@example.com" } },
        });
      }
      return jsonResponse(200, {
        status: "granted",
        activation: { id: "activation_1" },
        customer: { email: "buyer@example.com" },
      });
    };

    const manager = createManager();
    const activated = await manager.activateLicense("AAAA-BBBB-CCCC-DDDD");
    assert.equal(activated.ok, true);

    const validated = await manager.validateLicense(true);
    assert.equal(validated.ok, true);

    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/activate$/);
    assert.equal(calls[0].body.organization_id, ORG_ID);
    assert.equal(calls[0].body.key, "AAAA-BBBB-CCCC-DDDD");
    assert.match(calls[1].url, /\/validate$/);
    assert.equal(calls[1].body.organization_id, ORG_ID);
    assert.equal(calls[1].body.key, "AAAA-BBBB-CCCC-DDDD");
  });
});

describe("license activation — error messages", () => {
  it("turns a Polar 404 'Not found' into a user-friendly message", async () => {
    globalThis.fetch = async () =>
      jsonResponse(404, { error: "ResourceNotFound", detail: "Not found" });

    const manager = createManager();
    const result = await manager.activateLicense("NOPE-NOPE-NOPE-NOPE");

    assert.equal(result.ok, false);
    assert.doesNotMatch(result.message, /not found/i);
    assert.doesNotMatch(result.message, /ResourceNotFound/);
    assert.doesNotMatch(result.message, /HTTP 404/);
    assert.match(result.message, /license key/i);
  });

  it("does not surface raw RequestValidationError payloads", async () => {
    globalThis.fetch = async () =>
      jsonResponse(422, { error: "RequestValidationError", detail: "Invalid input" });

    const manager = createManager();
    const result = await manager.activateLicense("BAD");

    assert.equal(result.ok, false);
    assert.doesNotMatch(result.message, /RequestValidationError/);
    assert.ok(result.message.length > 0);
  });

  it("reports a revoked status without leaking internal details", async () => {
    globalThis.fetch = async () =>
      jsonResponse(200, { license_key: { status: "revoked" } });

    const manager = createManager();
    const result = await manager.activateLicense("REVOKED-KEY");

    assert.equal(result.ok, false);
    assert.match(result.message, /revoked/i);
    assert.doesNotMatch(result.message, /\bat\s+\w+\s+\(/);
  });

  it("keeps an informative server detail when Polar explains the rejection", async () => {
    globalThis.fetch = async () =>
      jsonResponse(403, {
        error: "Forbidden",
        detail: "This license key has reached its activation limit.",
      });

    const manager = createManager();
    const result = await manager.activateLicense("LIMIT-KEY");

    assert.equal(result.ok, false);
    assert.equal(result.message, "This license key has reached its activation limit.");
  });
});

describe("license validation — revocation messages", () => {
  async function seedActive(manager) {
    globalThis.fetch = async () =>
      jsonResponse(200, {
        id: "activation_1",
        license_key: { status: "granted", customer: { email: "buyer@example.com" } },
      });
    const result = await manager.activateLicense("AAAA-BBBB-CCCC-DDDD");
    assert.equal(result.ok, true);
  }

  it("explains an expired license and disables Pro", async () => {
    const manager = createManager();
    await seedActive(manager);
    assert.equal(manager.isPro(), true);

    globalThis.fetch = async () => jsonResponse(200, { status: "expired" });
    const result = await manager.validateLicense(true);

    assert.equal(result.ok, false);
    assert.equal(result.status, "expired");
    assert.match(result.message, /expired/i);
    assert.equal(manager.isPro(), false);
  });

  it("explains a 404 validation as an unrecognized license, not 'Not found'", async () => {
    const manager = createManager();
    await seedActive(manager);

    globalThis.fetch = async () =>
      jsonResponse(404, { error: "ResourceNotFound", detail: "Not found" });
    const result = await manager.validateLicense(true);

    assert.equal(result.ok, false);
    assert.equal(result.status, "invalid");
    assert.doesNotMatch(result.message, /^not found$/i);
    assert.doesNotMatch(result.message, /ResourceNotFound/);
    assert.match(result.message, /license/i);
    assert.equal(manager.isPro(), false);
  });

  it("never renders stack-trace-shaped details", async () => {
    const manager = createManager();
    await seedActive(manager);

    globalThis.fetch = async () =>
      jsonResponse(500, {
        detail: "Error: boom\n    at handler (/srv/app/index.js:10:3)",
      });
    const result = await manager.validateLicense(true);

    assert.equal(result.ok, false);
    assert.doesNotMatch(result.message, /\n\s*at\s+/);
    assert.doesNotMatch(result.message, /\/srv\/app/);
  });
});

/* ------------------------------------------------------------------ */
/* Pro active view — source/rules guards (no browser)                  */
/* ------------------------------------------------------------------ */

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const MODAL_CSS = readFileSync(join(ROOT, "src", "css", "license-modal.css"), "utf8");
const LICENSE_SOURCE = readFileSync(join(ROOT, "src", "js", "license.js"), "utf8");

/** Return the declaration body of the first rule whose selector list starts at `selector`. */
function ruleBody(css, selector) {
  const idx = css.indexOf(selector);
  assert.ok(idx >= 0, `expected a rule for ${selector}`);
  const open = css.indexOf("{", idx);
  const close = css.indexOf("}", open);
  assert.ok(open >= 0 && close > open, `expected a declaration block for ${selector}`);
  return css.slice(open + 1, close);
}

describe("pro active view — contrast and warning banner", () => {
  it("renders the active-card License label, key and note in the dark success text color", () => {
    const expected = /color:\s*var\(--ls-license-modal-success-text/;

    assert.match(ruleBody(MODAL_CSS, ".ls-license-modal-active-key .ls-license-modal-label"), expected);
    assert.match(ruleBody(MODAL_CSS, ".ls-license-modal-active-key code"), expected);
    assert.match(ruleBody(MODAL_CSS, ".ls-license-modal-active-note"), expected);
  });

  it("hides the free-plan warning banner when the Pro view renders", () => {
    const start = LICENSE_SOURCE.indexOf("function renderProView(");
    const end = LICENSE_SOURCE.indexOf("function setLoading(");
    assert.ok(start >= 0 && end > start, "expected renderProView to precede setLoading");

    const body = LICENSE_SOURCE.slice(start, end);
    assert.match(body, /modalReason\.hidden\s*=\s*true/);
  });
});

describe("pro plan card — readable contrast", () => {
  it("uses a dark card surface with a crisp brand border", () => {
    const body = ruleBody(MODAL_CSS, ".ls-license-modal-plan-pro");
    assert.match(body, /border:\s*2px\s+solid\s+#2563eb/i);
    assert.match(body, /background:\s*(#111c33|rgba\(37,\s*99,\s*235,\s*0\.14\))/i);
  });

  it("renders Pro, the price, the note and the feature list in light readable colors", () => {
    assert.match(
      ruleBody(MODAL_CSS, ".ls-license-modal-plan-pro .ls-license-modal-plan-name"),
      /color:\s*#ffffff/i
    );
    assert.match(
      ruleBody(MODAL_CSS, ".ls-license-modal-plan-pro .ls-license-modal-plan-price span"),
      /color:\s*#ffffff/i
    );
    assert.match(
      ruleBody(MODAL_CSS, ".ls-license-modal-plan-pro .ls-license-modal-plan-price em"),
      /color:\s*#94a3b8/i
    );
    assert.match(
      ruleBody(MODAL_CSS, ".ls-license-modal-plan-pro .ls-license-modal-list li"),
      /color:\s*#e2e8f0/i
    );
  });
});
