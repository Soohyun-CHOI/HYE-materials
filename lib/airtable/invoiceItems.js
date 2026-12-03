import { base, TABLES, findByRecordIds, findChildRecords, getLinkedRecords } from "./client";
import { generateChildId } from "../idSequence.server";
// The backstop for the premise `lib/variance.js:TOTALS_TOLERANCE` is derived from
// (#254). The judgment and the guards are both that module's — **the guards moved
// there in #308**, which gave them five more callers on `PR Items`, `PO Items` and
// the two shipping-fee tables, and four copies of one throw is the duplication
// CLAUDE.md forbids. Nothing about what these two writers refuse has changed; see
// `createInvoiceItem`'s docstring for the derivation and for what Airtable does not
// enforce for us.
import { assertWholeCentPrice, assertWholeQty } from "../variance";

/**
 * Many invoice items by record id, batched (#166, exported in #167).
 *
 * The ids come from a `PO Items."Invoice Items"` reverse-link, so a whole level of
 * invoices is fetched in one query per 50 rather than one per invoice item — the
 * per-row round trip #143 ruled out. #166's join walked this level with a private
 * copy of this reader; #167 needed the same level for the overage affordance, so it
 * moved here rather than becoming a second one that could drift.
 */
export async function getInvoiceItemsByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.INVOICE_ITEMS, recordIds)).map(recordToInvoiceItem);
}

/**
 * The invoice items of one invoice, via the parent's reverse-link.
 *
 * `rowIds` (#640, #193's shape) — the parent's link array, when the caller already
 * holds the invoice record. Supplying it skips the parent find, which the invoice
 * detail paid on every load until #640 took it off to keep the page's operations from
 * rising when its delivery section began reading an ordered item's other invoices.
 * Omitting it keeps the previous behavior exactly. Either way the children come back in
 * link-array order and a link that does not resolve throws, which is what
 * findChildRecords is for.
 */
export async function getItemsByInvoice(invoiceRecordId, { rowIds } = {}) {
    const records = rowIds
        ? await findChildRecords(TABLES.INVOICE_ITEMS, rowIds)
        : await getLinkedRecords(TABLES.INVOICES, invoiceRecordId, "Invoice Items", TABLES.INVOICE_ITEMS);

    return records.map(recordToInvoiceItem);
}

/**
 * Every invoice item that may wait for a retroactive request (#674): one naming no ordered
 * item, and one marked `Has Quantity Variance` — more has been invoiced against its ordered
 * item than it ordered — whose site the office has asked for one (`Site Asked At`, #672).
 * One query over the table, which the strip above `/prs` makes so as not to read every
 * invoice, nor the log the ask is recorded in. What each actually has beyond its order, and
 * whether a withdrawn request ended its ask, is `lib/retroactiveRequest.server.js`'s to work
 * out from these.
 */
export async function getInvoiceItemsPastAnOrder() {
    const records = await base(TABLES.INVOICE_ITEMS)
        .select({ filterByFormula: `OR({PO Item} = "", AND({Has Quantity Variance}, {Site Asked At} != ""))` })
        .all();
    return records.map(recordToInvoiceItem);
}

/**
 * List every Invoice Item linked to a single PO Item — the actual item-
 * level breakdown behind getInvoicingStatusByPO()'s aggregate, used by the
 * PO detail page (#15) to show each reconciling invoice item and its
 * two variance flags, not just the summed invoiced/uninvoiced Qty.
 */
export async function getItemsByPOItem(poItemRecordId) {
    const records = await getLinkedRecords(
        TABLES.PO_ITEMS,
        poItemRecordId,
        "Invoice Items",
        TABLES.INVOICE_ITEMS
    );

    return records.map(recordToInvoiceItem);
}

