/**
 * statement-exporter.js
 * Spreadsheet & accounting export engine for parsed bank statements.
 *
 * All builders are pure functions (no DOM) so they can be unit tested in Node;
 * only `triggerFileDownload` touches the browser environment.
 */

import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import JSZip from 'jszip';
import { extractReference, stripTrailingTypeToken } from './statement-normalize.js';

const CLEAN_COLUMNS = [
  'Date', 'Description', 'Currency', 'Debit', 'Credit', 'Net Amount', 'Balance', 'Status', 'Discrepancy',
];
const ACCOUNTING_COLUMNS = ['Date', 'Description', 'Amount'];
const XERO_COLUMNS = ['Date', 'Amount', 'Payee', 'Description', 'Reference'];

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Round to two decimal places without float noise; passes through empty values. */
function money(value) {
  if (value == null || value === '') return '';
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return Math.round((number + Number.EPSILON) * 100) / 100;
}

/** One transaction as a row matching CLEAN_COLUMNS. */
function cleanRow(tx) {
  return [
    tx.date ?? '',
    tx.description ?? '',
    tx.currency ?? '',
    money(tx.debit),
    money(tx.credit),
    money(tx.netAmount),
    tx.balance == null ? '' : money(tx.balance),
    tx.status || tx.balanceStatus || '',
    tx.discrepancy == null ? '' : money(tx.discrepancy),
  ];
}

/**
 * Accounting-friendly description/reference pair.
 * Pending rows are flagged in the description; explicit reference identifiers
 * are lifted into their own field and redundant trailing type tokens dropped.
 */
function accountingFields(tx) {
  const base = String(tx.description ?? '').replace(/\s+/g, ' ').trim();
  const cleaned = stripTrailingTypeToken(base);
  const description = tx.status === 'pending' ? `Pending: ${cleaned}` : cleaned;
  const reference = String(tx.reference ?? '').trim() || extractReference(base);
  return { description, payee: base, reference };
}

function toCsv(fields, data) {
  return Papa.unparse({ fields, data });
}

function transactionsOf(parsed) {
  return Array.isArray(parsed?.transactions) ? parsed.transactions : [];
}

function writeWorkbook(wb) {
  const output = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return output instanceof Uint8Array ? output : new Uint8Array(output);
}

function summarySheet(parsed, fileName) {
  const metadata = parsed?.metadata ?? {};
  const summary = parsed?.summary ?? {};
  const rows = [
    ['Metric', 'Value'],
    ['Statement File', fileName ?? ''],
    ['Currency', metadata.detectedCurrency ?? ''],
    ['Page Count', metadata.pageCount ?? ''],
    ['Opening Balance', metadata.openingBalance ?? ''],
    ['Total Credits', money(summary.totalCredit)],
    ['Total Debits', money(summary.totalDebit)],
    ['Closing Balance', metadata.closingBalance ?? ''],
    ['Total Transactions', summary.totalTransactions ?? ''],
    ['Verified Rows', summary.verifiedCount ?? ''],
    ['Mismatch Rows', summary.mismatchCount ?? ''],
    ['Reconciled', summary.reconciled ? 'Yes' : 'No'],
  ];
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [{ wch: 22 }, { wch: 32 }];
  return sheet;
}

/**
 * Clean, human-readable CSV of every transaction.
 * @returns {string}
 */
export function buildCleanCsv(parsed) {
  return toCsv(CLEAN_COLUMNS, transactionsOf(parsed).map(cleanRow));
}

/**
 * CSV shaped for accounting imports.
 * @param {'quickbooks'|'xero'|'wave'} [template]
 * @returns {string}
 */
export function buildAccountingCsv(parsed, template = 'quickbooks') {
  const transactions = transactionsOf(parsed);
  const kind = String(template).toLowerCase();

  if (kind === 'xero') {
    const data = transactions.map((tx) => {
      const { description, payee, reference } = accountingFields(tx);
      return [
        tx.date ?? '',
        money(tx.netAmount),
        payee,
        description,
        reference,
      ];
    });
    return toCsv(XERO_COLUMNS, data);
  }

  const data = transactions.map((tx) => {
    const { description } = accountingFields(tx);
    return [
      tx.date ?? '',
      description,
      money(tx.netAmount),
    ];
  });
  return toCsv(ACCOUNTING_COLUMNS, data);
}

/**
 * Two-sheet .xlsx workbook: Transactions + Summary.
 * @returns {Uint8Array}
 */
