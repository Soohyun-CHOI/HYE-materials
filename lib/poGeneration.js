// PO auto-generation from a fully-Approved PR (issue #10). Triggered right
// after a PR's signing chain completes (see app/prs/[prId]/actions.js), and
// also callable directly as a manual retry when the auto-trigger failed —
// same function either way, no separate "resume" path.

import { base, TABLES } from "./airtable/client";
import { createPO } from "./airtable/purchaseOrders";
import { createPOItem } from "./airtable/poItems";
import { getItemsByPR } from "./airtable/prItems";
import { getMaterialsByRecordIds } from "./airtable/materials";
import { orderedItemCopy } from "./materialIdentity";
import { getJobByRecordId } from "./airtable/jobs";
import { refreshMaterialsCacheForPO } from "./materialsCache";
import { orderDeliveryAddressId } from "./poDeliveryAddress";
import { attachRetroactiveItems } from "./retroactiveRequest.server";

/**
 * Creates the PO + PO Items snapshot for an Approved PR. Rolls back
 * everything it created (PO Items first, then the PO record itself) on any
 * failure, rather than trying to "resume" a partial attempt — the same
 * create-then-delete pattern as PR creation (issue #5). This is deliberate:
 * PO Item ID's sequence number is the highest one among the PO's existing
 * siblings plus one (see lib/idSequence.server.js:generateChildId), so a fresh retry after
 * a rollback starts a brand-new PO and seq restarts at 1 with no risk of colliding with a
 * half-finished attempt. The siblings are the `PO Items` rows carrying the PO's ID since
 * #684, so an item a failed delete stranded (below) under an ID the retry is minted again
 * — the rolled-back PO having been the day's highest — is counted past rather than met.
 *
 * IT DOES NOT PROMISE ZERO TRACE, AND THIS SENTENCE SAID IT DID. The rollback
 * discards its `Promise.allSettled` results and deletes the PO regardless, so
 * an item delete that FAILS leaves a `PO Items` row whose `PO` is gone —
 * `docs/notes/backlog.md` carries that as open work, with #206's fix to
 * `deleteDeliveryAsUser` as the model. What the rollback does promise is that
 * nothing it created is left REACHABLE from the request.
 *
 * No-op (returns the existing PO) if this PR already has one — callers on
 * the retry path may call this more than once if a previous attempt's
 * failure was, e.g., a transient network error after the PO record itself
 * had already committed but before rollback ran.
 *
 * Issue #18 — also refreshes this vendor's Material Price for each material
 * ordered, once the PO and its items are committed — until #723 also the
 * Materials identity and each ordered item's Material link, which the item now
 * carries from its request. Here rather than at the three call sites (approveAction,
 * editAndContinueAction, generatePOAction's retry) so there is one copy, and
 * because this is the moment its fields become available: Material Prices."Latest
 * PO" needs a PO to point at, and full approval is what makes a price real. See
 * lib/materialsCache.js for why the figures come from PO Items.
 */
