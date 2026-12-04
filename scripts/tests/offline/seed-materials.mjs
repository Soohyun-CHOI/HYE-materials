// A demo seed orders catalog materials of its own, and proves it did (#723).
//
// THE HOLE THIS CLOSES IS ONE THE SERVICE LAYER LEAVES OPEN ON PURPOSE.
// `createItem` accepts a request item with no `Material` and has to: a Draft
// saves without per-item validation (#72), and a row with nothing picked is a
// state a requester is allowed to save. So nothing below the form can refuse the
// shape a forgetful seed produces — and since #723 such a row orders nothing the
// item axis sees: its ordered item links no material, and the price cache skips
// it. Six seeds create request items; the seventh is the problem, and an author
// who never learns the rule exists is the mechanism.
//
// SO THE ASSERTION IS ABOUT THE CALL, NOT ABOUT THE ARGUMENT. "Every
// `createItem` passes a material" is the obvious rule and it is wrong: it would
// forbid the Draft row the form has to be able to save with nothing picked, and
// buying that back needs an exemption list, which `docs/notes/verification.md`
// refuses on `offline/fixture-cleanup.mjs`'s own grounds. What this asks instead
// is that a seed creating request items goes through `_seed_materials.mjs`, and
// the HELPER holds the count of deliberate exceptions. Same division as
// `_fixtures.mjs` and `fixture-cleanup.mjs` one directory over.
//
// NO CATALOG FILE IS COMMITTED, SO THIS CANNOT SAY AN ID EXISTS. The catalog was
// loaded from Soo's file (#722), which is in no folder of this repository, and
// the ids are hard-coded so two runs of `reset_demo.mjs` produce the same demo.
// What this holds is everything short of existence: that each id has a
// `Material ID`'s shape, that no two lists share one — across the demo seeds AND
// the credentialed tier's list — and that a seed names no id outside its own
// list. Existence is `resolveSeedMaterials` and `resolveVerifyMaterials`
// throwing on an id the base lacks, before the script writes anything.
//
// EXIT CODES, per `docs/notes/verification.md`: 0 all clear, 1 something failed.