function recordToInvoiceItem(record) {
    return {
        id: record.id,
        invoiceItemId: record.get("Invoice Item ID"),
        invoice: record.get("Invoice"),
        po: record.get("PO"),
        // Empty on an item no order stands behind (#674), recorded as `Not on a PO`
        // until the order of a retroactive request raised from it is generated.
        poItem: record.get("PO Item"),
        itemName: record.get("Item Name"),
        // Issue #84 — frozen copies from the linked PO Item at creation
        // time, same as Item Name/Unit Price (never a live Lookup). No
        // edit path: a Size/Unit that needs to differ means the wrong PO
        // Item was picked, not a value to correct in place. Maker is the
        // same kind of copy since #629. On an item no order stands behind
        // (#674) all four are typed from the vendor's invoice, and the edit
        // screen corrects them as typed text.
        size: record.get("Size"),
        maker: record.get("Maker"),
        unit: record.get("Unit"),
        qty: record.get("Qty"),
        unitPrice: record.get("Unit Price"),
        amount: record.get("Amount"), // live formula (Qty x Unit Price) — never set by backend
        remark: record.get("Remark"), // issue #57 — why Unit Price/Qty diverges from the linked PO Item
        // Issue #660 — where this item stands on the vendor's invoice; every invoice item one
        // written item was spread into holds the same number (lib/invoiceSpread.js). Null on a
        // row made by hand, which reads as an item of its own.
        position: record.get("Position") ?? null,
        // Issue #623 — the item's two variances against the ordered item it charges,
        // judged and stored apart: its unit price against the order's, and what every
        // invoice has charged against that ordered item against what it ordered. One
        // `Variance Flag` held both until then and said neither. `Invoices."Totals
        // Differ"` is the document's own.
        hasPriceVariance: record.get("Has Price Variance") || false,
        hasQuantityVariance: record.get("Has Quantity Variance") || false,
        // Issue #648 — an Admin accepted the price variance and the acceptance stands: the cache
        // of the item's latest acceptance row on `Invoice Variance Log`, written with that row by
        // lib/variance.server.js. Meaningful only beside its own `has…` flag. A quantity variance
        // is not accepted since #672, and its cache is not read.
        priceVarianceAccepted: record.get("Price Variance Accepted") || false,
        // #672 — when the office asked the site for a retroactive request for the quantity
        // variance, while that ask stands: the cache of the item's latest `Site asked` row,
        // written and cleared with the row that moves it by lib/variance.server.js alone.
        siteAskedAt: record.get("Site Asked At") ?? null,
        // #674 — the retroactive request items raised to cover this one, the reverse of
        // `PR Items."Invoice Item"`, a withdrawn request's too.
        prItems: record.get("PR Items") || [],
    };
}

