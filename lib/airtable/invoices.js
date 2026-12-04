import { base, findByRecordIds, TABLES } from "./client";
import { formulaString } from "../airtableFormula";
import { assertOurBlobFiles } from "../fileSource";
import { generateNextInvoiceId } from "../idSequence.server";
import { assertWholeCentPrice } from "../variance";
import { TOTALS_REASONS } from "../invoiceTotals";

/**
 * Find an invoice by its backend-generated Invoice ID.
 * Returns null if not found.
 */
export async function getInvoiceById(invoiceId) {
    const records = await base(TABLES.INVOICES)
        .select({
            filterByFormula: `{Invoice ID} = "${formulaString(invoiceId)}"`,
            maxRecords: 1,
        })
        .firstPage();

    if (records.length === 0) return null;
    return recordToInvoice(records[0]);
}

/**
 * List every invoice, most-recently-created first (issue #115's list page).
 * Sorted by Invoice ID text, not Issue Date (#117): Issue Date is date-only,
 * so same-day invoices tie and fall back to arbitrary API order. Invoice ID
 * (HYE-INV-YYMMDD-##) is the creation date plus a zero-padded daily sequence,
 * so a plain string sort is exact chronological creation order without
 * reading a timestamp — the same established pattern the create-invoice PO picker
 * uses for PO IDs (#91). (Sequence is 2-digit zero-padded; as with that PO
 * sort, string order only diverges from numeric if a single day ever exceeds
 * 99 invoices, far beyond this project's volume.)
 *
 * Access is gated at the page (President-or-Admin), not here — there is no
 * per-requester scoping: an invoice is a received vendor document, not a
 * user-owned record. Full fetch with no pagination is fine at this project's
 * volume (same call shape as getAllVendors/getAllJobs); revisit if invoice
 * counts ever grow large.
 */
/**
 * Invoices by record id, batched (#166). One query per 50 ids rather than one per
 * invoice — the delivery-status join needs the `Issue Date` and `Invoice ID` of
 * every invoice on an ordered item to order them, including charges the caller never
 * asked about.
 */
export async function getInvoicesByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.INVOICES, recordIds)).map(recordToInvoice);
}

export async function getAllInvoices() {
    const records = await base(TABLES.INVOICES)
        .select({ sort: [{ field: "Invoice ID", direction: "desc" }] })
        .all();

    return records.map(recordToInvoice);
}

