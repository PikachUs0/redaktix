import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  IBAN_COUNTRY_LENGTHS,
  LEGAL_STAMP_PRESETS,
  PII_PRESETS,
  drawRedactionStamp,
  findIbansInText,
  getPiiPreset,
  isValidIban,
} from "../src/js/pii-patterns.js";
import {
  buildDetectionReview,
  detectionsForAutomaticRedaction,
  extractPhoneCandidates,
  extractSsnCandidates,
  extractVknCandidates,
  phoneReviewHints,
} from "../src/js/sensitive-detectors.js";

/** Canonical, checksum-valid IBANs (one per requested country). */
const VALID_IBANS = {
  TR: "TR330006100519786457841326",
  DE: "DE89370400440532013000",
  GB: "GB82WEST12345698765432",
  FR: "FR1420041010050500013M02606",
  NL: "NL91ABNA0417164300",
  ES: "ES9121000418450200051332",
};

describe("IBAN country length map", () => {
  it("carries the official exact length for every requested country", () => {
    const expected = {
      TR: 26, DE: 22, GB: 22, FR: 27, NL: 18, ES: 24, IT: 27, CH: 21,
      AT: 20, BE: 16, SE: 24, NO: 15, DK: 18, FI: 18, PL: 28, PT: 25,
      IE: 22, GR: 27, AE: 23, SA: 24,
    };
    for (const [country, length] of Object.entries(expected)) {
      assert.equal(IBAN_COUNTRY_LENGTHS[country], length, country);
    }
  });
});

describe("isValidIban", () => {
  for (const [country, iban] of Object.entries(VALID_IBANS)) {
    it(`accepts a valid ${country} IBAN in formatted, compact and mixed form`, () => {
      const spaced = iban.replace(/(.{4})/g, "$1 ").trim();
      for (const value of [iban, spaced, iban.toLowerCase(), `${iban.slice(0, 4)}-${iban.slice(4)}`]) {
        assert.equal(isValidIban(value), true, value);
      }
    });
  }

  it("rejects IBANs with a corrupted check digit", () => {
    const corrupted = [
      "TR340006100519786457841326",
      "TR330006100519786457841327",
      "DE90370400440532013000",
      "DE89370400440532013001",
      "GB83WEST12345698765432",
      "GB82WEST12345698765433",
      "FR1520041010050500013M02606",
      "FR1420041010050500013M02607",
      "NL92ABNA0417164300",
      "NL91ABNA0417164301",
      "ES9221000418450200051332",
      "ES9121000418450200051333",
    ];
    for (const iban of corrupted) {
      assert.equal(isValidIban(iban), false, iban);
    }
  });

  it("rejects wrong-length values for a known country", () => {
    const wrongLength = [
      "DE8937040044053201300",
      "DE893704004405320130001",
      "TR33000610051978645784132",
      "TR3300061005197864578413266",
      "GB82WEST123456987654321",
      "FR1420041010050500013M0260",
      "NL91ABNA041716430",
      "ES912100041845020005133",
    ];
    for (const iban of wrongLength) {
      assert.equal(isValidIban(iban), false, iban);
    }
  });

  it("rejects unknown countries, bad shape and empty input", () => {
    assert.equal(isValidIban("XX12345678901234567890"), false);
    assert.equal(isValidIban("TR33"), false);
    assert.equal(isValidIban("TRAB0006100519786457841326"), false);
    assert.equal(isValidIban(""), false);
    assert.equal(isValidIban(null), false);
    assert.equal(isValidIban(undefined), false);
  });

  it("does not raise false positives on prose with alphanumeric codes", () => {
    const prose = [
      "Order AB12 XCDE 7788 shipped today.",
      "Ticket GB12X4Y5Z6 is queued for review.",
      "The TX99 protocol is unrelated.",
      "Serial 4A2B9C1D-E5F6 on the device label.",
      "Ref TR99 0000 1111 2222 (not an IBAN).",
      "Hex 0xA1B2C3D4E5F60718 looks suspicious but is not an account.",
    ];
    for (const line of prose) {
      assert.equal(findIbansInText(line).length, 0, line);
    }
  });
});

