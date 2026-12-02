// `Purchase Requests."Job"` as a link of its own (#708), made by this script on both bases, and the
// job every request already stood on copied into it. Re-run safe: each step asks the base first and
// does only what is still undone, so a second run on a finished base writes nothing.
//
// WHY. A request reached its job only through `Discipline`, whose `Job` the request's own `Job`
// looked up. #708 raises and reads everything per job, so the request links its job directly, and
// the field the code has always read by that name stays the name: `Job` is now the link, and the
// lookup it replaces is kept beside it as `Job (via Discipline)` until it is deleted by hand,
// with `Discipline` and the table it reaches, once the merged code no longer writes them.
//
// WHAT A RUN DOES, IN ORDER, each step skipped where the base already holds its result:
//   1. renames the lookup `Job` to `Job (via Discipline)`, freeing the name;
//   2. makes `Job`, a link to `Jobs`, and names its far side `Purchase Requests`, both described;
//   3. rewrites `Jobs."Closed Date"`'s description, which named the old choice among the choices
//      of a job;
//   4. copies into each request whose `Job` is empty the one job `Job (via Discipline)` holds.
// A request whose lookup is empty — one raised from a direct purchase before a job was picked —
// keeps an empty `Job`, as it read before; one whose `Job` already names a job is left whatever
// the lookup says, since the link is what the code reads.
//
// AFTER THE MERGE, RUN IT AGAIN ON THE TEST BASE BEFORE THE HAND DELETIONS. The test deployment
// runs main on the test base, and main writes a request's `Discipline` and not its `Job`, so a
// request raised there between this run and the merge has an empty `Job` until step 4 fills it.
// Once the lookup is deleted there is nothing left to copy from, and a run says so.
//
// THE LIVE BASE TAKES THE SCHEMA AND NO ROW. Measured for #708 on 2026-12-02, it holds no request
// and no discipline; a run there that finds a row to fill stops before writing it, since a record
// written on the live base is Soo's to approve.
//
// `prefersSingleRecordLink` IS REFUSED ON CREATE (`docs/notes/airtable-access.md`), so `Job` is
// made allowing many records and the app writes one. Turning the field single is a hand step on
// each base, which the re-read reports, and the run exits 2 until it is done.
//
// Usage (from the repo root):
//   node --env-file=.env.local scripts/import/ran/add_pr_job_708.mjs            (dry run)
//   node --env-file=.env.local scripts/import/ran/add_pr_job_708.mjs --apply
//   node --env-file=.env.local scripts/import/ran/add_pr_job_708.mjs --revert <ledger.jsonl> [--apply]
//   AIRTABLE_BASE=live ... --apply   (the live base, its schema alone)
//
// A LEDGER BEFORE EACH WRITE, to `scripts/import/ledgers/add_pr_job_708-<base>-<instant>.jsonl`:
// each rename and description with what the field held, the field made, and each request's `Job`
// before and after. `--revert` empties the `Job` of each request the ledger filled that still holds
// the job written — rows only: a field cannot be deleted through the API, so the schema half's way
// back is the hand.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write, data.records:read, data.records:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base holds everything as specified and nothing
// is left to fill, 1 something failed, was refused or is not as specified, 2 a dry run with something
// to do, or `Job` not yet single.

import fs from "node:fs";
import path from "node:path";
import { resolveAirtableBase } from "../../../lib/airtableBase.js";

const API_ROOT = "https://api.airtable.com/v0";
const SCRIPT = "add_pr_job_708";
const REQUESTS = "Purchase Requests";
const JOBS = "Jobs";

const LINK = "Job";
const LOOKUP = "Job (via Discipline)";
const INVERSE = "Purchase Requests";

const LINK_DESCRIPTION =
    "Issue #708 -- the job this request is raised on, picked by the requester on /prs/new and app-enforced single-record. " +
    "Who may see the request, its order and its invoices follows it (lib/prVisibility.js:canViewPR), and a job's deliveries " +
    "reach the request's ordered items through it. Made by scripts/import/ran/add_pr_job_708.mjs.";
