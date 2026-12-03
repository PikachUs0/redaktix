/**
 * Reusable batch queue + ZIP packaging engine.
 *
 * Domain-agnostic: it knows nothing about PII, redaction, or any file format.
 * The caller supplies a pluggable `processFileFn(file, index, total)` that
 * returns `{ outputBlob, outputName }` for each queued file.
 *
 * Portability contract:
 * - Only depends on `jszip` (bundled by the host bundler, zero CDN).
 * - No DOM assumptions except `triggerBlobDownload`, which runs in a browser.
 * - Copy `batch-queue.js` + `batch-queue.css` unchanged into another product
 *   (e.g. Phase 2 Bank Statement PDF-to-CSV/Excel) and wire your own
 *   `processFileFn`.
 */
import JSZip from "jszip";

/**
 * Create a batch queue.
 *
 * @param {object} options
 * @param {function} [options.onChange] called with the current items snapshot
 *   whenever queue state changes (useful for re-rendering a UI panel).
 * @returns {object} queue instance
 */
export function createBatchQueue({ onChange } = {}) {
  let items = [];
  let nextId = 1;

  const snapshot = () =>
    items.map((item) => ({
      id: item.id,
      file: item.file,
      name: item.name,
      size: item.size,
      status: item.status,
      progress: item.progress,
      outputBlob: item.outputBlob,
      outputName: item.outputName,
      errorMessage: item.errorMessage,
    }));

  const emit = () => {
    if (typeof onChange === "function") {
      try {
        onChange(snapshot());
      } catch {
        // UI errors must never break batch processing.
      }
    }
  };

  /**
   * Add files to the queue as `queued` items.
   * @param {FileList|Array<File>} fileList
   * @returns {Array<object>} the added items
   */
  function addFiles(fileList) {
    const files = Array.from(fileList || []);
    const added = [];
    for (const file of files) {
      const item = {
        id: String(nextId),
        file,
        name: file.name,
        size: Number(file.size) || 0,
        status: "queued",
        progress: 0,
        outputBlob: null,
        outputName: null,
        errorMessage: null,
      };
      nextId += 1;
      items.push(item);
      added.push(item);
    }
    if (added.length) emit();
    return added;
  }

  /** Remove a queued/finished item by id. Returns false when not found. */
  function removeFile(id) {
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) return false;
    items.splice(index, 1);
    emit();
    return true;
  }

  /** Clear all items. Returns false when already empty. */
  function clear() {
    if (!items.length) return false;
    items = [];
    emit();
    return true;
  }

  /** Return a shallow copy of all items. */
  function getItems() {
    return snapshot();
  }

  /** Return completed items. */
  function getCompletedItems() {
    return items
      .filter((item) => item.status === "done")
      .map((item) => ({ ...item }));
  }

  /**
   * Run `processFileFn` across all queued items with bounded concurrency.
   *
   * @param {function(File,number,number):Promise<{outputBlob:Blob,outputName:string}>} processFileFn
   * @param {object} [options]
   * @param {number} [options.concurrency=1]
   * @returns {Promise<Array<object>>} current items snapshot
   */
  async function runAll(processFileFn, { concurrency = 1 } = {}) {
    const todo = items.filter((item) => item.status === "queued");
    if (!todo.length) return getItems();

    const limit = Math.max(1, Number(concurrency) || 1);
    let cursor = 0;
    let running = 0;

    const processNext = async () => {
      while (cursor < todo.length) {
        const item = todo[cursor];
        cursor += 1;
        running += 1;

        const position = items.indexOf(item) + 1;
        const total = items.length;

        item.status = "processing";
        item.progress = 0;
        item.errorMessage = null;
        emit();

        try {
          const result = await processFileFn(item.file, position, total) || {};
          item.status = "done";
          item.progress = 100;
          item.outputBlob = result.outputBlob ?? null;
          item.outputName = result.outputName ?? null;
        } catch (error) {
          item.status = "error";
          item.progress = 0;
          item.outputBlob = null;
          item.outputName = null;
          item.errorMessage =
            error && typeof error.message === "string" ? error.message : String(error);
        } finally {
          running -= 1;
          emit();
        }
      }
    };

    const workers = [];
    for (let i = 0; i < limit; i += 1) workers.push(processNext());
    await Promise.all(workers);
    return getItems();
  }

  /**
   * Package all completed items into a ZIP blob using JSZip.
   * Colliding output filenames are deduplicated, e.g.
   * `doc_redacted.pdf`, `doc_redacted (2).pdf`.
   *
   * @param {string} zipFilename suggested archive name (used by the caller)
   * @returns {Promise<Blob>} application/zip blob
   */
  async function buildZipBlob(zipFilename) {
    const zip = new JSZip();
    const used = new Map();

    for (const item of getCompletedItems()) {
      if (!item.outputBlob || !item.outputName) continue;
      const entryName = uniqueZipEntryName(item.outputName, used);
      zip.file(entryName, item.outputBlob);
    }

    // `zipFilename` is kept for API symmetry; the caller names the download.
    void zipFilename;
    const blob = await zip.generateAsync({ type: "blob" });
    return blob;
  }

  /**
   * Deduplicate a filename within the ZIP. First occurrence keeps its name;
   * later collisions become `name (2).ext`, `name (3).ext`, etc.
   */
  function uniqueZipEntryName(name, used) {
    const base = String(name || "file.bin").split(/[/\\]/).pop() || "file.bin";
    const count = used.get(base) || 0;
    used.set(base, count + 1);
    if (count === 0) return base;
    const dot = base.lastIndexOf(".");
    const suffix = ` (${count + 1})`;
    if (dot <= 0) return `${base}${suffix}`;
    return `${base.slice(0, dot)}${suffix}${base.slice(dot)}`;
  }

  return {
    addFiles,
    removeFile,
    clear,
    getItems,
    getCompletedItems,
    runAll,
    buildZipBlob,
  };
}

/**
 * Clean browser file download using a revoked object URL.
 * @param {Blob} blob
 * @param {string} filename
 */
export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
