// Adds `Deliveries."GC Furnished"` (#694), a checkbox marking a delivery of material the GC furnishes
// under the contract, and corrects the descriptions of three fields that #694, #700 and #277 made
// false: `Deliveries."Packing List File"` (required at creation until #700), `Deliveries."Vendor"`
// (empty on a GC-furnished delivery) and `Delivery Items."PO Item"` (said the app never writes it
// blank, which #277's item recorded with no order already made false).
//
// WHY A CHECKBOX ON THE DELIVERY. Who furnished the material is a fact of the delivery, as its vendor
// is: a GC-furnished delivery names no vendor and no order, and every item on it is one with no order
// that nobody waits on. `docs/notes/deliveries-and-invoices.md` has the derivation and the two shapes
// refused — a flag per item, and reading an empty `Vendor` as the GC.
//
// WHAT IT CANNOT DO. Nothing the API refuses: a checkbox creates with its icon and color, and a
// description PATCHes (`docs/notes/airtable-access.md`).
//
// A LEDGER BEFORE THE WRITE: `--apply` writes `scripts/import/ledgers/add_gc_furnished_694-<base>-<at>.jsonl`,
// one line per request with its payload — and, for a description, the one it replaces — before it is
// sent. It deletes nothing and writes no record.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_gc_furnished_694.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_gc_furnished_694.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_gc_furnished_694.mjs   (dry run, live)
//
// No loader flag: this file imports only built-ins and the base's module.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base reads as this run leaves it, 1 something
// failed or a field is not the one this expects, 2 a dry run with something still to write.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

let airtable = null;

const SCRIPT = "add_gc_furnished_694";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const FIELD = {
    table: "Deliveries",
    name: "GC Furnished",
    type: "checkbox",
    // Gray, as the screens draw the word: a source, not a warning (`Over Delivered` is red) and not
    // an approval (`… Accepted` is green).
    options: { icon: "check", color: "grayBright" },
    description:
        "Issue #694 — checked on a delivery of material the GC furnishes under the contract. Such a delivery names no " +
        "Vendor and no Packing List PO, and every one of its Delivery Items leaves PO Item empty — all held by the app. " +
        "Its quantity is stock at its Delivery Address as any delivery's is, it fills the job's requests to GC oldest " +
        "first (lib/gcRequest.js), and no invoice charges it. Written by createDelivery alone, never edited: one " +
        "recorded wrong is deleted and recorded again. Read through lib/gcRequest.js:isGcFurnished alone.",
};

const DESCRIPTIONS = [
    {
        table: "Deliveries",
        field: "Packing List File",
        type: "multipleAttachments",
        description:
            "Issue #162 — photo or scan of the packing list. Optional since #700: material can come with none, or before " +
            "anyone can photograph it, so a delivery is recorded with or without one, and one can be attached later on " +
            "the delivery's edit screen. Written in exactly two places (lib/airtable/deliveries.js): createDelivery, and " +
            "replaceDeliveryPhoto, which attaches one to a delivery holding none or swaps the one it holds. Both write " +
            "only a fresh Vercel Blob url on this app's own store — re-submitting an attachment url Airtable itself " +
            "issued returns success and silently empties the field once it has expired (#142), so both refuse any url " +
            "that is not ours (isOurBlobUrl, #438).",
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
            "Empty on a GC-furnished delivery (#694, GC Furnished): material the GC furnishes comes from no vendor of ours.",
    },
    {
        table: "Delivery Items",
        field: "PO Item",
        type: "multipleRecordLinks",
        description:
            "Issue #162 — the exact ordered item this quantity was allocated against, and the link the Delivered Qty " +
            "rollup travels. Deliberately the PO ITEM and never an Invoice Item: material is often delivered with no " +
            "invoice behind it yet, so the ordered item is the only thing always there to compare against. Never " +
            "matched on Item Name text — the app allocates by the Material link (#18).\n\n" +
            "#165 — allocation never leaves it empty. An over-delivery row is attached like any other: to the last " +
            "ordered item the delivery filled, or to the most recent order's when it filled nothing. When there is " +
            "nothing to attach to at all — a packing list naming a PO that does not carry the item — the delivery is " +
            "refused rather than recorded unattached, because a row in no ordered item's Delivered Qty is invisible on " +
            "the invoice axis.\n\n" +
            "Empty on the two kinds of row allocation never plans: an item recorded with no order (#277), until the " +
            "office links it, and every item of a GC-furnished delivery (#694), which no order stands behind.",
    },
];

let calls = 0;
let ledger = null;

function log(line = "") {
    console.log(line);
}

async function request(method, path, body, replaces = undefined) {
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
        appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), method, path: where, body, ...(replaces === undefined ? {} : { replaces }) }) + "\n");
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