const LOOKUP_DESCRIPTION =
    "Issue #708 -- the job this request reached through Discipline before Job linked it directly, kept only until it is " +
    "deleted by hand with Discipline. Read by no code; scripts/import/ran/add_pr_job_708.mjs copied it into Job.";
const INVERSE_DESCRIPTION =
    'Reverse link of Purchase Requests."Job" (#708): every request raised on this job. The delivery screens and the ' +
    "duplicate warning on /prs/new take a job's requests from it.";
const CLOSED_DATE = "Closed Date";
const CLOSED_DATE_DESCRIPTION =
    "Issue #488 -- the day this job's work ended. A day here closes the job, whichever day it is, and an empty cell is an open " +
    "job: clear it to reopen one. A closed job is offered nowhere a job is newly chosen -- a purchase request, a delivery, a " +
    "direct purchase, an asset's registration, lending and change of job, a user's jobs at sign-in, a new address -- and a " +
    "write naming it there is refused, while every record already naming it keeps it, the Equipment & Tools list still " +
    "offers it and its assets are still recorded. Typed here by the office until the job's page (#487) closes and reopens a " +
    "job. Judged by lib/closedJob.js alone. Made by scripts/import/ran/add_closed_date_488.mjs.";

/** Ten rows to a request, the most one update carries. */
const BATCH = 10;

let airtable = null;
let which = null;
let calls = 0;
let ledgerPath = null;

const log = (line = "") => console.log(line);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(method, url, body) {
    calls++;
    await sleep(220); // five a second at most (#553)
    const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${airtable.apiKey}`, "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${text}`);
    return text === "" ? null : JSON.parse(text);
}

function openLedger(kind) {
    if (ledgerPath) return;
    const dir = path.join("scripts", "import", "ledgers");
    fs.mkdirSync(dir, { recursive: true });
    ledgerPath = path.join(dir, `${SCRIPT}-${kind}-${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`);
    fs.appendFileSync(ledgerPath, `${JSON.stringify({ at: new Date().toISOString(), type: "run", script: SCRIPT, base: which, kind })}\n`);
}

function ledger(entry) {
    fs.appendFileSync(ledgerPath, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);
}

function finish(code, why) {
    log("");
    log(`${calls} Airtable call(s). Exit ${code}${why ? ` — ${why}` : ""}.`);
    if (ledgerPath) log(`ledger: ${ledgerPath}  (commit it)`);
    return code;
}

async function readSchema() {
    const json = await request("GET", `${API_ROOT}/meta/bases/${airtable.baseId}/tables`);
    const requests = json.tables.find((t) => t.name === REQUESTS);
    const jobs = json.tables.find((t) => t.name === JOBS);
    if (!requests || !jobs) throw new Error(`the base holds no ${requests ? JOBS : REQUESTS}`);
    const field = (table, name) => table.fields.find((f) => f.name === name) ?? null;
    const link = field(requests, LINK);
    return {
        requests,
        jobs,
        link,
        lookup: field(requests, LOOKUP),
        inverse: link?.type === "multipleRecordLinks" ? jobs.fields.find((f) => f.id === link.options.inverseLinkFieldId) ?? null : null,
        closedDate: field(jobs, CLOSED_DATE),
    };
}

const fieldUrl = (table, field) => `${API_ROOT}/meta/bases/${airtable.baseId}/tables/${table.id}/fields/${field.id}`;

/** Rename or describe one field, ledgered with what it held. */
async function patchField(table, field, patch) {
    ledger({ act: "patch-field", table: table.id, field: field.id, before: { name: field.name, description: field.description ?? null }, after: patch });
    await request("PATCH", fieldUrl(table, field), patch);
}

