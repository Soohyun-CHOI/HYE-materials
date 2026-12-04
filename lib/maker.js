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
// THE LINK IS THE ONE SHAPE. Both tables hold it on both bases since 2026-12-04
// (`scripts/import/ran/add_makers_714.mjs`), so a `Maker` that is a string is no maker: the text
// each row typed was kept as `Maker (typed)` until it was deleted by hand on both bases. A typed
// string was read as typed until both catalogs held the link, as `groupLevelOf`'s typed level was
// until #555.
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
 * A row's maker off its record's fields: the one value `Maker Name` holds, `""` for none, for
 * several, or for a record read without it — never `Maker`'s record ids, nor a string under that
 * name (the header).
 */
export function makerNameOf(fields) {
    const looked = (fields ?? {})[MAKER_NAME_FIELD];
    return Array.isArray(looked) && looked.length === 1 ? String(looked[0] ?? "") : "";
}

/**
 * `Maker Name` as one string inside a formula. A lookup is an array there, and `TRIM()` or `LOWER()`
 * around one yields nothing at all (#416, `docs/notes/airtable-access.md`), so it is joined first.
 */
export const MAKER_NAME_TEXT = `ARRAYJOIN({${MAKER_NAME_FIELD}}, "")`;

