/**
 * Standalone, zero-dependency PII pattern toolkit for Redaktix.
 *
 * Provides three reusable pieces shared by the editor UI and the programmatic
 * SEO (pSEO) tool pages:
 *   1. International IBAN detection + ISO 7064 Mod-97 checksum validation.
 *   2. Legal redaction stamp presets and an HTML5 Canvas stamp renderer.
 *   3. Canonical PII preset definitions.
 *
 * This module has no imports so it can be loaded from workers, tool pages, or
 * tests without pulling in the editor.
 */

/**
 * ISO 13616 IBAN registry: exact character length per country code.
 * @type {Readonly<Record<string, number>>}
 */
export const IBAN_COUNTRY_LENGTHS = Object.freeze({
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BI: 28,
  BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DJ: 27, DK: 18, DO: 28,
  EE: 20, EG: 29, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18,
  GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30,
  KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, LY: 25, MC: 27,
  MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28,
  PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, RU: 33, SA: 24, SC: 31, SD: 18, SE: 24,
  SI: 19, SK: 24, SM: 27, ST: 25, SV: 28, TL: 23, TN: 24, TR: 26, UA: 29, VA: 22,
  VG: 24, XK: 20,
});

/** Compact an IBAN candidate: drop spaces/hyphens, uppercase. */
function compactIban(rawInput) {
  return String(rawInput ?? "").replace(/[\s-]+/g, "").toUpperCase();
}

/**
 * ISO 7064 Mod-97-10 remainder for a compact IBAN.
 * Expands A-Z to 10-35 and folds digits one at a time so the running value
 * never exceeds 96 * 10 + 9 — no floating-point overflow for any length.
 * @param {string} compact
 * @returns {number} remainder in 0-96 (1 means the checksum passed)
 */
function ibanMod97(compact) {
  const rearranged = compact.slice(4) + compact.slice(0, 4);
  let remainder = 0;
  for (let index = 0; index < rearranged.length; index += 1) {
    const code = rearranged.charCodeAt(index);
    const piece = code >= 65 && code <= 90
      ? String(code - 55)
      : rearranged[index];
    for (let digit = 0; digit < piece.length; digit += 1) {
      remainder = (remainder * 10 + (piece.charCodeAt(digit) - 48)) % 97;
    }
  }
  return remainder;
}

/**
 * Validate an IBAN: compact it, check the `^[A-Z]{2}\d{2}[A-Z0-9]+$` shape,
 * check the exact country length from {@link IBAN_COUNTRY_LENGTHS}, then verify
 * the ISO 7064 Mod-97 checksum (remainder === 1).
 * @param {string} rawInput formatted or unformatted IBAN
 * @returns {boolean}
 */
export function isValidIban(rawInput) {
  const compact = compactIban(rawInput);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(compact)) return false;
  const countryCode = compact.slice(0, 2);
  const expectedLength = IBAN_COUNTRY_LENGTHS[countryCode];
  if (!expectedLength || compact.length !== expectedLength) return false;
  return ibanMod97(compact) === 1;
}

const IBAN_SEED_PATTERN = /(?<![A-Za-z0-9])[A-Za-z]{2}\d{2}/g;
const ALNUM_PATTERN = /[A-Za-z0-9]/;
const IBAN_SEPARATOR_PATTERN = /[ -]/;

/**
 * Find every checksum-valid IBAN in a block of text.
 *
 * Scans for country-code seeds, then walks forward over alphanumeric groups
 * (single spaces/hyphens allowed between groups) collecting exactly the
 * country's official length. Candidates that fall short or are followed by
 * another alphanumeric character are rejected, and every survivor must pass
 * {@link isValidIban} — so there are zero checksum false positives.
 *
 * @param {string} text
 * @returns {Array<{ type: "iban", label: "IBAN", value: string, normalized: string,
 *   countryCode: string, startIndex: number, endIndex: number }>}
 */
export function findIbansInText(text) {
  const source = String(text ?? "");
  const results = [];
  IBAN_SEED_PATTERN.lastIndex = 0;

  let seed;
  while ((seed = IBAN_SEED_PATTERN.exec(source)) !== null) {
    const startIndex = seed.index;
    const countryCode = source.slice(startIndex, startIndex + 2).toUpperCase();
    const expectedLength = IBAN_COUNTRY_LENGTHS[countryCode];
    if (!expectedLength) continue;

    let cursor = startIndex;
    let collected = 0;
    const chars = [];
    while (cursor < source.length && collected < expectedLength) {
      const char = source[cursor];
      if (ALNUM_PATTERN.test(char)) {
        chars.push(char.toUpperCase());
        collected += 1;
        cursor += 1;
      } else if (IBAN_SEPARATOR_PATTERN.test(char)) {
        cursor += 1;
      } else {
        break;
      }
    }

    if (collected < expectedLength) continue;

    const endIndex = cursor - 1;
    const nextChar = source[cursor];
    if (nextChar && ALNUM_PATTERN.test(nextChar)) continue;

    const normalized = chars.join("");
    if (!isValidIban(normalized)) continue;

    results.push({
      type: "iban",
      label: "IBAN",
      value: source.slice(startIndex, endIndex + 1),
      normalized,
      countryCode,
      startIndex,
      endIndex,
    });

    IBAN_SEED_PATTERN.lastIndex = endIndex + 1;
  }

  return results;
}

