/**
 * Redaktix app shell — Bank Statement to Excel & CSV.
 *
 * Wires the license pill, the local PDF.js worker, the multi-file drop zone
 * and the live workspace (tabs, KPI cards, reconciliation banner, export bar,
 * inline-editable transaction table and the Free-tier page gate).
 *
 * Everything runs in this browser tab — zero uploads, zero external requests
 * beyond the license module's own Polar.sh endpoints.
 */
import { GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { licenseManager } from "./license.js";
import { parseBankStatementPdf } from "./statement-parser.js";
import { generateSampleStatementPdf } from "./sample-statement.js";
import {
  buildCleanCsv,
  buildAccountingCsv,
  buildWorkbookBlob,
  buildConsolidatedWorkbookBlob,
  buildStatementsZipBlob,
  triggerFileDownload,
} from "./statement-exporter.js";

/* ------------------------------------------------------------------ */
/* PDF engine — worker served from the app bundle, never a CDN         */
/* ------------------------------------------------------------------ */

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/* ------------------------------------------------------------------ */
/* Constants & small helpers                                           */
/* ------------------------------------------------------------------ */

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** Free-tier page cap, shared with the Redaktix PDF redactor license. */
const FREE_PAGE_LIMIT = licenseManager.config.freePageLimit;

const CURRENCY_SYMBOLS = { USD: "$", GBP: "£", EUR: "€" };

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function formatMoney(value, currency) {
  if (value == null || value === "") return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  const symbol = CURRENCY_SYMBOLS[currency] || "";
  const magnitude = Math.abs(round2(number)).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${number < 0 ? "-" : ""}${symbol}${magnitude}`;
}

function formatAmount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "";
}

function formatSigned(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return `${number > 0 ? "+" : ""}${number.toFixed(2)}`;
}

function lastBalance(transactions) {
  for (let i = transactions.length - 1; i >= 0; i -= 1) {
    if (transactions[i].balance != null) return transactions[i].balance;
  }
  return null;
}

function stripPdf(name) {
  return String(name ?? "").replace(/\.pdf$/i, "").trim() || "statement";
}

const isPdf = (file) =>
  file.type === "application/pdf" || /\.pdf$/i.test(file.name);

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1);
  return `${rounded} ${units[unit]}`;
}

/* ------------------------------------------------------------------ */
/* Statement math                                                      */
/* ------------------------------------------------------------------ */

function computeSummary(transactions) {
  const verifiedCount = transactions.filter((tx) => tx.balanceStatus === "verified").length;
  const mismatchCount = transactions.filter((tx) => tx.balanceStatus === "mismatch").length;
  return {
    totalTransactions: transactions.length,
    verifiedCount,
    mismatchCount,
    unverifiedCount: transactions.length - verifiedCount - mismatchCount,
    totalDebit: round2(transactions.reduce((sum, tx) => sum + (Number(tx.debit) || 0), 0)),
    totalCredit: round2(transactions.reduce((sum, tx) => sum + (Number(tx.credit) || 0), 0)),
    reconciled: mismatchCount === 0 && verifiedCount > 0,
  };
}

/** Recompute netAmounts, re-verify the running balance chain and refresh the summary. */
function applyVerification(parsed) {
  const { metadata, transactions } = parsed;

  for (const tx of transactions) {
    tx.debit = round2(Number(tx.debit) || 0);
    tx.credit = round2(Number(tx.credit) || 0);
    tx.netAmount = round2(tx.credit - tx.debit);
  }

  const firstWithBalance = transactions.find((tx) => tx.balance != null);
  let running = metadata.openingBalance;
  if (running == null && firstWithBalance) {
    running = round2(firstWithBalance.balance - firstWithBalance.credit + firstWithBalance.debit);
  }

  for (const tx of transactions) {
    if (tx.balance != null && running != null) {
      const expected = round2(running + tx.credit - tx.debit);
      const diff = round2(tx.balance - expected);
      tx.expectedBalance = expected;
      tx.balanceStatus = Math.abs(diff) <= 0.01 ? "verified" : "mismatch";
      tx.discrepancy = tx.balanceStatus === "verified" ? 0 : diff;
      running = tx.balance;
    } else {
      tx.expectedBalance = null;
      tx.discrepancy = null;
      tx.balanceStatus = "unverified";
    }
  }

  parsed.summary = computeSummary(transactions);
}

function aggregateParsedObjects(parsedObjects) {
  const transactions = [];
  let pageCount = 0;
  let openingBalance = null;
  let closingBalance = null;
  let detectedCurrency = "";
  let hasBalanceColumn = false;

  for (const parsed of parsedObjects) {
    const meta = parsed.metadata || {};
    transactions.push(...parsed.transactions);
    pageCount += meta.pageCount || 0;
    if (meta.openingBalance != null) {
      openingBalance = round2((openingBalance ?? 0) + meta.openingBalance);
    }
    if (meta.closingBalance != null) {
      closingBalance = round2((closingBalance ?? 0) + meta.closingBalance);
    }
    if (!detectedCurrency && meta.detectedCurrency) detectedCurrency = meta.detectedCurrency;
    hasBalanceColumn = hasBalanceColumn || Boolean(meta.hasBalanceColumn);
  }

  return {
    metadata: { pageCount, openingBalance, closingBalance, detectedCurrency, hasBalanceColumn },
    transactions,
    summary: computeSummary(transactions),
  };
}

/** Clone a parsed statement limited to the Free tier (pages 1–2). */
function filterParsedToFree(parsed) {
  const transactions = parsed.transactions.filter((tx) => tx.pageNumber <= FREE_PAGE_LIMIT);
  return {
    metadata: {
      ...parsed.metadata,
      pageCount: Math.min(parsed.metadata.pageCount || 0, FREE_PAGE_LIMIT),
      closingBalance: lastBalance(transactions) ?? parsed.metadata.closingBalance,
    },
    transactions,
    summary: computeSummary(transactions),
  };
}

/* ------------------------------------------------------------------ */
/* Application state                                                   */
/* ------------------------------------------------------------------ */

const state = {
  /** @type {Array<{file: File, fileName: string, parsed: any, error: any, status: string}>} */
  entries: [],
  /** @type {number|"all"} */
  activeTab: 0,
  /** True once the in-browser sample statement has been loaded. */
  sampleActive: false,
  /** When true, the table only shows rows whose balance needs review. */
  issuesOnly: false,
};

const els = {
  dropzone: document.getElementById("dropzone"),
  input: document.getElementById("file-input"),
  list: document.querySelector("[data-file-list]"),
  summary: document.querySelector("[data-file-summary]"),
  countLabel: document.querySelector("[data-file-count]"),
  sizeLabel: document.querySelector("[data-file-size]"),
  status: document.querySelector("[data-workspace-status]"),
  sampleNotice: document.querySelector("[data-sample-notice]"),
  workspace: document.querySelector("[data-active-workspace]"),
  tabbar: document.querySelector("[data-tabbar]"),
  kpiGrid: document.querySelector("[data-kpi-grid]"),
  reconBanner: document.querySelector("[data-recon-banner]"),
  exportBar: document.querySelector("[data-export-bar]"),
  tableTitle: document.querySelector("[data-table-title]"),
  tableCaption: document.querySelector("[data-table-caption]"),
  txBody: document.querySelector("[data-tx-body]"),
  gateSlot: document.querySelector("[data-gate-slot]"),
};

function setStatus(text) {
  if (els.status) els.status.textContent = text;
}

function parsedEntries() {
  const out = [];
  state.entries.forEach((entry, index) => {
    if (entry.parsed) out.push({ entry, index });
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Sample statement demo                                               */
/* ------------------------------------------------------------------ */

function updateSampleNotice() {
  if (!els.sampleNotice) return;
  const active = state.sampleActive && state.entries.some((entry) => entry.isSample);
  els.sampleNotice.hidden = !active;
}

function dismissSampleNotice() {
  state.sampleActive = false;
  updateSampleNotice();
}

async function loadSampleStatement(sampleButton) {
  // Drop a previously generated sample so repeated clicks never stack duplicates.
  state.entries = state.entries.filter((entry) => !entry.isSample);

  const labelSpan = sampleButton?.querySelector("span");
  const previousLabel = labelSpan?.textContent ?? "";
  if (sampleButton) sampleButton.disabled = true;
  if (labelSpan) labelSpan.textContent = "Generating sample…";
  setStatus("Building a sample statement in this browser tab…");

  try {
    const file = await generateSampleStatementPdf("checking");
    const before = state.entries.length;
    state.sampleActive = true;
    addFiles([file]);
    if (state.entries.length > before) {
      state.entries[state.entries.length - 1].isSample = true;
    }
  } catch (error) {
    state.sampleActive = false;
    setStatus("Could not generate the sample statement. Please try again.");
  } finally {
    if (sampleButton) sampleButton.disabled = false;
    if (labelSpan) labelSpan.textContent = previousLabel;
    render();
  }
}

function maybeAutoLoadSample() {
  let requested = false;
  try {
    requested = new URLSearchParams(window.location.search).get("demo") === "sample";
  } catch {
    requested = false;
  }
  if (!requested) return;
  loadSampleStatement(document.getElementById("trySampleStatementBtn"));
}

/* ------------------------------------------------------------------ */
/* License status pill                                                 */
/* ------------------------------------------------------------------ */

function initLicensePill() {
  const pill = document.querySelector("[data-license-pill]");

  const renderPill = () => {
    if (!pill) return;
    const pro = licenseManager.isPro();
    pill.textContent = pro ? "PRO" : "Upgrade Pro · $24";
    pill.classList.toggle("is-pro", pro);
    pill.setAttribute(
      "aria-label",
      pro ? "Redaktix Pro is active — manage license" : "Upgrade to Redaktix Pro for $24"
    );
  };

  renderPill();
  licenseManager.onStatusChange(() => {
    renderPill();
    render();
  });
  if (pill) pill.addEventListener("click", () => licenseManager.openModal());

  licenseManager.init().catch(() => {
    /* offline is fine — Pro state is cached locally */
  });
}

/* ------------------------------------------------------------------ */
/* File intake                                                         */
/* ------------------------------------------------------------------ */

function renderFiles() {
  if (!els.list) return;
  els.list.replaceChildren();

  for (const entry of state.entries) {
    const item = document.createElement("li");
    item.className = "file-item";

    const icon = document.createElement("span");
    icon.className = "file-item-icon";
    icon.textContent = "PDF";
    icon.setAttribute("aria-hidden", "true");

    const name = document.createElement("span");
    name.className = "file-item-name";
    name.textContent = entry.fileName;
    name.title = entry.fileName;

    const status = document.createElement("span");
    status.className = "file-item-status";
    if (entry.status === "parsing") status.textContent = "Parsing…";
    else if (entry.error) status.textContent = "Failed";
    else if (entry.parsed) {
      const pages = entry.parsed.metadata.pageCount;
      status.textContent = `${pages} page${pages === 1 ? "" : "s"}`;
    } else status.textContent = "Queued";

    const size = document.createElement("span");
    size.className = "file-item-size";
    size.textContent = formatBytes(entry.file.size);

    item.append(icon, name, status, size);
    els.list.append(item);
  }

  const hasFiles = state.entries.length > 0;
  if (els.list) els.list.hidden = !hasFiles;
  if (els.summary) els.summary.hidden = !hasFiles;

  if (hasFiles) {
    const total = state.entries.reduce((sum, entry) => sum + entry.file.size, 0);
    if (els.countLabel) {
      els.countLabel.textContent = `${state.entries.length} PDF${state.entries.length === 1 ? "" : "s"}`;
    }
    if (els.sizeLabel) els.sizeLabel.textContent = formatBytes(total);
  }
}

async function parseQueue(entries) {
  if (!entries.length) return;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    entry.status = "parsing";
    setStatus(`Reading ${entry.fileName} (${i + 1} of ${entries.length})…`);
    render();

    try {
      entry.parsed = await parseBankStatementPdf(entry.file);
      entry.status = "ready";
    } catch (error) {
      entry.error = error;
      entry.status = "error";
    }
    render();
  }

  const ready = state.entries.filter((entry) => entry.parsed).length;
  const failed = state.entries.filter((entry) => entry.error).length;
  if (ready) {
    setStatus(
      `${ready} statement${ready === 1 ? "" : "s"} parsed locally. 0 KB uploaded${
        failed ? ` · ${failed} could not be read` : ""
      }.`
    );
  } else {
    setStatus("Could not read those PDFs. Try a text-based bank statement PDF.");
  }
  render();
}

function addFiles(incoming) {
  const all = Array.from(incoming || []);
  const accepted = all.filter(isPdf);
  const rejected = all.length - accepted.length;

  const seen = new Set(
    state.entries.map((entry) => `${entry.file.name}:${entry.file.size}:${entry.file.lastModified}`)
  );
  const toParse = [];

  for (const file of accepted) {
    const fingerprint = `${file.name}:${file.size}:${file.lastModified}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    const entry = { file, fileName: file.name, parsed: null, error: null, status: "pending" };
    state.entries.push(entry);
    toParse.push(entry);
  }

  render();

  if (rejected > 0) {
    setStatus(
      `${rejected} non-PDF file${rejected === 1 ? " was" : "s were"} skipped. Only PDF statements are accepted.`
    );
  }

  if (toParse.length) {
    parseQueue(toParse).catch(() => {
      setStatus("Something went wrong while reading those PDFs. Nothing was uploaded.");
    });
  }
}

