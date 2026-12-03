// Reads `Deliveries."GC"`, `Delivery Items."GC Material Code"` and the `GC Material Codes` table on the
// base this run reaches, and rewrites the description of each — nothing else.
//
// THE THREE DESCRIPTIONS SAY A GC-FURNISHED DELIVERY TAKES THE GC'S NUMBER, AND #709 MADE THAT FALSE.
// `scripts/import/ran/add_gcs_699.mjs` wrote that every item of a GC-furnished delivery holds the GC's
// number for its material, required by the app, and that a GC-furnished delivery writes a number the
// app does not know into `GC Material Codes`. Since #709 a GC-furnished delivery's row picks a material
// the job requested from the GC, or names material nobody requested through the catalog, and asks no
// number: its item copies the number the job's requests to the GC carry, or holds none
// (`lib/gcRequest.server.js:gcFurnishedItems`). `Deliveries."GC"` also says which requests a delivery
// fills — the ones made on or before its Received Date, oldest first (#709). So each description
// changes where it says so, and every other word stands as #699 wrote it.
//
// DESCRIPTIONS ALONE. A description says what a column or a table holds and touches no row. Every
// request this sends asks `refusesBeyondDescriptions` first, so a body carrying a name, a type or
// options, or any request to a row, is refused before it leaves — none of these tables is one
// `scripts/protectedTables.mjs` protects, and the guard costs nothing to ask. It sends one GET of the
// schema before and one after, and one PATCH per description it rewrites.
//
// BY NAME, NOT BY ID. `GC Material Codes` was made on each base by #699's own run, so its id differs
// from base to base, as every field id does.
//
// IT STOPS ON A DESCRIPTION IT DID NOT EXPECT. Each may hold #699's description, which this rewrites,
// or this one; anything else is somebody else's edit, and nothing is written to any of the three.
//
// A LEDGER BEFORE THE PATCHES. `--apply` writes the base — `live` or `test`, as the run named it —
// each target and its description before and after to
// `scripts/import/ledgers/describe_gc_numbers_709-<base>-<instant>.jsonl` first, the shape the other
// ledgers there take.
//
// AND IT LOOKS AFTERWARDS. The re-read compares the three tables whole against the read before: every
// table's name, primary field and description but the one rewritten, and every field's id, name, type,
// options and description but the two rewritten — and the three must read as written.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/describe_gc_numbers_709.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/describe_gc_numbers_709.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/describe_gc_numbers_709.mjs   (dry run, live)
//
// No loader flag: this file imports only built-ins, the guard's module and the base's.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 all three read as written, 1 something failed or a
// target is not the one this expects, 2 a dry run.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { refusesBeyondDescriptions } from "../../protectedTables.mjs";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

/** The base this run reaches (#534), resolved at the top of main(): the test base unless the run names the live one. */
let airtable = null;

const SCRIPT = "describe_gc_numbers_709";

const META_ROOT = "https://api.airtable.com/v0/meta";

const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

/**
 * The three, each by its table's name and — for a field — its own, with its type, the description
 * #699 left on it (`was`) and the one this writes (`now`). A target with no `field` is the table's own
 * description.
 */
