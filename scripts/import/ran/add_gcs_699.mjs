// Makes `GCs` and `GC Material Codes` (#699), links a delivery and a request to GC to the GC it is
// for, and gives each of their items a copy of the GC's number for the material.
//
// WHAT IT MAKES.
//   GCs                       the general contractors a job works under: `GC Name`, and `Jobs`, the jobs
//                             it is linked to — the far side `Jobs."GCs"`. A job may work under several.
//   GC Material Codes         one GC's number for one material: `GC Material Code` (the primary), `GC`
//                             and `Material`. One GC's number names one material and one material holds
//                             one of a GC's numbers, both held by the app.
//   Deliveries."GC"           the GC that furnished a delivery — the fact `GC Furnished` held as a
//                             checkbox (#694), now which GC. A delivery naming one is GC-furnished.
//   GC Request Log."GC"       the GC a request is to, on a Requested row.
//   GC Request Log."GC Material Code" and Delivery Items."GC Material Code" — the number the row was
//                             recorded with, a copy: a number corrected later leaves it as it was.
// And it describes anew the four fields whose descriptions the change makes false: `Deliveries."GC
// Furnished"` (read by nothing once this ships, deleted by hand after), `Deliveries."Vendor"`, and
// `GC Request Log`'s table description, which names no GC.
//
// WHAT IT CANNOT DO. The Metadata API refuses `prefersSingleRecordLink` on create and on update
// (`docs/notes/airtable-access.md`), so the four single links are made multiple and the run prints the
// hand toggles and exits 2 until a re-read finds each single. It cannot delete a field either, so
// `Deliveries."GC Furnished"` stays until it is deleted by hand — after the merge, since the code on
// main writes it on every delivery until then (`docs/notes/deliveries-and-invoices.md`). It deletes
// nothing and writes no record, and a field already standing under a name it makes stops it before
// any write.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/add_gcs_699-<base>-<at>.jsonl`,
// one line per request with its payload — and for a description or a reverse link, the name and text it
// replaces — before it is sent.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_gcs_699.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_gcs_699.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_gcs_699.mjs   (dry run, live)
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

const SCRIPT = "add_gcs_699";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const GCS = "GCs";
const CODES = "GC Material Codes";

/**
 * The two tables, in the order they are made. A link names its far table and the name and description
 * its far side takes; `single` is a link the app holds to one record, which the hand toggle makes so.
 */
const TABLES = [
    {
        name: GCS,
        description:
            "The general contractors this company works under (#699). A GC furnishes some material under the " +
            "contract, numbers it in its own way, and is asked for it on its own site. A job may work under " +
            "several (Jobs); a request to GC and a GC-furnished delivery each name one. Added and linked to a " +
            "job by the office, in Airtable, until the job's page does it.",
        fields: [
            { name: "GC Name", type: "singleLineText", description: "The GC's name, as the screens print it where a vendor's name would stand." },
            {
                name: "Jobs",
                linkTo: "Jobs",
                description: "The jobs working under this GC. Several, as a job may work under several GCs; set by the office.",
                reverse: {
                    name: "GCs",
                    description:
                        "Reverse link of GCs.\"Jobs\" (#699): the GCs this job works under. A request to GC and a " +
                        "GC-furnished delivery on the job name one of them, chosen for the recorder when there is one.",
                },
            },
        ],
    },
    {
        name: CODES,
        description:
            "One GC's number for one material (#699). Within a GC a number names one material and a material " +
            "holds one number, both held by the app. Written when a request to GC or a GC-furnished delivery " +
            "first records a number the app does not know, and corrected by the office in Airtable; the rows " +
            "that used a number keep their own copy of it, so a correction moves none of them.",
        fields: [
            {
                name: "GC Material Code",
                type: "singleLineText",
                description:
                    "The GC's own number for the material, as recorded — spaces trimmed and collapsed; compared " +
                    "ignoring case. Said `GC material #` on the screens.",
            },
            {
                name: "GC",
                linkTo: GCS,
                single: true,
                description: "The GC whose number it is. One record, enforced by the app.",
                reverse: { name: "GC Material Codes", description: "Reverse link of GC Material Codes.\"GC\" (#699): every number this GC has for a material." },
            },
            {
                name: "Material",
                linkTo: "Materials",
                single: true,
                description: "The material the number stands for. One record, enforced by the app.",
                reverse: {
                    name: "GC Material Codes",
                    description: "Reverse link of GC Material Codes.\"Material\" (#699): the number each GC has for this material — one at most per GC.",
                },
            },
        ],
    },
];

