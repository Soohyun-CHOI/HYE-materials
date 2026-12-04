// How a material is picked from the catalog (#723), on every screen that names one: a request's
// item and its Edit and continue, a delivery's item recorded with no order, a request to a GC by
// what it is rather than by its number, and a retroactive request's item. `MaterialPicker` draws
// it; this holds what it offers, in what order, and its words.
//
// AS EQUIPMENT & TOOLS' ADD ITEMS PICKS A KIND, LEVEL FOR LEVEL. Add items' first step searches the
// catalog's names under two filter chips, its type and its category, and lists each name with what
// it leads to; its second step asks, among the rows under the name picked, the size and then the
// model, each only where the rows give a choice (`lib/assetCategory.js:searchCatalogNames`,
// `walkDetails`). A material is picked the same way: the first step searches the catalog's
// descriptions under one chip, the category — the catalog files a row under one level, where the
// assets catalog files a kind under two — and the second asks, among the rows under the
// description picked, its Size, then its Material Specification, then its Maker and then its Part
// Number, each only among several. A level holding one value is that value without asking, and a
// description whose rows are one row is that material as it is picked.
//
// WHY THIS IS NOT `walkDetails`. Add items asks a model — a maker and a part number together — even
// where one is left, since it says who made what is added, and its second step always stands,
// since it also asks the count and the job. A material's four levels are each its own choice and
// none is asked alone: the line a picked material is drawn with (`Material Name`) says its maker and
// its part number, and nothing else is asked. The two share their parts — the order sizes and words
// are offered in (`compareSizes`, `compareCatalogText`), a name's rank for what is typed
// (`nameRank`) and the app's one reading of a query (`lib/typedText.js`) — so where they agree
// there is one implementation.
//
// A CATALOG ROW ALONE. What is handed here is `GET /api/material-catalog`'s rows, each holding a
// `Material ID` (`lib/materialCatalog.js:unpackCatalogRow`); the materials made from the HQ tree
// before the catalog hold none and are never offered.
//
// PURE AND OFFLINE-SAFE: every import spells its extension.

import { ASSET_CATEGORY_COPY, compareCatalogText, compareSizes, nameRank } from "./assetCategory.js";
import { ASSET_REGISTRATION_COPY } from "./assetRegistration.js";
import { matchesTokens, normalizeItemText, searchTokens, textMatchKey } from "./typedText.js";

/** The levels the second step narrows by, in the order it asks them. */
export const MATERIAL_PICK_LEVELS = Object.freeze(["size", "specification", "maker", "partNumber"]);

/** The levels a word typed is looked for in, the description first. */
const SEARCHED_LEVELS = Object.freeze(["description", ...MATERIAL_PICK_LEVELS]);

/** The key of the description a row stands under: its category and its description. */
function descriptionKeyOf(row) {
    return `${row.category}\n${textMatchKey(row.description)}`;
}

/**
 * The categories the first step's chip offers: each one the catalog files a row under, by its
 * name, alphabetically. `categories` are the base's, `{ code, name }`.
 */
export function catalogCategoryOptions(rows, categories) {
    const held = new Set((rows || []).map((row) => row.category));
    return (categories || [])
        .filter((category) => held.has(category.code))
        .map((category) => ({ value: category.code, label: category.name }))
        .sort((a, b) => compareCatalogText(a.label, b.label));
}

/** The rows under one description, the rows the second step narrows between. */
export function materialRowsOf(rows, key) {
    return (rows || []).filter((row) => descriptionKeyOf(row) === key);
}

/**
 * The descriptions the first step lists for what is typed, under the category chosen (`""` for
 * any): with nothing typed, every one, so the list opens on the catalog to pick from, as Add
 * items' does.
 *
 * EVERY WORD TYPED IN ONE LEVEL OR ANOTHER OF ONE ROW, as Add items' search reads its words (#547):
 * a word is found where the description holds it, or else the size, the specification, the maker
 * or the part number, the first of them that does, and a description is listed where one of its
 * rows holds every word — so `ball valve kitz` finds Kitz's ball valves, and words two rows hold
 * apart name no material.
 *
 * THE DESCRIPTIONS HOLDING EVERY WORD FIRST, THEN THOSE HOLDING SOME, THEN THOSE FOUND BY THE OTHER
 * LEVELS ALONE, each group in `nameRank`'s order — the description typed in full, then those
 * beginning with it, then the rest — and each rank alphabetically, then by category.
 *
 * EACH SAYS WHERE IT STANDS WHERE THE CATALOG FILES THE SAME DESCRIPTION UNDER ANOTHER CATEGORY TOO,
 * and what found it where the description did not: `beside` is the category's name in that case,
 * then each value a word was found in, the levels in the order the second step asks them. `offers`
 * is what picking it leads to — the first level its rows give a choice at and how many they give —
 * and `chosen` what the second step opens with, each level a word was found at where the rows
 * answering hold one value there.
 */
