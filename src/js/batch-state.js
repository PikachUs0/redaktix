/**
 * Pure batch-state helpers for the image/PDF editor.
 *
 * No DOM, no OCR and no ZIP dependency, so the rules that decide "has this
 * batch item already been scanned?" and "is Download All (ZIP) available?"
 * stay unit-testable in isolation.
 */

function copyRegion(region) {
  return region && typeof region === "object" ? { ...region } : region;
}

/**
 * Persist a batch item's scan results so switching thumbnails never re-runs
 * OCR. `regions` holds the applied blackout boxes (and therefore the resolved
 * suggestions), mirroring `redactions` for the offscreen ZIP renderer.
 *
 * @param {object} item batch item state object
 * @param {object} [state]
 * @param {Array} [state.detections] remaining (unresolved) suggestions
 * @param {Array} [state.redactions] applied blackout/blur/pixelate regions
 * @param {number} [state.width]
 * @param {number} [state.height]
 * @param {boolean} [state.scanned=true]
 * @returns {object} the same item, mutated
 */
export function persistBatchScanState(
  item,
  { detections, redactions, width, height, scanned = true } = {}
) {
  if (!item || typeof item !== "object") return item;
  if (Array.isArray(detections)) {
    item.detections = detections.map(copyRegion);
  }
  if (Array.isArray(redactions)) {
    item.redactions = redactions.map(copyRegion);
    item.regions = item.redactions.map(copyRegion);
  }
  if (scanned) item.scanned = true;
  if (Number.isFinite(width)) item.width = width;
  if (Number.isFinite(height)) item.height = height;
  return item;
}

/** True when an item carries applied redaction regions. */
export function hasBatchRegions(item) {
  if (!item) return false;
  if (Array.isArray(item.regions) && item.regions.length > 0) return true;
  return Array.isArray(item.redactions) && item.redactions.length > 0;
}

/**
 * "Download All (ZIP)" is enabled for a batch of 2+ items as soon as any item
 * has applied redaction regions or has finished processing. This covers users
 * who redact each thumbnail one by one via "Hide All" instead of running
 * "Batch Auto-Redact All".
 */
export function isBatchZipEnabled(items, { running = false } = {}) {
  if (running) return false;
  if (!Array.isArray(items) || items.length < 2) return false;
  return items.some((item) => hasBatchRegions(item) || item?.status === "completed");
}

/** Batch items that should be flattened into the ZIP download. */
export function batchZipItems(items) {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => hasBatchRegions(item) || item?.status === "completed");
}