describe("findIbansInText", () => {
  it("finds formatted and unformatted IBANs in the same text", () => {
    const text = "Send to TR33 0006 1005 1978 6457 8413 26 or DE89370400440532013000 today.";
    const hits = findIbansInText(text);
    assert.equal(hits.length, 2);
    assert.deepEqual(hits.map((hit) => hit.normalized), [
      VALID_IBANS.TR,
      VALID_IBANS.DE,
    ]);
    assert.deepEqual(hits.map((hit) => hit.countryCode), ["TR", "DE"]);
    assert.equal(hits.every((hit) => hit.type === "iban" && hit.label === "IBAN"), true);
  });

  it("returns exact source indexes for a formatted hit", () => {
    const text = "Account: TR33 0006 1005 1978 6457 8413 26 (main).";
    const [hit] = findIbansInText(text);
    assert.equal(hit.startIndex, text.indexOf("TR33"));
    assert.equal(text.slice(hit.startIndex, hit.endIndex + 1), "TR33 0006 1005 1978 6457 8413 26");
    assert.equal(hit.value, "TR33 0006 1005 1978 6457 8413 26");
  });

  it("returns exact source indexes for an unformatted hit", () => {
    const text = "IBAN NL91ABNA0417164300 confirmed";
    const [hit] = findIbansInText(text);
    assert.equal(hit.startIndex, text.indexOf("NL91"));
    assert.equal(hit.endIndex, text.indexOf("NL91") + VALID_IBANS.NL.length - 1);
    assert.equal(text.slice(hit.startIndex, hit.endIndex + 1), VALID_IBANS.NL);
  });

  it("drops structure-valid candidates whose checksum fails", () => {
    assert.deepEqual(findIbansInText("Account DE90370400440532013000 invalid"), []);
    assert.deepEqual(findIbansInText("Account TR340006100519786457841326 invalid"), []);
  });

  it("requires a clean word boundary after a full-length candidate", () => {
    // Same length as a real GB IBAN, but glued to trailing letters -> not a hit.
    assert.deepEqual(findIbansInText("GB82WEST12345698765432abc"), []);
  });

  it("returns an empty array for empty or non-string input", () => {
    assert.deepEqual(findIbansInText(""), []);
    assert.deepEqual(findIbansInText(null), []);
    assert.deepEqual(findIbansInText(undefined), []);
  });
});

describe("LEGAL_STAMP_PRESETS", () => {
  it("exposes the canonical legal stamp set", () => {
    assert.deepEqual(LEGAL_STAMP_PRESETS.map((preset) => preset.id), [
      "none",
      "confidential",
      "pii",
      "gdpr",
      "hipaa",
      "privileged",
      "trade-secret",
    ]);
    const confidential = LEGAL_STAMP_PRESETS.find((preset) => preset.id === "confidential");
    assert.equal(confidential.stampText, "CONFIDENTIAL");
    const none = LEGAL_STAMP_PRESETS.find((preset) => preset.id === "none");
    assert.equal(none.stampText, "");
  });
});

describe("drawRedactionStamp", () => {
  function createMockContext() {
    const calls = [];
    return {
      calls,
      font: "",
      fillStyle: "",
      textAlign: "",
      textBaseline: "",
      save() { calls.push({ method: "save" }); },
      restore() { calls.push({ method: "restore" }); },
      measureText(text) { return { width: String(text).length * 6 }; },
      fillText(text, x, y) { calls.push({ method: "fillText", text, x, y }); },
    };
  }

  it("does nothing when there is no stamp text", () => {
    const ctx = createMockContext();
    drawRedactionStamp(ctx, { x: 0, y: 0, width: 120, height: 40 }, "");
    assert.equal(ctx.calls.length, 0);
  });

  it("does nothing when the box is too narrow or too short", () => {
    const narrow = createMockContext();
    drawRedactionStamp(narrow, { x: 0, y: 0, width: 25, height: 40 }, "PII");
    assert.equal(narrow.calls.length, 0);

    const short = createMockContext();
    drawRedactionStamp(short, { x: 0, y: 0, width: 120, height: 10 }, "PII");
    assert.equal(short.calls.length, 0);
  });

  it("draws centred, flattened text inside a valid box", () => {
    const ctx = createMockContext();
    drawRedactionStamp(ctx, { x: 10, y: 20, width: 160, height: 50 }, "CONFIDENTIAL");
    const fills = ctx.calls.filter((call) => call.method === "fillText");
    assert.equal(fills.length, 1);
    assert.equal(fills[0].text, "CONFIDENTIAL");
    assert.equal(fills[0].x, 10 + 160 / 2);
    assert.equal(fills[0].y, 20 + 50 / 2);
    assert.equal(ctx.fillStyle, "#FFFFFF");
    assert.equal(ctx.textAlign, "center");
    assert.equal(ctx.textBaseline, "middle");
  });

  it("clamps the auto-scaled font between 8px and 28px", () => {
    const parseSize = (font) => Number(/bold ([\d.]+)px/.exec(font)?.[1]);

    const large = createMockContext();
    drawRedactionStamp(large, { x: 0, y: 0, width: 400, height: 120 }, "PII");
    assert.equal(parseSize(large.font), 28);

    const small = createMockContext();
    drawRedactionStamp(small, { x: 0, y: 0, width: 30, height: 12 }, "PII");
    const size = parseSize(small.font);
    assert.equal(size >= 8 && size <= 28, true, small.font);
  });

  it("honours a custom text colour", () => {
    const ctx = createMockContext();
    drawRedactionStamp(ctx, { x: 0, y: 0, width: 120, height: 40 }, "GDPR", { textColor: "#111111" });
    assert.equal(ctx.fillStyle, "#111111");
  });
});

