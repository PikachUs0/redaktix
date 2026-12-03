/**
 * Local sample document generator for one-click redaction testing.
 *
 * Everything here is synthetic and generated in memory. No network requests,
 * no remote assets, no user data. When `pdf-lib` is available we build a real
 * single-page PDF with the standard Helvetica font; otherwise we fall back to
 * an offscreen Canvas PNG so the feature still works without the dependency.
 */

const FIXED_TIMESTAMP = new Date("2026-01-01T00:00:00.000Z");

const FOOTER_TEXT =
  "SYNTHETIC SAMPLE - generated locally by Redaktix for redaction testing. " +
  "All names, accounts and identifiers are fictitious.";

const RULE = { type: "rule" };
const GAP = { type: "gap" };

const SCENARIOS = {
  ssn: {
    filename: "sample-ssn-statement.pdf",
    title: "Customer Statement - SSN Sample",
    author: "Northstar Test Bank",
    subject: "Synthetic bank statement containing an SSN",
    blocks: [
      { type: "h1", text: "NORTHSTAR TEST BANK" },
      { type: "h2", text: "Monthly Customer Statement" },
      { type: "p", text: "Statement period: 01 May 2026 - 31 May 2026" },
      { type: "p", text: "Client name: Margaret A. Thompson" },
      { type: "p", text: "Mailing address: 4821 Cedar Ridge Lane, Springfield, IL 62704" },
      { type: "p", text: "Account number: 0001-4471-8820" },
      GAP,
      { type: "h2", text: "Identity on file" },
      { type: "p", text: "Social Security Number: 123-45-6789" },
      { type: "p", text: "Date of birth: 03/18/1984" },
      { type: "p", text: "Primary email: margaret.thompson@example.test" },
      { type: "p", text: "Phone: (217) 555-0148" },
      GAP,
      { type: "h2", text: "Account summary" },
      { type: "p", text: "Opening balance: $4,820.11" },
      { type: "p", text: "Deposits: $1,650.00" },
      { type: "p", text: "Withdrawals: $1,265.38" },
      { type: "p", text: "Closing balance: $5,204.73" },
      GAP,
      { type: "p", text: "Please review this statement and report any discrepancy within 30 days." },
      RULE,
      { type: "small", text: FOOTER_TEXT },
    ],
  },

  iban: {
    filename: "sample-iban-invoice.pdf",
    title: "Invoice - IBAN Sample",
    author: "Acme Test Supply Ltd.",
    subject: "Synthetic invoice containing Mod-97 valid test IBANs",
    blocks: [
      { type: "h1", text: "ACME TEST SUPPLY LTD." },
      { type: "h2", text: "Invoice INV-2026-0417" },
      { type: "p", text: "Bill to: Brightline Test Consulting" },
      { type: "p", text: "77 Harbour Street, Manchester M2 4WU, United Kingdom" },
      { type: "p", text: "Issue date: 17 April 2026" },
      { type: "p", text: "Due date: 17 May 2026" },
      GAP,
      { type: "h2", text: "Payment details" },
      { type: "p", text: "Payee: Acme Test Supply Ltd." },
      { type: "p", text: "IBAN (EUR account): DE89 3704 0044 0532 0130 00" },
      { type: "p", text: "IBAN (GBP account): GB29 NWBK 6016 1331 9268 19" },
      { type: "p", text: "BIC: NWBKGB2L" },
      { type: "p", text: "Payment reference: INV-2026-0417" },
      GAP,
      { type: "h2", text: "Line items" },
      { type: "p", text: "Redaction testing licence - 12 months: EUR 1,200.00" },
      { type: "p", text: "Onboarding and support: EUR 250.00" },
      { type: "p", text: "Total due: EUR 1,450.00" },
      GAP,
      { type: "p", text: "Please quote the invoice reference with your payment." },
      RULE,
      { type: "small", text: FOOTER_TEXT },
    ],
  },

  hipaa: {
    filename: "sample-hipaa-record.pdf",
    title: "Protected Health Record - HIPAA Sample",
    author: "Riverbend Test Clinic",
    subject: "Synthetic health record containing patient identifiers",
    blocks: [
      { type: "h1", text: "RIVERBEND TEST CLINIC" },
      { type: "h2", text: "Protected Health Record - Synthetic Sample" },
      { type: "p", text: "Patient name: Jonathan R. Ellis" },
      { type: "p", text: "Social Security Number: 987-65-4321" },
      { type: "p", text: "Date of birth: 04/12/1979" },
      { type: "p", text: "Medical record number: MRN-5581-204" },
      { type: "p", text: "Insurance member ID: TEST-8842-17" },
      { type: "p", text: "Payment card on file: 4532 0151 1283 0366" },
      GAP,
      { type: "h2", text: "Visit summary" },
      { type: "p", text: "Visit date: 09 May 2026" },
      { type: "p", text: "Provider: Dr. Helen Marsh, MD" },
      { type: "p", text: "Reason for visit: Annual physical examination" },
      { type: "p", text: "Allergies: Penicillin (synthetic)" },
      { type: "p", text: "Plan: Routine follow-up in 12 months." },
      GAP,
      { type: "p", text: "This record is fabricated for testing redaction software. It does not describe a real patient." },
      RULE,
      { type: "small", text: FOOTER_TEXT },
    ],
  },

  court: {
    filename: "sample-court-filing.pdf",
    title: "Sample Court Filing - Motion for Summary Judgment",
    author: "Test County Clerk of Court",
    subject: "Synthetic court filing containing SSN, IBAN, EIN and routing number",
    blocks: [
      { type: "h1", text: "IN THE SUPERIOR COURT OF TEST COUNTY" },
      { type: "h2", text: "Civil Action No. 2026-CV-0914" },
      { type: "p", text: "Plaintiff: Harbor Point Test Holdings LLC" },
      { type: "p", text: "Defendant: Meridian Test Services Inc." },
      { type: "p", text: "Filing type: Motion for summary judgment with exhibits" },
      GAP,
      { type: "h2", text: "Exhibit A - Financial disclosure" },
      { type: "p", text: "Plaintiff tax identification number (EIN): 12-3456789" },
      { type: "p", text: "Counsel of record SSN (synthetic): 123-45-6789" },
      { type: "p", text: "Settlement account IBAN: DE89 3704 0044 0532 0130 00" },
      { type: "p", text: "Wire routing number: 021000021" },
      { type: "p", text: "Settlement account number: 0002-7741-3390" },
      GAP,
      { type: "h2", text: "Exhibit B - Statement of facts" },
      { type: "p", text: "1. The parties entered into a services agreement on 14 February 2025." },
      { type: "p", text: "2. Defendant delivered the contracted services through 30 April 2026." },
      { type: "p", text: "3. Plaintiff disputes the final invoice and requests judicial review." },
      { type: "p", text: "4. A settlement transfer was attempted to the account listed in Exhibit A." },
      GAP,
      { type: "p", text: "Respectfully submitted by the Clerk of the Court for testing purposes only." },
      RULE,
      { type: "small", text: FOOTER_TEXT },
    ],
  },

  ein: {
    filename: "sample-ein-w9.pdf",
    title: "Form W-9 - EIN Sample",
    author: "Acme Test Supply Ltd.",
    subject: "Synthetic W-9 containing a valid-format EIN and routing number",
    blocks: [
      { type: "h1", text: "FORM W-9 - SYNTHETIC SAMPLE" },
      { type: "h2", text: "Request for Taxpayer Identification Number" },
      { type: "p", text: "Name: Acme Test Supply Ltd." },
      { type: "p", text: "Business name: Acme Test Supply Ltd." },
      { type: "p", text: "Federal tax classification: Limited liability company" },
      { type: "p", text: "Employer Identification Number (EIN): 12-3456789" },
      { type: "p", text: "Address: 1200 Sample Street, Suite 400, Austin, TX 78701" },
      GAP,
      { type: "h2", text: "Payment instructions" },
      { type: "p", text: "Bank name: First Test National Bank" },
      { type: "p", text: "Routing number (ABA): 021000021" },
      { type: "p", text: "Account number: 8871-0042-31" },
      { type: "p", text: "Account type: Business checking" },
      GAP,
      { type: "p", text: "The EIN and routing number above use valid test formats and are not tied to a real entity." },
      RULE,
      { type: "small", text: FOOTER_TEXT },
    ],
  },

  all: {
    filename: "sample-pii-document.pdf",
    title: "Synthetic PII Test Document",
    author: "Redaktix Test Data",
    subject: "Synthetic document combining SSN, IBAN, EIN and a test credit card",
    blocks: [
      { type: "h1", text: "MERIDIAN TEST SERVICES INC." },
      { type: "h2", text: "Synthetic PII Test Document" },
      { type: "p", text: "This document intentionally contains multiple identifier types for one-click redaction testing." },
      GAP,
      { type: "h2", text: "Personal identifiers" },
      { type: "p", text: "Employee name: Daniel K. Whitfield" },
      { type: "p", text: "Social Security Number: 123-45-6789" },
      { type: "p", text: "Date of birth: 07/22/1988" },
      { type: "p", text: "Home address: 915 Maple Grove Avenue, Denver, CO 80203" },
      GAP,
      { type: "h2", text: "Financial identifiers" },
      { type: "p", text: "Payroll IBAN: DE89 3704 0044 0532 0130 00" },
      { type: "p", text: "Employer Identification Number (EIN): 12-3456789" },
      { type: "p", text: "Corporate test card: 4532 0151 1283 0366" },
      { type: "p", text: "Card expiry: 08/29 (synthetic)" },
      GAP,
      { type: "p", text: "All values are fabricated. This file exists so redaction can be tested without uploading real data." },
      RULE,
      { type: "small", text: FOOTER_TEXT },
    ],
  },
};

