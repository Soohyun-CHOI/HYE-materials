// A job's divisions keep one rule: nothing a record names stops being a division it may name (#730).
//
// WHAT THIS FILE HOLDS, and each claim is a different kind of thing.
//
//   1. THE RULE, BY VALUE. `lib/jobDivision.js` is pure: a job's levels as the names it gives them,
//      whether it has divisions and which level a record names one on, what names a division, the
//      page's order, and every refusal of a change — each called here with the case that should
//      pass beside the case that should not.
//   2. ONE READING OF THE LEVELS. `hasDivisions` and `isOnLastLevel` are the one answer #731, #732
//      and #733 ask, which holds only while nothing else reads what they read: the two level-name
//      fields are named in `lib/jobDivision.js` alone, read off a row in `lib/airtable/jobs.js`
//      alone, and the job's two properties read off it in `lib/jobDivision.js` alone.
//   3. EVERY WRITE IS JUDGED ON THE BASE AS IT STANDS. Each of `lib/jobDivision.server.js`'s four
//      writes runs inside `underJob`, which takes the job's lock and reads the job and its divisions
//      inside it, and asks its refusal before its writer and returns on it.
//
// WHAT IT CANNOT SEE. Source shape is not execution (`_ast.mjs`): a refusal inside `if (false)`
// passes. Whether the page draws each refusal under its form, and whether a press from outside the
// office is refused, are browser work, walked on the test base for #730.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import { readFileSync } from "fs";
import { relative } from "path";
import {
    DIVISION_LEVEL_NAME_FIELDS,
    JOB_DIVISION_COPY as COPY,
    JOB_DIVISION_FIELDS,
    addDivisionRefusal,
    deleteDivisionRefusal,
    divisionLevelNames,
    divisionLevelOf,
    divisionNameOf,
    divisionTree,
    hasDivisions,
    isNamed,
    isOnLastLevel,
    lastDivisionLevel,
    levelNamesRefusal,
    namingRecordIds,
    renameDivisionRefusal,
} from "../../../lib/jobDivision.js";
import { callsBefore, callsTo, insideCallTo, listJsFiles, parseFile, parseSource, repoPath, resolveFunction, toPosix, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A job's divisions keep one rule: nothing a record names stops being one it may name (#730)";

const rec = (tail) => `rec${tail.padEnd(14, "x")}`;
const NONE = { id: rec("Job1"), jobCode: "26-USA-01", closedDate: null, divisionLevel1Name: "", divisionLevel2Name: "" };
const ONE = { ...NONE, id: rec("Job2"), jobCode: "26-USA-02", divisionLevel1Name: "Trade" };
const TWO = { ...NONE, id: rec("Job3"), jobCode: "26-USA-03", divisionLevel1Name: "Area", divisionLevel2Name: "Trade" };
const SHUT = { ...TWO, id: rec("Job4"), jobCode: "26-USA-04", closedDate: "2026-11-02" };

const division = (id, name, { jobId = TWO.id, parentId = null, namedBy = [] } = {}) => ({ id: rec(id), name, jobId, parentId, namedBy });
const AREA_2 = division("A2", "Area 2");
const AREA_10 = division("A10", "Area 10");
const ELEC = division("E", "Electrical", { parentId: AREA_2.id });
const MECH = division("M", "Mechanical", { parentId: AREA_2.id, namedBy: [rec("PR1")] });
const ELEC_10 = division("E10", "Electrical", { parentId: AREA_10.id });
const ON_TWO = [AREA_10, ELEC, AREA_2, MECH, ELEC_10];
const PIPING = division("P", "Piping", { jobId: ONE.id });
const CIVIL = division("C", "Civil", { jobId: ONE.id, namedBy: [rec("PO1")] });
const ON_ONE = [PIPING, CIVIL];

const said = (value) => (value === null ? "none" : value);

/** The files under `app/` and `lib/` whose source satisfies `test`, sorted. */
function filesWhere(test) {
    const out = [];
    for (const dir of ["app", "lib"]) {
        for (const full of listJsFiles(repoPath(dir))) {
            const rel = toPosix(relative(repoPath("."), full));
            if (test(rel, full)) out.push(rel);
        }
    }
    return out.sort();
}

/** The files reading a property of this name off anything. */
function propertyReaders(names) {
    return filesWhere((rel) => {
        let found = false;
        walk(parseFile(rel).ast, (n) => {
            if (n.type === "MemberExpression" && !n.computed && names.includes(n.property?.name)) found = true;
        });
        return found;
    });
}

/** Each write of the server module: the refusal it asks and the writer it calls. */
const WRITES = [
    ["saveDivisionLevelNames", "levelNamesRefusal", "setJobDivisionLevelNames"],
    ["addDivision", "addDivisionRefusal", "createJobDivision"],
    ["renameDivision", "renameDivisionRefusal", "renameJobDivision"],
    ["deleteDivision", "deleteDivisionRefusal", "deleteJobDivision"],
];

/** Whether the refusal's answer is bound to a name an `if (name) return …` reads, before the writer. */
function returnsOnRefusal(fn, refusalName) {
    let bound = null;
    walk(fn, (n) => {
        if (n.type === "VariableDeclarator" && n.id?.type === "Identifier" && n.init?.type === "CallExpression" && n.init.callee?.name === refusalName) bound = n.id.name;
    });
    if (!bound) return false;
    let returns = false;
    walk(fn, (n) => {
        if (n.type !== "IfStatement" || n.test?.type !== "Identifier" || n.test.name !== bound) return;
        const body = n.consequent?.type === "BlockStatement" ? n.consequent.body[0] : n.consequent;
        if (body?.type === "ReturnStatement") returns = true;
    });
    return returns;
}

export function run({ check, log }) {
    // ── 1: the rule, by value ─────────────────────────────────────────────────
    log("a job's levels, as the names it gives them:");
    check(
        "none, one or two, level 1 first",
        [NONE, ONE, TWO].map((job) => divisionLevelNames(job).join("/") || "none").join(" | "),
        "none | Trade | Area/Trade"
    );
    check(
        "  a name is kept trimmed, its spaces made one",
        divisionLevelNames({ divisionLevel1Name: "  Work   area ", divisionLevel2Name: "\tTrade " }).join("/"),
        "Work area/Trade"
    );
    check(
        "  a second name with no first is no level, and a blank first is none",
        [{ divisionLevel2Name: "Trade" }, { divisionLevel1Name: "   ", divisionLevel2Name: "Trade" }, null, undefined]
            .map((job) => divisionLevelNames(job).length)
            .join(" "),
        "0 0 0 0"
    );
    check("whether a job is divided, and the level a record names one on", [NONE, ONE, TWO].map((job) => `${hasDivisions(job)}:${lastDivisionLevel(job)}`).join(" "), "false:0 true:1 true:2");
    check("a division's level is its parent's", [AREA_2, ELEC, {}, null].map(divisionLevelOf).join(" "), "1 2 1 1");
    check(
        "a record on a two-level job names a level-2 division of that job, never a level-1 one",
        [isOnLastLevel(TWO, ELEC), isOnLastLevel(TWO, AREA_2)].join(" "),
        "true false"
    );
    check(
        "  on a one-level job a level-1 one, never a level-2 row left by a hand edit",
        [isOnLastLevel(ONE, PIPING), isOnLastLevel(ONE, { ...ELEC, jobId: ONE.id })].join(" "),
        "true false"
    );
    check(
        "  and never another job's on the same level, nor any on a job with none, nor none",
        [isOnLastLevel(ONE, { ...PIPING, jobId: TWO.id }), isOnLastLevel(NONE, { ...AREA_2, jobId: NONE.id }), isOnLastLevel(TWO, null), isOnLastLevel(null, ELEC)].join(" "),
        "false false false false"
    );

    log("");
    log("what names a division:");
    check(
        "every record id in a field but its own three, each once",
        namingRecordIds({
            [JOB_DIVISION_FIELDS.name]: "Area 2",
            [JOB_DIVISION_FIELDS.job]: [rec("Job3")],
            [JOB_DIVISION_FIELDS.parent]: [rec("A1")],
            [JOB_DIVISION_FIELDS.children]: [rec("E"), rec("M")],
            "Purchase Requests": [rec("PR1"), rec("PR2")],
            "A field nobody expected": [rec("PR1"), rec("X9")],
        }).join(" "),
        [rec("PR1"), rec("PR2"), rec("X9")].join(" ")
    );
    check(
        "  but not a lookup's text, a number, an attachment or a name like an id",
        namingRecordIds({
            "Job Code (from Job)": ["26-USA-03"],
            Count: 3,
            Files: [{ id: "attAbcdefghijklmn", url: "https://x" }],
            Note: ["rec short", "recABCDEFGHIJKLMNOP"],
        }).length,
        0
    );
    check("  and a row with nothing on it, or no row, names nothing", `${namingRecordIds({}).length} ${namingRecordIds(undefined).length}`, "0 0");
    check("a division is in use while anything names it", [MECH, ELEC, {}, null].map(isNamed).join(" "), "true false false false");

    log("");
    log("the page's order:");
    check(
        "level 1 by name, numbers as numbers, each with its own level 2 by name",
        divisionTree(ON_TWO)
            .map(({ division: d, children }) => `${d.name} [${children.map((c) => c.name).join(", ")}]`)
            .join(" | "),
        "Area 2 [Electrical, Mechanical] | Area 10 [Electrical]"
    );
    check("  and none for none", divisionTree(undefined).length, 0);

    log("");
    log("the level names, and what a change to them may not do:");
    const levels = (job, divisions, names) => said(levelNamesRefusal(job, divisions, names));
    check("a closed job's levels are kept as they stand", levels(SHUT, [], ["Area", "Trade"]), "26-USA-04 is closed.");
    check("  level 2 is not named before level 1", levels(NONE, [], ["", "Trade"]), COPY.refusal.secondWithoutFirst);
    check("  a level holding divisions is not removed", [levels(TWO, ON_TWO, ["Area", ""]), levels(ONE, ON_ONE, ["", ""])].join(" | "), `${COPY.refusal.levelHolds(2)} | ${COPY.refusal.levelHolds(1)}`);
    check("    nor both at once, level 2 said first", levels(TWO, ON_TWO, ["", ""]), COPY.refusal.levelHolds(2));
    check("  level 2 is not added while a division is in use", levels(ONE, ON_ONE, ["Trade", "Area"]), COPY.refusal.secondWhileNamed);
    check(
        "  and each passes once nothing stands in its way",
        [
            levels(NONE, [], ["Trade", ""]),
            levels(NONE, [], ["Area", "Trade"]),
            levels(ONE, [PIPING], ["Trade", "Area"]),
            levels(TWO, [AREA_2, AREA_10], ["Area", ""]),
            levels(ONE, [], ["", ""]),
            levels(TWO, ON_TWO, ["Zone", "Craft"]),
            levels(ONE, ON_ONE, ["Scope", ""]),
        ].join(" "),
        "none none none none none none none"
    );

    log("");
    log("a division added, renamed or deleted:");
    const add = (job, divisions, input) => said(addDivisionRefusal(job, divisions, input));
    check("nothing is added on a level the job has not named", [add(NONE, [], { name: "Civil" }), add(ONE, ON_ONE, { parentId: PIPING.id, name: "Civil" })].join(" | "), `${COPY.refusal.levelNotNamed(1)} | ${COPY.refusal.levelNotNamed(2)}`);
    check("  nor under a division that is gone or is not on level 1", [add(TWO, ON_TWO, { parentId: rec("Gone"), name: "X" }), add(TWO, ON_TWO, { parentId: ELEC.id, name: "X" })].join(" | "), `${COPY.refusal.gone} | ${COPY.refusal.gone}`);
    check("  nor with no name", add(TWO, ON_TWO, { name: "   " }), COPY.refusal.nameMissing);
    check(
        "  nor a name beside one it matches, case and spaces aside, said as it stands",
        [add(TWO, ON_TWO, { name: " area  2 " }), add(TWO, ON_TWO, { parentId: AREA_2.id, name: "ELECTRICAL" })].join(" | "),
        `${COPY.refusal.nameTaken("Area 2")} | ${COPY.refusal.nameTaken("Electrical")}`
    );
    check(
        "  but the same name under another parent is its own, and a new one passes",
        [add(TWO, ON_TWO, { parentId: AREA_10.id, name: "Mechanical" }), add(TWO, ON_TWO, { name: "Area 3" })].join(" "),
        "none none"
    );
    check("  and nothing is added on a closed job", add(SHUT, [], { name: "Area 1" }), "26-USA-04 is closed.");

    const rename = (job, divisions, input) => said(renameDivisionRefusal(job, divisions, input));
    check(
        "a rename finds its division among the job's, and keeps its siblings' names apart",
        [
            rename(TWO, ON_TWO, { divisionId: rec("Gone"), name: "X" }),
            rename(TWO, ON_TWO, { divisionId: ELEC.id, name: "mechanical" }),
            rename(TWO, ON_TWO, { divisionId: ELEC.id, name: "" }),
        ].join(" | "),
        `${COPY.refusal.gone} | ${COPY.refusal.nameTaken("Mechanical")} | ${COPY.refusal.nameMissing}`
    );
    check(
        "  but its own name in other letters, a cousin's name and a named one's rename all pass",
        [
            rename(TWO, ON_TWO, { divisionId: ELEC.id, name: "ELECTRICAL" }),
            rename(TWO, ON_TWO, { divisionId: ELEC_10.id, name: "Mechanical" }),
            rename(TWO, ON_TWO, { divisionId: MECH.id, name: "Plumbing" }),
        ].join(" "),
        "none none none"
    );
    check("  and nothing is renamed on a closed job", rename(SHUT, [{ ...AREA_2, jobId: SHUT.id }], { divisionId: AREA_2.id, name: "Area 3" }), "26-USA-04 is closed.");

    const remove = (job, divisions, input) => said(deleteDivisionRefusal(job, divisions, input));
    check(
        "a delete is refused for one that is gone, one with divisions under it, and one in use",
        [remove(TWO, ON_TWO, { divisionId: rec("Gone") }), remove(TWO, ON_TWO, { divisionId: AREA_2.id }), remove(TWO, ON_TWO, { divisionId: MECH.id })].join(" | "),
        `${COPY.refusal.gone} | ${COPY.refusal.holdsDivisions("Area 2")} | ${COPY.refusal.named("Mechanical")}`
    );
    check(
        "  and passes for one nothing names and nothing is under",
        [remove(TWO, ON_TWO, { divisionId: ELEC.id }), remove(TWO, [AREA_10], { divisionId: AREA_10.id }), remove(ONE, ON_ONE, { divisionId: PIPING.id })].join(" "),
        "none none none"
    );
    check("  but not on a closed job", remove(SHUT, [{ ...ELEC, jobId: SHUT.id }], { divisionId: ELEC.id }), "26-USA-04 is closed.");

    log("");
    log("the words, typed out:");
    check(
        "every refusal",
        [
            COPY.refusal.nameMissing,
            COPY.refusal.nameTaken("Area 2"),
            COPY.refusal.secondWithoutFirst,
            COPY.refusal.levelHolds(2),
            COPY.refusal.secondWhileNamed,
            COPY.refusal.levelNotNamed(1),
            COPY.refusal.holdsDivisions("Area 2"),
            COPY.refusal.named("Mechanical"),
            COPY.refusal.gone,
        ].join(" | "),
        "Enter a name. | Area 2 already exists here. | Name level 1 before level 2. | " +
            "Level 2 still has divisions. Delete them before removing the level. | " +
            "Level 2 can't be added while this job's divisions are in use. | Name level 1 before adding to it. | " +
            "Area 2 has divisions under it. Delete those first. | Mechanical is in use, so it can't be deleted. | " +
            "That division no longer exists."
    );
    check("a name typed is kept as a level's is", divisionNameOf("  Area   2 "), "Area 2");

    // ── 2: one reading of the levels ──────────────────────────────────────────
    log("");
    log("one reading of the levels:");
    check(
        "the two level-name fields are named by the rule module alone",
        filesWhere((rel, full) => DIVISION_LEVEL_NAME_FIELDS.some((name) => readFileSync(full, "utf8").includes(`"${name}"`))).join(" ") || "none",
        "lib/jobDivision.js"
    );
    check(
        "  and spelled by its constant only where a row is read or written: the job reader and the server module",
        filesWhere((rel) => {
            let found = false;
            walk(parseFile(rel).ast, (n) => {
                if (n.type === "MemberExpression" && n.computed && n.object?.name === "DIVISION_LEVEL_NAME_FIELDS") found = true;
            });
            return found;
        }).join(" "),
        "lib/airtable/jobs.js lib/jobDivision.server.js"
    );
    check("  and the job's two properties read off it by the rule module alone", propertyReaders(["divisionLevel1Name", "divisionLevel2Name"]).join(" "), "lib/jobDivision.js");
    check(
        "the division table's fields are named by the rule module alone",
        filesWhere((rel, full) => ["Division Name", "Parent Division", "Job Divisions (as Parent)"].some((name) => readFileSync(full, "utf8").includes(`"${name}"`))).join(" "),
        "lib/jobDivision.js"
    );

    // ── 3: every write is judged on the base as it stands ─────────────────────
    log("");
    log("each write is judged under the job's lock, on the job and divisions read inside it:");
    const server = parseFile("lib/jobDivision.server.js");
    const underJob = resolveFunction(server.ast, "underJob");
    const lockCall = callsTo(underJob ?? {}, "withKeyLock")[0];
    check(
        "underJob takes the job's lock, and reads the job and its divisions inside it",
        ["getJobForDivisions", "getJobDivisions"].map((reader) => {
            const call = callsTo(underJob ?? {}, reader)[0];
            return `${reader}: ${call && lockCall ? insideCallTo(underJob, call, "withKeyLock") : "no call"}`;
        }).join(", "),
        "getJobForDivisions: true, getJobDivisions: true"
    );
    check("  a lock keyed on the job alone", lockCall ? server.source.slice(lockCall.arguments[0].start, lockCall.arguments[0].end) : "none", "`job-divisions::${id}`");
    for (const [name, refusal, writer] of WRITES) {
        const fn = resolveFunction(server.ast, name);
        const call = callsTo(fn ?? {}, refusal)[0];
        check(
            `${name}: inside underJob, asks ${refusal} before ${writer}, and returns on it`,
            [Boolean(call) && insideCallTo(fn, call, "underJob"), callsBefore(fn ?? {}, refusal, writer), returnsOnRefusal(fn ?? {}, refusal)].join(" "),
            "true true true"
        );
    }
    check(
        "and nothing but the server module imports or calls a writer",
        filesWhere((rel) => {
            if (rel === "lib/jobDivision.server.js" || rel.startsWith("lib/airtable/")) return false;
            const { ast } = parseFile(rel);
            const writers = WRITES.map(([, , writer]) => writer);
            const imports = ast.body.some((n) => n.type === "ImportDeclaration" && n.specifiers.some((spec) => writers.includes(spec.imported?.name)));
            return imports || writers.some((writer) => callsTo(ast, writer).length > 0);
        }).join(" ") || "none",
        "none"
    );

    // ── anti-vacuity: each reading tells the right shape from the wrong one ─────
    log("");
    log("anti-vacuity — each reading tells the right shape from the wrong one:");
    const planted = parseSource(
        [
            "function lock(id, write) { return withKeyLock(`k`, async () => write(await getJobForDivisions(id))); }",
            "async function late(id) { return lock(id, async (job) => { await createJobDivision({}); const refusal = addDivisionRefusal(job); if (refusal) return { refusal }; }); }",
            "async function unread(id) { return lock(id, async (job) => { const refusal = addDivisionRefusal(job); await createJobDivision({}); }); }",
            "async function outside(id) { const refusal = addDivisionRefusal(null); if (refusal) return { refusal }; return lock(id, () => createJobDivision({})); }",
            "async function early() { const job = await getJobForDivisions('x'); return withKeyLock('k', () => job); }",
        ].join("\n"),
        "planted"
    );
    const lateFn = resolveFunction(planted.ast, "late");
    check("a refusal after the write is seen as late", callsBefore(lateFn, "addDivisionRefusal", "createJobDivision"), false);
    check("  one nobody returns on is seen, and one returned on", `${returnsOnRefusal(resolveFunction(planted.ast, "unread"), "addDivisionRefusal")} ${returnsOnRefusal(lateFn, "addDivisionRefusal")}`, "false true");
    const outsideFn = resolveFunction(planted.ast, "outside");
    check("  one asked outside the lock is seen outside it", insideCallTo(outsideFn, callsTo(outsideFn, "addDivisionRefusal")[0], "lock"), false);
    const earlyFn = resolveFunction(planted.ast, "early");
    check("  and a job read before the lock is seen before it", insideCallTo(earlyFn, callsTo(earlyFn, "getJobForDivisions")[0], "withKeyLock"), false);
    let plantedReads = 0;
    walk(parseSource("const named = job.divisionLevel1Name || job['divisionLevel2Name'];").ast, (n) => {
        if (n.type === "MemberExpression" && !n.computed && ["divisionLevel1Name", "divisionLevel2Name"].includes(n.property?.name)) plantedReads++;
    });
    check("  a level read off a job is seen, though not one by a computed key", plantedReads, 1);
}

if (isMain(import.meta.url)) await standalone(title, run);
