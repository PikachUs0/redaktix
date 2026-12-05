/**
 * statement-parser.test.js
 * Geometry-driven coverage for the PDF statement parser.
 *
 * The parser imports the browser build of pdfjs-dist, which throws on import in
 * Node.js. The legacy build is the supported Node entry point, so redirect that
 * single specifier for the test process only — production code stays untouched.
 */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";
import { PDFDocument, StandardFonts } from "pdf-lib";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "pdfjs-dist") {
      return nextResolve("pdfjs-dist/legacy/build/pdf.mjs", context);
    }
    return nextResolve(specifier, context);
  },
});

const { parseExtractedPages, parseBankStatementPdf } = await import(
  "../src/js/statement-parser.js"
);

function cell(text, x, y) {
  return { text, x, y };
}

describe("parseExtractedPages — split debit/credit layout", () => {
  it("merges wrapped descriptions and verifies the running balance", () => {
    const page = {
      pageNumber: 1,
      items: [
        // Column header row.
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Debit", 350, 700),
        cell("Credit", 450, 700),
        cell("Balance", 550, 700),
        // Opening balance.
        cell("Opening Balance", 50, 680),
        cell("$1,000.00", 550, 680),
        // Deposit.
        cell("01/05/2026", 50, 660),
        cell("Payroll Deposit", 150, 660),
        cell("$500.00", 450, 660),
        cell("$1,500.00", 550, 660),
        // Withdrawal whose description wraps onto a second line.
        cell("01/06/2026", 50, 640),
        cell("ATM Withdrawal", 150, 640),
        cell("$100.00", 350, 640),
        cell("$1,400.00", 550, 640),
        cell("Downtown Branch", 150, 620),
        // Closing balance.
        cell("Ending Balance", 50, 600),
        cell("$1,400.00", 550, 600),
      ],
    };

    const result = parseExtractedPages([page]);

    assert.equal(result.metadata.openingBalance, 1000);
    assert.equal(result.metadata.closingBalance, 1400);
    assert.equal(result.metadata.hasBalanceColumn, true);
    assert.equal(result.transactions.length, 2);

    const [deposit, withdrawal] = result.transactions;
    assert.equal(deposit.description, "Payroll Deposit");
    assert.equal(deposit.credit, 500);
    assert.equal(deposit.debit, 0);
    assert.equal(deposit.netAmount, 500);
    assert.equal(deposit.balance, 1500);
    assert.equal(deposit.balanceStatus, "verified");

    assert.equal(withdrawal.description, "ATM Withdrawal Downtown Branch");
    assert.equal(withdrawal.debit, 100);
    assert.equal(withdrawal.credit, 0);
    assert.equal(withdrawal.netAmount, -100);
    assert.equal(withdrawal.balance, 1400);
    assert.equal(withdrawal.balanceStatus, "verified");

    assert.equal(result.summary.mismatchCount, 0);
    assert.equal(result.summary.verifiedCount, 2);
    assert.equal(result.summary.reconciled, true);
  });
});

describe("parseExtractedPages — single signed amount layout", () => {
  it("classifies negatives, parenthesized debits, and CR credits", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Amount", 350, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("1,000.00", 550, 680),
        cell("01/10/2026", 50, 660),
        cell("Grocery Store", 150, 660),
        cell("-45.20", 350, 660),
        cell("954.80", 550, 660),
        cell("01/11/2026", 50, 640),
        cell("Service Fee", 150, 640),
        cell("(120.00)", 350, 640),
        cell("834.80", 550, 640),
        cell("01/12/2026", 50, 620),
        cell("Salary Deposit", 150, 620),
        cell("2500.00 CR", 350, 620),
        cell("3334.80", 550, 620),
      ],
    };

    const result = parseExtractedPages([page]);
    assert.equal(result.metadata.openingBalance, 1000);
    assert.equal(result.transactions.length, 3);

    const [negative, parenthesized, credit] = result.transactions;

    assert.equal(negative.debit, 45.2);
    assert.equal(negative.credit, 0);
    assert.equal(negative.netAmount, -45.2);
    assert.equal(negative.balance, 954.8);

    assert.equal(parenthesized.debit, 120);
    assert.equal(parenthesized.credit, 0);
    assert.equal(parenthesized.netAmount, -120);
    assert.equal(parenthesized.balance, 834.8);

    assert.equal(credit.debit, 0);
    assert.equal(credit.credit, 2500);
    assert.equal(credit.netAmount, 2500);
    assert.equal(credit.balance, 3334.8);

    assert.deepEqual(
      result.transactions.map((tx) => tx.balanceStatus),
      ["verified", "verified", "verified"],
    );
    assert.equal(result.summary.reconciled, true);
  });
});