/**
 * Create an invoice item. Invoice Item ID is backend-generated as
 * {Invoice ID}-{seq}. PO is a single link — each invoice item on an order reconciles
 * against exactly one PO, which is what makes item-level matching on a
 * multi-PO invoice possible.
 *
 * `PO Item` NAMES THE ORDERED ITEM, OR NOTHING ON MATERIAL NO ORDER STANDS BEHIND
 * (#674). #278 required one: every item row was chosen from an order, and freight
 * arrives on `Invoices."Shipping Fee"`, a header field. #674 records material
 * bought before its order as an invoice item with neither `PO` nor `PO Item`, its
 * name, size, maker and unit typed from the vendor's invoice, until a retroactive
 * request's order gives it one (`lib/retroactiveRequest.server.js`). What stays
 * refused here is the half-state: a `PO` with no ordered item on it, or an item
 * with no ordered item and no name to say what it is. Throwing rather than
 * coercing, because a caller that reaches this with either has a defect.
 *
 * A WHOLE QUANTITY AT A WHOLE-CENT PRICE, AND IT IS REQUIRED HERE FOR THE SAME
 * REASON `PO Item` IS (#254). `Amount` is `{Qty} * {Unit Price}` and rolls up into
 * `Invoices."Calculated Total"`, which `checkTotalsDiffer` compares against the
 * total a person copied off the vendor's paper. That tolerance is half a cent,
 * derived from both sides being whole numbers of cents — so this is the premise
 * the figure rests on, and it was resting on nothing. Two items rounding the same
 * way would put `⚠ Totals differ` on a stored invoice with no cause but the
 * vendor rounding its own printed amounts.
 *
 * NOTHING ELSE HOLDS IT, AND ALL THREE CANDIDATES WERE MEASURED RATHER THAN
 * REASONED ABOUT — the first draft of this docstring got the third one wrong.
 * **Airtable's `precision` is a display option**: a `Qty` field showing no decimals
 * stores 2.5 verbatim and renders it as 3, and a 2-decimal currency field stores
 * 1.005 the same way. The **value the action reads** is a hidden `itemsJson`, not
 * the controls, so nothing declared on a control could gate it. And the **controls'
 * own validation does not fire**: the quantity input declares no `step` and the
 * price input declares `step="0.01"`, yet on this form `2.5` and `1.005` both
 * report `checkValidity() === true` and the form submits. Measured in the browser —
 * a detached `<input type="number">` DOES report `stepMismatch` for 2.5, so the
 * absent attribute is not the reason and the shape of the form is.
 *
 * SO BOTH STATES ARE FORM-REACHABLE, AND THIS THROW IS NOT ALONE. `createInvoiceAction` and `updateInvoiceAction` refuse first,
 * with `ITEM_PRECISION_COPY`, because a reader who typed the figure can fix it —
 * without that, this throw reached them as
 * `Something went wrong creating the invoice. Please try again.` and retrying
 * failed identically. This remains the last line, for a request that never went
 * through a control at all.
 *
 * Amount is a live formula, never set here. `Has Price Variance` and
 * `Has Quantity Variance` are plain pass-through fields: the reconciliation that
 * decides their values is `createInvoiceAction`'s, against the predicates in
 * `lib/variance.js`, and is not computed here.
 */
export async function createInvoiceItem({
                                             invoiceRecordId,
                                             invoiceId,
                                             poRecordId,
                                             poItemRecordId,
                                             itemName,
                                             size,
                                             maker,
                                             unit,
                                             qty,
                                             unitPrice,
                                             remark,
                                             position,
                                             hasPriceVariance,
                                             hasQuantityVariance,
                                         }) {
    if (poRecordId && !poItemRecordId) {
        throw new Error("createInvoiceItem: an invoice item on a PO must name its PO Item (#278)");
    }
    if (!poItemRecordId && !(itemName || "").trim()) {
        throw new Error("createInvoiceItem: an invoice item on no PO must name what it charges (#674)");
    }
    assertWholeQty("createInvoiceItem", qty);
    assertWholeCentPrice("createInvoiceItem", unitPrice);
    const record = await generateChildId(
        {
            parentTableName: TABLES.INVOICES,
            parentRecordId: invoiceRecordId,
            parentLinkFieldName: "Invoice Items",
            childTableName: TABLES.INVOICE_ITEMS,
            prefix: invoiceId,
        },
        (invoiceItemId) =>
            base(TABLES.INVOICE_ITEMS).create({
                "Invoice Item ID": invoiceItemId,
                Invoice: [invoiceRecordId],
                PO: poRecordId ? [poRecordId] : [],
                "PO Item": poItemRecordId ? [poItemRecordId] : [],
                "Item Name": itemName,
                Size: size || "",
                Maker: maker || "",
                // Unit is a single select (issue #83) — an empty string isn't a
                // valid choice, so it is omitted rather than blanked.
                ...(unit ? { Unit: unit } : {}),
                Qty: qty,
                "Unit Price": unitPrice,
                Remark: remark || "",
                // #660 — omitted rather than blanked when a caller has none, as Unit is.
                ...(position != null ? { Position: position } : {}),
                "Has Price Variance": hasPriceVariance || false,
                "Has Quantity Variance": hasQuantityVariance || false,
            })
    );

    return recordToInvoiceItem(record);
}

