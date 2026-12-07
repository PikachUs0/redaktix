/**
 * sample-statement.test.js
 * Round-trips the generated sample PDF through the real parser.
 *
 * pdfjs-dist's browser build throws on import in Node.js, so redirect that
 * single specifier to the legacy build for this test process only.
 */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "pdfjs-dist") {
      return nextResolve("pdfjs-dist/legacy/build/pdf.mjs", context);
    }
    return nextResolve(specifier, context);
  },
});

const { generateSampleStatementPdf } = await import("../src/js/sample-statement.js");
const { parseBankStatementPdf } = await import("../src/js/statement-parser.js");

describe("generateSampleStatementPdf", () => {
  it("returns a valid, non-empty PDF File that reconciles through the parser", async () => {
    const file = await generateSampleStatementPdf();

    assert.equal(file.type, "application/pdf");
    assert.equal(file.name, "Sample_Bank_Statement.pdf");
    assert.ok(file.size > 0, "PDF should contain bytes");

    const bytes = new Uint8Array(await file.arrayBuffer());
    assert.equal(new TextDecoder().decode(bytes.subarray(0, 5)), "%PDF-");

    const parsed = await parseBankStatementPdf(file);
    assert.equal(parsed.summary.reconciled, true);
    assert.equal(parsed.summary.mismatchCount, 0);
    assert.equal(parsed.transactions.length, 14);
    assert.equal(parsed.metadata.pageCount, 2);
    assert.equal(parsed.metadata.openingBalance, 4250);
    assert.equal(parsed.transactions.at(-1).balance, 17268.21);
  });

  it("exposes a mismatch preset that trips the balance verification", async () => {
    const file = await generateSampleStatementPdf("mismatch-demo");

    assert.equal(file.name, "sample-mismatch-demo-statement.pdf");

    const parsed = await parseBankStatementPdf(file);
    assert.equal(parsed.summary.mismatchCount, 1);
    assert.equal(parsed.summary.reconciled, false);
  });
});