/* ------------------------------------------------------------------ */
/* View model                                                          */
/* ------------------------------------------------------------------ */

function currentView() {
  const parsed = parsedEntries();
  if (!parsed.length) return null;

  if (state.activeTab === "all" && parsed.length >= 2) {
    const entries = parsed.map((item) => item.entry);
    return { isAll: true, entries, parsed: aggregateParsedObjects(entries.map((e) => e.parsed)) };
  }

  let selected = parsed.find((item) => item.index === state.activeTab);
  if (!selected) selected = parsed[0];
  return { isAll: false, entries: [selected.entry], parsed: selected.entry.parsed };
}

function visibleRows(view, isPro) {
  const rows = [];
  const entries = view.isAll ? view.entries : [view.entries[0]];

  for (const entry of entries) {
    const entryIndex = state.entries.indexOf(entry);
    for (const tx of entry.parsed.transactions) {
      if (!isPro && tx.pageNumber > FREE_PAGE_LIMIT) continue;
      rows.push({ tx, entryIndex });
    }
  }

  return rows;
}

/* ------------------------------------------------------------------ */
/* Workspace rendering                                                 */
/* ------------------------------------------------------------------ */

function renderTabs(parsedList) {
  if (!els.tabbar) return;
  els.tabbar.replaceChildren();
  if (!parsedList.length) return;

  for (const { entry, index } of parsedList) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "tab";
    tab.setAttribute("role", "tab");
    const active = state.activeTab === index;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.dataset.tabIndex = String(index);

    const name = document.createElement("span");
    name.className = "tab-name";
    name.textContent = entry.fileName;
    name.title = entry.fileName;

    const badge = document.createElement("span");
    badge.className = "tab-badge";
    const pages = entry.parsed.metadata.pageCount;
    badge.textContent = `${pages}p`;

    tab.append(name, badge);
    els.tabbar.append(tab);
  }

  if (parsedList.length >= 2) {
    const all = document.createElement("button");
    all.type = "button";
    all.className = "tab tab-all";
    all.setAttribute("role", "tab");
    const active = state.activeTab === "all";
    all.classList.toggle("is-active", active);
    all.setAttribute("aria-selected", String(active));
    all.dataset.tabIndex = "all";
    all.textContent = `All Statements (${parsedList.length})`;
    els.tabbar.append(all);
  }
}

