// The HQ tree's names and label rule, as the scripts here that built and filled it used them.
//
// WHY A COPY IN `ran/`. `lib/materialCategory.js` held these for the app and for four
// scripts — `create_material_categories_354.mjs`, `add_material_category_356.mjs`,
// `add_category_item_name_415.mjs` and `retype_item_names_416.mjs` — and #723 retired the
// tree from the app: a request item links a row of the materials catalog (#722) since, and the
// module went with `/admin/categories/new`, the picker and every reader. The four scripts are
// done, and `ran/` keeps what it holds runnable, so what they import moved here unchanged
// rather than going with the module. Nothing outside this directory may import it: the app has
// no reading of the tree, and a second copy of a live rule is what CLAUDE.md's "One rule, one
// implementation" forbids. This one has no first.
//
// THE TABLE THEY NAME IS `HQ_TREE_TABLE`. #722 renamed the tree's table to
// `Material Categories (HQ tree)` and gave `Material Categories` to the catalog's fourteen
// categories, so a script still naming the old one would read or write the catalog's. The
// tree's table, its links and its lookups are deleted by hand after #723 deploys
// (`docs/notes/materials.md`), and every one of the four stops at `not found` from then.
//
// Offline-safe: imports nothing.

/** The HQ tree's table since #722, the name the four scripts above read and write. */
export const HQ_TREE_TABLE = "Material Categories (HQ tree)";

/**
 * The four levels of HQ's tree, outermost first, as the pair of column names
 * each one occupies on `Material Categories` and in the committed CSV.
 *
 * The codes are `singleLineText` and never `number`: 427 of the 777 rows carry a
 * leading zero at every level (`01`, `0101`, `0101001`, `0101001001`), and a
 * numeric column silently drops it, which would make `01` and `1` the same
 * category and misfile everything under it.
 */
export const CATEGORY_LEVELS = Object.freeze([
    Object.freeze({ code: "Level 1 Code", name: "Level 1 Category" }),
    Object.freeze({ code: "Level 2 Code", name: "Level 2 Category" }),
    Object.freeze({ code: "Level 3 Code", name: "Level 3 Category" }),
    Object.freeze({ code: "Level 4 Code", name: "Level 4 Category" }),
]);

/**
 * The leaf level's code is the natural key of a category row — unique across all
 * 777 — and the field `Materials."Category Code"` looks up in #356, since
 * `filterByFormula` cannot compare a link field against a record id.
 *
 * IT DOES NOT ENCODE ITS ANCESTORS. 11 of the 777 rows break prefix nesting
 * outright, so slicing this string is not a way to reach a parent; a category is
 * narrowed by its stored level columns and never by cutting a code. The offline
 * check asserts that non-nesting by count, so the day somebody reads these codes
 * as hierarchical they are told otherwise.
 */
export const CATEGORY_LEAF_CODE = CATEGORY_LEVELS[CATEGORY_LEVELS.length - 1].code;

/**
 * The readable name a category carries, as a person says it (#415) — the column
 * in the committed CSV and the `singleLineText` field the import fills from it.
 *
 * A STORED VALUE AND NOT A SECOND FORMULA, which is the whole difference between
 * this and `Category Label` beside it. The label is composed from the four level
 * columns by one rule, so a category added by hand gets one for free; these names
 * come from eight templates HQ writes them with — `Tube, SUS 304, AP` takes three
 * levels in order, `Tank Fabrication & Installation, Custom Fabrication &
 * Delivery` takes two out of order, and others append a word no level holds — so
 * no expression computes them and the CSV is the source. A path added by hand
 * therefore arrives with a label and WITHOUT one of these, which is a real
 * consequence rather than an oversight: `docs/notes/materials.md` records it.
 *
 * THE SAME NAME AS `Materials."Item Name"` ON PURPOSE. That field is a lookup
 * through `Category`, reading `Category Label` today, and #416 repoints it here —
 * so the source and the lookup end up carrying one name where they disagree now.
 *
 * `Material Categories` ALSO CARRIES A `Template` COLUMN IN THE CSV AND NOT IN THE
 * BASE. It records which of the eight shapes produced a name, which is provenance
 * for whoever maintains the catalog and not a value this app has any reading of.
 */
export const CATEGORY_ITEM_NAME = "Item Name";

/**
 * Between two segments of a composed label.
 *
 * ` > ` rather than ` / ` because 28 of the 770 distinct category names already
 * contain a spaced slash — `Bolts / Nuts / Washers`, `Slip On / RF`, `Machined /
 * Fabricated` — spread over 85 of the rows, so a slash-joined path reads as more
 * levels than it has: `Stainless Steel (SUS) / Pipe / SUS 304 / Machined /
 * Fabricated` is four levels wearing five. The 14 names carrying an unspaced
 * slash (`AP/MP`, `NBR/EPDM …`) never collide with either candidate.
 *
 * No name contains an angle bracket at all, so joining with this separator is
 * injective: two rows share a label only if they share all four segments, which
 * makes the uniqueness of the 777 labels a property of the separator rather than
 * a property of today's data.
 */
