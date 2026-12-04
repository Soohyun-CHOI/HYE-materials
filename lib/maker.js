// Who makes an item (#714): one row of `Makers` per maker, which `Materials` and `Asset Categories`
// link to through their `Maker` field instead of each holding the maker's name as typed text. One
// maker is one spelling on both axes, and a name corrected in `Makers` is corrected on every material
// and every catalog row that links it — the names those rows compute (`Material Name`, `Material
// Label`, `Item Name`) follow, since each reads the name through the link.
//
// THE NAME IS READ THROUGH A LOOKUP. `Maker Name`, on both tables, looks up the linked row's own
// `Maker Name`, so it rides every read of the row and costs nothing more. A lookup arrives as an
// array, one value per linked row; the link holds one maker by the hand toggle, so one value is the
// row's maker and none or several read as none — `lib/assetCategory.js:groupLevelOf`'s reading of
// its own two lookups, for its reason: a second maker on a row is a hand edit nothing here made.
//
// A ROW STILL TYPED IS READ AS IT IS TYPED, ON `Asset Categories` ALONE AND FOR A WHILE. The live
// base's catalog keeps its typed `Maker` until the production deployment holding this code is ready
// (`scripts/import/ran/add_makers_714.mjs --asset-categories`), because the code deployed before it
// would read a link as record ids on every Equipment & Tools screen. Until then the field this reads
// is absent and `Maker` is a string, which is the maker. Once both bases' catalogs hold the link —
// read by `verify-base-parity-534.mjs` or the script's own dry run — the string branch has no row
// left to read and goes, as `groupLevelOf`'s typed branch went in #555 (`docs/notes/backlog.md`).
// `Materials` holds the link on both bases from the same commit, so no material is read this way.
//
// ONE MAKER, ONE ROW, UNDER `textMatchKey`. `Kitz` and `KITZ ` are one maker, as they were one
// maker when each row typed its own (#629); the row holds the spelling the first writer gave it, or
// the catalog's (#722), and a writer naming a maker finds that row before it makes one
// (`lib/airtable/makers.js:findOrMakeMaker`).
//
// PURE AND OFFLINE-SAFE: it imports nothing, and both catalogs' readers import it.

/** The link from a material or a catalog row to its maker's row of `Makers` — named for the row it points at. */
export const MAKER_FIELD = "Maker";

/**
 * The maker's name: `Makers`' primary, and the lookup of it through `Maker` on `Materials` and
 * `Asset Categories` — one name for the one value, as `Category Code` is the code on both sides.
 */
export const MAKER_NAME_FIELD = "Maker Name";

/**
 * A row's maker off its record's fields: the one value `Maker Name` holds, `""` for none or for
 * several; a row whose `Maker` is still typed text (`Asset Categories` on a base not yet given the
 * link, the header) reads that text.
 */
export function makerNameOf(fields) {
    const held = fields ?? {};
    const looked = held[MAKER_NAME_FIELD];
    if (Array.isArray(looked)) return looked.length === 1 ? String(looked[0] ?? "") : "";
    const typed = held[MAKER_FIELD];
    return typeof typed === "string" ? typed : "";
}

/**
 * `Maker Name` as one string inside a formula. A lookup is an array there, and `TRIM()` or `LOWER()`
 * around one yields nothing at all (#416, `docs/notes/airtable-access.md`), so it is joined first.
 */
export const MAKER_NAME_TEXT = `ARRAYJOIN({${MAKER_NAME_FIELD}}, "")`;

