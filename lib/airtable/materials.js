import { base, TABLES, findByRecordIds, withKeyLock } from "./client";
import { andSearchAll, formulaString } from "../airtableFormula";
import { materialIdentityKey, materialIdentityParts } from "../materialIdentity";

/**
 * Materials is the ITEM-IDENTITY table (#18): one row per distinct material,
 * natural key = Category + Size + Maker + Unit since #356 and #629. Vendor is deliberately NOT
 * part of it — a material bought from two vendors is one material with two
 * prices, which is what the Material Prices table holds (see
 * materialPrices.js). That split is what lets purchase history and on-order
 * quantity aggregate ACROSS vendors while price stays per-vendor.
 *
 * THE KEY WAS A SPELLING UNTIL #356, which is why that issue exists. Identity
 * was `Item Name` + Size + Unit with the name typed by whoever raised the
 * request, so two typings of one thing were two rows — separate price histories,
 * separate quantity rollups, and nothing downstream able to tell they were the
 * same material. `Category` is picked from the catalog, so the name axis has
 * nothing left to reconcile; `lib/materialIdentity.js` holds what replaced it and
 * why the axes are compared differently.
 *
 * ONLY FOUR FIELDS ARE WRITABLE — `Category`, `Size`, `Maker` (#629) and `Unit`. Everything
 * else is computed and must never be written: `Item Name` is a LOOKUP of the
 * category's `Category Label` since #356 and `Category Code` a lookup of its
 * leaf code; `Material Label` and `_Record ID` are formulas;
 * Ordered/Invoiced Qty are rollups over PO Items and Uninvoiced Qty a
 * formula over two of them; the Material Prices, PO Items and Delivery Items
 * links are all maintained from the other side. `Part Number` (#725) is a fifth
 * writable field that no code here writes: the catalog's load fills it (#722),
 * it is no part of the natural key, and a material the app makes holds none.
 */

/**
 * A lookup field arrives as a single-element array off a record and as a bare
 * string from a plain text field — `Item Name` is both, on either side of #356's
 * retype, and this reads either. It is not a tolerance for a multi-valued
 * lookup: `Category` is single-record, so a second value would mean a hand edit
 * that `upsertMaterial` could not have made and that nothing else could name.
 */
function firstOf(value) {
    return Array.isArray(value) ? value[0] : value;
}

/**
 * The identity row for one key, or null.
 *
 * MATCHED ON `Category Code` RATHER THAN ON THE LINK, because `filterByFormula`
 * cannot compare a link field against a record id — the same exception
 * `Material Prices."Material Record ID"` records one table over, and the whole
 * reason that lookup exists. `& ""` is how a single-element lookup is put into
 * string context on this base; `PO Items."Ordered Qty"` has done it against
 * `PO Status` since #18 and `verify-materials-cache-18.mjs` Part E is what would
 * notice if it stopped working.
 *
 * The code is compared EXACTLY and Size, Maker and Unit case-insensitively, which
 * is `lib/materialIdentity.js`'s rule and the substance of #356 — see there for why
 * the axes differ. `normalizeItemText` has already collapsed internal whitespace
 * runs in `size` and `maker` on both the stored value and the argument, which is
 * the part a formula cannot do. A blank maker is `""` on both sides, so an item
 * naming none finds the material every row made before #629 is (#629).
 *
 * NO CODE MEANS NO QUERY. An empty `Category Code` would make `{Category Code} &
 * "" = ""` true for every category-less row, which is the whole-table answer
 * `orByField`'s empty-list `FALSE()` exists to avoid one module over. A caller
 * with no category has no material to find.
 */
export async function getMaterialByKey({ categoryCode, size, maker, unit }) {
    const parts = materialIdentityParts({ categoryCode, size, maker, unit });
    if (!parts.categoryCode) return null;

    const records = await base(TABLES.MATERIALS)
        .select({
            filterByFormula: `AND(
                {Category Code} & "" = "${formulaString(parts.categoryCode)}",
                LOWER(TRIM({Size})) = LOWER(TRIM("${formulaString(parts.size)}")),
                LOWER(TRIM({Maker})) = LOWER(TRIM("${formulaString(parts.maker)}")),
                LOWER(TRIM({Unit})) = LOWER(TRIM("${formulaString(parts.unit)}"))
            )`,
            maxRecords: 1,
        })
        .firstPage();

    if (records.length === 0) return null;
    return recordToMaterial(records[0]);
}