/** The fields made on tables that stand, after the two tables. */
const FIELDS = [
    {
        table: "Deliveries",
        name: "GC",
        linkTo: GCS,
        single: true,
        description:
            "Issue #699 — the GC that furnished this delivery, under the contract. A delivery naming one is " +
            "GC-furnished: it names no Vendor and no Packing List PO, and every one of its Delivery Items leaves " +
            "PO Item empty and holds the GC's number for its material — all held by the app. One of the job's " +
            "GCs when it was recorded. Its quantity is stock at its Delivery Address as any delivery's is, and it " +
            "fills the job's requests to this GC oldest first (lib/gcRequest.js). Written by createDelivery " +
            "alone; read through lib/gcRequest.js:isGcFurnished and deliveryGc alone. Replaces GC Furnished (#694).",
        reverse: { name: "Deliveries", description: "Reverse link of Deliveries.\"GC\" (#699): every delivery this GC furnished." },
    },
    {
        table: "GC Request Log",
        name: "GC",
        linkTo: GCS,
        single: true,
        description:
            "Issue #699 — the GC the request is to: on a Requested row, one of the job's GCs when it was " +
            "recorded. Blank on a Canceled row, whose request names it. One record, enforced by the app.",
        reverse: { name: "GC Request Log", description: "Reverse link of GC Request Log.\"GC\" (#699): every request to this GC, on every job." },
    },
    {
        table: "GC Request Log",
        name: "GC Material Code",
        type: "singleLineText",
        description:
            "Issue #699 — the GC's number for the material, as the request was recorded with it: on a Requested " +
            "row, required by the app. A copy — GC Material Codes holds the number now, and correcting it there " +
            "leaves this as it was. Blank on a Canceled row, and on a request recorded before #699.",
    },
    {
        table: "Delivery Items",
        name: "GC Material Code",
        type: "singleLineText",
        description:
            "Issue #699 — on an item of a GC-furnished delivery, the GC's number for the material as the delivery " +
            "was recorded with it, required by the app. A copy — GC Material Codes holds the number now, and " +
            "correcting it there leaves this as it was. Blank on an item of a vendor's delivery, and on a " +
            "GC-furnished item recorded before #699.",
    },
];

/** Descriptions the change makes false, PATCHed in place. */
const DESCRIPTIONS = [
    {
        table: "Deliveries",
        field: "GC Furnished",
        type: "checkbox",
        description:
            "RETIRED by #699 — replaced by GC, a link to the GC that furnished the delivery; nothing in the app " +
            "reads or writes this since. Deleted by hand on each base once #699's code is deployed (the code " +
            "before it wrote this on every delivery). Was #694's checkbox for a GC-furnished delivery.",
    },
    {
        table: "Deliveries",
        field: "Vendor",
        type: "multipleRecordLinks",
        description:
            "Issue #162 — who delivered. Entered by hand when the packing list carries no PO number; taken FROM the PO " +
            "when it does, never from the form, so the two can't disagree. Part of the allocation key (job + vendor + " +
            "material), because an ordered item only belongs to this delivery if the same vendor shipped it. Any " +
            "vendor since #277, not only one the job's orders name.\n\n" +
            "Empty on a GC-furnished delivery (#694; one naming a GC since #699): material the GC furnishes comes from " +
            "no vendor of ours.",
    },
];

/** A table's own description the change makes false. */
const TABLE_DESCRIPTIONS = [
    {
        table: "GC Request Log",
        description:
            "The requests to GC recorded on a job (#693), append-only. Material the GC furnishes under the " +
            "contract is requested on the GC's own site; a Requested row records that request — to which of the " +
            "job's GCs, and with that GC's number for the material (#699) — so the material counts as ordered on " +
            "the job, and a Canceled row takes back what a request has not yet received, naming it in Request. " +
            "Qty is the change to what is requested of Material on Job, so a Canceled row is negative. No " +
            "address: a job's ordered quantity is counted per job. Read by lib/gcRequest.js; nothing here is " +
            "stored about what was received, which is computed from the deliveries the same GC furnished.",
    },
];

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
const fieldNamed = (table, name) => table?.fields.find((f) => f.name === name) ?? null;

/** Every link this run makes, as `{ table, spec }`, in the order they are made. */
function allLinks() {
    return [
        ...TABLES.flatMap((t) => t.fields.filter((f) => f.linkTo).map((spec) => ({ table: t.name, spec }))),
        ...FIELDS.filter((f) => f.linkTo).map((spec) => ({ table: spec.table, spec })),
    ];
}

/** The tables a link here reaches that this run does not make, and the tables its fields go on. */
const STANDING = ["Jobs", "Materials", "Deliveries", "GC Request Log", "Delivery Items"];