function renderKpis(view, transactions) {
  if (!els.kpiGrid) return;
  els.kpiGrid.replaceChildren();

  const currency = view.parsed.metadata.detectedCurrency || "";
  const summary = computeSummary(transactions);
  const opening = view.parsed.metadata.openingBalance;
  const closing = transactions.length ? lastBalance(transactions) : view.parsed.metadata.closingBalance;

  const cards = [
    { label: "Opening Balance", value: opening },
    { label: "Total Credits", value: summary.totalCredit, tone: "credit" },
    { label: "Total Debits", value: summary.totalDebit, tone: "debit" },
    { label: "Closing Balance", value: closing },
  ];

  for (const card of cards) {
    const el = document.createElement("div");
    el.className = "kpi-card";
    if (card.tone) el.classList.add(`is-${card.tone}`);

    const label = document.createElement("span");
    label.className = "kpi-label";
    label.textContent = card.label;

    const value = document.createElement("span");
    value.className = "kpi-value";
    value.textContent = formatMoney(card.value, currency);

    el.append(label, value);
    els.kpiGrid.append(el);
  }
}

/** Lazily created green badge that sits directly above the results table. */
let mathTrustBadge = null;

function ensureMathTrustBadge() {
  if (mathTrustBadge && mathTrustBadge.isConnected) return mathTrustBadge;

  const tableCard = els.tableTitle ? els.tableTitle.closest(".table-card") : null;
  const anchor = tableCard || els.reconBanner;
  if (!anchor || !anchor.parentNode) return null;

  const badge = document.createElement("div");
  badge.className = "math-trust-badge";
  badge.setAttribute("role", "status");
  badge.innerHTML =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const label = document.createElement("span");
  label.textContent = "100% Math Verified ($0.00 Difference)";
  badge.append(label);
  badge.hidden = true;
  anchor.parentNode.insertBefore(badge, anchor);

  mathTrustBadge = badge;
  return badge;
}