/**
 * Partial update of an invoice item — both variance flags from `createInvoiceAction`
 * and `lib/variance.server.js`, their two acceptance caches from the latter (#648),
 * values from the edit form — an item no order stands behind takes its typed name,
 * size, maker and unit there too (#674) — and both links when a retroactive request's
 * order is generated and the item is attached to it. Amount is never accepted here.
 *
 * It said `once Phase 3 reconciliation logic exists`, which #15 shipped, so the
 * sentence had been describing a future its own callers were already living in.
 * Corrected in the commit that gave this function `createInvoiceItem`'s quantity
 * and price guards (#254): fixing one sibling's docstring and leaving the other's
 * is the shape those two guards exist to avoid.
 *
 * WHAT IT ACCEPTS IS THE SAME PREMISE AS `createInvoiceItem`'s, conditionally —
 * see the note inside on why, and that function's docstring for the derivation.
 */
export async function updateInvoiceItem(
    recordId,
    {
        itemName,
        size,
        maker,
        unit,
        qty,
        unitPrice,
        poRecordId,
        poItemRecordId,
        remark,
        hasPriceVariance,
        hasQuantityVariance,
        priceVarianceAccepted,
        siteAskedAt,
        position,
    }
) {
    // #254 — conditional, because this writer's shape is. The same premise as
    // `createInvoiceItem`'s: a retroactive split writes a quantity here
    // (`lib/retroactiveRequest.server.js`), and while it computes rather than transcribes, it
    // computes by subtracting one stored quantity from another — so it can only
    // ever propagate a fraction that was already stored, and this is where that
    // surfaces instead of reaching `Calculated Total`.
    const fields = {};
    if (itemName !== undefined) fields["Item Name"] = itemName;
    if (size !== undefined) fields["Size"] = size || "";
    if (maker !== undefined) fields["Maker"] = maker || "";
    // A single select, so a blank is written as null rather than "" (#111).
    if (unit !== undefined) fields["Unit"] = unit || null;
    if (qty !== undefined) {
        assertWholeQty("updateInvoiceItem", qty);
        fields["Qty"] = qty;
    }
    if (unitPrice !== undefined) {
        assertWholeCentPrice("updateInvoiceItem", unitPrice);
        fields["Unit Price"] = unitPrice;
    }
    // Issue #167, then #674 — the PO an invoice item reconciles against is set or moved
    // once, by a document: when the order a retroactive request generated takes an invoice
    // item's WHOLE quantity — one charging no order, or one charged wholly beyond its
    // ordered item — the invoice item is re-pointed rather than split, so it follows the
    // ordered item to the new order. Both links move together or the invoice item would
    // name a PO Item belonging to a different PO.
    //
    // #278 — THIS PATH CANNOT CLEAR EITHER LINK, and it never could through a
    // caller: both writers pass a target. The `? :` shape stays because
    // `undefined` and a value are what a caller distinguishes, and a falsy id
    // reaching here would be a defect rather than a request to unlink. `createInvoiceItem`
    // throws on one; this is an update and has an id in hand by construction.
    if (poRecordId !== undefined) fields["PO"] = poRecordId ? [poRecordId] : [];
    if (poItemRecordId !== undefined) fields["PO Item"] = poItemRecordId ? [poItemRecordId] : [];
    if (remark !== undefined) fields["Remark"] = remark;
    // #660 — written by the edit screen onto a row made by hand with none, when a share is
    // added beside it, so the two read back as one item.
    if (position !== undefined) fields["Position"] = position;
    if (hasPriceVariance !== undefined) fields["Has Price Variance"] = hasPriceVariance;
    if (hasQuantityVariance !== undefined) fields["Has Quantity Variance"] = hasQuantityVariance;
    // #648, #672 — the two caches, written only by lib/variance.server.js beside an
    // `Invoice Variance Log` row; an ask's moment, or null where the row ends it.
    if (priceVarianceAccepted !== undefined) fields["Price Variance Accepted"] = priceVarianceAccepted;
    if (siteAskedAt !== undefined) fields["Site Asked At"] = siteAskedAt;

    const [record] = await base(TABLES.INVOICE_ITEMS).update([{ id: recordId, fields }]);
    return recordToInvoiceItem(record);
}
