// A GC's own number for a material (#699): which materials it stands for at that GC — one, or several
// since #725 — each material holding one number at a GC, found by the number whatever the GCs or the
// materials number, and copied onto what was recorded with it.
//
// WHAT THIS FILE HOLDS, each with the mutant it exists for:
//
//   1. THE JUDGMENT, from `lib/gcMaterialCode.js`: a number compared with its spaces collapsed and its
//      case ignored; a material holding another of the GC's numbers refused (`material-has-code`), and
//      a number standing for another material, or for several, in no one's way (#725), nor another
//      GC's rows; which materials a number stands for, each once; which one an item takes — picked
//      among them, the one alone, or for a number new to the GC the catalog's material picked for it
//      (#723) — and the refusals when it takes none
//      (`gcCodeChoice`); one material under two numbers on one recording's items refused before
//      anything is kept, one number on two materials not; and what each option says. Mutant: a
//      comparison that keeps case, a conflict read across GCs, the second clause dropped — which lets
//      a mistyped number in — #699's `code-taken`, `ambiguous` or `code-twice` back, a pick taken that
//      the number does not stand for, or an option without its part number.
//   2. THE ONE SEQUENCE THE WRITER GOES THROUGH, by source: a request to GC calls
//      `materialsForGcCodes` once, after the job and its GC are read, sending the material picked; it
//      finds the numbers in one query, reads their materials and the picked ones in one more, judges
//      each item by `gcCodeChoice` among the catalog's alone (#723), before it takes the GC's lock; under the lock it reads, writes, reads again and
//      takes its rows back on a clash, which is a row for the same material alone. What it hands back
//      is one material per item, never keyed by a number that may stand for several (#725). A
//      GC-furnished delivery asks no number since #709, so neither its action nor its form reaches the
//      sequence or the lookup. Mutant: a writer judging by a pair the lookup leaves out, a pair
//      written with no read after, the lock taken around the catalog's own (two locks nested), a
//      delivery keeping a number for a GC again, a material looked up by its number, or a clash on
//      another material under the same number.
//   3. WHAT IS COPIED AND WHO WRITES: the request row takes the number as the GC's row keeps it, off
//      the found material, never the typed text, and a delivery item the number its requests carry
//      (#709); `GC Material Codes` is written by its own module alone; the lookup route is a GET that
//      writes nothing and is display only, answering every material the number stands for; the form
//      offers each, and one more, and sends the pick; and the form's hook imports nothing that reaches
//      the base. Mutant: a copy of the typed text, a second writer of the table, a lookup that keeps
//      what it is asked or answers one material, or a form that sends no pick.
//
// WHAT IT CANNOT SEE: what the base answers — that `LOWER()` over the text field matches as the
// formula says, and that two processes race as `lib/gcMaterialCode.server.js` says. Both were walked
// on the test base, in the pull request.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import { readFileSync } from "node:fs";
import { relative } from "node:path";
import {
    GC_MATERIAL_CODE_COPY,
    gcCodeChoice,
    gcCodeMaterialIds,
    gcMaterialCodeConflict,
    gcMaterialCodeKey,
    gcMaterialCodeRefusalText,
    gcMaterialCodesDisagree,
    normalizeGcMaterialCode,
    pairsAtGc,
} from "../../../lib/gcMaterialCode.js";
import { callsTo, listJsFiles, parseFile, repoPath, resolveFunction, toPosix } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A GC's number for a material: one number per material at a GC, several materials per number (#725), found by the number, copied as kept (#699)";

