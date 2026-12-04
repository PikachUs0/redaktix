import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDetectionReview,
  detectionsForAutomaticRedaction,
  detectCreditCard,
  detectEin,
  detectRoutingNumber,
  detectSsn,
  extractCreditCardCandidates,
  extractEinCandidates,
  extractRoutingNumberCandidates,
  extractSsnCandidates,
  hasAbaRoutingPrefix,
  hasEinPrefix,
  isValidAbaRoutingNumber,
  isValidEin,
  isValidSsn,
  passesLuhn,
} from "../src/js/sensitive-detectors.js";

const VALID_SSN = "123-45-6789";
const BARE_SSN = "123456789";
const VALID_ROUTING = "021000021";
const VALID_ROUTING_2 = "011000015";
const INVALID_ROUTING = "123456789";

describe("US SSN detector", () => {
  it("validates SSN area/group/serial rules", () => {
    assert.equal(isValidSsn("123-45-6789"), true);
    assert.equal(isValidSsn(BARE_SSN), true);
    assert.equal(isValidSsn("000-45-6789"), false);
    assert.equal(isValidSsn("666-45-6789"), false);
    assert.equal(isValidSsn("900-45-6789"), false);
    assert.equal(isValidSsn("123-00-6789"), false);
    assert.equal(isValidSsn("123-45-0000"), false);
    assert.equal(isValidSsn("12345"), false);
  });

  it("accepts every separator the formatter tolerates and still rejects bad structure", () => {
    assert.equal(isValidSsn("123 45 6789"), true);
    assert.equal(isValidSsn("123\u201345\u20146789"), true);
    assert.equal(isValidSsn("123\u201445\u20146789"), true);
    assert.equal(isValidSsn("001-01-0001"), true);
    assert.equal(isValidSsn("899-99-9999"), true);
    assert.equal(isValidSsn("999-45-6789"), false);
    assert.equal(isValidSsn("123 45 0000"), false);
  });

  it("drops formatted SSN-shaped values that fail the validity rules", () => {
    assert.deepEqual(extractSsnCandidates("SSN 000-45-6789"), []);
    assert.deepEqual(extractSsnCandidates("SSN 123-00-6789"), []);
    assert.deepEqual(extractSsnCandidates("SSN 123-45-0000"), []);
    assert.deepEqual(extractSsnCandidates("SSN 900-45-6789"), []);
    assert.deepEqual(extractSsnCandidates("SSN 666-45-6789"), []);
  });

  it("accepts hyphenated SSNs as strings", () => {
    const found = extractSsnCandidates(`Name: Jane\nSSN: ${VALID_SSN}`);
    assert.ok(found.includes(VALID_SSN));
    assert.equal(found.every((item) => typeof item === "string"), true);
  });

  it("accepts a labeled 9-digit block but flags an unlabeled one for review", () => {
    const labeled = extractSsnCandidates(`SSN ${BARE_SSN}`);
    assert.ok(labeled.includes(BARE_SSN));

    const unlabeled = extractSsnCandidates(`Reference ${BARE_SSN} on file`);
    assert.equal(unlabeled.every((item) => typeof item === "object"), true);
    assert.equal(unlabeled[0].text, BARE_SSN);
    assert.equal(unlabeled[0].needsReview, true);
  });

  it("marks unlabeled SSNs as needsReview and excludes them from auto-redaction", () => {
    const detections = detectSsn(`Reference ${BARE_SSN} on file`);
    assert.equal(detections[0].type, "ssn");
    assert.equal(detections[0].review.needsReview, true);
    assert.equal(detections[0].review.validation, "unverified");
    assert.deepEqual(detectionsForAutomaticRedaction(detections), []);

    const labeled = detectSsn(`SSN ${VALID_SSN}`);
    assert.equal(Boolean(labeled[0].review?.needsReview), false);
    assert.equal(detectionsForAutomaticRedaction(labeled).length, 1);
  });

  it("normalizes OCR lookalike glyphs before the SSN rules", () => {
    assert.equal(isValidSsn("l23-45-6789"), true);
    assert.equal(isValidSsn("123-45-678O"), true);
    assert.deepEqual(extractSsnCandidates("SSN:l23-45-678O"), ["l23-45-678O"]);
  });

  it("accepts a tight SSN: label with no leading space", () => {
    assert.deepEqual(extractSsnCandidates("SSN:412-34-5678"), ["412-34-5678"]);
  });
});