/**
 * Why the run must stop before writing anything, or []: a standing table missing, a table this makes
 * standing in another shape, a field this makes standing as something else, a field another reverse
 * link would need standing under its name, or a field whose description this corrects not the one it
 * expects.
 */
function stopsBefore(tables) {
    const stops = STANDING.filter((name) => !byName(tables, name)).map((name) => `no ${name} table on this base`);
    if (stops.length > 0) return stops;
    for (const spec of TABLES) {
        const table = byName(tables, spec.name);
        if (!table) continue;
        const names = table.fields.map((f) => f.name);
        const own = spec.fields.map((f) => f.name);
        if (own.some((n, i) => names[i] !== n)) stops.push(`${spec.name} stands holding ${JSON.stringify(names)}, not the fields this makes in order`);
    }
    for (const spec of FIELDS) {
        const field = fieldNamed(byName(tables, spec.table), spec.name);
        if (!field) continue;
        const want = spec.linkTo ? "multipleRecordLinks" : spec.type;
        if (field.type !== want) stops.push(`${spec.table}."${spec.name}" stands, a ${field.type}, not a ${want}`);
        else if (spec.linkTo && field.options?.linkedTableId !== byName(tables, spec.linkTo)?.id) stops.push(`${spec.table}."${spec.name}" stands linked elsewhere`);
    }
    for (const { table, spec } of allLinks()) {
        const link = fieldNamed(byName(tables, table), spec.name);
        const far = byName(tables, spec.linkTo);
        if (!far) continue;
        const reverseId = link?.options?.inverseLinkFieldId;
        const squatter = far.fields.find((f) => f.name === spec.reverse.name && f.id !== reverseId);
        if (squatter) stops.push(`${far.name}."${spec.reverse.name}" (${squatter.id}, a ${squatter.type}) already stands and is not ${table}."${spec.name}"'s reverse link — delete it by hand first`);
    }
    for (const d of DESCRIPTIONS) {
        const field = fieldNamed(byName(tables, d.table), d.field);
        if (!field) stops.push(`no ${d.table}."${d.field}" on this base`);
        else if (field.type !== d.type) stops.push(`${d.table}."${d.field}" is a ${field.type}, not a ${d.type}`);
    }
    return stops;
}

/** What is still to make or describe, as lines, against `tables`. */
function todo(tables) {
    const lines = [];
    for (const spec of TABLES) if (!byName(tables, spec.name)) lines.push(`make ${spec.name}, ${spec.fields.length} fields`);
    for (const spec of FIELDS) if (!fieldNamed(byName(tables, spec.table), spec.name)) lines.push(`make ${spec.table}."${spec.name}"`);
    for (const p of reversePatches(tables)) lines.push(`name ${p.what} "${p.after.name}"`);
    for (const d of DESCRIPTIONS) if ((fieldNamed(byName(tables, d.table), d.field)?.description ?? "") !== d.description) lines.push(`describe ${d.table}."${d.field}" anew`);
    for (const d of TABLE_DESCRIPTIONS) if ((byName(tables, d.table)?.description ?? "") !== d.description) lines.push(`describe the table ${d.table} anew`);
    return lines;
}

/** The PATCHes that name and describe each link's far side as this run writes it. */
function reversePatches(tables) {
    const out = [];
    for (const { table, spec } of allLinks()) {
        const link = fieldNamed(byName(tables, table), spec.name);
        const far = byName(tables, spec.linkTo);
        const reverse = link && far ? far.fields.find((f) => f.id === link.options?.inverseLinkFieldId) : null;
        if (!reverse) continue;
        if (reverse.name === spec.reverse.name && (reverse.description ?? "") === spec.reverse.description) continue;
        out.push({
            what: `${far.name}.${reverse.id}`,
            path: `/tables/${far.id}/fields/${reverse.id}`,
            after: { name: spec.reverse.name, description: spec.reverse.description },
            before: { name: reverse.name, description: reverse.description ?? "" },
        });
    }
    return out;
}

