import "../css/fonts.css";
import { registerRedaktixWorker } from "./pwa.js";
import { initPwaInstall } from "./pwa-install.js";
import { ANALYTICS_SINK_KEY } from "./analytics.js";
import { initMarketingAnalytics } from "./marketing-analytics.js";

document.addEventListener("DOMContentLoaded", () => {
  // Marketing-only sink: forward first-party product events to Vercel Web Analytics.
  // The redaction app never registers this sink, so its events stay local.
  window[ANALYTICS_SINK_KEY] = (name, data) => {
    if (typeof window.va === "function") window.va("event", { name, data });
  };
  // Marketing surfaces only — never imported by the editor/app bundle.
  initMarketingAnalytics();
  const sectionLinks = {
    product: "#product",
    "how it works": "#how-it-works",
    "use cases": "#use-cases",
    security: "#security",
  };

  const links = document.querySelectorAll("a");

  links.forEach((link) => {
    const linkText = link.textContent.trim().toLowerCase();
    const targetSection = sectionLinks[linkText];

    if (targetSection) {
      link.setAttribute("href", targetSection);
    }

    if (linkText === "try it free") {
      link.setAttribute("href", "/editor.html");
    }
  });

  const logoLinks = document.querySelectorAll(
    'a[data-path="home"]'
  );

  logoLinks.forEach((logoLink) => {
    logoLink.setAttribute("href", "#product");
  });

  const editorButtonTexts = [
    "paste or upload a screenshot",
    "choose an image",
    "try redaktix free",
  ];

  const buttons = document.querySelectorAll("button");

  buttons.forEach((button) => {
    const buttonText = button.textContent
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    const shouldOpenEditor = editorButtonTexts.some((text) =>
      buttonText.includes(text)
    );

    if (shouldOpenEditor) {
      button.addEventListener("click", () => {
        window.location.href = "/editor.html";
      });
    }
  });

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href");

      if (!targetId || targetId === "#") {
        return;
      }

      const targetElement = document.querySelector(targetId);

      if (!targetElement) {
        return;
      }

      event.preventDefault();

      targetElement.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  });

  function fixLandingBrand() {
  const brandLink = document.querySelector(
    'header a[data-path="home"]'
  );

  if (!brandLink) {
    console.warn("Landing page brand link was not found.");
    return;
  }

  brandLink.setAttribute("href", "/");
  brandLink.setAttribute("aria-label", "Redaktix home");

  brandLink.innerHTML = `
    <span
      class="redaktix-brand-icon"
      aria-hidden="true"
    >
      <span class="material-symbols-outlined" translate="no">
        shield_lock
      </span>
    </span>

    <span class="redaktix-brand-text">
      Redaktix
    </span>
  `;
}

fixLandingBrand();
  const mobileBtn = document.getElementById("mobileMenuBtn");
  const mobileMenu = document.getElementById("mobileMenu");
  if (mobileBtn && mobileMenu) {
    mobileBtn.addEventListener("click", () => {
      mobileMenu.classList.toggle("hidden");
    });
  }

  window.addEventListener("paste", () => {
    const activeNotification = document.createElement("div");
    activeNotification.className =
      "fixed bottom-6 right-6 z-50 bg-[#111827] border border-[#1E293B] text-[#F8FAFC] px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 font-mono text-xs";
    activeNotification.innerHTML =
      '<span translate="no" class="material-symbols-outlined text-emerald-400 text-[18px]" aria-hidden="true">verified</span> Local WebAssembly Sandbox Loaded: Redaction Active';
    document.body.appendChild(activeNotification);
    setTimeout(() => {
      activeNotification.remove();
    }, 3500);
  });

  const sampleButton = document.getElementById("trySamplePdfBtn");
  if (sampleButton) {
    sampleButton.addEventListener("click", async () => {
      sampleButton.disabled = true;
      const label = sampleButton.querySelector("span:last-child");
      try {
        const { generateSampleFile } = await import("./sample-doc.js");
        const file = await generateSampleFile("all");
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name || "redaktix-sample.pdf";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (label) label.textContent = "Sample downloaded — opening editor…";
        window.setTimeout(() => {
          window.location.href = "/editor.html";
        }, 600);
      } catch (error) {
        console.error("Sample PDF generation failed", error);
        window.location.href = "/editor.html";
      } finally {
        sampleButton.disabled = false;
      }
    });
  }

  initializeLocalProcessingBadge();
  registerRedaktixWorker();
  initPwaInstall();

  console.log("Redaktix landing navigation loaded");
});

function initializeLocalProcessingBadge() {
  const badge = document.getElementById("localProcessingBadge");
  if (!badge) return;
  badge.textContent = "🟢 100% Local Processing (Zero Data Upload)";
  if (badge.tagName === "A") badge.setAttribute("href", "/security/");
  const popover = document.getElementById("localProcessingPopover");
  const message = popover?.querySelector("p");
  if (message) {
    message.textContent = "OCR runs in WebAssembly inside your browser. Recognition stays on this device and does not depend on an external network.";
  }
}