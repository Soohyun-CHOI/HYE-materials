import { base, TABLES, findByRecordIds, getLinkedRecords } from "./client";
import { formulaString } from "../airtableFormula";
import { assertOurBlobFiles } from "../fileSource";
import { generateNextDeliveryId } from "../idSequence.server";

/**
 * A recorded delivery (#162). One Delivery per packing list; its quantity becomes
 * one or more Delivery Items, allocated by lib/deliveryAllocation.js.
 *
 * `Job` is a direct link rather than a lookup through PO, because a delivery may
 * name no PO at all — site orders first and the PR/PO follow as a record — and
 * the Job is what scopes both authorization and the item dropdown, so it has to
 * be present unconditionally.
 */
function recordToDelivery(record) {
    return {
        id: record.id,
        deliveryId: record.get("Delivery ID"),
        job: record.get("Job") || [],
        vendor: record.get("Vendor") || [],
        // Optional: the PO the packing list itself names, when it carries one.
        // Recorded even when allocation could attribute nothing to it, because
        // "the vendor's list quoted this PO" is a fact about the document.
        //
        // NAMED FOR THE DOCUMENT IT CAME OFF (#181). The field and this key were
        // both a bare `PO`, which reads as "the order this delivery was recorded
        // against" — a different thing living on a different table, since
        // allocation's answer is one `Delivery Items."PO Item"` per slice and it
        // is reached through the `Material` link rather than from this number.
        // The detail page has said `PO on packing list` since #162, so the name
        // was the only place the two could be confused.
        packingListPO: record.get("Packing List PO") || [],
        receivedDate: record.get("Received Date"),
        // Issue #387 — where this delivery actually arrived, chosen at entry and
        // defaulted from the orders it attaches to. A SEPARATE FACT from where the
        // material was ordered to, which is `Purchase Orders."Delivery Address"`:
        // the order says where it was meant to go and this says where it turned up.
        //
        // HELD BY EVERY DELIVERY SINCE #675. The 12 the test base recorded before the
        // field existed were given their job's default address then
        // (`scripts/import/ran/fill_delivery_addresses_675.mjs`), the live base held
        // none, and `createDelivery` refuses a delivery without one — so the inventory
        // throws on a blank rather than surviving it. What no reader may do is fall
        // back to the job's address, the live read this whole address chain removed
        // (see lib/deliveryAddress.js).
        deliveryAddress: record.get("Delivery Address") || [],
        recordedBy: record.get("Recorded By") || [],
        createdAt: record.get("Created At"),
        notes: record.get("Notes"),
        packingListFile: record.get("Packing List File") || [],
        deliveryItems: record.get("Delivery Items") || [],
        // #680 — what has happened to it since it was recorded, `lib/airtable/deliveryLog.js`.
        deliveryLog: record.get("Delivery Log") || [],
        // #694, #699 — the GC that furnished the delivery, empty on a vendor's. NO MODULE READS THIS
        // KEY BUT `lib/gcRequest.js:deliveryGc`, the one reading of it, so the field's shape can change
        // in this mapper and that function alone (`offline/gc-furnished.mjs`). It took over from #694's
        // `GC Furnished` checkbox, which nothing reads since.
        gc: record.get("GC") || [],
    };
}

export async function getDeliveryById(deliveryId) {
    const records = await base(TABLES.DELIVERIES)
        .select({
            filterByFormula: `{Delivery ID} = "${formulaString(deliveryId)}"`,
            maxRecords: 1,
        })
        .firstPage();

    if (records.length === 0) return null;
    return recordToDelivery(records[0]);
}

export async function getDeliveryByRecordId(recordId) {
    const record = await base(TABLES.DELIVERIES).find(recordId);
    if (!record) return null;
    return recordToDelivery(record);
}

/**
 * Many deliveries by record id, batched — the deliveries list reads each
 * accessible Job's `Deliveries` reverse link and resolves the union in one pass
 * rather than a `.find()` per row (#143's no-per-row-round-trip rule).
 */