export function buildWorkbookBuffer(parsed, options = {}) {
  const wb = XLSX.utils.book_new();

  const txSheet = XLSX.utils.aoa_to_sheet([
    CLEAN_COLUMNS,
    ...transactionsOf(parsed).map(cleanRow),
  ]);
  txSheet['!cols'] = [
    { wch: 12 }, { wch: 44 }, { wch: 10 }, { wch: 12 }, { wch: 12 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, txSheet, 'Transactions');

  const fileName = options.fileName ?? options.statementFile ?? '';
  XLSX.utils.book_append_sheet(wb, summarySheet(parsed, fileName), 'Summary');

  return writeWorkbook(wb);
}

/** Browser-friendly wrapper around buildWorkbookBuffer. */
export function buildWorkbookBlob(parsed, options = {}) {
  return new Blob([buildWorkbookBuffer(parsed, options)], { type: XLSX_MIME });
}

function compareDates(left, right) {
  const a = String(left ?? '');
  const b = String(right ?? '');
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a < b ? -1 : 1;
}

function consolidatedSummarySheet(entries, flattened) {
  const totalCredit = money(flattened.reduce((sum, { tx }) => sum + Number(tx.credit || 0), 0));
  const totalDebit = money(flattened.reduce((sum, { tx }) => sum + Number(tx.debit || 0), 0));
  const verifiedCount = flattened.filter(({ tx }) => tx.balanceStatus === 'verified').length;
  const mismatchCount = flattened.filter(({ tx }) => tx.balanceStatus === 'mismatch').length;
  const reconciled = entries.length > 0 && entries.every((entry) => entry?.parsed?.summary?.reconciled);

  const rows = [
    ['Metric', 'Value'],
    ['Statement Count', entries.length],
    ['Total Transactions', flattened.length],
    ['Total Credits', totalCredit],
    ['Total Debits', totalDebit],
    ['Net Amount', money(totalCredit - totalDebit)],
    ['Verified Rows', verifiedCount],
    ['Mismatch Rows', mismatchCount],
    ['Reconciled', reconciled ? 'Yes' : 'No'],
    [],
    ['Statement', 'Transactions', 'Total Credits', 'Total Debits', 'Verified Rows', 'Mismatch Rows', 'Reconciled'],
    ...entries.map((entry, index) => {
      const summary = entry?.parsed?.summary ?? {};
      return [
        entry?.fileName ?? `Statement ${index + 1}`,
        summary.totalTransactions ?? 0,
        money(summary.totalCredit),
        money(summary.totalDebit),
        summary.verifiedCount ?? 0,
        summary.mismatchCount ?? 0,
        summary.reconciled ? 'Yes' : 'No',
      ];
    }),
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 26 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
    { wch: 14 }, { wch: 14 }, { wch: 12 },
  ];
  return sheet;
}

/**
 * Multi-statement .xlsx workbook: All Transactions + Consolidated Summary.
 * Transactions are sorted chronologically (stable on ties).
 * @param {Array<{ fileName: string, parsed: object }>} entries
 * @returns {Uint8Array}
 */
export function buildConsolidatedWorkbookBuffer(entries = [], options = {}) {
  const flattened = [];
  entries.forEach((entry, entryIndex) => {
    const fileName = entry?.fileName ?? `Statement ${entryIndex + 1}`;
    for (const tx of transactionsOf(entry?.parsed)) {
      flattened.push({ fileName, tx, order: flattened.length });
    }
  });
  flattened.sort((a, b) => compareDates(a.tx.date, b.tx.date) || a.order - b.order);

  const wb = XLSX.utils.book_new();

  const headers = ['Statement', ...CLEAN_COLUMNS];
  const allSheet = XLSX.utils.aoa_to_sheet([
    headers,
    ...flattened.map(({ fileName, tx }) => [fileName, ...cleanRow(tx)]),
  ]);
  allSheet['!cols'] = [
    { wch: 24 }, { wch: 12 }, { wch: 44 }, { wch: 10 }, { wch: 12 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, allSheet, 'All Transactions');

  XLSX.utils.book_append_sheet(
    wb,
    consolidatedSummarySheet(entries, flattened),
    'Consolidated Summary',
  );

  return writeWorkbook(wb);
}

/** Browser-friendly wrapper around buildConsolidatedWorkbookBuffer. */
export function buildConsolidatedWorkbookBlob(entries = [], options = {}) {
  return new Blob([buildConsolidatedWorkbookBuffer(entries, options)], { type: XLSX_MIME });
}

function stripExtension(name) {
  return String(name ?? '').replace(/\.[^./\\]+$/, '').trim() || 'statement';
}

function uniqueZipName(base, extension, used) {
  let candidate = `${base}.${extension}`;
  let suffix = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base} (${suffix}).${extension}`;
    suffix += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Zip every statement individually as .xlsx or .csv.
 * Colliding names are deduplicated (`statement (2).xlsx`).
 * @param {Array<{ fileName: string, parsed: object }>} entries
 * @param {'xlsx'|'csv'} [format]
 * @returns {Promise<Blob>}
 */
export async function buildStatementsZipBlob(entries = [], format = 'xlsx') {
  const zip = new JSZip();
  const used = new Set();
  const extension = String(format).toLowerCase() === 'csv' ? 'csv' : 'xlsx';

  entries.forEach((entry, index) => {
    const base = stripExtension(entry?.fileName ?? `statement-${index + 1}`);
    const name = uniqueZipName(base, extension, used);
    if (extension === 'csv') {
      zip.file(name, buildCleanCsv(entry?.parsed));
    } else {
      zip.file(name, buildWorkbookBuffer(entry?.parsed, { fileName: entry?.fileName ?? '' }));
    }
  });

  const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return new Blob([bytes], { type: 'application/zip' });
}

/**
 * Browser-only helper: trigger a file download for generated content.
 * @param {string|Uint8Array|Blob} content
 * @param {string} filename
 * @param {string} [mimeType]
 */
export function triggerFileDownload(content, filename, mimeType = 'text/csv;charset=utf-8;') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
