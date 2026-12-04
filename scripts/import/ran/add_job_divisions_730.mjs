// Makes `Job Divisions` (#730) and the two names a job gives its levels, `Jobs."Division Level 1 Name"`
// and `"Division Level 2 Name"`. Re-run safe: each step asks the base first and does only what is still
// undone, so a second run on a finished base writes nothing.
//
// WHAT IT MAKES. A job may divide its work on one level or two, each level under the name that job uses
// for it. One table holds both levels: a row with no `Parent Division` is on level 1, a row with one is
// on level 2 under that level-1 row of the same job, and every row names its `Job`. Why one table and not
// one per level, and what may change once a record names a division, are `lib/jobDivision.js`'s header
// and `docs/notes/jobs.md`'s.
//
//   1. `Job Divisions`, with `Division Name` (the primary) and `Job`, a link to `Jobs` whose far side
//      `Jobs."Job Divisions"` is described;
//   2. `Parent Division`, a link to its own table, whose far side — `From field: Parent Division` as the
//      API makes it (#677, `airtable-access.md`'s seventeenth entry) — is renamed `Job Divisions (as
//      Parent)` and described;
//   3. `Jobs."Division Level 1 Name"` and `"Division Level 2 Name"`, text, last among the fields.
//
// WHAT IT CANNOT DO. The Metadata API refuses `prefersSingleRecordLink` on create and on update, so both
// links are made allowing many records and every writer writes one. Turning them single is a hand step on
// each base, which the re-read reports, and the run exits 2 until it is done. It writes no record: the
// live base's divisions are the office's to enter on the app's page, and the test base's are a browser
// walk's.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/add_job_divisions_730-<base>-<at>.jsonl`,
// one line per request with its payload — and for a rename or a description, what it replaces — before it is
// sent. There is no `--revert`: a table and a field are not deleted through the API.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_job_divisions_730.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_job_divisions_730.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_job_divisions_730.mjs   (dry run, live)
//
// No loader flag: this file imports only built-ins and the base's module.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base reads as this run leaves it and no hand step is
// outstanding, 1 something failed or a table or field is not the one this expects, 2 a dry run with
// something still to write, or a hand step still to take.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

let airtable = null;

const SCRIPT = "add_job_divisions_730";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const JOBS = "Jobs";
const TABLE = {
    name: "Job Divisions",
    description:
        "The divisions a job's work is split into (#730), on one level or two, each level under the name the job gives it in " +
        "Jobs.\"Division Level 1 Name\" and \"Division Level 2 Name\". A row with no Parent Division is on level 1; a row with one is " +
        "on level 2, under that level-1 division of the same job. Kept by the office on the app's divisions page until the job's page " +
        "(#487) does it. The rules are lib/jobDivision.js's: a name is unique among the divisions beside it, a division that holds " +
        "divisions or that anything names is never deleted, and level 2 is added only while nothing names one of the job's divisions.",
};

/** The primary, made with the table. */
const NAME_FIELD = {
    name: "Division Name",
    type: "singleLineText",
    description:
        "The division's name as the office types it (#730), unique among the divisions beside it — the job's level-1 divisions, or the " +
        "level-2 divisions under the same parent — compared without regard to case or runs of spaces (lib/jobDivision.js). Renaming " +
        "one renames it wherever it is named, which is by link.",
};

/** The two links: `to` null is the table itself. */
const JOB_LINK = {
    name: "Job",
    to: JOBS,
    description:
        "The job the division belongs to (#730), on both levels: a level-2 division names its parent's job. One record, enforced by " +
        "the app and set by hand; written when the row is made and never after.",
    reverse: "Job Divisions",
    reverseDescription: "Reverse link of Job Divisions.\"Job\" (#730): the job's divisions, on both of its levels.",
};
const PARENT_LINK = {
    name: "Parent Division",
    to: null,
    description:
        "On a level-2 division (#730), the level-1 division of the same job it is under; empty on a level-1 division. One record, " +
        "enforced by the app and set by hand; written when the row is made and never after.",
    reverse: "Job Divisions (as Parent)",
    reverseDescription:
        "Reverse link of Job Divisions.\"Parent Division\" (#730): on a level-1 division, the level-2 divisions under it. Named as " +
        "this base names a second relation between two tables.",
};