const PDF_PAGE = { width: 612, height: 792, margin: 56 };

const PDF_STYLES = {
  h1: { font: "bold", size: 17, leading: 22, after: 4, color: [0.09, 0.13, 0.19] },
  h2: { font: "bold", size: 11, leading: 15, after: 2, color: [0.13, 0.18, 0.25] },
  p: { font: "regular", size: 10.5, leading: 15.5, after: 1, color: [0.18, 0.2, 0.24] },
  small: { font: "regular", size: 8.5, leading: 12, after: 0, color: [0.42, 0.45, 0.5] },
};

let pdfLibPromise = null;

function loadPdfLib() {
  if (!pdfLibPromise) {
    pdfLibPromise = import("pdf-lib").catch(() => null);
  }
  return pdfLibPromise;
}

function wrapPdfText(text, font, size, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

async function buildPdfFile(pdfLib, doc) {
  const { PDFDocument, StandardFonts, rgb } = pdfLib;
  const pdf = await PDFDocument.create();
  const fonts = {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  };

  pdf.setTitle(doc.title);
  pdf.setAuthor(doc.author);
  pdf.setSubject(doc.subject);
  pdf.setCreator("Redaktix");
  pdf.setProducer("Redaktix sample-doc");
  pdf.setKeywords(["synthetic", "sample", "pii", "redaction", "test"]);
  pdf.setCreationDate(FIXED_TIMESTAMP);
  pdf.setModificationDate(FIXED_TIMESTAMP);

  const { width, height, margin } = PDF_PAGE;
  const maxWidth = width - margin * 2;
  let page = pdf.addPage([width, height]);
  let y = height - margin;

  const addPage = () => {
    page = pdf.addPage([width, height]);
    y = height - margin;
  };

  const ensureSpace = (needed) => {
    if (y - needed < margin) addPage();
  };

  for (const block of doc.blocks) {
    if (block.type === "gap") {
      y -= 10;
      continue;
    }
    if (block.type === "rule") {
      ensureSpace(12);
      page.drawLine({
        start: { x: margin, y },
        end: { x: margin + maxWidth, y },
        thickness: 0.75,
        color: rgb(0.76, 0.79, 0.83),
      });
      y -= 14;
      continue;
    }

    const style = PDF_STYLES[block.type] || PDF_STYLES.p;
    const font = fonts[style.font];
    const color = rgb(style.color[0], style.color[1], style.color[2]);
    const lines = wrapPdfText(block.text, font, style.size, maxWidth);

    for (const line of lines) {
      ensureSpace(style.size + 4);
      page.drawText(line, { x: margin, y: y - style.size, size: style.size, font, color });
      y -= style.leading;
    }
    y -= style.after;
  }

  const bytes = await pdf.save();
  return new File([bytes], doc.filename, {
    type: "application/pdf",
    lastModified: FIXED_TIMESTAMP.getTime(),
  });
}

function createCanvas(width, height) {
  if (typeof OffscreenCanvas === "function") {
    return new OffscreenCanvas(width, height);
  }
  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  throw new Error("Sample document generation needs pdf-lib or a Canvas implementation.");
}

async function canvasToPngBlob(canvas) {
  if (typeof canvas.convertToBlob === "function") {
    return canvas.convertToBlob({ type: "image/png" });
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Canvas PNG encoding failed."));
    }, "image/png");
  });
}

