import { base, TABLES, findByRecordIds } from "./client";
import { andSearchAll, orByField } from "../airtableFormula";
import { MAKER_NAME_FIELD, makerNameOf } from "../maker";
import { CATALOG_CATEGORY_FIELDS, MATERIAL_CATALOG_FIELDS, MATERIAL_NAME_FIELD } from "../materialCatalog";

/**
 * Materials is the ITEM-IDENTITY table (#18): one row per distinct material. Vendor is deliberately
 * NOT part of it — a material bought from two vendors is one material with two prices, which is
 * what the Material Prices table holds (see materialPrices.js). That split is what lets purchase
 * history and on-order quantity aggregate ACROSS vendors while price stays per-vendor.
 *
 * EVERY MATERIAL A SCREEN OFFERS IS A ROW OF THE MATERIALS CATALOG SINCE #723. Loaded from Soo's
 * catalog by `scripts/import/ran/load_material_catalog_722.mjs` (#722), each carries a `Material ID`,
 * its `Category`, `Description`, `Size`, `Material Specification`, `Part Number` (#725), `Maker`
 * (#714), `Unit` and `Interchange Group`, and is named by `Material Name`, a formula over them
 * (`lib/materialCatalog.js`). A request, a delivery and a request to a GC pick one
 * (`lib/materialPick.js`) and link it, so nothing here finds a material by what it is or makes one:
 * `upsertMaterial`, which made a row of the HQ tree's `Category` + `Size` + `Maker` + `Unit` for
 * each new item an order carried (#18, #356, #629), went with #723, and adding a material the
 * catalog lacks is #724's.
 *
 * THE 77 MATERIALS MADE THAT WAY STAY, AS THEY WERE. They hold no `Material ID`, and are named by
 * `Item Name` — a lookup through the HQ tree's link until it is converted to text by hand after
 * #723's deployment (`docs/notes/materials.md`) — with their `Size` and `Maker`
 * (`lib/materialIdentity.js:materialNameOf`). Their orders, prices, deliveries and stock still
 * name them, so every reader here reads them as before, and no picker offers them: the catalog's
 * reads below ask for a `Material ID`.
 *
 * NOTHING HERE WRITES A MATERIAL. Every field of a row is the catalog's, a formula, a lookup or a
 * rollup, or a link maintained from its far side.
 */

/**
 * A lookup field arrives as a single-element array off a record and as a bare string from a plain
 * text field — `Item Name` is the first until it is converted by hand and the second after, and
 * this reads either.
 */
function firstOf(value) {
    return Array.isArray(value) ? value[0] : value;
}

export async function getMaterialByRecordId(recordId) {
    return recordToMaterial(await base(TABLES.MATERIALS).find(recordId));
}

/**
 * The materials a list of ids names, one query per 50 ids rather than a `find()` per material, in
 * no particular order: a job's inventory (#675) sorts by the line each prints, and a writer naming
 * a picked material (#723) asks each one's row by its id.
 */
export async function getMaterialsByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.MATERIALS, recordIds)).map(recordToMaterial);
}

const F = MATERIAL_CATALOG_FIELDS;

/**
 * The catalog rows a list of `Material ID`s names, one query per 50, keyed by that id. For a script
 * that names the materials it seeds or verifies with (#723): a `Material ID` is the same on both
 * bases and across a reload, where a record id is neither. An id the catalog lacks is simply
 * absent, and the caller says so.
 */
export async function getMaterialsByMaterialIds(materialIds) {
    const wanted = Array.from(new Set((materialIds || []).filter(Boolean)));
    const found = new Map();
    for (let i = 0; i < wanted.length; i += 50) {
        const records = await base(TABLES.MATERIALS)
            .select({ filterByFormula: orByField(F.materialId, wanted.slice(i, i + 50)) })
            .all();
        for (const record of records) {
            const material = recordToMaterial(record);
            found.set(material.materialId, material);
        }
    }
    return found;
}

/** The fields a picker's row is read with, and nothing else. */
const CATALOG_ROW_FIELDS = [F.materialId, F.description, F.size, F.specification, MAKER_NAME_FIELD, F.partNumber, F.unit, MATERIAL_NAME_FIELD];

