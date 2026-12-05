/**
 * statement-parser.js
 * Geometry-aware PDF bank statement parser built on pdf.js.
 */

import * as pdfjsLib from 'pdfjs-dist';
import {
  round2, detectCurrencySymbol, parseStatementDate,
  parseStatementAmount, isBoilerplateLine, classifyBalanceSummaryLine,
  isPageHeaderBanner, classifySectionBanner, extractReference,
  detectAccountSection,
} from './statement-normalize.js';

const HEADER_ROLES = [
  ['date', /\b(?:date|posting date|value date)\b/i],
  ['description', /\b(?:description|details|payee|narration)\b/i],
  ['debit', /\b(?:debit|withdrawal|money out|paid out)\b/i],
  ['credit', /\b(?:credit|deposit|money in|paid in)\b/i],
  ['amount', /\bamount\b/i],
  ['balance', /\bbalance\b/i],
];
const MONEY_ROLES = ['debit', 'credit', 'amount', 'balance'];

async function toUint8Array(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (input && typeof input.arrayBuffer === 'function') return new Uint8Array(await input.arrayBuffer());
  throw new TypeError('Expected a File, Blob, ArrayBuffer, or Uint8Array.');
}

function clusterRows(items, yTolerance) {
  const rows = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row.y - item.y) <= yTolerance) row.items.push(item);
    else rows.push({ y: item.y, items: [item] });
  }
  for (const row of rows) row.items.sort((a, b) => a.x - b.x);
  return rows;
}

function readHeader(row) {
  const roles = {};
  let matched = 0;
  for (const item of row.items) {
    const text = String(item.text ?? '');
    for (const [role, pattern] of HEADER_ROLES) {
      if (!pattern.test(text)) continue;
      matched += 1;
      if (roles[role] == null) roles[role] = item.x;
      break;
    }
  }
  const labelled = roles.date != null || roles.description != null;
  const money = MONEY_ROLES.some((role) => roles[role] != null);
  if (!labelled || !money || (matched < 3 && roles.date == null)) return null;
  return roles;
}

function findRowDate(row) {
  for (let i = 0; i < Math.min(row.items.length, 3); i += 1) {
    const text = String(row.items[i].text ?? '').trim();
    if (!text) continue;
    const single = parseStatementDate(text);
    if (single) return { date: single, rawDate: text, items: [row.items[i]] };
    if (i + 1 >= row.items.length) break;
    const joined = `${text} ${String(row.items[i + 1].text ?? '').trim()}`;
    const pair = parseStatementDate(joined);
    if (pair) return { date: pair, rawDate: joined, items: [row.items[i], row.items[i + 1]] };
  }
  return null;
}

function collectAmounts(row, excluded = []) {
  const skip = new Set(excluded);
  const amounts = [];
  for (const item of row.items) {
    const parsed = skip.has(item) ? null : parseStatementAmount(item.text);
    if (parsed) amounts.push({ ...parsed, item, x: item.x });
  }
  return amounts;
}

function assignColumns(amounts, anchors) {
  const result = { debit: 0, credit: 0, balance: null };
  const anchored = MONEY_ROLES.filter((role) => anchors[role] != null);

  if (anchored.length) {
    for (const amount of amounts) {
      const role = anchored.reduce(
        (best, candidate) => (Math.abs(amount.x - anchors[candidate]) < Math.abs(amount.x - anchors[best]) ? candidate : best),
        anchored[0],
      );
      // Balances must keep their sign so overdrafts stay negative.
      if (role === 'balance') result.balance = amount.isNegative ? -amount.value : amount.value;
      else if (role === 'debit') result.debit = round2(result.debit + amount.value);
      else if (role === 'credit') result.credit = round2(result.credit + amount.value);
      else if (amount.isNegative || amount.explicitSign === 'debit') result.debit = round2(result.debit + amount.value);
      else result.credit = round2(result.credit + amount.value);
    }
    return result;
  }

  if (amounts.length >= 2) {
    const last = amounts[amounts.length - 1];
    result.balance = last.isNegative ? -last.value : last.value;
    const head = amounts.slice(0, -1);
    if (head.length > 1) {
      result.debit = head[0].value;
      result.credit = round2(head.slice(1).reduce((sum, amount) => sum + amount.value, 0));
    } else if (head[0].isNegative || head[0].explicitSign === 'debit') result.debit = head[0].value;
    else result.credit = head[0].value;
  } else if (amounts.length === 1) {
    if (amounts[0].isNegative || amounts[0].explicitSign === 'debit') result.debit = amounts[0].value;
    else result.credit = amounts[0].value;
  }
  return result;
}