/** Steps 1 to 3. Returns a dry run's count of steps due, or null once applied. */
async function schemaSteps(apply) {
    const would = apply ? "" : "would ";
    let schema = await readSchema();
    let due = 0;

    // 1. The lookup gives up the name.
    if (schema.link?.type === "multipleLookupValues") {
        due++;
        log(`  1. ${would}rename the lookup ${LINK} (${schema.link.id}) to ${LOOKUP}`);
        if (apply) {
            await patchField(schema.requests, schema.link, { name: LOOKUP, description: LOOKUP_DESCRIPTION });
            log(`     renamed`);
            schema = await readSchema();
        }
    } else if (schema.lookup) {
        if (schema.lookup.description !== LOOKUP_DESCRIPTION) {
            due++;
            log(`  1. ${would}rewrite ${LOOKUP}'s description`);
            if (apply) await patchField(schema.requests, schema.lookup, { description: LOOKUP_DESCRIPTION });
        } else log(`  1. ${LOOKUP} stands (${schema.lookup.id})`);
    } else {
        log(`  1. no ${LOOKUP} on the base — deleted by hand, or never there`);
    }

    // 2. The link, and its far side named and described.
    if (!schema.link || schema.link.type === "multipleLookupValues") {
        due++;
        log(`  2. ${would}make ${LINK}, a link to ${JOBS}, described`);
        if (apply) {
            ledger({ act: "create-field", table: schema.requests.id, name: LINK });
            const made = await request("POST", `${API_ROOT}/meta/bases/${airtable.baseId}/tables/${schema.requests.id}/fields`, {
                name: LINK,
                type: "multipleRecordLinks",
                options: { linkedTableId: schema.jobs.id },
                description: LINK_DESCRIPTION,
            });
            ledger({ act: "created-field", table: schema.requests.id, field: made.id, inverse: made.options?.inverseLinkFieldId ?? null });
            log(`     made ${made.id}`);
            schema = await readSchema();
        }
    } else if (schema.link.type !== "multipleRecordLinks" || schema.link.options.linkedTableId !== schema.jobs.id) {
        throw new Error(`${REQUESTS}."${LINK}" stands as a ${schema.link.type} that is not a link to ${JOBS}`);
    } else if (schema.link.description !== LINK_DESCRIPTION) {
        due++;
        log(`  2. ${would}rewrite ${LINK}'s description`);
        if (apply) await patchField(schema.requests, schema.link, { description: LINK_DESCRIPTION });
    } else log(`  2. ${LINK} stands (${schema.link.id})`);

    if (schema.inverse && (schema.inverse.name !== INVERSE || schema.inverse.description !== INVERSE_DESCRIPTION)) {
        due++;
        log(`  2. ${would}name ${JOBS}."${schema.inverse.name}" ${INVERSE}, described`);
        if (apply) await patchField(schema.jobs, schema.inverse, { name: INVERSE, description: INVERSE_DESCRIPTION });
    } else if (schema.inverse) log(`  2. ${JOBS}."${INVERSE}" stands (${schema.inverse.id})`);

    // 3. `Jobs."Closed Date"` no longer lists the old choice.
    if (!schema.closedDate) throw new Error(`${JOBS} holds no ${CLOSED_DATE}`);
    if (schema.closedDate.description !== CLOSED_DATE_DESCRIPTION) {
        due++;
        log(`  3. ${would}rewrite ${JOBS}."${CLOSED_DATE}"'s description`);
        if (apply) await patchField(schema.jobs, schema.closedDate, { description: CLOSED_DATE_DESCRIPTION });
    } else log(`  3. ${JOBS}."${CLOSED_DATE}" described as specified`);

    return apply ? null : due;
}

/**
 * Every request, `{ id, prId, link, via }`. `via` is null once the lookup is gone; before it is
 * renamed it is read under the name it still has, so a dry run counts what a run would fill.
 */
