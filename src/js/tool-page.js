import "../css/tool-page.css";
import { loadOcrModule } from "./ocr-loader.js";
import { generateSampleFile } from "./sample-doc.js";
import { stashPendingToolFile } from "./tool-handoff.js";
import { initPwaInstall } from "./pwa-install.js";
import { trackEvent } from "./analytics.js";

initPwaInstall();

const root = document.querySelector("[data-tool-slug]");
const slug = root?.dataset.toolSlug || "";
const zone = document.querySelector("[data-tool-dropzone]");
const input = document.getElementById("toolFileInput");
const status = document.querySelector("[data-tool-status]");

async function acceptToolFile(file) {
  if (!file || !slug) return;
  if (status) status.textContent = "Opening the local editor…";
  loadOcrModule().catch(() => {});
  try {
    await stashPendingToolFile(slug, file);
  } catch {
    if (status) status.textContent = "Open the editor and drop the file there. Storage was unavailable.";
  }
  trackEvent("file_selected", { tool: slug });
  window.location.href = `/editor.html?tool=${encodeURIComponent(slug)}`;
}

if (zone && input) {
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
  });
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    acceptToolFile(event.dataTransfer?.files?.[0]);
  });
  input.addEventListener("change", () => {
    acceptToolFile(input.files?.[0]);
  });
  document.addEventListener("paste", (event) => {
    const items = Array.from(event.clipboardData?.items || []);
    const image = items.find((item) => item.type.startsWith("image/"));
    const file = image?.getAsFile();
    if (file) acceptToolFile(file);
  });
}

const sampleButton = zone?.querySelector(".tool-sample-btn");
if (sampleButton) {
  sampleButton.addEventListener("click", async () => {
    sampleButton.disabled = true;
    if (status) status.textContent = "Building a sample document on this device…";
    try {
      const sampleFile = await generateSampleFile(sampleButton.dataset.sampleScenario || "all");
      const stamp = sampleButton.dataset.defaultStamp || "";
      const stampSelect = document.querySelector('select[name="stamp"], #stampSelect, select[data-stamp]');
      if (stamp && stampSelect instanceof HTMLSelectElement) {
        stampSelect.value = stamp;
        stampSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
      await acceptToolFile(sampleFile);
    } catch {
      if (status) status.textContent = "Could not build the sample file in this browser.";
    } finally {
      sampleButton.disabled = false;
    }
  });
}