/**
 * Every row of the materials catalog, as a picker offers it (#723): the rows holding a
 * `Material ID`, and of each the fields `lib/materialCatalog.js:CATALOG_ROW_KEYS` names. A hundred
 * to a read, so forty reads for the catalog's 3,955 rows — which is why its one reader,
 * `lib/materialCatalog.server.js`, keeps the answer rather than asking again.
 *
 * THE MARK IS SPELLED IN THE QUERY rather than held in a constant, as in every query here, since a
 * filter interpolating one fails `offline/formula-escaping.mjs`, which cannot see what a constant
 * holds.
 */
export async function readCatalogRows() {
    const records = await base(TABLES.MATERIALS).select({ filterByFormula: `NOT({Material ID} = "")`, fields: CATALOG_ROW_FIELDS }).all();
    return records.map((record) => ({
        id: record.id,
        materialId: record.get(F.materialId) ?? "",
        description: record.get(F.description) ?? "",
        size: record.get(F.size) ?? "",
        specification: record.get(F.specification) ?? "",
        maker: makerNameOf(record.fields),
        partNumber: record.get(F.partNumber) ?? "",
        unit: record.get(F.unit) ?? "",
        materialName: record.get(MATERIAL_NAME_FIELD) ?? "",
    }));
}

/** The catalog's categories, `{ code, name }` each — fourteen rows, one read. */
export async function readCatalogCategories() {
    const records = await base(TABLES.MATERIAL_CATEGORIES)
        .select({ fields: [CATALOG_CATEGORY_FIELDS.code, CATALOG_CATEGORY_FIELDS.name] })
        .all();
    return records
        .map((record) => ({ code: record.get(CATALOG_CATEGORY_FIELDS.code) ?? "", name: record.get(CATALOG_CATEGORY_FIELDS.name) ?? "" }))
        .filter((category) => category.code);
}

/**
 * Whether any material the price screen lists exists at all (#19) — one row asked for, so one read
 * whatever the catalog holds. The price screen uses it to tell "nothing matches what you typed"
 * apart from "nothing is indexed yet", which are different answers and read very differently to
 * someone who has been buying this material for years.
 *
 * THE SCREEN LISTS A MATERIAL SOMETHING HAS PRICED, AND THE MATERIALS MADE BEFORE THE CATALOG (#723),
 * here and in `searchMaterials`: a catalog row has a price once an order names it, so the 3,955
 * the catalog loaded with stay off the list until one does; and a material made before the catalog
 * was listed from the day it was made, priced or not, and is listed as it was. Until #723 the
 * screen listed those alone, since nothing ordered a catalog row.
 */
export async function anyMaterialIndexed() {
    const records = await base(TABLES.MATERIALS)
        .select({ filterByFormula: `OR({Material ID} = "", NOT({Material Prices} & "" = ""))`, fields: ["Material ID"], maxRecords: 1 })
        .firstPage();
    return records.length > 0;
}

/**
 * Whether the catalog holds a material whose name carries every token (#723) — one row asked for,
 * one read — so the price screen can say, of words that list nothing, whether the catalog has such
 * a material and nothing has ordered it yet, or has none. Asked only of words that listed nothing.
 */
export async function anyCatalogMaterialMatches(tokens) {
    if (!Array.isArray(tokens) || tokens.length === 0) return false;
    const records = await base(TABLES.MATERIALS)
        .select({ filterByFormula: `AND(NOT({Material ID} = ""), ${andSearchAll(SEARCHED_FIELDS, tokens)})`, fields: ["Material ID"], maxRecords: 1 })
        .firstPage();
    return records.length > 0;
}

/**
 * The fields a typed query is matched against: `Material Label`, which is a catalog row's
 * `Material Name` and an earlier material's `<item name>_Size_Maker_Unit` (#629, #722).
 * `Category Path` stood beside it from #416 to #723, the HQ tree's path, so a branch word reached
 * the rows under it; a catalog row's name holds its own words — `Ball Valve`, `SCH40` — and the
 * tree went with #723.
 */
const SEARCHED_FIELDS = ["Material Label"];

