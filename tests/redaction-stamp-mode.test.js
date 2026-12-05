import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import {
  isStampModeNone,
  regionsForStampMode,
  resolveAutoRedactionStamp,
} from "../src/js/batch-state.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EDITOR = readFileSync(join(ROOT, "src", "js", "editor.js"), "utf8");

describe("toolbar label mode: None", () => {
  it("treats the empty option and legacy 'none' as None", () => {
    assert.equal(isStampModeNone(""), true);
    assert.equal(isStampModeNone("none"), true);
    assert.equal(isStampModeNone("None"), true);
    assert.equal(isStampModeNone(null), true);
    assert.equal(isStampModeNone(undefined), true);
    assert.equal(isStampModeNone("PII"), false);
  });

  it("does not emit a PII label for auto-redacted regions when None is selected", () => {
    for (const selection of ["", "none", null]) {
      assert.equal(resolveAutoRedactionStamp(selection), "");
      const autoRedacted = [{ id: "r1", type: "blackout", stampText: "PII" }];
      const [region] = regionsForStampMode(autoRedacted, selection);
      assert.notEqual(region.stampText, "PII");
      assert.equal(region.stampText, undefined);
      // The original region is left untouched.
      assert.equal(autoRedacted[0].stampText, "PII");
    }
  });

  it("keeps the selected stamp text when a label mode is active", () => {
    assert.equal(resolveAutoRedactionStamp("PII"), "PII");
    const regions = [{ id: "r1", type: "blackout", stampText: "PII" }];
    assert.equal(regionsForStampMode(regions, "PII"), regions);
  });

  it("wires the label mode into auto-redaction and both render paths", () => {
    assert.match(EDITOR, /stampText:\s*resolveAutoRedactionStamp\(currentStampSelection\(\)\)/);
    assert.match(EDITOR, /blackoutDetections\([^)]*resolveAutoRedactionStamp\(currentStampSelection\(\)\)/);
    assert.match(EDITOR, /isStampModeNone\(currentStampSelection\(\)\)\s*\?\s*""\s*:\s*redaction\.stampText/);
    assert.match(EDITOR, /redactions:\s*regionsForStampMode\(editorState\.redactions, currentStampSelection\(\)\)/);
    assert.match(EDITOR, /regionsForStampMode\(cached\.redactions, stampSelection\)/);
  });
});
