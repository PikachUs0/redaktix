import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { ocrModuleRequested } from "../src/js/ocr-loader.js";
import { TOOLS, getToolBySlug, sitemapPaths, toolPublicPath } from "../src/tools/registry.js";
import { renderSecurityPage, renderSitemap, renderToolPage, renderToolsIndex } from "../src/tools/render-pages.js";

const REQUIRED_FIELDS = [
  "slug",
  "title",
  "h1",
  "keyword",
  "presetProfile",
  "activeDetectors",
  "introText",
  "exampleCodeOrImage",
  "faqList",
  "relatedSlugs",
];

describe("tool registry", () => {
  it("lists the English intent tools with unique copy", () => {
    assert.deepEqual(TOOLS.map((entry) => entry.slug), [
      "hide-api-key",
      "blur-email",
      "redact-phone-number",
      "hide-ip-address",
      "redact-credit-card",
      "hide-jwt-token",
      "anonymize-w2-tax-form",
      "blur-routing-number",
      "redact-ssn-from-pdf",
      "redact-iban-from-pdf",
      "hipaa-compliant-pdf-redactor",
      "remove-pdf-metadata-for-court",
      "redact-ein-from-tax-documents",
      "gdpr-pdf-redaction-tool",
      "kvkk-uyumlu-pdf-karartma",
      "redact-bank-statement-pdf",
      "docuclipper-alternative",
      "moneythumb-alternative",
      "adobe-acrobat-redaction-alternative",
    ]);
    const intros = new Set(TOOLS.map((entry) => entry.introText));
    assert.equal(intros.size, TOOLS.length);
    const metas = new Set(TOOLS.map((entry) => entry.metaDescription));
    assert.equal(metas.size, TOOLS.length);
    for (const entry of TOOLS) {
      for (const field of REQUIRED_FIELDS) assert.ok(entry[field], field);
      assert.equal(typeof entry.metaDescription, "string", `${entry.slug} needs a metaDescription`);
      assert.ok(
        entry.metaDescription.length >= 145 && entry.metaDescription.length <= 160,
        `${entry.slug} metaDescription must be 145-160 characters`
      );
      assert.doesNotMatch(entry.metaDescription, /It also catches card numbers/, `${entry.slug} keeps appending boilerplate`);
      assert.ok(entry.faqList.length >= 2);
      assert.ok(entry.activeDetectors.length >= 1);
      assert.equal(getToolBySlug(entry.slug), entry);
    }
    assert.equal(toolPublicPath(getToolBySlug("hide-api-key")), "/tools/hide-api-key/");
  });

  it("pre-renders SEO text, canonical tags, and schema into the HTML", () => {
    const page = renderToolPage(getToolBySlug("hide-api-key"));
    assert.match(page, /<h1>Hide an API key in a screenshot<\/h1>/);
    assert.match(page, /Paste a bug report or dashboard capture/);
    assert.match(page, /<link rel="canonical" href="https:\/\/redaktix\.com\/tools\/hide-api-key">/);
    assert.match(page, /<meta property="og:url" content="https:\/\/redaktix\.com\/tools\/hide-api-key">/);
    assert.match(page, /<meta name="twitter:card" content="summary">/);
    assert.match(page, /<nav class="tool-topnav" aria-label="Primary">/);
    assert.match(page, /<a href="\/editor">PDF Editor<\/a>/);
    assert.match(page, /<a href="\/verify">Verify<\/a>/);
    assert.match(page, /<aside class="tool-related" aria-label="Related tools">/);
    assert.match(page, /"@type":"WebApplication"/);
    assert.match(page, /"@type":"BreadcrumbList"/);
    assert.match(page, /Does this page upload the screenshot\?/);
    assert.match(page, /data-tool-dropzone/);
    const security = renderSecurityPage();
    assert.match(security, /<link rel="canonical" href="https:\/\/redaktix\.com\/security">/);
    assert.match(security, /Verify in Chrome DevTools/);
    assert.match(security, /Screenshot pixels/);
    const index = renderToolsIndex();
    assert.match(index, /href="\/tools\/hide-api-key"/);
    assert.match(index, /<html lang="en">/);
  });

  it("builds a sitemap for the home page, security page, verify page, tool hub, and every tool", () => {
    const xml = renderSitemap({ REDAKTIX_ORIGIN: "https://example.test" });
    for (const path of sitemapPaths()) {
      assert.match(xml, new RegExp(`<loc>https://example.test${path.replaceAll("/", "\\/")}<\\/loc>`));
    }
    assert.equal(sitemapPaths().includes("/"), true);
    assert.equal(sitemapPaths().includes("/security"), true);
    assert.equal(sitemapPaths().includes("/verify"), true);
    assert.equal(sitemapPaths().includes("/tools"), true);
  });

  it("injects the SEO article below the dropzone for US intent tools", () => {
    const usSlugs = ["anonymize-w2-tax-form", "blur-routing-number"];
    for (const slug of usSlugs) {
      const entry = getToolBySlug(slug);
      assert.equal(typeof entry.seoArticle, "string", `${slug} needs a seoArticle`);
      assert.ok(entry.seoArticle.length > 200, `${slug} seoArticle should be substantial`);
      const page = renderToolPage(entry);
      assert.match(page, /<article class="prose max-w-none mt-12">/);
      assert.match(page, /Why Local-First Privacy Matters/);
    }
    const ssnEntry = getToolBySlug("redact-ssn-from-pdf");
    assert.equal(typeof ssnEntry.seoArticle, "string", "redact-ssn-from-pdf needs a seoArticle");
    assert.ok(ssnEntry.seoArticle.length > 200, "redact-ssn-from-pdf seoArticle should be substantial");
    assert.match(renderToolPage(ssnEntry), /<article class="prose max-w-none mt-12">/);
    assert.match(renderToolPage(ssnEntry), /How to redact an SSN in four steps/);
    assert.match(renderToolPage(getToolBySlug("anonymize-w2-tax-form")), /How to Anonymize a W-2 Tax Form/);
    assert.match(renderToolPage(getToolBySlug("blur-routing-number")), /How to Blur a Bank Routing Number/);
    // The article container must sit after the dropzone and not on tools without seoArticle.
    const withArticle = renderToolPage(ssnEntry);
    assert.ok(withArticle.indexOf("data-tool-dropzone") < withArticle.indexOf('<article class="prose'));
    assert.doesNotMatch(renderToolPage(getToolBySlug("hide-api-key")), /<article class="prose/);
  });

  it("ships compliance pSEO tools with stamps, sample scenarios, and sample buttons", () => {
    const compliance = {
      "redact-ssn-from-pdf": { detectors: ["ssn"], stamp: "PII", scenario: "ssn" },
      "redact-iban-from-pdf": { detectors: ["iban"], stamp: "CONFIDENTIAL", scenario: "iban" },
      "hipaa-compliant-pdf-redactor": { detectors: ["ssn", "credit-card", "ein"], stamp: "HIPAA", scenario: "hipaa" },
      "remove-pdf-metadata-for-court": { detectors: ["ssn", "iban", "credit-card", "routing", "ein"], stamp: "PRIVILEGED", scenario: "court" },
      "redact-ein-from-tax-documents": { detectors: ["ein", "ssn", "routing"], stamp: "CONFIDENTIAL", scenario: "ein" },
      "gdpr-pdf-redaction-tool": { detectors: ["iban", "credit-card", "ssn"], stamp: "GDPR", scenario: "iban" },
    };
    for (const [slug, expected] of Object.entries(compliance)) {
      const entry = getToolBySlug(slug);
      assert.ok(entry, `${slug} must exist`);
      assert.equal(entry.lang, "en");
      assert.deepEqual([...entry.activeDetectors], expected.detectors);
      assert.equal(entry.defaultStamp, expected.stamp);
      assert.equal(entry.sampleScenario, expected.scenario);
      assert.match(entry.introText, /100% Local Browser Processing · 0 KB Uploaded/);
      assert.ok(entry.seoArticle.length > 1200, `${slug} needs a substantial seoArticle`);
      assert.ok(entry.faqList.length >= 3, `${slug} needs at least three FAQs`);
      for (const related of entry.relatedSlugs) assert.ok(getToolBySlug(related), `${slug} -> ${related}`);
      const page = renderToolPage(entry);
      assert.match(page, /<button type="button" class="tool-sample-btn"/);
      assert.match(page, new RegExp(`data-sample-scenario="${expected.scenario}"`));
      assert.match(page, new RegExp(`data-default-stamp="${expected.stamp}"`));
      assert.match(page, /<span class="tool-trust-badge">100% Local Browser Processing · 0 KB Uploaded<\/span>/);
    }
  });

  it("keeps the OCR worker module off the initial import graph", () => {
    const loader = readFileSync(new URL("../src/js/ocr-loader.js", import.meta.url), "utf8");
    const toolPage = readFileSync(new URL("../src/js/tool-page.js", import.meta.url), "utf8");
    assert.equal(ocrModuleRequested(), false);
    assert.match(loader, /import\("\.\/ocr\.js"\)/);
    assert.doesNotMatch(loader, /tesseract/);
    assert.doesNotMatch(toolPage, /from "\.\/ocr\.js"/);
    assert.match(toolPage, /loadOcrModule\(/);
  });
});