async function readRequests(schema) {
    const linked = schema.link?.type === "multipleRecordLinks";
    const lookupName = schema.lookup ? LOOKUP : schema.link?.type === "multipleLookupValues" ? LINK : null;
    const fields = ["PR ID", ...(linked ? [LINK] : []), ...(lookupName ? [lookupName] : [])];
    const rows = [];
    let offset;
    do {
        const params = new URLSearchParams({ pageSize: "100" });
        for (const f of fields) params.append("fields[]", f);
        if (offset) params.set("offset", offset);
        const page = await request("GET", `${API_ROOT}/${airtable.baseId}/${encodeURIComponent(REQUESTS)}?${params}`);
        for (const record of page.records) {
            rows.push({
                id: record.id,
                prId: record.fields["PR ID"] ?? "",
                link: linked ? (record.fields[LINK] ?? []) : [],
                via: lookupName ? (record.fields[lookupName] ?? []) : null,
            });
        }
        offset = page.offset;
    } while (offset);
    return rows;
}

/** Which requests take their lookup's job, and which are left and why. */
function planFill(rows) {
    const fills = [];
    const left = new Map();
    const leave = (why, row) => left.set(why, [...(left.get(why) ?? []), row]);
    for (const row of rows) {
        if (row.link.length > 0) {
            if (row.via?.length === 1 && row.link[0] !== row.via[0]) leave("its Job names another job than its lookup", row);
            else leave("its Job already names a job", row);
        } else if (row.via === null) leave("no lookup to copy from", row);
        else if (row.via.length === 0) leave("its lookup is empty", row);
        else if (row.via.length > 1) leave("its lookup names several jobs", row);
        else fills.push({ ...row, jobId: row.via[0] });
    }
    return { fills, left };
}

async function writeJobs(updates) {
    for (let i = 0; i < updates.length; i += BATCH) {
        const batch = updates.slice(i, i + BATCH);
        for (const each of batch) ledger({ act: "fill", id: each.id, prId: each.prId, before: each.before, after: each.after });
        await request("PATCH", `${API_ROOT}/${airtable.baseId}/${encodeURIComponent(REQUESTS)}`, {
            records: batch.map((each) => ({ id: each.id, fields: { [LINK]: each.after } })),
        });
        log(`     wrote ${Math.min(i + BATCH, updates.length)} of ${updates.length}`);
    }
}

async function fill(apply, schema) {
    const made = schema.link?.type === "multipleRecordLinks";
    const rows = await readRequests(schema);
    const { fills, left } = planFill(rows);
    log(`  4. ${rows.length} request(s) read; ${fills.length} to fill${made ? "" : ` once ${LINK} is made`}`);
    for (const [why, each] of left) log(`     left, ${why}: ${each.length}${why.startsWith("its Job names another") || why.includes("several") ? ` — ${each.map((r) => r.prId).join(", ")}` : ""}`);
    for (const each of fills) log(`     [FILL] ${each.prId.padEnd(20)} ${each.id} → ${each.jobId}`);
    if (fills.length === 0) return { due: 0 };
    if (!apply || !made) return { due: fills.length };
    if (airtable.live) return { refused: fills.length };
    await writeJobs(fills.map((each) => ({ id: each.id, prId: each.prId, before: [], after: [each.jobId] })));
    const again = planFill(await readRequests(await readSchema()));
    const wrong = fills.filter((each) => !again.left.get("its Job already names a job")?.some((r) => r.id === each.id && r.link[0] === each.jobId));
    return { due: 0, wrong: wrong.length, filled: fills.length };
}

