import { base, TABLES, findByRecordIds, findChildRecords, getLinkedRecords } from "./client";
import { generateChildId } from "../idSequence.server";

/**
 * One allocated slice of a delivery (#162).
 *
 * `PO Item` is the link the `PO Items."Delivered Qty"` rollup travels, and it is
 * the PO ITEM rather than an Invoice Item deliberately: the ordered item is
 * ALWAYS there to compare a delivery against, and an invoice usually is but not
 * always. The reason is availability, not order of delivery — a vendor emails the
 * invoice when it ships and the material turns up afterwards, so the invoice is
 * normally on hand first. What it cannot be is guaranteed, and a link that is
 * sometimes empty cannot be the one a rollup travels.
 *
 * It is also the one link here that may be EMPTY, and since #277 the app writes
 * such a row on purpose: an item recorded with no order, which the office links to
 * one later (`lib/deliveryLink.js`). `planDelivery` still attaches every row it
 * plans and refuses a plan with nothing to attach to (#165); a row with no order is
 * not planned at all. Such a row still carries `Material`, so it counts as stock and
 * stays visible on the item axis even though it contributes to no ordered item's
 * rollup.
 */
function recordToDeliveryItem(record) {
    return {
        id: record.id,
        deliveryItemId: record.get("Delivery Item ID"),
        delivery: record.get("Delivery") || [],
        poItem: record.get("PO Item") || [],
        material: record.get("Material") || [],
        itemName: record.get("Item Name"),
        size: record.get("Size"),
        maker: record.get("Maker"),
        unit: record.get("Unit"),
        qty: record.get("Qty"),
        // #699 — on an item of a GC-furnished delivery, the GC's number for the material as the
        // delivery was recorded with it: a copy, which a number corrected later leaves as it was.
        gcMaterialCode: record.get("GC Material Code") ?? "",
        // #181 — the field was `Over Delivery`, a noun for a checkbox, which reads
        // as though the column held an event rather than a yes/no about this row.
        // A condition takes a participle here (`President Signed`, `Paid`, `Used`),
        // hyphen-free per the field convention; the screen tag stays
        // `Over-delivered` and the noun "an over-delivery" stays in prose, where it
        // names the event. lib/deliveryAllocation.js's `over` on a PLANNED row is
        // deliberately not renamed with this: a plan exists before any row does, so
        // that flag is not named after this field.
        overDelivered: record.get("Over Delivered") || false,
        // #167 — the ordered item this row was allocated against BEFORE it was
        // re-attached, written in the same update as the re-attachment. ALWAYS A PAST
        // VALUE: empty on a row that never moved, the previous ordered item on one
        // that did, and never a current one. No screen reads it since #674 took the
        // overage banner away; it is the record of where a re-attached row came from.
        formerPOItemRecordId: (record.get("Former PO Item") || [])[0] ?? null,
    };
}

/**
 * Create one allocated delivery item. `Delivery Item ID` is backend-generated as
 * {Delivery ID}-{seq}, the same child-ID shape as PR/PO/Invoice Items.
 *
 * `itemName`/`size`/`maker`/`unit` are frozen reference copies the caller takes
 * from the linked PO Item, so they are blank exactly where the ordered item's are —
 * or, on a row recorded with no order (#277), from the category and the typed
 * size, maker and unit the material was named by, which are its material's own.
 * Maker joined the copies in #629.
 *
 * `gcMaterialCode` (#699) is a copy too: on an item of a GC-furnished delivery, the GC's
 * number the job's requests to the GC carry for its material (#709), and omitted on every
 * other — and on one whose material nobody requested.
 *
 * `Unit` is omitted rather than sent as "" when absent, exactly as prItems.js and
 * poItems.js do (#111): "" on a single select is not "no value" but a request to
 * create an empty option, which Airtable refuses. `typecast` is deliberately not
 * used, so a unit outside the canonical list fails the write instead of silently
 * inventing a 20th option.
 */
export async function createDeliveryItem({
    deliveryRecordId,
    deliveryId,
    poItemRecordId,
    materialRecordId,
    itemName,
    size,
    maker,
    unit,
    qty,
    overDelivered = false,
    gcMaterialCode = "",
}) {
    const record = await generateChildId(
        {
            parentTableName: TABLES.DELIVERIES,
            parentRecordId: deliveryRecordId,
            parentLinkFieldName: "Delivery Items",
            childTableName: TABLES.DELIVERY_ITEMS,
            prefix: deliveryId,
        },
        (deliveryItemId) =>
            base(TABLES.DELIVERY_ITEMS).create({
                "Delivery Item ID": deliveryItemId,
                Delivery: [deliveryRecordId],
                // Empty on an item recorded with no order (#277), and on no row
                // allocation plans: it attaches every row it plans and refuses to
                // plan when it cannot (#165).
                "PO Item": poItemRecordId ? [poItemRecordId] : [],
                Material: materialRecordId ? [materialRecordId] : [],
                "Item Name": itemName || "",
                Size: size || "",
                Maker: maker || "",
                ...(unit ? { Unit: unit } : {}),
                Qty: qty,
                "Over Delivered": Boolean(overDelivered),
                ...(gcMaterialCode ? { "GC Material Code": gcMaterialCode } : {}),
            })
    );

    return recordToDeliveryItem(record);
}

