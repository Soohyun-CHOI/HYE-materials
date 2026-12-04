// The materials catalog's rows (#722): what a row of `Materials` loaded from Soo's catalog holds,
// and the name it is called by.
//
// THE ONE KIND OF `Materials` ROW A SCREEN OFFERS SINCE #723. The catalog's 3,955 rows each hold a
// `Material ID`, `HYE-MAT-{category code}-{five digits}`, that does not change once loaded, and every
// material a request, a delivery or a request to a GC names is picked from them
// (`lib/materialPick.js`). The materials the app made from the HQ tree before them (#356) — 77 on the test base — hold no
// `Material ID` and stay as they were, named by their copies and offered by no screen
// (`lib/airtable/materials.js`). Minting the next ID, and adding a material the catalog lacks, are
// #724's.
//
// THE NAME IS A FORMULA, AND THIS IS ITS ONLY SPELLING. `Material Name` is computed by the base from
// the row's own fields and its maker's row, so a maker corrected in `Makers` (#714) renames every
// material it makes, and #724's new rows are named by the same rule with nothing written. The
// expression is generated here and PATCHed by `scripts/import/ran/add_material_catalog_722.mjs`;
// `composeMaterialName` is its twin in JavaScript, which the load holds every row of the file to and
// the script holds the base's answer to. The rule is the catalog's own, read off its 3,955 names:
// `{Description} {Size}, {Material Specification}, {Maker} ({Part Number})`, a part left out with the
// separator before it.
//
// PURE AND OFFLINE-SAFE: it imports `./maker.js` with the extension spelled out.

import { MAKER_FIELD, MAKER_NAME_TEXT } from "./maker.js";

/** The fields a catalog row is loaded with, by what each holds — `Size`, `Part Number` and `Unit` are the app-made rows' fields too. */
export const MATERIAL_CATALOG_FIELDS = Object.freeze({
    materialId: "Material ID",
    category: "Category",
    description: "Description",
    size: "Size",
    specification: "Material Specification",
    partNumber: "Part Number",
    maker: MAKER_FIELD,
    unit: "Unit",
    interchangeGroup: "Interchange Group",
});

/** The computed name's field, a formula over the rest. */
export const MATERIAL_NAME_FIELD = "Material Name";

/**
 * The catalog's categories, the first thing a row is filed under, and their two fields —
 * `Material Catalog Categories` until #723 gave it the name the HQ tree's table held.
 */
export const CATALOG_CATEGORIES_TABLE = "Material Categories";
export const CATALOG_CATEGORY_FIELDS = Object.freeze({ name: "Category Name", code: "Category Code" });

/** What a catalog ID looks like: the category's three-letter code, then five digits. */
export const MATERIAL_ID_PATTERN = /^HYE-MAT-([A-Z]{3})-(\d{5})$/;

/** The category code a catalog ID files its row under, or "" for anything else. */
export function categoryCodeOf(materialId) {
    return MATERIAL_ID_PATTERN.exec(String(materialId ?? ""))?.[1] ?? "";
}

/**
 * A catalog row as `GET /api/material-catalog` hands it to the picker (#723): a list of values in
 * this order rather than an object, since the whole catalog travels at once and a key on each of
 * 3,955 rows would be most of what travels. `packCatalogRow` writes one on the server and
 * `unpackCatalogRow` reads it in the browser, both from this one list, so the two cannot disagree
 * about a place.
 */
export const CATALOG_ROW_KEYS = Object.freeze(["id", "materialId", "description", "size", "specification", "maker", "partNumber", "unit", "materialName"]);

export function packCatalogRow(row) {
    return CATALOG_ROW_KEYS.map((key) => row?.[key] ?? "");
}

/** A packed row read back, with its category's code off its ID. */
export function unpackCatalogRow(values) {
    const row = Object.fromEntries(CATALOG_ROW_KEYS.map((key, index) => [key, values?.[index] ?? ""]));
    return { ...row, category: categoryCodeOf(row.materialId) };
}

/** A field as a formula says it, trimmed. */
const trimmed = (name) => `TRIM({${name}})`;
const F = MATERIAL_CATALOG_FIELDS;
const HEAD = `TRIM(${trimmed(F.description)} & " " & ${trimmed(F.size)})`;
const WITH_SPECIFICATION = `${HEAD} & IF(AND(${HEAD}, ${trimmed(F.specification)}), ", ") & ${trimmed(F.specification)}`;
const MAKER = `TRIM(${MAKER_NAME_TEXT})`;
const WITH_MAKER = `${WITH_SPECIFICATION} & IF(AND(${WITH_SPECIFICATION}, ${MAKER}), ", ") & ${MAKER}`;

/**
 * `Materials."Material Name"`'s expression: the description and the size, a space between; then
 * a comma and the specification; then a comma and the maker; then the part number in parentheses.
 * A blank part is left out with the separator before it. The maker is its lookup's one name
 * (`lib/maker.js`), joined before it is trimmed.
 *
 * EMPTY ON A ROW WITH NO `Material ID`. A material the app made holds a size and a maker too, and
 * named by this rule without its category it would read `2", Kitz`; `lib/materialIdentity.js:
 * materialNameOf` takes a name where there is one, so the formula gives one to a catalog row alone.
 */
export const MATERIAL_NAME_FORMULA = `IF(${trimmed(F.materialId)}, TRIM(${WITH_MAKER} & IF(${trimmed(F.partNumber)}, " (" & ${trimmed(F.partNumber)} & ")")), "")`;

/** The name the formula above gives a catalog row, in JavaScript: `{ description, size, specification, maker, partNumber }`. */
export function composeMaterialName(row) {
    const part = (key) => String(row?.[key] ?? "").trim();
    const head = [part("description"), part("size")].filter(Boolean).join(" ");
    const named = [head, part("specification"), part("maker")].filter(Boolean).join(", ");
    const partNumber = part("partNumber");
    return (partNumber ? `${named} (${partNumber})` : named).trim();
}