describe("US ABA routing number detector", () => {
  it("requires a valid ABA prefix and checksum", () => {
    assert.equal(hasAbaRoutingPrefix(VALID_ROUTING), true);
    assert.equal(hasAbaRoutingPrefix("991234567"), false);
    assert.equal(isValidAbaRoutingNumber(VALID_ROUTING), true);
    assert.equal(isValidAbaRoutingNumber(VALID_ROUTING_2), true);
    assert.equal(isValidAbaRoutingNumber(INVALID_ROUTING), false);
  });

  it("detects checksum-valid routing numbers as auto-redactable", () => {
    const detections = detectRoutingNumber(`Routing (ABA): ${VALID_ROUTING}\nAccount: 000123456789`);
    assert.equal(detections.some((item) => item.text === VALID_ROUTING), true);
    const routing = detections.find((item) => item.text === VALID_ROUTING);
    assert.equal(routing.type, "routing_number");
    assert.equal(Boolean(routing.review?.needsReview), false);
    assert.equal(detectionsForAutomaticRedaction(detections).some((item) => item.text === VALID_ROUTING), true);
    assert.equal(buildDetectionReview({ type: "routing_number", text: VALID_ROUTING }).validation, "checksum");
  });

  it("drops a bad-checksum number unless a routing label is present", () => {
    assert.deepEqual(extractRoutingNumberCandidates(INVALID_ROUTING), []);
    const labeled = extractRoutingNumberCandidates(`Routing number ${INVALID_ROUTING}`);
    assert.equal(labeled.length, 1);
    assert.equal(labeled[0].needsReview, true);
  });

  it("uses the 3-7-1 weighted mod-10 checksum", () => {
    const weighted = (value) => {
      const digits = String(value).split("").map(Number);
      return 3 * (digits[0] + digits[3] + digits[6])
        + 7 * (digits[1] + digits[4] + digits[7])
        + 1 * (digits[2] + digits[5] + digits[8]);
    };
    for (const routing of [VALID_ROUTING, VALID_ROUTING_2, "121000358", "322271627"]) {
      assert.equal(isValidAbaRoutingNumber(routing), true, routing);
      assert.equal(weighted(routing) % 10, 0, routing);
    }
    for (const routing of ["021000022", "121000359", "322271628"]) {
      assert.equal(isValidAbaRoutingNumber(routing), false, routing);
      assert.notEqual(weighted(routing) % 10, 0, routing);
    }
  });

  it("drops checksum-valid routing numbers without routing context", () => {
    assert.deepEqual(extractRoutingNumberCandidates(VALID_ROUTING), []);
    assert.deepEqual(detectRoutingNumber(VALID_ROUTING), []);
    assert.deepEqual(extractRoutingNumberCandidates("INV-883920114"), []);
    assert.deepEqual(extractRoutingNumberCandidates("021000022"), []);
  });

  it("keeps a checksum-valid routing number only with routing context", () => {
    assert.deepEqual(extractRoutingNumberCandidates(`Routing (ABA): ${VALID_ROUTING}`), [VALID_ROUTING]);
    assert.deepEqual(extractRoutingNumberCandidates(`Routing:${VALID_ROUTING}`), [VALID_ROUTING]);
  });

  it("normalizes OCR lookalike glyphs before the ABA checksum", () => {
    const glyph = "O21OOOO21";
    assert.equal(isValidAbaRoutingNumber(glyph), true);
    assert.deepEqual(extractRoutingNumberCandidates(`Routing (ABA): ${glyph}`), [glyph]);
  });
});