/**
 * Legal redaction stamp presets. `stampText` is drawn centred inside a redaction
 * box; an empty string keeps the box a clean solid fill.
 * @type {ReadonlyArray<{ id: string, label: string, stampText: string }>}
 */
export const LEGAL_STAMP_PRESETS = Object.freeze([
  Object.freeze({ id: "none", label: "None (Solid Black)", stampText: "" }),
  Object.freeze({ id: "confidential", label: "CONFIDENTIAL", stampText: "CONFIDENTIAL" }),
  Object.freeze({ id: "pii", label: "PII", stampText: "PII" }),
  Object.freeze({ id: "gdpr", label: "GDPR", stampText: "GDPR" }),
  Object.freeze({ id: "hipaa", label: "HIPAA", stampText: "HIPAA" }),
  Object.freeze({ id: "privileged", label: "PRIVILEGED", stampText: "PRIVILEGED" }),
  Object.freeze({ id: "trade-secret", label: "TRADE SECRET", stampText: "TRADE SECRET" }),
]);

const STAMP_MIN_FONT_PX = 8;
const STAMP_MAX_FONT_PX = 28;
const STAMP_MIN_WIDTH_PX = 26;
const STAMP_MIN_HEIGHT_PX = 11;

function clampStampFontSize(value) {
  if (!Number.isFinite(value)) return STAMP_MIN_FONT_PX;
  return Math.max(STAMP_MIN_FONT_PX, Math.min(STAMP_MAX_FONT_PX, value));
}

/**
 * Draw a centred, auto-scaled legal stamp directly onto a rasterized canvas 2D
 * context so the label is permanently flattened on export.
 *
 * The stamp is skipped (leaving a clean solid fill) when there is no text or the
 * box is too small for legible micro-text. Otherwise a bold sans-serif font is
 * auto-scaled to fit inside `box.width * 0.86` and `box.height * 0.68`, clamped
 * to 8-28px.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, width: number, height: number }} box canvas pixel coordinates
 * @param {string} stampText
 * @param {{ textColor?: string }} [options]
 */
export function drawRedactionStamp(ctx, box, stampText, options = {}) {
  if (!ctx || typeof ctx.fillText !== "function") return;
  const text = String(stampText ?? "").trim();
  if (!text) return;

  const width = Number(box?.width);
  const height = Number(box?.height);
  if (!Number.isFinite(width) || !Number.isFinite(height)) return;
  if (width < STAMP_MIN_WIDTH_PX || height < STAMP_MIN_HEIGHT_PX) return;

  const maxTextWidth = width * 0.86;
  const maxTextHeight = height * 0.68;
  const textColor = options.textColor || "#FFFFFF";
  const fontSpec = (size) => `bold ${size}px Arial, sans-serif`;

  let fontSize = clampStampFontSize(maxTextHeight);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = fontSpec(fontSize);

  if (typeof ctx.measureText === "function") {
    const measured = Number(ctx.measureText(text)?.width);
    if (measured > 0 && measured > maxTextWidth) {
      fontSize = clampStampFontSize(fontSize * (maxTextWidth / measured));
      ctx.font = fontSpec(fontSize);
    }
  }

  ctx.fillStyle = textColor;
  ctx.fillText(text, box.x + width / 2, box.y + height / 2);
  ctx.restore();
}

/**
 * Canonical PII presets shared by the editor UI and the pSEO tool pages.
 * `defaultStamp` references a {@link LEGAL_STAMP_PRESETS} id.
 * @type {Readonly<Record<string, { id: string, label: string, shortLabel: string, defaultStamp: string }>>}
 */
export const PII_PRESETS = Object.freeze({
  all: Object.freeze({ id: "all", label: "All sensitive data", shortLabel: "All", defaultStamp: "confidential" }),
  ssn: Object.freeze({ id: "ssn", label: "Social Security Number (SSN)", shortLabel: "SSN", defaultStamp: "pii" }),
  iban: Object.freeze({ id: "iban", label: "IBAN", shortLabel: "IBAN", defaultStamp: "pii" }),
  "credit-card": Object.freeze({ id: "credit-card", label: "Credit card number", shortLabel: "Card", defaultStamp: "pii" }),
  routing: Object.freeze({ id: "routing", label: "Bank routing number (ABA)", shortLabel: "Routing", defaultStamp: "pii" }),
  ein: Object.freeze({ id: "ein", label: "Employer Identification Number (EIN)", shortLabel: "EIN", defaultStamp: "pii" }),
});

/**
 * Resolve a PII preset by id.
 * @param {string} id
 * @returns {{ id: string, label: string, shortLabel: string, defaultStamp: string } | null}
 */
export function getPiiPreset(id) {
  return PII_PRESETS[id] || null;
}