export async function getMaterialByRecordId(recordId) {
    return recordToMaterial(await base(TABLES.MATERIALS).find(recordId));
}

/**
 * The materials a job's inventory names (#675), one query per 50 ids rather than a `find()`
 * per material, in no particular order: the screen sorts by the label each prints.
 */
export async function getMaterialsByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.MATERIALS, recordIds)).map(recordToMaterial);
}

/**
 * Every material's identity key (#277), `{ id, key }` — `lib/materialIdentity.js`'s key, so the
 * delivery form can tell whether an item it records with no order is one an order on the job holds.
 * The four fields the key is built from and no others, one query per 100 materials. Read when the
 * form first records an item with no order, never as the page loads.
 */
export async function getMaterialKeys() {
    const records = await base(TABLES.MATERIALS)
        .select({ fields: ["Category Code", "Size", "Maker", "Unit"] })
        .all();
    return records.map((record) => ({
        id: record.id,
        key: materialIdentityKey({
            categoryCode: firstOf(record.get("Category Code")),
            size: record.get("Size"),
            maker: record.get("Maker"),
            unit: record.get("Unit"),
        }),
    }));
}

/**
 * How many identity rows exist at all (#19). The price screen uses it to tell
 * "nothing matches what you typed" apart from "nothing is indexed yet", which
 * are different answers and read very differently to someone who has been
 * buying this material for years.
 */
export async function countMaterials() {
    const records = await base(TABLES.MATERIALS).select({ fields: ["Item Name"] }).all();
    return records.length;
}

/**
 * The fields a typed query is matched against (#416).
 *
 * `Material Label` is `<item name>_Size_Maker_Unit` (#629), and the item name is the
 * category's OWN name since #416 — so the label no longer carries the path the
 * material sits under. **435 of the 777 names hold no word of their own Level 1**,
 * so a search for a branch would stop reaching the rows in it: `stainless` found
 * every SUS row through the label until this issue and would find almost none
 * after it. `Category Path` is the lookup that puts the path back within reach,
 * and it is searched WITHOUT being rendered — `/prices` shows the name, and
 * where a path belongs on a screen is the design pass's.
 *
 * The count is method-dependent — cutting Level 1 into words four reasonable ways
 * gives 425, 430, 431 and 461 — which is why `offline/material-price-view.mjs`
 * holds the PROPERTY rather than the figure: every Level 1's own words still
 * reach the rows under it.
 */
const SEARCHED_FIELDS = ["Material Label", "Category Path"];