/** Every fact of the schema, with `skip`'s field ids left out and `undescribed`'s descriptions left out. */
function shape(tables, skip, undescribed) {
    return JSON.stringify(
        tables.map((t) => ({
            id: t.id,
            name: t.name,
            primaryFieldId: t.primaryFieldId,
            description: t.description ?? "",
            fields: t.fields
                .filter((f) => !skip.has(f.id))
                .map((f) => ({
                    id: f.id,
                    name: f.name,
                    type: f.type,
                    options: f.options ?? null,
                    description: undescribed.has(f.id) ? null : f.description ?? "",
                })),
        }))
    );
}

/** What is wrong with the checkbox as the base holds it: null, "missing", or a reason. */
function checkboxFault(tables) {
    const field = fieldNamed(byName(tables, FIELD.table), FIELD.name);
    if (!field) return "missing";
    if (field.type !== FIELD.type) return `a ${field.type}, not a ${FIELD.type}`;
    if (JSON.stringify(field.options ?? null) !== JSON.stringify(FIELD.options)) return `drawn ${JSON.stringify(field.options)}`;
    if ((field.description ?? "") !== FIELD.description) return "described otherwise";
    return null;
}

/** The three fields whose descriptions this corrects, or a reason one is not the field this expects. */
function describedFields(tables) {
    const found = [];
    for (const spec of DESCRIPTIONS) {
        const field = fieldNamed(byName(tables, spec.table), spec.field);
        if (!field) return { stop: `no ${spec.table}."${spec.field}" on this base` };
        if (field.type !== spec.type) return { stop: `${spec.table}."${spec.field}" is a ${field.type}, not a ${spec.type}` };
        found.push({ spec, field, table: byName(tables, spec.table) });
    }
    return { found };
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
    log("A GC-furnished delivery, and three descriptions it and #700 made false (#694)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const deliveries = byName(before, FIELD.table);
    if (!deliveries) {
        log(`  STOPPED: no ${FIELD.table} table on this base`);
        return finish(1, "a table is not the one this expects");
    }
    const { found, stop } = describedFields(before);
    if (stop) {
        log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a field is not the one this expects");
    }

    const fault = checkboxFault(before);
    if (fault && fault !== "missing") {
        log(`  STOPPED: ${FIELD.table}."${FIELD.name}" is ${fault}`);
        log("  Nothing was written.");
        return finish(1, "a field is not the one this expects");
    }
    const toDescribe = found.filter(({ spec, field }) => (field.description ?? "") !== spec.description);
    if (fault === null && toDescribe.length === 0) {
        log(`  ${FIELD.table}."${FIELD.name}" stands, a ${FIELD.type}, described; the three descriptions read as this sets them`);
        return finish(0, "the base reads as this run leaves it");
    }
    if (!apply) {
        if (fault === "missing") log(`  would make ${FIELD.table}."${FIELD.name}", a ${FIELD.type} ${JSON.stringify(FIELD.options)}`);
        for (const { spec, field } of toDescribe) log(`  would describe ${spec.table}."${spec.field}" (${field.id}) anew`);
        return finish(2, "dry run");
    }

    let madeId = null;
    if (fault === "missing") {
        const made = await request("POST", `/meta/bases/${baseId}/tables/${deliveries.id}/fields`, {
            name: FIELD.name,
            type: FIELD.type,
            description: FIELD.description,
            options: FIELD.options,
        });
        madeId = made.id;
        log(`  made ${FIELD.table}."${FIELD.name}" (${made.id}) — answered ${JSON.stringify(made.options)}`);
    }
    for (const { spec, field, table } of toDescribe) {
        await request("PATCH", `/meta/bases/${baseId}/tables/${table.id}/fields/${field.id}`, { description: spec.description }, field.description ?? "");
        log(`  described ${spec.table}."${spec.field}" (${field.id}) anew`);
    }

    // ── read back ───────────────────────────────────────────────────────────
    const after = await readTables(baseId);
    const wrong = [];
    const afterFault = checkboxFault(after);
    if (afterFault) wrong.push(`${FIELD.table}."${FIELD.name}" is ${afterFault}`);
    for (const { spec, field } of found) {
        const now = fieldNamed(byName(after, spec.table), spec.field);
        if ((now?.description ?? "") !== spec.description) wrong.push(`${spec.table}."${spec.field}" (${field.id}) is described otherwise`);
    }
    // Every other fact of the base — ids, names, types, options, descriptions — as it stood before.
    const skip = new Set(madeId ? [madeId] : []);
    const undescribed = new Set(found.map(({ field }) => field.id));
    if (shape(after, skip, undescribed) !== shape(before, new Set(), undescribed)) {
        wrong.push("the schema changed beyond this one checkbox and the three descriptions");
    }
    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    const field = fieldNamed(byName(after, FIELD.table), FIELD.name);
    log(`  ${FIELD.table}."${FIELD.name}" (${field.id}) — a ${field.type} ${JSON.stringify(field.options)}, described`);
    for (const { spec } of found) log(`  ${spec.table}."${spec.field}" — described as this sets it`);
    log("  every other table and field unchanged");
    return finish(0, "the base reads as this run leaves it");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
