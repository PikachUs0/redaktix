import { BANK_STATEMENT_PATH, STATEMENT_PATHS } from "./statement-paths.js";
import { COMPARE_PATHS } from "./compare-pages.js";

export const SITE_ORIGIN = "https://redaktix.com";

export const TOOLS = Object.freeze([
  tool({
    slug: "hide-api-key",
    lang: "en",
    title: "Hide an API key in a screenshot",
    seoTitle: "Hide an API Key in a Screenshot, 100% Locally — Redaktix",
    h1: "Hide an API key in a screenshot",
    keyword: "hide api key in screenshot",
    metaDescription:
      "Hide an API key in a screenshot without uploading it: Redaktix finds tokens and JWTs locally, you black them out, and the image never leaves the tab.",
    presetProfile: "global",
    activeDetectors: ["api_token"],
    introText: "Paste a bug report or dashboard capture and Redaktix highlights API keys, JWTs, and high-entropy secrets on this device. Ordinary log IDs stay out of the suggestion list. Nothing in the image is uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Authorization: sk_live_51H7xExampleSecret\nRequest id: req_2024_8841",
    faqList: [
      { question: "Does this page upload the screenshot?", answer: "No. OCR runs in WebAssembly in this browser. The image pixels are not placed in a network request body." },
      { question: "Will a normal request id be blacked out?", answer: "Labels such as req_ and short log identifiers are not treated as API keys. Explicit tokens and high-entropy secrets are." },
    ],
    relatedSlugs: ["hide-jwt-token", "blur-email"],
  }),
  tool({
    slug: "blur-email",
    lang: "en",
    title: "Blur an email address in a screenshot",
    seoTitle: "Blur an Email Address in a Screenshot Locally — Redaktix",
    h1: "Blur an email address in a screenshot",
    keyword: "blur email in screenshot",
    metaDescription:
      "Blur an email address in a screenshot locally. Redaktix detects addresses, lets you blur or black them out, and keeps the customer image in your browser.",
    presetProfile: "global",
    activeDetectors: ["email"],
    introText: "Drop a customer thread or admin panel and Redaktix looks for email addresses in the recognized text. You review each suggestion, then blur or black it out before you copy the image. The file stays in this tab. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "From: ada@example.com\nTicket: Please reset the staging login",
    faqList: [
      { question: "Can I blur instead of using a black bar?", answer: "Yes. Choose Blur in the editor, then use Redact on the email suggestion. The default tool is a black bar." },
      { question: "Are incomplete phrases treated as emails?", answer: "A value needs a local part and a real domain. Loose words without an @ sign are not listed as emails." },
    ],
    relatedSlugs: ["redact-phone-number", "hide-api-key"],
  }),
  tool({
    slug: "redact-phone-number",
    lang: "en",
    title: "Redact a phone number in a screenshot",
    seoTitle: "Redact a Phone Number in a Screenshot Locally — Redaktix",
    h1: "Redact a phone number in a screenshot",
    keyword: "redact phone number screenshot",
    metaDescription:
      "Redact a phone number in a screenshot on your device. Detect mobile and landline numbers, confirm each box, and export a clean image without any upload.",
    presetProfile: "global",
    activeDetectors: ["phone"],
    introText: "Use this page for support captures that show a mobile or landline number. Redaktix reads the line with local OCR, including numbers whose trunk prefix is split by a space, and waits for you to confirm the box. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Tel: +1 415 555 0136\nCallback after 16:00",
    faqList: [
      { question: "Why was a version number ignored?", answer: "IP addresses, card numbers, dates, and version strings are not treated as phone numbers." },
      { question: "Does the number get sent to a phone API?", answer: "No. Detection and redaction both finish in the browser. There is no phone lookup service." },
    ],
    relatedSlugs: ["blur-email", "hide-ip-address"],
  }),
  tool({
    slug: "hide-ip-address",
    lang: "en",
    title: "Hide an IP address in a screenshot",
    seoTitle: "Hide an IP Address in a Screenshot, No Upload — Redaktix",
    h1: "Hide an IP address in a screenshot",
    keyword: "hide ip address screenshot",
    metaDescription:
      "Hide an IP address in a screenshot before you share it. Redaktix flags IPv4 and IPv6 locally, including ports, and never uploads the server log capture.",
    presetProfile: "global",
    activeDetectors: ["ipv4", "ipv6"],
    introText: "Server logs and status pages often show internal IPv4 addresses. This tool flags those addresses, including an optional port, so you can cover them before the screenshot leaves your machine. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "upstream 10.0.4.18:8443 connected\nedge region=eu-central",
    faqList: [
      { question: "Are octets above 255 removed from the list?", answer: "Yes. A group such as 999.1.1.1 is not offered as an IP address." },
      { question: "Does this include private ranges?", answer: "Yes. Addresses in private ranges are still sensitive on a screenshot and are eligible suggestions." },
    ],
    relatedSlugs: ["hide-api-key", "redact-phone-number"],
  }),
  tool({
    slug: "redact-credit-card",
    lang: "en",
    title: "Redact a Credit Card Number — 100% Browser-Local (Zero Uploads)",
    seoTitle: "Redact a Credit Card Number in a Screenshot — 100% Browser-Local",
    h1: "Redact a credit card number in a screenshot",
    keyword: "redact credit card screenshot",
    metaDescription:
      "Redact a credit card number in a screenshot with 100% Browser-Local (Zero Uploads) processing, Permanent Burn-Out Redaction, and free up to 3 pages per file.",
    presetProfile: "global",
    activeDetectors: ["credit_card"],
    introText: "Checkout and billing captures can contain a grouped card number. Redaktix keeps a number only when it passes the Luhn check and is not a single repeated digit, then lets you cover that region locally with 100% Browser-Local (Zero Uploads) processing, Permanent Burn-Out Redaction, and free up to 3 pages per file. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Card ending 4242 4242 4242 4242\nExp 08/28",
    faqList: [
      { question: "What happens if the number fails the Luhn check?", answer: "It is dropped. A failed checksum is not shown as a card suggestion." },
      { question: "Is the card number stored after I close the tab?", answer: "No. The image and the recognized text live in this tab's memory. Closing the tab clears them." },
      { question: "Does Redaktix upload the screenshot anywhere?", answer: "No. Redaction is 100% Browser-Local (Zero Uploads): the image is read with WebAssembly OCR in this tab and never enters a network request body." },
      { question: "What is Permanent Burn-Out Redaction?", answer: "The approved card regions are flattened into fresh pixels at export, so the digits are gone from the downloaded file and cannot be selected or extracted. That is Permanent Burn-Out Redaction, not a shape drawn on top." },
      { question: "Is there a free plan?", answer: "Yes. Redaktix is Free up to 3 pages per file with a one-time lifetime option for larger documents, and there is no account to create." },
    ],
    relatedSlugs: ["blur-email", "hide-api-key"],
  }),
  tool({
    slug: "hide-jwt-token",
    lang: "en",
    title: "Hide a JWT in a screenshot",
    seoTitle: "Hide a JWT Token in a Screenshot, 100% Local — Redaktix",
    h1: "Hide a JWT in a screenshot",
    keyword: "hide jwt in screenshot",
    metaDescription:
      "Hide a JWT in a screenshot without sending the token anywhere. Redaktix matches the eyJ token format on your device so you can cover it before sharing.",
    presetProfile: "global",
    activeDetectors: ["api_token"],
    introText: "JSON Web Tokens start with eyJ and carry a session in three segments. Redaktix treats that pattern as an API token suggestion so you can hide the token without uploading the developer-tools capture. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.signature",
    faqList: [
      { question: "Why is a JWT listed as an API token?", answer: "The local detector matches the compact eyJ header.payload.signature form through the API token rules. This page prioritizes that detector and still keeps checksum ALWAYS_ON suggestions." },
      { question: "Will the token be decoded on a server?", answer: "No. The screenshot is not sent out. You can confirm that in the browser network panel using the steps on the security page." },
    ],
    relatedSlugs: ["hide-api-key", "hide-ip-address"],
  }),
  tool({
    slug: "anonymize-w2-tax-form",
    lang: "en",
    title: "Anonymize a W-2 tax form",
    seoTitle: "Anonymize a W-2 Tax Form in Your Browser — Redaktix",
    h1: "Anonymize a W-2 tax form",
    keyword: "anonymize w2 form",
    metaDescription:
      "Anonymize a W-2 tax form in your browser. Cover the employee name, address, SSN and bank fields locally, then export a clean copy for your accountant.",
    presetProfile: "global",
    activeDetectors: ["credit_card"],
    introText: "Blank out a W-2 before you send it to a lender, landlord, or accountant. Redaktix detects the employee name, address, and identifier values the form carries and lets you cover them locally. Export a clean image you can review or attach. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Form W-2 2025\nBox e: Employee name  Box f: Address",
    faqList: [
      { question: "Does this cover every box on the W-2?", answer: "You review and confirm each highlighted value. Anything Redaktix does not surface can still be covered with a manual box." },
      { question: "Where is the anonymized copy saved?", answer: "To your device only. Redaktix writes a stripped image file locally; nothing is uploaded or stored remotely." },
    ],
    seoArticle: `<h2>How to Anonymize a W-2 Tax Form</h2>
<p>A W-2 carries a full identity in a single page: an employee name, a home address, a Social Security number, wages, and withholding totals. Anonymizing a W-2 means covering those fields before the form is emailed to a lender, landlord, or accountant. Redaktix does that entirely in your browser, so the raw form is never uploaded to a document service.</p>
<ol>
<li><strong>Add the form.</strong> Drop the W-2 PDF onto the drop area above, paste a screenshot, or select a scanned image of the form.</li>
<li><strong>Run local OCR.</strong> The page is read with WebAssembly OCR on this device, producing text you can inspect without any network request.</li>
<li><strong>Confirm the sensitive boxes.</strong> Names, addresses, Social Security numbers, and payment card data are highlighted so you can approve exactly what should be hidden.</li>
<li><strong>Cover and export.</strong> Apply black bars or blur over each field and download a clean copy to attach to your application or records.</li>
</ol>
<h2>What Counts as Sensitive on a W-2</h2>
<p>Box e holds the employee name and Box f holds the mailing address. Identifiers such as the SSN, and any direct-deposit routing or account numbers printed on the stub, are the values most often targeted by identity theft. Redaktix surfaces all of them locally, so you can anonymize a W-2 without exposing the very data you are trying to protect.</p>
<h2>Why Local-First Privacy Matters</h2>
<p>The moment you upload a tax form to an online anonymizer, you are trusting that vendor's servers, staff, and data-retention policy. A local-first tool flips that model: the OCR engine and the redaction editor run on your device, so there is no server copy to leak, sell, or hand over. For tax documents that are only meant to be shared with one recipient, that is the difference between a controlled disclosure and an uncontrolled one.</p>
<p>It is also faster and works offline. Because nothing round-trips to a backend, anonymizing a W-2 is instant and keeps working on a plane, on a school network, or behind a corporate firewall that blocks document uploads.</p>
<h2>Redact Before You Share</h2>
<p>When a lender asks for "your W-2", they usually need income and employer details — not your full Social Security number. Cover the SSN and any bank numbers, then send the redacted copy. See <a href="/security/">how local processing works</a> to confirm the form never leaves your browser.</p>`,
    relatedSlugs: ["redact-ssn-from-pdf", "blur-routing-number"],
  }),
  tool({
    slug: "blur-routing-number",
    lang: "en",
    title: "Blur a bank routing number",
    seoTitle: "Blur a Bank Routing Number on Any Check — Redaktix",
    h1: "Blur a bank routing number",
    keyword: "blur routing number",
    metaDescription:
      "Blur a bank routing number on a check or deposit slip. Redaktix validates the ABA number locally and lets you blur or black it out before you share it.",
    presetProfile: "global",
    activeDetectors: ["routing_number"],
    introText: "A bank routing (ABA) number sits next to the account number on checks and deposit slips. Redaktix reads the page locally so you can blur or black out the routing line before a screenshot leaves your machine. The image is never uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Routing (ABA): 021000021\nAccount: 000123456789",
    faqList: [
      { question: "Can I blur instead of a solid black bar?", answer: "Yes. Pick Blur in the editor, then redact the routing number region. The default style is a black bar." },
      { question: "Is the routing number checked against a bank database?", answer: "No. Redaktix does not call a lookup service. You confirm each suggested region yourself." },
    ],
    seoArticle: `<h2>How to Blur a Bank Routing Number</h2>
<p>A bank routing number, also called an ABA number, is the nine-digit code at the bottom of a check and on every deposit slip. Together with an account number it is enough to set up an unauthorized transfer, which is why you should blur it before a check image or banking screenshot is posted anywhere. Redaktix finds the routing number locally and lets you blur or black it out without uploading the image.</p>
<ol>
<li><strong>Add the check or screenshot.</strong> Drop a photo of the check, a banking screenshot, or a PDF statement onto the drop area above.</li>
<li><strong>Scan locally.</strong> WebAssembly OCR reads the page in this browser and returns the digit strings it recognizes.</li>
<li><strong>Review the routing candidate.</strong> The routing-number detector validates the ABA prefix (00-12, 21-32, 61-72, 80) and the mod-10 checksum, so random nine-digit numbers are not offered.</li>
<li><strong>Blur or redact, then export.</strong> Choose the blur style for a softer look or a solid bar for hard removal, and download a clean copy.</li>
</ol>
<h2>Why a Routing Number Is Sensitive</h2>
<p>A routing number on its own identifies a financial institution, but paired with the account number printed beside it, it authorizes direct debits and ACH transfers. That is exactly the combination shown on the bottom line of a check. Blurring the routing line while leaving the rest of the check legible is a common, sensible way to share proof of payment without handing over the ability to move money.</p>
<h2>Why Local-First Privacy Matters</h2>
<p>Check images and bank statements are among the most direct paths to a drained account, so they are the last thing you should feed to an unknown web tool. A local-first redactor keeps the image in your browser: no upload, no server-side copy, and no vendor retention policy to interpret. Because the ABA validation and checksum run on your device, you also get the result instantly and offline.</p>
<p>This matters beyond convenience. When you blur a routing number for a landlord, a marketplace, or a reimbursement form, you want certainty that the original image — the one with the full account number — never touched the internet at all.</p>
<h2>Confirm Nothing Is Uploaded</h2>
<p>Open developer tools, go to the Network panel, enable "Preserve log", and repeat the blur. The check image never appears as an outbound request body; the only traffic is same-origin OCR assets. See <a href="/security/">how local processing works</a> for the full walkthrough.</p>`,
    relatedSlugs: ["anonymize-w2-tax-form", "redact-ssn-from-pdf"],
  }),
  tool({
    slug: "redact-ssn-from-pdf",
    lang: "en",
    title: "Redact SSN from a PDF — 100% Browser-Local (Zero Uploads)",
    seoTitle: "Redact SSN from a PDF — Permanent Burn-Out Redaction, Free up to 3 Pages",
    h1: "Redact SSN from a PDF",
    keyword: "redact ssn from pdf",
    metaDescription:
      "Redact an SSN from a PDF with 100% Browser-Local (Zero Uploads) processing, Permanent Burn-Out Redaction in the export, and free up to 3 pages per file.",
    presetProfile: "global",
    activeDetectors: ["ssn"],
    defaultStamp: "PII",
    sampleScenario: "ssn",
    introText: "Cover every Social Security number in a tax form, pay stub, or benefits letter without handing the file to a server. Redaktix reads the page on your device, lets you approve each SSN, then flattens a permanent PII stamp into the exported copy. 100% Local Browser Processing · 0 KB Uploaded. The result is 100% Browser-Local (Zero Uploads) Permanent Burn-Out Redaction, and it is free up to 3 pages per file. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Form W-2 Box a: 123-45-6789\nEmployee: Jane Q. Public",
    seoArticle: `<h2>Drawing a black box is not redaction</h2>
<p>Opening a PDF in Preview, Acrobat Reader, or a browser viewer and drawing a black rectangle feels like redaction, but the shape is only painted above the original content stream. The text underneath stays selectable and searchable: select-all and copy, a text-extraction tool, or a screen reader will still return the Social Security number you thought you had hidden. The file also keeps the document title, author name, and XMP metadata written when it was created, so the leak can survive even when the visible digits look covered.</p>
<h2>What a real SSN redaction has to remove</h2>
<p>A defensible redaction removes the glyphs from the output, not just their appearance, and it removes the hidden metadata that describes the document. That is why this page does not patch the PDF object tree. Each page is rendered to a canvas at full resolution, read with WebAssembly OCR on your device, and the SSN candidates are shown for confirmation. On export, the page and the stamp are flattened into fresh image pixels, so no original text layer, annotation, or XMP block is carried over.</p>
<h2>How to redact an SSN in four steps</h2>
<ol>
<li><strong>Add the document.</strong> Drop the PDF, paste a screenshot, or select a scan of the form.</li>
<li><strong>Read it locally.</strong> Local OCR highlights nine-digit candidates and labelled fields such as “SSN” or “Social Security”.</li>
<li><strong>Approve each value.</strong> The SSN detector applies the official structure rules — area not 000, 666, or 900–999, group not 00, serial not 0000.</li>
<li><strong>Export the flattened copy.</strong> The PII stamp is baked into the pixels; keep the original somewhere private.</li>
</ol>
<h2>Why local processing protects compliance</h2>
<p>A Social Security number cannot be reissued. Uploading a W-2 or 1099 to a free online redactor creates a copy in someone else's logs, backups, and analytics — exactly the exposure a privacy program exists to prevent. Here the document never enters a request body, so there is no third-party retention to audit and no new vendor to add to your processing register. That is what “100% Local Browser Processing · 0 KB Uploaded” means in practice.</p>
<h2>Verify it yourself</h2>
<p>Open DevTools → Network, enable “Preserve log”, and redact the same page again. The file bytes never appear as an outbound payload; the only traffic is same-origin OCR assets. See <a href="/security/">how local processing works</a> for the walkthrough.</p>`,
    faqList: [
      { question: "Does a black rectangle in Acrobat actually remove the SSN?", answer: "Only the built-in Redact tool that deletes content does. A drawn rectangle leaves the text layer intact and selectable. This page avoids the ambiguity by rasterizing the full page and flattening the stamp into the exported pixels." },
      { question: "Which file types can I redact?", answer: "PDF, PNG, JPEG, and WebP. Scans work because detection runs on rendered pixels instead of relying on the PDF text layer." },
      { question: "Can I change the PII stamp label?", answer: "Yes. The page preselects the PII stamp, and you can swap it for a plain black bar or a different label before export." },
      { question: "Is the redacted copy still a searchable PDF?", answer: "No. The export is built from the redacted pixels, so the original selectable text and metadata are not part of the output." },
      { question: "Does the PDF leave my device?", answer: "No. The workflow is 100% Browser-Local (Zero Uploads): OCR and redaction run in this tab and the document never enters a network request body." },
      { question: "What does Permanent Burn-Out Redaction mean here?", answer: "The approved SSN regions are flattened into fresh pixels at export, so the digits cannot be selected, copied, or extracted later. That is Permanent Burn-Out Redaction rather than a shape drawn over the text." },
      { question: "How much does it cost?", answer: "Redaktix is Free up to 3 pages per file, with a one-time lifetime option for longer documents and no account required." },
    ],
    relatedSlugs: ["hipaa-compliant-pdf-redactor", "remove-pdf-metadata-for-court", "redact-iban-from-pdf"],
  }),
  tool({
    slug: "redact-iban-from-pdf",
    lang: "en",
    title: "Redact IBAN from a PDF — Local, Private, No Upload",
    seoTitle: "Redact an IBAN from a PDF With No Upload — Redaktix",
    h1: "Redact IBAN from a PDF",
    keyword: "redact iban from pdf",
    metaDescription:
      "Redact an IBAN from a PDF with mod-97 validation on your device. Confirm each account number, apply a stamp, and export without uploading the statement.",
    presetProfile: "global",
    activeDetectors: ["iban"],
    defaultStamp: "CONFIDENTIAL",
    sampleScenario: "iban",
    introText: "Bank statements, invoices, and supplier forms carry IBANs that are enough to set up a direct debit. Redaktix validates each IBAN with the mod-97 checksum on your device, highlights it, and flattens a CONFIDENTIAL stamp into the export. 100% Local Browser Processing · 0 KB Uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Beneficiary IBAN: GB82 WEST 1234 5698 7654 32\nInvoice INV-2026-014",
    seoArticle: `<h2>Why covering an IBAN in a viewer is not enough</h2>
<p>An IBAN is long, grouped, and easy to mask visually — which is exactly why people trust a black rectangle drawn in a PDF viewer. But a rectangle is a new object layered over the original text: the IBAN remains in the content stream, so copy-paste, search, and text extraction still recover it. The document also retains its author, title, and XMP metadata, plus any embedded thumbnails generated before you masked the page.</p>
<h2>What a clean IBAN redaction looks like</h2>
<p>This tool renders each PDF page to a canvas, runs WebAssembly OCR locally, and validates candidates with the country length table and the mod-97 checksum. Grouping spaces are tolerated, so “GB82 WEST 1234 5698 7654 32” is matched the same way as an unspaced value. You confirm the match; the page is then flattened with the CONFIDENTIAL stamp baked into fresh pixels. The output has no text layer, no annotation, and no XMP block from the source file.</p>
<h2>Step by step</h2>
<ol>
<li><strong>Drop the statement or invoice.</strong> A PDF, a screenshot, or a phone photo of the page all work.</li>
<li><strong>Review the validated IBANs.</strong> A failed checksum is shown as a review item rather than silently redacted.</li>
<li><strong>Apply the stamp.</strong> Keep the CONFIDENTIAL label or switch to a solid bar over the account line.</li>
<li><strong>Export and share.</strong> Send the flattened file to the counterparty, your accountant, or a marketplace.</li>
</ol>
<h2>Why local processing matters for financial documents</h2>
<p>A statement pairs the IBAN with balances, salaries, and merchant names. Uploading it to an online “free PDF editor” creates a server-side copy governed by someone else's retention policy. Local processing keeps that copy out of existence: nothing is uploaded, so there is no vendor log, backup, or analytics event to review later. 100% Local Browser Processing · 0 KB Uploaded is the whole point.</p>
<h2>Confirm nothing leaves the tab</h2>
<p>Check the Network panel in DevTools while you repeat the redaction — the PDF bytes never appear as a request body. See <a href="/security/">how local processing works</a>.</p>`,
    faqList: [
      { question: "Does the tool validate the IBAN or just pattern-match?", answer: "Both. Candidates must match a country's length and pass the mod-97 checksum. Values that fail validation are surfaced for review instead of being auto-redacted." },
      { question: "Will it catch an IBAN split across two lines?", answer: "Yes. Cross-line OCR windows rejoin wrapped IBAN segments before validation, which matters for narrow statement columns." },
      { question: "Can I redact a scanned bank statement?", answer: "Yes. Detection runs on rendered pixels, so a scan or photo works without a selectable text layer." },
      { question: "Is the IBAN stored anywhere after export?", answer: "No. The recognized text and the redaction boxes live in tab memory and are discarded when you close or refresh the page." },
    ],
    relatedSlugs: ["gdpr-pdf-redaction-tool", "redact-ein-from-tax-documents", "blur-routing-number"],
  }),
  tool({
    slug: "hipaa-compliant-pdf-redactor",
    lang: "en",
    title: "HIPAA-Conscious PDF Redaction Tool — 100% Local, 0 Upload",
    seoTitle: "HIPAA-Conscious PDF Redaction Tool Online — Redaktix",
    h1: "HIPAA-Conscious PDF Redaction Tool",
    keyword: "hipaa pdf redaction tool",
    metaDescription:
      "Redact patient identifiers from a PDF locally. Review SSNs, card numbers and EINs, flatten a HIPAA-conscious stamp, and keep the record out of any cloud.",
    presetProfile: "global",
    activeDetectors: ["ssn", "credit-card", "ein"],
    defaultStamp: "HIPAA",
    sampleScenario: "hipaa",
    introText: "Redact patient identifiers from EOBs, referrals, and lab results without transmitting the record to a vendor. Redaktix rasterizes the page, detects SSNs, card numbers, and EINs on your device, and flattens a HIPAA stamp into the export. 100% Local Browser Processing · 0 KB Uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Patient: Jane Q. Public   MRN: 0088421\nSSN: 123-45-6789   Payer EIN: 12-3456789",
    seoArticle: `<h2>Black boxes leave PHI in the file</h2>
<p>Covering a name or member ID with a rectangle in a standard PDF viewer does not de-identify the record. The covered characters remain in the content stream, so anyone who selects the text, runs extraction, or opens the file with an accessibility tool can recover them. PDF metadata compounds the problem: the author field may hold a clinician's name, the title may contain a patient reference, and XMP history can preserve earlier versions of the document.</p>
<h2>Why flattening matters for ePHI</h2>
<p>A defensible workflow has to prove that the protected health information is gone from the artifact you share, not merely hidden behind a shape. Redaktix renders every page to a canvas at full resolution, detects SSNs, payment card numbers that pass the Luhn check, and EINs locally, and flattens the approved HIPAA stamp into fresh pixels at export. No original text objects, annotations, or XMP packets survive into the output, so what a recipient can read is exactly what you approved.</p>
<h2>Step by step</h2>
<ol>
<li><strong>Add the record.</strong> Drop the PDF, paste a scanned fax, or select a photo of the page.</li>
<li><strong>Scan on this device.</strong> WebAssembly OCR returns the text; nothing is posted to a server.</li>
<li><strong>Confirm identifiers.</strong> Review each highlighted SSN, card number, and EIN, then apply the HIPAA stamp.</li>
<li><strong>Export the flattened copy.</strong> Attach only the redacted file to the referral, claim, or portal upload.</li>
</ol>
<h2>Why local processing simplifies the review</h2>
<p>When a document is uploaded to a third-party converter, that vendor becomes a recipient of ePHI and enters your risk analysis and business-associate discussion. With local processing the record never leaves the workstation browser, so there is no transmission to authorize, no vendor retention schedule to reconcile, and no additional copy to track. This page explains the mechanics of redaction and is not legal advice; your covered entity's policies still govern which fields must be removed.</p>
<h2>Verify the zero-upload claim</h2>
<p>In DevTools → Network, enable “Preserve log” and repeat the export. The document never appears as a request body. See <a href="/security/">how local processing works</a>.</p>`,
    faqList: [
      { question: "Does Redaktix become a business associate if I use it?", answer: "The file is processed in your browser and is not transmitted to Redaktix, so there is no document handoff to a vendor. Confirm the specifics with your compliance officer for your own workflow." },
      { question: "Does covering a patient name de-identify the record?", answer: "No. Names, dates, and identifiers must actually be removed. A drawn rectangle leaves the text selectable, which is why this tool flattens the page into pixels." },
      { question: "Which identifiers are detected?", answer: "The HIPAA preset prioritizes SSNs, Luhn-valid card numbers, and EINs, and always keeps checksum detectors such as IBAN active so related financial identifiers are surfaced too." },
      { question: "Can I redact a scanned fax or lab printout?", answer: "Yes. Detection runs on the rendered page, so an image-only scan works without any PDF text layer." },
    ],
    relatedSlugs: ["redact-ssn-from-pdf", "redact-ein-from-tax-documents", "remove-pdf-metadata-for-court"],
  }),
  tool({
    slug: "remove-pdf-metadata-for-court",
    lang: "en",
    title: "Remove PDF Metadata for Court Filing — Local & Private",
    seoTitle: "Remove PDF Metadata Before Court Filing — Redaktix",
    h1: "Remove PDF Metadata for Court Filing",
    keyword: "remove pdf metadata for court",
    metaDescription:
      "Remove PDF metadata and redact exhibits for court filing in your browser. Strip author, timestamps and XMP by flattening pages, with nothing uploaded.",
    presetProfile: "global",
    activeDetectors: ["ssn", "iban", "credit-card", "routing", "ein"],
    defaultStamp: "PRIVILEGED",
    sampleScenario: "court",
    introText: "Exhibits leak more than the words on the page: author names, firm paths, creation timestamps, and XMP history travel inside the PDF. Redaktix rebuilds the page from pixels, strips that metadata, and flattens a PRIVILEGED stamp locally. 100% Local Browser Processing · 0 KB Uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "EXHIBIT A — Settlement statement\nAuthor: j.smith (Partner)  Created: 2026-03-14 09:12",
    seoArticle: `<h2>Metadata is part of the exhibit</h2>
<p>When a PDF is filed or produced, the visible page is only half the document. The file also carries an author name, the software that created it, creation and modification timestamps, sometimes the original local file path, embedded thumbnails, and an XMP packet that can preserve editing history. Redacting a paragraph with a black rectangle in a standard viewer leaves both the covered text and all of that metadata in place — a combination that has embarrassed more than one filing.</p>
<h2>What a clean court-ready redaction removes</h2>
<p>Two things have to disappear: the covered characters and the descriptive metadata. Redaktix does not edit the original PDF structure. It renders each page to a canvas, reads the pixels locally with WebAssembly OCR, and lets you confirm Social Security numbers, IBANs, card numbers, routing numbers, and EINs. At export the page is flattened together with the PRIVILEGED stamp into a brand-new image, so the document information dictionary and XMP packet from the source file are not carried forward.</p>
<h2>Step by step</h2>
<ol>
<li><strong>Add the exhibit.</strong> Drop the PDF, paste a screenshot, or scan the printed page.</li>
<li><strong>Screen the identifiers.</strong> Review the highlighted financial and identity values on this device.</li>
<li><strong>Apply the privilege stamp.</strong> Keep the PRIVILEGED label or replace it with a plain black bar.</li>
<li><strong>Export, then check it.</strong> Open the output's file properties and confirm the author and title fields no longer identify the source.</li>
</ol>
<h2>Why local processing suits privileged material</h2>
<p>Uploading an unfiled draft to a cloud converter hands a third party a copy of privileged work product and creates retention you cannot control. Local processing avoids that transmission entirely: the document stays in tab memory, the OCR engine runs on the same machine, and only the flattened export is written to disk. That is 100% Local Browser Processing · 0 KB Uploaded.</p>
<h2>Verify it yourself</h2>
<p>Use DevTools → Network with “Preserve log”, repeat the export, and confirm the file bytes never appear as an outbound request. See <a href="/security/">how local processing works</a>.</p>`,
    faqList: [
      { question: "Does a black rectangle also remove metadata?", answer: "No. A rectangle is drawn on top of the page and leaves both the text layer and the document metadata untouched. Flattening into fresh pixels is what removes them from the exported file." },
      { question: "What metadata is stripped from the export?", answer: "Because the output is rebuilt from redacted pixels, the original author, creator, title, creation and modification timestamps, embedded thumbnails, and XMP history are not carried into it." },
      { question: "Will the exhibit still look the same?", answer: "Yes. The page is rasterized at full resolution and the redaction boxes are applied before export, so the visible layout is preserved." },
      { question: "Can I redact a scanned exhibit?", answer: "Yes. Detection runs on rendered pixels, so scans and photos work even though they have no text layer." },
    ],
    relatedSlugs: ["redact-ssn-from-pdf", "hipaa-compliant-pdf-redactor", "redact-iban-from-pdf"],
  }),
  tool({
    slug: "redact-ein-from-tax-documents",
    lang: "en",
    title: "Redact EIN from Tax Documents — 100% Local",
    h1: "Redact EIN from Tax Documents",
    keyword: "redact ein from tax documents",
    metaDescription:
      "Redact an EIN from W-9s, 1099s and payroll PDFs locally. Confirm the employer ID, SSN and routing lines, then export a flattened copy with no upload.",
    presetProfile: "global",
    activeDetectors: ["ein", "ssn", "routing"],
    defaultStamp: "CONFIDENTIAL",
    sampleScenario: "ein",
    introText: "W-9s, 1099s, and payroll exports expose an Employer Identification Number alongside SSNs and bank routing lines. Redaktix flags each value on your device and flattens a CONFIDENTIAL stamp into the copy you send. 100% Local Browser Processing · 0 KB Uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Employer EIN: 12-3456789\nRouting (ABA): 021000021  Account: 000123456789",
    seoArticle: `<h2>The EIN is small, but it is not public</h2>
<p>An Employer Identification Number looks harmless next to a Social Security number, which is why it is often left visible on a W-9 sent to a new client or a 1099 emailed to a contractor. But an EIN plus a business name and address is enough to file fraudulent returns, open accounts, or impersonate the entity. On the same page you will usually find an SSN and a direct-deposit routing and account number, so the whole document deserves the same care.</p>
<h2>Why masking in a viewer fails</h2>
<p>A rectangle drawn in a standard PDF viewer sits above the original text. The EIN is still selectable and extractable, and the file keeps its author, title, and XMP metadata — often including the preparer's name and the original filename. Redact it properly or not at all.</p>
<h2>How this page handles a tax document</h2>
<p>Each page is rendered to a canvas and read with WebAssembly OCR on your device. The EIN detector uses the labelled 12-3456789 form and the IRS structure rules, while the SSN and routing detectors surface the companion identifiers. You confirm what should be covered, then the CONFIDENTIAL stamp is flattened into fresh pixels at export. The output contains no selectable text, no annotations, and none of the source file's metadata.</p>
<ol>
<li><strong>Drop the W-9, 1099, or payroll PDF.</strong> A scan or phone photo works too.</li>
<li><strong>Review the candidates.</strong> Approve the EIN, SSN, and routing values you need to hide.</li>
<li><strong>Apply the stamp.</strong> Keep CONFIDENTIAL or use a solid black bar.</li>
<li><strong>Send the flattened copy.</strong> Share only what the recipient actually needs.</li>
</ol>
<h2>Why local processing fits tax workflows</h2>
<p>Tax documents are shared under deadlines, which pushes people toward whatever free converter is fastest. That converter receives a copy of the form and decides how long to keep it. Local processing removes that decision: the file never leaves the browser, the validation runs on your machine, and the export is the only artifact that travels. 100% Local Browser Processing · 0 KB Uploaded.</p>
<h2>Verify it</h2>
<p>Watch the Network panel while you repeat the export; the document never appears as a request body. See <a href="/security/">how local processing works</a>.</p>`,
    faqList: [
      { question: "Is an EIN as sensitive as an SSN?", answer: "It is less restricted but still enables impersonation and fraudulent filings when paired with a business name and address. Treat it as confidential on any document you forward." },
      { question: "How does the EIN detector avoid flagging SSNs?", answer: "The two formats share a nine-digit shape, so the detector relies on labels such as “EIN” or “Employer ID” plus the IRS prefix rules, and the SSN detector handles the rest of the page." },
      { question: "Can I redact a W-9 before sending it to a client?", answer: "Yes. Drop the W-9, approve the EIN and any SSN or bank line, and export the flattened copy. The recipient receives an image without the underlying text." },
      { question: "Does it catch routing numbers on a 1099?", answer: "Yes. Routing numbers are validated by ABA prefix and checksum, so a direct-deposit block is surfaced along with the EIN." },
    ],
    relatedSlugs: ["hipaa-compliant-pdf-redactor", "redact-ssn-from-pdf", "blur-routing-number"],
  }),
  tool({
    slug: "gdpr-pdf-redaction-tool",
    lang: "en",
    title: "GDPR PDF Redaction Tool — Local, 0 KB Uploaded",
    h1: "GDPR PDF Redaction Tool",
    keyword: "gdpr pdf redaction tool",
    metaDescription:
      "Redact personal data from PDFs for GDPR requests in your browser. Detect IBANs, card numbers and SSNs locally, flatten a GDPR stamp, and upload nothing.",
    presetProfile: "global",
    activeDetectors: ["iban", "credit-card", "ssn"],
    defaultStamp: "GDPR",
    sampleScenario: "iban",
    introText: "Answer DSARs, share HR files, and release invoices without shipping personal data to a converter. Redaktix detects IBANs, card numbers, and SSNs in the browser and flattens a GDPR stamp into the export. 100% Local Browser Processing · 0 KB Uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Data subject: Jane Q. Public\nIBAN: GB82 WEST 1234 5698 7654 32",
    seoArticle: `<h2>Redaction is a data-protection control</h2>
<p>Under the GDPR, personal data must be adequate, relevant, and limited to what is necessary, and it must be protected against unauthorised disclosure. A “redacted” PDF that still contains the original text layer fails that test: the covered IBAN or card number remains selectable, searchable, and recoverable with a text extractor. Metadata adds another layer — author, title, and XMP history can identify the data subject or the employee who prepared the file long after the visible page was masked.</p>
<h2>Why flattening, not patching, is the safer default</h2>
<p>Instead of editing the PDF object tree, this tool renders each page to a canvas and reads it with WebAssembly OCR locally. IBANs are validated with the mod-97 checksum, card numbers by the Luhn check, and SSNs by their structure rules. Once you confirm the boxes, the page and the GDPR stamp are flattened into fresh pixels at export. The resulting file has no original text objects, annotations, or XMP packet, so a recipient can only read what you deliberately left visible.</p>
<h2>Typical uses</h2>
<ol>
<li><strong>DSAR responses.</strong> Remove third-party data before releasing a record to the requester.</li>
<li><strong>HR and payroll files.</strong> Share proof of employment without exposing bank details.</li>
<li><strong>Invoices and statements.</strong> Send a payment confirmation with the IBAN and card line covered.</li>
<li><strong>Vendor due diligence.</strong> Exchange redacted contracts and onboarding forms.</li>
</ol>
<h2>Why local processing simplifies accountability</h2>
<p>Uploading personal data to an online redactor creates a new processing activity and a new recipient to document. When the file never leaves the browser, there is no transmission to record, no third-party retention period to track, and no additional copy to erase on request. That is 100% Local Browser Processing · 0 KB Uploaded. This page explains the technical mechanics and is not legal advice; your controller or DPO decides which fields must be removed.</p>
<h2>Verify it yourself</h2>
<p>Open DevTools → Network with “Preserve log”, repeat the export, and confirm the file never appears as a request body. See <a href="/security/">how local processing works</a>.</p>`,
    faqList: [
      { question: "Does using this tool create a data processing agreement?", answer: "The document is processed in your browser and is not transmitted to Redaktix, so there is no upload to a processor. Confirm the treatment of any export with your DPO." },
      { question: "Is a black box enough under GDPR?", answer: "No. A drawn rectangle leaves the original text selectable and the metadata intact. Export here rebuilds the page from redacted pixels, removing both." },
      { question: "Which personal identifiers are detected?", answer: "The GDPR preset prioritizes IBANs, Luhn-valid card numbers, and SSNs; checksum detectors such as IBAN remain always-on so related financial data is surfaced." },
      { question: "Can I use it for a DSAR response?", answer: "Yes. Redact third-party names and identifiers, then export the flattened copy that you release to the data subject." },
    ],
    relatedSlugs: ["redact-iban-from-pdf", "redact-ssn-from-pdf", "remove-pdf-metadata-for-court"],
  }),
  tool({
    slug: "kvkk-uyumlu-pdf-karartma",
    lang: "tr",
    title: "KVKK Uyumlu PDF Karartma — TCKN & IBAN Gizleme",
    h1: "KVKK Uyumlu PDF Belge Karartma",
    keyword: "kvkk uyumlu pdf karartma",
    metaDescription:
      "KVKK kapsamında TCKN ve IBAN içeren PDF'leri tarayıcınızda karartın. Redaktix checksum ile doğrular, KVKK damgasını kalıcı işler ve dosyayı yüklemez.",
    presetProfile: "global",
    activeDetectors: ["tckn", "iban"],
    defaultStamp: "KVKK",
    sampleScenario: "iban",
    introText: "KVKK kapsamındaki kişisel verileri belgeden sunucuya göndermeden karartın. Redaktix sayfayı bu tarayıcıda okur, TCKN ve IBAN'ı checksum ile doğrular, onayladığınız alanları KVKK damgasıyla kalıcı olarak kapatır. %100 Yerel İşleme · 0 KB Yükleme. Her zaman açık tarama ayrıca kart numarası, IBAN, TCKN ve VKN'yi yakalar (it also catches card numbers, IBAN, TCKN and VKN).",
    exampleCodeOrImage: "TCKN: 10000000146\nIBAN: TR33 0006 1005 1978 6457 8413 26",
    seoArticle: `<h2>KVKK kapsamında PDF karartma neden önemli?</h2>
<p>6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında TCKN, IBAN, kart numarası ve iletişim bilgileri kişisel veri sayılır. Belgeyi çevrim içi bir “ücretsiz PDF düzenleyici”ye yüklemek, veriyi üçüncü bir tarafın sunucusuna kopyalamak anlamına gelir. Redaktix sayfayı tarayıcıda yeniden pikselleştirir, WebAssembly OCR ile cihazınızda okur ve onayladığınız alanları KVKK damgasıyla kalıcı olarak kapatır; dosya hiç yüklenmez.</p>
<h2>Dört adımda KVKK uyumlu karartma</h2>
<ol>
<li><strong>Belgeyi ekleyin.</strong> PDF, taranmış görüntü veya telefon fotoğrafını bırakın.</li>
<li><strong>Cihazda tarayın.</strong> OCR bu tarayıcıda çalışır; hiçbir metin sunucuya gönderilmez.</li>
<li><strong>Verileri onaylayın.</strong> TCKN 11 haneli checksum ile, IBAN mod-97 ile doğrulanır; geçersiz değerler inceleme olarak işaretlenir.</li>
<li><strong>Dışa aktarın.</strong> KVKK damgası piksel katmanına işlenir; paylaşacağınız kopyada seçilebilir metin kalmaz.</li>
</ol>
<h2>Kutuyu boyamak karartma değildir</h2>
<p>PDF görüntüleyicide çizilen siyah dikdörtgen, metnin üzerine eklenen ayrı bir nesnedir; alttaki TCKN veya IBAN hâlâ kopyalanabilir ve aranabilir. Bu araç sayfayı yeniden pikselleştirerek orijinal metin katmanını ve XMP üst verisini çıktıdan çıkarır.</p>
<h2>Yerel işlemenin avantajı</h2>
<p>Belge hiçbir zaman istek gövdesine girmediği için üçüncü taraf saklama süresi, yedek veya analitik kaydı oluşmaz. %100 Yerel İşleme · 0 KB Yükleme bunu ifade eder. Bu sayfa teknik bilgi verir; hukuki görüş değildir.</p>`,
    faqList: [
      { question: "PDF'i görüntüleyicide karartmak yeterli mi?", answer: "Hayır. Çizilen dikdörtgen yalnızca görüntünün üzerine eklenir; alttaki TCKN veya IBAN seçilebilir ve kopyalanabilir kalır. Bu araç sayfayı piksele dönüştürerek metin katmanını çıkarır." },
      { question: "Hangi kişisel veriler algılanır?", answer: "Öncelikle TCKN ve IBAN; ayrıca kart numarası, e-posta ve telefon gibi alanlar taranır. TCKN ve IBAN checksum ile doğrulanır, geçersiz değerler otomatik karartılmaz." },
      { question: "Taranmış ekstre veya fotoğrafta çalışır mı?", answer: "Evet. Algılama metin katmanı yerine işlenen piksellerde çalıştığı için taranmış PDF, PNG veya telefon fotoğrafı ile de kullanılabilir." },
      { question: "Belgem bir sunucuya yükleniyor mu?", answer: "Hayır. Yükleme uç noktası yoktur; OCR ve karartma bu sekmede yapılır. Sekme kapatıldığında tanınan metin ve kutular silinir." },
    ],
    relatedSlugs: ["redact-bank-statement-pdf", "redact-iban-from-pdf", "redact-ssn-from-pdf"],
  }),
  tool({
    slug: "redact-bank-statement-pdf",
    lang: "en",
    title: "Redact a Bank Statement PDF — 100% Browser-Local (Zero Uploads)",
    h1: "Redact a Bank Statement PDF Before Sharing",
    seoTitle: "Redact a Bank Statement PDF Before Sharing — Permanent Burn-Out Redaction",
    keyword: "redact bank statement pdf",
    metaDescription:
      "Redact a bank statement PDF before sharing with 100% Browser-Local (Zero Uploads) processing, Permanent Burn-Out Redaction, and free up to 3 pages per file.",
    presetProfile: "global",
    activeDetectors: ["iban", "credit-card", "routing"],
    defaultStamp: "CONFIDENTIAL",
    sampleScenario: "iban",
    introText: "Your accountant needs the transactions, not your full account access. Redaktix reads the statement PDF in this tab, validates IBANs, card numbers and routing lines, and flattens a CONFIDENTIAL stamp into the copy you send. 100% Local Browser Processing · 0 KB Uploaded. That is 100% Browser-Local (Zero Uploads) Permanent Burn-Out Redaction, and it is free up to 3 pages per file. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "IBAN: GB82 WEST 1234 5698 7654 32\nRouting (ABA): 021000021  Account: 000123456789",
    seoArticle: `<h2>Why a bank statement needs redaction before sharing</h2>
<p>A statement carries far more than the rows your accountant needs: the full account and IBAN, card numbers, direct-debit details, and often a running balance. Sending the untouched PDF by email exposes enough information to set up a transfer or a fraudulent debit. Redacting the statement first keeps the transaction history useful while removing the data that grants account access.</p>
<h2>Covering a line in a PDF viewer is not redaction</h2>
<p>A black rectangle drawn in Preview, Acrobat, or a browser viewer is painted over the original text, which remains selectable, searchable, and extractable. The file also keeps its author, title, and XMP metadata. This tool avoids that gap: each page is rendered to a canvas, read with WebAssembly OCR on your device, and the page plus the CONFIDENTIAL stamp are flattened into fresh pixels at export.</p>
<h2>Step by step</h2>
<ol>
<li><strong>Drop the statement.</strong> A PDF exported from online banking, a scan, or a phone photo all work.</li>
<li><strong>Scan locally.</strong> The IBAN detector applies the country length table and mod-97 checksum; card numbers are checked with Luhn; routing numbers with the ABA prefix and checksum.</li>
<li><strong>Confirm what to hide.</strong> Approve the account, card, and routing values your accountant does not need.</li>
<li><strong>Export the flattened copy.</strong> Send only that file, and keep the original somewhere private.</li>
</ol>
<h2>Why local processing matters for financial data</h2>
<p>Uploading a statement to an online “free PDF redactor” creates a server-side copy governed by someone else's retention policy. Local processing keeps that copy out of existence: the document never enters a request body, so there is no vendor log, backup, or analytics event to audit. That is what 100% Local Browser Processing · 0 KB Uploaded means.</p>
<h2>Verify it yourself</h2>
<p>Need the transactions as a spreadsheet instead of a redacted image? The <a href="/bank-statement-to-excel">bank statement to Excel converter</a> parses the same PDF into rows entirely in your browser.</p>
<p>Open DevTools → Network, enable “Preserve log”, and export the same statement again. The file bytes never appear as an outbound payload; the only traffic is same-origin OCR assets. See <a href="/security/">how local processing works</a>.</p>`,
    faqList: [
      { question: "What should I redact before sending a statement to my accountant?", answer: "Keep the transaction rows, dates, and amounts, and cover the full account number, card numbers, IBAN if it is not needed for reconciliation, and any direct-debit details. The reconciliation totals are enough for most bookkeeping." },
      { question: "Does a black box remove the account number?", answer: "Not in a normal PDF viewer — the text stays selectable underneath. This tool flattens the redacted page into pixels, so the hidden values are not recoverable from the exported file." },
      { question: "Can I redact a scanned or photo statement?", answer: "Yes. Detection runs on rendered pixels, so an image-only scan or phone photo works without a PDF text layer." },
      { question: "Is the statement uploaded anywhere?", answer: "No. There is no upload endpoint. The PDF and recognized text stay in this tab's memory and are discarded when you close or refresh the page." },
      { question: "Is the redaction really 100% browser-local with zero uploads?", answer: "Yes. The statement is rendered and read with WebAssembly OCR in this tab. 100% Browser-Local (Zero Uploads) means the file never enters a network request body, so no server keeps a copy." },
      { question: "What is Permanent Burn-Out Redaction on a statement?", answer: "Approved regions are flattened into fresh pixels at export, so the account and card digits are removed rather than covered. Permanent Burn-Out Redaction leaves nothing selectable or extractable in the shared file." },
      { question: "How much can I redact for free?", answer: "Redaktix is Free up to 3 pages per file, with a one-time lifetime option for longer statements and no account required." },
      { question: "Can I convert the same statement to a spreadsheet?", answer: "Yes. Use the bank statement to Excel converter at /bank-statement-to-excel to turn the same PDF into rows entirely in your browser." },
    ],
    relatedSlugs: ["redact-iban-from-pdf", "blur-routing-number", "remove-pdf-metadata-for-court"],
  }),
  tool({
    slug: "docuclipper-alternative",
    lang: "en",
    title: "DocuClipper Alternative – 100% Client-Side Bank Statement Converter, Zero Cloud Upload",
    seoTitle: "Free DocuClipper Alternative for Statements — Redaktix",
    h1: "DocuClipper Alternative — 100% Client-Side Bank Statement Converter",
    keyword: "docuclipper alternative",
    metaDescription:
      "An honest DocuClipper alternative: Redaktix converts bank statement PDFs to Excel or CSV in your browser, with zero cloud upload and no account required.",
    presetProfile: "global",
    activeDetectors: ["iban", "credit-card", "routing"],
    defaultStamp: "CONFIDENTIAL",
    sampleScenario: "iban",
    introText: "DocuClipper is a cloud service that uploads a bank statement before converting it. Redaktix is a free alternative that reads the PDF in this browser: nothing is uploaded, no account is created, and the statement stays on your device. 100% Local Browser Processing · 0 KB Uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Chase Checking — period 01/01/2026 to 01/31/2026\nBeginning balance 4,210.55   Ending balance 3,980.10",
    seoArticle: `<h2>What DocuClipper does well</h2>
<p>DocuClipper is a mature bank statement converter. It handles a wide range of bank formats, saves templates for recurring statements, and produces exports that bookkeepers can import. For a firm processing hundreds of statements a month with a support team behind it, that is a reasonable product. The honest difference is how it works: statements are uploaded to DocuClipper's cloud, converted on their servers, and stored in an account you sign in to.</p>
<h2>Where a client-side alternative fits</h2>
<p>If your job is a handful of statements a month — a mortgage application, a tax return, a single client — the cloud round trip is more exposure than you need. Redaktix parses the PDF in the browser tab you already have open. There is no account, no upload endpoint, and no server-side copy of the account number or balance. You download the Excel or CSV file and close the tab; nothing was stored on anyone else's disk.</p>
<h2>An honest comparison</h2>
<p>DocuClipper has broader format coverage and account workflows than a free browser tool, and it is the safer choice if you need batch automation with review queues. Redaktix trades that breadth for a zero-upload model: fewer integrations, but the statement itself never leaves your machine. If your priority is keeping bank data local, that trade is worth it; if you need enterprise-scale throughput, a paid cloud service is the better fit. This page is not affiliated with DocuClipper.</p>
<h2>Try the local workflow</h2>
<p>Drop a statement PDF on the <a href="/bank-statement-to-excel.html">bank statement to Excel converter</a> and compare the result yourself. If you also need to hide account lines before sharing the PDF, use the <a href="/tools/redact-bank-statement-pdf/">bank statement redaction tool</a>.</p>`,
    faqList: [
      { question: "Is this really free and without an account?", answer: "Yes. There is no signup, no trial limit, and no upload. The converter runs in the browser, so there is nothing to authenticate against." },
      { question: "How is Redaktix different from DocuClipper?", answer: "DocuClipper converts on its servers and stores files in your account. Redaktix never uploads the statement: parsing and export happen in the tab, so there is no cloud copy to retain or delete." },
      { question: "Does it support as many banks as DocuClipper?", answer: "It reads any PDF with dated transaction lines, but DocuClipper offers more saved templates and batch automation. Choose based on whether zero upload or broad automation matters more to you." },
      { question: "Are the exported files compatible with accounting software?", answer: "The Excel and CSV exports use standard date, description, and amount columns that import into common bookkeeping tools, the same as most converters." },
    ],
    relatedSlugs: ["redact-bank-statement-pdf", "moneythumb-alternative"],
  }),
  tool({
    slug: "moneythumb-alternative",
    lang: "en",
    title: "MoneyThumb Alternative – Browser-Only PDF Bank Statement to Excel & CSV",
    seoTitle: "MoneyThumb Alternative: Local PDF Statements — Redaktix",
    h1: "MoneyThumb Alternative — Browser-Only Bank Statement to Excel & CSV",
    keyword: "moneythumb alternative",
    metaDescription:
      "A MoneyThumb alternative that runs only in your browser. Redaktix turns PDF bank statements into Excel or CSV without uploading your file anywhere.",
    presetProfile: "global",
    activeDetectors: ["iban", "routing", "credit-card"],
    defaultStamp: "CONFIDENTIAL",
    sampleScenario: "iban",
    introText: "MoneyThumb is a desktop and cloud suite for statement conversion and financial analysis. Redaktix is a lighter alternative that runs in the browser tab: drop a PDF, review the transactions, and export Excel or CSV without installing software or uploading the file. 100% Local Browser Processing · 0 KB Uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Wells Fargo Savings — period 02/01/2026 to 02/28/2026\nTotal credits 2,400.00   Total debits 1,955.30",
    seoArticle: `<h2>What MoneyThumb offers</h2>
<p>MoneyThumb sells a family of tools for converting bank statements and analysing financial documents, including desktop software and a cloud service. Those products bundle features beyond conversion — analysis, fraud checks, and integrations — and they can be a good fit for a lender or accounting department that needs them. Understanding the comparison is the point of this page, not dismissing a capable product.</p>
<h2>Why choose a browser-only converter</h2>
<p>The core job is simple: turn dated transaction lines in a PDF into a spreadsheet. If that is all you need, a native or cloud suite is a lot to install or upload. Redaktix does the conversion inside the browser you already use. The PDF is read locally, the rows are reconciled against the statement's opening and closing balance, and the Excel or CSV export is written straight to your downloads. No installer, no account, no upload.</p>
<h2>An honest comparison</h2>
<p>MoneyThumb is stronger for institutional workflows that need document analysis and dedicated support, and its desktop versions work offline by design. Redaktix covers the conversion task and keeps the data local in a browser, which is simpler but narrower. If you need a full financial suite, a paid product may be worth it; if you need a private, one-off conversion, a browser tool is enough. This page is not affiliated with MoneyThumb.</p>
<h2>Try it</h2>
<p>Use the <a href="/bank-statement-to-excel.html">PDF bank statement to Excel converter</a> and export the same file you would send to MoneyThumb. To cover account numbers before sharing the PDF itself, see the <a href="/tools/redact-bank-statement-pdf/">statement redaction tool</a>.</p>`,
    faqList: [
      { question: "Do I need to install anything?", answer: "No. Redaktix is a web app that runs in a modern browser. There is no desktop installer and no account to create." },
      { question: "How does this compare with MoneyThumb?", answer: "MoneyThumb offers broader financial analysis and desktop tools. Redaktix focuses on the conversion itself and never uploads the statement, so bank data stays on your device." },
      { question: "Can I get both Excel and CSV?", answer: "Yes. Parse once and export an .xlsx workbook for analysis or a CSV for an accounting import; both come from the same parsed transactions." },
      { question: "Is my bank statement uploaded anywhere?", answer: "No. There is no upload endpoint. The PDF and the parsed rows stay in tab memory and are discarded when you close or refresh the page." },
    ],
    relatedSlugs: ["redact-bank-statement-pdf", "docuclipper-alternative"],
  }),
  tool({
    slug: "adobe-acrobat-redaction-alternative",
    lang: "en",
    title: "Adobe Acrobat Redaction Alternative in Browser – Permanent 300 DPI Flattening",
    seoTitle: "Acrobat Redaction Alternative in Your Browser — Redaktix",
    h1: "Adobe Acrobat Redaction Alternative — Permanent 300 DPI Flattening",
    keyword: "adobe acrobat redaction alternative",
    metaDescription:
      "An Adobe Acrobat redaction alternative in your browser. Flatten redactions at 300 DPI into pixels, remove metadata permanently, and never upload the PDF.",
    presetProfile: "global",
    activeDetectors: ["ssn", "iban", "credit-card"],
    defaultStamp: "REDACTED",
    sampleScenario: "ssn",
    introText: "Adobe Acrobat's Redact tool works, but it requires a paid subscription and moves the document through Adobe's software. Redaktix is a browser alternative: it rasterizes each page, detects identifiers locally, and flattens a permanent redaction into the exported pixels without uploading the file. 100% Local Browser Processing · 0 KB Uploaded. It also catches card numbers, IBAN, TCKN and VKN.",
    exampleCodeOrImage: "Benefits letter — page 1 of 2\nSSN: 123-45-6789   Member ID: 0088421",
    seoArticle: `<h2>What real redaction means</h2>
<p>A redaction is only real when the underlying text is gone. Drawing a black rectangle with the markup tools in a viewer leaves the characters in the content stream, still selectable and searchable. Acrobat's built-in Redact tool does remove content properly, which is why it is the reference point — but it sits behind a paid subscription and runs inside Adobe's desktop software.</p>
<h2>How the browser alternative flattens</h2>
<p>Redaktix takes a different route to the same goal. Each PDF page is rendered to a canvas at high resolution, read with WebAssembly OCR on your device, and the detected identifiers are shown for confirmation. On export, the page and the redaction stamp are flattened into fresh image pixels. The output carries no original text layer, no annotations, and none of the source file's metadata. Because the result is a flattened image, it should be exported at a sufficient resolution — 300 DPI-equivalent — so the page stays legible when printed.</p>
<h2>An honest comparison</h2>
<p>Acrobat keeps the document as a vector PDF and has a deeper toolkit for editing and preflight. Redaktix outputs a flattened page, which is what you want for a redacted copy but not for a document you still need to edit. Acrobat requires a subscription; Redaktix is free and runs in the browser. If you need to keep editing the file after redaction, use Acrobat; if you need a permanent, flattened redaction without uploading, a browser tool is the simpler path. This page is not affiliated with Adobe.</p>
<h2>Try it</h2>
<p>Open the <a href="/tools/redact-ssn-from-pdf/">SSN redaction tool</a> to flatten a redaction in your browser, or read <a href="/security/">how local processing works</a> to confirm the file is never uploaded.</p>`,
    faqList: [
      { question: "Is a drawn black box the same as Acrobat's Redact tool?", answer: "No. A drawn rectangle leaves the text selectable underneath. Acrobat's Redact tool deletes the content. This browser tool flattens the page into pixels so the hidden values are not recoverable." },
      { question: "Does the export keep the PDF text layer?", answer: "No. The output is built from redacted pixels, so the original selectable text, annotations, and metadata are not part of the exported file." },
      { question: "Do I need an Adobe subscription?", answer: "No. Redaktix is free and runs in your browser. There is no account and no license to buy." },
      { question: "Is the PDF uploaded to a server?", answer: "No. Rendering, OCR, and export all happen in the tab; the document never enters a request body." },
    ],
    relatedSlugs: ["redact-ssn-from-pdf", "remove-pdf-metadata-for-court"],
  }),
]);