const GCA = "recGCA";
const GCB = "recGCB";
const PIPE = "recPIPE";
const VALVE = "recVALVE";
// #725 — two makers' pipes the GC numbers alike.
const NUCOR = "recNUCOR";
const WHEATLAND = "recWHEAT";
// #699's three ways of taking a number for one material, each of which #725 makes wrong: a material kept
// under the number's key, looked up by it, and a clash on it. One pattern each, read by the source checks
// below and by the anti-vacuity block, so a pattern that could no longer see #699's line fails there.
const KEYED_BY_NUMBER = /\.set\(gcMaterialCodeKey/;
const LOOKED_UP_BY_NUMBER = /found\.materials\.get\(/;
const CLASH_ON_NUMBER = /gcMaterialCodeKey\(pair\.gcMaterialCode\) === gcMaterialCodeKey\(entry\.code\)/;
const pair = (id, gc, material, code) => ({ id, gc: [gc], material: [material], gcMaterialCode: code });
const PAIRS = [pair("recP1", GCA, PIPE, "536691"), pair("recP2", GCB, VALVE, "536691"), pair("recP3", GCB, PIPE, "X-9")];
const SHARED = [
    pair("recS1", GCA, NUCOR, "TG-725"),
    pair("recS2", GCA, WHEATLAND, "tg-725 "),
    pair("recS3", GCA, NUCOR, "TG-725"),
    pair("recS4", GCB, PIPE, "TG-725"),
];

// Line endings as git stores them, so a pattern reads alike on a CRLF checkout.
const lf = (source) => source.replace(/\r\n/g, "\n");
const text = (rel) => lf(readFileSync(repoPath(rel), "utf8"));
const body = (rel, name) => {
    const { ast, source } = parseFile(rel);
    const fn = resolveFunction(ast, name);
    return fn ? lf(source.slice(fn.start, fn.end)) : "";
};
const order = (haystack, ...marks) => marks.map((m) => haystack.indexOf(m)).every((at, i, all) => at > 0 && (i === 0 || at > all[i - 1]));

/** Every file under `app/` and `lib/`, repo-relative. */
function sources() {
    const out = [];
    for (const dir of ["app", "lib"]) for (const full of listJsFiles(repoPath(dir))) out.push(toPosix(relative(repoPath("."), full)));
    return out;
}

export function run({ check, assert, log }) {
    // ── 1: the judgment ──────────────────────────────────────────────────────
    log("the judgment:");
    check("a number is kept with its spaces collapsed and its case as typed", normalizeGcMaterialCode("  ab   12  "), "ab 12");
    check("  and compared with its case ignored too", `${gcMaterialCodeKey(" AB  12 ")}|${gcMaterialCodeKey("ab 12")}`, "ab 12|ab 12");
    check("  an empty one is none", gcMaterialCodeKey("   "), "");
    check("a GC's rows, another GC's left out", pairsAtGc(PAIRS, GCB).map((p) => p.id).join(" "), "recP2 recP3");
    const conflict = (gc, code, material, pairs = PAIRS) => gcMaterialCodeConflict({ gcRecordId: gc, code, materialRecordId: material, pairs });
    check("the number standing for the same material is no conflict, whatever its case", conflict(GCA, " 536691", PIPE), null);
    check("a new number for a material holding none at the GC is no conflict", conflict(GCA, "777", VALVE), null);
    check("#725 — the number standing for another material at the GC is no conflict", conflict(GCA, "536691", VALVE), null);
    check("  nor standing for two already, for a third", conflict(GCA, "TG-725", VALVE, SHARED), null);
    check(
        "a material holding another of the GC's numbers is refused, naming that number",
        JSON.stringify(conflict(GCA, "999", PIPE)),
        JSON.stringify({ refusal: "material-has-code", code: "536691", materialRecordId: PIPE })
    );
    check(
        "  and so is one of a number's several materials given another number",
        JSON.stringify(conflict(GCA, "TG-800", WHEATLAND, SHARED)),
        JSON.stringify({ refusal: "material-has-code", code: "tg-725 ", materialRecordId: WHEATLAND })
    );
    check("another GC's number for the same material is in no one's way", conflict(GCB, "536691", VALVE), null);
    check("  nor the same number at another GC for another material", conflict(GCA, "X-9", VALVE), null);
    check(
        "#725 — what a number stands for at a GC: each material once, its case and spaces ignored, another GC's left out",
        gcCodeMaterialIds(SHARED, GCA, " tg-725").join(" "),
        `${NUCOR} ${WHEATLAND}`
    );
    check("  and nothing for a number the GC has none for", gcCodeMaterialIds(SHARED, GCA, "TG-999").length, 0);
    const choice = (materialIds, materialRecordId = "") => JSON.stringify(gcCodeChoice({ materialIds, materialRecordId }));
    check(
        "#725 — which material an item takes: picked among several, the one alone unpicked, one picked of one, and the catalog's pick for a new number (#723)",
        [choice([NUCOR, WHEATLAND], WHEATLAND), choice([PIPE]), choice([NUCOR], NUCOR), choice([], VALVE)].join(" "),
        `{"materialRecordId":"${WHEATLAND}"} {"materialRecordId":"${PIPE}"} {"materialRecordId":"${NUCOR}"} {"materialRecordId":"${VALVE}","fresh":true}`
    );
    check(
        "  and what it is refused for: a pick the number does not stand for, none picked among several, none named for a new number",
        [choice([NUCOR, WHEATLAND], PIPE), choice([NUCOR, WHEATLAND]), choice([])].join(" "),
        '{"refusal":"not-its-material"} {"refusal":"pick-material"} {"refusal":"no-material"}'
    );
    check(
        "one recording's items: one material under two numbers is refused, one number on two materials is not (#725)",
        [
            gcMaterialCodesDisagree([{ code: "A1", materialRecordId: PIPE }, { code: "a1 ", materialRecordId: PIPE }]),
            gcMaterialCodesDisagree([{ code: "A1", materialRecordId: PIPE }, { code: "a1", materialRecordId: VALVE }]),
            gcMaterialCodesDisagree([{ code: "A1", materialRecordId: PIPE }, { code: "B2", materialRecordId: PIPE }])?.refusal,
        ].join(" "),
        "  material-twice"
    );
    check(
        "each refusal says which number and which material, at which GC",
        [
            gcMaterialCodeRefusalText({ refusal: "material-has-code", code: "536691", gcName: "Test GC", label: "Pipe 2 in" }),
            gcMaterialCodeRefusalText({ refusal: "not-its-material", code: "TG-725", gcName: "Test GC", label: "" }),
        ].join(" | "),
        "Test GC already numbers Pipe 2 in as GC material #536691 — check the number. Nothing was recorded. | GC material #TG-725 no longer stands for that material at Test GC. Reload the page to see what it stands for now. Nothing was recorded."
    );
    check(
        "#725 — an option says the material's line, its part number where it has one, and its unit",
        [
            GC_MATERIAL_CODE_COPY.lookup.option({ label: "Pipe 8 in, Nucor", partNumber: "NU-8", unit: "FT" }),
            GC_MATERIAL_CODE_COPY.lookup.option({ label: "Pipe 8 in, Wheatland", partNumber: "", unit: "FT" }),
        ].join(" | "),
        "Pipe 8 in, Nucor · Part # NU-8 · FT | Pipe 8 in, Wheatland · FT"
    );
    check("the field's word, beside #693's `GC request #`", GC_MATERIAL_CODE_COPY.field, "GC material #");
    check(
        "#699's refusals of a number standing for another material or for two are gone, and the words with them",
        ["code-taken", "code-twice", "ambiguous"].filter((key) => key in GC_MATERIAL_CODE_COPY.refusals || key in GC_MATERIAL_CODE_COPY.lookup).join(" "),
        ""
    );

    // ── 2: the one sequence both writers go through ──────────────────────────
    log("");
    log("the one sequence the writer goes through:");
    const record = body("lib/gcRequest.server.js", "recordGcRequest");
    const furnished = body("lib/gcRequest.server.js", "gcFurnishedItems");
    check("a request to GC finds its material by the GC's number once, after its GC is named", order(record, "chosenGc(", "materialsForGcCodes("), true);
    check(`  lib/gcRequest.server.js:recordGcRequest calls it once`, callsTo(resolveFunction(parseFile("lib/gcRequest.server.js").ast, "recordGcRequest") ?? {}, "materialsForGcCodes").length, 1);
    // #709 — a GC-furnished delivery takes no number: nothing on its path finds one, keeps one or looks one up.
    const deliveryPath = ["app/deliveries/new/actions.js", "app/deliveries/new/DeliveryForm.js", "app/deliveries/new/page.js"];
    const reachesNumbers = (rel) => /materialsForGcCodes|lookupGcMaterialCode|useGcMaterialCodeLookups|gcMaterialCodeLookup|gcMaterialCode\.server/.test(text(rel));
    check(
        "a GC-furnished delivery reaches neither the sequence nor the lookup, by its action, its form or its page",
        deliveryPath.filter(reachesNumbers).join(" "),
        ""
    );
    check("  nor by the function finding its items", /materialsForGcCodes\(|createGcMaterialCodes\(|keepPairs\(/.test(furnished), false);
    const helper = body("lib/gcMaterialCode.server.js", "materialsForGcCodes");
    check(
        "it reads the numbers in one query, their materials and the picked ones in one more, then takes the GC's lock",
        order(helper, "getGcMaterialCodesByCodes(codes)", "getMaterialsByRecordIds(readIds)", "withKeyLock(`gc-material-codes::${gcRecordId}`"),
        true
    );
    check(
        "  judging each item among the number's catalog materials alone, as its lookup offers them (#725, #723)",
        order(helper, "getMaterialsByRecordIds(readIds)", "const catalogPairs = pairs.filter((pair) => picked.get((pair.material ?? [])[0])?.materialId);", "gcCodeChoice({ materialIds: gcCodeMaterialIds(catalogPairs, gcRecordId, item.gcMaterialCode)") &&
            /\.filter\(\(material\) => material\.materialId\)/.test(body("lib/gcMaterialCode.server.js", "lookupGcMaterialCode")),
        true
    );
    check("  and a new number takes a row of the catalog alone (#723)", /if \(!material\?\.materialId\) return \{ refusal: "no-material", error: null \};/.test(helper), true);
    check("  and items disagreeing among themselves before it keeps anything", order(helper, "gcMaterialCodesDisagree(entries)", "withKeyLock("), true);
    check(
        "  handing back one material per item, in the items' order, and none keyed by the number (#725)",
        /return \{ materials: entries\.map\(\(entry\) => \(\{ gcMaterialCode: entry\.code, \.\.\.entry\.facts \}\)\) \};/.test(helper) && !KEYED_BY_NUMBER.test(helper),
        true
    );
    check("a request takes its one item's material as handed back, never by its number", /const \[material\] = found\.materials;/.test(record) && !LOOKED_UP_BY_NUMBER.test(record), true);
    check("  sending the material picked beside the number", /items: \[\{ gcMaterialCode, materialRecordId: materialRecordId \|\| "" \}\]/.test(record), true);
    const keep = body("lib/gcMaterialCode.server.js", "keepPairs");
    check(
        "under the lock it reads, refuses a conflict, writes, reads again, and takes its rows back on a clash",
        order(keep, "const before = await gcRowsFor(", "gcMaterialCodeConflict(", "createGcMaterialCodes(", "const after = await gcRowsFor(", "takeBackGcMaterialCodes(mine)", 'refusal: "raced"'),
        true
    );
    check("  the read after the write counting only rows it did not write", /const others = after\.filter\(\(pair\) => !mine\.includes\(pair\.id\)\);/.test(keep), true);
    check(
        "  and a clash a row for the same material alone, never one for another material under the number (#725)",
        /const clash = toWrite\.some\(\(entry\) => others\.some\(\(pair\) => \(pair\.material \?\? \[\]\)\[0\] === entry\.materialRecordId\)\);/.test(keep) &&
            !CLASH_ON_NUMBER.test(keep),
        true
    );
    check(
        "  a pair standing already only where the number stands for that same material (#725)",
        /if \(gcCodeMaterialIds\(before, gcRecordId, entry\.code\)\.includes\(entry\.materialRecordId\)\) standing\.push\(entry\);/.test(keep),
        true
    );
    const lookup = body("lib/gcMaterialCode.server.js", "lookupGcMaterialCode");
    check("a number is found by itself, never by reading the GC's whole list", /getGcMaterialCodesByCodes\(\[normalizeGcMaterialCode\(code\)\]\)/.test(lookup) && !/getGcsByRecordIds|getLinkedRecords/.test(lookup), true);
    check(
        "  and answers every material it stands for, in one read of them (#725)",
        /gcCodeMaterialIds\(await getGcMaterialCodesByCodes/.test(lookup) && /getMaterialsByRecordIds\(materialIds\)\)\.filter\(/.test(lookup) && !/ambiguous|materialIds\.length > 1/.test(lookup),
        true
    );
    const store = text("lib/airtable/gcMaterialCodes.js");
    check("  in a query that ignores case", /findByFieldValues\(TABLES\.GC_MATERIAL_CODES, "GC Material Code", codes, \{ ignoringCase: true \}\)/.test(store), true);

    // ── 3: what is copied and who writes ─────────────────────────────────────
    log("");
    log("what is copied and who writes:");
    check("a request row takes the number as the GC's row keeps it", /gcMaterialCode: material\.gcMaterialCode,/.test(record), true);
    check(
        "a delivery's items take theirs off the job's requests to the GC (#709)",
        /gcMaterialCode: requestedGcMaterialCode\(requests, gcRecordId, facts\.materialRecordId\)/.test(furnished),
        true
    );
    check("  which the item writer writes only where there is one", /\.\.\.\(gcMaterialCode \? \{ "GC Material Code": gcMaterialCode \} : \{\}\),/.test(body("lib/airtable/deliveryItems.js", "createDeliveryItem")), true);
    const files = sources();
    const writers = files.filter((rel) => /base\(TABLES\.GC_MATERIAL_CODES\)\.(create|update|destroy)\(/.test(text(rel)));
    check("`GC Material Codes` is written by its own module alone", writers.join(" "), "lib/airtable/gcMaterialCodes.js");
    const route = parseFile("app/api/gc-material-codes/route.js");
    const exported = route.ast.body.filter((n) => n.type === "ExportNamedDeclaration").map((n) => n.declaration?.id?.name ?? n.declaration?.declarations?.[0]?.id?.name);
    check("the lookup route answers a GET and nothing else", exported.join(" "), "GET");
    check("  and asks the lookup alone", [callsTo(route.ast, "lookupGcMaterialCode").length, callsTo(route.ast, "materialsForGcCodes").length].join(" "), "1 0");
    // #725 — the form offers every material the number stands for, and sends the pick; #723 — for a
    // number the GC has none for, or one the lookup could not answer, the catalog's picker, where
    // "Another material…" stood.
    const form = text("app/materials/[jobCode]/request-to-gc/RequestToGcForm.js");
    check(
        "the request's form offers each material the number stands for, the catalog for a new number, and sends the pick",
        [
            /offered\.map\(\(material\) => \(\s*<option key=\{material\.materialRecordId\} value=\{material\.materialRecordId\}>\s*\{LOOKUP\.option\(material\)\}/.test(form),
            /const viaCatalog = \["unknown", "failed"\]\.includes\(answer\.status\);[\s\S]*\{viaCatalog && <MaterialPicker /.test(form) && !/ANOTHER|LOOKUP\.another/.test(form),
            /<input type="hidden" name="materialRecordId" value=\{sentMaterialId\} \/>/.test(form),
            /materialRecordId: String\(formData\.get\("materialRecordId"\) \?\? ""\),/.test(text("app/materials/[jobCode]/request-to-gc/actions.js")),
        ].join(" "),
        "true true true true"
    );
    check("  its hook reading every material the lookup answers", /body\.materials\?\.length > 0 \? \{ status: "known", materials: body\.materials \}/.test(text("lib/gcMaterialCodeLookup.js")), true);
    const hook = parseFile("lib/gcMaterialCodeLookup.js");
    check(
        "the form's hook imports React and the pure module alone",
        hook.ast.body.filter((n) => n.type === "ImportDeclaration").map((n) => n.source.value).join(" "),
        "react ./gcMaterialCode.js"
    );

    // ── anti-vacuity ─────────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — this check is seen to be able to fail:");
    assert("the bodies it reads were found", [record, furnished, helper, keep, lookup].every((b) => b.length > 100));
    assert("a reach for the numbers is seen where one is", reachesNumbers("app/materials/[jobCode]/request-to-gc/RequestToGcForm.js") && reachesNumbers("lib/gcRequest.server.js"));
    assert("the walk reads every app and lib file, the store among them", files.length > 300 && files.includes("lib/airtable/gcMaterialCodes.js"));
    assert("a conflict is seen where one is", conflict(GCA, "999", PIPE) !== null);
    assert("the ordering reader is seen to say no", order("b a", "a", "b") === false);
    assert("the form it reads was found", form.length > 1000);
    // #699's own lines, each of which the patterns above must see: the material kept under the number's key, looked up by it, and a clash on it.
    assert(
        "a material kept under its number, looked up by it, and a clash on it, are each seen where they are",
        KEYED_BY_NUMBER.test("materials.set(gcMaterialCodeKey(entry.code), { gcMaterialCode: entry.code, ...facts });") &&
            LOOKED_UP_BY_NUMBER.test("const material = found.materials.get(gcMaterialCodeKey(gcMaterialCode));") &&
            CLASH_ON_NUMBER.test(
                "const sameCode = others.some((pair) => gcMaterialCodeKey(pair.gcMaterialCode) === gcMaterialCodeKey(entry.code));"
            )
    );
}

if (isMain(import.meta.url)) standalone(title, run);
