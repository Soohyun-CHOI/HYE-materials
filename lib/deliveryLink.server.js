// Linking a delivery recorded with no order to an order (#277) — every read and write it makes. The
// judgment and the words are `lib/deliveryLink.js`, whose header has why a link is the delivery's
// own allocation narrowed to the order chosen.
//
// WHO: THE OFFICE. `linkDeliveryItemToOrderAction` is `withAdminAction`, and an Admin may reach every
// job's deliveries (`canAccessJobDeliveries`), so the job asks nothing more of them here; this
// function takes the acting user only to name them on the activity row.
//
// THE ORDER, AND WHAT EACH STEP IS FOR.
//   1. Under a lock on the delivery item, read the delivery, the item and its job's ordered items,
//      and refuse what `planLink` refuses: an item gone or no longer this delivery's, one linked
//      since the page was drawn, no order, an order with nothing of the item's material from the
//      delivery's vendor.
//   2. Write the item's own row with the plan's first row, in one write. From here the link stands:
//      a second press, in this process, reads it linked and is refused.
//   3. Out of the lock, create the plan's other rows on the delivery — each minted under the
//      delivery's child lock, and two locks are never nested — then append the `Delivery Log` row,
//      likewise. If either fails, the rows made are destroyed and the item is written back as it
//      was recorded, so a link never stands half made or without its row.
//
// WHAT IT CANNOT HOLD: two links of one item from two processes, which the lock cannot see; both
// read it unlinked, and the later write wins with both rows appended. A take-back that itself fails
// is logged, and leaves the rows as they then stand. None has been seen.
//
// THE STOCK DOES NOT MOVE, AND THERE IS NOTHING TO READ BEFORE OR AFTER. The item's material and its
// delivery's address are not written, and the rows a plan splits the item into add up to its
// quantity, so `lib/materialStock.js` counts the same figure at the same address throughout.

import { base, TABLES, withKeyLock } from "./airtable/client";
import { getDeliveryById } from "./airtable/deliveries";
import { createDeliveryItem, getDeliveryItemsByRecordIds, setDeliveryItemOrder } from "./airtable/deliveryItems";
import { createDeliveryLogEntry } from "./airtable/deliveryLog";
import { getJobByRecordId } from "./airtable/jobs";
import { getDeliveryCandidates } from "./deliveryAllocation.server";
import { jobOrdersMaterial, linkOptions, linkRefusalText, planLink, unlinkedFields } from "./deliveryLink";
import { DELIVERY_LOG_EVENTS } from "./deliveryLog";
import { isGcFurnished } from "./gcRequest";
import { itemLabel } from "./materialIdentity";

/**
 * What the page offers an Admin for each of a delivery's items recorded with no order: a Map of the
 * item's record id to `{ options, ordered }` — `options` from `linkOptions`, each with its vendor's
 * name, and `ordered` whether any order on the job, from any vendor, holds the material. Reads the
 * job's ordered items once (`getDeliveryCandidates`, five operations) and nothing when `items`
 * holds none.
 */
export async function readLinkChoices({ job, delivery, items }) {
    const choices = new Map();
    if (!job || items.length === 0) return choices;
    const { orderedItems, vendorNameById } = await getDeliveryCandidates([job]);
    const vendorRecordId = delivery.vendor?.[0] ?? null;
    for (const item of items) {
        const materialRecordId = (item.material ?? [])[0] ?? null;
        choices.set(item.id, {
            options: linkOptions({ orderedItems, vendorRecordId, materialRecordId }).map((option) => ({
                ...option,
                vendorName: vendorNameById.get(vendorRecordId) ?? "",
            })),
            ordered: jobOrdersMaterial(orderedItems, materialRecordId),
        });
    }
    return choices;
}

/**
 * Link the delivery item `deliveryItemRecordId` on the delivery printed `deliveryId` to the order
 * `poRecordId`, as `actingUser`: `{ ok: true, deliveryId }`, or `{ error, reason }` — `reason` a key of
 * `LINK_COPY.refusals`. Exported for #674, which links a delivery to the order it raises the same
 * way. The module header has the order and why.
 */
export async function linkDeliveryItemToOrder({ deliveryId, deliveryItemRecordId, poRecordId, actingUser }) {
    const refuse = (reason, words = {}) => ({ error: linkRefusalText(reason, words), reason });

    const outcome = await withKeyLock(`delivery-item-order::${deliveryItemRecordId}`, async () => {
        const delivery = deliveryId ? await getDeliveryById(deliveryId) : null;
        if (!delivery || !deliveryItemRecordId || !(delivery.deliveryItems ?? []).includes(deliveryItemRecordId)) return refuse("gone");
        // #694 — no order stands behind what the GC furnished; its page offers no link, and this is
        // the refusal for a press pointed at one by hand, before anything more is read.
        if (isGcFurnished(delivery)) return refuse("gc-furnished");
        const [[item], job] = await Promise.all([
            getDeliveryItemsByRecordIds([deliveryItemRecordId]),
            getJobByRecordId(delivery.job?.[0]).catch(() => null),
        ]);
        if (!item || !job) return refuse("gone");
        const label = itemLabel(item);

        const { orderedItems } = await getDeliveryCandidates([job]);
        const link = planLink({ orderedItems, vendorRecordId: delivery.vendor?.[0] ?? null, item, poRecordId });
        if (link.refusal) {
            const poId = orderedItems.find((orderedItem) => orderedItem.poRecordId === poRecordId)?.poId ?? null;
            return refuse(link.refusal, { poId, label });
        }

        await setDeliveryItemOrder(item.id, link.update);
        return { ok: true, delivery, item, creates: link.creates };
    });
    if (!outcome.ok) return outcome;

    const { delivery, item, creates } = outcome;
    const materialRecordId = (item.material ?? [])[0] ?? null;
    const made = [];
    try {
        for (const row of creates) {
            const created = await createDeliveryItem({
                deliveryRecordId: delivery.id,
                deliveryId: delivery.deliveryId,
                materialRecordId,
                ...row,
            });
            made.push(created.id);
        }
        await createDeliveryLogEntry({
            deliveryRecordId: delivery.id,
            deliveryId: delivery.deliveryId,
            event: DELIVERY_LOG_EVENTS.ORDER_ATTACHED,
            addressRecordId: delivery.deliveryAddress?.[0] ?? null,
            poRecordId,
            materialRecordId,
            recordedByUserId: actingUser.id,
        });
    } catch (error) {
        console.error(`linkDeliveryItemToOrder: ${delivery.deliveryId}'s link could not be finished, so it is taken back`, error);
        try {
            for (const id of made) await base(TABLES.DELIVERY_ITEMS).destroy([id]);
            await setDeliveryItemOrder(item.id, unlinkedFields(item));
        } catch (takeBackError) {
            console.error(`linkDeliveryItemToOrder: ${delivery.deliveryId}'s half-made link could not be taken back`, takeBackError);
        }
        return refuse("failed");
    }
    return { ok: true, deliveryId: delivery.deliveryId };
}