/**
 * Many delivery items by record id, batched — the deliveries LIST needs every
 * listed delivery's items to summarize each row as "first item + N more", and
 * one read per delivery would be the per-row round trip #143 ruled out. The ids
 * come from the `Delivery Items` reverse-link the delivery records already
 * carry, so this adds one query (per 50 ids) for the whole page.
 */
export async function getDeliveryItemsByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.DELIVERY_ITEMS, recordIds)).map(recordToDeliveryItem);
}

/**
 * Settle one over-delivery: move the row onto the ordered item of the order a
 * retroactive request generated, and clear the flag (#167, #674).
 *
 * THE ONLY PATH THAT CHANGES A ROW'S ALLOCATION, and the exception is deliberate.
 * #162's rule — a row's `PO Item` is fixed — exists because a recorder must not be
 * able to re-point a delivery by hand. This is not that: it is the settlement by an
 * order that was approved and generated, so the allocation is being corrected BY A
 * DOCUMENT rather than by an edit (`lib/retroactiveRequest.server.js`).
 *
 * ALL THREE FIELDS IN ONE `update()`: Airtable applies one record write atomically,
 * so a row can never be re-attached while still flagged, nor flagged while attached
 * to the retroactive order, nor moved without recording where it came from.
 *
 * `Former PO Item` is the provenance the re-attachment would otherwise destroy:
 * afterwards `PO Item` names the retroactive order. Named for what it STORES —
 * always a past value — rather than for the reason, because a later re-attachment
 * for some other reason would belong in the same field.
 */
export async function reattachDeliveryItemToPOItem(deliveryItemRecordId, {
    poItemRecordId,
    formerPOItemRecordId,
}) {
    const [record] = await base(TABLES.DELIVERY_ITEMS).update([
        {
            id: deliveryItemRecordId,
            fields: {
                "PO Item": poItemRecordId ? [poItemRecordId] : [],
                "Former PO Item": formerPOItemRecordId ? [formerPOItemRecordId] : [],
                "Over Delivered": false,
            },
        },
    ]);
    return recordToDeliveryItem(record);
}

/**
 * Set one row's allocation — its `Qty` and its `Over Delivered` — in one write
 * (#206), the narrow third writer of that flag.
 *
 * `createDeliveryItem` sets both once at creation and
 * `reattachDeliveryItemToPOItem` clears the flag as part of its three-field
 * move. This is the last, and it is deliberately narrow in a different way: it
 * writes the two fields that state one fact together, so a row can never be
 * seen resized without its flag following. It touches neither the attachment
 * nor the provenance the move above depends on being atomic.
 */
export async function setDeliveryItemAllocation(deliveryItemRecordId, { qty, overDelivered }) {
    const [record] = await base(TABLES.DELIVERY_ITEMS).update([
        {
            id: deliveryItemRecordId,
            fields: {
                Qty: qty,
                "Over Delivered": Boolean(overDelivered),
            },
        },
    ]);
    return recordToDeliveryItem(record);
}

/**
 * Link a delivery item recorded with no order to an ordered item, or put one back as it was
 * recorded (#277) — every field that says which order a row fills, in one write.
 *
 * THE SECOND PATH THAT CHANGES A ROW'S ALLOCATION, and like `reattachDeliveryItemToPOItem` it is
 * not the edit #162 left out: the row named no ordered item, so nothing it was allocated against
 * changes. `lib/deliveryLink.js:planLink` decides what it takes — the first row of the delivery's
 * own allocation narrowed to the order the office chose — and `lib/deliveryLink.server.js` is the
 * one caller, which also passes `null` to take a link back when what follows it fails.
 *
 * ONE `update()`, so a row is never seen naming an ordered item with the quantity, the flag or the
 * frozen copies of the row it was. `Former PO Item` is not touched: it records a move off an
 * ordered item (#167), and a row recorded with no order was on none. `Material` is not touched
 * either, so the stock it counts toward stays the material it was (`lib/materialStock.js`).
 */
export async function setDeliveryItemOrder(deliveryItemRecordId, { poItemRecordId, qty, overDelivered, itemName, size, maker, unit }) {
    const [record] = await base(TABLES.DELIVERY_ITEMS).update([
        {
            id: deliveryItemRecordId,
            fields: {
                "PO Item": poItemRecordId ? [poItemRecordId] : [],
                Qty: qty,
                "Over Delivered": Boolean(overDelivered),
                "Item Name": itemName || "",
                Size: size || "",
                Maker: maker || "",
                // Omitted rather than "" for #111's reason, as `createDeliveryItem` does.
                ...(unit ? { Unit: unit } : {}),
            },
        },
    ]);
    return recordToDeliveryItem(record);
}

/**
 * The delivery items of one delivery, via the parent's reverse-link.
 *
 * `rowIds` (#193) — the parent's link array, when the caller already holds the
 * parent record. Supplying it skips the parent find; omitting it keeps the
 * previous behavior exactly. Either way the children come back in link-array
 * order and a link that does not resolve throws, which is what findChildRecords
 * is for.
 */
export async function getItemsByDelivery(deliveryRecordId, { rowIds } = {}) {
    const records = rowIds
        ? await findChildRecords(TABLES.DELIVERY_ITEMS, rowIds)
        : await getLinkedRecords(TABLES.DELIVERIES, deliveryRecordId, "Delivery Items", TABLES.DELIVERY_ITEMS);
    return records.map(recordToDeliveryItem);
}
