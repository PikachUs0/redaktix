#!/usr/bin/env node
/**
 * Writes the four competitor comparison pages into compare/.
 *
 * Page content lives in src/tools/compare-pages.js so the vite dev plugin can
 * serve the same HTML without touching disk. Run automatically before
 * `vite build` (see package.json).
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  COMPARE_PAGES,
  COMPARE_SLUGS,
  renderComparePage,
} from "../src/tools/compare-pages.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_DIR = resolve(ROOT, "compare");

for (const slug of Object.keys(COMPARE_PAGES)) {
  if (!COMPARE_SLUGS.includes(slug)) {
    throw new Error(`Compare page "${slug}" is not registered in src/tools/compare-pages.js`);
  }
}
for (const slug of COMPARE_SLUGS) {
  if (!COMPARE_PAGES[slug]) throw new Error(`Missing compare page data for slug "${slug}"`);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
for (const slug of COMPARE_SLUGS) {
  writeFileSync(resolve(OUTPUT_DIR, `${slug}.html`), renderComparePage(slug));
}
console.log(`Generated ${COMPARE_SLUGS.length} comparison pages in compare/`);