/** Show the trust badge only when opening + credits − debits equals the closing balance. */
function renderMathTrust(view, transactions, summary) {
  const badge = ensureMathTrustBadge();
  if (!badge) return;

  const opening = view.parsed.metadata.openingBalance;
  const closing = transactions.length
    ? lastBalance(transactions)
    : view.parsed.metadata.closingBalance;

  let reconciled = false;
  if (opening != null && closing != null && transactions.length) {
    const diff = round2(closing - (opening + summary.totalCredit - summary.totalDebit));
    reconciled = Math.abs(diff) < 0.005;
  }

  badge.hidden = !reconciled;
}

function renderRecon(summary) {
  if (!els.reconBanner) return;

  if (summary.mismatchCount > 0) {
    els.reconBanner.className = "recon-banner is-warn";
    els.reconBanner.textContent = `⚠ ${summary.mismatchCount} Balance Mismatch${
      summary.mismatchCount === 1 ? "" : "es"
    } Detected`;
    els.reconBanner.hidden = false;
  } else if (summary.reconciled) {
    els.reconBanner.className = "recon-banner is-ok";
    els.reconBanner.textContent = "✓ All Balances Verified";
    els.reconBanner.hidden = false;
  } else {
    els.reconBanner.className = "recon-banner";
    els.reconBanner.textContent = "";
    els.reconBanner.hidden = true;
  }
}

