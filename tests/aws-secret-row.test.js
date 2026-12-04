/**
 * Candidate box alignment + same-row AWS Secret Access Key coverage.
 *
 * - PDF `hasEOL` re-buckets a single visual row into sibling line objects, so an
 *   `AKIA…` access key id and its 40-char secret can live on two different lines
 *   that sit at the same y. The secret must still be detected with a box that
 *   tightly matches its own word (no stray box over the neighbouring column).
 * - A 10-digit window inside a longer base64-ish token must not become a VKN.
 * - `getMatchBoundingBoxes` must not paint a box bridging an implausible
 *   whitespace / table-column gap, and must reject empty match text.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractVknCandidates, getMatchBoundingBoxes } from "../src/js/sensitive-detectors.js";
import { detectStructuredDataFromLines } from "../src/js/structured-lines.js";

const AKIA = "AKIAIOSFODNN7EXAMPLE";
// 40 chars, only lowercase + digits → skips the 3-class high-entropy heuristic.
const SECRET_2CLASS = "abcdefghij0123456789abcdefghij0123456789";
// 40 chars, three character classes → already found per-line without AWS context.
const SECRET_4CLASS = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY";

function bbox(x0, y0, width, height) {
  return { x0, y0, x1: x0 + width, y1: y0 + height, x: x0, y: y0, width, height, w: width, h: height };
}

function word(text, x0, y0, lineId, lineIndex) {
  return {
    text,
    confidence: 95,
    bbox: bbox(x0, y0, Math.max(8, text.length * 8), 16),
    lineId,
    lineIndex,
    wordIndex: 0,
  };
}

function line(id, words, y, lineIndex) {
  const x0 = Math.min(...words.map((item) => item.bbox.x0));
  const x1 = Math.max(...words.map((item) => item.bbox.x1));
  return {
    id,
    text: words.map((item) => item.text).join(" "),
    confidence: 95,
    bbox: bbox(x0, y, x1 - x0, 16),
    words,
    lineIndex,
  };
}

function run(lines, imageSize) {
  return detectStructuredDataFromLines(lines, {
    profileId: "global-turkey",
    imageSize,
    linesById: new Map(lines.map((item) => [item.id, item])),
  });
}

function normalized(wordBox, imageSize) {
  return {
    normX: wordBox.x0 / imageSize.width,
    normY: wordBox.y0 / imageSize.height,
    normWidth: (wordBox.x1 - wordBox.x0) / imageSize.width,
    normHeight: (wordBox.y1 - wordBox.y0) / imageSize.height,
  };
}

function assertTight(detection, wordBox, imageSize, label) {
  assert.ok(detection, `${label}: expected a detection`);
  const expected = normalized(wordBox, imageSize);
  for (const key of ["normX", "normY", "normWidth", "normHeight"]) {
    assert.ok(
      Math.abs(detection[key] - expected[key]) <= 0.002,
      `${label}: ${key} ${detection[key]} != ${expected[key]}`
    );
  }
}

function describeDetections(detections) {
  return JSON.stringify(detections.map((item) => `${item.type}:${item.text}`));
}

describe("AWS secret access key beside an access key id", () => {
  it("detects a 40-char 2-class secret on a sibling line at the same row", () => {
    const imageSize = { width: 1000, height: 200 };
    const akiaWord = word(AKIA, 10, 10, "pdf-0", 0);
    const secretWord = word(SECRET_2CLASS, 400, 10, "pdf-1", 1);
    const akiaLine = line("pdf-0", [akiaWord], 10, 0);
    const secretLine = line("pdf-1", [secretWord], 10, 1);
    const detections = run([akiaLine, secretLine], imageSize);

    const secretDetection = detections.find(
      (item) => item.type === "api_token" && item.text === SECRET_2CLASS
    );
    assert.ok(secretDetection, `same-row secret missing; got ${describeDetections(detections)}`);
    assertTight(secretDetection, secretWord.bbox, imageSize, "same-row aws secret");
    assert.ok(
      secretDetection.normX * imageSize.width >= akiaWord.bbox.x1 - 0.5,
      "secret box must not reach back across the AKIA column"
    );
    assert.ok(
      detections.some((item) => item.type === "api_token" && item.text === AKIA),
      "access key id itself must still be detected"
    );
  });

  it("keeps detecting a 3-class secret on a sibling line", () => {
    const imageSize = { width: 1000, height: 200 };
    const akiaWord = word(AKIA, 10, 10, "pdf-0", 0);
    const secretWord = word(SECRET_4CLASS, 400, 10, "pdf-1", 1);
    const detections = run(
      [line("pdf-0", [akiaWord], 10, 0), line("pdf-1", [secretWord], 10, 1)],
      imageSize
    );
    const secretDetection = detections.find(
      (item) => item.type === "api_token" && item.text === SECRET_4CLASS
    );
    assert.ok(secretDetection, `3-class secret missing; got ${describeDetections(detections)}`);
    assertTight(secretDetection, secretWord.bbox, imageSize, "same-row 3-class secret");
  });

  it("does not emit a VKN for digits inside a 40-char token", () => {
    assert.deepEqual(extractVknCandidates(SECRET_2CLASS), []);

    const imageSize = { width: 1000, height: 200 };
    const combined = line(
      "pdf-combined",
      [word(AKIA, 10, 10, "pdf-combined", 0), word(SECRET_2CLASS, 400, 10, "pdf-combined", 0)],
      10,
      0
    );
    const detections = run([combined], imageSize);
    assert.deepEqual(
      detections.filter((item) => item.type === "vkn"),
      [],
      `stray VKN inside the secret: ${describeDetections(detections)}`
    );
    const secretDetection = detections.find(
      (item) => item.type === "api_token" && item.text === SECRET_2CLASS
    );
    assert.ok(secretDetection, `combined-line secret missing; got ${describeDetections(detections)}`);
    assertTight(secretDetection, combined.words[1].bbox, imageSize, "combined-line aws secret");
  });

  it("still reads a genuine labelled VKN", () => {
    const candidates = extractVknCandidates("Vergi No:1234567890").map((item) =>
      typeof item === "string" ? item : item.text
    );
    assert.deepEqual(candidates, ["1234567890"]);
  });
});

describe("candidate bounding boxes", () => {
  it("returns no box for empty or whitespace-only match text", () => {
    const words = [word("SECRET", 10, 10, "row", 0)];
    assert.equal(getMatchBoundingBoxes(words, "   "), null);
    assert.equal(getMatchBoundingBoxes(words, ""), null);
  });

  it("does not bridge an implausible whitespace / column gap", () => {
    const left = word("SECRETVALUE", 10, 10, "row", 0);
    const right = word("TAIL", 600, 10, "row", 0);
    // Space-insensitive search would otherwise join these two far-apart words.
    const box = getMatchBoundingBoxes([left, right], "SECRETVALUETAIL");
    assert.equal(box, null, "box must not span a large whitespace/column gap");
  });

  it("keeps a tight box for adjacent OCR-split words", () => {
    const left = word("user+filter", 10, 10, "row", 0);
    const right = word("@mail.co.uk", 100, 10, "row", 0);
    const box = getMatchBoundingBoxes([left, right], "user+filter@mail.co.uk");
    assert.ok(box, "adjacent OCR-split words must still box");
    assert.equal(box.x0, 10);
    assert.equal(box.x1, 188);
  });
});