/**
 * Identity rows for #19's price screen — matched when tokens are given, and the
 * whole list when they are not.
 *
 * **No tokens means BROWSE, not "no results".** The screen shows the list under
 * the search bar before anything is typed, so an empty query is a legitimate
 * request for everything rather than an empty search. Note the contrast with
 * `andSearchAll`, whose empty-needle case deliberately yields `FALSE()`: that is
 * the right contract for a predicate builder, so the browse case skips
 * `filterByFormula` entirely instead of asking it for a match-all.
 *
 * Browse order is alphabetical by `Material Label`, sorted server-side so the
 * cap below takes the first N of a stable order rather than an arbitrary N.
 * Alphabetical rather than most-recently-priced because the dates live on
 * Material Prices, one level down, and the cap is applied before those are
 * fetched — ordering by them would mean capping on a figure this query cannot
 * see.
 *
 * Tokens come from lib/materialPriceView.js:buildSearchTokens and are AND-ed,
 * each as a case-insensitive substring of `SEARCHED_FIELDS` joined — the label
 * and the category's path since #416. Matching the LABEL rather than the name
 * alone is what makes `ball valve 2"` find a row regardless of the order the
 * words were typed. The tradeoff is that a token can match the size or unit
 * segment; see buildSearchTokens for why that is acceptable rather than a
 * defect.
 *
 * EACH TOKEN MATCHES IN EITHER FIELD AND THE AND IS OVER THE TOKENS, which is
 * what `ball valve 2"` needs once the two are separate: the size is in the label
 * and the branch word may be only in the path, and no row carries both in one
 * field. See `andSearchAll`.
 *
 * WHAT THE TOKENS REACH CHANGED UNDER THIS QUERY AND THE QUERY DID NOT (#357).
 * The label held a requester's own spelling, so a word found a row because
 * somebody had typed it on a request; it holds the catalog's words now, so the
 * reachable words are the tree's. That makes the search more predictable and
 * less forgiving at once, and `docs/notes/materials.md` carries what was
 * measured and why a word-boundary rule was rejected.
 *
 * Every token is interpolated, so every token goes through formulaString — this
 * is the first place in the app where a value typed by a user reaches a formula
 * (#159's sweep found none), and `2"` is a completely ordinary thing to type
 * here.
 *
 * `limit` bounds both the page and the follow-up queries that fan out from these
 * rows: lib/materialPriceView.server.js batches by record id, and an unbounded result set
 * would grow those OR-lists without bound. It now bounds the browse list too,
 * which is the case most likely to grow. A truncated result is reported to the
 * caller rather than silently trimmed.
 */
export async function searchMaterials(tokens, { limit = 25 } = {}) {
    const browsing = !Array.isArray(tokens) || tokens.length === 0;

    const records = await base(TABLES.MATERIALS)
        .select({
            ...(browsing ? {} : { filterByFormula: andSearchAll(SEARCHED_FIELDS, tokens) }),
            sort: [{ field: "Material Label", direction: "asc" }],
            // One more than the limit, so "there are more" is known rather than
            // guessed from a full page.
            maxRecords: limit + 1,
        })
        .all();

    return {
        materials: records.slice(0, limit).map(recordToMaterial),
        truncated: records.length > limit,
    };
}

function recordToMaterial(record) {
    return {
        id: record.id,
        materialLabel: record.get("Material Label"),
        // Both lookups through `Category` since #356, so both arrive as
        // single-element arrays — `firstOf` reads them and also reads the plain
        // text `Item Name` was before the retype. A row created moments ago can
        // carry neither yet: a lookup is computed, and the create returns before
        // Airtable has filled it. Nothing reads either off a freshly created
        // record (lib/materialsCache.js takes `id` and nothing else), which is
        // why that is stated rather than waited for.
        itemName: firstOf(record.get("Item Name")),
        categoryCode: firstOf(record.get("Category Code")),
        // #416 — the category's composed path, looked up beside the name. READ
        // BUT NOT RENDERED: it is what the search matches so a branch word still
        // reaches its rows, and no screen prints it.
        categoryPath: firstOf(record.get("Category Path")),
        // Single-record by app enforcement and by the hand toggle, a raw array
        // of record ids like every other link.
        category: record.get("Category") || [],
        size: record.get("Size"),
        maker: record.get("Maker"),
        unit: record.get("Unit"),
        // #725 — read beside the maker where one GC material # stands for several
        // materials, so the site tells them apart. Not part of the key.
        partNumber: record.get("Part Number") ?? "",
        // A reverse-link, written from the far side. `materialPrices` was its pair
        // and is gone (#182): nothing walked it, because the price level is read by
        // `getPricesForMaterials`, which queries `Material Record ID` for a whole
        // set of materials at once rather than following one row's array.
        poItems: record.get("PO Items") || [],
        // #699 — each GC's number for this material, one row per GC at most: what the writer of a new
        // number reads, under its lock, to ask whether the material already holds one at that GC.
        gcMaterialCodes: record.get("GC Material Codes") || [],
        // Rollups over PO Items; blank when nothing links here yet, which
        // Airtable reports as undefined rather than 0. `Ordered Qty` sums the
        // ordered items' own, each 0 on a withdrawn order — `Committed Qty` until
        // #685. `Signed Qty` stood between these until #675 chose that field for
        // what a job ordered, and nothing read it.
        orderedQty: record.get("Ordered Qty"),
        invoicedQty: record.get("Invoiced Qty"),
        uninvoicedQty: record.get("Uninvoiced Qty"),
    };
}

