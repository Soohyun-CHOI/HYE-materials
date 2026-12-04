// Materials cache refresh (#18) — the one place that decides what a generated
// PO contributes to the item axis: which per-vendor prices its materials carry.
//
// Kept out of lib/poGeneration.js so PO generation owns only the PO; the two
// meet at one line in generatePOForApprovedPR, after its rollback block.
//
// ONE WRITE PER MATERIAL SINCE #723: `Material Prices`, this vendor's latest
// price for it, a genuine upsert. Until #723 there were two more — the material
// itself, found or made from the item's category, size, maker and unit, and each
// ordered item's `Material` link, written after the order committed — because an
// item said what it was in those parts and the material was derived from them.
// A request's item names its catalog material since, the ordered item is linked
// to it in its own create (`lib/airtable/poItems.js:createPOItem`), and no
// screen makes a material (#724 adds them), so what is left here is the price.
//
// WHY PO ITEMS AND NOT PR ITEMS for the figures. The cache answers "what did we
// last actually order, and at what price", so it reads the order of record: PO
// Items is a frozen snapshot that "must never silently change after a PO has
// been issued to a vendor" (lib/airtable/poItems.js:createPOItem), whereas PR
// Items is the price-history source #19 reads. At this moment the two are
// numerically identical — poGeneration.js copies one into the other in the same
// call, and PR Items cannot change once a PO exists (Edit and continue requires
// PR.Status = In Review) — so the choice costs no accuracy and keeps the two
// roles apart. Concretely the values used are the ones createPOItem returned,
// i.e. what Airtable stored in PO Items, so there is no re-read.
//
// Credentialed-tier only: imports the Airtable client transitively, which throws
// without AIRTABLE_TEST_API_KEY at module load. See "Verification tiers" in
// docs/notes/verification.md.

import { upsertMaterialPrice } from "./airtable/materialPrices";

/**
 * The cacheable ordered items of one PO, grouped by the material each links.
 *
 * Each entry carries `item`, the LAST ordered item seen for that material, whose
 * price is the one cached, and `materialRecordId`. Two ordered items of one
 * material in a PO are real — split quantities, staged deliveries — and "latest
 * price" has no meaningful answer between two prices bearing the same date, so
 * last-wins is the deterministic choice and is what the per-key lock would have
 * produced anyway.
 *
 * Skipped, and every skip is reported rather than silent:
 *   - NO MATERIAL — an item from before the catalog, which names none (#723).
 *   - NO UNIT — deliberate (#18). A unit-less row is unusable on #19's price
 *     screen, because a unit price without a unit cannot be compared to
 *     anything; and skipping loses nothing, since the cache holds only latest
 *     values and the history lives in PR Items.
 *   - A UNIT THAT IS NOT THE MATERIAL'S (#723). A price row is keyed on the
 *     material and the vendor and read in the material's unit, so a price per
 *     another unit would be read as one per the material's. Reachable on a
 *     retroactive request's item, which keeps the unit its invoice charged in
 *     (#674). `materialUnit` is the material's own, handed over in memory by
 *     `lib/poGeneration.js`, which read the material to copy it.
 *   - no numeric Unit Price — a price cache row with no price is noise.
 * Qty 0 is fine and is cached normally.
 *
 * Pure, so `scripts/tests/verify-materials-cache-18.mjs` can call it with no base.
 */
export function collectMaterialsCacheEntries(poItems) {
    const byMaterial = new Map();
    const skipped = [];

    for (const item of poItems || []) {
        if (!item) continue;
        const note = { poItemId: item.poItemId, itemName: item.itemName };
        const materialRecordId = item.material?.[0] ?? null;

        if (!materialRecordId) {
            skipped.push({ ...note, reason: "no Material" });
            continue;
        }
        if (!item.unit) {
            skipped.push({ ...note, reason: "no Unit" });
            continue;
        }
        if (item.materialUnit && item.unit !== item.materialUnit) {
            skipped.push({ ...note, reason: "Unit is not the material's" });
            continue;
        }
        if (!Number.isFinite(item.unitPrice)) {
            skipped.push({ ...note, reason: "no numeric Unit Price" });
            continue;
        }

        byMaterial.set(materialRecordId, { item, materialRecordId });
    }

    return { entries: Array.from(byMaterial.values()), skipped };
}

/**
 * Refresh the cache for one freshly generated PO. Returns a summary rather than
 * throwing: the caller treats the whole refresh as non-fatal, and one bad
 * material must not cost the others their row either — hence a per-entry
 * try/catch rather than one around the loop.
 *
 * Sequential on purpose. Airtable's budget is ~5 req/s per base and each entry
 * costs two calls (a lookup and a write), so a wide PO fired off with
 * Promise.all would burst against it. The cost is real and lands on the
 * approving user's request; the same reasoning as confirming attachment ingests
 * one at a time (docs/notes/uploads-and-drafts.md).
 *
 * A missing Vendor aborts the whole refresh: `Material Prices` is keyed on
 * material × vendor, and a row written without a vendor could not be found by
 * that key again.
 */
export async function refreshMaterialsCacheForPO({
                                                     poItems,
                                                     vendorRecordId,
                                                     poRecordId,
                                                     latestDate,
                                                 }) {
    if (!vendorRecordId) {
        return { skippedAll: "no Vendor on the PR", attempted: 0, updated: 0, failed: [], skipped: [] };
    }

    const { entries, skipped } = collectMaterialsCacheEntries(poItems);
    const failed = [];
    let updated = 0;

    for (const { item, materialRecordId } of entries) {
        try {
            await upsertMaterialPrice({
                materialRecordId,
                vendorRecordId,
                unitPrice: item.unitPrice,
                latestDate,
                latestPORecordId: poRecordId,
            });
            updated++;
        } catch (err) {
            failed.push({
                itemName: item.itemName,
                message: err?.message || String(err),
            });
        }
    }

    return { attempted: entries.length, updated, failed, skipped };
}