/** A row needs review when its running balance is off or could not be verified. */
function needsReview(tx) {
  return tx.balanceStatus === "mismatch" || tx.balanceStatus === "unverified";
}

/** Lazily created amber banner that sits directly above the results table. */
let mismatchBanner = null;
let mismatchBannerText = null;
let mismatchFilterBtn = null;

function ensureMismatchBanner() {
  if (mismatchBanner && mismatchBanner.isConnected) return mismatchBanner;

  const tableCard = els.tableTitle ? els.tableTitle.closest(".table-card") : null;
  let anchor = tableCard || els.reconBanner;
  if (mathTrustBadge && mathTrustBadge.isConnected && mathTrustBadge.parentNode === anchor?.parentNode) {
    anchor = mathTrustBadge;
  }
  if (!anchor || !anchor.parentNode) return null;

  const banner = document.createElement("div");
  banner.className = "mismatch-alert";
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");
  banner.hidden = true;

  const icon = document.createElement("span");
  icon.className = "mismatch-alert-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "⚠️";

  const text = document.createElement("span");
  text.className = "mismatch-alert-text";

  const actions = document.createElement("div");
  actions.className = "mismatch-alert-actions";

  const jumpBtn = document.createElement("button");
  jumpBtn.type = "button";
  jumpBtn.className = "btn btn-secondary mismatch-alert-jump";
  jumpBtn.textContent = "Jump to first issue";
  jumpBtn.addEventListener("click", jumpToFirstIssue);

  const filterBtn = document.createElement("button");
  filterBtn.type = "button";
  filterBtn.className = "btn btn-secondary mismatch-alert-filter";
  filterBtn.textContent = "Show issues only";
  filterBtn.setAttribute("aria-pressed", "false");
  filterBtn.addEventListener("click", () => {
    state.issuesOnly = !state.issuesOnly;
    renderWorkspace();
  });

  actions.append(jumpBtn, filterBtn);
  banner.append(icon, text, actions);
  anchor.parentNode.insertBefore(banner, anchor);

  mismatchBanner = banner;
  mismatchBannerText = text;
  mismatchFilterBtn = filterBtn;
  return banner;
}