export function searchCatalogDescriptions(rows, { category = "", typed = "", categoryNames = new Map() } = {}) {
    const words = searchTokens(typed);
    const groups = new Map();
    for (const row of rows || []) {
        const key = descriptionKeyOf(row);
        if (!groups.has(key)) groups.set(key, { key, category: row.category, description: normalizeItemText(row.description), rows: [] });
        groups.get(key).rows.push(row);
    }
    const categoriesOf = new Map();
    for (const group of groups.values()) {
        const word = textMatchKey(group.description);
        categoriesOf.set(word, (categoriesOf.get(word) ?? 0) + 1);
    }
    return [...groups.values()]
        .filter((group) => !category || group.category === category)
        .map((group) => ({ group, answer: answerOf(group, words) }))
        .filter(({ answer }) => answer !== null)
        .sort(
            (a, b) =>
                a.answer.group - b.answer.group ||
                a.answer.rank - b.answer.rank ||
                compareCatalogText(a.group.description, b.group.description) ||
                compareCatalogText(categoryNames.get(a.group.category) ?? a.group.category, categoryNames.get(b.group.category) ?? b.group.category)
        )
        .map(({ group, answer }) => {
            const place = (categoriesOf.get(textMatchKey(group.description)) ?? 0) > 1 ? [categoryNames.get(group.category) ?? group.category] : [];
            return {
                key: group.key,
                category: group.category,
                description: group.description,
                named: answer.named,
                beside: [...place, ...foundValues(answer.found)],
                offers: offerOf(group.rows),
                chosen: chosenBy(answer.found),
            };
        });
}

/**
 * How a description's rows answer the words typed, or null where none holds every word: `group` 0
 * where the description holds every word, 1 where it holds some and 2 where it holds none; `rank`
 * `nameRank`'s, of the description for the words it holds, or of the best value found for the rest;
 * `named` the words the description holds; `found` each row holding the rest, with the level each
 * word was found at.
 */
function answerOf(group, words) {
    const key = textMatchKey(group.description);
    const held = words.filter((word) => matchesTokens(key, [word]));
    const rest = words.filter((word) => !held.includes(word));
    const found = [];
    for (const row of group.rows) {
        const levelOf = new Map();
        for (const word of rest) {
            const level = MATERIAL_PICK_LEVELS.find((each) => matchesTokens(textMatchKey(row[each]), [word]));
            if (level) levelOf.set(word, level);
        }
        if (levelOf.size === rest.length) found.push({ row, levelOf });
    }
    if (found.length === 0) return null;
    const named = held.join(" ");
    if (rest.length === 0) return { group: 0, rank: nameRank(group.description, named), named, found: [] };
    if (held.length > 0) return { group: 1, rank: nameRank(group.description, named), named, found };
    const rankOf = ({ row, levelOf }) =>
        Math.max(...[...new Set(levelOf.values())].map((level) => nameRank(row[level], rest.filter((word) => levelOf.get(word) === level).join(" "))));
    return { group: 2, rank: Math.min(...found.map(rankOf)), named, found };
}

/** The values the words the description does not hold were found in, level by level, each once. */
function foundValues(found) {
    const values = [];
    for (const level of MATERIAL_PICK_LEVELS) {
        const at = new Map();
        for (const { row, levelOf } of found) {
            if (![...levelOf.values()].includes(level)) continue;
            const key = textMatchKey(row[level]);
            if (!at.has(key)) at.set(key, normalizeItemText(row[level]));
        }
        values.push(...[...at.values()].sort(level === "size" ? compareSizes : compareCatalogText));
    }
    return values;
}

/**
 * What the second step opens with chosen: every level up to the last one a word was found at, where
 * the rows the words found hold one value there — so a part number typed opens on its one material,
 * its size and the rest with it, since a level is offered once those before it are settled (Add
 * items' rule for a model's size, #547); and a size typed opens on that size with the rest still
 * to choose.
 */
function chosenBy(found) {
    const reached = Math.max(-1, ...found.flatMap(({ levelOf }) => [...levelOf.values()].map((level) => MATERIAL_PICK_LEVELS.indexOf(level))));
    const chosen = {};
    for (const level of MATERIAL_PICK_LEVELS.slice(0, reached + 1)) {
        const values = new Set(found.map(({ row }) => textMatchKey(row[level])));
        if (values.size === 1) chosen[level] = [...values][0];
    }
    return chosen;
}

/** What picking a description leads to: the first level its rows give a choice at, and how many. */
function offerOf(rows) {
    const first = walkMaterialLevels(rows).levels.find(({ asked }) => asked);
    return first ? { level: first.level, count: first.options.length } : null;
}

/**
 * One level's options among the rows standing: each value once, as typed text is compared and in
 * the spelling of the first row giving it — the sizes in `compareSizes`' order and the rest
 * alphabetically — and `None` after them where a row gives none beside rows that do.
 */