describe("parseExtractedPages — discrepancy detection", () => {
  it("flags a bad printed balance and resyncs on the next row", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Debit", 350, 700),
        cell("Credit", 450, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("$1,000.00", 550, 680),
        cell("02/01/2026", 50, 660),
        cell("Deposit", 150, 660),
        cell("$200.00", 450, 660),
        cell("$1,200.00", 550, 660),
        cell("02/02/2026", 50, 640),
        cell("Store Purchase", 150, 640),
        cell("$100.00", 350, 640),
        // Off by -10.00: 1200 - 100 = 1100, but 1090 is printed.
        cell("$1,090.00", 550, 640),
        cell("02/03/2026", 50, 620),
        cell("Refund", 150, 620),
        cell("$50.00", 450, 620),
        // Resyncs from the printed 1090: 1090 + 50 = 1140.
        cell("$1,140.00", 550, 620),
      ],
    };

    const result = parseExtractedPages([page]);
    const [deposit, mismatch, resynced] = result.transactions;

    assert.equal(deposit.balanceStatus, "verified");
    assert.equal(deposit.discrepancy, 0);

    assert.equal(mismatch.expectedBalance, 1100);
    assert.equal(mismatch.balanceStatus, "mismatch");
    assert.equal(mismatch.discrepancy, -10);

    assert.equal(resynced.expectedBalance, 1140);
    assert.equal(resynced.balanceStatus, "verified");
    assert.equal(resynced.discrepancy, 0);

    assert.equal(result.summary.mismatchCount, 1);
    assert.equal(result.summary.verifiedCount, 2);
    assert.equal(result.summary.reconciled, false);
  });
});

describe("parseExtractedPages — multi-page continuation", () => {
  it("inherits column anchors on a headerless page and drops footers", () => {
    const pageOne = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Debit", 350, 700),
        cell("Credit", 450, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("$1,000.00", 550, 680),
        cell("03/01/2026", 50, 660),
        cell("Client Payment", 150, 660),
        cell("$250.00", 450, 660),
        cell("$1,250.00", 550, 660),
      ],
    };

    const pageTwo = {
      pageNumber: 2,
      items: [
        // No header row on this page — anchors must carry over from page 1.
        cell("03/02/2026", 50, 700),
        cell("Utility Bill", 150, 700),
        cell("$30.00", 350, 700),
        cell("$1,220.00", 550, 700),
        cell("Page 2 of 2", 250, 660),
      ],
    };

    const result = parseExtractedPages([pageOne, pageTwo]);
    assert.equal(result.metadata.pageCount, 2);
    assert.equal(result.transactions.length, 2);

    const [first, second] = result.transactions;
    assert.equal(first.pageNumber, 1);
    assert.equal(first.credit, 250);
    assert.equal(first.balanceStatus, "verified");

    assert.equal(second.pageNumber, 2);
    assert.equal(second.description, "Utility Bill");
    assert.equal(second.debit, 30);
    assert.equal(second.credit, 0);
    assert.equal(second.balance, 1220);
    assert.equal(second.balanceStatus, "verified");

    assert.ok(
      result.transactions.every((tx) => !tx.description.includes("Page 2 of 2")),
    );
    assert.equal(result.summary.reconciled, true);
  });
});