import { readdirSync, readFileSync } from "node:fs";
import { callsFunction, parseFile, repoPath, walk } from "./_ast.mjs";
import { MATERIAL_ID_PATTERN } from "../../../lib/materialCatalog.js";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A demo seed orders catalog materials of its own and proves it (#723)";

const HELPER = "scripts/demo/_seed_materials.mjs";
const VERIFY_HELPER = "scripts/tests/_materials.mjs";
const VERIFIER = "assertItemsHaveMaterials";

/** The string literals of one parsed file that read as a `Material ID`, prefix and all. */
function materialIdLiterals(ast) {
    const found = [];
    walk(ast, (node) => {
        if (node.type === "Literal" && typeof node.value === "string" && node.value.startsWith("HYE-MAT-")) {
            found.push(node.value);
        }
    });
    return found;
}

/** The plain strings of an array literal, or of the one `Object.freeze(...)` wraps. */
function stringsOf(node) {
    const list = node?.type === "CallExpression" ? node.arguments[0] : node;
    if (list?.type !== "ArrayExpression") return null;
    return list.elements.filter((e) => e?.type === "Literal" && typeof e.value === "string").map((e) => e.value);
}

/**
 * `SEED_MATERIALS`, PARSED RATHER THAN IMPORTED, for this tier's own boundary:
 * the helper reaches `lib/airtable/client.js`, which throws
 * `Missing AIRTABLE_TEST_API_KEY` at module load. `table-field-names.mjs` reads
 * `TABLES` the same way and for the same reason, so this is the repository's
 * answer to the situation rather than a new one. The cost is that a computed
 * entry would be invisible here; each value is asserted to be an array literal
 * of strings, so a computed one fails rather than passing unseen.
 */
function seedMaterialsFromSource() {
    const { ast } = parseFile(HELPER);
    const out = {};
    const computed = [];
    let found = false;
    walk(ast, (node) => {
        if (node.type !== "VariableDeclarator" || node.id?.name !== "SEED_MATERIALS") return;
        // `Object.freeze({ ... })` — take the object it wraps.
        const object = node.init?.type === "CallExpression" ? node.init.arguments[0] : node.init;
        if (object?.type !== "ObjectExpression") return;
        found = true;
        for (const property of object.properties) {
            const key = property.key?.value ?? property.key?.name;
            const list = stringsOf(property.value);
            if (!key || list === null) computed.push(key ?? "(a computed key)");
            else out[key] = list;
        }
    });
    return { entries: out, found, computed };
}

/**
 * `VERIFY_MATERIAL_IDS` out of the credentialed tier's own helper, parsed for the
 * same reason as the object above.
 *
 * IT IS CHECKED HERE RATHER THAN IN A FILE OF ITS OWN because the question is
 * the same question — is every id a `Material ID`, and does any two lists claim
 * one — and the answer has to be computed over BOTH at once or the disjointness
 * clause is only about the demo half.
 */
function verifyMaterialIdsFromSource() {
    const { ast } = parseFile(VERIFY_HELPER);
    let ids = null;
    walk(ast, (node) => {
        if (node.type !== "VariableDeclarator" || node.id?.name !== "VERIFY_MATERIAL_IDS") return;
        ids = stringsOf(node.init);
    });
    return ids;
}

/** Every `scripts/demo/*.mjs` that is a seed rather than a helper. */
function seedFiles() {
    return readdirSync(repoPath("scripts/demo"))
        .filter((f) => f.endsWith(".mjs") && !f.startsWith("_"))
        .sort();
}

/** Every credentialed verification script, which orders from the verify list alone. */
function verifyFiles() {
    return readdirSync(repoPath("scripts/tests"))
        .filter((f) => f.startsWith("verify-") && f.endsWith(".mjs"))
        .sort();
}

export function run({ check, assert, log }) {
    const seeds = seedFiles();
    const { entries: SEED_MATERIALS, found, computed } = seedMaterialsFromSource();
    assert("SEED_MATERIALS was parsed out of the helper", found);
    check("  every list in it is an array literal of strings", computed.length === 0 ? "all" : computed.join(", "), "all");

    log("");
    log("every seed that creates request items goes through the helper:");
    const creators = [];
    for (const file of seeds) {
        const { ast } = parseFile(`scripts/demo/${file}`);
        // `callsFunction` rather than `callsTo`, which returns an ARRAY — and an
        // empty array is truthy, so a first version of this check reported every
        // file in the directory as a seed that creates request items.
        if (!callsFunction(ast, "createItem")) continue;
        creators.push(file);

        const source = readFileSync(repoPath(`scripts/demo/${file}`), "utf8");
        check(`  ${file} calls ${VERIFIER}`, source.includes(`${VERIFIER}(`), true);
        check(`  ${file} has a list of materials`, Object.hasOwn(SEED_MATERIALS, file), true);
    }

    // ANTI-VACUITY. "No seed is missing the call" and "no seed was found at all"
    // are the same result, and the walk is the part that could silently find
    // nothing. The count is typed out so a seed that stops creating items — or a
    // new one that starts — moves it in the same commit.
    log("");
    log("anti-vacuity — the walk really found the seeds:");
    assert("some seed creates request items", creators.length > 0);
    check("  seeds that create request items", creators.length, 6);
    check(
        "  and every list names a seed that does",
        Object.keys(SEED_MATERIALS).filter((file) => !creators.includes(file)).join(", ") || "all",
        "all"
    );

    log("");
    log("every id is a Material ID, and no two lists share one:");
    // THE VERIFY TIER'S LIST IS IN THE SAME COMPARISON, NOT BESIDE IT. A
    // verification run deletes the price rows its orders' generation wrote, and
    // generation upserts on the material and vendor — so a verify script ordering
    // a seed's material from the seed's vendor would overwrite the seed's own
    // permanent price row and then delete it, with nothing to say it had gone.
    const verifyIds = verifyMaterialIdsFromSource();
    assert("VERIFY_MATERIAL_IDS was parsed out of the credentialed helper", Array.isArray(verifyIds));
    const allLists = { ...SEED_MATERIALS, [VERIFY_HELPER]: verifyIds ?? [] };

    const seen = new Map();
    const duplicated = [];
    const malformed = [];
    for (const [file, list] of Object.entries(allLists)) {
        for (const id of list) {
            if (seen.has(id)) duplicated.push(`${id} (${seen.get(id)} and ${file})`);
            else seen.set(id, file);
            if (!MATERIAL_ID_PATTERN.test(id)) malformed.push(`${id} (${file})`);
        }
    }
    check("no id claimed by two lists", duplicated.length === 0 ? "none" : duplicated.join(", "), "none");
    check("no id that is not a Material ID's shape", malformed.length === 0 ? "none" : malformed.join(", "), "none");
    check("  ids allocated in total", seen.size, 70);
    check("  of which the credentialed tier's", verifyIds?.length ?? 0, 12);

    // Sharing a material is what makes two scenarios each other's delivery
    // candidates (#18), so a list must at least exist for each seed; how many a
    // seed needs is its own scenarios' business.
    log("");
    log("each list names at least one material:");
    for (const [file, list] of Object.entries(allLists)) {
        check(`  ${file}`, list.length > 0, true);
    }

    // A SEED NAMING AN ID OUTSIDE ITS OWN LIST is the hole the disjointness above
    // cannot see: `resolveSeedMaterials` refuses an id in NO list, but one in
    // another seed's list resolves, and the two seeds then order one material.
    // The same for a verify script and the verify list. Literals only — a seed
    // reading its ids off `SEED_MATERIALS` holds none, and is its own list by
    // construction.
    log("");
    log("a script names no Material ID outside its own list:");
    const strays = [];
    let literals = 0;
    for (const file of seeds) {
        const own = new Set(SEED_MATERIALS[file] ?? []);
        for (const id of materialIdLiterals(parseFile(`scripts/demo/${file}`).ast)) {
            literals++;
            if (!own.has(id)) strays.push(`${id} (${file})`);
        }
    }
    const verifyOwn = new Set(verifyIds ?? []);
    for (const file of verifyFiles()) {
        for (const id of materialIdLiterals(parseFile(`scripts/tests/${file}`).ast)) {
            literals++;
            if (!verifyOwn.has(id)) strays.push(`${id} (${file})`);
        }
    }
    check("no id named outside its script's list", strays.length === 0 ? "none" : strays.join(", "), "none");
    // ANTI-VACUITY for the line above: `seed_full_demo.mjs` names its 38 by
    // literal, one per scenario key, so a walk that found no literal would say so.
    check("  literal ids read across the seeds and verify scripts", literals, 38);
}

if (isMain(import.meta.url)) standalone(title, run);