function buildDescription(row, excluded) {
  const skip = new Set(excluded);
  return row.items
    .filter((item) => !skip.has(item))
    .map((item) => String(item.text ?? '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\bTL\b(?:\s+TL\b)+/gi, 'TL')
    .trim();
}

export function parseExtractedPages(pages, options = {}) {
  const yTolerance = options.yTolerance ?? 3.5;
  const anchors = { date: null, description: null, debit: null, credit: null, amount: null, balance: null };
  const transactions = [];
  // Parallel to `transactions`: which currency section each row belongs to.
  const transactionSections = [];
  const sections = [];
  let currentSection = null;
  let pendingSection = false;
  const metadata = {
    pageCount: pages.length,
    openingBalance: null,
    closingBalance: null,
    hasBalanceColumn: false,
    detectedCurrency: '',
    sections,
  };

  /** Create the implicit (single-account) section on first use. */
  const ensureSection = () => {
    if (!currentSection) {
      currentSection = {
        currency: metadata.detectedCurrency || '',
        openingBalance: null,
        closingBalance: null,
      };
      sections.push(currentSection);
    }
    return currentSection;
  };

  pages.forEach((page, pageIndex) => {
    const pageNumber = page.pageNumber ?? pageIndex + 1;
    const items = (page.items ?? []).filter((item) => String(item.text ?? '').trim());
    if (!metadata.detectedCurrency) {
      metadata.detectedCurrency = detectCurrencySymbol(items.map((item) => item.text).join(' '));
    }

    for (const row of clusterRows(items, yTolerance)) {
      const rowText = row.items.map((item) => String(item.text).trim()).join(' ').replace(/\s+/g, ' ').trim();
      if (!rowText || isBoilerplateLine(rowText)) continue;
      const dateInfo = findRowDate(row);

      if (!dateInfo) {
        const sectionKind = classifySectionBanner(rowText);
        if (sectionKind) {
          pendingSection = sectionKind === 'pending';
          continue;
        }
        const accountSection = detectAccountSection(rowText);
        if (accountSection) {
          // A new account/currency banner resets the running-balance chain.
          currentSection = {
            currency: accountSection.currency || metadata.detectedCurrency || '',
            openingBalance: null,
            closingBalance: null,
          };
          sections.push(currentSection);
          pendingSection = false;
          continue;
        }
        if (isPageHeaderBanner(rowText)) continue;
        const header = readHeader(row);
        if (header) {
          for (const role of Object.keys(header)) {
            if (anchors[role] == null) anchors[role] = header[role];
          }
          continue;
        }
      }

      const amounts = collectAmounts(row, dateInfo ? dateInfo.items : []);
      const summaryKind = classifyBalanceSummaryLine(rowText);
      if (summaryKind) {
        // Opening/closing rows seed reconciliation; carry-forward subtotals are
        // skipped entirely and never become transactions.
        if (summaryKind !== 'carry' && amounts.length) {
          const section = ensureSection();
          const amount = amounts[amounts.length - 1];
          const value = round2(amount.isNegative ? -amount.value : amount.value);
          if (summaryKind === 'opening') section.openingBalance = value;
          else if (summaryKind === 'closing') section.closingBalance = value;
        }
        continue;
      }

      if (dateInfo) {
        const section = ensureSection();
        for (const amount of amounts) {
          if (!metadata.detectedCurrency && amount.currency) metadata.detectedCurrency = amount.currency;
        }
        const { debit, credit, balance } = assignColumns(amounts, anchors);
        // Posted rows carry a running balance; seeing one ends a pending block.
        if (pendingSection && balance !== null) pendingSection = false;
        const excluded = [...dateInfo.items, ...amounts.map((amount) => amount.item)];
        const description = buildDescription(row, excluded);
        const reference = extractReference(description);
        transactions.push({
          id: `tx-${transactions.length + 1}`,
          pageNumber,
          date: dateInfo.date,
          rawDate: dateInfo.rawDate,
          description,
          currency: section.currency || '',
          ...(reference ? { reference } : {}),
          ...(pendingSection ? { status: 'pending' } : {}),
          debit: round2(debit),
          credit: round2(credit),
          netAmount: round2(credit - debit),
          balance,
          expectedBalance: null,
          discrepancy: null,
          balanceStatus: 'unverified',
        });
        transactionSections.push(section);
      } else if (transactions.length) {
        // Never merge banners, page headers, section titles, balance-summary
        // rows, or residual summary-table text into the previous description.
        const isNoise = isPageHeaderBanner(rowText)
          || classifySectionBanner(rowText)
          || detectAccountSection(rowText)
          || classifyBalanceSummaryLine(rowText);
        // Merge continuation text even when the line carries an amount (e.g. a
        // trailing "KKDF+BSMV: 469.43 TRY" note) as long as it has real text.
        const hasText = row.items.some((item) => !amounts.some((amount) => amount.item === item));
        if (hasText && !isNoise) {
          const previous = transactions[transactions.length - 1];
          previous.description = previous.description ? `${previous.description} ${rowText}` : rowText;
        }
      }
    }
  });

  // Reconcile each currency section independently, seeded by its opening balance
  // so the first row of every section verifies against its own chain.
  for (const section of sections) {
    let runningBalance = section.openingBalance;
    const sectionTransactions = transactions.filter((tx, index) => transactionSections[index] === section);
    if (runningBalance == null) {
      const firstWithBalance = sectionTransactions.find((tx) => tx.balance !== null);
      if (firstWithBalance) {
        runningBalance = round2(firstWithBalance.balance - firstWithBalance.credit + firstWithBalance.debit);
      }
    }
    for (const tx of sectionTransactions) {
      if (tx.balance !== null && runningBalance !== null) {
        const expectedBalance = round2(runningBalance + tx.credit - tx.debit);
        const diff = round2(tx.balance - expectedBalance);
        tx.expectedBalance = expectedBalance;
        tx.balanceStatus = Math.abs(diff) <= 0.01 ? 'verified' : 'mismatch';
        tx.discrepancy = tx.balanceStatus === 'verified' ? 0 : diff;
        runningBalance = tx.balance;
      }
    }
  }

  for (const tx of transactions) {
    metadata.hasBalanceColumn = metadata.hasBalanceColumn || tx.balance !== null;
  }

  // Keep the top-level balance fields meaningful for single-account views.
  if (sections.length) {
    metadata.openingBalance = sections[0].openingBalance;
    const closingSections = sections.filter((section) => section.closingBalance != null);
    metadata.closingBalance = closingSections.length
      ? closingSections[closingSections.length - 1].closingBalance
      : null;
  }

  const verifiedCount = transactions.filter((tx) => tx.balanceStatus === 'verified').length;
  const mismatchCount = transactions.filter((tx) => tx.balanceStatus === 'mismatch').length;

  return {
    metadata,
    transactions,
    summary: {
      totalTransactions: transactions.length,
      verifiedCount,
      mismatchCount,
      unverifiedCount: transactions.length - verifiedCount - mismatchCount,
      totalDebit: round2(transactions.reduce((sum, tx) => sum + tx.debit, 0)),
      totalCredit: round2(transactions.reduce((sum, tx) => sum + tx.credit, 0)),
      reconciled: mismatchCount === 0 && verifiedCount > 0,
    },
  };
}

export async function parseBankStatementPdf(fileOrArrayBuffer, options = {}) {
  const data = await toUint8Array(fileOrArrayBuffer);
  const doc = await pdfjsLib.getDocument({ data }).promise;
  const pages = [];

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    const items = content.items
      .filter((item) => typeof item.str === 'string' && item.str.trim())
      .map((item) => ({
        text: item.str,
        x: item.transform[4],
        y: item.transform[5],
        width: item.width,
        height: item.height,
      }));
    pages.push({ pageNumber, items });
  }

  return parseExtractedPages(pages, options);
}
