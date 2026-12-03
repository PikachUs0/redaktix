/**
 * sample-statement.js
 * Generates a realistic, 100% local sample bank statement PDF so visitors can
 * try parsing, balance verification and exports without their own document.
 *
 * Layout is column-aligned per cell (one drawText per column) because the
 * statement parser maps amounts to columns by their x-position anchors.
 */

import { PDFDocument, StandardFonts } from 'pdf-lib';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;

/** Column x-positions — headers and values share the same left edge. */
const COLUMNS = {
  date: 48,
  description: 110,
  debit: 340,
  credit: 428,
  balance: 510,
};

const OPENING_BALANCE = 4250;

const PRESETS = {
  checking: {
    bank: 'Meridian National Bank',
    account: 'Everyday Checking · 4821',
    mismatch: false,
  },
  chase: {
    bank: 'Chase',
    account: 'Total Checking · 5510',
    mismatch: false,
  },
  bofa: {
    bank: 'Bank of America',
    account: 'Advantage Checking · 7743',
    mismatch: false,
  },
  'navy-federal': {
    bank: 'Navy Federal Credit Union',
    account: 'Everyday Checking · 2098',
    mismatch: false,
  },
  'mismatch-demo': {
    bank: 'Meridian National Bank',
    account: 'Everyday Checking · 4821',
    mismatch: true,
  },
};

/** Opening 4,250.00 — every step reconciles to the printed balance. */
const CHECKING_TRANSACTIONS = [
  { date: '11/01/2026', description: 'Payroll Deposit - Acme Corp', credit: 5200, balance: 9450 },
  { date: '11/02/2026', description: 'Figma SaaS Subscription', debit: 45, balance: 9405 },
  { date: '11/05/2026', description: 'AWS Invoice #8842', debit: 412.87, balance: 8992.13 },
  { date: '11/12/2026', description: 'Client Wire - Northwind LLC', credit: 3750, balance: 12742.13 },
  { date: '11/15/2026', description: 'Blue Bottle Coffee', debit: 6.4, balance: 12735.73 },
  { date: '11/21/2026', description: 'Pacific Gas & Electric', debit: 128.36, balance: 12607.37 },
  { date: '11/28/2026', description: 'Payroll Deposit - Acme Corp', credit: 5200, balance: 17807.37 },
];

/**
 * Opening 4,250.00 — one printed balance is deliberately off by -3.00 so the
 * amber "Balance Mismatch" badge can be previewed. The next row resyncs.
 */
const MISMATCH_TRANSACTIONS = [
  { date: '11/01/2026', description: 'Payroll Deposit - Acme Corp', credit: 5200, balance: 9450 },
  { date: '11/03/2026', description: 'AWS Invoice #8842', debit: 412.87, balance: 9037.13 },
  { date: '11/09/2026', description: 'Pacific Gas & Electric', debit: 128.36, balance: 8905.77 },
  { date: '11/15/2026', description: 'Blue Bottle Coffee', debit: 6.4, balance: 8899.37 },
  { date: '11/20/2026', description: 'Client Wire - Northwind LLC', credit: 3750, balance: 12649.37 },
  { date: '11/27/2026', description: 'Figma SaaS Subscription', debit: 45, balance: 12604.37 },
];

const money = (value) =>
  `$${Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fileNameFor = (preset) =>
  preset === 'checking' ? 'sample-checking-statement.pdf' : `sample-${preset}-statement.pdf`;

async function buildPdf(key) {
  const config = PRESETS[key];
  const rows = config.mismatch ? MISMATCH_TRANSACTIONS : CHECKING_TRANSACTIONS;
  const closingBalance = rows[rows.length - 1].balance;

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Redaktix sample statement - ${key}`);
  pdf.setCreator('Redaktix');

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

  const cell = (text, x, y, font = regular, size = 9.5) =>
    page.drawText(text, { x, y, size, font });
  const rule = (y) =>
    page.drawLine({ start: { x: 48, y }, end: { x: 564, y }, thickness: 0.8 });

  cell(config.bank, COLUMNS.date, 750, bold, 16);
  cell('Statement Period: November 1 - November 30, 2026', COLUMNS.date, 733, regular, 9);
  cell(`Account: ${config.account}`, COLUMNS.date, 719, regular, 9);
  rule(706);

  const headerY = 690;
  cell('Date', COLUMNS.date, headerY, bold, 9);
  cell('Description', COLUMNS.description, headerY, bold, 9);
  cell('Debit', COLUMNS.debit, headerY, bold, 9);
  cell('Credit', COLUMNS.credit, headerY, bold, 9);
  cell('Balance', COLUMNS.balance, headerY, bold, 9);
  rule(680);

  cell('Opening Balance', COLUMNS.date, 662, bold, 9.5);
  cell(money(OPENING_BALANCE), COLUMNS.balance, 662, bold, 9.5);

  let y = 640;
  for (const tx of rows) {
    cell(tx.date, COLUMNS.date, y);
    cell(tx.description, COLUMNS.description, y);
    if (tx.debit) cell(money(tx.debit), COLUMNS.debit, y);
    if (tx.credit) cell(money(tx.credit), COLUMNS.credit, y);
    cell(money(tx.balance), COLUMNS.balance, y);
    y -= 20;
  }

  y -= 8;
  rule(y + 14);
  cell('Ending Balance', COLUMNS.date, y, bold, 9.5);
  cell(money(closingBalance), COLUMNS.balance, y, bold, 9.5);

  cell(
    'Sample document generated locally in your browser. Not a real bank statement.',
    COLUMNS.date,
    56,
    regular,
    8,
  );

  return pdf.save();
}

/**
 * Build a sample bank statement PDF entirely in memory.
 *
 * @param {'checking'|'chase'|'bofa'|'navy-federal'|'mismatch-demo'} [preset]
 * @returns {Promise<File>} PDF File ready to feed into the parse pipeline.
 */
export async function generateSampleStatementPdf(preset = 'checking') {
  const key = Object.hasOwn(PRESETS, preset) ? preset : 'checking';
  const bytes = await buildPdf(key);
  return new File([bytes], fileNameFor(key), {
    type: 'application/pdf',
    lastModified: Date.now(),
  });
}