/** The two names a job gives its levels, made last among `Jobs`' fields, in this order. */
const LEVEL_FIELDS = [
    {
        name: "Division Level 1 Name",
        type: "singleLineText",
        description:
            "What this job calls the first level of its divisions (#730) — Trade, Area, or whatever the job uses — shown wherever one " +
            "is. Empty on a job with no divisions, which works as every job did before. The divisions are Job Divisions rows; the " +
            "office sets it on the app's divisions page, and clears it only while level 1 holds no division (lib/jobDivision.js).",
    },
    {
        name: "Division Level 2 Name",
        type: "singleLineText",
        description:
            "What this job calls the second level of its divisions (#730), each under one level-1 division; empty on a job using one " +
            "level or none. Set only beside a level-1 name and only while nothing names one of the job's divisions, and cleared only " +
            "while level 2 holds no division (lib/jobDivision.js).",
    },
];

let calls = 0;
let ledger = null;

function log(line = "") {
    console.log(line);
}

async function request(method, path, body, before = undefined) {
    if (method !== "GET") {
        if (!ledger) {
            mkdirSync(LEDGER_DIR, { recursive: true });
            const at = new Date().toISOString();
            ledger = join(LEDGER_DIR, `${SCRIPT}-${airtable.live ? "live" : "test"}-${at.replace(/[:.]/g, "-")}.jsonl`);
            log(`  ledger: ${ledger}`);
        }
        // The base is named by the file's name and not in the path: the live base's id is written in
        // one file alone (`lib/airtableBase.js`, #534).
        const where = path.replace(airtable.baseId, "{baseId}");
        appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), method, path: where, body, ...(before === undefined ? {} : { before }) }) + "\n");
    }
    calls++;
    const res = await fetch(`${API_ROOT}${path}`, {
        method,
        headers: { Authorization: `Bearer ${airtable.apiKey}`, "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
    return text === "" ? null : JSON.parse(text);
}

const readTables = async (baseId) => (await request("GET", `/meta/bases/${baseId}/tables`)).tables;
const byName = (tables, name) => tables.find((t) => t.name === name) ?? null;
const fieldNamed = (table, name) => table?.fields.find((f) => f.name === name) ?? null;

/** Every fact of the schema but the tables and field ids in `skip`. */
function shape(tables, skip) {
    return JSON.stringify(
        tables
            .filter((t) => !skip.has(t.id))
            .map((t) => ({
                id: t.id,
                name: t.name,
                primaryFieldId: t.primaryFieldId,
                description: t.description ?? "",
                fields: t.fields
                    .filter((f) => !skip.has(f.id))
                    .map((f) => ({ id: f.id, name: f.name, type: f.type, options: f.options ?? null, description: f.description ?? "" })),
            }))
    );
}

/** What is wrong with a link as the base holds it, or null. */
function linkFault(tables, link) {
    const own = byName(tables, TABLE.name);
    const field = fieldNamed(own, link.name);
    if (!field) return "missing";
    const far = link.to === null ? own : byName(tables, link.to);
    if (field.type !== "multipleRecordLinks") return `a ${field.type}, not a link`;
    if (field.options?.linkedTableId !== far.id) return `a link to ${field.options?.linkedTableId}, not ${far.name}`;
    if (!field.options?.inverseLinkFieldId) return `a link with no field on ${far.name}`;
    if (!far.fields.some((f) => f.id === field.options.inverseLinkFieldId)) return `a link whose far side ${field.options.inverseLinkFieldId} is not on ${far.name}`;
    return null;
}

/** A link's far side, as the base holds it. */
function reverseOf(tables, link) {
    const own = byName(tables, TABLE.name);
    const far = link.to === null ? own : byName(tables, link.to);
    const field = fieldNamed(own, link.name);
    return { far, reverse: far.fields.find((f) => f.id === field.options.inverseLinkFieldId) };
}

function finish(code, verdict) {
    log("");
    log(`${calls} Airtable API call(s). ${verdict}.`);
    return code;
}

async function main() {
    const apply = process.argv.includes("--apply");
    try {
        airtable = resolveAirtableBase();
    } catch (error) {
        log(`${error.message} — run with --env-file=.env.local`);
        return 1;
    }
    const baseId = airtable.baseId;
    log("=".repeat(72));
    log("A job's divisions (#730)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const jobs = byName(before, JOBS);
    if (!jobs) return finish(1, `no ${JOBS} table on this base`);
    for (const level of LEVEL_FIELDS) {
        const standing = fieldNamed(jobs, level.name);
        if (standing && standing.type !== level.type) return finish(1, `${JOBS}."${level.name}" (${standing.id}) is a ${standing.type}, not ${level.type}`);
    }

    let tables = before;
    let pending = 0;

    // ── 1. the table, its primary and `Job` ─────────────────────────────────
    const standingTable = byName(tables, TABLE.name);
    if (standingTable) {
        const primary = standingTable.fields.find((f) => f.id === standingTable.primaryFieldId);
        if (primary?.name !== NAME_FIELD.name || primary.type !== NAME_FIELD.type) {
            return finish(1, `${TABLE.name}'s primary is ${primary?.name} (${primary?.type}), not ${NAME_FIELD.name}`);
        }
        const fault = linkFault(tables, JOB_LINK);
        if (fault) return finish(1, `${TABLE.name}."${JOB_LINK.name}" is ${fault}`);
        log(`  ${TABLE.name} (${standingTable.id}) stands, with ${NAME_FIELD.name} and ${JOB_LINK.name}`);
    } else if (!apply) {
        log(`  would make ${TABLE.name}, its primary ${NAME_FIELD.name} and ${JOB_LINK.name}, a link to ${JOBS}`);
        log(`  would describe ${JOBS}."${JOB_LINK.reverse}"`);
        log(`  would make ${PARENT_LINK.name}, a link to ${TABLE.name} itself, and name its far side "${PARENT_LINK.reverse}"`);
        for (const level of LEVEL_FIELDS) if (!fieldNamed(jobs, level.name)) log(`  would make ${JOBS}."${level.name}"`);
        log("");
        log("DRY RUN — the table would be made and was not.");
        return finish(2, "dry run");
    } else {
        const body = {
            name: TABLE.name,
            description: TABLE.description,
            fields: [
                { name: NAME_FIELD.name, type: NAME_FIELD.type, description: NAME_FIELD.description },
                { name: JOB_LINK.name, type: "multipleRecordLinks", description: JOB_LINK.description, options: { linkedTableId: jobs.id } },
            ],
        };
        const made = await request("POST", `/meta/bases/${baseId}/tables`, body);
        log(`  made ${TABLE.name} (${made.id})`);
        tables = await readTables(baseId);
        const fault = linkFault(tables, JOB_LINK);
        if (fault) return finish(1, `${TABLE.name}."${JOB_LINK.name}" is ${fault}`);
    }

    // ── 2. `Parent Division`, a link to the table itself ─────────────────────
    if (!fieldNamed(byName(tables, TABLE.name), PARENT_LINK.name)) {
        if (!apply) {
            log(`  would make ${TABLE.name}."${PARENT_LINK.name}", a link to ${TABLE.name} itself`);
            pending++;
        } else {
            const own = byName(tables, TABLE.name);
            const body = { name: PARENT_LINK.name, type: "multipleRecordLinks", description: PARENT_LINK.description, options: { linkedTableId: own.id } };
            const made = await request("POST", `/meta/bases/${baseId}/tables/${own.id}/fields`, body);
            log(`  made ${TABLE.name}."${PARENT_LINK.name}" (${made.id}) — answered ${JSON.stringify(made.options)}`);
            tables = await readTables(baseId);
        }
    }
    if (fieldNamed(byName(tables, TABLE.name), PARENT_LINK.name)) {
        const fault = linkFault(tables, PARENT_LINK);
        if (fault) {
            log(`  STOPPED: ${TABLE.name}."${PARENT_LINK.name}" is ${fault}`);
            log("  A self-link with no far side is made again in the UI: delete it there and run this again.");
            return finish(1, "a link was made with no far side");
        }
    }

    // ── each link's far side, named and described ───────────────────────────
    for (const link of [JOB_LINK, PARENT_LINK]) {
        if (!fieldNamed(byName(tables, TABLE.name), link.name)) continue;
        const { far, reverse } = reverseOf(tables, link);
        const clash = far.fields.find((f) => f.name === link.reverse && f.id !== reverse.id);
        if (clash) return finish(1, `${far.name} already holds another field named ${link.reverse} (${clash.id})`);
        const change = {
            ...(reverse.name === link.reverse ? {} : { name: link.reverse }),
            ...((reverse.description ?? "") === link.reverseDescription ? {} : { description: link.reverseDescription }),
        };
        if (Object.keys(change).length === 0) {
            log(`  ${far.name}."${link.reverse}" (${reverse.id}) is named and described`);
        } else if (!apply) {
            log(`  would ${change.name ? `rename ${far.name}."${reverse.name}" to "${link.reverse}"` : `describe ${far.name}."${reverse.name}"`}`);
            pending++;
        } else {
            await request("PATCH", `/meta/bases/${baseId}/tables/${far.id}/fields/${reverse.id}`, change, { name: reverse.name, description: reverse.description ?? "" });
            log(`  ${change.name ? `renamed ${far.name}."${reverse.name}" to "${link.reverse}"` : `described ${far.name}."${reverse.name}"`} (${reverse.id})`);
            tables = await readTables(baseId);
        }
    }

    // ── 3. the two names a job gives its levels ─────────────────────────────
    for (const level of LEVEL_FIELDS) {
        const standing = fieldNamed(byName(tables, JOBS), level.name);
        if (standing) {
            log(`  ${JOBS}."${level.name}" (${standing.id}) stands`);
            continue;
        }
        if (!apply) {
            log(`  would make ${JOBS}."${level.name}"`);
            pending++;
            continue;
        }
        const made = await request("POST", `/meta/bases/${baseId}/tables/${jobs.id}/fields`, level);
        log(`  made ${JOBS}."${level.name}" (${made.id})`);
    }
    tables = await readTables(baseId);

    // ── every description this writes, written again where it differs ───────
    const described = [
        { label: `${TABLE.name}'s description`, table: TABLE.name, field: null, description: TABLE.description },
        { label: `${TABLE.name}."${NAME_FIELD.name}"`, table: TABLE.name, field: NAME_FIELD.name, description: NAME_FIELD.description },
        { label: `${TABLE.name}."${JOB_LINK.name}"`, table: TABLE.name, field: JOB_LINK.name, description: JOB_LINK.description },
        { label: `${TABLE.name}."${PARENT_LINK.name}"`, table: TABLE.name, field: PARENT_LINK.name, description: PARENT_LINK.description },
        ...LEVEL_FIELDS.map((level) => ({ label: `${JOBS}."${level.name}"`, table: JOBS, field: level.name, description: level.description })),
    ];
    for (const entry of described) {
        const table = byName(tables, entry.table);
        const target = entry.field === null ? table : fieldNamed(table, entry.field);
        if (!target) continue;
        if ((target.description ?? "") === entry.description) continue;
        if (!apply) {
            log(`  would write ${entry.label}'s description`);
            pending++;
            continue;
        }
        const path = entry.field === null ? `/meta/bases/${baseId}/tables/${table.id}` : `/meta/bases/${baseId}/tables/${table.id}/fields/${target.id}`;
        await request("PATCH", path, { description: entry.description }, target.description ?? "");
        log(`  wrote ${entry.label}'s description`);
    }
    if (pending > 0) return finish(2, "dry run");

    // ── read back ───────────────────────────────────────────────────────────
    tables = await readTables(baseId);
    const own = byName(tables, TABLE.name);
    const jobsAfter = byName(tables, JOBS);
    const wrong = [];
    const primary = own.fields.find((f) => f.id === own.primaryFieldId);
    if (primary?.name !== NAME_FIELD.name || primary.type !== NAME_FIELD.type) wrong.push(`${TABLE.name}'s primary is not ${NAME_FIELD.name}`);
    for (const link of [JOB_LINK, PARENT_LINK]) {
        const fault = linkFault(tables, link);
        if (fault) {
            wrong.push(`${TABLE.name}."${link.name}" is ${fault}`);
            continue;
        }
        const { far, reverse } = reverseOf(tables, link);
        if (reverse.name !== link.reverse) wrong.push(`${far.name}."${reverse.name}" (${reverse.id}) is not named "${link.reverse}"`);
        if ((reverse.description ?? "") !== link.reverseDescription) wrong.push(`${far.name}."${link.reverse}"'s description did not read back as written`);
    }
    const expectedFields = [NAME_FIELD.name, JOB_LINK.name, PARENT_LINK.name, PARENT_LINK.reverse];
    const extra = own.fields.map((f) => f.name).filter((name) => !expectedFields.includes(name));
    if (extra.length > 0) wrong.push(`${TABLE.name} holds fields this did not make: ${extra.join(", ")}`);
    for (const entry of described) {
        const target = entry.field === null ? byName(tables, entry.table) : fieldNamed(byName(tables, entry.table), entry.field);
        if (!target) wrong.push(`${entry.label} is missing`);
        else if ((target.description ?? "") !== entry.description) wrong.push(`${entry.label}'s description did not read back as written`);
    }
    const levelIds = LEVEL_FIELDS.map((level) => fieldNamed(jobsAfter, level.name)?.id);
    const tail = jobsAfter.fields.slice(-LEVEL_FIELDS.length).map((f) => f.id);
    if (before.some((t) => t.name === TABLE.name) === false && JSON.stringify(tail) !== JSON.stringify(levelIds)) {
        wrong.push(`${JOBS}' last fields are not ${LEVEL_FIELDS.map((l) => l.name).join(" and ")}, in that order`);
    }
    // Every other fact of the base — ids, names, types, options, descriptions — as it stood before. What
    // this made is left out of the after side, and the far side of `Job` was not in the before side.
    const madeNow = new Set([own.id, ...levelIds.filter((id) => !jobs.fields.some((f) => f.id === id))]);
    const jobReverse = jobsAfter.fields.find((f) => f.name === JOB_LINK.reverse);
    if (jobReverse && !jobs.fields.some((f) => f.id === jobReverse.id)) madeNow.add(jobReverse.id);
    const stoodBefore = new Set([...madeNow, ...(byName(before, TABLE.name) ? [byName(before, TABLE.name).id] : [])]);
    if (shape(tables, madeNow) !== shape(before, stoodBefore)) wrong.push("the schema changed beyond the table, its links' far sides and the two level names");

    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    log(`  ${TABLE.name} (${own.id}): ${own.fields.map((f) => `${f.name} ${f.id}`).join(", ")}`);
    log(`  ${JOBS}: ${LEVEL_FIELDS.map((l, i) => `${l.name} ${levelIds[i]}`).join(", ")}, ${JOB_LINK.reverse} ${jobReverse?.id}`);
    log("  every description as written; every other table and field unchanged");
    const multiple = [JOB_LINK, PARENT_LINK].map((link) => fieldNamed(own, link.name)).filter((f) => f.options?.prefersSingleRecordLink !== true);
    if (multiple.length > 0) {
        log("");
        log("HAND STEP — the Metadata API refuses prefersSingleRecordLink (airtable-access.md):");
        for (const field of multiple) log(`  ${TABLE.name}."${field.name}" (${field.id}) — open the field, turn off "Allow linking to multiple records", save`);
        return finish(2, `${multiple.length} hand step(s) outstanding`);
    }
    log("  both links: one record");
    return finish(0, "the base reads as this run leaves it");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