const TARGETS = [
    {
        table: "Deliveries",
        field: "GC",
        type: "multipleRecordLinks",
        was:
            "Issue #699 — the GC that furnished this delivery, under the contract. A delivery naming one is " +
            "GC-furnished: it names no Vendor and no Packing List PO, and every one of its Delivery Items leaves " +
            "PO Item empty and holds the GC's number for its material — all held by the app. One of the job's " +
            "GCs when it was recorded. Its quantity is stock at its Delivery Address as any delivery's is, and it " +
            "fills the job's requests to this GC oldest first (lib/gcRequest.js). Written by createDelivery " +
            "alone; read through lib/gcRequest.js:isGcFurnished and deliveryGc alone. Replaces GC Furnished (#694).",
        now:
            "Issue #699 — the GC that furnished this delivery, under the contract. A delivery naming one is " +
            "GC-furnished: it names no Vendor and no Packing List PO, and every one of its Delivery Items leaves " +
            "PO Item empty — all held by the app. One of the job's GCs when it was recorded. Its quantity is " +
            "stock at its Delivery Address as any delivery's is, and it fills the job's requests to this GC made " +
            "on or before its Received Date, oldest first; what it holds beyond them fills no request (#709, " +
            "lib/gcRequest.js). Written by createDelivery alone; read through lib/gcRequest.js:isGcFurnished and " +
            "deliveryGc alone. Replaces GC Furnished (#694).",
    },
    {
        table: "Delivery Items",
        field: "GC Material Code",
        type: "singleLineText",
        was:
            "Issue #699 — on an item of a GC-furnished delivery, the GC's number for the material as the delivery " +
            "was recorded with it, required by the app. A copy — GC Material Codes holds the number now, and " +
            "correcting it there leaves this as it was. Blank on an item of a vendor's delivery, and on a " +
            "GC-furnished item recorded before #699.",
        now:
            "Issue #699 — on an item of a GC-furnished delivery, the GC's number for its material as the job's " +
            "requests to that GC carry it, the newest request's, copied when the delivery is recorded (#709): a " +
            "delivery asks no number. A copy — GC Material Codes holds the number now, and correcting it there " +
            "leaves this as it was. Blank where nobody requested the material from the GC, on an item of a " +
            "vendor's delivery, and on a GC-furnished item recorded before #699.",
    },
    {
        table: "GC Material Codes",
        field: null,
        was:
            "One GC's number for one material (#699). Within a GC a number names one material and a material " +
            "holds one number, both held by the app. Written when a request to GC or a GC-furnished delivery " +
            "first records a number the app does not know, and corrected by the office in Airtable; the rows " +
            "that used a number keep their own copy of it, so a correction moves none of them.",
        now:
            "One GC's number for one material (#699). Within a GC a number names one material and a material " +
            "holds one number, both held by the app. Written when a request to GC first records a number the " +
            "app does not know — a GC-furnished delivery takes no number since #709 — and corrected by the " +
            "office in Airtable; the rows that used a number keep their own copy of it, so a correction moves " +
            "none of them.",
    },
];

const TABLE_NAMES = [...new Set(TARGETS.map((t) => t.table))];

let calls = 0;

function log(line = "") {
    console.log(line);
}

/** What a target is called in what this prints. */
const label = (target) => (target.field ? `${target.table}."${target.field}"` : `the ${target.table} table`);

