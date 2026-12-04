// How a material is picked from the catalog (#723) — `lib/materialPick.js` — and how a catalog row
// travels to the picker (`lib/materialCatalog.js`).
//
// WHY A CHECK. The picker is the one way a material is named on four screens — a request's items
// and its Edit and continue, a delivery's item recorded with no order, a request to a GC by what it
// is — so its order and its narrowing are what every one of them offers. What can go quietly wrong
// is all judgment over arrays, and a screen drawing it would show a wrong option as calmly as a
// right one:
//   1. A row travels as a list of values (`packCatalogRow`) and is read back by the same list of
//      keys (`unpackCatalogRow`), its category off its `Material ID` (`categoryCodeOf`); the list
//      is the keys `lib/airtable/materials.js:readCatalogRows` reads a row into, no more, no fewer.
//   2. The second step asks the levels in the order Add items' does its own, as #723 settled:
//      Size, then Material Specification, then Maker, then Part Number (`MATERIAL_PICK_LEVELS`).
//   3. A level is offered once the one before it is settled, and asked only among several: one
//      value left is that value without asking, down to the material (`walkMaterialLevels`); a
//      choice an earlier one has since taken away is read as never made; a press with a level
//      still to choose is refused at that level (`levelRefusals`).
//   4. The first step lists a description where one of its rows holds every word typed, each word
//      in the description or else in the first level holding it; the descriptions holding every
//      word first, then some, then none; and a part number typed opens the second step on its one
//      material (`searchCatalogDescriptions`).
//   5. Every screen naming a material draws `MaterialPicker`, and it reads the catalog through the
//      one route.
//
// Every list compared is a joined string, so a walk returning nothing fails as loudly as one
// returning the wrong thing.