/** Smooth-scroll to the first row needing review, then pulse and focus it. */
function jumpToFirstIssue() {
  if (!els.txBody) return;

  const target =
    els.txBody.querySelector("tr.is-mismatch") || els.txBody.querySelector("tr.is-review");

  if (!target) {
    const card = els.txBody.closest(".table-card");
    if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  target.scrollIntoView({ behavior: "smooth", block: "center" });
  target.classList.remove("is-pulsing");
  // Force a reflow so repeated clicks restart the pulse animation.
  void target.offsetWidth;
  target.classList.add("is-pulsing");
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  window.setTimeout(() => target.classList.remove("is-pulsing"), 1600);
}

function renderMismatchBanner(reviewRows, canCheckBalance) {
  const banner = ensureMismatchBanner();
  if (!banner) return;

  const count = reviewRows.length;
  const show = count > 0 && canCheckBalance;
  banner.hidden = !show;
  if (!show) return;

  if (mismatchBannerText) {
    mismatchBannerText.textContent = `${count} row${count === 1 ? "" : "s"} need review (balance mismatch)`;
  }
  if (mismatchFilterBtn) {
    mismatchFilterBtn.setAttribute("aria-pressed", String(state.issuesOnly));
    mismatchFilterBtn.classList.toggle("is-active", state.issuesOnly);
  }
}

function createExportButton(label, action, { pro = false } = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = pro ? "btn pro-btn" : "btn btn-secondary";
  button.dataset.export = action;
  button.setAttribute("aria-label", pro ? `${label} (Pro feature)` : label);

  if (pro) {
    const badge = document.createElement("span");
    badge.className = "pro-badge";
    badge.textContent = "PRO";
    button.append(badge);
  }

  button.append(document.createTextNode(label));
  return button;
}

function renderExports(view) {
  if (!els.exportBar) return;
  els.exportBar.replaceChildren();

  els.exportBar.append(
    createExportButton("Download CSV", "csv"),
    createExportButton("Download Excel (.xlsx)", "xlsx")
  );

  const divider = document.createElement("span");
  divider.className = "export-divider";
  divider.setAttribute("aria-hidden", "true");
  els.exportBar.append(divider);

  els.exportBar.append(
    createExportButton("QuickBooks CSV", "quickbooks", { pro: true }),
    createExportButton("Xero CSV", "xero", { pro: true }),
    createExportButton("Wave CSV", "wave", { pro: true })
  );

  if (view.isAll) {
    els.exportBar.append(
      createExportButton("Merge Annual Excel (.xlsx)", "merge", { pro: true }),
      createExportButton("Download Batch ZIP", "zip", { pro: true })
    );
  }

  const reportLink = document.createElement("a");
  reportLink.className = "layout-report-link";
  reportLink.href = "mailto:support@redaktix.com?subject=Bank%20Statement%20Layout%20Report";
  reportLink.textContent = "Something look off? Report bank layout";
  els.exportBar.append(reportLink);
}

function verificationBadge(tx) {
  const badge = document.createElement("span");
  if (tx.balanceStatus === "verified") {
    badge.className = "verify-badge is-verified";
    badge.textContent = "Verified";
  } else if (tx.balanceStatus === "mismatch") {
    badge.className = "verify-badge is-mismatch";
    const diff = formatSigned(tx.discrepancy);
    badge.textContent = diff ? `Mismatch (${diff})` : "Mismatch";
  } else {
    badge.className = "verify-badge is-unverified";
    badge.textContent = "Unverified";
  }
  return badge;
}

function editableCell(field, display, numeric) {
  const cell = document.createElement("td");
  if (numeric) cell.className = "num";
  cell.classList.add("tx-cell-editable");
  cell.dataset.field = field;
  cell.tabIndex = 0;
  cell.textContent = display;
  return cell;
}

function renderTable(view, rows) {
  if (!els.txBody) return;
  els.txBody.replaceChildren();

  for (const { tx, entryIndex } of rows) {
    const tr = document.createElement("tr");
    tr.className = "tx-row";
    if (needsReview(tx)) tr.classList.add("is-review");
    if (tx.balanceStatus === "mismatch") tr.classList.add("is-mismatch");
    tr.dataset.entryIndex = String(entryIndex);
    tr.dataset.txId = tx.id;

    const dateCell = document.createElement("td");
    dateCell.className = "tx-date";
    dateCell.textContent = tx.date ?? "";

    tr.append(
      dateCell,
      editableCell("description", tx.description || "", false),
      editableCell("debit", tx.debit ? formatAmount(tx.debit) : "", true),
      editableCell("credit", tx.credit ? formatAmount(tx.credit) : "", true),
      editableCell("balance", tx.balance == null ? "" : formatAmount(tx.balance), true)
    );

    const verifyCell = document.createElement("td");
    verifyCell.append(verificationBadge(tx));
    tr.append(verifyCell);

    els.txBody.append(tr);
  }
}

function renderTableMeta(view, rows) {
  if (els.tableTitle) els.tableTitle.textContent = view.isAll ? "All Transactions" : "Transactions";

  if (els.tableCaption) {
    const totalTransactions = view.isAll
      ? view.entries.reduce((sum, entry) => sum + entry.parsed.transactions.length, 0)
      : view.entries[0].parsed.transactions.length;
    const shown = rows.length;
    const parts = [];
    parts.push(view.isAll ? `${view.entries.length} statements` : view.entries[0].fileName);
    parts.push(shown === totalTransactions ? `${totalTransactions} rows` : `Showing ${shown} of ${totalTransactions} rows`);
    const currency = view.parsed.metadata.detectedCurrency;
    if (currency) parts.push(currency);
    els.tableCaption.textContent = parts.join(" · ");
  }
}

function renderGate(view) {
  if (!els.gateSlot) return;
  els.gateSlot.replaceChildren();
  if (licenseManager.isPro()) return;

  const maxPages = view.entries.reduce(
    (max, entry) => Math.max(max, entry.parsed.metadata.pageCount || 0),
    0
  );
  if (maxPages <= FREE_PAGE_LIMIT) return;

  const card = document.createElement("div");
  card.className = "gate-card";

  const icon = document.createElement("span");
  icon.className = "gate-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10.5" width="16" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>';

  const title = document.createElement("p");
  title.className = "gate-title";
  title.textContent = `Showing pages 1–${FREE_PAGE_LIMIT} of ${maxPages}`;

  const sub = document.createElement("p");
  sub.className = "gate-sub";
  sub.textContent =
    "Unlock Unlimited Pages, QuickBooks/Xero/Wave Export & 12-Month Merging for $24 One-Time";

  const cta = document.createElement("button");
  cta.type = "button";
  cta.className = "btn btn-primary";
  cta.textContent = "Unlock Pro — $24";
  cta.addEventListener("click", () =>
    licenseManager.openModal(
      "Unlock unlimited pages, QuickBooks/Xero export and 12-month merging with a one-time $24 license."
    )
  );

  card.append(icon, title, sub, cta);
  els.gateSlot.append(card);
}

function renderWorkspace() {
  if (!els.workspace) return;

  const parsedList = parsedEntries();
  if (!parsedList.length) {
    els.workspace.hidden = true;
    return;
  }

  const hasAll = parsedList.length >= 2;
  if (state.activeTab === "all" && !hasAll) {
    state.activeTab = parsedList[0].index;
  } else if (state.activeTab !== "all" && !parsedList.some((item) => item.index === state.activeTab)) {
    state.activeTab = hasAll ? "all" : parsedList[0].index;
  }

  const view = currentView();
  if (!view) {
    els.workspace.hidden = true;
    return;
  }

  els.workspace.hidden = false;

  const pro = licenseManager.isPro();
  const allRows = visibleRows(view, pro);
  const reviewRows = allRows.filter(({ tx }) => needsReview(tx));
  if (state.issuesOnly && reviewRows.length === 0) state.issuesOnly = false;
  const displayRows = state.issuesOnly ? reviewRows : allRows;
  const summary = computeSummary(allRows.map((row) => row.tx));

  renderTabs(parsedList);
  renderKpis(view, allRows.map((row) => row.tx));
  renderRecon(summary);
  renderMathTrust(view, allRows.map((row) => row.tx), summary);
  renderMismatchBanner(
    reviewRows,
    Boolean(view.parsed.metadata.hasBalanceColumn) || summary.mismatchCount > 0
  );
  renderExports(view);
  renderTableMeta(view, displayRows);
  renderTable(view, displayRows);
  renderGate(view);
}

function render() {
  renderFiles();
  renderWorkspace();
  updateSampleNotice();
}

/* ------------------------------------------------------------------ */
/* Inline editing                                                      */
/* ------------------------------------------------------------------ */

function startEdit(cell) {
  if (cell.querySelector("input")) return;
  const tr = cell.closest("tr");
  if (!tr) return;

  const entryIndex = Number(tr.dataset.entryIndex);
  const entry = state.entries[entryIndex];
  const tx = entry?.parsed?.transactions.find((item) => item.id === tr.dataset.txId);
  if (!tx) return;

  const field = cell.dataset.field;
  const current =
    field === "description"
      ? tx.description ?? ""
      : field === "balance"
        ? tx.balance == null
          ? ""
          : Number(tx.balance).toFixed(2)
        : Number(tx[field])
          ? Number(tx[field]).toFixed(2)
          : "";

  const input = document.createElement("input");
  input.type = "text";
  input.className = "cell-input";
  input.value = current;

  const commit = () => {
    const value = input.value;
    if (field === "description") {
      tx.description = value.trim();
    } else {
      const numeric = parseFloat(String(value).replace(/[^0-9.-]/g, ""));
      if (field === "balance") {
        tx.balance = Number.isFinite(numeric) ? round2(numeric) : null;
      } else {
        tx[field] = Number.isFinite(numeric) ? round2(Math.abs(numeric)) : 0;
      }
    }
    applyVerification(entry.parsed);
    render();
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      render();
    }
  });

  input.addEventListener("blur", () => {
    if (!input.isConnected) return;
    commit();
  });

  cell.textContent = "";
  cell.append(input);
  input.focus();
  input.select();
}