/**
 * Find-or-create the identity row for one material. Airtable has no composite
 * uniqueness constraint, so the backend enforces the natural key here.
 *
 * THE NAME IS NO LONGER WRITTEN AT ALL (#356), AND THE PARAGRAPH THIS REPLACES
 * IS WORTH KNOWING. `Item Name` used to be written on create and deliberately
 * NOT updated on a match — first spelling recorded wins — because rewriting it
 * per PO would let one requester's capitalization overwrite another's and change
 * the row's label under anything referencing it. That rule described the best
 * available answer while a name was typed, and it said so: "when an item catalog
 * with a dropdown exists, that becomes the authority on the canonical spelling".
 * It exists, so the name is a lookup through `Category` and the catalog IS the
 * authority — a path HQ renames renames every material under it, which is the
 * behavior first-seen-wins was standing in for. Writing the field now returns
 * 422 from Airtable, since it is computed.
 *
 * A CATEGORY IS REQUIRED AND THIS THROWS WITHOUT ONE, which is the one place the
 * refusal can be absolute. A material with no category has no name — `Item Name`
 * is empty and `Material Label`, the primary, is `_Size_Maker_Unit` — so creating one
 * is worse than not creating it. `createItem` cannot refuse the same way one
 * table up, because a Draft saves half-picked (#72) and the service layer cannot
 * tell that row from a caller that forgot; here there is no such state, so the
 * throw is safe. `lib/materialsCache.js` skips and REPORTS such an ordered item
 * before reaching this, so a legitimate approval never fails on it.
 *
 * `Size` and `Maker` are normalized here rather than at the call sites so no
 * caller can create an unnormalized row, and their case is preserved: that string reaches the
 * vendor on the purchase order and the stored value is the only copy (#18).
 *
 * The read-then-write runs inside withKeyLock (see client.js) — without it,
 * concurrent calls for one key each read "nothing exists yet" and each create a
 * duplicate. The lock key is `lib/materialIdentity.js`'s, the same function the
 * within-one-PO grouping uses and built from the same parts the query above
 * compares, so keys Airtable would consider equal also serialize against each
 * other here.
 */
export async function upsertMaterial({ categoryRecordId, categoryCode, size, maker, unit }) {
    const parts = materialIdentityParts({ categoryCode, size, maker, unit });
    const lockKey = materialIdentityKey({ categoryCode, size, maker, unit });

    if (!lockKey || !categoryRecordId) {
        throw new Error(
            "upsertMaterial needs a category: identity is Category + Size + Maker + Unit since #356, " +
            "and a material without one has no Item Name and no Material Label. " +
            `Got categoryRecordId=${JSON.stringify(categoryRecordId ?? null)}, ` +
            `categoryCode=${JSON.stringify(parts.categoryCode)}.`
        );
    }

    return withKeyLock(lockKey, async () => {
        const existing = await getMaterialByKey({
            categoryCode: parts.categoryCode,
            size: parts.size,
            maker: parts.maker,
            unit: parts.unit,
        });
        if (existing) return existing;

        const record = await base(TABLES.MATERIALS).create({
            Category: [categoryRecordId],
            Size: parts.size,
            Maker: parts.maker,
            // Unit is a singleSelect: an empty string is not "no value" but a
            // request to create an empty option, which Airtable refuses with
            // `Insufficient permissions to create new select option ""`
            // (measured). Omit the key instead, as prItems.js/poItems.js do for
            // the same field (#111). typecast is deliberately never used on
            // this path — it would invent an option outside CANONICAL_UNITS.
            // In practice lib/materialsCache.js skips unit-less items before
            // reaching here; this stays correct rather than relying on that.
            ...(parts.unit ? { Unit: parts.unit } : {}),
        });

        return recordToMaterial(record);
    });
}