function recordToInvoice(record) {
    return {
        id: record.id,
        invoiceId: record.get("Invoice ID"),
        vendorInvoiceCode: record.get("Vendor Invoice Code"),
        vendor: record.get("Vendor"),
        issueDate: record.get("Issue Date"),
        dueDate: record.get("Due Date"),
        invoiceTotal: record.get("Invoice Total"),
        shippingFee: record.get("Shipping Fee"),
        tariff: record.get("Tariff"), // issue #57 — optional, only set when the vendor's invoice itemizes one
        // Issue #283 — the second optional term, and Tariff's twin in every
        // respect: one currency amount the vendor's document either carries or
        // does not, typed by whoever records the invoice, never derived. It
        // exists because a vendor's sales tax had nowhere to go, so it was
        // folded into an item's unit price or dropped — and a dropped term makes
        // Calculated Total read low, which the header check then reports as the
        // vendor's own arithmetic error.
        salesTax: record.get("Sales Tax"),
        // Issue #78, #283 — Items Subtotal (rollup of Invoice Items.Amount) and
        // Calculated Total (+ Shipping Fee + Tariff + Sales Tax) are read-only,
        // given the submit-time comparison against Invoice Total a stored value to
        // reference (`lib/invoiceTotals.js` since #673).
        itemsSubtotal: record.get("Items Subtotal"),
        calculatedTotal: record.get("Calculated Total"),
        // Issue #623 — `Variance Flag` until then: Totals differ, the vendor's Invoice
        // Total against our Calculated Total, on this document alone. The invoice
        // items hold the price and quantity variances; the delivery one is computed
        // and stored nowhere (`lib/deliveryStatus.js`).
        totalsDiffer: record.get("Totals Differ") || false,
        // #673 — why the totals differ, chosen by whoever entered or last edited the invoice
        // instead of correcting the figures, and who chose it when; empty while they agree.
        // `lib/invoiceTotals.js` decides when it is asked and what a save writes. #648's
        // `Totals Differ Accepted` is read no longer: nothing accepts a totals difference since.
        totalsReason: record.get("Totals Reason") || null,
        totalsReasonNotes: record.get("Totals Reason Notes") || "",
        totalsExplainedBy: record.get("Totals Explained By") || [],
        totalsExplainedAt: record.get("Totals Explained At") || null,
        // Issue #648 — the reverse link to every `Invoice Variance Log` row on this invoice, so the
        // detail reads who accepted each variance and why in one batched read, and an invoice
        // with none reads nothing.
        invoiceVarianceLog: record.get("Invoice Variance Log") || [],
        // Issue #318 — ONE FIELD CARRIES THE PAYMENT AND THERE IS NO FLAG BESIDE IT.
        // `Invoices."Paid"` was a checkbox next to this date, so the two made four
        // combinations of which two had a meaning: the form required a date when the
        // box was ticked and nothing refused the reverse, leaving a record that could
        // carry a date for a payment it said never happened while every screen judged
        // by the box. A date is the whole of the fact now — an invoice with one was
        // paid on that day and an invoice without one was not — which is the shape
        // #138 gave withdrawal and #281 gave the send.
        //
        // NO DERIVED `paid` HERE, AND THAT IS #281's SHAPE RATHER THAN AN OMISSION.
        // That issue's mapper carries `sentAt` and no `sent` boolean; the three
        // judgments that ask read the timestamp's presence at their own sites. A
        // presence test has no boundary to disagree at, which is what separates it
        // from `dueDate < today` — that one is a rule and lives in exactly one place
        // (see `lib/deliveryStatus.js:invoicePayment`), this one is a question about
        // whether a value is there.
        paidDate: record.get("Paid Date") || null,
        file: record.get("File"),
        // Issue #382 — who typed this invoice in, so a reader looking at a figure
        // that seems wrong has somebody to ask. An ARRAY for the reason every link
        // on this base is one: the Metadata API refuses `prefersSingleRecordLink`,
        // so single-record is the app's rule and not the schema's, and `|| []` is
        // what the two tables beside it already return.
        //
        // EMPTY IS A READING RATHER THAN A GAP, and it will stay reachable: every
        // invoice entered before this field existed has none, and nothing backfills
        // them — the base records no fact that would say who.
        recordedBy: record.get("Recorded By") || [],
        // Issue #623 — when the invoice was entered, a UTC instant, which the design
        // shows beside who entered it. Written by `createInvoice` below with the
        // recorder and by nothing else. Every invoice standing before the field took
        // its record's own creation time, the moment its row was entered; `null` is
        // a row made by hand in Airtable since.
        createdAt: record.get("Created At") || null,
        // Issue #166 — the reverse-link array, so a list of invoices can fetch
        // every invoice's invoice items in ONE batched read instead of one read
        // per row. Same trick recordToPR uses for
        // `signerRowIds`/`editRequestRowIds` and recordToPO for its children: both
        // sides of a link are core data with no propagation lag, so the ids are
        // already here and cost nothing.
        invoiceItems: record.get("Invoice Items") || [],
        // #674 — the job of an invoice that charges no order, picked by the office; read
        // only while none of its items names an ordered item (lib/invoiceJob.js).
        job: record.get("Job") || [],
        // #674 — the retroactive requests raised from this invoice, the reverse of
        // `Purchase Requests."Invoice"`, a withdrawn one's too.
        purchaseRequests: record.get("Purchase Requests") || [],
    };
}

/**
 * Fetch an invoice by its Airtable record ID rather than its Invoice ID —
 * used after Invoice Items have been created, to re-read Calculated Total
 * once its rollup has caught up (issue #15).
 */
export async function getInvoiceByRecordId(recordId) {
    const record = await base(TABLES.INVOICES).find(recordId);
    return recordToInvoice(record);
}

/**
 * Create an invoice. Invoice ID is backend-generated (top-level daily-reset
 * counter — Invoice<->PO is many-to-many, so it is not a child of one PO).
 * Vendor Invoice Code is the vendor's own printed number: human-entered,
 * purely informational, never guaranteed unique on its own — always scope
 * lookups by Vendor too.
 *
 * Issue #382 — `recordedByUserId` is the session's own user and is written HERE
 * and nowhere else. `updateInvoice` below takes named parameters only, so there
 * is no edit path to this field at all: who entered the invoice is not who last
 * touched it, and the absence of a parameter is what makes that a property
 * rather than a habit. `createDelivery` writes its own `Recorded By` in exactly
 * this shape.
 *
 * OPTIONAL, AND THE SEEDS ARE WHY. A seed script has no session, so the person
 * it named would be a fiction; omitting it leaves `[]`, which is the state every
 * invoice on this base is already in.
 */
