import { base, TABLES, findByRecordIds, findChildRecords, getLinkedRecords } from "./client";
import { generateChildId } from "../idSequence.server";
import { normalizeItemText } from "../typedText";
import { orByRows } from "../airtableFormula";
import { assertWholeCentPrice, assertWholeQty } from "../variance";

/**
 * List all PR items for a PR.
 *
 * `rowIds` (#193) — the parent's link array, when the caller already holds the
 * parent record. Supplying it skips the parent find; omitting it keeps the
 * previous behavior exactly. Either way the children come back in link-array
 * order and a link that does not resolve throws, which is what findChildRecords
 * is for.
 */
export async function getItemsByPR(prRecordId, { rowIds } = {}) {
    const records = rowIds
        ? await findChildRecords(TABLES.PR_ITEMS, rowIds)
        : await getLinkedRecords(TABLES.PURCHASE_REQUESTS, prRecordId, "PR Items", TABLES.PR_ITEMS);

    return records.map(recordToItem);
}

/**
 * Many PR items by record id, batched (#674): the items of every retroactive request raised
 * from an invoice, read in one query per fifty ids rather than one per request.
 */
export async function getItemsByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.PR_ITEMS, recordIds)).map(recordToItem);
}

/**
 * Every item row on the base holding one of `keys`' name, quantity and unit price exactly, the
 * name compared without regard to case (#708). Each key is `{ itemName, qty, unitPrice }`, the
 * name as `normalizeItemText` writes it, so it meets a stored name on the terms it was stored.
 *
 * ONE QUERY, AND WHAT IT COSTS FOLLOWS THE MATCHES RATHER THAN ANYONE'S HISTORY. The duplicate
 * warning on `/prs/new` read every earlier request in its scope and then each one's items,
 * one read apiece — 95 operations over 46 requests, measured for #708 on the
 * test base. This asks the base for the rows that could make a duplicate and nothing else, so a
 * submission costs one read until more than a hundred rows across the base hold one of its exact
 * name, quantity and price, when the select pages. The rows of every job come back; the caller
 * keeps the ones on its job, which `PR Items` cannot be asked about, since it holds no job.
 *
 * Only `PR`, `Item Name`, `Qty` and `Unit Price` are read, so the items come back with the other
 * fields empty.
 */
export async function getItemsMatching(keys) {
    const rows = [
        ...new Map(
            (keys || []).map((k) => [`${k.itemName}|${k.qty}|${k.unitPrice}`, { "Item Name": k.itemName, Qty: k.qty, "Unit Price": k.unitPrice }])
        ).values(),
    ];
    if (rows.length === 0) return [];
    const records = await base(TABLES.PR_ITEMS)
        .select({
            filterByFormula: orByRows(rows, { ignoringCase: ["Item Name"] }),
            fields: ["PR", "Item Name", "Qty", "Unit Price"],
        })
        .all();
    return records.map(recordToItem);
}

function recordToItem(record) {
    return {
        id: record.id,
        prItemId: record.get("PR Item ID"),
        pr: record.get("PR"),
        itemName: record.get("Item Name"),
        size: record.get("Size"),
        maker: record.get("Maker"),
        unit: record.get("Unit"),
        qty: record.get("Qty"),
        unitPrice: record.get("Unit Price"),
        amount: record.get("Amount"), // live formula (Qty x Unit Price) — never set by backend
        remark: record.get("Remark"),
        // Issue #67 — which of the PR's (possibly several) Quotations this
        // item is actually based on. Single-record in practice, same
        // gotcha as every other link field: raw array of record IDs.
        quotation: record.get("Quotation"),
        // The catalog's material this item is (#723), single-record by the hand toggle and a raw
        // array of record ids like every other link. An item requested before #723 names none, and
        // is its copies alone — `Item Name`, `Size` and `Maker` as the request typed or picked them.
        material: record.get("Material") || [],
        // #674 — on a retroactive request's item, the invoice item it covers: single-record
        // by the app, a raw array like every other link. Empty on any other request's.
        invoiceItem: record.get("Invoice Item") || [],
    };
}

/**
 * Create a PR item. PR Item ID is backend-generated as {PR ID}-{seq}.
 * Amount is a live Airtable formula — Airtable computes it, we never write it.
 * quotationRecordId is optional — empty when the PR has zero Quotations.
 *
 * Qty / Unit Price are omitted (left blank) when passed as undefined, so a
 * Draft can persist a partially-filled item row (issue #72) without writing
 * NaN into Airtable's number fields. On a real submission the caller always
 * passes numbers, so this is a no-op there.
 *
 * `materialRecordId` IS OPTIONAL FOR THE SAME REASON AND MUST STAY THAT WAY (#355, #723). An
 * item's material is what the order links and prices, so a row without one is an ordered item no
 * material counts — but **requiring it here would break saving a Draft**: a requester is allowed
 * to save a row with no material picked yet, which `docs/briefs/prs-new.md` describes and the
 * form is built to re-open. This function cannot tell that row from a caller that forgot, because
 * it does not see the request's status, so `createPRAction` refuses a row naming none at submit,
 * where the knowledge is.
 *
 * THE CALLER HANDS THE MATERIAL'S COPIES WITH IT (`lib/materialIdentity.js:materialCopy`): its
 * name as `Item Name`, its unit, and `Size` and `Maker` blank, the name saying both. They are
 * the frozen copy every item table keeps, and the link is what the order reads its material by.
 *
 * Issue #18 — Item Name and Size go through normalizeItemText (trim, collapse internal whitespace
 * runs, case untouched), and Maker since #629 on the same terms. Here in the service layer rather
 * than in the form action, so the PR form and Edit and continue cannot drift apart on it.
 */