const CATEGORY_LABEL_SEPARATOR = " > ";

/**
 * A level whose name is one of these adds nothing to the path and is dropped.
 * They are placeholders in HQ's tree rather than categories — `Standard` fires
 * 141 times and `Other` 51 across the four levels.
 */
const CATEGORY_LABEL_SKIPPED = Object.freeze(["Standard", "Other"]);

/**
 * The composed label for one category row, keyed by the column names above.
 *
 * The first level is always kept; each following level is kept unless it is
 * blank, is one of the skipped words, or repeats THE SEGMENT LAST KEPT — not the
 * previous level, which may itself have been dropped. The two readings agree on
 * every one of the 777 rows committed today and diverge only on a path like
 * `PVC / Pipe / Standard / Pipe`, where the segment-last-kept reading gives
 * `PVC > Pipe` and the previous-level one gives `PVC > Pipe > Pipe`. This is the
 * reading the issue states, and it is also the one that cannot emit two
 * identical adjacent segments.
 */
export function composeCategoryLabel(row) {
    return keptCategorySegments(row).join(CATEGORY_LABEL_SEPARATOR);
}

/**
 * The segments the rule above keeps, before they are joined (#368).
 *
 * SPLIT OUT BECAUSE A SECOND READER WANTED THE SEGMENTS RATHER THAN THE LABEL.
 * `lib/materialCategoryCreation.js:draftItemName` proposed an item name to whoever was
 * adding a path until #723 retired both, and the shape HQ's most common template writes is this list
 * without its first element, joined with `, ` — so deriving the draft from here
 * means the draft and the label cannot disagree about which levels count. The
 * alternative was a second loop with the same three drop clauses in it, which is
 * the duplication CLAUDE.md's own section is about, and it would have drifted the
 * first time one of the clauses moved.
 *
 * `composeCategoryLabel`'s behavior was unchanged by the split, and
 * `offline/material-categories.mjs` pinned it by value on seven paths until #723.
 */
function keptCategorySegments(row) {
    const kept = [];

    for (const level of CATEGORY_LEVELS) {
        const value = row[level.name];
        if (kept.length === 0) {
            kept.push(value);
            continue;
        }
        if (isDropped(value, kept[kept.length - 1])) continue;
        kept.push(value);
    }

    return kept;
}

/** Whether a following level adds nothing to the path. */
function isDropped(value, lastKept) {
    if (value === "" || value === undefined || value === null) return true;
    if (CATEGORY_LABEL_SKIPPED.includes(value)) return true;
    return value === lastKept;
}

// ---------------------------------------------------------------------------
// The same rule as an Airtable formula
// ---------------------------------------------------------------------------

const field = (name) => `{${name}}`;
const literal = (text) => `"${text}"`;

/**
 * The predicate `isDropped` above, over one level and an expression for the
 * segment last kept. Airtable has no variables, so `lastKept` arrives as a
 * whole expression and is substituted wherever it appears — which is why the
 * fourth level's clause is the long one.
 */
function droppedFormula(level, lastKept) {
    const value = field(level.name);
    const clauses = [
        `${value} = ""`,
        ...CATEGORY_LABEL_SKIPPED.map((word) => `${value} = ${literal(word)}`),
        `${value} = ${lastKept}`,
    ];
    return `OR(${clauses.join(", ")})`;
}

/** An expression for the segment last kept after level `index` is considered. */
function lastKeptFormula(index) {
    if (index === 0) return field(CATEGORY_LEVELS[0].name);
    const previous = lastKeptFormula(index - 1);
    const value = field(CATEGORY_LEVELS[index].name);
    return `IF(${droppedFormula(CATEGORY_LEVELS[index], previous)}, ${previous}, ${value})`;
}

/** What level `index` contributes to the label: nothing, or the separator and itself. */
function segmentFormula(index) {
    const level = CATEGORY_LEVELS[index];
    const dropped = droppedFormula(level, lastKeptFormula(index - 1));
    return `IF(${dropped}, "", ${literal(CATEGORY_LABEL_SEPARATOR)} & ${field(level.name)})`;
}

/**
 * `Material Categories."Category Label"`, as the base computes it.
 *
 * Applied by `create_material_categories_354.mjs` in this directory, which PATCHes
 * it onto the field — a formula field's `options.formula` PATCHes cleanly (200,
 * measured in #281), while the field cannot be CREATED as a formula at all, so
 * the field starts as text and is converted by hand once. See
 * `docs/notes/materials.md`.
 */
export const CATEGORY_LABEL_FORMULA = [
    field(CATEGORY_LEVELS[0].name),
    ...CATEGORY_LEVELS.slice(1).map((_, offset) => segmentFormula(offset + 1)),
].join("\n  & ");