describe("parseExtractedPages — recurring page headers", () => {
  it("drops account banners and statement-period headers from descriptions", () => {
    const pageOne = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Debit", 350, 700),
        cell("Credit", 450, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("$1,000.00", 550, 680),
        cell("11/01/2026", 50, 660),
        cell("Groceries", 150, 660),
        cell("$20.00", 350, 660),
        cell("$980.00", 550, 660),
      ],
    };

    const pageTwo = {
      pageNumber: 2,
      items: [
        // Repeated page/account banner — this must never leak into a row.
        cell("Account Holder: Jane Doe | Account Number: 123456789 | Routing: 021000021", 50, 740),
        cell("Statement Period: 11/01/2026 - 11/30/2026 | Page 2 of 2", 50, 720),
        cell("11/02/2026", 50, 700),
        cell("Salary", 150, 700),
        cell("$100.00", 450, 700),
        cell("$1,080.00", 550, 700),
      ],
    };

    const result = parseExtractedPages([pageOne, pageTwo]);

    assert.equal(result.transactions.length, 2);
    const [groceries, salary] = result.transactions;

    assert.equal(groceries.description, "Groceries");
    assert.equal(salary.description, "Salary");
    assert.ok(
      result.transactions.every(
        (tx) => !/Account Holder|Statement Period|Routing/i.test(tx.description),
      ),
    );
    assert.equal(salary.credit, 100);
    assert.equal(salary.balance, 1080);
    assert.equal(salary.balanceStatus, "verified");
  });
});

describe("parseExtractedPages — section banners & pending rows", () => {
  it("keeps pending authorizations out of the previous row and flags them", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Debit", 350, 700),
        cell("Credit", 450, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("1,000.00", 550, 680),
        cell("01/05/2026", 50, 660),
        cell("Rent", 150, 660),
        cell("100.00", 350, 660),
        cell("900.00", 550, 660),
        // Section banner must not be appended to "Rent".
        cell("PENDING AUTHORIZATIONS (NOT YET POSTED TO BALANCE)", 50, 640),
        cell("01/06/2026", 50, 620),
        cell("Pending Fuel", 150, 620),
        cell("40.00", 350, 620),
        cell("ACCOUNT SUMMARY", 50, 600),
      ],
    };

    const result = parseExtractedPages([page]);

    assert.equal(result.transactions.length, 2);
    const [rent, pending] = result.transactions;

    assert.equal(rent.description, "Rent");
    assert.equal(rent.status, undefined);
    assert.equal(rent.debit, 100);
    assert.equal(rent.balance, 900);
    assert.equal(rent.balanceStatus, "verified");

    assert.equal(pending.description, "Pending Fuel");
    assert.equal(pending.status, "pending");
    assert.equal(pending.debit, 40);
    assert.equal(pending.credit, 0);
    assert.equal(pending.netAmount, -40);
    assert.equal(pending.balance, null);
    assert.equal(pending.balanceStatus, "unverified");

    assert.ok(result.transactions.every((tx) => !/PENDING AUTHORIZATIONS|ACCOUNT SUMMARY/.test(tx.description)));
    assert.equal(result.summary.totalDebit, 140);
    assert.equal(result.summary.verifiedCount, 1);
  });

  it("does not treat posted-section banners as row text", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Debit", 350, 700),
        cell("Credit", 450, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("500.00", 550, 680),
        cell("02/01/2026", 50, 660),
        cell("Deposit", 150, 660),
        cell("200.00", 450, 660),
        cell("700.00", 550, 660),
        cell("DEPOSITS AND OTHER CREDITS", 50, 640),
        cell("02/02/2026", 50, 620),
        cell("Utility Bill", 150, 620),
        cell("30.00", 350, 620),
        cell("670.00", 550, 620),
      ],
    };

    const result = parseExtractedPages([page]);
    assert.equal(result.transactions.length, 2);
    assert.equal(result.transactions[0].description, "Deposit");
    assert.equal(result.transactions[1].description, "Utility Bill");
    assert.equal(result.transactions[1].balanceStatus, "verified");
    assert.equal(result.transactions[1].status, undefined);
  });

  it("extracts explicit reference identifiers from descriptions", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Debit", 350, 700),
        cell("Credit", 450, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("1,000.00", 550, 680),
        cell("03/01/2026", 50, 660),
        cell("AWS Invoice #8842", 150, 660),
        cell("50.00", 350, 660),
        cell("950.00", 550, 660),
      ],
    };

    const result = parseExtractedPages([page]);
    assert.equal(result.transactions[0].description, "AWS Invoice #8842");
    assert.equal(result.transactions[0].reference, "8842");
  });
});