describe("Luhn card checksum", () => {
  it("accepts only numbers whose check digit satisfies Luhn", () => {
    assert.equal(passesLuhn("4242 4242 4242 4242"), true);
    assert.equal(passesLuhn("4111111111111111"), true);
    assert.equal(passesLuhn("5555555555554444"), true);
    assert.equal(passesLuhn("4242424242424241"), false);
    assert.equal(passesLuhn("1234567812345678"), false);
  });

  it("rejects values outside the 13-19 digit range", () => {
    assert.equal(passesLuhn("424242424242"), false);
    assert.equal(passesLuhn("42424242424242424242"), false);
  });

  it("drops card-shaped values that fail Luhn or repeat one digit", () => {
    assert.deepEqual(extractCreditCardCandidates("4242 4242 4242 4241"), []);
    assert.equal(passesLuhn("8888 8888 8888 8888"), true);
    assert.deepEqual(extractCreditCardCandidates("8888 8888 8888 8888"), []);
    const detections = detectCreditCard("Card 4242 4242 4242 4242");
    assert.equal(detections.length, 1);
    assert.equal(detections[0].type, "credit_card");
    assert.equal(buildDetectionReview({ type: "credit_card", text: "4242 4242 4242 4242" }).validation, "checksum");
  });
});

describe("review wiring for US detectors", () => {
  it("flags unlabeled SSN and failed routing checksum warnings", () => {
    const ssn = buildDetectionReview({ type: "ssn", text: BARE_SSN, ssnUnlabeled: true });
    assert.equal(ssn.needsReview, true);
    assert.equal(ssn.patternMatched, true);

    const routing = buildDetectionReview({ type: "routing_number", text: INVALID_ROUTING, routingUnlabeled: true });
    assert.equal(routing.needsReview, true);
    assert.equal(routing.patternMatched, true);
  });
});

describe("US EIN detector", () => {
  it("accepts only formatted NN-NNNNNNN values with a valid IRS campus prefix", () => {
    for (const value of ["12-3456789", "01-1234567", "06-0000000", "98-7654321", "99-1234567"]) {
      assert.equal(isValidEin(value), true, value);
    }
  });

  it("rejects reserved gaps in the IRS campus prefix list", () => {
    for (const value of ["07-3456789", "09-3456789", "00-3456789", "17-3456789", "69-3456789", "70-3456789", "96-3456789", "97-3456789"]) {
      assert.equal(isValidEin(value), false, value);
    }
  });

  it("requires the hyphenated NN-NNNNNNN shape", () => {
    assert.equal(isValidEin("123456789"), false);
    assert.equal(isValidEin("123-456789"), false);
    assert.equal(isValidEin("12-345678"), false);
    assert.equal(isValidEin("12-34567890"), false);
  });

  it("exposes the campus-prefix gate independently", () => {
    assert.equal(hasEinPrefix("123456789"), true);
    assert.equal(hasEinPrefix("071234567"), false);
    assert.equal(hasEinPrefix("12345"), false);
  });

  it("extracts only campus-prefixed formatted EINs and ignores random hyphenated numbers", () => {
    assert.deepEqual(extractEinCandidates("EIN 12-3456789"), ["12-3456789"]);
    assert.deepEqual(extractEinCandidates("Reference 07-3456789 on file"), []);
    assert.deepEqual(extractEinCandidates("Call 555-1234567 now"), []);
  });

  it("detects EINs as auto-redactable pattern matches", () => {
    const detections = detectEin("Employer EIN: 12-3456789");
    assert.equal(detections.length, 1);
    assert.equal(detections[0].type, "ein");
    assert.equal(detections[0].text, "12-3456789");
    assert.deepEqual(detectionsForAutomaticRedaction(detections).map((item) => item.text), ["12-3456789"]);
    assert.equal(buildDetectionReview({ type: "ein", text: "12-3456789" }).validation, "pattern");
  });

  it("normalizes OCR glyphs and accepts a tight EIN: label", () => {
    assert.equal(isValidEin("12-345678O"), true);
    assert.deepEqual(extractEinCandidates("EIN:12-345678O"), ["12-345678O"]);
  });
});
