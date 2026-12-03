import { base, TABLES, findChildRecords, getLinkedRecords } from "./client";
import { formulaString } from "../airtableFormula";
import { assertOurBlobFiles } from "../fileSource";
import { generateChildId } from "../idSequence.server";

/**
 * List all quotations attached to a PR.
 *
 * `rowIds` (#193) — the parent's link array, when the caller already holds the
 * parent record. Supplying it skips the parent find; omitting it keeps the
 * previous behavior exactly. Either way the children come back in link-array
 * order and a link that does not resolve throws, which is what findChildRecords
 * is for.
 */
export async function getQuotationsByPR(prRecordId, { rowIds } = {}) {
    const records = rowIds
        ? await findChildRecords(TABLES.QUOTATIONS, rowIds)
        : await getLinkedRecords(TABLES.PURCHASE_REQUESTS, prRecordId, "Quotations", TABLES.QUOTATIONS);

    return records.map(recordToQuotation);
}

/**
 * One quotation by its own `Quotation ID` ({PR ID}-Q{seq}), or null (#331).
 *
 * The file route's reader, and the reason it is by that id rather than by record id
 * is that every screen linking a quotation already holds it — the PR detail off
 * `getQuotationsByPR`, the resumed Draft off `loadPRDraft` — so the href costs no
 * read to build. It carries the `PR` link, which is what the gate is answered
 * through: this reader alone settles nothing.
 */
export async function getQuotationByQuotationId(quotationId) {
    const records = await base(TABLES.QUOTATIONS)
        .select({
            filterByFormula: `{Quotation ID} = "${formulaString(quotationId)}"`,
            maxRecords: 1,
        })
        .firstPage();

    if (records.length === 0) return null;
    return recordToQuotation(records[0]);
}

function recordToQuotation(record) {
    return {
        id: record.id,
        quotationId: record.get("Quotation ID"),
        vendorQuotationCode: record.get("Vendor Quotation Code"),
        vendor: record.get("Vendor"),
        pr: record.get("PR"),
        file: record.get("File"),
    };
}

/**
 * Attach a quotation to a PR. Quotation ID is backend-generated as a child
 * ID of the PR ({PR ID}-Q{seq}) — guaranteed unique, internal only.
 * Vendor Quotation Code is the vendor's own printed number: human-entered,
 * purely informational, and never guaranteed unique on its own — always
 * scope lookups by Vendor too.
 *
 * `file` is a url on this app's Blob store or nothing (#438): a freshly uploaded
 * quotation, or one the server re-uploaded from Airtable's own copy of a document
 * (the invoice a retroactive request is raised from, #674). Asked before anything is read
 * or written, as the backstop behind the refusal each caller makes first.
 */
export async function createQuotation({
                                           prRecordId,
                                           prId,
                                           vendorId,
                                           vendorQuotationCode,
                                           file,
                                       }) {
    assertOurBlobFiles("createQuotation", file);

    const record = await generateChildId(
        {
            parentTableName: TABLES.PURCHASE_REQUESTS,
            parentRecordId: prRecordId,
            parentLinkFieldName: "Quotations",
            childTableName: TABLES.QUOTATIONS,
            prefix: prId,
        },
        (quotationId) =>
            base(TABLES.QUOTATIONS).create({
                "Quotation ID": quotationId,
                "Vendor Quotation Code": vendorQuotationCode || "",
                Vendor: vendorId ? [vendorId] : [],
                PR: [prRecordId],
                File: file || [],
            })
    );

    return recordToQuotation(record);
}

/**
 * Update a Quotation's human-entered code (issue #142).
 *
 * Deliberately has no `file` parameter, and must not grow one. `File` is
 * written in exactly one place — createQuotation above — because a rewrite is
 * how #142 lost files: re-submitting an attachment URL that Airtable had
 * handed us hours earlier returns success and leaves the field empty. The save
 * path either keeps a Quotation record untouched or builds a new one from a
 * freshly uploaded Blob URL — the only kind createQuotation accepts since #438 —
 * and there is no third case that needs to overwrite an attachment in place.
 */
export async function updateQuotation(recordId, { vendorQuotationCode }) {
    const [record] = await base(TABLES.QUOTATIONS).update([
        {
            id: recordId,
            fields: {
                "Vendor Quotation Code": vendorQuotationCode || "",
            },
        },
    ]);
    return recordToQuotation(record);
}