describe("parseExtractedPages — Turkish currency formatting", () => {
  it("converts Turkish thousands/decimal separators and reconciles balances", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Amount", 350, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("50.135,75 TL", 550, 680),
        cell("01.02.2026", 50, 660),
        cell("Kira Ödemesi", 150, 660),
        cell("-1.425,75 TL", 350, 660),
        cell("48.710,00 TL", 550, 660),
        cell("02.02.2026", 50, 640),
        cell("Maaş", 150, 640),
        cell("14.500,00 TL", 350, 640),
        cell("63.210,00 TL", 550, 640),
      ],
    };

    const result = parseExtractedPages([page]);
    assert.equal(result.metadata.openingBalance, 50135.75);
    assert.equal(result.transactions.length, 2);

    const [rent, salary] = result.transactions;
    assert.equal(rent.debit, 1425.75);
    assert.equal(rent.credit, 0);
    assert.equal(rent.netAmount, -1425.75);
    assert.equal(rent.balance, 48710);
    assert.equal(rent.balanceStatus, "verified");

    assert.equal(salary.credit, 14500);
    assert.equal(salary.debit, 0);
    assert.equal(salary.balance, 63210);
    assert.equal(salary.balanceStatus, "verified");

    assert.equal(result.summary.reconciled, true);
  });

  it("ignores inline FX-rate expressions and collapses duplicate TL tokens", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Amount", 350, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("48.000,00 TL", 550, 680),
        cell("01/05/2026", 50, 660),
        cell("Yurt Dışı Harcama 14,98 USD x 34,8500 TL", 150, 660),
        cell("TL", 320, 660),
        cell("-520,55 TL", 350, 660),
        cell("47.479,45 TL", 550, 660),
        cell("02/05/2026", 50, 640),
        cell("Yurt Dışı Harcama 1.120,00 USD x 35,1000 TL", 150, 640),
        cell("-1.000,00 TL", 350, 640),
        cell("46.479,45 TL", 550, 640),
      ],
    };

    const result = parseExtractedPages([page]);
    assert.equal(result.metadata.openingBalance, 48000);
    assert.equal(result.transactions.length, 2);

    const [first, second] = result.transactions;
    // The FX conversion must never become the transaction amount.
    assert.equal(first.debit, 520.55);
    assert.equal(first.credit, 0);
    assert.equal(first.balance, 47479.45);
    assert.equal(first.balanceStatus, "verified");
    assert.equal(
      first.description,
      "Yurt Dışı Harcama 14,98 USD x 34,8500 TL",
    );

    assert.equal(second.debit, 1000);
    assert.equal(second.balance, 46479.45);
    assert.equal(second.balanceStatus, "verified");

    assert.ok(result.transactions.every((tx) => !/TL\s+TL/.test(tx.description)));
  });
});

describe("parseBankStatementPdf — real in-memory PDF", () => {
  it("extracts and reconciles transactions from generated Helvetica text", async () => {
    const pdfDoc = await PDFDocument.create();
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const pdfPage = pdfDoc.addPage([612, 792]);

    // Each visual line is composed of per-column draws so pdf.js emits one text
    // item per cell, mirroring a real column-aligned statement.
    const drawRow = (y, cells) => {
      for (const [text, x] of cells) {
        pdfPage.drawText(text, { x, y, size: 10, font: helvetica });
      }
    };

    drawRow(700, [
      ["Date", 50],
      ["Description", 150],
      ["Debit", 350],
      ["Credit", 450],
      ["Balance", 550],
    ]);
    drawRow(675, [
      ["Opening Balance", 50],
      ["500.00", 550],
    ]);
    drawRow(650, [
      ["01/15/2026", 50],
      ["Coffee Shop", 150],
      ["12.50", 350],
      ["487.50", 550],
    ]);

    const bytes = await pdfDoc.save();
    const result = await parseBankStatementPdf(bytes);

    assert.equal(result.transactions.length, 1);
    const [tx] = result.transactions;
    assert.equal(tx.date, "2026-01-15");
    assert.equal(tx.description, "Coffee Shop");
    assert.equal(tx.debit, 12.5);
    assert.equal(tx.credit, 0);
    assert.equal(tx.netAmount, -12.5);
    assert.equal(tx.balance, 487.5);
    assert.equal(tx.balanceStatus, "verified");

    assert.equal(result.metadata.openingBalance, 500);
    assert.equal(result.summary.verifiedCount, 1);
    assert.equal(result.summary.mismatchCount, 0);
    assert.equal(result.summary.reconciled, true);
  });
});

