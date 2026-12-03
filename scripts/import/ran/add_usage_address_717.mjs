// Adds `Usage Address` to `Material Log` (#717): on an Issued row, the address the materials were
// used at — with its reverse link named and the descriptions the field makes incomplete rewritten.
//
// WHAT THE FIELD IS. An Issued row stands at the address its stock left (`Address`) and moves that
// address's stock alone. A job can have several addresses, and material kept at one is used at
// another, so the row names where it was used too: the address it left, which is what the form
// starts on, or another of the job's (`lib/materialStock.js`). It moves no stock anywhere — material
// actually kept at another address goes there by a Sent row (#677). Every other row leaves it blank.
//
// THE NAME, AND THE ONES WEIGHED. `Usage Address` is `<role> Address`, `Destination Address`'s and
// `Former Address`'s shape (`docs/notes/naming.md`). `Used At` is the base's shape for an instant
// (`Recorded At`); `Use Address` would put `use…` at the head of every identifier, which a hook rule
// reads as a hook; `Used Address` reads as the address the issue used, which is `Address`. Its far
// side is `Addresses."Material Log (as Usage Address)"`, a second relation between the two tables.
//
// WHAT IT CANNOT DO. The Metadata API refuses `prefersSingleRecordLink` on create and on update, so
// the link is made multiple and the run prints the hand toggle and exits 2 until a re-read finds it
// single. It deletes nothing and writes no record: the test base's Issued rows from before this field
// are filled by `fill_usage_addresses_717.mjs`.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/add_usage_address_717-<base>-<at>.jsonl`,
// one line per request with its payload — and for a description, the text it replaces — before it is sent.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_usage_address_717.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_usage_address_717.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_usage_address_717.mjs   (dry run, live)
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

const SCRIPT = "add_usage_address_717";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const TABLE_NAME = "Material Log";

/** The link, and the name and description its far side takes. */
const LINK = {
    name: "Usage Address",
    to: "Addresses",
    description:
        "On an Issued row (#717), the address the materials were used at: Address, where the stock came off, or another of Job's addresses. " +
        "It moves no stock — material kept at another address goes there by a Sent row (#677). Blank on every other row. One record, " +
        "enforced by the app.",
    reverse: "Material Log (as Usage Address)",
    reverseDescription:
        "Reverse link of Material Log.\"Usage Address\" (#717): the Issued rows whose materials were used at this address, which may have " +
        "come off another address's stock. Named as this base names a second relation between two tables.",
};

