// Makes `GC Request Log` (#693): the requests to GC recorded on a job, and what was canceled of them,
// append-only.
//
// WHAT A ROW IS. Material the GC furnishes under the contract is requested on the GC's own site, and
// the app records that request so the material counts as ordered on the job. A `Requested` row is one
// such request — the job, the material, how much, the day the GC was asked, the GC's own number for
// it and a note. A `Canceled` row takes back what a request has not yet received and names the
// request in `Request`, a link to this same table. `Qty` is the CHANGE to what is requested of the
// material on the job, so a `Canceled` row is negative and what a job has requested of a material is
// a sum. No address: a job's `Ordered` is counted per job (#675), so a request names none.
//
// WHY ITS OWN TABLE AND NOT `Material Log`. Every `Material Log` row names an address and its `Qty`
// is the change to that address's stock; a request does neither, so it would be two more exceptions
// beside `Written off`. Why it is one table and not a request table with a log beside it is in
// `docs/notes/materials.md`.
//
// WHY THE SELECT'S TWO WORDS ARE BOTH IN IT NOW. A select's choices are written only when the field is
// created — a PATCH of `options.choices` is refused (422, `docs/notes/airtable-access.md`).
//
// A LINK TO ITS OWN TABLE, MADE AFTER THE TABLE. A field's link target is a table id, and this table
// has none until it is made, so `Request` is a second call. #677 measured that a self-link made
// through the Metadata API comes back with its far side, `From field: …`, renamed here to
// `GC Request Log (as Request)`; a `Request` with none stops the run with the hand step.
//
// WHAT IT CANNOT DO. The Metadata API refuses `prefersSingleRecordLink` on create and on update, so
// the four links are made multiple and the run prints the four hand toggles and exits 2 until a
// re-read finds each one single. It deletes nothing and writes no record, and a field already standing
// under a reverse link's name stops it before any write.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/add_gc_request_log_693-<base>-<at>.jsonl`,
// one line per request with its payload — and for a reverse link, the name and text it replaces —
// before it is sent.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_gc_request_log_693.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_gc_request_log_693.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_gc_request_log_693.mjs   (dry run, live)
//
// No loader flag: this file imports only built-ins and the base's module.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base reads as this run leaves it and no hand
// step is outstanding, 1 something failed or a field is not the one this expects, 2 a dry run with
// something still to write, or a hand step still to take.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

let airtable = null;

const SCRIPT = "add_gc_request_log_693";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const TABLE_NAME = "GC Request Log";
/** The reverse link each link to another table makes on its far table, named after this table. */
const REVERSE_NAME = TABLE_NAME;

/** The far tables, by name. */
const JOBS = { name: "Jobs" };
const MATERIALS = { name: "Materials" };
const USERS = { name: "Users" };
const FAR = [JOBS, MATERIALS, USERS];

/** `Deliveries."Created At"`'s options, which every `X At` on this base takes. */
const DATETIME_OPTIONS = {
    dateFormat: { name: "local", format: "l" },
    timeFormat: { name: "12hour", format: "h:mma" },
    timeZone: "utc",
};

/** `Jobs."Closed Date"`'s options (#488), which a calendar day on this base takes. */
const DATE_OPTIONS = { dateFormat: { name: "local", format: "l" } };

/** What can happen to a request to GC (`lib/gcRequest.js:GC_REQUEST_EVENTS`). */
const EVENT_CHOICES = [
    { name: "Requested", color: "blueLight2" },
    { name: "Canceled", color: "grayLight2" },
];

const TABLE_DESCRIPTION =
    "The requests to GC recorded on a job (#693), append-only. Material the GC furnishes under the " +
    "contract is requested on the GC's own site; a Requested row records that request so the material " +
    "counts as ordered on the job, and a Canceled row takes back what a request has not yet received, " +
    "naming it in Request. Qty is the change to what is requested of Material on Job, so a Canceled row " +
    "is negative. No address: a job's ordered quantity is counted per job. Read by lib/gcRequest.js; " +
    "nothing here is stored about what was received, which is computed.";

