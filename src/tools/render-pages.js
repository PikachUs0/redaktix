import { TOOLS, getToolBySlug, resolveSiteOrigin, sitemapPaths, toolCleanPath, toolPublicPath } from "./registry.js";
import { COMPARE_PATHS } from "./compare-pages.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function jsonLd(data) {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

function pageShell({ title, lang = "en", description, canonicalPath, jsonLdBlocks, body, scriptSrc, styleHref, extraStyles, og }) {
  const blocks = jsonLdBlocks.map((block) => `<script type="application/ld+json">${jsonLd(block)}</script>`).join("");
  const script = scriptSrc ? `<script type="module" src="${escapeHtml(scriptSrc)}"></script>` : "";
  const extraStyleTag = extraStyles ? `<style>${extraStyles}</style>` : "";
  const ogTags = og
    ? `<meta property="og:type" content="${escapeHtml(og.type || "website")}">
<meta property="og:site_name" content="Redaktix">
<meta property="og:title" content="${escapeHtml(og.title || title)}">
<meta property="og:description" content="${escapeHtml(og.description || description)}">
<meta property="og:url" content="${escapeHtml(og.url || canonicalPath)}">
<meta property="og:image" content="${escapeHtml(og.image)}">
<meta property="og:image:alt" content="Redaktix logo">
<meta property="og:image:width" content="512">
<meta property="og:image:height" content="512">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escapeHtml(og.title || title)}">
<meta name="twitter:description" content="${escapeHtml(og.description || description)}">
<meta name="twitter:image" content="${escapeHtml(og.image)}">
<meta name="twitter:image:alt" content="Redaktix logo">
`
    : "";
  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(canonicalPath)}">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${ogTags}<link rel="stylesheet" href="${escapeHtml(styleHref)}">