export async function createInvoice({
                                         vendorId,
                                         vendorInvoiceCode,
                                         issueDate,
                                         dueDate,
                                         invoiceTotal,
                                         shippingFee,
                                         tariff,
                                         salesTax,
                                         file,
                                         recordedByUserId,
                                         jobId,
                                         totalsReason,
                                     }) {
    // Issue #405 — the last line before an invoice's header figures are stored, and
    // the backstop `lib/airtable/invoiceItems.js` has carried for the item half since
    // #254. `TOTALS_TOLERANCE` is half a cent because both sides of its comparison are
    // whole numbers of cents; three of these four are terms of one side and the fourth
    // is the other side, so a sub-cent figure here is the premise failing rather than a
    // tidiness problem. Throws rather than rounds, for the reason `lib/variance.js`
    // gives: rounding would restate what a caller said the vendor's document says.
    assertWholeCentPrice("createInvoice", shippingFee, "Shipping Fee");
    assertWholeCentPrice("createInvoice", tariff, "Tariff");
    assertWholeCentPrice("createInvoice", salesTax, "Sales Tax");
    assertWholeCentPrice("createInvoice", invoiceTotal, "Invoice Total");
    // Issue #438 — the same shape one field over: `createInvoiceAction` refuses an
    // invoice file that is not on our Blob store in a sentence, and this is the last
    // line before the url reaches Airtable, which would fetch whatever it points at.
    assertOurBlobFiles("createInvoice", file);

    const record = await generateNextInvoiceId((invoiceId) =>
        base(TABLES.INVOICES).create({
            "Invoice ID": invoiceId,
            "Vendor Invoice Code": vendorInvoiceCode || "",
            Vendor: vendorId ? [vendorId] : [],
            "Issue Date": issueDate,
            "Due Date": dueDate,
            "Invoice Total": invoiceTotal,
            "Shipping Fee": shippingFee,
            ...(tariff !== undefined && tariff !== null ? { Tariff: tariff } : {}),
            // Issue #283 — the same omit-when-absent shape as Tariff above, and
            // both halves of the test are live: `undefined` is a caller that
            // never passed the parameter (the demo seed's own spread does exactly
            // that), `null` is a form that left the box empty.
            ...(salesTax !== undefined && salesTax !== null ? { "Sales Tax": salesTax } : {}),
            File: file || [],
            "Recorded By": recordedByUserId ? [recordedByUserId] : [],
            // #674 — only on an invoice that charges no order; empty until the office knows it.
            ...(jobId ? { Job: [jobId] } : {}),
            // Issue #623 — the moment it was entered, beside who entered it. No
            // parameter: the write is the moment, as `createDelivery` writes its own.
            "Created At": new Date().toISOString(),
            // #673 — why its totals differ, where they do; nothing where they agree.
            ...totalsReasonFields(totalsReason),
        })
    );

    return recordToInvoice(record);
}

/**
 * Replace an invoice's file with the vendor's corrected one (#672), uploaded to our Blob store by
 * the edit screen and saved with the figures it corrects.
 *
 * The SECOND and last writer of `File`, `replaceDeliveryPhoto`'s shape: the one field of the
 * invoice's header a corrected invoice changes besides its figures, written by one narrow
 * function that exists for that alone, so `updateInvoice` keeps no parameter for it. A url that
 * is not ours throws here, as in `createInvoice` — a page re-render carries Airtable's own url,
 * and re-submitting one empties the field (#142, #331).
 */
export async function replaceInvoiceFile(recordId, { url, filename }) {
    const file = [{ url, filename: filename || undefined }];
    assertOurBlobFiles("replaceInvoiceFile", file);
    const [record] = await base(TABLES.INVOICES).update([{ id: recordId, fields: { File: file } }]);
    return recordToInvoice(record);
}

/**
 * The four fields a totals reason is written to (#673), from what `lib/invoiceTotals.js:totalsReasonWrite`
 * decided: `undefined` writes none of them, `null` empties all four, and `{ reason, notes, byUserId }`
 * writes the reason with who chose it and this moment. A reason outside the select's list throws —
 * Airtable would add it as a choice rather than refuse it, and the actions have refused one already.
 */