export async function getDeliveriesByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.DELIVERIES, recordIds)).map(recordToDelivery);
}

/**
 * Create the delivery header. `Delivery ID` is backend-generated.
 *
 * `Packing List File` is written HERE and in replaceDeliveryPhoto below, and
 * nowhere else. See that function for why two writers is the whole of it — and
 * since #438 both hold the photo to the same precondition, a url on this app's
 * Blob store, which this one had never asked.
 *
 * `Delivery Address` (#387) HAS TWO WRITERS, THIS AND `setDeliveryAddress` BELOW, and
 * `updateDelivery` is neither. Not because changing it would re-run allocation — it
 * would not — but because inventory is counted per address (#675), so correcting a
 * recorded delivery's address MOVES ITS STOCK, and the one path that may is #680's,
 * with its refusal below zero and its row on the delivery's activity
 * (`lib/deliveryAddress.server.js`).
 *
 * AND IT REFUSES A DELIVERY WITH NO ADDRESS (#675). The inventory counts every
 * delivery's quantity at its address and throws on one with none
 * (`lib/materialStock.js`); `/deliveries/new` has required one since #387, and this is
 * the backstop for every other caller — the demo seeds and the credentialed checks.
 *
 * THE PHOTO IS OPTIONAL SINCE #700: `file` empty records a delivery with none, and
 * `replaceDeliveryPhoto` attaches one later.
 *
 * `GC` (#694, #699) IS WRITTEN HERE AND NOWHERE ELSE, and a GC-furnished delivery — one
 * naming the GC that furnished it — names no vendor and no packing list PO: material the GC
 * furnishes comes from no vendor of ours and on no order, which `createDeliveryAction` holds
 * and this refuses as the backstop. Which of the job's GCs it may name is the action's to hold.
 */
export async function createDelivery({
    jobRecordId,
    vendorRecordId,
    packingListPORecordId,
    deliveryAddressRecordId,
    receivedDate,
    recordedByUserId,
    notes,
    file,
    gcRecordId = null,
}) {
    // Issue #438 — the backstop behind `createDeliveryAction`'s own refusal. A url
    // that is not ours is fetched by Airtable and stored as the evidence a delivery
    // happened, so it is refused before the ID is minted.
    assertOurBlobFiles("createDelivery", file);
    if (!deliveryAddressRecordId) throw new Error("createDelivery: a delivery is recorded at an address (#675), and none was given");
    if (gcRecordId && (vendorRecordId || packingListPORecordId)) {
        throw new Error("createDelivery: a GC-furnished delivery names no vendor and no packing list PO (#694)");
    }

    const record = await generateNextDeliveryId((deliveryId) =>
        base(TABLES.DELIVERIES).create({
            "Delivery ID": deliveryId,
            Job: jobRecordId ? [jobRecordId] : [],
            Vendor: vendorRecordId ? [vendorRecordId] : [],
            "Packing List PO": packingListPORecordId ? [packingListPORecordId] : [],
            "Delivery Address": deliveryAddressRecordId ? [deliveryAddressRecordId] : [],
            "Received Date": receivedDate,
            "Recorded By": recordedByUserId ? [recordedByUserId] : [],
            // The moment of entry, distinct from Received Date on purpose:
            // material recorded days after it was delivered is normal. #164 moved the
            // Delivery ID counter off this field onto the ID prefix, so it is no
            // longer load-bearing for the ID — it remains the deliveries list's
            // tie-break and the only timestamp on the record nobody typed.
            "Created At": new Date().toISOString(),
            Notes: notes || "",
            "Packing List File": file || [],
            ...(gcRecordId ? { GC: [gcRecordId] } : {}),
        })
    );

    return recordToDelivery(record);
}