${extraStyleTag}
${blocks}
</head>
<body>
${body}
${script}
</body>
</html>
`;
}

function originFor(env) {
  return resolveSiteOrigin(env);
}

const TOOL_DROPZONE_EXTRA_STYLES = `.tool-sample-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
.tool-sample-btn{min-height:44px;border:1px solid #475569;border-radius:10px;padding:0 14px;background:#1e293b;color:#e2e8f0;font:inherit;font-weight:650;cursor:pointer}
.tool-sample-btn:hover{border-color:#64748b;background:#273449}
.tool-sample-btn:disabled{opacity:.6;cursor:progress}
.tool-trust-badge{display:inline-flex;align-items:center;border:1px solid #166534;border-radius:999px;padding:6px 12px;background:#052e16;color:#86efac;font-size:13px;font-weight:650}
.tool-topnav{display:flex;flex-wrap:wrap;gap:8px 18px;max-width:960px;margin:0 auto;padding:12px 20px;border-bottom:1px solid #1e293b}
.tool-topnav a{color:#cbd5e1;text-decoration:none;font-weight:600}
.tool-topnav a:hover{color:#fff;text-decoration:underline}
.tool-related{max-width:960px;margin:32px auto 0;padding:16px 20px;border:1px solid #1e293b;border-radius:12px;background:#0f172a}
.tool-related h2{margin:0 0 8px;font-size:1.1rem}
.tool-related ul{margin:0;padding-left:18px}
.tool-related li{margin:4px 0}`;

const TOOL_BRAND_IMG = `<img src="/logo-192.png" alt="Redaktix" width="28" height="28">`;
const TOOL_HEADER = `<header class="tool-header" data-pwa-install-mount><a class="tool-brand" href="/">${TOOL_BRAND_IMG}Redaktix</a><a class="tool-trust" href="/security/">🟢 100% Local Processing (Zero Data Upload)</a></header>`;

export function renderToolPage(entry, options = {}) {
  const styleHref = options.styleHref || "/src/css/tool-page.css";
  const scriptSrc = options.scriptSrc || "/src/js/tool-page.js";
  const origin = originFor(options.env);
  const cleanPath = toolCleanPath(entry);
  const canonicalUrl = `${origin}${cleanPath}`;
  const pageTitle = entry.seoTitle || `${entry.title} — Redaktix`;
  const relatedItems = entry.relatedSlugs
    .map((slug) => getToolBySlug(slug))
    .filter(Boolean)
    .map((item) => `<li><a href="${escapeHtml(toolCleanPath(item))}">${escapeHtml(item.h1)}</a></li>`);
  if (entry.slug === "redact-bank-statement-pdf") {
    relatedItems.push(`<li><a href="/bank-statement-to-excel">Convert a bank statement PDF to Excel</a></li>`);
  }
  const related = relatedItems.join("");
  const faqHtml = entry.faqList.map((item) => `<details class="tool-faq"><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`).join("");
  const seoArticle = typeof entry.seoArticle === "string" && entry.seoArticle.trim()
    ? `<article class="prose max-w-none mt-12">${entry.seoArticle}</article>`
    : "";
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: entry.title,
    applicationCategory: "SecurityApplication",
    operatingSystem: "Web",
    url: canonicalUrl,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    browserRequirements: "Requires a browser with WebAssembly",
    description: entry.introText,
  };
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Redaktix", item: `${origin}/` },
      { "@type": "ListItem", position: 2, name: "Tools", item: `${origin}/tools` },
      { "@type": "ListItem", position: 3, name: entry.h1, item: canonicalUrl },
    ],
  };
  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entry.faqList.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
  const topNav = `<nav class="tool-topnav" aria-label="Primary">
<a href="/">Home</a>
<a href="/editor">PDF Editor</a>
<a href="/bank-statement-to-excel">Bank Statement to Excel</a>
<a href="/verify">Verify</a>
<a href="/tools">All Tools</a>
</nav>`;
  const body = `${TOOL_HEADER}
${topNav}
<main class="tool-main" data-tool-slug="${escapeHtml(entry.slug)}">
<h1>${escapeHtml(entry.h1)}</h1>
<p class="tool-intro">${escapeHtml(entry.introText)}</p>
<div class="tool-dropzone" data-tool-dropzone>
<p>Drop a PDF or screenshot here, press Ctrl+V to paste, or browse files</p>
<label class="tool-file-label">Browse files<input id="toolFileInput" type="file" accept="application/pdf,image/png,image/jpeg,image/webp"></label>
<div class="tool-sample-row">
<button type="button" class="tool-sample-btn" data-sample-scenario="${escapeHtml(entry.sampleScenario || "all")}" data-default-stamp="${escapeHtml(entry.defaultStamp || "")}">Try with Sample PDF</button>
<span class="tool-trust-badge">100% Local Browser Processing · 0 KB Uploaded</span>
</div>
<p class="tool-drop-status" data-tool-status role="status"></p>
</div>
<pre class="tool-example">${escapeHtml(entry.exampleCodeOrImage)}</pre>
${seoArticle}
<section>
<h2>Questions</h2>
${faqHtml}
</section>
<aside class="tool-related" aria-label="Related tools"><h2>Related tools</h2><ul>${related}</ul></aside>
</main>`;
  return pageShell({
    title: pageTitle,
    lang: entry.lang || "en",
    description: entry.metaDescription || entry.introText,
    canonicalPath: canonicalUrl,
    jsonLdBlocks: [webApp, crumbs, faqPage],
    body,
    scriptSrc,
    styleHref,
    extraStyles: TOOL_DROPZONE_EXTRA_STYLES,
    og: {
      type: "website",
      title: pageTitle,
      description: entry.metaDescription || entry.introText,
      url: canonicalUrl,
      image: `${origin}/icons/icon-512.png`,
    },
  });
}

export function renderToolsIndex(options = {}) {
  const styleHref = options.styleHref || "/src/css/tool-page.css";
  const origin = originFor(options.env);
  const links = TOOLS.map((entry) => `<li><a href="${escapeHtml(toolCleanPath(entry))}">${escapeHtml(entry.h1)}</a><p>${escapeHtml(entry.introText)}</p></li>`).join("");
  const body = `${TOOL_HEADER}
<main class="tool-main">
<h1>Screenshot redaction tools</h1>
<p class="tool-intro">Each tool opens Redaktix with one detector preset. OCR stays in the browser and starts only after you drop, paste, or select a screenshot.</p>
<ul class="tool-index">${links}</ul>
</main>`;
  const title = "Nineteen Local Screenshot Redaction Tools — Redaktix";
  const description = "Single-purpose browser tools that black out API keys, emails, phone numbers, IP addresses, cards, JWTs and IDs locally. No upload, no account.";
  return pageShell({
    title,
    description,
    canonicalPath: `${origin}/tools`,
    jsonLdBlocks: [],
    body,
    scriptSrc: "",
    styleHref,
    og: {
      type: "website",
      title,
      description,
      url: `${origin}/tools`,
      image: `${origin}/icons/icon-512.png`,
    },
  });
}

export function renderSecurityPage(options = {}) {
  const styleHref = options.styleHref || "/src/css/tool-page.css";
  const origin = originFor(options.env);
  const canonicalUrl = `${origin}/security`;
  const title = "Verify Redaktix Redacts PDFs Without Uploading Anything";
  const description = "Follow the Chrome DevTools steps that prove screenshot pixels, OCR and redaction stay inside your browser tab. No upload, no server copy, no trace.";
  const body = `${TOOL_HEADER}
<main class="tool-main">
<h1>Local-first processing</h1>
<p class="tool-intro">Redaktix reads a screenshot with Tesseract.js compiled to WebAssembly in this browser. The image pixels and the recognized text stay in tab memory. They are not copied into a request body and they do not leave the browser.</p>
<section class="security-diagram" aria-label="Processing path">
<div class="security-node">Screenshot pixels<br>in tab memory</div>
<div class="security-arrow" aria-hidden="true">→</div>
<div class="security-node">WASM OCR<br>/assets/ocr on this origin</div>
<div class="security-arrow" aria-hidden="true">→</div>
<div class="security-node">Redacted PNG<br>downloaded locally</div>
</section>
<p class="security-note">There is no arrow from the screenshot to a Redaktix server. The OCR worker, core, and eng/tur traineddata are static files under /assets/ocr.</p>
<h2>Verify in Chrome DevTools</h2>
<ol class="security-steps">
<li>Open Redaktix and press F12. Select the Network panel. Enable Preserve log.</li>
<li>Drop, paste, or select a screenshot, then click Scan sensitive data.</li>
<li>Inspect the request names. Image bytes do not appear as an outbound payload.</li>
<li>Same-origin files under /assets/ocr are the OCR engine and language data, not your screenshot.</li>
<li>The screenshot file name is not a request URL. Closing the tab drops the decoded image.</li>
</ol>
<p><a href="/tools">Browse the single-purpose tools</a></p>
</main>`;
  return pageShell({
    title,
    description,
    canonicalPath: canonicalUrl,
    jsonLdBlocks: [{
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Redaktix",
      applicationCategory: "SecurityApplication",
      operatingSystem: "Web",
      url: canonicalUrl,
    }],
    body,
    scriptSrc: "",
    styleHref,
    og: {
      type: "website",
      title,
      description,
      url: canonicalUrl,
      image: `${origin}/icons/icon-512.png`,
    },
  });
}

export function renderSitemap(env) {
  const origin = originFor(env);
  const comparePaths = new Set(COMPARE_PATHS);
  const urls = sitemapPaths()
    .map((path) => {
      const loc = escapeHtml(`${origin}${path}`);
      // Comparison landing pages are actively promoted, so they carry
      // change hints that help crawlers re-check them for fresh pricing/FAQ.
      if (comparePaths.has(path)) {
        return [
          "  <url>",
          `    <loc>${loc}</loc>`,
          "    <lastmod>2026-12-08</lastmod>",
          "    <changefreq>weekly</changefreq>",
          "    <priority>0.85</priority>",
          "  </url>",
        ].join("\n");
      }
      return `  <url><loc>${loc}</loc></url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

export function renderedPages(options = {}) {
  const pages = [
    { path: "/tools/", file: "tools/index.html", html: renderToolsIndex(options) },
    { path: "/security/", file: "security/index.html", html: renderSecurityPage(options) },
  ];
  for (const entry of TOOLS) {
    const path = toolPublicPath(entry);
    pages.push({
      path,
      file: `${path.replace(/^\//, "")}index.html`,
      html: renderToolPage(entry, options),
    });
  }
  return pages;
}