/** The one way this script reaches Airtable: asked of the guard before it is sent. */
async function request(method, path, body) {
    const url = `${META_ROOT}${path}`;
    if (refusesBeyondDescriptions({ script: SCRIPT, method, url, body, log })) {
        throw new Error("refused before sending");
    }
    calls++;
    const res = await fetch(url, {
        method,
        headers: {
            Authorization: `Bearer ${airtable.apiKey}`,
            "Content-Type": "application/json",
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
    return text === "" ? null : JSON.parse(text);
}

/** The three tables as the base holds them now, by name: `Map(name → table)`, or a problem. */
async function readTables(baseId) {
    const { tables } = await request("GET", `/bases/${baseId}/tables`);
    const out = new Map();
    for (const name of TABLE_NAMES) {
        const named = tables.filter((t) => t.name === name);
        if (named.length !== 1) return { problem: `the base holds ${named.length} tables named ${name}` };
        out.set(name, named[0]);
    }
    return { tables: out };
}

/** The target as read — `{ id, description }` — or a problem. */
function readTarget(tables, target) {
    const table = tables.get(target.table);
    if (!target.field) return { id: table.id, description: table.description ?? "" };
    const named = table.fields.filter((f) => f.name === target.field);
    if (named.length !== 1) return { problem: `${target.table} holds ${named.length} fields named ${target.field}` };
    const [field] = named;
    if (field.type !== target.type) return { problem: `${label(target)} is a ${field.type}, not a ${target.type}` };
    return { id: field.id, description: field.description ?? "" };
}

/** Every fact of a table but the rewritten descriptions, for the before-and-after. */
function shape(table, fieldIds, tableRewritten) {
    return JSON.stringify({
        id: table.id,
        name: table.name,
        primaryFieldId: table.primaryFieldId,
        description: tableRewritten ? null : table.description ?? "",
        fields: table.fields.map((f) => ({
            id: f.id,
            name: f.name,
            type: f.type,
            options: f.options ?? null,
            description: fieldIds.includes(f.id) ? null : f.description ?? "",
        })),
    });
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
    log(`Deliveries."GC", Delivery Items."GC Material Code" and GC Material Codes — read, and described (#709)`);
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    if (before.problem) {
        log(`  STOPPED: ${before.problem}. Nothing was written.`);
        return finish(1, "a table is not the one this expects");
    }
    const read = TARGETS.map((target) => ({ target, ...readTarget(before.tables, target) }));
    const problems = read
        .map(({ target, problem, description }) => {
            if (problem) return problem;
            if (description !== target.was && description !== target.now) {
                return `${label(target)}'s description is neither #699's nor this one — somebody else's edit:\n${description}`;
            }
            return null;
        })
        .filter(Boolean);
    if (problems.length > 0) {
        for (const problem of problems) log(`  STOPPED: ${problem}`);
        log("  Nothing was written.");
        return finish(1, "a target is not the one this expects");
    }
    const pending = read.filter(({ target, description }) => description !== target.now);
    for (const { target, id, description } of read) {
        log(`  ${label(target)} is ${id}: ${description === target.now ? "already this one" : "#699's description, to rewrite"}`);
    }
    if (pending.length === 0) return finish(0, "all three read as written");

    for (const { target } of pending) {
        log("");
        log(`${label(target)} AFTER:`);
        log(target.now);
    }

    if (!apply) {
        log("");
        log("=".repeat(72));
        log(`DRY RUN — ${pending.length} description(s) would be written and none was.`);
        log("=".repeat(72));
        return finish(2, "dry run");
    }

    mkdirSync(LEDGER_DIR, { recursive: true });
    const at = new Date().toISOString();
    const ledger = join(LEDGER_DIR, `${SCRIPT}-${airtable.live ? "live" : "test"}-${at.replace(/[:.]/g, "-")}.jsonl`);
    // The base is named as the run named it, `live` or `test` — the live base's id is written in
    // `lib/airtableBase.js` and nowhere else (`offline/airtable-base.mjs`), the #544 ledgers' shape.
    writeFileSync(
        ledger,
        pending
            .map(({ target, id, description }) =>
                JSON.stringify({
                    kind: "description",
                    base: airtable.live ? "live" : "test",
                    table: before.tables.get(target.table).id,
                    ...(target.field ? { field: id } : {}),
                    at,
                    before: description,
                    after: target.now,
                })
            )
            .join("\n") + "\n"
    );
    log("");
    log(`ledger: ${ledger}`);

    for (const { target, id } of pending) {
        const tableId = before.tables.get(target.table).id;
        const path = target.field ? `/bases/${baseId}/tables/${tableId}/fields/${id}` : `/bases/${baseId}/tables/${tableId}`;
        await request("PATCH", path, { description: target.now });
        log(`  written: ${label(target)}`);
    }

    const after = await readTables(baseId);
    const wrong = [];
    if (after.problem) wrong.push(after.problem);
    else {
        for (const name of TABLE_NAMES) {
            const ofTable = read.filter(({ target }) => target.table === name);
            const fieldIds = ofTable.filter(({ target }) => target.field).map(({ id }) => id);
            const tableRewritten = ofTable.some(({ target }) => !target.field);
            if (shape(after.tables.get(name), fieldIds, tableRewritten) !== shape(before.tables.get(name), fieldIds, tableRewritten)) {
                wrong.push(`${name} changed beyond the descriptions this writes`);
            }
        }
        for (const { target, id } of read) {
            const now = readTarget(after.tables, target);
            if (now.problem || now.id !== id) wrong.push(`${label(target)} is no longer ${id}`);
            else if (now.description !== target.now) wrong.push(`${label(target)} does not read as written`);
        }
    }
    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    log("  the three: names kept, descriptions as written");
    log("  every other field of the three tables, and the tables themselves: id, name, type, options and description unchanged");
    return finish(0, "all three read as written");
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
