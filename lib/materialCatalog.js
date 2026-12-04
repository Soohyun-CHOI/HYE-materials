// The materials catalog's rows (#722): what a row of `Materials` loaded from Soo's catalog holds,
// and the name it is called by.
//
// A SECOND KIND OF `Materials` ROW. The app has made materials from the HQ tree since #356 — a row
// keyed by `Category` + `Size` + `Maker` + `Unit` (`lib/materialIdentity.js`) — and the catalog's
// 3,955 rows stand beside them, each with a `Material ID`, `HYE-MAT-{category code}-{five digits}`,
// that does not change once loaded. A catalog row has no `Category`, the HQ link, and an app-made row
// no `Material ID`, which is how a reader tells them apart (`lib/airtable/materials.js`). Which a
// request picks from, and their becoming one kind, are #723's; minting the next ID is #724's.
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
    catalogCategory: "Catalog Category",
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

/** The catalog's categories, the first thing a row is filed under, and their two fields. */
export const CATALOG_CATEGORIES_TABLE = "Material Catalog Categories";
export const CATALOG_CATEGORY_FIELDS = Object.freeze({ name: "Category Name", code: "Category Code" });

/** What a catalog ID looks like: the category's three-letter code, then five digits. */
export const MATERIAL_ID_PATTERN = /^HYE-MAT-([A-Z]{3})-(\d{5})$/;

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
