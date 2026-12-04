// The one line an item and a material are named by (#629, #722), and the copies an item keeps of
// the material it names (#723).
//
// WHAT THIS HELD UNTIL #723, AND WHY IT HOLDS SOMETHING ELSE. From #356 it pinned what made two
// ordered items one material — the HQ tree's category, the size, the maker and the unit, folded a
// way each — because that rule decided whether a company buying one thing twice got one
// `Materials` row or two. #723 took the deciding away: an item picks a row of the materials
// catalog and links it, so the material is the row picked and nothing compares two items to find
// it. What is left to diverge is the COPIES — the `Item Name`, `Size` and `Maker` every item table
// keeps, and an order's `Material Specification` and `Part Number` — which a screen draws and the
// order document prints. A copy written one way by one writer and another way by the next is a
// line that reads differently on two screens for one material, which no screen can tell from two
// materials.
//
// WHAT IS HELD:
//   1. `itemLabel` joins the parts by the catalog's rule (`lib/materialCatalog.js:
//      composeMaterialName`, the `Material Name` formula's twin), and an item from before the
//      catalog — no specification, no part number — reads as it did under #629.
//   2. `materialNameOf` names a catalog row by its `Material Name`, and one made before the
//      catalog by `itemLabel`.
//   3. Each copy draws back as the line it was copied from: a picked item's copy as its material's
//      name, an order's copy as its catalog row's name, and a downstream row's copy of an ordered
//      item as that ordered item's line. Each is an equality a constant function would fail.
//   4. Every writer of a copy takes it from this module — named below, a call each — and no file
//      that names an item joins its name and its size by hand.
//
// lib/materialIdentity.js imports only lib/materialCatalog.js, which imports only lib/maker.js,
// each with the extension spelled out, which is what lets this be offline.

