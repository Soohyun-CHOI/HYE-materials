// Adds `Part Number` to `Materials` (#725) and rewrites the description of `GC Material Codes`, which
// said a GC's number names one material — nothing else.
//
// WHY A PART NUMBER, AND WHY NOW. A GC gives one number to the same product from different makers, and
// the app keeps a material per maker (#629), so a number may stand for several materials since #725 and
// a request to GC picks one of them. What tells them apart on the GC's site is the maker and its part
// number, so the request's list shows both — the maker in the material's line, the part number beside
// it. The base held no part number for a material; the catalog's load (#722) fills this field, no screen
// writes it, and it is no part of the natural key (Category + Size + Maker + Unit), so a material the app
// makes holds none. `Part Number` is the field's name on `Asset Categories` too (#514), and `Part #` the
// screens' word for it on both axes (`docs/notes/naming.md`).
//
// THE DESCRIPTION IT REWRITES. `GC Material Codes`' own, written by `add_gcs_699.mjs` and rewritten by
// `describe_gc_numbers_709.mjs`, says "Within a GC a number names one material and a material holds one
// number"; since #725 only the second half holds. It may hold that text, which this rewrites, or this
// run's; anything else is somebody else's edit, and nothing is written.
//
// WHAT IT CANNOT DO. Nothing: a `singleLineText` and a description are both the Metadata API's to make
// (`docs/notes/airtable-access.md`). It deletes nothing and writes no record.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/add_material_part_number_725-<base>-<at>.jsonl`,
// one line per request with its payload — and for a description, the text it replaces — before it is sent.
//
// AND IT LOOKS AFTERWARDS: every table's name, primary field and description but the one rewritten, and
// every field's id, name, type, options and description, must read as before, the new field apart.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_material_part_number_725.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_material_part_number_725.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_material_part_number_725.mjs   (dry run, live)
//
// No loader flag: this file imports only built-ins and the base's module.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base reads as this run leaves it, 1 something
// failed or a field or a description is not the one this expects, 2 a dry run with something still to
// write.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

let airtable = null;

const SCRIPT = "add_material_part_number_725";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const MATERIALS = "Materials";
const CODES = "GC Material Codes";

/** The field this run makes. */
const FIELD = {
    name: "Part Number",
    type: "singleLineText",
    description:
        "The maker's part number for this material (#725). Shown beside the maker where one GC material # stands for several materials — " +
        "one product from several makers — so the site picks the one it ordered. Not part of the natural key (Category + Size + Maker + " +
        "Unit). Filled by the catalog's load (#722); no screen writes it, so a material the app makes holds none.",
};

/** `GC Material Codes`' description, as #709 left it and as this run writes it. */
const CODES_BEFORE =
    "One GC's number for one material (#699). Within a GC a number names one material and a material holds one number, both held by " +
    "the app. Written when a request to GC first records a number the app does not know — a GC-furnished delivery takes no number since " +
    "#709 — and corrected by the office in Airtable; the rows that used a number keep their own copy of it, so a correction moves none of them.";
const CODES_AFTER =
    "One GC's number for one material (#699). Within a GC a material holds one number, held by the app; a number may stand for several " +
    "materials — the same product from different makers, which the app keeps as separate materials (#725). Written when a request to GC " +
    "records a number for a material that holds none at the GC — a GC-furnished delivery takes no number since #709 — and corrected by " +
    "the office in Airtable; the rows that used a number keep their own copy of it, so a correction moves none of them.";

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

/** Every fact of the schema, with `skip`'s field ids and `undescribed`'s table descriptions left out. */
function shape(tables, skip, undescribed) {
    return JSON.stringify(
        tables.map((t) => ({
            id: t.id,
            name: t.name,
            primaryFieldId: t.primaryFieldId,
            description: undescribed.has(t.id) ? null : t.description ?? "",
            fields: t.fields
                .filter((f) => !skip.has(f.id))
                .map((f) => ({ id: f.id, name: f.name, type: f.type, options: f.options ?? null, description: f.description ?? "" })),
        }))
    );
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
    log("A part number on a material, and a GC's number for several (#725)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const materials = byName(before, MATERIALS);
    const codes = byName(before, CODES);
    const stops = [];
    if (!materials) stops.push(`no ${MATERIALS} table on this base`);
    if (!codes) stops.push(`no ${CODES} table on this base — #699's add_gcs_699.mjs makes it`);
    const standing = fieldNamed(materials, FIELD.name);
    if (standing && (standing.type !== FIELD.type || (standing.description ?? "") !== FIELD.description)) {
        stops.push(`${MATERIALS}."${FIELD.name}" (${standing.id}) stands as a ${standing.type} described otherwise — somebody else's field`);
    }
    if (codes && ![CODES_BEFORE, CODES_AFTER].includes(codes.description ?? "")) {
        stops.push(`${CODES}' description is neither #709's nor this run's — somebody else's edit: ${JSON.stringify(codes.description ?? "")}`);
    }
    if (stops.length > 0) {
        for (const stop of stops) log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a table is not the one this expects");
    }

    // ── the field ───────────────────────────────────────────────────────────
    let pending = 0;
    if (standing) {
        log(`  ${MATERIALS}."${FIELD.name}" (${standing.id}) stands, a ${FIELD.type} described as this writes`);
    } else if (!apply) {
        log(`  would make ${MATERIALS}."${FIELD.name}", a ${FIELD.type}, and describe it`);
        pending++;
    } else {
        const made = await request("POST", `/meta/bases/${baseId}/tables/${materials.id}/fields`, FIELD);
        log(`  made ${MATERIALS}."${FIELD.name}" (${made.id}), a ${made.type}`);
    }

    // ── the description #725 makes false ────────────────────────────────────
    if ((codes.description ?? "") === CODES_AFTER) {
        log(`  ${CODES}' description is the one this writes`);
    } else if (!apply) {
        log(`  would rewrite ${CODES}' description`);
        pending++;
    } else {
        await request("PATCH", `/meta/bases/${baseId}/tables/${codes.id}`, { description: CODES_AFTER }, codes.description ?? "");
        log(`  rewrote ${CODES}' description`);
    }
    if (pending > 0) {
        log("");
        log("DRY RUN — nothing was written.");
        return finish(2, "dry run");
    }

    // ── read back ───────────────────────────────────────────────────────────
    const tables = await readTables(baseId);
    const wrong = [];
    const field = fieldNamed(byName(tables, MATERIALS), FIELD.name);
    if (!field) wrong.push(`${MATERIALS}."${FIELD.name}" is not on the base`);
    else {
        if (field.type !== FIELD.type) wrong.push(`${MATERIALS}."${FIELD.name}" is a ${field.type}`);
        if ((field.description ?? "") !== FIELD.description) wrong.push(`${MATERIALS}."${FIELD.name}"'s description did not read back as written`);
    }
    if ((byName(tables, CODES).description ?? "") !== CODES_AFTER) wrong.push(`${CODES}' description did not read back as written`);
    // Every other fact of the base as it stood before: the new field left out of the read after, and
    // the one rewritten description out of both.
    const skip = new Set(field ? [field.id] : []);
    const undescribed = new Set([codes.id]);
    if (shape(tables, skip, undescribed) !== shape(before, skip, undescribed)) wrong.push("the schema changed beyond the field and the description");

    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    log(`  ${MATERIALS}."${FIELD.name}" (${field.id}), a ${FIELD.type}, described as written`);
    log(`  ${CODES}' description as written; every other table and field unchanged`);
    return finish(0, "the base reads as this run leaves it");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
