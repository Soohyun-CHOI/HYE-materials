// A material named through the catalog, found or made (#694) — the reads and writes behind
// `lib/materialIdentity.js`'s identity, for the three places that name a material by its four
// category levels, its size, maker and unit rather than pick one from `Materials`: an item a
// delivery records with no order (#277), every item of a GC-furnished delivery (#694) and a request
// to GC (#693).
//
// ONE SEQUENCE, BECAUSE IT WAS TWO COPIES AND A THIRD CALLER WAS COMING. The leaf code to its
// category, `categoryItemFields`, `materialIdentityParts` and `upsertMaterial` stood in
// `createDeliveryAction` and in `lib/gcRequest.server.js:recordGcRequest`, each a call to the same
// shared functions in the same order, and #694's GC-furnished delivery names its items the same way.
// Every rule in it was already one function; what was two was the order they are called in, and
// where a refusal stops it.
//
// WHERE IT STOPS. One query for every leaf code, then item by item in the order given: an item
// whose code names no category ends the run there, and the materials made for the items before it
// stay — a material is an identity row, as `lib/materialsCache.js` leaves one, and a later order
// for the same item names it. Both callers had that order before they shared it.

import { getCategoriesByLeafCode } from "./airtable/materialCategories";
import { upsertMaterial } from "./airtable/materials";
import { categoryItemFields } from "./materialCategory";
import { materialIdentityKey, materialIdentityParts } from "./materialIdentity";

/**
 * Find or make the material each of `items` — `{ categoryCode, size, maker, unit }` — names:
 * `{ materials: Map(identityKey → { materialRecordId, itemName, size, maker, unit }) }`, the item
 * name its category's and the size, maker and unit as the material stores them, or `{ missing:
 * categoryCode }` for the first item whose leaf code names no category. Two items of one identity are
 * one material, made once.
 */
export async function materialsNamedInCatalog(items) {
    const byCode = await getCategoriesByLeafCode(items.map((item) => item.categoryCode));
    const materials = new Map();
    for (const item of items) {
        const key = materialIdentityKey(item);
        if (materials.has(key)) continue;
        const category = byCode.get(item.categoryCode);
        if (!category) return { missing: item.categoryCode };
        const parts = materialIdentityParts(item);
        // The pair a category writes onto an item, through the one expression both request
        // screens use (#367): its record id and its item name.
        const { categoryRecordId, itemName } = categoryItemFields(category);
        const material = await upsertMaterial({ categoryRecordId, ...parts });
        materials.set(key, { materialRecordId: material.id, itemName: itemName ?? "", size: parts.size, maker: parts.maker, unit: parts.unit });
    }
    return { materials };
}