function totalsReasonFields(totalsReason) {
    if (totalsReason === undefined) return {};
    if (totalsReason === null) {
        return {
            "Totals Reason": null,
            "Totals Reason Notes": "",
            "Totals Explained By": [],
            "Totals Explained At": null,
        };
    }
    if (!TOTALS_REASONS.includes(totalsReason.reason)) {
        throw new Error(`totalsReasonFields: "${totalsReason.reason}" is not one of ${TOTALS_REASONS.join(", ")}`);
    }
    return {
        "Totals Reason": totalsReason.reason,
        "Totals Reason Notes": totalsReason.notes || "",
        "Totals Explained By": totalsReason.byUserId ? [totalsReason.byUserId] : [],
        "Totals Explained At": new Date().toISOString(),
    };
}

/**
 * Partial update of an invoice. Marking paid / setting `Totals Differ`
 * (#15, #623) are backend-driven; the header scalars (issue #117's
 * edit path) are human-entered corrections. Invoice Total is included here
 * deliberately: "never overwritten" means the backend never auto-derives it
 * (unlike Items Subtotal/Calculated Total), not that a person can't correct a
 * mistyped vendor total — and the caller recomputes `Totals Differ`
 * whenever it changes. Items Subtotal / Calculated Total are never accepted (rollup /
 * formula). Vendor Invoice Code / Tariff / Sales Tax accept "" / null to clear.
 *
 * Issue #382 — `Recorded By` IS ABSENT FROM THIS SIGNATURE ON PURPOSE. It names
 * who typed the invoice in, which an edit does not change, and the way to hold
 * that is to give the edit path no parameter for it rather than to guard one.
 * See `createInvoice` above, which is its only writer.
 */
export async function updateInvoice(
    recordId,
    {
        paidDate,
        totalsDiffer,
        totalsReason,
        vendorId,
        vendorInvoiceCode,
        issueDate,
        dueDate,
        invoiceTotal,
        shippingFee,
        tariff,
        salesTax,
        jobId,
    }
) {
    // Issue #405 — the same four, and the abstention is what makes one guard serve a
    // PARTIAL update: `isWholeCentPrice` answers true for `undefined`, so the callers
    // that write only `paidDate` or only `totalsDiffer` are asking about nothing and
    // are refused nothing. `null` abstains too, which is how `Tariff` and `Sales Tax`
    // are cleared.
    assertWholeCentPrice("updateInvoice", shippingFee, "Shipping Fee");
    assertWholeCentPrice("updateInvoice", tariff, "Tariff");
    assertWholeCentPrice("updateInvoice", salesTax, "Sales Tax");
    assertWholeCentPrice("updateInvoice", invoiceTotal, "Invoice Total");

    const fields = {};
    // #318 — `Paid` is gone from the base and from this signature with it. `null`
    // clears the date, which is how an invoice is recorded as not paid; `undefined`
    // omits the key, which is how every other caller leaves payment alone.
    if (paidDate !== undefined) fields["Paid Date"] = paidDate;
    if (totalsDiffer !== undefined) fields["Totals Differ"] = totalsDiffer;
    if (vendorId !== undefined) fields["Vendor"] = vendorId ? [vendorId] : [];
    if (vendorInvoiceCode !== undefined) fields["Vendor Invoice Code"] = vendorInvoiceCode;
    if (issueDate !== undefined) fields["Issue Date"] = issueDate;
    if (dueDate !== undefined) fields["Due Date"] = dueDate;
    if (invoiceTotal !== undefined) fields["Invoice Total"] = invoiceTotal;
    if (shippingFee !== undefined) fields["Shipping Fee"] = shippingFee;
    // Tariff is a currency field; null clears it (a removed tariff line).
    if (tariff !== undefined) fields["Tariff"] = tariff;
    // Issue #283 — same rule, same reason: null clears it. Unlike the create
    // path above, `undefined` is the ONLY thing that omits the key here, and the
    // edit action never sends it — so every save from that screen writes this
    // field, which is what makes the field's absence a 422 there rather than a
    // quiet no-op.
    if (salesTax !== undefined) fields["Sales Tax"] = salesTax;
    // #674 — written by the edit screen on an invoice charging no order, empty to clear it;
    // `undefined` leaves it.
    if (jobId !== undefined) fields["Job"] = jobId ? [jobId] : [];
    // #673 — the edit screen's reason, which a save that changes nothing about it leaves.
    Object.assign(fields, totalsReasonFields(totalsReason));

    const [record] = await base(TABLES.INVOICES).update([{ id: recordId, fields }]);
    return recordToInvoice(record);
}
