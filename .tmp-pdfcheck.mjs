import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(
  resolve("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs")
).href;

const pdf = await PDFDocument.create();
const font = await pdf.embedFont(StandardFonts.Helvetica);
const page = pdf.addPage([400, 220]);
page.drawText("Date Description Debit Credit Balance", { x: 30, y: 190, size: 10, font });
const bytes = await pdf.save();

const doc = await pdfjsLib.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true }).promise;
console.log("pages", doc.numPages);
const p = await doc.getPage(1);
const tc = await p.getTextContent();
console.log(tc.items.map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width })));
await doc.destroy();
console.log("OK");