/** The descriptions the field makes incomplete, rewritten whole: `null` is the table's own. */
const DESCRIPTIONS = [
    {
        field: null,
        description:
            "What has happened to a job's material at one of its addresses (#675), append-only: the inventory's ledger. Qty is the change to the " +
            "stock of Material at Address on Job, so an Issued or a Sent row is negative — but for a Written off row, which moves no address's " +
            "stock (#677). A delivery is not a row here: the stock at an address is what the deliveries recorded there hold " +
            "(Delivery Items.\"Qty\") plus the sum of these rows less the Written off ones, computed by lib/materialStock.js and stored nowhere. " +
            "An Issued row also names where its materials were used in Usage Address (#717) — Address or another of the job's — which moves no " +
            "stock. Material sent between addresses (#677) is a Sent row at the address it left, naming Destination Job and Destination Address; " +
            "each Received, Send canceled and Written off row names the Sent row it settles in Send, and what is in transit is the Sent row's " +
            "quantity less theirs, computed by lib/materialTransit.js and stored nowhere.",
    },
    {
        field: "Event",
        description:
            "What happened: Issued (#675) — the site took it from Address to use at Usage Address (#717). Sent (#677) — it left the address for " +
            "Destination Address on Destination Job; Received — it arrived there; Send canceled — the sender took back what had not arrived; " +
            "Written off — an admin wrote off what never arrived. Count edited corrects it with a Reason (#678). The screen's words " +
            "(lib/materialStock.js).",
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

/** Every fact of the schema, with `skip`'s field ids and `undescribed`'s descriptions left out. */
function shape(tables, skip, undescribed) {
    return JSON.stringify(
        tables.map((t) => ({
            id: t.id,
            name: t.name,
            primaryFieldId: t.primaryFieldId,
            description: undescribed.has(t.id) ? null : t.description ?? "",
            fields: t.fields
                .filter((f) => !skip.has(f.id))
                .map((f) => ({ id: f.id, name: f.name, type: f.type, options: f.options ?? null, description: undescribed.has(f.id) ? null : f.description ?? "" })),
        }))
    );
}

/** What is wrong with the link as the base holds it, or null. */
function linkFault(tables) {
    const field = fieldNamed(byName(tables, TABLE_NAME), LINK.name);
    if (!field) return "missing";
    const far = byName(tables, LINK.to);
    if (field.type !== "multipleRecordLinks") return `a ${field.type}, not a link`;
    if (field.options?.linkedTableId !== far.id) return `a link to ${field.options?.linkedTableId}, not ${LINK.to}`;
    if (!field.options?.inverseLinkFieldId) return `a link with no field on ${LINK.to}`;
    if (!far.fields.some((f) => f.id === field.options.inverseLinkFieldId)) return `a link whose far side ${field.options.inverseLinkFieldId} is not on ${LINK.to}`;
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
    log("Where issued materials are used (#717)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const table = byName(before, TABLE_NAME);
    const stops = [];
    if (!table) stops.push(`no ${TABLE_NAME} table on this base — #675's add_material_log_675.mjs makes it`);
    if (!byName(before, LINK.to)) stops.push(`no ${LINK.to} table on this base`);
    for (const name of DESCRIPTIONS.map((d) => d.field).filter(Boolean)) if (table && !fieldNamed(table, name)) stops.push(`${TABLE_NAME} holds no ${name}`);
    if (stops.length > 0) {
        for (const stop of stops) log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a table is not the one this expects");
    }

    // ── the link ────────────────────────────────────────────────────────────
    let tables = before;
    let pending = 0;
    const standing = fieldNamed(table, LINK.name);
    if (standing) {
        const fault = linkFault(tables);
        if (fault) {
            log(`  STOPPED: ${TABLE_NAME}."${LINK.name}" (${standing.id}) is ${fault}`);
            return finish(1, "a field is not the one this expects");
        }
        log(`  ${TABLE_NAME}."${LINK.name}" (${standing.id}) stands, a link to ${LINK.to}`);
    } else if (!apply) {
        log(`  would make ${TABLE_NAME}."${LINK.name}", a link to ${LINK.to}`);
        log(`  would name its far side ${LINK.to}."${LINK.reverse}" and describe it`);
        for (const entry of DESCRIPTIONS) log(`  would write ${entry.field === null ? `${TABLE_NAME}'s description` : `${TABLE_NAME}."${entry.field}"'s description`}`);
        log("");
        log("DRY RUN — the link would be made and was not.");
        return finish(2, "dry run");
    } else {
        const body = { name: LINK.name, type: "multipleRecordLinks", description: LINK.description, options: { linkedTableId: byName(tables, LINK.to).id } };
        const made = await request("POST", `/meta/bases/${baseId}/tables/${table.id}/fields`, body);
        log(`  made ${TABLE_NAME}."${LINK.name}" (${made.id}) — answered ${JSON.stringify(made.options)}`);
        tables = await readTables(baseId);
        const fault = linkFault(tables);
        if (fault) {
            log(`  STOPPED: ${TABLE_NAME}."${LINK.name}" is ${fault}`);
            return finish(1, "a link was made with no far side");
        }
    }

    // ── its far side, named and described ───────────────────────────────────
    {
        const field = fieldNamed(byName(tables, TABLE_NAME), LINK.name);
        const far = byName(tables, LINK.to);
        const reverse = far.fields.find((f) => f.id === field.options.inverseLinkFieldId);
        const clash = far.fields.find((f) => f.name === LINK.reverse && f.id !== reverse.id);
        if (clash) return finish(1, `${LINK.to} already holds another field named ${LINK.reverse} (${clash.id})`);
        const change = {
            ...(reverse.name === LINK.reverse ? {} : { name: LINK.reverse }),
            ...((reverse.description ?? "") === LINK.reverseDescription ? {} : { description: LINK.reverseDescription }),
        };
        if (Object.keys(change).length === 0) {
            log(`  ${LINK.to}."${LINK.reverse}" (${reverse.id}) is named and described`);
        } else if (!apply) {
            log(`  would ${change.name ? `rename ${LINK.to}."${reverse.name}" to "${LINK.reverse}"` : `describe ${LINK.to}."${reverse.name}"`}`);
            pending++;
        } else {
            await request("PATCH", `/meta/bases/${baseId}/tables/${far.id}/fields/${reverse.id}`, change, { name: reverse.name, description: reverse.description ?? "" });
            log(`  ${change.name ? `renamed ${LINK.to}."${reverse.name}" to "${LINK.reverse}"` : `described ${LINK.to}."${reverse.name}"`} (${reverse.id})`);
            tables = await readTables(baseId);
        }
    }

    // ── the descriptions the field makes incomplete ─────────────────────────
    for (const entry of DESCRIPTIONS) {
        const log_ = byName(tables, TABLE_NAME);
        const target = entry.field === null ? log_ : fieldNamed(log_, entry.field);
        const what = entry.field === null ? `${TABLE_NAME}'s description` : `${TABLE_NAME}."${entry.field}"'s description`;
        if ((target.description ?? "") === entry.description) {
            log(`  ${what} is the one this writes`);
            continue;
        }
        if (!apply) {
            log(`  would write ${what}`);
            pending++;
            continue;
        }
        const path = entry.field === null ? `/meta/bases/${baseId}/tables/${log_.id}` : `/meta/bases/${baseId}/tables/${log_.id}/fields/${target.id}`;
        await request("PATCH", path, { description: entry.description }, target.description ?? "");
        log(`  wrote ${what}`);
    }
    if (pending > 0) return finish(2, "dry run");

    // ── read back ───────────────────────────────────────────────────────────
    tables = await readTables(baseId);
    const after = byName(tables, TABLE_NAME);
    const wrong = [];
    const touched = new Set();
    const undescribed = new Set([after.id]);
    const fault = linkFault(tables);
    if (fault) {
        wrong.push(`${TABLE_NAME}."${LINK.name}" is ${fault}`);
    } else {
        const field = fieldNamed(after, LINK.name);
        const reverse = byName(tables, LINK.to).fields.find((f) => f.id === field.options.inverseLinkFieldId);
        touched.add(field.id).add(reverse.id);
        if ((field.description ?? "") !== LINK.description) wrong.push(`${TABLE_NAME}."${LINK.name}"'s description did not read back as written`);
        if (reverse.name !== LINK.reverse) wrong.push(`${LINK.to}."${reverse.name}" (${reverse.id}) is not named "${LINK.reverse}"`);
        if ((reverse.description ?? "") !== LINK.reverseDescription) wrong.push(`${LINK.to}."${LINK.reverse}"'s description did not read back as written`);
    }
    for (const entry of DESCRIPTIONS) {
        const target = entry.field === null ? after : fieldNamed(after, entry.field);
        if (entry.field !== null) undescribed.add(target.id);
        if ((target.description ?? "") !== entry.description) wrong.push(`${entry.field ?? "the table"}'s description did not read back as written`);
    }
    // Every other fact of the base — ids, names, types, options, descriptions — as it stood before.
    // A link made by this run was not in `before`, so only what stood already is compared.
    const madeNow = new Set([...touched].filter((id) => !before.some((t) => t.fields.some((f) => f.id === id))));
    const stoodBefore = new Set([...touched].filter((id) => !madeNow.has(id)));
    if (shape(tables, touched, undescribed) !== shape(before, stoodBefore, undescribed)) {
        wrong.push("the schema changed beyond this link, its far side and the two descriptions");
    }

    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    const field = fieldNamed(after, LINK.name);
    log(`  ${TABLE_NAME}."${LINK.name}" (${field.id}) -> ${LINK.to}, far side "${LINK.reverse}" (${field.options.inverseLinkFieldId})`);
    log(`  ${DESCRIPTIONS.length} descriptions as written; every other table and field unchanged`);
    if (field.options?.prefersSingleRecordLink !== true) {
        log("");
        log("HAND STEP — the Metadata API refuses prefersSingleRecordLink (airtable-access.md):");
        log(`  ${TABLE_NAME}."${field.name}" (${field.id}) — open the field, turn off "Allow linking to multiple records", save`);
        return finish(2, "1 hand step outstanding");
    }
    log("  link: one record");
    return finish(0, "the base reads as this run leaves it");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