const FIELDS = [
    {
        name: "GC Request Log ID",
        type: "singleLineText",
        description:
            "HYE-GCR-YYMMDD-##, minted by lib/idSequence.server.js — a daily family, so the date is " +
            "the day the row was recorded, not Event Date.",
    },
    { name: "Job", linkTo: JOBS, description: "The job the material is requested for. One record, enforced by the app." },
    { name: "Material", linkTo: MATERIALS, description: "The material requested. One record, enforced by the app." },
    {
        name: "Event",
        type: "singleSelect",
        options: { choices: EVENT_CHOICES },
        description:
            "What happened: Requested — a request to GC for the material was recorded; Canceled — what a " +
            "request had not yet received was taken back. The screen's words (lib/gcRequest.js).",
    },
    {
        name: "Qty",
        type: "number",
        options: { precision: 0 },
        description:
            "The change to what is requested of Material on Job, in the material's Unit: positive on a " +
            "Requested row, negative on a Canceled row.",
    },
    {
        name: "Event Date",
        type: "date",
        options: DATE_OPTIONS,
        description:
            "The day it happened, as the person recording it gave it: on a Requested row the day the GC " +
            "was asked, on a Canceled row the day the cancel was recorded. Not when it was recorded, which " +
            "is Recorded At.",
    },
    {
        name: "GC Request Code",
        type: "singleLineText",
        description: "The GC's own number for the request, as its site gave it — on a Requested row, optional. Blank on every other.",
    },
    {
        name: "Notes",
        type: "multilineText",
        description: "What the person recording a request added, if anything — on a Requested row. Blank on every other.",
    },
    { name: "Recorded By", linkTo: USERS, description: "Who recorded it. One record, enforced by the app." },
    { name: "Recorded At", type: "dateTime", options: DATETIME_OPTIONS, description: "When it was recorded, UTC instant, *At convention." },
];

/** The link to this table itself, made once the table has an id, and the name its far side takes. */
const SELF_LINK = {
    name: "Request",
    description:
        "On a Canceled row, the Requested row it cancels part of. One record, enforced by the app; blank on " +
        "a Requested row.",
    reverse: "GC Request Log (as Request)",
    reverseDescription:
        "Reverse link of GC Request Log.\"Request\" (#693): on a Requested row, every row canceling part of it.",
};

const REVERSE_DESCRIPTIONS = {
    [JOBS.name]:
        "Reverse link of GC Request Log.\"Job\" (#693): every request to GC recorded on this job, and every " +
        "cancel of one. The inventory screens read it.",
    [MATERIALS.name]: "Reverse link of GC Request Log.\"Material\" (#693): every request to GC for this material, on every job.",
    [USERS.name]: "Reverse link of GC Request Log.\"Recorded By\" (#693): every request to GC, and every cancel of one, this person recorded.",
};

let calls = 0;
let ledger = null;

function log(line = "") {
    console.log(line);
}

/** One line in the ledger before a write is sent. */
function note(entry) {
    if (!ledger) {
        mkdirSync(LEDGER_DIR, { recursive: true });
        const at = new Date().toISOString();
        ledger = join(LEDGER_DIR, `${SCRIPT}-${airtable.live ? "live" : "test"}-${at.replace(/[:.]/g, "-")}.jsonl`);
        log(`  ledger: ${ledger}`);
    }
    appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), base: airtable.live ? "live" : "test", ...entry }) + "\n");
}

