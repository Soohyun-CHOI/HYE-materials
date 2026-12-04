// A maker is a row of `Makers`, read in one place (#714), and a catalog material is named by its
// own name (#722).
//
// WHAT THIS IS DEFENDING. `Materials."Maker"` and `Asset Categories."Maker"` are links since #714,
// and a link read the way the text was read — `record.get("Maker")` — is an array of record ids,
// which a screen prints as `recXXXXXXXXXXXXXX` or compares as nothing. So the name is read through
// the lookup `Maker Name` by one function, `lib/maker.js:makerNameOf`, which also reads a catalog
// row still typed on a base not yet given the link; and a writer names the maker's row through
// `lib/airtable/makers.js:findOrMakeMaker`, under the maker's own lock, which it takes before any
// lock of its own, since two locks are never nested (CLAUDE.md).
//
//   1. `makerNameOf` on every shape a record takes: the lookup's one value, none or several read
//      as none, a typed string read as typed, and a link with no lookup never read as its ids.
//   2. Nothing under `lib/` and `app/` but `lib/maker.js` reads `Maker Name` off a record —
//      `lib/airtable/makers.js` reading a `Makers` row's own primary aside.
//   3. `findOrMakeMaker` reads, makes and reads again inside the maker's lock; the three writers
//      that name a maker call it, and none inside a lock of its own.
//   4. A catalog material's name: `composeMaterialName` on each shape a row takes, the formula
//      gated on `Material ID` and reading the maker through its lookup, and `materialNameOf`
//      taking the name where there is one and the item's line where there is none.
//
// WHAT A PASS DOES NOT PROVE. That the base holds the link, the lookup or the formula, or that the
// formula computes what `composeMaterialName` does — this tier never reads Airtable
// (`docs/notes/verification.md`). `scripts/import/ran/load_material_catalog_722.mjs` compares every
// catalog row's computed name with the file's, and `classify_asset_categories_514.mjs` every catalog
// row's `Item Name` with `composeItemName`.
//
// EXIT CODES, per `docs/notes/verification.md`: 0 all clear, 1 something failed.

import { execFileSync } from "child_process";
import { callsTo, insideCallTo, parseFile, parseSource, resolveFunction, walk, REPO_ROOT } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";
import { ITEM_NAME_FORMULA } from "../../../lib/assetCategory.js";
import { MAKER_FIELD, MAKER_NAME_FIELD, MAKER_NAME_TEXT, makerNameOf } from "../../../lib/maker.js";
import { MATERIAL_CATALOG_FIELDS, MATERIAL_NAME_FORMULA, composeMaterialName } from "../../../lib/materialCatalog.js";
import { materialNameOf } from "../../../lib/materialIdentity.js";

export const title = "A maker is a row of Makers, read in one place (#714), and a catalog material is named by its own name (#722)";

/** The files allowed to read `Maker Name` off a record, each with why. */
const NAME_READERS = Object.freeze({
    "lib/maker.js": "the one reader of a row's maker",
    "lib/airtable/makers.js": "a row of Makers itself, whose own primary the lookup copies",
});

/** The writers that name a maker, by file, and the function each calls to do it. */
const WRITERS = [
    { file: "lib/airtable/materials.js", fn: "upsertMaterial", names: "findOrMakeMaker" },
    { file: "lib/airtable/assetCategories.js", fn: "createAssetCategory", names: "makerFor" },
    { file: "lib/airtable/assetCategories.js", fn: "updateAssetCategory", names: "makerFor" },
];

const isNameKey = (node) => (node?.type === "Literal" && node.value === MAKER_NAME_FIELD) || (node?.type === "Identifier" && node.name === "MAKER_NAME_FIELD");

/** Reads of `Maker Name` off a record in one tree: `x.get(<it>)` and `x[<it>]`. */
function nameReads(ast) {
    let reads = 0;
    walk(ast, (node) => {
        if (node.type === "CallExpression" && node.callee?.property?.name === "get" && isNameKey(node.arguments[0])) reads++;
        if (node.type === "MemberExpression" && node.computed && isNameKey(node.property)) reads++;
    });
    return reads;
}

function scopedFiles() {
    return execFileSync("git", ["ls-files", "lib", "app"], { cwd: REPO_ROOT, encoding: "utf8" })
        .split("\n")
        .filter((f) => f.endsWith(".js"));
}

/** Whether a function names its maker, and whether it does so inside a lock of its own. */
function writerShape(fn, names) {
    const calls = callsTo(fn, names);
    return { calls: calls.length, locked: calls.filter((call) => insideCallTo(fn, call, "withKeyLock")).length };
}