/** What is wrong with the base as this run leaves it, or []. */
function problemsAfter(tables) {
    const wrong = [];
    for (const spec of TABLES) {
        const table = byName(tables, spec.name);
        if (!table) {
            wrong.push(`${spec.name} does not stand`);
            continue;
        }
        if ((table.description ?? "") !== spec.description) wrong.push(`${spec.name}'s description is not the one this writes`);
        if (table.primaryFieldId !== fieldNamed(table, spec.fields[0].name)?.id) wrong.push(`${spec.name}'s primary is not ${spec.fields[0].name}`);
        const own = table.fields.slice(0, spec.fields.length).map((f) => f.name);
        if (JSON.stringify(own) !== JSON.stringify(spec.fields.map((f) => f.name))) wrong.push(`${spec.name} holds ${JSON.stringify(own)} first`);
        for (const f of spec.fields) wrong.push(...fieldProblems(tables, spec.name, f));
    }
    for (const f of FIELDS) wrong.push(...fieldProblems(tables, f.table, f));
    for (const { table, spec } of allLinks()) {
        const link = fieldNamed(byName(tables, table), spec.name);
        const far = byName(tables, spec.linkTo);
        const reverse = link && far ? far.fields.find((x) => x.id === link.options?.inverseLinkFieldId) : null;
        if (!reverse) wrong.push(`${table}."${spec.name}" has no reverse link on ${spec.linkTo}`);
        else if (reverse.name !== spec.reverse.name || (reverse.description ?? "") !== spec.reverse.description) wrong.push(`${far.name}."${reverse.name}" is not named and described as this writes it`);
    }
    for (const d of DESCRIPTIONS) if ((fieldNamed(byName(tables, d.table), d.field)?.description ?? "") !== d.description) wrong.push(`${d.table}."${d.field}" is described otherwise`);
    for (const d of TABLE_DESCRIPTIONS) if ((byName(tables, d.table)?.description ?? "") !== d.description) wrong.push(`the table ${d.table} is described otherwise`);
    return wrong;
}

function fieldProblems(tables, tableName, spec) {
    const field = fieldNamed(byName(tables, tableName), spec.name);
    if (!field) return [`${tableName}."${spec.name}" does not stand`];
    const wrong = [];
    if ((field.description ?? "") !== spec.description) wrong.push(`${tableName}."${spec.name}"'s description is not the one this writes`);
    if (spec.linkTo) {
        if (field.type !== "multipleRecordLinks" || field.options?.linkedTableId !== byName(tables, spec.linkTo)?.id) wrong.push(`${tableName}."${spec.name}" is not a link to ${spec.linkTo}`);
    } else if (field.type !== spec.type) {
        wrong.push(`${tableName}."${spec.name}" is a ${field.type}, not a ${spec.type}`);
    }
    return wrong;
}

/** Every fact of the schema but what this run makes or describes, to show nothing else moved. */
function shape(tables, made) {
    const describedFields = new Set(DESCRIPTIONS.map((d) => `${d.table}|${d.field}`));
    const describedTables = new Set(TABLE_DESCRIPTIONS.map((d) => d.table));
    return JSON.stringify(
        tables
            .filter((t) => !made.has(t.id))
            .map((t) => ({
                id: t.id,
                name: t.name,
                primaryFieldId: t.primaryFieldId,
                description: describedTables.has(t.name) ? null : t.description ?? "",
                fields: t.fields
                    .filter((f) => !made.has(f.id))
                    .map((f) => ({
                        id: f.id,
                        name: f.name,
                        type: f.type,
                        options: f.options ?? null,
                        description: describedFields.has(`${t.name}|${f.name}`) ? null : f.description ?? "",
                    })),
            }))
    );
}

/** Ids of everything this run makes — its tables, its fields and their far sides — in `tables`. */
function madeIds(tables) {
    const ids = new Set();
    for (const spec of TABLES) {
        const table = byName(tables, spec.name);
        if (table) ids.add(table.id);
    }
    for (const spec of FIELDS) {
        const field = fieldNamed(byName(tables, spec.table), spec.name);
        if (field) ids.add(field.id);
    }
    for (const { table, spec } of allLinks()) {
        const link = fieldNamed(byName(tables, table), spec.name);
        if (link?.options?.inverseLinkFieldId) ids.add(link.options.inverseLinkFieldId);
    }
    return ids;
}