function optionsOf(rows, level) {
    const values = new Map();
    let blank = false;
    for (const row of rows) {
        const key = textMatchKey(row[level]);
        if (key === "") blank = true;
        else if (!values.has(key)) values.set(key, normalizeItemText(row[level]));
    }
    const compare = level === "size" ? compareSizes : compareCatalogText;
    return [
        ...[...values].map(([value, label]) => ({ value, label })).sort((a, b) => compare(a.label, b.label)),
        ...(blank ? [{ value: "", label: MATERIAL_PICK_COPY.leftEmpty, empty: true }] : []),
    ];
}

/**
 * The second step over the rows under one description: each level's options among the rows the
 * levels before it leave, and the material once every level holds a value.
 *
 * A LEVEL IS OFFERED ONCE THE ONE BEFORE IT IS SETTLED, AND ASKED ONLY AMONG SEVERAL: one option is
 * its value without asking, and the step draws it not at all. `chosen` is what the reader chose,
 * `{ size, specification, maker, partNumber }`, an option's value each — `""` for `None` — and a
 * choice an earlier one has since taken away is read as never made, so the level starts again
 * rather than holding a value no row has. A level's `value` is null while it is still to choose,
 * and `material` is the row once every level holds one — the one row, the catalog naming no two
 * rows alike.
 */
export function walkMaterialLevels(rows, chosen = {}) {
    let standing = rows || [];
    const levels = [];
    for (const level of MATERIAL_PICK_LEVELS) {
        if (standing.length === 0) {
            levels.push({ level, asked: false, options: [], value: null });
            continue;
        }
        const options = optionsOf(standing, level);
        const held = chosen[level];
        const value = options.some((option) => option.value === held) ? held : options.length === 1 ? options[0].value : null;
        levels.push({ level, asked: options.length > 1, options, value });
        standing = value === null ? [] : standing.filter((row) => textMatchKey(row[level]) === value);
    }
    return { levels, material: standing[0] ?? null };
}

/** The refusals a press of the second step earns: each level asked and still to choose, keyed by level. */
export function levelRefusals(levels) {
    return Object.fromEntries(levels.filter(({ asked, value }) => asked && value === null).map(({ level }) => [level, MATERIAL_PICK_COPY.levelNoneChosen[level]]));
}

/**
 * Every word the picker says. Add items' own where the act is the same — `Back`, `Cancel`, the
 * search's ×, the category chip's × and `None` — read from its modules rather than spelled again.
 */
export const MATERIAL_PICK_COPY = {
    // The opener on a row naming no material yet, and the one beside a material named.
    open: "Choose material",
    change: "Change",
    // The dialog's title, the opener's act.
    heading: "Choose a material",
    // The search's label and placeholder: what a site knows a material by, as Add items' says
    // `Name, maker or part #` (#547).
    searchLabel: "Description, maker or part #",
    resultsLabel: "Materials",
    categoryLabel: "Category",
    // The line where the list stands while the catalog is on its way, and if it does not come.
    loading: "Loading the catalog…",
    failed: "The catalog didn't load. Close this and try again.",
    noneMatches: (typed, place) => ["No material matches ", { typed }, ` in ${place}.`],
    anyCategory: "any category",
    // What a description leads to, at its row's end: the first level its rows give a choice at.
    offered: {
        size: (n) => `${n} sizes`,
        specification: (n) => `${n} specifications`,
        maker: (n) => `${n} makers`,
        partNumber: (n) => `${n} part #s`,
    },
    // Each level's word, `Materials."Material Specification"` said `Specification` and `"Part
    // Number"` `Part #`, as the assets axis says it (`docs/notes/naming.md`).
    levelLabel: { size: "Size", specification: "Specification", maker: "Maker", partNumber: "Part #" },
    levelNoneChosen: { size: "Choose a size", specification: "Choose a specification", maker: "Choose a maker", partNumber: "Choose a part #" },
    leftEmpty: ASSET_CATEGORY_COPY.leftEmpty.size,
    clearSearch: ASSET_CATEGORY_COPY.clearSearch,
    clearCategory: ASSET_CATEGORY_COPY.clearFilter.level2,
    back: ASSET_REGISTRATION_COPY.back,
    cancel: ASSET_REGISTRATION_COPY.cancel,
    choose: "Choose",
    // A request's submit, of a row naming no material.
    unpicked: "Choose a material for every item.",
    // A request's row naming no material, before the line it was stored with: one saved before
    // the catalog, and a retroactive request's row covering an invoice item on no order (#674),
    // made from the vendor's invoice minutes ago — told apart, as the HQ tree's picker told them.
    fromBeforeTheCatalog: "This item was saved before the catalog. Choose its material to continue.",
    fromInvoice: "This item is from the vendor's invoice. Choose its material to continue.",
};
