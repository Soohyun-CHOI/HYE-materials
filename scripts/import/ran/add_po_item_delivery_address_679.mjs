// Adds `PO Items."PO Delivery Address"` (#679): a lookup through `PO` of the order's own
// `Delivery Address`, so a reader holding ordered items can tell whether a delivery stands where
// the order it fills ships without reading the orders.
//
// WHY A LOOKUP. `/deliveries` reads every listed delivery's ordered items already, whole
// (`lib/airtable/poItems.js:getPOItemsForReconciliation` passes no `fields`), to judge its invoicing
// chip, and holds each delivery's own `Delivery Address`. What it lacked was where each of those
// orders ships, which is on `Purchase Orders` — a read of its own, one more per fifty orders. The
// order's address is frozen at generation (#386) and written by nothing after, so a lookup of it is
// as stable as the field it reads. `PO Status` is the same kind of field one column over.
//
// WHAT IT CANNOT DO. Nothing the API refuses: a lookup creates cleanly (`docs/notes/airtable-access.md`,
// #356). Its source cannot be changed afterwards except by hand, which this run never needs.
//
// A LEDGER BEFORE THE WRITE: `--apply` writes `scripts/import/ledgers/add_po_item_delivery_address_679-<base>-<at>.jsonl`,
// one line per request with its payload, before it is sent. It deletes nothing and writes no record.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_po_item_delivery_address_679.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_po_item_delivery_address_679.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_po_item_delivery_address_679.mjs   (dry run, live)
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

const SCRIPT = "add_po_item_delivery_address_679";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const TABLE_NAME = "PO Items";
const FIELD = {
    name: "PO Delivery Address",
    through: "PO",
    farTable: "Purchase Orders",
    farField: "Delivery Address",
    description:
        "Lookup through PO of Purchase Orders.\"Delivery Address\" (#679): where the order this ordered item is on ships, frozen at " +
        "generation (#386) and blank on an order made before it. A delivery standing at another address reads as delivered " +
        "elsewhere (lib/deliveryAddress.js).",
};

let calls = 0;
let ledger = null;

function log(line = "") {
    console.log(line);
}

async function request(method, path, body) {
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
        appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), method, path: where, body }) + "\n");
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

/** Every fact of the schema, with `skip`'s field ids left out. */
function shape(tables, skip) {
    return JSON.stringify(
        tables.map((t) => ({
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

/** The two field ids the lookup is made of, or a reason they are not there. */
function sources(tables) {
    const table = byName(tables, TABLE_NAME);
    const far = byName(tables, FIELD.farTable);
    if (!table) return { stop: `no ${TABLE_NAME} table on this base` };
    if (!far) return { stop: `no ${FIELD.farTable} table on this base` };
    const link = fieldNamed(table, FIELD.through);
    if (link?.type !== "multipleRecordLinks" || link.options?.linkedTableId !== far.id) {
        return { stop: `${TABLE_NAME}."${FIELD.through}" is not a link to ${FIELD.farTable}` };
    }
    const target = fieldNamed(far, FIELD.farField);
    if (target?.type !== "multipleRecordLinks") return { stop: `${FIELD.farTable}."${FIELD.farField}" is not a link` };
    return { table, link, target };
}

/** What is wrong with the lookup as the base holds it, or null. */
function lookupFault(tables) {
    const { table, link, target, stop } = sources(tables);
    if (stop) return stop;
    const field = fieldNamed(table, FIELD.name);
    if (!field) return "missing";
    if (field.type !== "multipleLookupValues") return `a ${field.type}, not a lookup`;
    if (field.options?.recordLinkFieldId !== link.id) return `a lookup through ${field.options?.recordLinkFieldId}, not ${FIELD.through}`;
    if (field.options?.fieldIdInLinkedTable !== target.id) return `a lookup of ${field.options?.fieldIdInLinkedTable}, not ${FIELD.farField}`;
    if ((field.description ?? "") !== FIELD.description) return "described otherwise";
    return null;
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
    log("Where the order an ordered item is on ships (#679)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const { table, link, target, stop } = sources(before);
    if (stop) {
        log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a table is not the one this expects");
    }

    const standing = fieldNamed(table, FIELD.name);
    if (standing) {
        const fault = lookupFault(before);
        if (fault) {
            log(`  STOPPED: ${TABLE_NAME}."${FIELD.name}" (${standing.id}) is ${fault}`);
            return finish(1, "a field is not the one this expects");
        }
        log(`  ${TABLE_NAME}."${FIELD.name}" (${standing.id}) stands, a lookup of ${FIELD.farTable}."${FIELD.farField}"`);
        return finish(0, "the base reads as this run leaves it");
    }
    if (!apply) {
        log(`  would make ${TABLE_NAME}."${FIELD.name}", a lookup through "${FIELD.through}" (${link.id}) of ${FIELD.farTable}."${FIELD.farField}" (${target.id})`);
        return finish(2, "dry run");
    }

    const body = {
        name: FIELD.name,
        type: "multipleLookupValues",
        description: FIELD.description,
        options: { recordLinkFieldId: link.id, fieldIdInLinkedTable: target.id },
    };
    const made = await request("POST", `/meta/bases/${baseId}/tables/${table.id}/fields`, body);
    log(`  made ${TABLE_NAME}."${FIELD.name}" (${made.id}) — answered ${JSON.stringify(made.options)}`);

    // ── read back ───────────────────────────────────────────────────────────
    const after = await readTables(baseId);
    const wrong = [];
    const fault = lookupFault(after);
    if (fault) wrong.push(`${TABLE_NAME}."${FIELD.name}" is ${fault}`);
    // Every other fact of the base — ids, names, types, options, descriptions — as it stood before.
    if (shape(after, new Set([made.id])) !== shape(before, new Set())) {
        wrong.push("the schema changed beyond this one lookup");
    }
    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    const field = fieldNamed(byName(after, TABLE_NAME), FIELD.name);
    log(`  ${TABLE_NAME}."${FIELD.name}" (${field.id}) — a lookup through "${FIELD.through}" of ${FIELD.farTable}."${FIELD.farField}", described`);
    log(`  result type: ${JSON.stringify(field.options?.result ?? null)}`);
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