/**
 * Edit the three things a delivery lets you change after the fact: the received
 * date and the note here, the photo in replaceDeliveryPhoto.
 *
 * DELIBERATELY HAS NO `file` PARAMETER, and must not grow one — the same rule
 * updateQuotation carries (#142). Re-submitting an attachment url Airtable
 * handed us hours earlier returns success and silently empties the field once
 * that url has expired, so a general-purpose updater that rebuilt the attachment
 * from whatever the form was carrying is exactly how a photo gets lost.
 *
 * The item, the quantity, the vendor and the packing list PO are absent for a different
 * reason: they are not editable at all. Changing them would mean re-running
 * allocation and mutating or destroying existing Delivery Items, and there is no
 * allocation-editing UI by design. Correcting those means deleting the delivery
 * and entering it again (lib/deliveryDelete.js).
 *
 * `deliveryAddress` IS ABSENT FOR A THIRD REASON AND MUST NOT GROW EITHER (#387).
 * It fails the allocation test — nothing is re-planned by moving it — so the
 * paragraph above does not cover it. What does: inventory is counted per address
 * (#675), so changing a recorded delivery's address MOVES STOCK, and the correction
 * that may do so (#680) refuses one taking the address it leaves below zero and
 * records itself on the delivery's activity. A save of the date and the note does
 * neither, so it may not carry the address; `setDeliveryAddress` is the correction's
 * writer and that is asserted.
 */
export async function updateDelivery(recordId, { receivedDate, notes }) {
    const fields = {};
    if (receivedDate !== undefined) fields["Received Date"] = receivedDate;
    if (notes !== undefined) fields["Notes"] = notes || "";

    const [record] = await base(TABLES.DELIVERIES).update([{ id: recordId, fields }]);
    return recordToDelivery(record);
}

/**
 * Write a recorded delivery's `Delivery Address` (#680) — the correction, and the write that takes
 * one back when the stock read after it found the address it left below zero. The SECOND and last
 * writer of the field, `replaceDeliveryPhoto`'s shape: one field, one narrow function. It decides
 * nothing; `lib/deliveryAddress.server.js:correctDeliveryAddress` is its one caller and holds every
 * refusal.
 */
export async function setDeliveryAddress(recordId, addressRecordId) {
    if (!addressRecordId) throw new Error("setDeliveryAddress: a delivery is recorded at an address (#675), and none was given");
    const [record] = await base(TABLES.DELIVERIES).update([{ id: recordId, fields: { "Delivery Address": [addressRecordId] } }]);
    return recordToDelivery(record);
}

/**
 * Attach a freshly uploaded packing-list photo to a delivery recorded with none (#700),
 * or swap the one it holds for it.
 *
 * The SECOND and last writer of `Packing List File`. Two writers rather than one
 * because the photo is genuinely editable in place, unlike a Quotation's file —
 * the one field a frozen-ish record lets you change after creation, written by
 * one narrow function that exists for that purpose alone, the shape
 * setPOItemMaterial held for an ordered item's material from #18 until #723
 * linked it in the create.
 *
 * What makes it safe is the precondition, not care. #142's failure mode is
 * re-submitting an url Airtable ISSUED; this refuses any url that is not one of
 * ours, so that mode is unreachable here by construction rather than by a
 * caller remembering. A caller handing over an Airtable attachment url — which
 * is what a page re-render carries — gets a throw, not a silently emptied field.
 * Since #438 "ours" means this app's own store rather than any Vercel customer's,
 * and the check is `assertOurBlobFiles`, which createDelivery above now asks too.
 */
export async function replaceDeliveryPhoto(recordId, { url, filename }) {
    const file = [{ url, filename: filename || undefined }];
    assertOurBlobFiles("replaceDeliveryPhoto", file);

    const [record] = await base(TABLES.DELIVERIES).update([
        {
            id: recordId,
            fields: {
                "Packing List File": file,
            },
        },
    ]);
    return recordToDelivery(record);
}

/**
 * Every delivery recorded against one Job, read through the Job's own
 * reverse-link — the shape CLAUDE.md's parent/child rule prescribes, and the
 * reason neither new table needed a `Job Record ID` lookup.
 */
export async function getDeliveriesByJob(jobRecordId) {
    const records = await getLinkedRecords(TABLES.JOBS, jobRecordId, "Deliveries", TABLES.DELIVERIES);
    return records.map(recordToDelivery);
}
