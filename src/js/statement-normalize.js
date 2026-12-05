/**
 * statement-normalize.js
 * Pure, dependency-free helpers for normalizing bank statement text.
 */

const MONTHS = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

function pad(n) {
  return String(n).padStart(2, '0');
}

function twoDigitYear(yy) {
  const n = Number(yy);
  return n < 70 ? 2000 + n : 1900 + n;
}

export function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

export function detectCurrencySymbol(text) {
  const s = String(text ?? '');
  if (s.includes('$')) return 'USD';
  if (s.includes('£')) return 'GBP';
  if (s.includes('€')) return 'EUR';
  if (s.includes('₺') || /\b(?:TRY|TL)\b/i.test(s)) return 'TRY';
  return '';
}

/** Explicit ISO currency code in a label, e.g. "VADESİZ USD HESABI" -> USD. */
export function detectCurrencyCode(text) {
  const s = String(text ?? '');
  const match = s.match(/\b(USD|EUR|GBP|TRY)\b/);
  return match ? match[1] : detectCurrencySymbol(s);
}

export function parseStatementDate(token) {
  if (token == null) return null;
  const s = String(token).trim().replace(/\s+/g, ' ');
  if (!s) return null;

  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;

  // MM/DD/YYYY or MM/DD/YY (day-first when the first field cannot be a month)
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/);
  if (m) {
    let month = Number(m[1]);
    let day = Number(m[2]);
    if (month > 12 && day <= 12) [month, day] = [day, month];
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const year = m[3].length === 2 ? twoDigitYear(m[3]) : Number(m[3]);
    return `${year}-${pad(month)}-${pad(day)}`;
  }

  // DD.MM.YYYY (or DD.MM.YY)
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const year = m[3].length === 2 ? twoDigitYear(m[3]) : Number(m[3]);
    return `${year}-${pad(month)}-${pad(day)}`;
  }

  // DD-MM-YYYY (YYYY-MM-DD is handled above)
  m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return `${m[3]}-${pad(month)}-${pad(day)}`;
  }

  // DD MMM YYYY
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\.?,?\s+(\d{4})$/);
  if (m && MONTHS[m[2].toLowerCase()]) {
    return `${m[3]}-${MONTHS[m[2].toLowerCase()]}-${pad(Number(m[1]))}`;
  }

  // MMM DD, YYYY
  m = s.match(/^([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && MONTHS[m[1].toLowerCase()]) {
    return `${m[3]}-${MONTHS[m[1].toLowerCase()]}-${pad(Number(m[2]))}`;
  }

  // MMM DD (yearless)
  m = s.match(/^([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{1,2})$/);
  if (m && MONTHS[m[1].toLowerCase()]) {
    return `${MONTHS[m[1].toLowerCase()]}-${pad(Number(m[2]))}`;
  }

  return null;
}

export function parseStatementAmount(token) {
  if (token == null) return null;
  const original = String(token).trim();
  if (!original) return null;

  // Inline FX-rate expressions such as "14,98 USD x 34,8500 TL" describe the
  // conversion behind a foreign-currency purchase, not an amount or balance.
  if (/\d[\d.,]*\s*[A-Za-z]{2,4}\s*[x×*]\s*[\d.,]+(?:\s*[A-Za-z]{2,4})?/.test(original)) {
    return null;
  }

  let s = original;
  let isNegative = false;
  let explicitSign = null;
  let signed = false;
  let parenthesized = false;

  const currency = detectCurrencySymbol(original);
  const hasTurkishCurrency = /₺|\bTL\b|\bTRY\b/i.test(original);
  const hasCurrency = currency !== '' || /(?:US|CA|AU|A)\$/i.test(original) || hasTurkishCurrency;

  if (/^\(.*\)$/.test(s)) {
    parenthesized = true;
    isNegative = true;
    s = s.slice(1, -1).trim();
  }

  const drcr = s.match(/\b(DR|CR)\b\.?$/i);
  if (drcr) {
    const kind = drcr[1].toUpperCase();
    explicitSign = kind === 'DR' ? 'debit' : 'credit';
    isNegative = kind === 'DR';
    s = s.slice(0, drcr.index).trim();
  }

  if (/[-−]\s*$/.test(s)) {
    isNegative = true;
    signed = true;
    s = s.replace(/[-−]\s*$/, '').trim();
  }

  if (/^[-−+]/.test(s)) {
    if (/^[-−]/.test(s)) isNegative = true;
    signed = true;
    s = s.slice(1).trim();
  }

  s = s
    .replace(/(?:[A-Z]{1,3})?\s*[$£€₺]/gi, '')
    .replace(/(?:TL|TRY)/gi, '')
    .replace(/\s+/g, '');

  // Turkish/European decimal comma ("14.500,00" or "14500,00") treats dots as
  // thousand separators; otherwise fall back to US-style comma grouping.
  if (/^\d+(?:\.\d{3})*,\d{1,2}$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else {
    const turkishThousands = hasTurkishCurrency && /^\d{1,3}(?:\.\d{3})+$/.test(s);
    s = s.replace(/,/g, '');
    if (turkishThousands) s = s.replace(/\./g, '');
  }

  if (!/^\d+(?:\.\d+)?$/.test(s)) return null;

  const hasDecimal = /\d\.\d/.test(s);
  if (!hasDecimal && !hasCurrency && !drcr && !parenthesized && !signed) return null;

  const value = round2(Number(s));
  if (!Number.isFinite(value)) return null;

  return { value, isNegative, explicitSign, currency };
}

const BOILERPLATE = [
  /Page\s+\d+\s+of\s+\d+/i,
  /Sayfa\s+\d+\s*\/\s*\d+/i,
  /Continued on next page/i,
  /Member FDIC/i,
  /Account Summary/i,
  /Total Deposits/i,
  /Total Withdrawals/i,
  /Customer Service/i,
];

export function isBoilerplateLine(text) {
  const s = String(text ?? '');
  return BOILERPLATE.some((re) => re.test(s));
}

/**
 * Classify a line that carries an account balance but is not a posted
 * transaction. `opening` / `closing` should be captured for reconciliation;
 * `carry` (page carry-forward subtotal) must be skipped entirely.
 * @returns {'opening'|'closing'|'carry'|null}
 */
export function classifyBalanceSummaryLine(text) {
  const s = String(text ?? '');

  if (/opening\s+balance|beginning\s+balance|previous\s+balance/i.test(s)) return 'opening';
  if (/ending\s+balance|closing\s+balance/i.test(s)) return 'closing';

  // Turkish / bank-specific opening rows: DEVİR, DEVREDEN BAKİYE, OPEN-USD.
  if (/\bDEV[İI]R(?:EDEN)?\b/.test(s)) return 'opening';
  if (/\bOPEN[-\s](?:USD|EUR|GBP|TRY)\b/i.test(s)) return 'opening';

  // Closing rows: KAPANIŞ, DÖNEM SONU KAPANIŞ BAKİYESİ, CLOSE-USD.
  if (/KAPAN[Iİ][ŞS]/.test(s)) return 'closing';
  if (/\bCLOSE[-\s](?:USD|EUR|GBP|TRY)\b/i.test(s)) return 'closing';

  // Page carry-forward subtotals: NAKİL, NAKLİ YEKÜN, BROUGHT/CARRIED FORWARD.
  if (/\bNAK[İI]L\b/.test(s) || /\bNAKL[İI]\s+YEK[ÜU]N\b/.test(s)) return 'carry';
  if (/[ÖO]NCEK[İI]\s+SAYFADAN\s+NAK[İI]L/.test(s)) return 'carry';
  if (/brought\s+forward|carried\s+forward/i.test(s)) return 'carry';

  return null;
}

/** Label fields that only appear in repeated page headers / account banners. */
const PAGE_HEADER_LABELS = [
  /\baccount\s+(?:holder|number|no\.?|name)\s*:/i,
  /\brouting(?:\s+(?:number|no\.?))?\s*:/i,
  /\bstatement\s+(?:period|date|cycle)\s*:/i,
  /\b(?:iban|swift|bic)\s*:/i,
  /\bpage\s+\d+\s+of\s+\d+/i,
  /\bekstre\s+d[öo]nemi\s*:/i,
];

/**
 * Recurring page-header / account-banner noise, e.g.
 * "Account Holder: … | Account Number: … | Routing: …".
 * Requires either a pipe-separated label band or a page counter so ordinary
 * transaction text that merely mentions an account number is not dropped.
 */
export function isPageHeaderBanner(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return false;
  if (/\bpage\s+\d+\s+of\s+\d+/i.test(s)) return true;
  if (/\bekstre\s+d[öo]nemi\s*:/i.test(s)) return true;
  // A lone column title row ("Posting Date") must never merge into a row.
  if (/^(?:posting|value|transaction)\s+date$/i.test(s) || /^[İI][ŞS]LEM\s+TAR[İI]H[İI]$/i.test(s)) {
    return true;
  }
  const hits = PAGE_HEADER_LABELS.filter((re) => re.test(s)).length;
  if (s.includes('|') && hits >= 1) return true;
  return hits >= 2;
}

const SECTION_BANNERS = [
  /^account\s+summary$/i,
  /^pending\s+authori[sz]ations?\b/i,
  /\bnot\s+yet\s+posted\b/i,
  /^(?:deposits?|credits?|withdrawals?|debits?)(?:\s+and\s+other\s+(?:deposits?|credits?|withdrawals?|debits?))?$/i,
  /^other\s+(?:deposits?|credits?|withdrawals?|debits?)$/i,
  /^electronic\s+(?:deposits?|credits?|withdrawals?|debits?|transactions?)$/i,
  /^atm\s+(?:withdrawals?|transactions?)$/i,
  /^daily\s+balance[s]?$/i,
  /^checks?\s+(?:posted|cleared|paid)$/i,
  /^posted\s+transactions?$/i,
  // Post-table verification summary blocks are not row text.
  // No trailing \b: "İ" is not a JS \w char, so a boundary after "ÖZETİ" never matches.
  /\bDO[ĞG]RULAMA\s+KONTROL\s+[ÖO]ZET[İI]/,
  /^toplam\s+[İI]şlem\b/i,
  /^do[ğg]rulanan\s+[İI]şlem\b/i,
  /^total\s+(?:transactions|credits|debits)\b/i,
  /^verified\s+transactions?\b/i,
];

/**
 * Section banner that is neither a posted transaction nor a wrapped
 * description. Pending banners switch the following rows into pending mode.
 * @returns {'pending'|'section'|null}
 */
export function classifySectionBanner(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (/^pending\s+authori[sz]ations?\b/i.test(s) || /\bnot\s+yet\s+posted\b/i.test(s)) {
    return 'pending';
  }
  return SECTION_BANNERS.some((re) => re.test(s)) ? 'section' : null;
}

const ACCOUNT_SECTION_PATTERNS = [
  /\bVADES[İI]Z\b/,
  /\bHESAB[Iİ]\b/,
  /\bB[ÖO]L[ÜU]M\b/,
  /\bSECTION\b/i,
  /\bACCOUNT\s+(?:SUMMARY|DETAILS?)\b/i,
];

/**
 * Detect an account/currency section header (e.g. "BÖLÜM 2: VADESİZ USD HESABI").
 * Returns `{ currency }` (currency '' when the banner has no ISO code) or null.
 * @returns {{ currency: string }|null}
 */
export function detectAccountSection(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (!ACCOUNT_SECTION_PATTERNS.some((re) => re.test(s))) return null;
  return { currency: detectCurrencyCode(s) };
}

const REFERENCE_PATTERN =
  /\b(?:REF(?:ERENCE)?|INVOICE|INV|BATCH|TICKET|RECEIPT|TRACE)\b\s*(?:ID|NO\.?|NUMBER|#)?\s*[:#-]*\s*([A-Z0-9][A-Z0-9._/-]{0,39})/gi;

/** Turkish accounting labels (FATURA NO, ABONE NO, İŞLEM NO, …). */
const TURKISH_REFERENCE_PATTERN =
  /(?:^|[^A-Za-zÇĞİÖŞÜçğıöşü])(?:FATURA|ABONE|[İI]ŞLEM|S[İI]PAR[İI][ŞS]|TAHAKKUK\s+F[İI][ŞS])\s*NO\.?\s*[:#-]?\s*([A-Z0-9][A-Z0-9._/-]{0,39})/gi;

/**
 * Pull an explicit reference / invoice / batch / receipt / trace identifier out
 * of a description. Returns '' when no identifier-like value is present.
 */
export function extractReference(text) {
  const s = String(text ?? '');
  if (!s) return '';
  for (const pattern of [REFERENCE_PATTERN, TURKISH_REFERENCE_PATTERN]) {
    for (const match of s.matchAll(pattern)) {
      const value = match[1].replace(/[._/-]+$/, '');
      if (/\d/.test(value)) return value;
    }
  }
  return '';
}

/**
 * Drop a trailing all-caps column-type token that merely restates a structured
 * field (e.g. "Coffee Shop - DEBIT" when the Debit column already carries it).
 */
export function stripTrailingTypeToken(description) {
  const text = String(description ?? '').replace(/\s+/g, ' ').trim();
  return text
    .replace(/(?:^|\s)[-–—|·]?\s*(?:DEBIT|CREDIT|DR|CR|AMOUNT|BALANCE)\s*$/, '')
    .trim() || text;
}
