/**
 * Unit tests for the spreadsheet & accounting export engine.
 * Pure builders are exercised in Node; the browser download helper is not.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as XLSX from 'xlsx';
import JSZip from 'jszip';

import {
  buildCleanCsv,
  buildAccountingCsv,
  buildWorkbookBuffer,
  buildConsolidatedWorkbookBuffer,
  buildStatementsZipBlob,
} from '../src/js/statement-exporter.js';

function makeParsed(overrides = {}) {
  return {
    metadata: {
      pageCount: 2,
      openingBalance: 1000,
      closingBalance: 1125.5,
      hasBalanceColumn: true,
      detectedCurrency: '$',
      ...overrides.metadata,
    },
    transactions: overrides.transactions ?? [
      {
        id: 'tx-1',
        pageNumber: 1,
        date: '2024-01-03',
        rawDate: '01/03/2024',
        description: 'Salary Deposit',
        currency: 'USD',
        debit: 0,
        credit: 500,
        netAmount: 500,
        balance: 1500,
        expectedBalance: 1500,
        discrepancy: 0,
        balanceStatus: 'verified',
      },
      {
        id: 'tx-2',
        pageNumber: 1,
        date: '2024-01-05',
        rawDate: '01/05/2024',
        description: 'Coffee Shop',
        currency: 'USD',
        debit: 12.5,
        credit: 0,
        netAmount: -12.5,
        balance: 1487.5,
        expectedBalance: 1487.5,
        discrepancy: 0,
        balanceStatus: 'verified',
      },
      {
        id: 'tx-3',
        pageNumber: 2,
        date: '2024-01-10',
        rawDate: '01/10/2024',
        description: 'Rent Payment',
        currency: 'USD',
        debit: 362,
        credit: 0,
        netAmount: -362,
        balance: 1125.5,
        expectedBalance: 1125.5,
        discrepancy: 0,
        balanceStatus: 'verified',
      },
    ],
    summary: {
      totalTransactions: 3,
      verifiedCount: 3,
      mismatchCount: 0,
      unverifiedCount: 0,
      totalDebit: 374.5,
      totalCredit: 500,
      reconciled: true,
      ...overrides.summary,
    },
  };
}

const toLines = (csv) => csv.split(/\r?\n/);

describe('statement-exporter — CSV builders', () => {
  it('buildCleanCsv writes the clean header and numeric formatting', () => {
    const lines = toLines(buildCleanCsv(makeParsed()));

    assert.equal(
      lines[0],
      'Date,Description,Currency,Debit,Credit,Net Amount,Balance,Status,Discrepancy',
    );
    assert.equal(lines[1], '2024-01-03,Salary Deposit,USD,0,500,500,1500,verified,0');
    assert.equal(lines[2], '2024-01-05,Coffee Shop,USD,12.5,0,-12.5,1487.5,verified,0');
    assert.equal(lines[3], '2024-01-10,Rent Payment,USD,362,0,-362,1125.5,verified,0');
    assert.equal(lines.length, 4);
  });

  it('buildAccountingCsv emits QuickBooks Date,Description,Amount with signed amounts', () => {
    const lines = toLines(buildAccountingCsv(makeParsed(), 'quickbooks'));

    assert.equal(lines[0], 'Date,Description,Amount');
    assert.equal(lines[1], '2024-01-03,Salary Deposit,500');
    assert.equal(lines[2], '2024-01-05,Coffee Shop,-12.5');
    assert.equal(lines[3], '2024-01-10,Rent Payment,-362');
  });

  it('buildAccountingCsv emits Wave rows like QuickBooks', () => {
    const lines = toLines(buildAccountingCsv(makeParsed(), 'wave'));

    assert.equal(lines[0], 'Date,Description,Amount');
    assert.equal(lines[2], '2024-01-05,Coffee Shop,-12.5');
  });

  it('buildAccountingCsv emits Xero Date,Amount,Payee,Description,Reference', () => {
    const lines = toLines(buildAccountingCsv(makeParsed(), 'xero'));

    assert.equal(lines[0], 'Date,Amount,Payee,Description,Reference');
    assert.equal(lines[1], '2024-01-03,500,Salary Deposit,Salary Deposit,');
    assert.equal(lines[2], '2024-01-05,-12.5,Coffee Shop,Coffee Shop,');
  });
});

describe('statement-exporter — description hygiene & pending rows', () => {
  it('lifts explicit invoice identifiers into the Xero Reference column', () => {
    const parsed = makeParsed({
      transactions: [
        { ...makeParsed().transactions[0], description: 'AWS Invoice #8842' },
      ],
    });

    const lines = toLines(buildAccountingCsv(parsed, 'xero'));
    assert.equal(
      lines[1],
      '2024-01-03,500,AWS Invoice #8842,AWS Invoice #8842,8842',
    );
  });

  it('prefers an explicit reference and drops a redundant trailing type token', () => {
    const parsed = makeParsed({
      transactions: [
        {
          ...makeParsed().transactions[1],
          description: 'Coffee Shop - DEBIT',
          reference: 'BATCH-77',
        },
        {
          ...makeParsed().transactions[2],
          description: 'Payment to CDR',
        },
      ],
    });

    const lines = toLines(buildAccountingCsv(parsed, 'xero'));
    // Trailing " - DEBIT" is redundant with the structured amount column.
    assert.equal(lines[1], '2024-01-05,-12.5,Coffee Shop - DEBIT,Coffee Shop,BATCH-77');
    // "CDR" is part of the payee, not a column type token — must be preserved.
    assert.equal(lines[2], '2024-01-10,-362,Payment to CDR,Payment to CDR,');
  });

  it('prefixes pending rows in QuickBooks, Wave, and Xero exports', () => {
    const parsed = makeParsed({
      transactions: [
        { ...makeParsed().transactions[1], description: 'Fuel Station', status: 'pending' },
      ],
    });

    const quickbooks = toLines(buildAccountingCsv(parsed, 'quickbooks'));
    assert.equal(quickbooks[1], '2024-01-05,Pending: Fuel Station,-12.5');

    const wave = toLines(buildAccountingCsv(parsed, 'wave'));
    assert.equal(wave[1], '2024-01-05,Pending: Fuel Station,-12.5');

    const xero = toLines(buildAccountingCsv(parsed, 'xero'));
    assert.equal(xero[1], '2024-01-05,-12.5,Fuel Station,Pending: Fuel Station,');
  });

  it('reports pending status in the clean CSV without touching the math', () => {
    const parsed = makeParsed({
      transactions: [
        { ...makeParsed().transactions[1], status: 'pending' },
      ],
    });

    const lines = toLines(buildCleanCsv(parsed));
    assert.equal(lines[1], '2024-01-05,Coffee Shop,USD,12.5,0,-12.5,1487.5,pending,0');
  });
});

describe('statement-exporter — Turkish references', () => {
  const cases = [
    ['FATURA NO: FTR20240001', 'FTR20240001'],
    ['ABONE NO: 556677', '556677'],
    ['İŞLEM NO: 998877', '998877'],
    ['SİPARİŞ NO: SIP-42', 'SIP-42'],
    ['TAHAKKUK FİŞ NO: TF-771', 'TF-771'],
  ];

  for (const [description, expected] of cases) {
    it(`lifts "${expected}" into the Xero Reference column`, () => {
      const parsed = makeParsed({
        transactions: [
          { ...makeParsed().transactions[0], description },
        ],
      });

      const lines = toLines(buildAccountingCsv(parsed, 'xero'));
      assert.equal(
        lines[1],
        `2024-01-03,500,${description},${description},${expected}`,
      );
    });
  }
});

describe('statement-exporter — workbooks', () => {
  it('buildWorkbookBuffer round-trips Transactions and Summary sheets', () => {
    const buffer = buildWorkbookBuffer(makeParsed(), { fileName: 'january.pdf' });
    assert.ok(buffer instanceof Uint8Array);

    const wb = XLSX.read(buffer, { type: 'array' });
    assert.deepEqual(wb.SheetNames, ['Transactions', 'Summary']);

    const txRows = XLSX.utils.sheet_to_json(wb.Sheets.Transactions, { header: 1 });
    assert.equal(txRows[0][0], 'Date');
    assert.equal(txRows[0][2], 'Currency');
    assert.equal(txRows[1][0], '2024-01-03');
    assert.equal(txRows[1][1], 'Salary Deposit');
    assert.equal(txRows[1][2], 'USD');
    assert.equal(txRows[2][5], -12.5);
    assert.equal(txRows[3][7], 'verified');

    const summaryRows = XLSX.utils.sheet_to_json(wb.Sheets.Summary, { header: 1 });
    const metrics = Object.fromEntries(
      summaryRows.filter((row) => row.length >= 2).map(([key, value]) => [key, value]),
    );
    assert.equal(metrics['Statement File'], 'january.pdf');
    assert.equal(metrics.Currency, '$');
    assert.equal(metrics['Page Count'], 2);
    assert.equal(metrics['Opening Balance'], 1000);
    assert.equal(metrics['Total Credits'], 500);
    assert.equal(metrics['Total Debits'], 374.5);
    assert.equal(metrics['Closing Balance'], 1125.5);
    assert.equal(metrics['Total Transactions'], 3);
    assert.equal(metrics['Verified Rows'], 3);
    assert.equal(metrics['Mismatch Rows'], 0);
    assert.equal(metrics.Reconciled, 'Yes');
  });

  it('buildConsolidatedWorkbookBuffer merges statements chronologically', () => {
    const january = makeParsed({
      transactions: [
        { ...makeParsed().transactions[1], date: '2024-01-15', description: 'Mid January' },
        { ...makeParsed().transactions[0], date: '2024-01-03' },
      ],
      summary: { totalTransactions: 2, verifiedCount: 2, mismatchCount: 0, unverifiedCount: 0, totalDebit: 12.5, totalCredit: 500, reconciled: true },
    });
    const february = makeParsed({
      transactions: [
        { ...makeParsed().transactions[2], date: '2024-02-20', description: 'February Rent' },
        { ...makeParsed().transactions[1], date: '2024-02-01', description: 'February Coffee' },
      ],
      summary: { totalTransactions: 2, verifiedCount: 2, mismatchCount: 0, unverifiedCount: 0, totalDebit: 374.5, totalCredit: 0, reconciled: true },
    });
    const entries = [
      { fileName: 'January.pdf', parsed: january },
      { fileName: 'February.pdf', parsed: february },
    ];

    const buffer = buildConsolidatedWorkbookBuffer(entries);
    const wb = XLSX.read(buffer, { type: 'array' });
    assert.deepEqual(wb.SheetNames, ['All Transactions', 'Consolidated Summary']);

    const rows = XLSX.utils.sheet_to_json(wb.Sheets['All Transactions'], { header: 1 });
    assert.equal(rows[0][0], 'Statement');
    assert.equal(rows[0][1], 'Date');

    const dataRows = rows.slice(1);
    assert.deepEqual(
      dataRows.map((row) => row[1]),
      ['2024-01-03', '2024-01-15', '2024-02-01', '2024-02-20'],
    );
    assert.deepEqual(
      dataRows.map((row) => row[0]),
      ['January.pdf', 'January.pdf', 'February.pdf', 'February.pdf'],
    );
    assert.equal(dataRows[0][2], 'Salary Deposit');
    assert.equal(dataRows[2][2], 'February Coffee');

    const summaryRows = XLSX.utils.sheet_to_json(wb.Sheets['Consolidated Summary'], { header: 1 });
    const tableIndex = summaryRows.findIndex((row) => row[0] === 'Statement');
    assert.ok(tableIndex > 0, 'per-statement table header must exist');

    const totals = Object.fromEntries(
      summaryRows.slice(0, tableIndex).filter((row) => row.length >= 2).map(([key, value]) => [key, value]),
    );
    assert.equal(totals['Statement Count'], 2);
    assert.equal(totals['Total Transactions'], 4);
    assert.equal(totals['Total Credits'], 500);
    assert.equal(totals['Total Debits'], 387);
    assert.equal(totals.Reconciled, 'Yes');

    const perStatement = summaryRows.slice(tableIndex + 1);
    assert.equal(perStatement[0][0], 'January.pdf');
    assert.equal(perStatement[0][1], 2);
    assert.equal(perStatement[1][0], 'February.pdf');
  });
});

describe('statement-exporter — zip packaging', () => {
  async function readZip(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return JSZip.loadAsync(bytes);
  }

  it('buildStatementsZipBlob packages .xlsx files and deduplicates names', async () => {
    const parsed = makeParsed();
    const blob = await buildStatementsZipBlob([
      { fileName: 'January.pdf', parsed },
      { fileName: 'January.csv', parsed },
      { fileName: 'February.pdf', parsed },
    ], 'xlsx');

    assert.ok(blob instanceof Blob);
    const zip = await readZip(blob);
    const names = Object.keys(zip.files).filter((name) => !zip.files[name].dir).sort();
    assert.deepEqual(names, ['February.xlsx', 'January (2).xlsx', 'January.xlsx']);

    const workbookBytes = await zip.file('January.xlsx').async('uint8array');
    const wb = XLSX.read(workbookBytes, { type: 'array' });
    assert.deepEqual(wb.SheetNames, ['Transactions', 'Summary']);
  });

  it('buildStatementsZipBlob can package clean CSV files', async () => {
    const blob = await buildStatementsZipBlob(
      [{ fileName: 'January.pdf', parsed: makeParsed() }],
      'csv',
    );

    const zip = await readZip(blob);
    assert.ok(zip.file('January.csv'));
    const csv = await zip.file('January.csv').async('string');
    assert.ok(csv.startsWith('Date,Description,Currency,Debit,Credit,Net Amount,Balance,Status,Discrepancy'));
  });
});
