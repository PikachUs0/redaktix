// Public paths for the programmatic bank statement landing pages.
// The HTML for these pages is produced by scripts/generate-statement-pages.js
// from bank-statement-to-excel.html; keep the slug list in sync with that file.

export const BANK_STATEMENT_PATH = "/bank-statement-to-excel.html";

export const STATEMENT_SLUGS = Object.freeze([
  "chase-statement-to-excel",
  "bank-of-america-statement-to-excel",
  "wells-fargo-statement-to-excel",
  "capital-one-statement-to-excel",
  "citibank-statement-to-excel",
  "navy-federal-statement-to-excel",
  "usaa-statement-to-excel",
  "pnc-bank-statement-to-excel",
  "td-bank-statement-to-excel",
  "barclays-statement-to-excel",
  "hsbc-statement-to-excel",
  "pdf-bank-statement-to-quickbooks-csv",
  "pdf-bank-statement-to-xero-csv",
  "pdf-bank-statement-to-wave-csv",
  "garanti-bbva-ekstre-pdf-excel",
  "is-bankasi-ekstre-pdf-excel",
  "akbank-ekstre-pdf-excel",
  "american-express-statement-to-excel",
  "lloyds-bank-statement-to-excel",
  "wise-statement-to-excel",
  "revolut-statement-to-excel",
]);

export function statementPublicPath(slug) {
  return `/statements/${slug}.html`;
}

export const STATEMENT_PATHS = Object.freeze(STATEMENT_SLUGS.map(statementPublicPath));
