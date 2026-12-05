import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import {
  batchZipItems,
  isBatchZipEnabled,
  persistBatchScanState,
} from "../src/js/batch-state.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EDITOR = readFileSync(join(ROOT, "src", "js", "editor.js"), "utf8");

describe("batch scan caching", () => {
  it("persists scanned flag, regions, detections and dimensions on an item", () => {
    const item = {
      id: "a",
      status: "completed",
      detections: [],
      redactions: [],
      regions: [],
      width: 0,
      height: 0,
      scanned: false,
    };
    const detections = [{ id: "d1", type: "email", review: { needsReview: true } }];
    const redactions = [{ id: "r1", type: "blackout", x: 10, y: 20, width: 30, height: 40 }];

    persistBatchScanState(item, { detections, redactions, width: 320, height: 200, scanned: true });

    assert.equal(item.scanned, true);
    assert.deepEqual(item.regions, redactions);
    assert.deepEqual(item.redactions, redactions);
    assert.deepEqual(item.detections, detections);
    assert.equal(item.width, 320);
    assert.equal(item.height, 200);
    // The cached state must be a defensive copy, not an alias of the caller.
    assert.notEqual(item.regions, redactions);
    assert.notEqual(item.regions[0], redactions[0]);
  });

  it("keeps previously scanned items cached when only regions are synced", () => {
    const item = { id: "b", status: "completed", detections: [], redactions: [], regions: [], scanned: true };

    persistBatchScanState(item, {
      redactions: [{ id: "r2", type: "blackout", x: 1, y: 2, width: 3, height: 4 }],
    });

    assert.equal(item.scanned, true);
    assert.equal(item.regions.length, 1);
    assert.equal(item.regions[0].x, 1);
  });

  it("wires scan caching into the editor so thumbnail clicks skip re-scanning", () => {
    assert.match(EDITOR, /persistBatchScanState/);
    assert.match(EDITOR, /skipAutoScan:\s*Boolean\(item\.scanned\)/);
    assert.match(EDITOR, /scanned:\s*false/);
    assert.match(EDITOR, /regions:\s*\[\]/);
  });
});

describe("Download All (ZIP) enablement", () => {
  it("requires at least two batch items", () => {
    const redacted = { status: "completed", regions: [{ id: "r", type: "blackout" }] };
    assert.equal(isBatchZipEnabled([redacted]), false);
    assert.equal(isBatchZipEnabled([]), false);
    assert.equal(isBatchZipEnabled(null), false);
  });

  it("enables when an individually redacted item has regions even without Completed status", () => {
    const items = [
      { status: "processing", regions: [] },
      { status: "failed", regions: [{ id: "r1", type: "blackout", x: 1, y: 1, width: 5, height: 5 }] },
    ];
    assert.equal(isBatchZipEnabled(items), true);
    assert.deepEqual(batchZipItems(items), [items[1]]);
  });

  it("enables when any item is completed and disables while the batch is running", () => {
    const items = [
      { status: "completed", regions: [] },
      { status: "queued", regions: [] },
    ];
    assert.equal(isBatchZipEnabled(items), true);
    assert.equal(isBatchZipEnabled(items, { running: true }), false);
    assert.deepEqual(batchZipItems(items), [items[0]]);
  });

  it("wires the ZIP helper into the editor", () => {
    assert.match(EDITOR, /isBatchZipEnabled\(/);
    assert.match(EDITOR, /batchZipItems\(/);
  });
});