function handSteps(tables) {
    return allLinks()
        .filter(({ spec }) => spec.single)
        .map(({ table, spec }) => ({ table, field: fieldNamed(byName(tables, table), spec.name) }))
        .filter(({ field }) => field && field.options?.prefersSingleRecordLink !== true)
        .map(({ table, field }) => `${table}."${field.name}" (${field.id}) — open the field, turn off "Allow linking to multiple records", save`);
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
    log("GCs, their numbers for materials, and the GC a delivery and a request name (#699)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const stops = stopsBefore(before);
    if (stops.length > 0) {
        for (const stop of stops) log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a table or field is not the one this expects");
    }
    const pendingBefore = todo(before);
    for (const line of pendingBefore) log(`  ${apply ? "->" : "would"} ${line}`);
    if (pendingBefore.length > 0 && !apply) return finish(2, "dry run");

    // ── the two tables, in order: GC Material Codes links to GCs ─────────────
    let tables = before;
    for (const spec of TABLES) {
        if (byName(tables, spec.name)) continue;
        const payload = {
            name: spec.name,
            description: spec.description,
            fields: spec.fields.map(({ name, type, description, linkTo }) =>
                linkTo
                    ? { name, description, type: "multipleRecordLinks", options: { linkedTableId: byName(tables, linkTo).id } }
                    : { name, type, description }
            ),
        };
        note({ kind: "table", payload });
        const made = await request("POST", `/meta/bases/${baseId}/tables`, payload);
        log(`  made: ${spec.name} ${made.id}`);
        tables = await readTables(baseId);
    }

    // ── the fields on tables that stand ────────────────────────────────────
    for (const spec of FIELDS) {
        const table = byName(tables, spec.table);
        if (fieldNamed(table, spec.name)) continue;
        const payload = spec.linkTo
            ? { name: spec.name, type: "multipleRecordLinks", description: spec.description, options: { linkedTableId: byName(tables, spec.linkTo).id } }
            : { name: spec.name, type: spec.type, description: spec.description };
        note({ kind: "field", table: table.id, payload });
        const made = await request("POST", `/meta/bases/${baseId}/tables/${table.id}/fields`, payload);
        log(`  made: ${spec.table}."${spec.name}" ${made.id}${spec.linkTo ? `, far side ${made.options?.inverseLinkFieldId ?? "NONE"}` : ""}`);
        // Each link's far side lands on GCs under a name Airtable chooses; it is renamed before the next
        // link is made, so two never stand under one name.
        tables = await readTables(baseId);
        for (const p of reversePatches(tables)) {
            note({ kind: "reverse", what: p.what, before: p.before, after: p.after });
            await request("PATCH", `/meta/bases/${baseId}${p.path}`, p.after);
            log(`  named: ${p.what} "${p.before.name}" -> "${p.after.name}"`);
        }
        tables = await readTables(baseId);
    }

    // ── far sides the table creates made, and the descriptions ──────────────
    for (const p of reversePatches(tables)) {
        note({ kind: "reverse", what: p.what, before: p.before, after: p.after });
        await request("PATCH", `/meta/bases/${baseId}${p.path}`, p.after);
        log(`  named: ${p.what} "${p.before.name}" -> "${p.after.name}"`);
    }
    for (const d of DESCRIPTIONS) {
        const table = byName(tables, d.table);
        const field = fieldNamed(table, d.field);
        if ((field.description ?? "") === d.description) continue;
        note({ kind: "description", what: `${d.table}.${field.id}`, before: field.description ?? "", after: d.description });
        await request("PATCH", `/meta/bases/${baseId}/tables/${table.id}/fields/${field.id}`, { description: d.description });
        log(`  described: ${d.table}."${d.field}" (${field.id})`);
    }
    for (const d of TABLE_DESCRIPTIONS) {
        const table = byName(tables, d.table);
        if ((table.description ?? "") === d.description) continue;
        note({ kind: "table-description", what: table.id, before: table.description ?? "", after: d.description });
        await request("PATCH", `/meta/bases/${baseId}/tables/${table.id}`, { description: d.description });
        log(`  described: the table ${d.table} (${table.id})`);
    }

    // ── read it all back ───────────────────────────────────────────────────
    tables = await readTables(baseId);
    const wrong = problemsAfter(tables);
    const made = madeIds(tables);
    if (shape(tables, made) !== shape(before, made)) wrong.push("the schema changed beyond what this run makes and describes");
    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    for (const spec of TABLES) log(`  ${spec.name} ${byName(tables, spec.name).id}: ${spec.fields.map((f) => f.name).join(", ")}, named and described as written`);
    for (const spec of FIELDS) log(`  ${spec.table}."${spec.name}" (${fieldNamed(byName(tables, spec.table), spec.name).id}): described`);
    for (const { table, spec } of allLinks()) log(`  ${spec.linkTo}."${spec.reverse.name}": the far side of ${table}."${spec.name}", described`);
    log("  every other table and field: id, name, type, options and description unchanged");
    const steps = handSteps(tables);
    if (steps.length > 0) {
        log("");
        log("HAND STEPS — the Metadata API refuses prefersSingleRecordLink (airtable-access.md):");
        for (const step of steps) log(`  ${step}`);
        return finish(2, `${steps.length} hand step(s) outstanding`);
    }
    log("  links: one record each where the app holds one");
    return finish(0, "the base reads as this run leaves it");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