import { composeMaterialName } from "../../../lib/materialCatalog.js";
import { itemLabel, materialCopy, materialNameOf, orderedItemCopy, orderedItemText } from "../../../lib/materialIdentity.js";
import { callsTo, parseFile, parseSource, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Material identity — the line an item is named by, and the copies it keeps (#629, #723)";

/** A catalog row as `lib/airtable/materials.js:recordToMaterial` reads one, its name the formula's. */
const CATALOG_ROW = {
    id: "recMatBallValve2",
    materialId: "HYE-MAT-VLV-00042",
    materialName: 'Ball Valve 2", CF8M, Kitz (B-200)',
    description: "Ball Valve",
    size: '2"',
    specification: "CF8M",
    maker: "Kitz",
    partNumber: "B-200",
    itemName: "",
    unit: "EA",
};

/** A material made before the catalog: no `Material ID`, no name, its typed copies. */
const EARLIER = { id: "recMatEarlier", materialId: "", materialName: "", itemName: "Gate Valve", size: "3in", maker: "Nibco", unit: "EA" };

/**
 * Every writer of an item's copies, and the function of this module it takes them from. A writer
 * spelling its own copy would read the same until the day one of them was edited.
 */
const COPY_WRITERS = [
    ["app/prs/new/actions.js", "materialCopy"],
    ["app/prs/[prId]/actions.js", "materialCopy"],
    ["app/deliveries/new/actions.js", "materialCopy"],
    ["lib/gcMaterialCode.server.js", "materialCopy"],
    ["lib/gcRequest.server.js", "materialCopy"],
    ["lib/retroactiveRequest.server.js", "materialCopy"],
    ["lib/poGeneration.js", "orderedItemCopy"],
    ["app/invoices/new/InvoiceForm.js", "orderedItemText"],
    ["lib/deliveryAllocation.server.js", "orderedItemText"],
    ["lib/deliveryLink.js", "orderedItemText"],
    ["lib/deliveryStatus.server.js", "orderedItemText"],
    ["lib/invoiceSpread.server.js", "orderedItemText"],
    ["lib/poDocuments.js", "orderedItemText"],
];

export function run({ check, log, assert }) {
    // --- 1. THE ONE LINE AN ITEM IS NAMED BY ------------------------------
    log("the one line an item is named by — #629's shape where there is no specification or part number:");
    check("a name and a size", itemLabel({ itemName: "Ball Valve", size: '2"' }), 'Ball Valve 2"');
    check("then a comma and the maker", itemLabel({ itemName: "Ball Valve", size: '2"', maker: "Kitz" }), 'Ball Valve 2", Kitz');
    check("no size: the maker after the name", itemLabel({ itemName: "Ball Valve", maker: "Kitz" }), "Ball Valve, Kitz");
    check("no name: the size, then the maker", itemLabel({ size: '2"', maker: "Kitz" }), '2", Kitz');
    check("the maker alone", itemLabel({ maker: "Kitz" }), "Kitz");
    check("nothing at all is the empty string, for the caller's own word", itemLabel({}), "");
    check("and a missing item too", itemLabel(undefined), "");
    // A name carries commas of its own (`Tube, SUS 304, AP`); the line adds exactly one, before a maker.
    check(
        "a name with commas gains exactly one more, before the maker",
        itemLabel({ itemName: "Tube, SUS 304, AP", size: "1/2in", maker: "Kitz" }),
        "Tube, SUS 304, AP 1/2in, Kitz"
    );

    log("");
    log("and the catalog's parts in the catalog's order (#723):");
    check(
        "a specification after the size, before the maker",
        itemLabel({ itemName: "Ball Valve", size: '2"', specification: "CF8M", maker: "Kitz" }),
        'Ball Valve 2", CF8M, Kitz'
    );
    check("a part number last, in parentheses", itemLabel({ itemName: "Ball Valve", size: '2"', maker: "Kitz", partNumber: "B-200" }), 'Ball Valve 2", Kitz (B-200)');
    check("a part number with nothing before it stands alone", itemLabel({ partNumber: "B-200" }), "(B-200)");
    check("blank parts are trimmed away with their separators", itemLabel({ itemName: " Ball Valve ", size: " ", specification: "  ", maker: " Kitz " }), "Ball Valve, Kitz");
    check(
        "the line is the catalog's rule, read off the same parts",
        itemLabel({ itemName: "Elbow 90", size: '1/2"', specification: "SS316L", maker: "Swagelok", partNumber: "SS-8-9" }),
        composeMaterialName({ description: "Elbow 90", size: '1/2"', specification: "SS316L", maker: "Swagelok", partNumber: "SS-8-9" })
    );

    // --- 2. A MATERIAL'S LINE --------------------------------------------
    log("");
    log("a material's line:");
    check("a catalog row is its Material Name", materialNameOf(CATALOG_ROW), CATALOG_ROW.materialName);
    check("one made before the catalog is its typed parts' line", materialNameOf(EARLIER), "Gate Valve 3in, Nibco");
    check("and none is the empty string", materialNameOf(null), "");

    // --- 3. EACH COPY DRAWS BACK AS WHAT IT WAS COPIED FROM -----------------
    log("");
    log("what an item copies as it is picked:");
    check(
        "a catalog row: its name whole as Item Name, size and maker blank, and its unit",
        JSON.stringify(materialCopy(CATALOG_ROW)),
        JSON.stringify({ materialRecordId: CATALOG_ROW.id, itemName: CATALOG_ROW.materialName, size: "", maker: "", unit: "EA" })
    );
    check(
        "one made before the catalog: its own typed copies",
        JSON.stringify(materialCopy(EARLIER)),
        JSON.stringify({ materialRecordId: EARLIER.id, itemName: "Gate Valve", size: "3in", maker: "Nibco", unit: "EA" })
    );
    check(
        "  and either copy draws as its material's line",
        [CATALOG_ROW, EARLIER].map((m) => itemLabel(materialCopy(m)) === materialNameOf(m)).join(" "),
        "true true"
    );

    log("");
    log("what an order copies off its catalog material:");
    check(
        "each part in its own field, the description as Item Name",
        JSON.stringify(orderedItemCopy(CATALOG_ROW)),
        JSON.stringify({ itemName: "Ball Valve", size: '2"', specification: "CF8M", maker: "Kitz", partNumber: "B-200" })
    );
    check("  and it draws as the row's Material Name", itemLabel(orderedItemCopy(CATALOG_ROW)), CATALOG_ROW.materialName);
    check("nothing for a material made before the catalog, whose item's copies stand", orderedItemCopy(EARLIER), null);

    log("");
    log("what a delivery, an invoice or a screen copies off an ordered item:");
    const fromCatalog = { ...orderedItemCopy(CATALOG_ROW) };
    const partNumberOnly = { itemName: "Union", size: '1"', maker: "Swagelok", partNumber: "SS-16" };
    const earlier = { itemName: "Gate Valve", size: "3in", maker: "Nibco" };
    check(
        "an ordered item with a specification or a part number: its whole line, size and maker blank",
        JSON.stringify(orderedItemText(fromCatalog)),
        JSON.stringify({ itemName: CATALOG_ROW.materialName, size: "", maker: "" })
    );
    check(
        "one with neither: its three copies as they are",
        JSON.stringify(orderedItemText(earlier)),
        JSON.stringify({ itemName: "Gate Valve", size: "3in", maker: "Nibco" })
    );
    check(
        "  and every copy draws as the ordered item's own line",
        [fromCatalog, partNumberOnly, earlier].map((item) => itemLabel(orderedItemText(item)) === itemLabel(item)).join(" "),
        "true true true"
    );

    // --- 4. ONE IMPLEMENTATION (AST) --------------------------------------
    log("");
    log("every writer of a copy takes it from this module (AST):");
    const missing = COPY_WRITERS.filter(([file, fn]) => callsTo(parseFile(file).ast, fn).length === 0).map(([file, fn]) => `${file} (${fn})`);
    check(`  across the ${COPY_WRITERS.length} writers`, missing.join(", ") || "none", "none");
    check(
        "  and the finder misses a writer that spells its own",
        callsTo(parseSource(`const copy = { itemName: material.materialName, size: "", maker: "" };`, "<planted>").ast, "materialCopy").length,
        0
    );
    assert(
        "  and finds one that calls it",
        callsTo(parseSource(`const copy = materialCopy(material);`, "<planted>").ast, "materialCopy").length === 1
    );
    // The order's generation has the one fallback a material made before the catalog takes.
    check(
        "  the order copies the request item's copies only where orderedItemCopy has none",
        /orderedItemCopy\(material\) \?\? \{ itemName: item\.itemName, size: item\.size, maker: item\.maker \}/.test(parseFile("lib/poGeneration.js").source),
        true
    );

    // --- NO SCREEN JOINS A NAME AND A SIZE BY HAND (AST) -----------------
    //
    // Thirteen call sites did until #629, two of them as one function written twice; a maker added
    // to each would have been thirteen copies of a rule with a comma in it. What is asserted absent
    // is the shape they had — an array holding an `.itemName` and a `.size` member — and the
    // detector is shown finding a planted one, so an empty count is a finding rather than a blind
    // walk.
    log("");
    log("no file joins an item's name and size by hand (AST):");
    // `f?.size` parses as a ChainExpression around the member, so it is unwrapped — two of the
    // thirteen were written that way, and a mutation found the detector blind to them.
    const memberName = (e) => {
        const inner = e?.type === "ChainExpression" ? e.expression : e;
        return inner?.type === "MemberExpression" ? inner.property?.name : null;
    };
    const handJoined = (ast) => {
        let n = 0;
        walk(ast, (node) => {
            if (node.type !== "ArrayExpression") return;
            const members = node.elements.map(memberName);
            if (members.includes("itemName") && members.includes("size")) n++;
        });
        return n;
    };
    const handJoinSites = [];
    for (const file of HAND_JOIN_SCOPE) {
        const count = handJoined(parseFile(file).ast);
        if (count) handJoinSites.push(`${file} (${count})`);
    }
    check(`  across the ${HAND_JOIN_SCOPE.length} files that name an item`, handJoinSites.join(", ") || "none", "none");
    check(
        "  and the detector finds a planted one",
        handJoined(parseSource(`const l = [row.itemName, row.size].filter(Boolean).join(" ");`, "<planted>").ast),
        1
    );
    check(
        "  and one written with optional chaining",
        handJoined(parseSource(`const l = [f?.itemName, f?.size].filter(Boolean).join(" ");`, "<planted>").ast),
        1
    );
}

/**
 * The files that named an item by hand before #629 and name one through `itemLabel`
 * now — named rather than swept, since a sweep of every file asks about comments and
 * fixtures as much as about screens. #674 took three with the overage request: its two
 * modules and its strip.
 */
const HAND_JOIN_SCOPE = [
    "lib/deliveryAllocation.js",
    "lib/invoiceSpread.js",
    "lib/poDocuments.js",
    "app/deliveries/[deliveryId]/page.js",
    "app/invoices/[invoiceId]/page.js",
    "app/invoices/new/InvoiceForm.js",
];

if (isMain(import.meta.url)) standalone(title, run);