describe("parseExtractedPages — negative running balance", () => {
  it("preserves leading minus signs in US-format overdraft balances", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Amount", 350, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("1,000.00", 550, 680),
        cell("01/01/2026", 50, 660),
        cell("Overdraft Fees", 150, 660),
        cell("-11,652.45", 350, 660),
        cell("-10,652.45", 550, 660),
        cell("01/02/2026", 50, 640),
        cell("Deposit", 150, 640),
        cell("1,000.00", 350, 640),
        cell("(9,652.45)", 550, 640),
      ],
    };

    const result = parseExtractedPages([page]);
    const [fees, deposit] = result.transactions;

    assert.equal(fees.debit, 11652.45);
    assert.equal(fees.balance, -10652.45);
    assert.equal(deposit.credit, 1000);
    assert.equal(deposit.balance, -9652.45);
    assert.deepEqual(
      result.transactions.map((tx) => tx.balanceStatus),
      ["verified", "verified"],
    );
    assert.equal(result.summary.reconciled, true);
  });

  it("preserves accounting parentheses in Turkish-format overdraft balances", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Amount", 350, 700),
        cell("Balance", 550, 700),
        cell("Opening Balance", 50, 680),
        cell("50.000,00 TL", 550, 680),
        cell("01.10.2026", 50, 660),
        cell("Kredi Kartı", 150, 660),
        cell("-60.652,45 TL", 350, 660),
        cell("(10.652,45)", 550, 660),
        cell("02.10.2026", 50, 640),
        cell("Maaş", 150, 640),
        cell("1.000,00 TL", 350, 640),
        cell("(9.652,45)", 550, 640),
      ],
    };

    const result = parseExtractedPages([page]);
    const [card, salary] = result.transactions;

    assert.equal(card.debit, 60652.45);
    assert.equal(card.balance, -10652.45);
    assert.equal(salary.credit, 1000);
    assert.equal(salary.balance, -9652.45);
    assert.deepEqual(
      result.transactions.map((tx) => tx.balanceStatus),
      ["verified", "verified"],
    );
  });
});

describe("parseExtractedPages — non-transaction rows", () => {
  it("captures opening/closing balances and drops carry-forward rows", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Date", 50, 700),
        cell("Description", 150, 700),
        cell("Debit", 350, 700),
        cell("Credit", 450, 700),
        cell("Balance", 550, 700),
        cell("DEVİR BAKİYESİ", 50, 680),
        cell("85.400,00 TL", 550, 680),
        cell("01.10.2026", 50, 660),
        cell("Kira", 150, 660),
        cell("1.400,00 TL", 350, 660),
        cell("84.000,00 TL", 550, 660),
        cell("NAKLİ YEKÜN", 50, 640),
        cell("84.000,00 TL", 550, 640),
        cell("02.10.2026", 50, 620),
        cell("Maaş", 150, 620),
        cell("500,00 TL", 450, 620),
        cell("84.500,00 TL", 550, 620),
        cell("DÖNEM SONU KAPANIŞ BAKİYESİ", 50, 600),
        cell("84.500,00 TL", 550, 600),
      ],
    };

    const result = parseExtractedPages([page]);

    assert.equal(result.metadata.openingBalance, 85400);
    assert.equal(result.metadata.closingBalance, 84500);
    assert.equal(result.transactions.length, 2);
    assert.equal(result.transactions[0].description, "Kira");
    assert.equal(result.transactions[1].description, "Maaş");
    assert.ok(
      result.transactions.every(
        (tx) => !/DEVİR|NAKL|KAPANIŞ/i.test(tx.description),
      ),
    );
    assert.deepEqual(
      result.transactions.map((tx) => tx.balanceStatus),
      ["verified", "verified"],
    );
  });
});

