import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";
import { generateSampleFile } from "../src/js/sample-doc.js";

const CASES = [
  { scenario: "all", filename: "sample-pii-document.pdf" },
  { scenario: "ssn", filename: "sample-ssn-statement.pdf" },
  { scenario: "iban", filename: "sample-iban-invoice.pdf" },
  { scenario: "hipaa", filename: "sample-hipaa-record.pdf" },
  { scenario: "court", filename: "sample-court-filing.pdf" },
  { scenario: "ein", filename: "sample-ein-w9.pdf" },
];

describe("sample document generator", () => {
  for (const { scenario, filename } of CASES) {
    it(`generates a non-empty file for "${scenario}"`, async () => {
      const file = await generateSampleFile(scenario);

      assert.ok(file instanceof File, "expected a File instance");
      assert.equal(file.name, filename);
      assert.ok(file.size > 1000, `expected a non-trivial file, got ${file.size} bytes`);
      assert.ok(
        file.type === "application/pdf" || file.type === "image/png",
        `unexpected MIME type ${file.type}`,
      );

      const bytes = new Uint8Array(await file.arrayBuffer());
      if (file.type === "application/pdf") {
        assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), "%PDF-");
        const pdf = await PDFDocument.load(bytes);
        assert.ok(pdf.getPageCount() >= 1, "expected at least one PDF page");
      } else {
        assert.equal(bytes[0], 0x89);
        assert.equal(bytes[1], 0x50);
        assert.equal(bytes[2], 0x4e);
        assert.equal(bytes[3], 0x47);
      }
    });
  }

  it("defaults to the combined PII document", async () => {
    const file = await generateSampleFile();
    assert.equal(file.name, "sample-pii-document.pdf");
  });

  it("stamps court filing metadata", async () => {
    const file = await generateSampleFile("court");
    const pdf = await PDFDocument.load(await file.arrayBuffer());
    assert.equal(pdf.getTitle(), "Sample Court Filing - Motion for Summary Judgment");
    assert.equal(pdf.getAuthor(), "Test County Clerk of Court");
  });
});
