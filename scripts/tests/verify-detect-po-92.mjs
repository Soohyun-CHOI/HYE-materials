// NO EXIT CODE, deliberately (#152): this script computes no verdict. It prints
// what detection returned for four PDFs for a human to read, and has no
// pass/fail variable to turn into a status. Giving it one would mean inventing a
// verdict, which is a different job than #152's. An uncaught throw still exits
// non-zero on its own.
//
// Ad hoc verification for issue #92 — mirrors app/api/invoices/detect-po/
// route.js's core logic exactly (PDF text -> regex -> getPOById ->
// hasUninvoicedItems, which was isPoOpen until #244 moved the question into
// the base), against real test PDFs, without going through the browser's
// file input (not scriptable in this environment). Also mirrors
// InvoiceForm.js's single-PO message-building logic exactly, to directly
// verify the actual user-facing text, not just the raw confirmed/
// unconfirmed data.
//
// Run with (from the repo root):
//   node --env-file=.env.local --experimental-loader ./scripts/esm-ext-loader.mjs scripts/tests/verify-detect-po-92.mjs

import { readFileSync } from "fs";
import { PDFParse } from "pdf-parse";
import { getPOById } from "../../lib/airtable/purchaseOrders.js";
import { hasUninvoicedItems } from "../../lib/poItemQty.js";
import { ID_KINDS, idPattern } from "../../lib/idSequence.js";
import { printProvenance } from "./_provenance.mjs";

printProvenance({ title: "verify-detect-po-92 — what PO detection returns for four PDFs (figures, no verdict)" });

async function detectFromFile(path) {
    const bytes = readFileSync(path);
    const parser = new PDFParse({ data: bytes });
    const { pages } = await parser.getText();
    const fullText = pages.map((p) => p.text).join("\n");

    const matches = [...new Set(fullText.match(idPattern(ID_KINDS.PO)) || [])];
    const lookups = await Promise.all(matches.map((poId) => getPOById(poId)));

    const confirmed = [];
    const unconfirmed = [];
    matches.forEach((poId, i) => {
        const po = lookups[i];
        if (po) {
            // #244 — `isOpen` is read off the record getPOById already returned,
            // exactly as the route now does it. It was a second pass here too, one
            // isPoOpen per confirmed PO, each re-fetching that PO and walking its
            // ordered items; the base carries the answer since #244 and the walk is
            // gone. This mirror is unchanged in what it computes.
            confirmed.push({
                recordId: po.id,
                poId: po.poId,
                vendorId: po.vendor?.[0] || null,
                isOpen: hasUninvoicedItems(po),
            });
        } else {
            unconfirmed.push(poId);
        }
    });

    return { confirmed, unconfirmed };
}

// Exact copy of InvoiceForm.js's note-building + single-PO message
// template, so this checks the real user-facing string, not just the
// underlying data shape.
function buildSinglePoMessage({ confirmed, unconfirmed }) {
    const closedPos = confirmed.filter((c) => c.isOpen === false);
    const fullyInvoicedNote =
        closedPos.length === 0
            ? ""
            : confirmed.length > 1
                ? ` — already fully invoiced: ${closedPos.map((c) => c.poId).join(", ")} (double-check before submitting)`
                : " — already fully invoiced (double-check before submitting)";
    const unconfirmedNote =
        unconfirmed.length > 0
            ? ` (${unconfirmed.length} unrecognized reference${unconfirmed.length > 1 ? "s" : ""} ignored)`
            : "";
    return `Detected PO: ${confirmed[0].poId} (auto-filled below)${fullyInvoicedNote}${unconfirmedNote}.`;
}

async function run(path, label) {
    const result = await detectFromFile(path);
    console.log(`\n--- ${label} ---`);
    console.log("confirmed:", result.confirmed);
    console.log("unconfirmed:", result.unconfirmed);
    if (result.confirmed.length === 1) {
        console.log("message:", buildSinglePoMessage(result));
    }
}

await run("scripts/demo/output/demo-invoice.pdf", "Case 1: real, fully-invoiced PO alone (HYE-PO-260716-01)");
await run("scratch/fake-po.pdf", "Case 2: PO-shaped string alone, no real PO (HYE-PO-261231-99)");
await run("scratch/no-po.pdf", "Case 3: no PO number at all");
await run(
    "scratch/cooccur.pdf",
    "Case 4 (co-occurrence): real open PO (HYE-PO-260720-01) + a fake PO number (HYE-PO-261231-99) in the same PDF"
);
