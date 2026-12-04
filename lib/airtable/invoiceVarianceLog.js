import { base, TABLES, findChildRecords } from "./client";
import { generateChildId } from "../idSequence.server";
import { VARIANCE_EVENT_VALUES, VARIANCE_KIND_VALUES } from "../variance";

/**
 * What has happened to an invoice's variances (#648). Append-only, one row per event, and the
 * record `Invoice Items."Price Variance Accepted"` is a cache of — and, since #672, `Invoice
 * Items."Site Asked At"`, the moment of an ask that stands. Its `Totals differ` rows are history:
 * since #673 a totals difference is settled with its reason as the invoice is entered, and none
 * is written. The rows #672 adds — a variance taken up with the
 * vendor, the site asked for a retroactive request, that ask declined — are `lib/varianceWait.js`'s
 * to read.
 *
 * WHY A LOG AND NOT FIELDS ON THE ROW. An acceptance is a decision somebody answers for, and an
 * audit asks who made it, when and why, and when it stopped standing. Fields on the item would
 * hold the latest acceptance and lose the one before it the moment an edit reopened it and an
 * Admin accepted again. So each event is a row — `Accepted` with its reason, `Reopened` or
 * `Cleared` when an edit ends it, `Acceptance undone` when an Admin takes it back (#666) — and
 * each carries the two figures the variance compared at
 * that moment, so the row says WHAT was accepted and what it was changed to. The cache is what
 * keeps the order's page from reading this table: `/pos/[poId]` reads the checkbox on records it
 * already holds. `docs/notes/deliveries-and-invoices.md` has the alternatives.
 *
 * NO UPDATE FUNCTION, `lib/airtable/prEditLog.js`'s shape and `Asset Log`'s: a row records what
 * was true at a moment, and a moment does not change. `lib/variance.server.js` is the one writer.
 */

/**
 * The rows an invoice's `Invoice Variance Log` reverse link names, in that array's order — the order
 * they were written, since a row is linked to its invoice as it is created. The caller holds the
 * invoice record, so the parent is not read again (#193's shape); an empty array costs nothing.
 */
export async function getInvoiceVarianceLogEntries(rowIds) {
    return (await findChildRecords(TABLES.INVOICE_VARIANCE_LOG, rowIds)).map(recordToInvoiceVarianceLogEntry);
}

function recordToInvoiceVarianceLogEntry(record) {
    return {
        id: record.id,
        invoiceVarianceLogId: record.get("Invoice Variance Log ID"),
        invoice: record.get("Invoice") || [],
        // Empty on a `Totals differ` row, which was the invoice's own (none since #673).
        invoiceItem: record.get("Invoice Item") || [],
        variance: record.get("Variance") ?? null,
        event: record.get("Event") ?? null,
        reason: record.get("Reason") || "",
        vendorFigure: record.get("Vendor Figure") ?? null,
        ourFigure: record.get("Our Figure") ?? null,
        recordedBy: record.get("Recorded By") || [],
        eventAt: record.get("Event At") ?? null,
    };
}

/**
 * Append one event. `Invoice Variance Log ID` is `{Invoice ID}-{seq}`, minted under the invoice's lock
 * (`Invoices::Invoice Variance Log` in `lib/idSequence.js`).
 *
 * THE TWO CLOSED SETS ARE REFUSED HERE RATHER THAN BY THE BASE ALONE. No `typecast`, so a value
 * outside a select's choices is refused by Airtable as well (`docs/notes/airtable-access.md`), but
 * that refusal arrives after the lock and the sibling read; a caller passing a word the module
 * does not hold has a defect, and saying so before the round trip names it.
 */
export async function createInvoiceVarianceLogEntry({
    invoiceRecordId,
    invoiceId,
    invoiceItemRecordId,
    variance,
    event,
    reason,
    vendorFigure,
    ourFigure,
    recordedByUserId,
}) {
    if (!VARIANCE_KIND_VALUES.includes(variance)) {
        throw new Error(`createInvoiceVarianceLogEntry: "${variance}" is not one of ${VARIANCE_KIND_VALUES.join(", ")}`);
    }
    if (!VARIANCE_EVENT_VALUES.includes(event)) {
        throw new Error(`createInvoiceVarianceLogEntry: "${event}" is not one of ${VARIANCE_EVENT_VALUES.join(", ")}`);
    }

    const record = await generateChildId(
        {
            parentTableName: TABLES.INVOICES,
            parentRecordId: invoiceRecordId,
            parentLinkFieldName: "Invoice Variance Log",
            childTableName: TABLES.INVOICE_VARIANCE_LOG,
            prefix: invoiceId,
        },
        (invoiceVarianceLogId) =>
            base(TABLES.INVOICE_VARIANCE_LOG).create({
                "Invoice Variance Log ID": invoiceVarianceLogId,
                Invoice: [invoiceRecordId],
                "Invoice Item": invoiceItemRecordId ? [invoiceItemRecordId] : [],
                Variance: variance,
                Event: event,
                Reason: reason || "",
                ...(vendorFigure != null ? { "Vendor Figure": vendorFigure } : {}),
                ...(ourFigure != null ? { "Our Figure": ourFigure } : {}),
                "Recorded By": recordedByUserId ? [recordedByUserId] : [],
                "Event At": new Date().toISOString(),
            })
    );

    return recordToInvoiceVarianceLogEntry(record);
}

/**
 * Remove the rows of an invoice being deleted (#648), with its items. An invoice's log is its
 * child as its items are, and `deleteInvoiceAction` takes the children first, so a row is never
 * left naming an invoice that is gone. The batch form, which refuses an id from another table
 * (#444).
 */
export async function destroyInvoiceVarianceLogEntries(rowIds) {
    const ids = Array.from(new Set((rowIds || []).filter(Boolean)));
    for (let i = 0; i < ids.length; i += 10) {
        await base(TABLES.INVOICE_VARIANCE_LOG).destroy([...ids.slice(i, i + 10)]);
    }
}