describe("parseExtractedPages — header, footer and summary isolation", () => {
  it("does not bleed statement periods, footers, banners, or summary tables", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Ekstre Dönemi: 01.10.2026 - 31.10.2026", 50, 780),
        cell("Date", 50, 760),
        cell("Description", 150, 760),
        cell("Debit", 350, 760),
        cell("Credit", 450, 760),
        cell("Balance", 550, 760),
        cell("Opening Balance", 50, 740),
        cell("1.000,00 TL", 550, 740),
        cell("01.10.2026", 50, 720),
        cell("Kira", 150, 720),
        cell("100,00 TL", 350, 720),
        cell("900,00 TL", 550, 720),
        cell("Sayfa 1 / 2", 250, 700),
        cell("BÖLÜM 2:", 50, 680),
        cell("Posting Date", 50, 660),
        cell("02.10.2026", 50, 640),
        cell("Maaş", 150, 640),
        cell("50,00 TL", 450, 640),
        cell("950,00 TL", 550, 640),
        cell("DOĞRULAMA KONTROL ÖZETİ", 50, 620),
        cell("Toplam İşlem 2", 50, 600),
        cell("Doğrulanan İşlem 2", 50, 580),
      ],
    };

    const result = parseExtractedPages([page]);

    assert.equal(result.transactions.length, 2);
    assert.equal(result.transactions[0].description, "Kira");
    assert.equal(result.transactions[1].description, "Maaş");
    assert.ok(
      result.transactions.every(
        (tx) =>
          !/Ekstre Dönemi|Sayfa|BÖLÜM|Posting Date|DOĞRULAMA/i.test(tx.description),
      ),
    );
    assert.deepEqual(
      result.transactions.map((tx) => tx.balanceStatus),
      ["verified", "verified"],
    );
  });
});

describe("parseExtractedPages — multi-currency sections", () => {
  it("resets reconciliation per currency and preserves multi-line tails", () => {
    const page = {
      pageNumber: 1,
      items: [
        cell("Ekstre Dönemi: 01.10.2026 - 31.10.2026", 50, 800),
        cell("BÖLÜM 1: VADESİZ TRY HESABI", 50, 780),
        cell("Date", 50, 760),
        cell("Description", 150, 760),
        cell("Debit", 350, 760),
        cell("Credit", 450, 760),
        cell("Balance", 550, 760),
        cell("DEVİR BAKİYESİ", 50, 740),
        cell("85.400,00 TL", 550, 740),
        cell("01.10.2026", 50, 720),
        cell("Kira Ödemesi", 150, 720),
        cell("1.400,00 TL", 350, 720),
        cell("84.000,00 TL", 550, 720),
        cell("NAKLİ YEKÜN", 50, 700),
        cell("84.000,00 TL", 550, 700),
        cell("Sayfa 1 / 2", 250, 680),
        cell("BÖLÜM 2: VADESİZ USD HESABI", 50, 660),
        cell("Date", 50, 640),
        cell("Description", 150, 640),
        cell("Debit", 350, 640),
        cell("Credit", 450, 640),
        cell("Balance", 550, 640),
        cell("OPEN-USD", 50, 620),
        cell("24.500,50", 550, 620),
        cell("02.10.2026", 50, 600),
        cell("Havale", 150, 600),
        cell("1.000,00", 450, 600),
        cell("25.500,50", 550, 600),
        cell("KKDF+BSMV:", 150, 580),
        cell("469.43 TRY", 400, 580),
        cell("03.10.2026", 50, 560),
        cell("Komisyon", 150, 560),
        cell("50,00", 350, 560),
        cell("25.450,50", 550, 560),
        cell("DOĞRULAMA KONTROL ÖZETİ", 50, 540),
        cell("Toplam İşlem 3", 50, 520),
        cell("CLOSE-USD", 50, 500),
        cell("25.450,50", 550, 500),
      ],
    };

    const result = parseExtractedPages([page]);

    assert.equal(result.transactions.length, 3);
    const [rent, transfer, fee] = result.transactions;

    assert.equal(rent.currency, "TRY");
    assert.equal(rent.balance, 84000);
    assert.equal(rent.expectedBalance, 84000);
    assert.equal(rent.balanceStatus, "verified");

    assert.equal(transfer.currency, "USD");
    assert.equal(transfer.balance, 25500.5);
    assert.equal(transfer.expectedBalance, 25500.5);
    assert.equal(transfer.balanceStatus, "verified");
    assert.equal(transfer.description, "Havale KKDF+BSMV: 469.43 TRY");

    assert.equal(fee.currency, "USD");
    assert.equal(fee.balance, 25450.5);
    assert.equal(fee.balanceStatus, "verified");

    assert.deepEqual(result.metadata.sections, [
      { currency: "TRY", openingBalance: 85400, closingBalance: null },
      { currency: "USD", openingBalance: 24500.5, closingBalance: 25450.5 },
    ]);
    assert.equal(result.summary.mismatchCount, 0);
  });
});
