// A GC's own number for a material (#699): which material it stands for at that GC, kept one to one,
// found by the number whatever the GCs or the materials number, and copied onto what was recorded
// with it.
//
// WHAT THIS FILE HOLDS, each with the mutant it exists for:
//
//   1. THE JUDGMENT, from `lib/gcMaterialCode.js`: a number compared with its spaces collapsed and its
//      case ignored; a number standing for another material at the GC refused (`code-taken`), a material
//      holding another of the GC's numbers refused (`material-has-code`), a number standing for two
//      (`ambiguous`), and another GC's rows never in the way; one recording's items disagreeing among
//      themselves refused before anything is kept. Mutant: a comparison that keeps case, a conflict
//      read across GCs, or the second clause dropped — which lets a mistyped number in.
//   2. THE ONE SEQUENCE THE WRITER GOES THROUGH, by source: a request to GC calls
//      `materialsForGcCodes` once, after the job and its GC are read; it finds the numbers in one
//      query and names a new number's material before it takes the GC's lock; under the lock it
//      reads, writes, reads again and takes its rows back on a clash. A GC-furnished delivery asks no
//      number since #709, so neither its action nor its form reaches the sequence or the lookup.
//      Mutant: a writer naming a material by the catalog on its own, a pair written with no read
//      after, the lock taken around the catalog's own (two locks nested), or a delivery keeping a
//      number for a GC again.
//   3. WHAT IS COPIED AND WHO WRITES: the request row takes the number as the GC's row keeps it, off
//      the found material, never the typed text, and a delivery item the number its requests carry
//      (#709); `GC Material Codes` is written by its own module alone; the lookup route is a GET that
//      writes nothing and is display only; and the form's hook imports nothing that reaches the base.
//      Mutant: a copy of the typed text, a second writer of the table, or a lookup that keeps what it
//      is asked.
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
    gcMaterialCodeConflict,
    gcMaterialCodeKey,
    gcMaterialCodeRefusalText,
    gcMaterialCodesDisagree,
    normalizeGcMaterialCode,
    pairsAtGc,
} from "../../../lib/gcMaterialCode.js";
import { callsTo, listJsFiles, parseFile, repoPath, resolveFunction, toPosix } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A GC's number for a material: one to one within a GC, found by the number, copied as kept (#699)";

const GCA = "recGCA";
const GCB = "recGCB";
const PIPE = "recPIPE";
const VALVE = "recVALVE";
const pair = (id, gc, material, code) => ({ id, gc: [gc], material: [material], gcMaterialCode: code });
const PAIRS = [pair("recP1", GCA, PIPE, "536691"), pair("recP2", GCB, VALVE, "536691"), pair("recP3", GCB, PIPE, "X-9")];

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
    check(
        "the number standing for another material at the GC is refused, naming that material",
        JSON.stringify(conflict(GCA, "536691", VALVE)),
        JSON.stringify({ refusal: "code-taken", code: "536691", materialRecordId: PIPE })
    );
    check(
        "a material holding another of the GC's numbers is refused, naming that number",
        JSON.stringify(conflict(GCA, "999", PIPE)),
        JSON.stringify({ refusal: "material-has-code", code: "536691", materialRecordId: PIPE })
    );
    check("another GC's number for the same material is in no one's way", conflict(GCB, "536691", VALVE), null);
    check("  nor the same number at another GC for another material", conflict(GCA, "X-9", VALVE), null);
    check(
        "a number a hand edit left standing for two materials is ambiguous",
        conflict(GCA, "536691", PIPE, [...PAIRS, pair("recP4", GCA, VALVE, "536691")])?.refusal,
        "ambiguous"
    );
    check(
        "one recording's items: one number on two materials, then one material under two numbers",
        [
            gcMaterialCodesDisagree([{ code: "A1", materialRecordId: PIPE }, { code: "a1 ", materialRecordId: PIPE }]),
            gcMaterialCodesDisagree([{ code: "A1", materialRecordId: PIPE }, { code: "a1", materialRecordId: VALVE }])?.refusal,
            gcMaterialCodesDisagree([{ code: "A1", materialRecordId: PIPE }, { code: "B2", materialRecordId: PIPE }])?.refusal,
        ].join(" "),
        " code-twice material-twice"
    );
    check(
        "each refusal says which number and which material, at which GC",
        [
            gcMaterialCodeRefusalText({ refusal: "code-taken", code: "536691", gcName: "Test GC", label: "Pipe 2 in" }),
            gcMaterialCodeRefusalText({ refusal: "material-has-code", code: "536691", gcName: "Test GC", label: "Pipe 2 in" }),
        ].join(" | "),
        "GC material #536691 is already Test GC's number for Pipe 2 in. Nothing was recorded. | Test GC already numbers Pipe 2 in as GC material #536691 — check the number. Nothing was recorded."
    );
    check("the field's word, beside #693's `GC request #`", GC_MATERIAL_CODE_COPY.field, "GC material #");

    // ── 2: the one sequence both writers go through ──────────────────────────
    log("");
    log("the one sequence the writer goes through:");
    const record = body("lib/gcRequest.server.js", "recordGcRequest");
    const furnished = body("lib/gcRequest.server.js", "gcFurnishedItems");
    check("a request to GC finds its material by the GC's number once, after its GC is named", order(record, "chosenGc(", "materialsForGcCodes("), true);
    check("  and names no material through the catalog on its own", record.includes("materialsNamedInCatalog("), false);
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
        "it reads the numbers in one query, names a new number's material, then takes the GC's lock",
        order(helper, "getGcMaterialCodesByCodes(codes)", "materialsNamedInCatalog(", "withKeyLock(`gc-material-codes::${gcRecordId}`"),
        true
    );
    check("  refusing a number the GC has for another material than the one the form named", /materialIdentityKey\(item\) !== materialIdentityKey\(knownMaterials\.get\(materialRecordId\) \?\? \{\}\)/.test(helper), true);
    check("  and items disagreeing among themselves before it keeps anything", order(helper, "gcMaterialCodesDisagree(entries)", "withKeyLock("), true);
    const keep = body("lib/gcMaterialCode.server.js", "keepPairs");
    check(
        "under the lock it reads, refuses a conflict, writes, reads again, and takes its rows back on a clash",
        order(keep, "const before = await gcRowsFor(", "gcMaterialCodeConflict(", "createGcMaterialCodes(", "const after = await gcRowsFor(", "takeBackGcMaterialCodes(mine)", 'refusal: "raced"'),
        true
    );
    check("  the read after the write counting only rows it did not write", /const others = after\.filter\(\(pair\) => !mine\.includes\(pair\.id\)\);/.test(keep), true);
    const lookup = body("lib/gcMaterialCode.server.js", "lookupGcMaterialCode");
    check("a number is found by itself, never by reading the GC's whole list", /getGcMaterialCodesByCodes\(\[normalizeGcMaterialCode\(code\)\]\)/.test(lookup) && !/getGcsByRecordIds|getLinkedRecords/.test(lookup), true);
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
    assert("a conflict is seen where one is", conflict(GCA, "536691", VALVE) !== null);
    assert("the ordering reader is seen to say no", order("b a", "a", "b") === false);
}

if (isMain(import.meta.url)) standalone(title, run);