export async function createItem({
                                      prRecordId,
                                      prId,
                                      itemName,
                                      size,
                                      maker,
                                      unit,
                                      qty,
                                      unitPrice,
                                      remark,
                                      quotationRecordId,
                                      materialRecordId,
                                      invoiceItemRecordId,
                                  }) {
    // #308 — THE LAST LINE, AND THE FIRST TABLE IN THE CHAIN TO HAVE ONE. #254 put
    // this guard on `Invoice Items` and left the request alone because the guard sat
    // downstream of every copy, which was true and still is; what it could not stop
    // was a figure being accepted here, frozen into `PO Items` at approval and
    // printed for the vendor, with the refusal arriving only when somebody entered
    // the invoice. The three actions that reach this function refuse with words
    // first; this throws for a call that never went through one.
    assertWholeQty("createItem", qty);
    assertWholeCentPrice("createItem", unitPrice);

    const record = await generateChildId(
        {
            parentTableName: TABLES.PURCHASE_REQUESTS,
            parentRecordId: prRecordId,
            parentLinkFieldName: "PR Items",
            childTableName: TABLES.PR_ITEMS,
            prefix: prId,
        },
        (prItemId) =>
            base(TABLES.PR_ITEMS).create({
                "PR Item ID": prItemId,
                PR: [prRecordId],
                "Item Name": normalizeItemText(itemName),
                Size: normalizeItemText(size),
                // #629 — optional, so blank is "" exactly as a blank Size is.
                Maker: normalizeItemText(maker),
                // Unit is a single-select; sending "" makes Airtable try to
                // create an empty option (rejected without typecast — #111),
                // so omit it when unselected. Unit is optional, no default.
                ...(unit ? { Unit: unit } : {}),
                ...(qty !== undefined ? { Qty: qty } : {}),
                ...(unitPrice !== undefined ? { "Unit Price": unitPrice } : {}),
                Remark: remark || "",
                Quotation: quotationRecordId ? [quotationRecordId] : [],
                // The catalog's material this item is (#723). `Item Name` above is its name,
                // written by the caller from the same row, and stays the frozen copy every item
                // table keeps. Omitted rather than sent as `[]` when a Draft's row names none yet.
                ...(materialRecordId ? { Material: [materialRecordId] } : {}),
                // #674 — the invoice item a retroactive request's item covers. Written on
                // create and never by `updateItem`: a save rebuilds a draft's items, and an
                // edit turn changes what an item asks for, never what it covers.
                ...(invoiceItemRecordId ? { "Invoice Item": [invoiceItemRecordId] } : {}),
            })
    );

    return recordToItem(record);
}

/**
 * Partial update of a PR item — this table is meant to stay editable
 * pre-PO. Amount is never accepted here since it's a live formula.
 *
 * Issue #18 — Item Name, Size and (#629) Maker are normalized on the same terms as
 * createItem, so an Edit-and-continue correction cannot reintroduce the
 * whitespace variance the create path removed.
 *
 * `materialRecordId` ARRIVES WITH ITS COPIES OR NOT AT ALL (#367, #723), and this function
 * deliberately does not enforce that — `lib/materialIdentity.js:materialCopy` is what pairs them,
 * in one expression, at the call sites that change a material. What this function owes is the same
 * shape every other field here has: `undefined` leaves the link alone, so a turn that edited a
 * quantity does not touch the material, and `null` CLEARS it, which is what the edit turn's
 * rollback restores a row with when the row had none.
 *
 * #674 — `invoiceItemRecordId` is written by one caller, after the order is generated:
 * the attach step in lib/retroactiveRequest.server.js moves a retroactive request's item
 * onto the invoice item it split off, so the item covers what now charges its ordered
 * item and the part it did not ask for waits again. `undefined` leaves the link alone.
 */
export async function updateItem(
    recordId,
    { itemName, size, maker, unit, qty, unitPrice, remark, quotationRecordId, materialRecordId, invoiceItemRecordId }
) {
    // #308 — asked before anything is assembled, and `undefined` abstains, so a turn
    // that edited only a remark is not refused for a field it is not writing. The
    // edit turn refuses with words before it reaches here, over EVERY submitted row
    // rather than only the changed ones — which is also what keeps this throw out of
    // that action's rollback, since the rollback restores the STORED figures and a
    // refused turn never gets that far.
    assertWholeQty("updateItem", qty);
    assertWholeCentPrice("updateItem", unitPrice);

    const fields = {};
    if (itemName !== undefined) fields["Item Name"] = normalizeItemText(itemName);
    if (size !== undefined) fields["Size"] = normalizeItemText(size);
    if (maker !== undefined) fields["Maker"] = normalizeItemText(maker);
    // Unit is a single-select: "" would make Airtable try to create an empty
    // option (rejected — #111). null clears it instead, so an intentional
    // "Unit -> unselected" edit is honored; undefined still leaves it as-is.
    if (unit !== undefined) fields["Unit"] = unit || null;
    if (qty !== undefined) fields["Qty"] = qty;
    if (unitPrice !== undefined) fields["Unit Price"] = unitPrice;
    if (remark !== undefined) fields["Remark"] = remark;
    if (quotationRecordId !== undefined) fields["Quotation"] = quotationRecordId ? [quotationRecordId] : [];
    if (materialRecordId !== undefined) fields["Material"] = materialRecordId ? [materialRecordId] : [];
    if (invoiceItemRecordId !== undefined) fields["Invoice Item"] = invoiceItemRecordId ? [invoiceItemRecordId] : [];

    const [record] = await base(TABLES.PR_ITEMS).update([{ id: recordId, fields }]);
    return recordToItem(record);
}