export async function generatePOForApprovedPR(pr) {
    if (pr.purchaseOrders?.length > 0) {
        // Deliberately no cache refresh on this path. The retry reaches it
        // for a PO that already exists, and re-applying an older PO's prices
        // could move the cache BACKWARDS — a later PO for the same material
        // may already have overwritten them.
        return { alreadyExisted: true, poRecordId: pr.purchaseOrders[0] };
    }

    const [items, job] = await Promise.all([
        getItemsByPR(pr.id),
        pr.job?.[0] ? getJobByRecordId(pr.job[0]) : null,
    ]);
    // #723 — the materials the items name, read once for the order: an ordered item copies its
    // material's description, size, specification, maker and part number apart, for the order
    // document's columns, where the request's item holds the name whole. One query per 50.
    const materialIds = [...new Set(items.map((item) => item.material?.[0]).filter(Boolean))];
    const materialsById = new Map(
        (materialIds.length ? await getMaterialsByRecordIds(materialIds) : []).map((material) => [material.id, material])
    );

    const createdPOItems = [];
    // #674 — each ordered item made beside the request item it was made from, for the attach
    // step below; empty in effect on an ordinary request, whose items cover no invoice item.
    const retroactivePairs = [];
    let po;

    try {
        po = await createPO({
            prRecordId: pr.id,
            ourPicId: job?.pic?.[0] || null,
            ourManagerId: job?.manager?.[0] || null,
            // Issue #386 — where this order's material goes, frozen off the
            // request in the same create as everything else it snapshots. This
            // wrote the literal `"Primary"` into a select until then, the only
            // value any code path ever gave it.
            //
            // THE JOB IS IN HAND HERE AND IS DELIBERATELY NOT ASKED. `job` is
            // loaded two statements up for `Our PIC` and `Our Manager`, so
            // falling back to its default address would cost nothing and is
            // exactly what must not happen: the document would follow a job the
            // requester never named, and the order's whole purpose is to keep
            // what they did. `lib/poDeliveryAddress.js` owns that, which is why
            // the value is a call and not `pr.deliveryAddress?.[0]` written here.
            deliveryAddressId: orderDeliveryAddressId(pr),
            // Issue #78 — frozen copy of the PR's Shipping Fee as of right
            // now (see purchaseOrders.js:createPO's doc comment).
            shippingFee: pr.shippingFee,
        });

        for (const item of items) {
            const material = materialsById.get(item.material?.[0]) ?? null;
            // A request item from before the catalog names no material, and its ordered item
            // copies its own copies as before.
            const copy = orderedItemCopy(material) ?? { itemName: item.itemName, size: item.size, maker: item.maker };
            const poItem = await createPOItem({
                poRecordId: po.id,
                poId: po.poId,
                materialRecordId: item.material?.[0] ?? null,
                ...copy,
                unit: item.unit,
                qty: item.qty,
                unitPrice: item.unitPrice,
                remark: item.remark,
            });
            // #723 — the material's own unit, carried in memory for the price cache, which
            // keeps a price only in the unit the material is counted in.
            createdPOItems.push({ ...poItem, materialUnit: material?.unit ?? "" });
            retroactivePairs.push({ poItem, prItemRecordId: item.id, invoiceItemRecordId: item.invoiceItem?.[0] ?? null, qty: item.qty });
        }
    } catch (err) {
        await Promise.allSettled(
            createdPOItems.map((item) => base(TABLES.PO_ITEMS).destroy([item.id]))
        );
        if (po) {
            await base(TABLES.PURCHASE_ORDERS).destroy([po.id]).catch(() => {});
        }
        throw err;
    }

    // Issue #18 — outside the try/catch above on purpose: everything the
    // rollback tears down has committed by here, so a cache failure can no
    // longer reach it. Awaited-and-swallowed rather than deferred with
    // after(): this function is also called directly by the credentialed
    // verification scripts, which have no request scope for after() to
    // attach to. The shape mirrors how signPOAction treats PDF generation
    // (app/pos/[poId]/actions.js) — a derived artifact never invalidates the
    // approval that produced it.
    try {
        const cache = await refreshMaterialsCacheForPO({
            poItems: createdPOItems,
            vendorRecordId: pr.vendor?.[0] || null,
            poRecordId: po.id,
            latestDate: po.createdDate,
        });
        if (cache.failed.length > 0 || cache.skipped.length > 0 || cache.skippedAll) {
            console.warn(
                `Materials cache refresh for ${po.poId} was partial`,
                JSON.stringify(cache)
            );
        }
    } catch (err) {
        console.error(
            `Materials cache refresh failed for ${po.poId} (non-fatal, the PO stands)`,
            err
        );
    }

    // #674 — if this is a retroactive request, attach the invoice items it covers to this
    // order: each, or the part of it the request asked for, now charges the ordered item made
    // from the request item covering it, and the delivery rows that brought it follow.
    //
    // OUTSIDE THE ROLLBACK, for #165's reason — a derived write must not undo the approval
    // that produced it, and this one touches an invoice that may already be paid. A failure
    // therefore leaves the order standing and the invoice items where they were;
    // lib/retroactiveRequest.server.js says what that leaves and that nothing re-runs it.
    if (pr.invoice?.length) {
        try {
            const attached = await attachRetroactiveItems({ pr, poRecordId: po.id, pairs: retroactivePairs });
            if (attached.failed.length > 0 || attached.skipped.length > 0) {
                console.warn(`Retroactive attach for ${po.poId} was partial`, JSON.stringify(attached));
            }
        } catch (err) {
            console.error(`Retroactive attach failed for ${po.poId} (non-fatal, the PO stands)`, err);
        }
    }

    return { alreadyExisted: false, poRecordId: po.id, poId: po.poId };
}