/* ------------------------------------------------------------------ */
/* Export pipeline                                                     */
/* ------------------------------------------------------------------ */

function effectiveExport(view, pro) {
  if (view.isAll) {
    const entries = view.entries.map((entry) => ({
      fileName: entry.fileName,
      parsed: pro ? entry.parsed : filterParsedToFree(entry.parsed),
    }));
    return {
      entries,
      parsed: aggregateParsedObjects(entries.map((entry) => entry.parsed)),
      baseName: "redaktix-all-statements",
      fileName: "All Statements",
    };
  }

  const entry = view.entries[0];
  const parsed = pro ? entry.parsed : filterParsedToFree(entry.parsed);
  return {
    entries: [{ fileName: entry.fileName, parsed }],
    parsed,
    baseName: stripPdf(entry.fileName),
    fileName: entry.fileName,
  };
}

function handleExport(action) {
  const view = currentView();
  if (!view) return;

  const proActions = new Set(["quickbooks", "xero", "wave", "merge", "zip"]);
  if (proActions.has(action) && !licenseManager.isPro()) {
    licenseManager.openModal("This export is part of Redaktix Pro ($24 one-time).");
    return;
  }

  try {
    const { entries, parsed, baseName, fileName } = effectiveExport(view, licenseManager.isPro());

    switch (action) {
      case "csv":
        triggerFileDownload(buildCleanCsv(parsed), `${baseName}-transactions.csv`, "text/csv;charset=utf-8;");
        break;
      case "xlsx":
        triggerFileDownload(buildWorkbookBlob(parsed, { fileName }), `${baseName}.xlsx`, XLSX_MIME);
        break;
      case "quickbooks":
        triggerFileDownload(buildAccountingCsv(parsed, "quickbooks"), `${baseName}-quickbooks.csv`);
        break;
      case "xero":
        triggerFileDownload(buildAccountingCsv(parsed, "xero"), `${baseName}-xero.csv`);
        break;
      case "wave":
        triggerFileDownload(buildAccountingCsv(parsed, "wave"), `${baseName}-wave.csv`);
        break;
      case "merge":
        triggerFileDownload(
          buildConsolidatedWorkbookBlob(entries, { fileName: baseName }),
          `${baseName}-annual-merge.xlsx`,
          XLSX_MIME
        );
        break;
      case "zip":
        buildStatementsZipBlob(entries, "xlsx")
          .then((blob) => triggerFileDownload(blob, `${baseName}-statements.zip`, "application/zip"))
          .catch(() => setStatus("Could not build the ZIP file. Try a single-file export instead."));
        break;
      default:
        break;
    }
  } catch (error) {
    setStatus("Export failed. Your data stayed local — please try again.");
  }
}