async function request(method, path, body) {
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
const byId = (tables, id) => tables.find((t) => t.id === id) ?? null;
const fieldNamed = (table, name) => table?.fields.find((f) => f.name === name) ?? null;

function farTables(tables) {
    const far = Object.fromEntries(FAR.map((t) => [t.name, byName(tables, t.name)]));
    const problems = FAR.filter((t) => !far[t.name]).map((t) => `no ${t.name} table on this base`);
    return { far, problems };
}

function tablePayload(far) {
    return {
        name: TABLE_NAME,
        description: TABLE_DESCRIPTION,
        fields: FIELDS.map(({ linkTo, ...field }) =>
            linkTo ? { ...field, type: "multipleRecordLinks", options: { linkedTableId: far[linkTo.name].id } } : field
        ),
    };
}

/**
 * What is wrong with the table's shape, or [] when it is the one this makes: `FIELDS` in order, then —
 * once it is made — `Request` and its far side.
 */
function shapeProblems(table, far) {
    const problems = [];
    const found = FIELDS.map((spec) => fieldNamed(table, spec.name));
    const self = fieldNamed(table, SELF_LINK.name);
    const reciprocal = self ? table.fields.find((f) => f.id === self.options?.inverseLinkFieldId) ?? null : null;
    const expected = [...found.map((f) => f?.id), ...(self ? [self.id] : []), ...(reciprocal ? [reciprocal.id] : [])];
    if (found.some((f) => !f) || table.fields.length !== expected.length || table.fields.some((f, i) => f.id !== expected[i])) {
        return [`${table.name} holds ${JSON.stringify(table.fields.map((f) => f.name))}, not the fields this makes in order`];
    }
    if (table.primaryFieldId !== found[0].id) problems.push(`${table.name}'s primary field is not ${FIELDS[0].name}`);
    FIELDS.forEach((spec, i) => {
        const field = found[i];
        if ((field.description ?? "") !== spec.description) problems.push(`${table.name}."${field.name}"'s description is not the one this writes`);
        if (spec.linkTo) {
            if (field.type !== "multipleRecordLinks" || field.options?.linkedTableId !== far[spec.linkTo.name].id) {
                problems.push(`${table.name}."${field.name}" is not a link to ${spec.linkTo.name}`);
            }
            return;
        }
        if (field.type !== spec.type) problems.push(`${table.name}."${field.name}" is a ${field.type}, not a ${spec.type}`);
        if (spec.type === "singleSelect") {
            const choices = (field.options?.choices ?? []).map(({ name, color }) => ({ name, color }));
            if (JSON.stringify(choices) !== JSON.stringify(spec.options.choices)) problems.push(`${table.name}."${field.name}" holds ${JSON.stringify(choices)}`);
        } else if (spec.options && JSON.stringify(field.options) !== JSON.stringify(spec.options)) {
            problems.push(`${table.name}."${field.name}" has options ${JSON.stringify(field.options)}`);
        }
    });
    if (self) {
        if (self.type !== "multipleRecordLinks" || self.options?.linkedTableId !== table.id) problems.push(`${table.name}."${SELF_LINK.name}" is not a link to ${table.name}`);
        if ((self.description ?? "") !== SELF_LINK.description) problems.push(`${table.name}."${SELF_LINK.name}"'s description is not the one this writes`);
    }
    return problems;
}

/** Each link to another table, with its far side as it stands and any other field holding that side's name. */
function reverseLinks(table, far) {
    return FIELDS.filter((f) => f.linkTo).map((spec) => {
        const farTable = far[spec.linkTo.name];
        const link = table ? fieldNamed(table, spec.name) : null;
        const reverse = link ? farTable.fields.find((f) => f.id === link.options?.inverseLinkFieldId) ?? null : null;
        const squatter = farTable.fields.find((f) => f.name === REVERSE_NAME && f.id !== reverse?.id) ?? null;
        return { name: REVERSE_NAME, description: REVERSE_DESCRIPTIONS[farTable.name], farTable, reverse, squatter, link: spec.name };
    });
}

/** `Request`'s far side, on this table, in the same shape. */
function selfReverse(table) {
    const link = table ? fieldNamed(table, SELF_LINK.name) : null;
    const reverse = link ? table.fields.find((f) => f.id === link.options?.inverseLinkFieldId) ?? null : null;
    const squatter = table ? table.fields.find((f) => f.name === SELF_LINK.reverse && f.id !== reverse?.id) ?? null : null;
    return { name: SELF_LINK.reverse, description: SELF_LINK.reverseDescription, farTable: table, reverse, squatter, link: SELF_LINK.name };
}

function reversePatches(reverses) {
    return reverses
        .filter((r) => r.reverse)
        .filter((r) => r.reverse.name !== r.name || (r.reverse.description ?? "") !== r.description)
        .map((r) => ({
            what: `${r.farTable.name}.${r.reverse.id}`,
            path: `/tables/${r.farTable.id}/fields/${r.reverse.id}`,
            after: { name: r.name, description: r.description },
            before: { name: r.reverse.name, description: r.reverse.description ?? "" },
        }));
}

/** Every fact of the schema, with `skip`'s tables and fields left out. */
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

function handSteps(table) {
    return [...FIELDS.filter((f) => f.linkTo).map((spec) => spec.name), SELF_LINK.name]
        .map((name) => fieldNamed(table, name))
        .filter((field) => field && field.options?.prefersSingleRecordLink !== true)
        .map((field) => `${TABLE_NAME}."${field.name}" (${field.id}) — open the field, turn off "Allow linking to multiple records", save`);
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
    log("Requests to GC (#693)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const { far, problems } = farTables(before);
    if (problems.length > 0) {
        for (const problem of problems) log(`  STOPPED: ${problem}`);
        log("  Nothing was written.");
        return finish(1, "a table is not the one this expects");
    }

    const existing = byName(before, TABLE_NAME);
    const reverses = reverseLinks(existing, far);
    const self = selfReverse(existing);
    const stops = [
        ...(existing ? shapeProblems(existing, far).filter((p) => !p.endsWith("description is not the one this writes")) : []),
        ...[...reverses, self]
            .filter((r) => r.squatter)
            .map((r) => `${r.farTable.name}."${r.name}" (${r.squatter.id}, a ${r.squatter.type}) already stands and is not ${r.link}'s reverse link — delete it by hand first`),
    ];
    if (stops.length > 0) {
        for (const stop of stops) log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a field is not the one this expects");
    }

    // ── the table ──────────────────────────────────────────────────────────
    if (existing) log(`  ${TABLE_NAME} ${existing.id}: stands`);
    else log(`  ${TABLE_NAME}: -> made, ${FIELDS.length} fields, and ${reverses.length} reverse links named "${REVERSE_NAME}"`);
    const selfStands = Boolean(existing && fieldNamed(existing, SELF_LINK.name));
    if (!selfStands) log(`  ${TABLE_NAME}."${SELF_LINK.name}": -> made, a link to ${TABLE_NAME} itself, its far side "${SELF_LINK.reverse}"`);

    if ((!existing || !selfStands) && !apply) {
        log("");
        log("DRY RUN — nothing was made.");
        return finish(2, "dry run");
    }

    if (!existing) {
        const payload = tablePayload(far);
        note({ kind: "table", payload });
        const made = await request("POST", `/meta/bases/${baseId}/tables`, payload);
        log(`  made: ${TABLE_NAME} ${made.id}`);
    }

    // ── the link to itself ─────────────────────────────────────────────────
    let tables = await readTables(baseId);
    if (!fieldNamed(byName(tables, TABLE_NAME), SELF_LINK.name)) {
        const table = byName(tables, TABLE_NAME);
        const payload = {
            name: SELF_LINK.name,
            type: "multipleRecordLinks",
            description: SELF_LINK.description,
            options: { linkedTableId: table.id },
        };
        note({ kind: "field", table: table.id, payload });
        const made = await request("POST", `/meta/bases/${baseId}/tables/${table.id}/fields`, payload);
        log(`  made: ${TABLE_NAME}."${SELF_LINK.name}" ${made.id}, far side ${made.options?.inverseLinkFieldId ?? "NONE"}`);
        tables = await readTables(baseId);
    }
    const selfNow = selfReverse(byName(tables, TABLE_NAME));
    if (!selfNow.reverse) {
        log("");
        log(`  STOPPED: ${TABLE_NAME}."${SELF_LINK.name}" came back with no far side.`);
        log(`  HAND STEP: delete ${TABLE_NAME}."${SELF_LINK.name}" in the Airtable UI and make it there as a link to ${TABLE_NAME},`);
        log("  with its reciprocal field; then run this again.");
        return finish(1, "a link was made with no far side");
    }

    // ── the far sides, named and described ─────────────────────────────────
    const pending = reversePatches([...reverseLinks(byName(tables, TABLE_NAME), farTables(tables).far), selfNow]);
    for (const p of pending) {
        note({ kind: "reverse", what: p.what, before: p.before, after: p.after });
        await request("PATCH", `/meta/bases/${baseId}${p.path}`, p.after);
        log(`  patched: ${p.what} "${p.before.name}" -> "${p.after.name}"`);
    }
    if (pending.length > 0) tables = await readTables(baseId);

    // ── read it all back ───────────────────────────────────────────────────
    const table = byName(tables, TABLE_NAME);
    const after = farTables(tables).far;
    const wrong = table ? shapeProblems(table, after) : [`${TABLE_NAME} does not stand`];
    const finalReverses = table ? [...reverseLinks(table, after), selfReverse(table)] : [];
    for (const r of finalReverses) if (!r.reverse) wrong.push(`${TABLE_NAME}."${r.link}" has no reverse link on ${r.farTable.name}`);
    for (const p of reversePatches(finalReverses)) wrong.push(`${p.what} reads "${p.before.name}", not as this writes it`);
    const skip = new Set([...(table ? [table.id] : []), ...finalReverses.map((r) => r.reverse?.id).filter(Boolean)]);
    if (shape(tables, skip) !== shape(before, skip)) wrong.push("the schema changed beyond this table and its reverse links");
    // The far tables kept every field they had, untouched, which the shape above compares by id.
    for (const t of FAR) if (!byId(tables, far[t.name].id)) wrong.push(`${t.name} is gone`);

    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    log(`  ${TABLE_NAME} ${table.id}: ${FIELDS.length + 2} fields named and described as written, the select's choices and colors`);
    for (const r of finalReverses) log(`  ${r.farTable.name}."${r.name}" (${r.reverse.id}): the far side of ${r.link}, described`);
    log("  every other table and field: id, name, type, options and description unchanged");
    const steps = handSteps(table);
    if (steps.length > 0) {
        log("");
        log("HAND STEPS — the Metadata API refuses prefersSingleRecordLink (airtable-access.md):");
        for (const step of steps) log(`  ${step}`);
        return finish(2, `${steps.length} hand step(s) outstanding`);
    }
    log("  links: one record each");
    return finish(0, "the base reads as this run leaves it");
}

function finish(code, verdict) {
    log("");
    log(`${calls} Airtable API call(s). ${verdict}.`);
    return code;
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