export function run({ check, assert, log }) {
    log("1. a row's maker, off every shape its record takes:");
    check("  the lookup's one value", makerNameOf({ [MAKER_NAME_FIELD]: ["Kitz"], [MAKER_FIELD]: ["recA"] }), "Kitz");
    check("  no maker linked reads as none", makerNameOf({ [MAKER_NAME_FIELD]: [], [MAKER_FIELD]: [] }), "");
    check("  two makers linked by hand read as none", makerNameOf({ [MAKER_NAME_FIELD]: ["Kitz", "Nibco"] }), "");
    check("  a catalog row still typed reads its text", makerNameOf({ [MAKER_FIELD]: "Makita" }), "Makita");
    check("  a link with no lookup is never its record ids", makerNameOf({ [MAKER_FIELD]: ["recA"] }), "");
    check("  no fields at all read as none", makerNameOf(undefined), "");

    log("");
    log("2. nothing but lib/maker.js reads the maker's name off a record:");
    const files = scopedFiles();
    let readsSeen = 0;
    const strays = [];
    for (const file of files) {
        const reads = nameReads(parseFile(file).ast);
        if (reads === 0) continue;
        if (NAME_READERS[file]) readsSeen += reads;
        else strays.push(`${file} (${reads})`);
    }
    assert("  the allowed readers were seen reading it", readsSeen >= 2);
    check("  files reading it besides", strays.join("; ") || "none", "none");
    check(
        "  and the detector sees both forms",
        nameReads(parseSource(`a = r.get(MAKER_NAME_FIELD); b = r.fields["Maker Name"]; c = { "Maker Name": 1 };`, "<planted>").ast),
        2
    );

    log("");
    log("3. a maker found or made under its own lock, and taken before any other:");
    const makers = parseFile("lib/airtable/makers.js").ast;
    const find = resolveFunction(makers, "findOrMakeMaker");
    assert("  findOrMakeMaker resolves", Boolean(find));
    const lock = find ? callsTo(find, "withKeyLock")[0] : null;
    assert("  and takes the maker's lock", Boolean(lock));
    const inLock = lock ? lock.arguments.at(-1) : null;
    const reads = inLock ? callsTo(inLock, "makersOfKey") : [];
    const creates = inLock ? callsTo(inLock, "create") : [];
    check("  reading the maker twice inside it", reads.length, 2);
    assert("  with its create between the two reads", creates.length === 1 && reads.length === 2 && reads[0].start < creates[0].start && creates[0].start < reads[1].start);
    for (const { file, fn, names } of WRITERS) {
        const node = resolveFunction(parseFile(file).ast, fn);
        const shape = node ? writerShape(node, names) : { calls: 0, locked: 0 };
        check(`  ${fn} names its maker through ${names}, outside its own lock`, `${shape.calls} ${shape.locked}`, "1 0");
    }
    check(
        "  and a planted call inside the lock is seen",
        JSON.stringify(writerShape(parseSource(`async function w() { return withKeyLock(k, async () => findOrMakeMaker(n)); }`, "<planted>").ast, "findOrMakeMaker")),
        JSON.stringify({ calls: 1, locked: 1 })
    );
    assert(
        "  makerFor is findOrMakeMaker's",
        callsTo(resolveFunction(parseFile("lib/airtable/assetCategories.js").ast, "makerFor") ?? { type: "Program", body: [] }, "findOrMakeMaker").length === 1
    );

    log("");
    log("4. a catalog material's name:");
    const full = { description: "Ball Valve", size: '2"', specification: "316 SS", maker: "Kitz", partNumber: "BV-2" };
    check("  every part", composeMaterialName(full), 'Ball Valve 2", 316 SS, Kitz (BV-2)');
    check("  no specification, no comma for it", composeMaterialName({ ...full, specification: "" }), 'Ball Valve 2", Kitz (BV-2)');
    check("  no size, the specification after the description", composeMaterialName({ ...full, size: "" }), "Ball Valve, 316 SS, Kitz (BV-2)");
    check("  no maker and no part number", composeMaterialName({ ...full, maker: "", partNumber: "" }), 'Ball Valve 2", 316 SS');
    check("  a part number with nothing before it but the description", composeMaterialName({ description: "Ball Valve", partNumber: "BV-2" }), "Ball Valve (BV-2)");
    check("  parts trimmed", composeMaterialName({ description: " Ball Valve ", size: ' 2" ', maker: " Kitz " }), 'Ball Valve 2", Kitz');
    assert("  the formula names nothing for a row with no Material ID", MATERIAL_NAME_FORMULA.startsWith(`IF(TRIM({${MATERIAL_CATALOG_FIELDS.materialId}}), `) && MATERIAL_NAME_FORMULA.endsWith(', "")'));
    check(
        "  and reads every part, the maker through its lookup alone",
        [MATERIAL_CATALOG_FIELDS.description, MATERIAL_CATALOG_FIELDS.size, MATERIAL_CATALOG_FIELDS.specification, MATERIAL_CATALOG_FIELDS.partNumber]
            .map((f) => MATERIAL_NAME_FORMULA.includes(`{${f}}`))
            .concat(MATERIAL_NAME_FORMULA.includes(MAKER_NAME_TEXT), MATERIAL_NAME_FORMULA.includes(`{${MAKER_FIELD}}`))
            .join(" "),
        "true true true true true false"
    );
    check("  as the asset catalog's name reads it", [ITEM_NAME_FORMULA.includes(MAKER_NAME_TEXT), ITEM_NAME_FORMULA.includes(`{${MAKER_FIELD}}`)].join(" "), "true false");
    check("  a catalog material is called by its name", materialNameOf({ materialName: 'Ball Valve 2", 316 SS, Kitz (BV-2)', size: '2"', maker: "Kitz" }), 'Ball Valve 2", 316 SS, Kitz (BV-2)');
    check("  a material the app made, by its item's line", materialNameOf({ materialName: "", itemName: "Ball Valve", size: '2"', maker: "Kitz" }), 'Ball Valve 2", Kitz');
    check("  and no material says nothing", materialNameOf(null), "");
}

if (isMain(import.meta.url)) standalone(title, run);