/* ------------------------------------------------------------------ */
/* Event wiring                                                        */
/* ------------------------------------------------------------------ */

function initWorkspaceEvents() {
  if (els.tabbar) {
    els.tabbar.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-tab-index]");
      if (!tab) return;
      state.activeTab = tab.dataset.tabIndex === "all" ? "all" : Number(tab.dataset.tabIndex);
      renderWorkspace();
    });
  }

  if (els.exportBar) {
    els.exportBar.addEventListener("click", (event) => {
      const button = event.target.closest("[data-export]");
      if (!button) return;
      handleExport(button.dataset.export);
    });
  }

  if (els.txBody) {
    els.txBody.addEventListener("click", (event) => {
      const cell = event.target.closest("td.tx-cell-editable");
      if (cell) startEdit(cell);
    });
    els.txBody.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const cell = event.target.closest("td.tx-cell-editable");
      if (cell && event.target === cell) {
        event.preventDefault();
        startEdit(cell);
      }
    });
  }

  const sampleDismiss = document.querySelector("[data-sample-notice-dismiss]");
  if (sampleDismiss) sampleDismiss.addEventListener("click", dismissSampleNotice);
}

function initDropzone() {
  const { dropzone, input, status } = els;
  if (!dropzone || !input || !status) return;

  const sampleButton = document.getElementById("trySampleStatementBtn");
  if (sampleButton) {
    sampleButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (sampleButton.disabled) return;
      loadSampleStatement(sampleButton);
    });
  }

  input.addEventListener("change", () => {
    addFiles(input.files);
    input.value = "";
  });

  let dragDepth = 0;

  dropzone.addEventListener("dragenter", (event) => {
    event.preventDefault();
    dragDepth += 1;
    dropzone.classList.add("is-dragover");
  });

  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    dropzone.classList.add("is-dragover");
  });

  dropzone.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropzone.classList.remove("is-dragover");
  });

  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dragDepth = 0;
    dropzone.classList.remove("is-dragover");
    addFiles(event.dataTransfer?.files);
  });

  dropzone.addEventListener("keydown", (event) => {
    if (event.target !== dropzone) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      input.click();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

initLicensePill();
initWorkspaceEvents();
initDropzone();
render();
maybeAutoLoadSample();