const PNG_LAYOUT = { width: 900, height: 1200, margin: 64, maxWidth: 772 };
const PNG_STYLES = {
  h1: { weight: "700", size: 30, leading: 38, after: 8, color: "#17202b" },
  h2: { weight: "700", size: 18, leading: 26, after: 4, color: "#212b38" },
  p: { weight: "400", size: 17, leading: 26, after: 2, color: "#2e3238" },
  small: { weight: "400", size: 13, leading: 19, after: 0, color: "#6b7280" },
};

async function buildPngFile(doc) {
  const canvas = createCanvas(PNG_LAYOUT.width, PNG_LAYOUT.height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PNG_LAYOUT.width, PNG_LAYOUT.height);
  ctx.textBaseline = "top";

  let y = PNG_LAYOUT.margin;

  for (const block of doc.blocks) {
    if (block.type === "gap") {
      y += 14;
      continue;
    }
    if (block.type === "rule") {
      ctx.strokeStyle = "#c3c9d1";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PNG_LAYOUT.margin, y);
      ctx.lineTo(PNG_LAYOUT.margin + PNG_LAYOUT.maxWidth, y);
      ctx.stroke();
      y += 18;
      continue;
    }

    const style = PNG_STYLES[block.type] || PNG_STYLES.p;
    const fontSpec = `${style.weight} ${style.size}px Arial, Helvetica, sans-serif`;
    ctx.font = fontSpec;
    ctx.fillStyle = style.color;

    for (const line of wrapCanvasText(ctx, block.text)) {
      ctx.fillText(line, PNG_LAYOUT.margin, y);
      y += style.leading;
    }
    y += style.after;
  }

  const blob = await canvasToPngBlob(canvas);
  const filename = doc.filename.replace(/\.pdf$/i, ".png");
  return new File([blob], filename, {
    type: "image/png",
    lastModified: FIXED_TIMESTAMP.getTime(),
  });
}

function wrapCanvasText(ctx, text) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= PNG_LAYOUT.maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

/**
 * Generate a synthetic sample document for redaction testing.
 *
 * @param {"all"|"ssn"|"iban"|"hipaa"|"court"|"ein"} [scenario="all"]
 * @returns {Promise<File>} PDF when `pdf-lib` is available, otherwise a PNG.
 */
export async function generateSampleFile(scenario = "all") {
  const doc = SCENARIOS[scenario] || SCENARIOS.all;
  const pdfLib = await loadPdfLib();
  if (pdfLib) return buildPdfFile(pdfLib, doc);
  return buildPngFile(doc);
}