import { CATALOG_ROW_KEYS, categoryCodeOf, packCatalogRow, unpackCatalogRow } from "../../../lib/materialCatalog.js";
import {
    MATERIAL_PICK_COPY,
    MATERIAL_PICK_LEVELS,
    catalogCategoryOptions,
    levelRefusals,
    materialRowsOf,
    searchCatalogDescriptions,
    walkMaterialLevels,
} from "../../../lib/materialPick.js";
import { parseFile, resolveFunction, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Picking a material from the catalog (#723)";

/** A catalog row as the picker holds one. */
function row(materialId, description, size, specification, maker, partNumber) {
    return unpackCatalogRow(packCatalogRow({ id: `rec${materialId.slice(-5)}`, materialId, description, size, specification, maker, partNumber, unit: "EA", materialName: "" }));
}

const ROWS = [
    row("HYE-MAT-VLV-00001", "Ball Valve", '2"', "CF8M", "Kitz", "B-200"),
    row("HYE-MAT-VLV-00002", "Ball Valve", '2"', "CF8M", "Nibco", "N-100"),
    row("HYE-MAT-VLV-00003", "Ball Valve", '2"', "SS316", "Kitz", "B-300"),
    row("HYE-MAT-VLV-00004", "Ball Valve", '3"', "CF8M", "Kitz", "B-400"),
    row("HYE-MAT-VLV-00005", "Valve", "", "", "", ""),
    row("HYE-MAT-VLV-00006", "Valve Box", '6"', "", "Oldcastle", ""),
    row("HYE-MAT-PIP-00001", "Pipe", '2"', "SCH 40", "", ""),
    row("HYE-MAT-PIP-00002", "Pipe", '2"', "", "", ""),
    row("HYE-MAT-FIT-00001", "Valve Box", '6"', "", "Carson", ""),
];
const CATEGORIES = [
    { code: "VLV", name: "Valves" },
    { code: "PIP", name: "Pipes" },
    { code: "FIT", name: "Fittings" },
    { code: "ELE", name: "Electrical" },
];
const NAMES = new Map(CATEGORIES.map((c) => [c.code, c.name]));
const BALL_VALVE = `VLV\nball valve`;

/** One walk as text: each level `level:asked/options=value`, then the material's id. */
function walked(rows, chosen) {
    const { levels, material } = walkMaterialLevels(rows, chosen);
    const said = levels.map(({ level, asked, options, value }) => `${level}:${asked ? "asked" : "-"}/${options.map((o) => o.label).join("|")}=${value ?? "?"}`);
    return `${said.join("; ")} → ${material?.materialId ?? "none"}`;
}

/** A search's descriptions as text: each `description [beside] offers chosen`. */
function listed(options) {
    return searchCatalogDescriptions(ROWS, { categoryNames: NAMES, ...options })
        .map(({ description, beside, offers, chosen }) => {
            const parts = [description];
            if (beside.length) parts.push(`[${beside.join(", ")}]`);
            if (offers) parts.push(`${offers.count} ${offers.level}`);
            const picked = Object.entries(chosen).map(([level, value]) => `${level}=${value}`);
            if (picked.length) parts.push(`{${picked.join(" ")}}`);
            return parts.join(" ");
        })
        .join("; ");
}

export function run({ check, assert, log }) {
    // ── 1: a row's travel ───────────────────────────────────────────────────
    log("a catalog row travels as a list and is read back whole:");
    const full = { id: "recA", materialId: "HYE-MAT-VLV-00001", description: "Ball Valve", size: '2"', specification: "CF8M", maker: "Kitz", partNumber: "B-200", unit: "EA", materialName: 'Ball Valve 2", CF8M, Kitz (B-200)' };
    check("packed in the keys' order", JSON.stringify(packCatalogRow(full)), JSON.stringify(CATALOG_ROW_KEYS.map((key) => full[key])));
    check("read back with its category off its ID", JSON.stringify(unpackCatalogRow(packCatalogRow(full))), JSON.stringify({ ...full, category: "VLV" }));
    check("a missing value travels as empty text", packCatalogRow({ id: "recB" }).slice(1).join(""), "");
    check(
        "a category is the ID's three letters, and nothing for anything else",
        ["HYE-MAT-VLV-00001", "HYE-MAT-vlv-00001", "HYE-MAT-VLV-0001", "", null].map(categoryCodeOf).join(","),
        "VLV,,,,"
    );
    const reader = resolveFunction(parseFile("lib/airtable/materials.js").ast, "readCatalogRows");
    const readKeys = [];
    walk(reader ?? {}, (node) => {
        const keys = node.type === "ObjectExpression" ? node.properties.map((p) => p.key?.name ?? p.key?.value) : [];
        if (keys.includes("materialId") && readKeys.length === 0) readKeys.push(...keys);
    });
    check("the keys are the ones the catalog's reader reads a row into", [...readKeys].sort().join(","), [...CATALOG_ROW_KEYS].sort().join(","));

    // ── 2: the levels' order ────────────────────────────────────────────────
    log("");
    log("the second step's levels, in Add items' order:");
    check("Size, Material Specification, Maker, Part Number", MATERIAL_PICK_LEVELS.join(","), "size,specification,maker,partNumber");
    check("each with its word", MATERIAL_PICK_LEVELS.map((level) => MATERIAL_PICK_COPY.levelLabel[level]).join(","), "Size,Specification,Maker,Part #");

    // ── 3: the second step ──────────────────────────────────────────────────
    log("");
    log("a level is asked only among several, and one value is that value without asking:");
    const valves = materialRowsOf(ROWS, BALL_VALVE);
    check("the rows under one description, its category's alone", valves.map((r) => r.materialId.slice(-1)).join(""), "1234");
    check(
        "nothing chosen: the sizes asked, nothing after them offered",
        walked(valves, {}),
        `size:asked/2"|3"=?; specification:-/=?; maker:-/=?; partNumber:-/=? → none`
    );
    check(
        "a size with one row under it fills the rest and is the material",
        walked(valves, { size: '3"' }),
        `size:asked/2"|3"=3"; specification:-/CF8M=cf8m; maker:-/Kitz=kitz; partNumber:-/B-400=b-400 → HYE-MAT-VLV-00004`
    );
    check(
        "a size with several asks the specification next",
        walked(valves, { size: '2"' }),
        `size:asked/2"|3"=2"; specification:asked/CF8M|SS316=?; maker:-/=?; partNumber:-/=? → none`
    );
    check(
        "then the maker",
        walked(valves, { size: '2"', specification: "cf8m" }),
        `size:asked/2"|3"=2"; specification:asked/CF8M|SS316=cf8m; maker:asked/Kitz|Nibco=?; partNumber:-/=? → none`
    );
    check(
        "and a maker with one part number is the material",
        walked(valves, { size: '2"', specification: "cf8m", maker: "nibco" }).split(" → ")[1],
        "HYE-MAT-VLV-00002"
    );
    check(
        "a choice an earlier one took away is read as never made",
        walked(valves, { size: '3"', maker: "nibco" }).split(" → ")[1],
        "HYE-MAT-VLV-00004"
    );
    check("a description of one row is that material as it is picked", walked(materialRowsOf(ROWS, `VLV\nvalve`), {}).split(" → ")[1], "HYE-MAT-VLV-00005");
    check(
        "a row giving no value beside one that does is offered as None, last",
        walked(materialRowsOf(ROWS, `PIP\npipe`), { size: '2"' }).split("; ")[1],
        `specification:asked/SCH 40|${MATERIAL_PICK_COPY.leftEmpty}=?`
    );
    check("  and None is a choice like another", walked(materialRowsOf(ROWS, `PIP\npipe`), { size: '2"', specification: "" }).split(" → ")[1], "HYE-MAT-PIP-00002");
    check(
        "a press refused at each level asked and still to choose",
        JSON.stringify(levelRefusals(walkMaterialLevels(valves, { size: '2"' }).levels)),
        JSON.stringify({ specification: "Choose a specification" })
    );
    check("  and at none once the material stands", JSON.stringify(levelRefusals(walkMaterialLevels(valves, { size: '3"' }).levels)), "{}");

    // ── 4: the first step ───────────────────────────────────────────────────
    log("");
    log("the first step lists a description where one row holds every word:");
    check(
        "nothing typed: every description, alphabetically, each with what it leads to",
        listed({}),
        "Ball Valve 2 size; Pipe 2 specification; Valve; Valve Box [Fittings]; Valve Box [Valves]"
    );
    check("under a category chip, its descriptions alone", listed({ category: "PIP" }), "Pipe 2 specification");
    check(
        "the chip offers each category a row stands under, by name",
        catalogCategoryOptions(ROWS, CATEGORIES).map((o) => o.label).join(","),
        "Fittings,Pipes,Valves"
    );
    check(
        "the description typed in full, then those beginning with it, then the rest",
        listed({ typed: "valve" }),
        "Valve; Valve Box [Fittings]; Valve Box [Valves]; Ball Valve 2 size"
    );
    check(
        "a word the description lacks is found in the first level holding it, and named beside",
        listed({ typed: "ball valve kitz" }),
        "Ball Valve [Kitz] 2 size {maker=kitz}"
    );
    check("words two rows hold apart name no material", listed({ typed: "nibco ss316" }), "");
    check(
        "a part number typed opens on its one material",
        listed({ typed: "b-400" }),
        `Ball Valve [B-400] 2 size {size=3" specification=cf8m maker=kitz partNumber=b-400}`
    );
    check(
        "  which the second step takes whole",
        walked(valves, searchCatalogDescriptions(ROWS, { typed: "b-400" })[0]?.chosen ?? {}).split(" → ")[1],
        "HYE-MAT-VLV-00004"
    );
    check(
        "the descriptions holding every word before those holding some",
        listed({ typed: "box valve" }).split("; ")[0].startsWith("Valve Box"),
        true
    );

    // ── 5: one picker ───────────────────────────────────────────────────────
    log("");
    log("every screen naming a material draws the one picker:");
    const SCREENS = [
        "app/prs/new/PRForm.js",
        "app/prs/[prId]/EditAndContinueForm.js",
        "app/deliveries/new/DeliveryForm.js",
        "app/materials/[jobCode]/request-to-gc/RequestToGcForm.js",
    ];
    const drawsPicker = (rel) => {
        let found = false;
        walk(parseFile(rel).ast, (node) => {
            if (node.type === "JSXOpeningElement" && node.name?.name === "MaterialPicker") found = true;
        });
        return found;
    };
    check("each draws MaterialPicker", SCREENS.filter((rel) => !drawsPicker(rel)).join(", ") || "all", "all");
    assert("  and a screen without it is told apart", !drawsPicker("app/invoices/new/InvoiceForm.js"));
    check(
        "the picker reads the catalog through the one route",
        parseFile("app/components/MaterialPicker.js").source.includes("/api/material-catalog"),
        true
    );
}

if (isMain(import.meta.url)) standalone(title, run);