async function revert(apply, file) {
    const lines = fs.readFileSync(file, "utf8").split("\n").filter((t) => t.trim() !== "").map((t) => JSON.parse(t));
    if (lines[0]?.script !== SCRIPT || lines[0]?.base !== which) return finish(1, `${file} is not a ledger of ${SCRIPT} on this base`);
    const filled = lines.filter((l) => l.act === "fill");
    const rows = new Map((await readRequests(await readSchema())).map((r) => [r.id, r]));
    const clears = filled.filter((l) => rows.get(l.id)?.link.length === 1 && rows.get(l.id).link[0] === l.after[0]);
    log(`  the ledger filled ${filled.length} request(s); ${clears.length} still hold the job written`);
    for (const l of filled.filter((f) => !clears.includes(f))) log(`  [LEFT] ${l.prId} — gone, or its Job changed since`);
    if (clears.length === 0) return finish(0, "nothing to clear");
    if (!apply) return finish(2, `a dry run — ${clears.length} to clear`);
    if (airtable.live) return finish(1, "a record on the live base is Soo's to approve: stopped before writing");
    openLedger(`revert-${which}`);
    await writeJobs(clears.map((l) => ({ id: l.id, prId: l.prId, before: l.after, after: [] })));
    return finish(0, `${clears.length} request(s) cleared`);
}

async function main() {
    const args = process.argv.slice(2);
    const apply = args.includes("--apply");
    const at = args.indexOf("--revert");
    try {
        airtable = resolveAirtableBase();
    } catch (error) {
        log(`${error.message} — run with --env-file=.env.local`);
        return 1;
    }
    which = airtable.live ? "live" : "test";
    log("=".repeat(72));
    log(`${REQUESTS}."${LINK}" as a link of its own (#708)${at === -1 ? "" : " — revert"}`);
    log(`base ${airtable.baseId} (${which})${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));
    if (at !== -1) {
        if (!args[at + 1]) return finish(1, "--revert takes a ledger's path");
        return revert(apply, args[at + 1]);
    }

    if (apply) openLedger(which);
    const schemaDue = await schemaSteps(apply);
    const schema = await readSchema();
    const filled = await fill(apply, schema);
    if (!apply) {
        const due = (schemaDue ?? 0) + filled.due;
        return finish(due === 0 ? 0 : 2, due === 0 ? "nothing to do" : `a dry run — ${due} to do`);
    }
    if (filled.refused) return finish(1, `${filled.refused} request(s) on the live base to fill: a record there is Soo's to approve, stopped before writing`);

    // ── the re-read ──────────────────────────────────────────────────────────
    const after = await readSchema();
    const faults = [];
    if (after.link?.type !== "multipleRecordLinks" || after.link.options.linkedTableId !== after.jobs.id) faults.push(`${LINK} is not a link to ${JOBS}`);
    else if (after.link.description !== LINK_DESCRIPTION) faults.push(`${LINK}'s description reads otherwise`);
    if (!after.inverse || after.inverse.name !== INVERSE || after.inverse.description !== INVERSE_DESCRIPTION) faults.push(`${JOBS}."${INVERSE}" is not as specified`);
    if (after.lookup && after.lookup.description !== LOOKUP_DESCRIPTION) faults.push(`${LOOKUP}'s description reads otherwise`);
    if (after.closedDate?.description !== CLOSED_DATE_DESCRIPTION) faults.push(`${CLOSED_DATE}'s description reads otherwise`);
    if (filled.wrong) faults.push(`${filled.wrong} request(s) did not read back with the job written`);
    for (const fault of faults) log(`  [FAULT] ${fault}`);
    if (faults.length) return finish(1, "not as specified");
    log(`  re-read: ${LINK} (${after.link.id}) → ${JOBS}, ${JOBS}."${INVERSE}" (${after.inverse.id}), ${after.lookup ? `${LOOKUP} (${after.lookup.id})` : `no ${LOOKUP}`}${filled.filled ? `, ${filled.filled} request(s) filled` : ""}`);
    if (!after.link.options.prefersSingleRecordLink) {
        log("");
        log(`  HAND STEP: in Airtable, ${REQUESTS} → ${LINK} → turn off "Allow linking to multiple records".`);
        return finish(2, `${LINK} allows several records until the hand step`);
    }
    return finish(0);
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(error);
        process.exit(1);
    }
);
