#!/usr/bin/env node
/**
 * Deterministic programmatic-SEO generator for bank statement landing pages.
 *
 * Reads bank-statement-to-excel.html as the base template and writes one page
 * per bank/workflow into statements/. Every generated page keeps the working
 * converter UI (/src/css/statement.css + /src/js/statement-app.js) and adds a
 * unique title, description, canonical, Open Graph tags, FAQ section, JSON-LD
 * (SoftwareApplication + FAQPage) and an internal links grid.
 *
 * Run automatically before `vite build` (see package.json).
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  STATEMENT_SLUGS,
  statementPublicPath,
} from "../src/tools/statement-paths.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://redaktix.com";
const TEMPLATE_PATH = resolve(ROOT, "bank-statement-to-excel.html");
const OUTPUT_DIR = resolve(ROOT, "statements");

// Turkish bank pages must render <html lang="tr"> for correct language signals.
const TURKISH_STATEMENT_SLUGS = new Set([
  "garanti-bbva-ekstre-pdf-excel",
  "is-bankasi-ekstre-pdf-excel",
  "akbank-ekstre-pdf-excel",
]);

const PAGES = {
  "chase-statement-to-excel": {
    label: "Chase",
    toolLabel: "Chase Statement to Excel & QuickBooks",
    title: "Chase Bank Statement to Excel & QuickBooks CSV — Redaktix",
    description:
      "Convert Chase checking and credit card statement PDFs into CSV, Excel or QuickBooks-ready files in your browser. No uploads, no signup, 0 KB sent.",
    h1: "Chase bank statements \u2192 Excel, CSV & QuickBooks.",
    sub: "Drop the statement PDFs you downloaded from Chase and Redaktix parses every transaction in this tab. Nothing is uploaded, so your balances and account numbers never leave your device.",
    faqTitle: "Chase statement conversion FAQ",
    faq: [
      {
        question: "Can I convert a Chase statement PDF downloaded from chase.com?",
        answer:
          "Yes. Use the PDF Chase provides for checking, savings or credit card statements. Redaktix reads it locally and extracts each transaction with its date, description, amount and running balance.",
      },
      {
        question: "Does the export import cleanly into QuickBooks?",
        answer:
          "The QuickBooks CSV export maps date, description, amount and balance columns so you can import the file as a bank feed or match it against existing entries without reformatting it in a spreadsheet.",
      },
      {
        question: "How does Redaktix reconcile a Chase statement?",
        answer:
          "Every parsed statement is checked against its opening and closing balance, and the reconciliation banner flags a mismatch before you export, so a missing transaction cannot slip into your books unnoticed.",
      },
      {
        question: "Do I need to sign in to Chase to use this tool?",
        answer:
          "No. Download the statement yourself and drop the PDF here. Redaktix never asks for bank credentials and never connects to Chase or any other bank.",
      },
    ],
  },
  "bank-of-america-statement-to-excel": {
    label: "Bank of America",
    toolLabel: "Bank of America Statement to Excel & CSV",
    title: "Bank of America Statement to Excel & CSV — Redaktix",
    description:
      "Turn Bank of America eStatement PDFs into clean Excel or CSV files locally. Transactions, dates and balances are parsed in your browser with 0 KB uploaded.",
    h1: "Bank of America statements \u2192 Excel & CSV, locally.",
    sub: "Convert Bank of America eStatements into a spreadsheet without handing account data to a server. The PDF is parsed inside this tab and never transmitted.",
    faqTitle: "Bank of America statement conversion FAQ",
    faq: [
      {
        question: "Does this work with Bank of America eStatements?",
        answer:
          "Yes. Save the eStatement as a PDF from Online Banking and drop it on this page. Redaktix reads the document on your device and rebuilds the transaction table from the text it finds.",
      },
      {
        question: "Can I export Bank of America credit card and checking statements the same way?",
        answer:
          "Yes. Both statement types use the same PDF workflow. Drop several files at once and each one appears as its own tab so you can review and export them separately or merged.",
      },
      {
        question: "Which columns end up in the CSV and Excel exports?",
        answer:
          "Each row carries the transaction date, description, debit, credit and running balance. The Excel file keeps the same columns, and the QuickBooks-style CSV uses the amount and balance fields bookkeeping tools expect.",
      },
      {
        question: "How are duplicate transactions avoided when I merge statements?",
        answer:
          "Redaktix keeps each statement separate until you choose to merge them, and the reconciliation check compares opening and closing balances so overlapping periods are visible before you export.",
      },
    ],
  },
  "wells-fargo-statement-to-excel": {
    label: "Wells Fargo",
    toolLabel: "Wells Fargo Statement to Excel",
    title: "Wells Fargo Statement to Excel & CSV Locally — Redaktix",
    description:
      "Convert Wells Fargo statement PDFs to Excel workbooks or CSV in your browser. Local parsing, balance reconciliation and zero file uploads at all.",
    h1: "Wells Fargo statements \u2192 clean Excel workbooks.",
    sub: "Drop a Wells Fargo PDF statement and get a structured workbook with dates, descriptions, debits, credits and balances. The file stays on your device the whole time.",
    faqTitle: "Wells Fargo statement conversion FAQ",
    faq: [
      {
        question: "Can I convert a Wells Fargo statement to .xlsx?",
        answer:
          "Yes. The Excel export produces a real .xlsx workbook with one row per transaction and the same debit, credit and balance columns you see on the statement.",
      },
      {
        question: "Does Redaktix handle several Wells Fargo accounts at once?",
        answer:
          "It does. Drop multiple statement PDFs together and each account gets its own tab. You can export them one by one or merge them into a single workbook.",
      },
      {
        question: "What happens if a scanned Wells Fargo statement has no text layer?",
        answer:
          "The parser works from the text inside the PDF. For a pure image scan, open the statement in a PDF reader that can run OCR first, or use the Redaktix redaction editor to work with the page image instead.",
      },
      {
        question: "How do I know the totals match the statement?",
        answer:
          "Redaktix reconciles the parsed rows against the opening and closing balance printed on the statement. A green banner confirms the match; a mismatch is flagged before export.",
      },
    ],
  },
  "capital-one-statement-to-excel": {
    label: "Capital One",
    toolLabel: "Capital One Statement to Excel & QuickBooks",
    title: "Capital One Statement to Excel & QuickBooks — Redaktix",
    description:
      "Turn Capital One credit card and bank statement PDFs into Excel or QuickBooks CSV locally. No uploads, no account credentials, and 0 KB ever sent.",
    h1: "Capital One statements \u2192 Excel & QuickBooks CSV.",
    sub: "Convert Capital One credit card and banking statements into a spreadsheet without sending card data anywhere. Parsing happens in this browser tab, offline-ready.",
    faqTitle: "Capital One statement conversion FAQ",
    faq: [
      {
        question: "Does this support Capital One credit card statements?",
        answer:
          "Yes. Credit card statements are parsed like any other PDF: purchases, payments, credits and the running balance become rows you can review before export.",
      },
      {
        question: "Will the QuickBooks CSV import purchases and payments with the right sign?",
        answer:
          "The QuickBooks export keeps charges in the debit column and payments or credits in the credit column, so the sign convention matches what bookkeeping software expects.",
      },
      {
        question: "Can I combine several Capital One statements into one file?",
        answer:
          "Drop multiple PDFs at once. Each statement is parsed separately, then the merge option writes a single chronological file if you want one workbook for the whole year.",
      },
      {
        question: "Is my Capital One statement uploaded anywhere?",
        answer:
          "No. There is no upload endpoint. The PDF bytes and parsed transactions stay in tab memory and are discarded when you close or refresh the page.",
      },
    ],
  },
  "citibank-statement-to-excel": {
    label: "Citibank",
    toolLabel: "Citibank Statement to Excel & CSV",
    title: "Citibank Statement to Excel or CSV Locally — Redaktix",
    description:
      "Convert Citibank checking and credit card statement PDFs to Excel or CSV in your browser. Local parsing, balance checks and zero uploads of any kind.",
    h1: "Citibank statements \u2192 Excel & CSV.",
    sub: "Read Citibank statement PDFs directly in this tab and export a clean spreadsheet. Account numbers, balances and transactions are never uploaded.",
    faqTitle: "Citibank statement conversion FAQ",
    faq: [
      {
        question: "Can I convert both Citibank checking and credit card statements?",
        answer:
          "Yes. Any statement PDF that lists transactions with dates and amounts can be parsed, whether it comes from a deposit account or a credit card.",
      },
      {
        question: "What do the CSV columns look like?",
        answer:
          "The CSV contains date, description, debit, credit and balance columns. Blank cells are left empty rather than filled with zeros, so spreadsheet formulas behave predictably.",
      },
      {
        question: "How are foreign currency lines handled?",
        answer:
          "Redaktix exports the amounts exactly as they appear on the statement, including any conversion line the bank printed. It does not re-run exchange rates or invent values.",
      },
      {
        question: "Can I check that every Citibank transaction was captured?",
        answer:
          "Yes. The reconciliation banner compares the first and last balance against the parsed rows. If the statement's closing balance does not match, the page warns you before you export.",
      },
    ],
  },
  "navy-federal-statement-to-excel": {
    label: "Navy Federal",
    toolLabel: "Navy Federal Statement to Excel",
    title: "Navy Federal Bank Statement to Excel & CSV — Redaktix",
    description:
      "Convert Navy Federal Credit Union statement PDFs to Excel or CSV in your browser. On-device parsing with balance reconciliation and no uploads at all.",
    h1: "Navy Federal statements \u2192 Excel & CSV.",
    sub: "Turn Navy Federal Credit Union statement PDFs into a spreadsheet without exposing membership or account details to a server. Everything runs locally.",
    faqTitle: "Navy Federal statement conversion FAQ",
    faq: [
      {
        question: "Does this work with Navy Federal Credit Union statements?",
        answer:
          "Yes. Download the statement PDF from Navy Federal and drop it here. Redaktix extracts the transaction lines and the opening and closing balances shown on the document.",
      },
      {
        question: "Can I convert statements for more than one membership?",
        answer:
          "Yes. Each PDF opens as its own tab, so accounts from different memberships stay separate until you deliberately merge or export them together.",
      },
      {
        question: "Is the Excel file ready for budgeting apps?",
        answer:
          "The .xlsx export uses plain columns for date, description, debit, credit and balance, which imports cleanly into spreadsheets and most budgeting tools.",
      },
      {
        question: "How does Redaktix protect my account number?",
        answer:
          "Nothing is uploaded and there is no server copy. The PDF and the parsed transactions remain in this tab's memory and disappear when the tab is closed.",
      },
    ],
  },
  "usaa-statement-to-excel": {
    label: "USAA",
    toolLabel: "USAA Statement to Excel & CSV",
    title: "USAA Bank Statement to Excel & CSV Locally — Redaktix",
    description:
      "Convert USAA bank and credit card statement PDFs into Excel or CSV locally. No sign-in, no uploads, and full balance reconciliation always included.",
    h1: "USAA statements \u2192 Excel & CSV, on-device.",
    sub: "Drop your USAA statement PDF and export a clean transaction table. The document is parsed in this tab, so banking details never touch a network request.",
    faqTitle: "USAA statement conversion FAQ",
    faq: [
      {
        question: "Can I convert USAA banking and credit card statements?",
        answer:
          "Yes. Both formats are parsed from the PDF. Each transaction becomes a row with its date, description, debit or credit amount, and running balance.",
      },
      {
        question: "Do I have to log in to USAA to use the converter?",
        answer:
          "No. Redaktix has no connection to USAA. Download the statement yourself and drop the PDF here; no credentials are ever requested.",
      },
      {
        question: "Can I export several USAA statements into one workbook?",
        answer:
          "Drop them together and use the merge option to combine statements chronologically. You can also export each account separately if you prefer.",
      },
      {
        question: "How do I confirm the export matches my statement?",
        answer:
          "The reconciliation banner checks the parsed transactions against the statement's opening and closing balance, and flags any difference before you download the file.",
      },
    ],
  },
  "pnc-bank-statement-to-excel": {
    label: "PNC Bank",
    toolLabel: "PNC Bank Statement to Excel & CSV",
    title: "PNC Bank Statement to Excel & CSV Locally — Redaktix",
    description:
      "Convert PNC Bank statement PDFs to Excel or CSV in your browser. Local parsing, reconciliation checks against the printed balance, and zero file uploads.",
    h1: "PNC statements \u2192 Excel & CSV.",
    sub: "Convert PNC Bank statement PDFs into a spreadsheet entirely on your device. Transactions, balances and account numbers stay in this tab.",
    faqTitle: "PNC statement conversion FAQ",
    faq: [
      {
        question: "Does this support PNC Bank statement PDFs?",
        answer:
          "Yes. Export or download the statement as a PDF from PNC Online Banking, then drop it here. Redaktix reads the transaction table and balance lines on your device.",
      },
      {
        question: "Can I get both Excel and CSV from the same PNC statement?",
        answer:
          "Yes. Parse once and export as .xlsx for analysis or CSV for an accounting import. Both formats come from the same parsed transaction set.",
      },
      {
        question: "What if my PNC statement covers several accounts?",
        answer:
          "Keep each account's statement as its own PDF. Drop them together and each appears as a separate tab so the balances are reconciled per account.",
      },
      {
        question: "Is any PNC data sent to Redaktix servers?",
        answer:
          "No. There is no server component for conversion. The only network traffic is loading same-origin app assets, and the statement itself is never uploaded.",
      },
    ],
  },
  "td-bank-statement-to-excel": {
    label: "TD Bank",
    toolLabel: "TD Bank Statement to Excel & QuickBooks",
    title: "TD Bank Statement to Excel & QuickBooks — Redaktix",
    description:
      "Turn TD Bank statement PDFs into Excel or QuickBooks-ready CSV locally. Parse transactions, check balances, and keep every byte on your device.",
    h1: "TD Bank statements \u2192 Excel & QuickBooks CSV.",
    sub: "Drop a TD Bank statement PDF and export a bookkeeping-ready file. The conversion runs in this browser tab, so account data never leaves your machine.",
    faqTitle: "TD Bank statement conversion FAQ",
    faq: [
      {
        question: "Can I convert a TD Bank statement PDF to QuickBooks CSV?",
        answer:
          "Yes. The QuickBooks export produces a CSV with date, description, amount and balance columns that import into QuickBooks Online or Desktop as a bank feed.",
      },
      {
        question: "Does this work for TD Bank checking, savings and credit card statements?",
        answer:
          "Any statement PDF with dated transaction lines can be parsed, including deposit accounts and credit cards. Each PDF is handled as its own workspace tab.",
      },
      {
        question: "How does the balance reconciliation work?",
        answer:
          "Redaktix compares the sum of parsed transactions with the opening and closing balance printed on the statement. A mismatch is shown in the reconciliation banner before export.",
      },
      {
        question: "Can I use the converter offline?",
        answer:
          "Yes, once the page has loaded. Parsing happens in the browser, so a dropped connection does not interrupt the conversion or send anything to a server.",
      },
    ],
  },
  "barclays-statement-to-excel": {
    label: "Barclays",
    toolLabel: "Barclays Statement to Excel & Xero",
    title: "Barclays Statement to Excel & Xero CSV Locally — Redaktix",
    description:
      "Convert Barclays statement PDFs to Excel or Xero-ready CSV in your browser. Local parsing, no uploads, and absolutely no bank login required at any point.",
    h1: "Barclays statements \u2192 Excel & Xero CSV.",
    sub: "Turn Barclays statement PDFs into a spreadsheet or a Xero import file without sending financial data to a third-party service. Parsing is local.",
    faqTitle: "Barclays statement conversion FAQ",
    faq: [
      {
        question: "Can I convert a Barclays statement PDF to a Xero CSV?",
        answer:
          "Yes. The Xero-style export uses date, description, amount and balance columns that map to a Xero bank statement import, ready for matching against invoices and bills.",
      },
      {
        question: "Does Redaktix support UK statement formats?",
        answer:
          "It parses the dates and amounts printed in the PDF, including day-first UK dates and amounts with thousands separators, and keeps them consistent in the export.",
      },
      {
        question: "Can I export Barclays statements to Excel instead?",
        answer:
          "Yes. Choose the .xlsx export to get a workbook with every transaction and a running balance column for manual review or pivot tables.",
      },
      {
        question: "Is my Barclays account data uploaded?",
        answer:
          "No. The PDF is read in this tab and never leaves your device. There is no Redaktix upload endpoint and no bank connection.",
      },
    ],
  },
  "hsbc-statement-to-excel": {
    label: "HSBC",
    toolLabel: "HSBC Statement to Excel & CSV",
    title: "HSBC Bank Statement to Excel & CSV Locally — Redaktix",
    description:
      "Convert HSBC statement PDFs to Excel or CSV locally in your browser. Multi-account parsing, printed-balance checks and zero file uploads at any point.",
    h1: "HSBC statements \u2192 Excel & CSV.",
    sub: "Drop an HSBC statement PDF and get a clean transaction table. The document is parsed on your device, so balances and account numbers stay private.",
    faqTitle: "HSBC statement conversion FAQ",
    faq: [
      {
        question: "Can I convert HSBC statements from different countries?",
        answer:
          "The parser reads the transaction lines and balance figures in the PDF regardless of the statement's language or date format, so HSBC statements from different regions share the same workflow.",
      },
      {
        question: "Which export formats are available?",
        answer:
          "Excel (.xlsx) for analysis and CSV for importing into bookkeeping or spreadsheet tools. Both come from the same parsed transactions.",
      },
      {
        question: "How are multi-currency HSBC accounts handled?",
        answer:
          "Amounts are exported exactly as printed on the statement. If HSBC shows a converted total on its own line, that line is preserved rather than recalculated.",
      },
      {
        question: "Can I reconcile several HSBC accounts at once?",
        answer:
          "Yes. Drop multiple PDFs and each account is parsed and reconciled separately. Merge them only when you want a single combined export.",
      },
    ],
  },
  "pdf-bank-statement-to-quickbooks-csv": {
    label: "QuickBooks",
    related: "PDF statement \u2192 QuickBooks CSV",
    toolLabel: "PDF Statement to QuickBooks CSV",
    title: "PDF Statement to QuickBooks CSV, Offline — Redaktix",
    description:
      "Convert any bank's PDF statement into a QuickBooks-ready CSV offline in your browser. No uploads, no signup, and no bank connection of any kind.",
    h1: "PDF bank statements \u2192 QuickBooks CSV, offline.",
    sub: "One workflow for every bank: drop the statement PDF, review the parsed transactions, and export a QuickBooks CSV without uploading a single byte.",
    faqTitle: "PDF statement to QuickBooks FAQ",
    faq: [
      {
        question: "Which banks does this QuickBooks workflow support?",
        answer:
          "Any bank that provides a PDF statement with dated transaction lines. The parser is not tied to one institution, so the same steps work for checking, savings and credit card statements.",
      },
      {
        question: "Does the CSV work with QuickBooks Online and QuickBooks Desktop?",
        answer:
          "The export uses standard date, description, amount and balance columns that both QuickBooks Online and Desktop accept for a bank statement import or CSV bank feed.",
      },
      {
        question: "Can it really run offline?",
        answer:
          "Yes, after the page has loaded. Parsing and export happen in the browser, so the conversion keeps working without a network connection and nothing is sent to a server.",
      },
      {
        question: "How do I avoid duplicate entries when importing?",
        answer:
          "Review the reconciliation banner first, then import the CSV into a date range that does not overlap transactions you have already matched in QuickBooks.",
      },
    ],
  },
  "pdf-bank-statement-to-xero-csv": {
    label: "Xero",
    related: "PDF statement \u2192 Xero CSV",
    toolLabel: "PDF Statement to Xero CSV",
    title: "Convert PDF Bank Statement to Xero CSV Offline — Redaktix",
    description:
      "Convert any bank's PDF statement into a Xero-ready CSV offline in your browser. Parse transactions locally, reconcile balances and upload nothing.",
    h1: "PDF bank statements \u2192 Xero CSV, offline.",
    sub: "One workflow for every bank: drop the statement PDF, review the parsed transactions, and export a Xero bank import CSV without uploading a single byte.",
    faqTitle: "PDF statement to Xero FAQ",
    faq: [
      {
        question: "Which columns does a Xero bank import need?",
        answer:
          "Xero's statement import reads a date, an amount and a description or payee per line. Redaktix exports those columns from the parsed statement so you can map them in Xero without rebuilding the file.",
      },
      {
        question: "Can I convert statements from more than one bank for Xero?",
        answer:
          "Yes. The workflow is not tied to an institution. Drop PDFs from different banks, review each account, and export them separately or merge the transactions into one chronological CSV.",
      },
      {
        question: "How do I avoid importing duplicate transactions into Xero?",
        answer:
          "Check the reconciliation banner first, then import only a date range that does not overlap entries you have already reconciled in Xero.",
      },
      {
        question: "Does this run offline?",
        answer:
          "Yes, after the page loads. Parsing and CSV export happen in the browser, so the conversion keeps working without a connection and nothing is sent to a server.",
      },
    ],
  },
  "pdf-bank-statement-to-wave-csv": {
    label: "Wave",
    related: "PDF statement \u2192 Wave CSV",
    toolLabel: "PDF Statement to Wave Accounting CSV",
    title: "Convert PDF Bank Statement to Wave CSV Offline — Redaktix",
    description:
      "Turn any bank's PDF statement into a Wave Accounting CSV offline in your browser. Local parsing, printed balance checks and zero file uploads anywhere.",
    h1: "PDF bank statements \u2192 Wave Accounting CSV.",
    sub: "Drop the statement PDF, review every parsed transaction, and export a CSV you can import into Wave without sending financial data to a server.",
    faqTitle: "PDF statement to Wave FAQ",
    faq: [
      {
        question: "What CSV layout does Wave expect?",
        answer:
          "Wave imports a bank statement CSV with a date, description and amount column. Redaktix exports those fields from the statement, keeping debits and credits on the correct side so the running balance stays consistent.",
      },
      {
        question: "Can I import credit card statements into Wave?",
        answer:
          "Yes. Credit card and deposit account statements follow the same workflow: each transaction becomes a dated row you can review before export.",
      },
      {
        question: "How do I split one bank account into monthly imports?",
        answer:
          "Convert each monthly statement as its own PDF and export the matching periods one at a time. Each statement is reconciled against its own opening and closing balance.",
      },
      {
        question: "Is my statement uploaded to Redaktix?",
        answer:
          "No. There is no upload endpoint. The PDF bytes and parsed transactions stay in this tab and are discarded when you close or refresh the page.",
      },
    ],
  },
  "garanti-bbva-ekstre-pdf-excel": {
    label: "Garanti BBVA",
    related: "Garanti BBVA ekstre \u2192 Excel",
    toolLabel: "Garanti BBVA Ekstre \u2192 Excel & CSV",
    title: "Garanti BBVA Hesap Özeti PDF'ten Excel & CSV'ye — Redaktix",
    description:
      "Garanti BBVA hesap özeti PDF'lerini tarayıcınızda Excel veya CSV'ye dönüştürün. İşlemler ve bakiyeler cihazınızda ayrıştırılır, hiçbir dosya yüklenmez.",
    h1: "Garanti BBVA hesap özeti \u2192 Excel & CSV.",
    sub: "Garanti BBVA'dan indirdiğiniz ekstre PDF'ini bırakın; Redaktix her işlemi tarih, açıklama, tutar ve bakiye ile bu sekmede ayrıştırır. Dosya sunucuya gönderilmez.",
    faqTitle: "Garanti BBVA ekstre dönüştürme SSS",
    faq: [
      {
        question: "Garanti BBVA'dan indirdiğim ekstre PDF'ini dönüştürebilir miyim?",
        answer:
          "Evet. Garanti BBVA Mobil veya İnternet Bankacılığı'ndan indirdiğiniz hesap özeti PDF'ini bu sayfaya bırakın. Redaktix belgeyi cihazınızda okur ve işlem satırlarını tabloya dönüştürür.",
      },
      {
        question: "Excel ve CSV aynı ekstreden alınabilir mi?",
        answer:
          "Evet. Bir kez ayrıştırıp .xlsx olarak analiz için veya muhasebe aktarımı için CSV olarak indirebilirsiniz. İki format da aynı işlem kümesinden üretilir.",
      },
      {
        question: "Bakiye ve işlem toplamları nasıl doğrulanır?",
        answer:
          "Redaktix ayrıştırılan satırları ekstrenin açılış ve kapanış bakiyesiyle karşılaştırır. Uyuşmazlık varsa aktarımdan önce uyarı gösterilir.",
      },
      {
        question: "Hesap numaram veya bakiyelerim yükleniyor mu?",
        answer:
          "Hayır. Dönüştürme için sunucu bileşeni yoktur. PDF ve ayrıştırılan veriler bu sekmenin belleğinde kalır, sekmeyi kapattığınızda silinir.",
      },
    ],
  },
  "is-bankasi-ekstre-pdf-excel": {
    label: "İş Bankası",
    related: "İş Bankası ekstre \u2192 Excel",
    toolLabel: "İş Bankası Ekstre \u2192 Excel & CSV",
    title: "İş Bankası Hesap Ekstresi PDF'ten Excel & CSV'ye — Redaktix",
    description:
      "İş Bankası hesap ekstresi PDF'lerini tarayıcınızda Excel veya CSV'ye dönüştürün. Yerel ayrıştırma, bakiye kontrolü ve sıfır dosya yüklemesi.",
    h1: "İş Bankası hesap ekstresi \u2192 Excel & CSV.",
    sub: "İş Bankası İnternet Şubesi'nden indirdiğiniz ekstre PDF'ini bırakın; Redaktix işlemleri tarih, açıklama, borç, alacak ve bakiye olarak bu sekmede çıkarır.",
    faqTitle: "İş Bankası ekstre dönüştürme SSS",
    faq: [
      {
        question: "İş Bankası ekstresini PDF olarak mı indirmem gerekiyor?",
        answer:
          "Evet. İnternet Şubesi'nden hesap ekstresini PDF olarak indirin ve bu sayfaya bırakın. Redaktix belgeyi cihazınızda okuyarak işlem tablosunu yeniden oluşturur.",
      },
      {
        question: "Vadesiz ve kredi kartı ekstreleri aynı şekilde dönüşür mü?",
        answer:
          "Evet. Hem mevduat hem kredi kartı ekstreleri aynı PDF iş akışını kullanır. Birden fazla dosyayı aynı anda bırakabilirsiniz; her biri ayrı sekmede açılır.",
      },
      {
        question: "Dışa aktarılan dosyada hangi sütunlar var?",
        answer:
          "Her satırda işlem tarihi, açıklama, borç, alacak ve yürüyen bakiye bulunur. Excel çıktısı aynı sütunları korur, CSV ise muhasebe araçlarına aktarılabilir.",
      },
      {
        question: "Ekstrem herhangi bir sunucuya gönderiliyor mu?",
        answer:
          "Hayır. Yükleme uç noktası yoktur. PDF ve ayrıştırılan işlemler bu sekmenin belleğinde kalır ve sekme kapatıldığında silinir.",
      },
    ],
  },
  "akbank-ekstre-pdf-excel": {
    label: "Akbank",
    related: "Akbank ekstre \u2192 Excel",
    toolLabel: "Akbank Ekstre \u2192 Excel & CSV",
    title: "Akbank Hesap Özeti PDF'ten Excel & CSV'ye — Redaktix",
    description:
      "Akbank hesap özeti PDF'lerini tarayıcınızda Excel veya CSV'ye dönüştürün. Tarayıcıda yerel ayrıştırma, tam bakiye mutabakatı ve sıfır dosya yüklemesi.",
    h1: "Akbank hesap özeti \u2192 Excel & CSV.",
    sub: "Akbank'tan indirdiğiniz hesap özetini bırakın ve düzenli bir işlem tablosu alın. Belge bu sekmede ayrıştırılır; bakiyeler ve hesap bilgileri cihazınızdan çıkmaz.",
    faqTitle: "Akbank ekstre dönüştürme SSS",
    faq: [
      {
        question: "Akbank hesap özeti PDF'ini dönüştürebilir miyim?",
        answer:
          "Evet. Akbank Mobil veya İnternet Bankacılığı'ndan indirdiğiniz hesap özetini bu sayfaya bırakın. Redaktix işlem satırlarını ve açılış/kapanış bakiyesini cihazınızda okur.",
      },
      {
        question: "Birden fazla Akbank hesabını birlikte işleyebilir miyim?",
        answer:
          "Evet. Birden çok PDF'i aynı anda bırakın; her hesap ayrı sekmede ayrıştırılır ve kendi bakiyesine göre kontrol edilir. İsterseniz tek bir birleşik dosya olarak dışa aktarın.",
      },
      {
        question: "Excel ve CSV arasındaki fark nedir?",
        answer:
          "Excel (.xlsx) analiz, pivot tablo ve formüller için uygundur; CSV ise muhasebe veya banka aktarım araçlarına kolayca içe aktarılır. İkisi de aynı ayrıştırılmış işlemlerden üretilir.",
      },
      {
        question: "Dosyam Redaktix sunucularına gidiyor mu?",
        answer:
          "Hayır. Dönüştürme için sunucu bileşeni yoktur. Yalnızca aynı kaynaktan uygulama dosyaları yüklenir; ekstre hiçbir istek gövdesine konmaz.",
      },
    ],
  },
  "american-express-statement-to-excel": {
    label: "American Express",
    toolLabel: "American Express Statement to Excel & CSV",
    title: "American Express Statement to Excel & CSV — Redaktix",
    description:
      "Convert American Express card statement PDFs into Excel or CSV in your browser. Local parsing, balance checks and 0 KB uploaded to any server.",
    h1: "American Express statements \u2192 Excel & CSV.",
    sub: "Drop the Amex statement PDFs you exported and Redaktix parses every transaction in this tab. Card numbers and balances are never uploaded, so only you see them.",
    faqTitle: "American Express statement conversion FAQ",
    faq: [
      {
        question: "Can I convert an American Express statement PDF?",
        answer:
          "Yes. Download the statement as a PDF from your Amex account and drop it here. Redaktix reads the transaction lines, including charges, credits and payments, on your device.",
      },
      {
        question: "Does the export keep charges and payments on the right side?",
        answer:
          "Charges land in the debit column and payments or credits in the credit column, so the running balance in the workbook matches the statement you downloaded.",
      },
      {
        question: "Can I convert several Amex statements at once?",
        answer:
          "Drop multiple PDFs together. Each statement opens as its own tab, and you can export them separately or merge them into one chronological file.",
      },
      {
        question: "Is my Amex statement uploaded anywhere?",
        answer:
          "No. There is no upload endpoint. The PDF and the parsed transactions stay in this tab's memory and are discarded when you close or refresh the page.",
      },
    ],
  },
  "lloyds-bank-statement-to-excel": {
    label: "Lloyds Bank",
    related: "Lloyds statement \u2192 Excel",
    toolLabel: "Lloyds Bank Statement to Excel & CSV",
    title: "Lloyds Bank Statement to Excel & CSV Locally — Redaktix",
    description:
      "Convert Lloyds Bank statement PDFs to Excel or CSV in your browser. Local parsing, printed-balance reconciliation and zero file uploads at any point.",
    h1: "Lloyds Bank statements \u2192 Excel & CSV.",
    sub: "Turn a Lloyds Bank statement PDF into a spreadsheet without sending account details to a third party. The document is parsed in this tab and never transmitted.",
    faqTitle: "Lloyds Bank statement conversion FAQ",
    faq: [
      {
        question: "Can I convert a Lloyds Bank statement PDF?",
        answer:
          "Yes. Download the statement from Lloyds Online Banking as a PDF and drop it here. Redaktix reads the dated transaction lines and the opening and closing balances on your device.",
      },
      {
        question: "Does it handle UK date formats?",
        answer:
          "Yes. Day-first dates and amounts with thousands separators are read as printed on the statement and written consistently into the Excel and CSV exports.",
      },
      {
        question: "Can I export both Excel and CSV?",
        answer:
          "Yes. Parse once and download an .xlsx workbook for analysis or a CSV for a bookkeeping import; both formats come from the same parsed transactions.",
      },
      {
        question: "Is my Lloyds statement uploaded?",
        answer:
          "No. There is no server component for conversion. The PDF and the parsed rows remain in tab memory and disappear when the tab is closed.",
      },
    ],
  },
  "wise-statement-to-excel": {
    label: "Wise",
    related: "Wise statement \u2192 Excel",
    toolLabel: "Wise Statement to Excel & CSV",
    title: "Wise Statement to Excel & CSV, Locally — Redaktix",
    description:
      "Convert Wise statement PDFs into Excel or CSV in your browser. Multi-currency lines are parsed as printed, with local processing and zero uploads.",
    h1: "Wise statements \u2192 Excel & CSV.",
    sub: "Drop a Wise statement PDF and get a structured table of every transaction. The file is read in this browser tab, so balances and recipient details stay on your device.",
    faqTitle: "Wise statement conversion FAQ",
    faq: [
      {
        question: "Can I convert a Wise statement PDF?",
        answer:
          "Yes. Export the statement as a PDF from Wise and drop it here. Redaktix extracts each transaction with its date, description, amount and balance locally.",
      },
      {
        question: "How are multi-currency transactions handled?",
        answer:
          "Amounts are exported exactly as printed on the statement, including any conversion line Wise shows. Redaktix does not recalculate exchange rates or invent values.",
      },
      {
        question: "Can I merge several monthly Wise statements?",
        answer:
          "Yes. Drop them together, review each tab, then export separately or merge the rows chronologically into a single workbook.",
      },
      {
        question: "Is my Wise statement sent to a server?",
        answer:
          "No. There is no upload endpoint. The PDF bytes and parsed transactions stay in this tab and are discarded when you close or refresh the page.",
      },
    ],
  },
  "revolut-statement-to-excel": {
    label: "Revolut",
    related: "Revolut statement \u2192 Excel",
    toolLabel: "Revolut Statement to Excel & CSV",
    title: "Revolut Statement to Excel & CSV Locally — Redaktix",
    description:
      "Turn Revolut statement PDFs into Excel or CSV in your browser. Local parsing, balance checks and no card or account data uploaded anywhere.",
    h1: "Revolut statements \u2192 Excel & CSV.",
    sub: "Convert a Revolut statement into a spreadsheet without handing card data to a server. Parsing happens in this tab, so the document stays on your device.",
    faqTitle: "Revolut statement conversion FAQ",
    faq: [
      {
        question: "Can I convert a Revolut statement PDF?",
        answer:
          "Yes. Download the statement as a PDF from Revolut and drop it on this page. Redaktix rebuilds the transaction table from the text inside the document.",
      },
      {
        question: "Are card payments and top-ups separated?",
        answer:
          "Each row keeps its date, description, debit or credit amount and running balance, so top-ups and card payments stay distinguishable in the export.",
      },
      {
        question: "Does it support statements from more than one currency account?",
        answer:
          "Statements are parsed as printed. If Revolut lists converted amounts on their own lines, those lines are preserved rather than recalculated.",
      },
      {
        question: "Is my Revolut statement uploaded?",
        answer:
          "No. There is no server-side conversion. The PDF and the recognized values stay in tab memory and are discarded when the page is closed.",
      },
    ],
  },
};

for (const slug of Object.keys(PAGES)) {
  if (!STATEMENT_SLUGS.includes(slug)) {
    throw new Error(`Statement page "${slug}" is not registered in src/tools/statement-paths.js`);
  }
}
for (const slug of STATEMENT_SLUGS) {
  if (!PAGES[slug]) throw new Error(`Missing statement page data for slug "${slug}"`);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function jsonLd(data) {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

function replaceOnce(html, pattern, replacement, label) {
  if (!pattern.test(html)) throw new Error(`Template marker not found: ${label}`);
  return html.replace(pattern, replacement);
}

function renderFaqItems(page) {
  return page.faq
    .map(
      (item) =>
        `          <details class="faq-item">\n` +
        `            <summary>${escapeHtml(item.question)}</summary>\n` +
        `            <p>${escapeHtml(item.answer)}</p>\n` +
        `          </details>`
    )
    .join("\n");
}

function statementCleanPath(slug) {
  return statementPublicPath(slug).replace(/\.html$/, "");
}

function renderRelatedLinks(currentSlug) {
  return STATEMENT_SLUGS.map((slug) => {
    const page = PAGES[slug];
    const current = slug === currentSlug ? ' aria-current="page"' : "";
    const label = page.related || `${page.label} statement \u2192 Excel`;
    return `          <li><a href="${statementCleanPath(slug)}"${current}>${escapeHtml(label)}</a></li>`;
  }).join("\n");
}

function renderJsonLd(page, slug) {
  const url = `${ORIGIN}${statementCleanPath(slug)}`;
  const software = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `Redaktix \u2014 ${page.toolLabel}`,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any modern browser",
    url,
    description: page.description,
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Redaktix", item: `${ORIGIN}/` },
      { "@type": "ListItem", position: 2, name: "Bank statement to Excel", item: `${ORIGIN}/bank-statement-to-excel` },
      { "@type": "ListItem", position: 3, name: page.toolLabel, item: url },
    ],
  };
  return (
    `    <script type="application/ld+json">\n${jsonLd(software)}\n    </script>\n` +
    `    <script type="application/ld+json">\n${jsonLd(faq)}\n    </script>\n` +
    `    <script type="application/ld+json">\n${jsonLd(breadcrumb)}\n    </script>`
  );
}

function renderPage(template, slug) {
  const page = PAGES[slug];
  const lang = TURKISH_STATEMENT_SLUGS.has(slug) ? "tr" : "en";
  const canonical = `${ORIGIN}${statementCleanPath(slug)}`;
  let html = template;

  html = replaceOnce(
    html,
    /<html lang="[a-z]{2}" class="dark" data-theme="dark">/,
    `<html lang="${lang}" class="dark" data-theme="dark">`,
    "html lang"
  );
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`, "title");
  html = replaceOnce(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta\n      name="description"\n      content="${escapeHtml(page.description)}"\n    />`,
    "meta description"
  );
  html = replaceOnce(
    html,
    /<link rel="canonical" href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${canonical}" />`,
    "canonical"
  );
  html = replaceOnce(
    html,
    /<meta property="og:title" content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    "og:title"
  );
  html = replaceOnce(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta\n      property="og:description"\n      content="${escapeHtml(page.description)}"\n    />`,
    "og:description"
  );
  html = replaceOnce(
    html,
    /<meta property="og:url" content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${canonical}" />`,
    "og:url"
  );
  html = replaceOnce(
    html,
    /<span class="brand-tool">[\s\S]*?<\/span>/,
    `<span class="brand-tool">${escapeHtml(page.toolLabel)}</span>`,
    "brand-tool"
  );
  html = replaceOnce(html, /<h1>[\s\S]*?<\/h1>/, `<h1>${escapeHtml(page.h1)}</h1>`, "h1");
  html = replaceOnce(
    html,
    /<p class="hero-sub">[\s\S]*?<\/p>/,
    `<p class="hero-sub">\n          ${escapeHtml(page.sub)}\n        </p>`,
    "hero-sub"
  );
  html = replaceOnce(
    html,
    /(<nav class="header-nav" aria-label="Redaktix tools">\s*<a class="header-link" href="\/">PDF Redactor<\/a>)/,
    `$1\n            <a class="header-link" href="/bank-statement-to-excel">All bank statements</a>`,
    "header nav"
  );

  const sections = `      <section class="container seo-faq" aria-labelledby="faq-title">
        <h2 id="faq-title">${escapeHtml(page.faqTitle)}</h2>
        <div class="faq-list">
${renderFaqItems(page)}
        </div>
      </section>

      <section class="container seo-related" aria-labelledby="related-title">
        <h2 id="related-title">More bank statement converters</h2>
        <ul class="related-grid">
${renderRelatedLinks(slug)}
          <li><a href="/bank-statement-to-excel">All bank statements \u2192 Excel &amp; CSV</a></li>
          <li><a href="/tools/redact-bank-statement-pdf">Redact a bank statement PDF</a></li>
          <li><a href="/verify">Verify local processing</a></li>
          <li><a href="/">PDF Redactor</a></li>
        </ul>
      </section>
`;
  html = replaceOnce(html, /(\n\s*<\/main>)/, `\n${sections}$1`, "</main>");
  // Drop the base template's own JSON-LD so each generated page ships only its
  // per-bank SoftwareApplication + FAQPage blocks (avoids duplicate/incorrect schema).
  html = html.replace(/[ \t]*<!-- template-jsonld:start[\s\S]*?<!-- template-jsonld:end -->[ \t]*\r?\n?/g, "");
  html = replaceOnce(html, /(\n\s*<\/head>)/, `\n${renderJsonLd(page, slug)}$1`, "</head>");

  return html;
}

function main() {
  const template = readFileSync(TEMPLATE_PATH, "utf8");
  mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const slug of STATEMENT_SLUGS) {
    const html = renderPage(template, slug);
    writeFileSync(resolve(OUTPUT_DIR, `${slug}.html`), html);
  }
  console.log(`Generated ${STATEMENT_SLUGS.length} bank statement pages in statements/`);
}

main();