/**
 * Identity rows for #19's price screen — matched when tokens are given, and the whole list when
 * they are not.
 *
 * **No tokens means BROWSE, not "no results".** The screen shows the list under the search bar
 * before anything is typed, so an empty query is a legitimate request for everything rather than
 * an empty search. Note the contrast with `andSearchAll`, whose empty-needle case deliberately
 * yields `FALSE()`: that is the right contract for a predicate builder, so the browse case asks
 * for the listed rows alone instead of for a match-all.
 *
 * Browse order is alphabetical by `Material Label`, sorted server-side so the cap below takes the
 * first N of a stable order rather than an arbitrary N. Alphabetical rather than
 * most-recently-priced because the dates live on Material Prices, one level down, and the cap is
 * applied before those are fetched — ordering by them would mean capping on a figure this query
 * cannot see.
 *
 * Tokens come from lib/materialPriceView.js:buildSearchTokens and are AND-ed, each as a
 * case-insensitive substring of the label. Matching the LABEL rather than a name alone is what
 * makes `ball valve 2"` find a row regardless of the order the words were typed; a token can match
 * the size or the unit, which buildSearchTokens explains is acceptable rather than a defect.
 * Every token is interpolated, so every token goes through formulaString — inside `andSearchAll` —
 * and `2"` is a completely ordinary thing to type here.
 *
 * `limit` bounds both the page and the follow-up queries that fan out from these rows:
 * lib/materialPriceView.server.js batches by record id, and an unbounded result set would grow
 * those OR-lists without bound. A truncated result is reported to the caller rather than silently
 * trimmed.
 */
export async function searchMaterials(tokens, { limit = 25 } = {}) {
    const browsing = !Array.isArray(tokens) || tokens.length === 0;

    // The rows the screen lists, browsing or matching — the mark spelled in each query, as in
    // `readCatalogRows`.
    const shape = {
        sort: [{ field: "Material Label", direction: "asc" }],
        // One more than the limit, so "there are more" is known rather than guessed from a
        // full page.
        maxRecords: limit + 1,
    };
    const records = await base(TABLES.MATERIALS)
        .select(
            browsing
                ? { ...shape, filterByFormula: `OR({Material ID} = "", NOT({Material Prices} & "" = ""))` }
                : {
                      ...shape,
                      filterByFormula: `AND(OR({Material ID} = "", NOT({Material Prices} & "" = "")), ${andSearchAll(SEARCHED_FIELDS, tokens)})`,
                  }
        )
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
        // A material made before the catalog is named by `Item Name`, a lookup through the HQ tree
        // until it is converted to text by hand (#723) — `firstOf` reads either. A catalog row's is
        // empty: it is named by `Material Name`.
        itemName: firstOf(record.get("Item Name")),
        size: record.get("Size"),
        // The maker's name through the link (#714), `""` for none.
        maker: makerNameOf(record.fields),
        unit: record.get("Unit"),
        // #722 — the catalog's own fields. `materialId` is what marks a catalog row, `materialName`
        // the line a screen prints for one (`lib/materialIdentity.js:materialNameOf`), and the
        // description, specification and part number what an order freezes beside its size and
        // maker (#723, `lib/poGeneration.js`). Each is empty on a material made before the catalog.
        materialId: record.get(F.materialId) ?? "",
        materialName: record.get(MATERIAL_NAME_FIELD) ?? "",
        description: record.get(F.description) ?? "",
        specification: record.get(F.specification) ?? "",
        // #725 — read beside the maker where one GC material # stands for several materials, so the
        // site tells them apart.
        partNumber: record.get(F.partNumber) ?? "",
        // A reverse-link, written from the far side. `materialPrices` was its pair and is gone
        // (#182): nothing walked it, because the price level is read by `getPricesForMaterials`,
        // which queries `Material Record ID` for a whole set of materials at once rather than
        // following one row's array.
        poItems: record.get("PO Items") || [],
        // #723 — the requested items naming this material, written from `PR Items."Material"`. A
        // demo seed reads it to know it has run before, its material being a catalog row that
        // stands whether or not anything has asked for it.
        prItems: record.get("PR Items") || [],
        // #699 — each GC's number for this material, one row per GC at most: what the writer of a new
        // number reads, under its lock, to ask whether the material already holds one at that GC.
        gcMaterialCodes: record.get("GC Material Codes") || [],
        // Rollups over PO Items; blank when nothing links here yet, which Airtable reports as
        // undefined rather than 0. `Ordered Qty` sums the ordered items' own, each 0 on a withdrawn
        // order — `Committed Qty` until #685.
        orderedQty: record.get("Ordered Qty"),
        invoicedQty: record.get("Invoiced Qty"),
        uninvoicedQty: record.get("Uninvoiced Qty"),
    };
}