describe("PII_PRESETS", () => {
  it("maps the canonical preset ids to their metadata", () => {
    assert.deepEqual(Object.keys(PII_PRESETS), ["all", "ssn", "iban", "credit-card", "routing", "ein"]);
    for (const preset of Object.values(PII_PRESETS)) {
      assert.equal(typeof preset.label, "string");
      assert.equal(typeof preset.shortLabel, "string");
      assert.equal(LEGAL_STAMP_PRESETS.some((stamp) => stamp.id === preset.defaultStamp), true, preset.id);
    }
  });

  it("resolves presets via getPiiPreset", () => {
    assert.equal(getPiiPreset("iban").id, "iban");
    assert.equal(getPiiPreset("credit-card").shortLabel, "Card");
    assert.equal(getPiiPreset("does-not-exist"), null);
  });
});

describe("order/reference keep context", () => {
  // Mirrors how editor.js turns extractor output into a review.
  const vknDetections = (source) => extractVknCandidates(source).map((candidate) => {
    const text = typeof candidate === "string" ? candidate : candidate.text;
    return {
      type: "vkn",
      text,
      review: buildDetectionReview({
        type: "vkn",
        text,
        vknUnlabeledChecksumFailed: typeof candidate === "object",
      }),
    };
  });
  const ssnDetections = (source) => extractSsnCandidates(source).map((candidate) => {
    const text = typeof candidate === "string" ? candidate : candidate.text;
    return {
      type: "ssn",
      text,
      review: buildDetectionReview({
        type: "ssn",
        text,
        ssnUnlabeled: typeof candidate === "object",
      }),
    };
  });
  const phoneDetections = (source) => extractPhoneCandidates(source).map((text) => ({
    type: "phone",
    text,
    review: buildDetectionReview({ type: "phone", text, ...phoneReviewHints(source, text) }),
  }));

  it("keeps a checksum-valid tax id out of auto redaction under [KEEP - Order Reference]", () => {
    const detections = vknDetections("[KEEP - Order Reference]\nOrder No: 1234567890");
    assert.ok(detections.length > 0);
    assert.equal(detectionsForAutomaticRedaction(detections).length, 0);
  });

  it("still auto-redacts the same checksum-valid tax id without an order label", () => {
    const detections = vknDetections("Company tax record 1234567890");
    assert.equal(detectionsForAutomaticRedaction(detections).length, 1);
  });

  it("does not auto-redact formatted SSNs under an order/reference label", () => {
    assert.equal(detectionsForAutomaticRedaction(ssnDetections("Reference: 123-45-6789")).length, 0);
    assert.equal(detectionsForAutomaticRedaction(ssnDetections("Sipariş No : 123-45-6789")).length, 0);
  });

  it("still auto-redacts a formatted SSN that carries an SSN label", () => {
    assert.equal(detectionsForAutomaticRedaction(ssnDetections("SSN: 123-45-6789")).length, 1);
  });

  it("does not auto-redact phone-shaped order codes", () => {
    const detections = phoneDetections("[KEEP - Order Reference]\nOrder Code: 05321234567");
    assert.ok(detections.length > 0);
    assert.equal(detectionsForAutomaticRedaction(detections).length, 0);
  });

  it("still auto-redacts a genuine labeled phone", () => {
    assert.equal(detectionsForAutomaticRedaction(phoneDetections("Tel: 05321234567")).length, 1);
  });

  it("keeps invalid-checksum order codes review-only under Turkish labels", () => {
    for (const source of ["Sipariş No : 1111111111", "Referans : 5432109876"]) {
      const detections = vknDetections(source);
      assert.ok(detections.length > 0, source);
      assert.equal(detectionsForAutomaticRedaction(detections).length, 0, source);
    }
  });

  it("keeps an order code review-only when the label sits on the previous line", () => {
    for (const source of [
      "[KEEP - Order Reference]\n1234567890",
      "Order Reference - Customer Copy\n1234567890",
      "Order No:\n1234567890",
    ]) {
      const detections = vknDetections(source);
      assert.ok(detections.length > 0, source);
      assert.equal(detectionsForAutomaticRedaction(detections).length, 0, source);
    }
  });

  it("keeps an SSN-shaped order code review-only when the label is on the previous line", () => {
    assert.equal(detectionsForAutomaticRedaction(ssnDetections("Order Reference\n123-45-6789")).length, 0);
  });

  it("keeps a phone-shaped order code review-only when the label is on the previous line", () => {
    const detections = phoneDetections("[KEEP - Order Reference]\n05321234567");
    assert.ok(detections.length > 0);
    assert.equal(detectionsForAutomaticRedaction(detections).length, 0);
  });
});