function tool(config) {
  return Object.freeze({
    ...config,
    activeDetectors: Object.freeze([...config.activeDetectors]),
    faqList: Object.freeze(config.faqList.map((item) => Object.freeze({ ...item }))),
    relatedSlugs: Object.freeze([...config.relatedSlugs]),
  });
}

export function toolPublicPath(entry) {
  const slug = typeof entry === "string" ? entry : entry?.slug;
  return `/tools/${slug}/`;
}

/**
 * Normalizes a built path to the clean URL form served by Vercel
 * (`cleanUrls: true`, `trailingSlash: false`): no `.html`, no trailing slash.
 */
export function cleanUrl(path) {
  let clean = String(path ?? "/").split("#")[0].split("?")[0];
  clean = clean.replace(/\/index\.html$/, "/");
  clean = clean.replace(/\.html$/, "");
  if (clean.length > 1 && clean.endsWith("/")) clean = clean.slice(0, -1);
  return clean === "" ? "/" : clean;
}

export function toolCleanPath(entry) {
  return cleanUrl(toolPublicPath(entry));
}

export function getToolBySlug(slug) {
  return TOOLS.find((item) => item.slug === slug) || null;
}

export function sitemapPaths() {
  return [
    "/",
    "/editor.html",
    "/security/",
    "/verify/",
    "/tools/",
    "/privacy.html",
    "/terms.html",
    BANK_STATEMENT_PATH,
    ...STATEMENT_PATHS,
    ...TOOLS.map((item) => toolPublicPath(item)),
    ...COMPARE_PATHS,
  ].map(cleanUrl);
}

export function resolveSiteOrigin(env = globalThis.process?.env || {}) {
  const raw = env.REDAKTIX_ORIGIN || env.PRIVACYLAB_ORIGIN || SITE_ORIGIN;
  return String(raw).replace(/\/$/, "");
}
