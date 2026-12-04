// The schema a request picks every material from the catalog on (#723), made by this script on both
// bases. Re-run safe: each step asks the base first and does only what is still undone, so a second
// run on a finished base writes nothing.
//
// WHAT. The HQ tree retires and the catalog takes the short names:
//
//   Material Categories                     -> Material Categories (HQ tree)   (table, by id)
//   Materials."Category"                    -> "Category (HQ tree)"            (link, by id)
//   Materials."Category Code"               -> "Category Code (HQ tree)"       (lookup, by id)
//   Materials."Category Path"               -> "Category Path (HQ tree)"       (lookup, by id)
//   PR Items."Category"                     -> "Category (HQ tree)"            (link, by id)
//   Material Catalog Categories             -> Material Categories             (table, by id)
//   Materials."Catalog Category"            -> "Category"                      (link, by id)
//
// in that order, since each of the last two takes a name one before it frees. Then it makes
// `PR Items."Material"`, a link to `Materials` — the catalog row a requested item is — and on
// `PO Items` the copies an order freezes beside `Size` and `Maker`: `Material Specification` and
// `Part Number`. Each field it renames or makes is given a description saying what it is now, and
// `PR Items."Maker"` and `PO Items."Maker"` theirs, which named a request's typed maker as theirs.
//
// A RENAME IS A NAME AND A DESCRIPTION AND NOTHING ELSE, so a field keeps its id, its type, its
// options and every row's value, and a formula, lookup or view reaches it by id and follows it
// (`docs/notes/airtable-access.md`). A table or field already wearing its new name is left as it
// is; one wearing a third name, or a new name already taken by another field, stops the run before
// anything is written. A field this makes that already stands is checked for its type and target.
//
// THE RETIRED NAMES ARE DELETED BY HAND AFTER THE DEPLOYMENT, the API deleting no field: the
// order is in `docs/notes/materials.md` under #723, and `Materials."Item Name"`, a lookup through
// the retired link that the materials made before the catalog (77 on the test base) are named by, is converted to
// text before the link goes.
//
// TWO HAND STEPS BEFORE THE DEPLOYMENT, which the re-read reports and exits 2 on until done:
// `PR Items."Material"` set to one record, the API refusing `prefersSingleRecordLink`; and
// `PR Edit Log."Field"` given the choice `Material`, the API changing no select's choices. The
// second is reported and not checked by the re-read alone — it reads the choices.
//
// A LEDGER BEFORE EACH WRITE, to `scripts/import/ledgers/link_items_to_catalog_723-<base>-<instant>.jsonl`:
// each schema request, and what a PATCH replaced. Schema alone, so no record's content is in it. The
// way back from a rename is the same PATCH with the ledger's `before`; a made field is deleted by
// hand.
//
// AND IT LOOKS AFTERWARDS: the whole schema is compared against the read before, every table and
// field but those this run names or makes held to its id, name, type, options and description.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/link_items_to_catalog_723.mjs            (dry run)
//   node --env-file=.env.local scripts/import/ran/link_items_to_catalog_723.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/link_items_to_catalog_723.mjs --apply
//
// No loader flag: this file imports only built-ins and modules whose extension they spell.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base holds everything as specified, 1 something
// failed, was refused or is not as specified, 2 a dry run with something to do, or a hand step due.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";
import { createRequestPace } from "../../../lib/airtablePace.js";

const SCRIPT = "link_items_to_catalog_723";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const RETIRED = "After the deployment of #723, which stopped reading it, it is deleted by hand (docs/notes/materials.md)";

/** The two tables renamed, each told by the primary it has, since their names trade places. */
const TABLE_RENAMES = [
    {
        from: "Material Categories",
        to: "Material Categories (HQ tree)",
        primary: "Category Label",
        description:
            "HQ's four-level material category tree, one row per path (#354), retired by #723: no request, material or screen picks from it " +
            `since, every material being picked from the catalog (Material Categories). ${RETIRED}. ` +
            "Material Categories until #723.",
    },
    {
        from: "Material Catalog Categories",
        to: "Material Categories",
        primary: "Category Name",
        description:
            "The materials catalog's categories (#722): one row per category, its name and its three-letter code, the code every Material ID " +
            "filed under it carries (HYE-MAT-{code}-{five digits}). Loaded from Soo's catalog by " +
            "scripts/import/ran/load_material_catalog_722.mjs. A name or a code here is never changed once loaded. A request's material is " +
            "picked under one (#723). Material Catalog Categories until #723.",
    },
];

/**
 * The fields renamed, in order; `table` is the name the table holds once `TABLE_RENAMES` is done,
 * and `link` the table a link reaches by then.
 */
const FIELD_RENAMES = [
    {
        table: "Materials",
        from: "Category",
        to: "Category (HQ tree)",
        type: "multipleRecordLinks",
        link: "Material Categories (HQ tree)",
        description:
            `The HQ tree's path a material the app made was filed under (#356), retired by #723: nothing reads it since. ${RETIRED}, ` +
            "once Item Name, a lookup through it, is text. Category until #723.",
    },
    {
        table: "Materials",
        from: "Category Code",
        to: "Category Code (HQ tree)",
        type: "multipleLookupValues",
        description: `The HQ tree's leaf code, looked up through Category (HQ tree) (#356), retired by #723: nothing reads it since. ${RETIRED}. Category Code until #723.`,
    },
    {
        table: "Materials",
        from: "Category Path",
        to: "Category Path (HQ tree)",
        type: "multipleLookupValues",
        description: `The HQ tree's path, looked up through Category (HQ tree) (#416), retired by #723: nothing reads it since. ${RETIRED}. Category Path until #723.`,
    },
    {
        table: "PR Items",
        from: "Category",
        to: "Category (HQ tree)",
        type: "multipleRecordLinks",
        link: "Material Categories (HQ tree)",
        description:
            `The HQ tree's path a requested item was picked as (#355), retired by #723: an item names its material (Material) since, and nothing reads this. ` +
            `${RETIRED}. Category until #723.`,
    },
    {
        table: "Materials",
        from: "Catalog Category",
        to: "Category",
        type: "multipleRecordLinks",
        link: "Material Categories",
        description:
            "The materials catalog's category this material is filed under (#722): one row of Material Categories, one record. Empty on a " +
            "material the app made before #723, which no screen offers to pick. Catalog Category until #723.",
    },
];

/** The fields made, each on the table its name says. */
const FIELDS_MADE = [
    {
        table: "PR Items",
        name: "Material",
        type: "multipleRecordLinks",
        link: "Materials",
        description:
            "The catalog's material this requested item is (#723): one row of Materials holding a Material ID, picked on the request's form, " +
            "and one record, set by hand since the API refuses to. Item Name and Unit are its copies, written as it is picked. Empty on an item " +
            "requested before #723, which names its material by its copies alone.",
        farSide: { name: "PR Items", description: "The requested items naming this material (#723): their Material, written from PR Items." },
    },
    {
        table: "PO Items",
        name: "Material Specification",
        type: "singleLineText",
        description:
            "The material's specification as it stood when the order was generated (#723): a copy of its Material's Material Specification, " +
            "frozen with the order and printed in the order document's Item column after Item Name. Empty where the material gives none, and " +
            "on an item ordered before #723.",
    },
    {
        table: "PO Items",
        name: "Part Number",
        type: "singleLineText",
        description:
            "The material's part number as it stood when the order was generated (#723): a copy of its Material's Part Number, frozen with the " +
            "order and printed in the order document's own column. Empty where the material gives none, and on an item ordered before #723.",
    },
];

/** Fields whose description alone is written: they named a request's typed maker as their source. */
const DESCRIBED = [
    {
        table: "PR Items",
        name: "Maker",
        type: "singleLineText",
        description:
            "Who makes the item, as the request typed it beside Size (#629) until #723. An item requested since names its Material, whose " +
            "name — maker included — is its Item Name, so this is empty on it; on an earlier item it is that item's copy, and part of its " +
            "line on every screen.",
    },
    {
        table: "PO Items",
        name: "Maker",
        type: "singleLineText",
        description:
            "The maker as it stood when the order was generated, frozen and never changed after (#629): since #723 a copy of the Material's " +
            "Maker Name, and before it of the requested item's Maker. Printed in the order document's MAKER column, beside SIZE " +
            "(lib/poPdf.js). Blank where none was named. Invoice Items and Delivery Items copy it from here.",
    },
];

/** The hand step on `PR Edit Log`, reported until the choice stands. */
const EDIT_LOG = { table: "PR Edit Log", field: "Field", choice: "Material" };

let airtable = null;
let calls = 0;
let ledger = null;
const pace = createRequestPace();

function log(line = "") {
    console.log(line);
}

function ledgerLine(entry) {
    if (!ledger) {
        mkdirSync(LEDGER_DIR, { recursive: true });
        const at = new Date().toISOString();
        ledger = join(LEDGER_DIR, `${SCRIPT}-${airtable.live ? "live" : "test"}-${at.replace(/[:.]/g, "-")}.jsonl`);
        log(`  ledger: ${ledger}`);
    }
    appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n");
}

/** One request, paced to five a second, and once more after Airtable's thirty seconds on a 429. */
async function request(method, path, body) {
    for (let attempt = 0; ; attempt++) {
        await pace();
        calls++;
        const res = await fetch(`${API_ROOT}${path}`, {
            method,
            headers: { Authorization: `Bearer ${airtable.apiKey}`, "Content-Type": "application/json" },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        const text = await res.text();
        if (res.status === 429 && attempt < 2) {
            log(`  429 — waiting thirty seconds`);
            await new Promise((resolve) => setTimeout(resolve, 30_000));
            continue;
        }
        if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
        return text === "" ? null : JSON.parse(text);
    }
}

/** A schema write, its ledger line first; the base is named by the file's name, not the path (#534). */
async function schemaWrite(method, path, body, before = undefined) {
    ledgerLine({ kind: "schema", method, path: path.replace(airtable.baseId, "{baseId}"), body, ...(before === undefined ? {} : { before }) });
    return request(method, path, body);
}

const readTables = async () => (await request("GET", `/meta/bases/${airtable.baseId}/tables`)).tables;
const fieldNamed = (table, name) => table?.fields.find((f) => f.name === name) ?? null;
const primaryOf = (table) => table.fields.find((f) => f.id === table.primaryFieldId);

/** The table a rename names, under either name, told by its primary; or a reason it is not the one. */
function renamedTable(tables, spec) {
    const found = tables.filter((t) => (t.name === spec.from || t.name === spec.to) && primaryOf(t).name === spec.primary);
    if (found.length !== 1) return { problem: `${found.length} table(s) named "${spec.from}" or "${spec.to}" with the primary "${spec.primary}"` };
    return { table: found[0] };
}

/** The table a field rename's table name means once the table renames are done, by id. */
function tableFor(tables, ids, name) {
    return tables.find((t) => t.id === (ids.get(name) ?? tables.find((x) => x.name === name)?.id)) ?? null;
}

/** Every fact of the schema, with the tables and fields this run writes read as `written` gives them. */
function shape(tables, written) {
    return JSON.stringify(
        tables.map((t) => ({
            id: t.id,
            name: written.get(t.id)?.name ?? t.name,
            primaryFieldId: t.primaryFieldId,
            description: written.get(t.id)?.description ?? t.description ?? "",
            fields: t.fields
                .filter((f) => !written.get(f.id)?.made)
                .map((f) => ({
                    id: f.id,
                    name: written.get(f.id)?.name ?? f.name,
                    type: f.type,
                    options: f.options ?? null,
                    description: written.get(f.id)?.description ?? f.description ?? "",
                })),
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
    log("Every material picked from the catalog: the HQ tree's names retire, items link a material (#723)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables();
    let tables = before;
    let pending = 0;
    // What this run writes, by table or field id: the name and description it leaves, or `made`.
    const written = new Map();

    // ── checks, before anything is written ──────────────────────────────────
    const ids = new Map();
    for (const spec of TABLE_RENAMES) {
        const { table, problem } = renamedTable(tables, spec);
        if (problem) {
            log(`  STOPPED: ${problem}`);
            return finish(1, "a table is not the one this expects");
        }
        ids.set(spec.to, table.id);
    }
    // The HQ tree's table is found before the catalog's takes its name, so its id stands for the
    // retired name from the start; and the catalog's for the short one.
    const fieldPlans = [];
    for (const spec of FIELD_RENAMES) {
        const table = tableFor(tables, ids, spec.table);
        const fromField = fieldNamed(table, spec.from);
        const toField = fieldNamed(table, spec.to);
        // A field wearing its new name is the one this renames when it is the type and reaches the
        // table it should; `Category` on Materials is both the HQ link's old name and the catalog
        // link's new one, so it is told by the table it reaches.
        const reaches = (f) => !spec.link || f.options?.linkedTableId === ids.get(spec.link);
        const done = toField && toField.type === spec.type && reaches(toField) ? toField : null;
        const todo = fromField && fromField.type === spec.type && reaches(fromField) ? fromField : null;
        if (!done && !todo) {
            log(`  STOPPED: ${spec.table} holds no ${spec.type} "${spec.from}" or "${spec.to}"${spec.link ? ` reaching ${spec.link}` : ""}`);
            return finish(1, "a field is not the one this expects");
        }
        fieldPlans.push({ spec, table, field: done ?? todo, renamed: Boolean(done) });
    }
    // A new name another field holds stops the run, unless an earlier rename frees it.
    for (const plan of fieldPlans) {
        if (plan.renamed) continue;
        const taken = fieldNamed(plan.table, plan.spec.to);
        const freed = taken && fieldPlans.some((other) => other.field.id === taken.id && other.spec.to !== plan.spec.to);
        if (taken && !freed) {
            log(`  STOPPED: ${plan.spec.table}."${plan.spec.to}" is already another field, ${taken.id}`);
            return finish(1, "a name is taken");
        }
    }
    for (const spec of [...FIELDS_MADE, ...DESCRIBED]) {
        const table = tables.find((t) => t.name === spec.table);
        const live = fieldNamed(table, spec.name);
        if (!live) {
            if (DESCRIBED.includes(spec)) {
                log(`  STOPPED: ${spec.table} holds no ${spec.name}`);
                return finish(1, "a field is not the one this expects");
            }
            continue;
        }
        const target = spec.link ? tables.find((t) => t.name === spec.link)?.id : null;
        if (live.type !== spec.type || (spec.link && live.options?.linkedTableId !== target)) {
            log(`  STOPPED: ${spec.table}."${spec.name}" is a ${live.type}${live.options?.linkedTableId ? ` to ${live.options.linkedTableId}` : ""}, not the field this makes`);
            return finish(1, "a field is not the one this expects");
        }
    }

    // ── 1. the tables ───────────────────────────────────────────────────────
    log("");
    log("── tables ──");
    for (const spec of TABLE_RENAMES) {
        const table = tables.find((t) => t.id === ids.get(spec.to));
        written.set(table.id, { name: spec.to, description: spec.description });
        if (table.name === spec.to && (table.description ?? "") === spec.description) {
            log(`  ${spec.to} (${table.id}) stands`);
            continue;
        }
        pending++;
        const body = { name: spec.to, description: spec.description };
        if (!apply) log(`  would name ${table.id} "${spec.to}" (now "${table.name}") and describe it`);
        else {
            await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${table.id}`, body, { name: table.name, description: table.description ?? "" });
            log(`  named ${table.id} "${spec.to}" and described it`);
        }
    }

    // ── 2. the fields renamed ───────────────────────────────────────────────
    log("");
    log("── fields renamed ──");
    for (const { spec, table, field } of fieldPlans) {
        written.set(field.id, { name: spec.to, description: spec.description });
        if (field.name === spec.to && (field.description ?? "") === spec.description) {
            log(`  ${spec.table}."${spec.to}" (${field.id}) stands`);
            continue;
        }
        pending++;
        const body = { name: spec.to, description: spec.description };
        if (!apply) log(`  would name ${spec.table}.${field.id} "${spec.to}" (now "${field.name}") and describe it`);
        else {
            await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${table.id}/fields/${field.id}`, body, { name: field.name, description: field.description ?? "" });
            log(`  named ${spec.table}.${field.id} "${spec.to}" and described it`);
        }
    }

    // ── 3. the fields made ──────────────────────────────────────────────────
    log("");
    log("── fields made ──");
    if (apply) tables = await readTables();
    for (const spec of FIELDS_MADE) {
        const table = tables.find((t) => t.name === spec.table);
        let live = fieldNamed(table, spec.name);
        if (!live) {
            pending++;
            const target = spec.link ? tables.find((t) => t.name === spec.link) : null;
            const body = spec.link
                ? { name: spec.name, type: spec.type, options: { linkedTableId: target.id }, description: spec.description }
                : { name: spec.name, type: spec.type, description: spec.description };
            if (!apply) {
                log(`  would make ${spec.table}."${spec.name}", a ${spec.link ? `link to ${spec.link}` : spec.type}`);
                continue;
            }
            live = await schemaWrite("POST", `/meta/bases/${baseId}/tables/${table.id}/fields`, body);
            log(`  made ${spec.table}."${spec.name}" (${live.id}), a ${live.type}`);
            tables = await readTables();
            live = fieldNamed(tables.find((t) => t.name === spec.table), spec.name);
        } else if ((live.description ?? "") !== spec.description) {
            pending++;
            if (!apply) log(`  would describe ${spec.table}."${spec.name}"`);
            else {
                await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${table.id}/fields/${live.id}`, { description: spec.description }, { description: live.description ?? "" });
                log(`  described ${spec.table}."${spec.name}"`);
            }
        } else log(`  ${spec.table}."${spec.name}" (${live.id}) stands`);
        written.set(live.id, { made: true });
        if (!spec.farSide) continue;
        const farTable = tables.find((t) => t.name === spec.link);
        const far = farTable.fields.find((f) => f.id === live.options?.inverseLinkFieldId);
        if (!far) continue;
        written.set(far.id, { made: true });
        if (far.name === spec.farSide.name && (far.description ?? "") === spec.farSide.description) continue;
        if (fieldNamed(farTable, spec.farSide.name) && far.name !== spec.farSide.name) {
            log(`  STOPPED: ${spec.link}."${spec.farSide.name}" is already another field`);
            return finish(1, "a name is taken");
        }
        pending++;
        if (!apply) log(`  would name ${spec.link}' far side "${spec.farSide.name}" and describe it`);
        else {
            await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${farTable.id}/fields/${far.id}`, spec.farSide, { name: far.name, description: far.description ?? "" });
            log(`  named ${spec.link}' far side "${spec.farSide.name}" and described it`);
        }
    }

    // ── 4. descriptions ─────────────────────────────────────────────────────
    for (const spec of DESCRIBED) {
        const table = tables.find((t) => t.name === spec.table);
        const live = fieldNamed(table, spec.name);
        written.set(live.id, { name: live.name, description: spec.description });
        if ((live.description ?? "") === spec.description) continue;
        pending++;
        if (!apply) log(`  would describe ${spec.table}."${spec.name}"`);
        else {
            await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${table.id}/fields/${live.id}`, { description: spec.description }, { description: live.description ?? "" });
            log(`  described ${spec.table}."${spec.name}"`);
        }
    }

    if (!apply && pending > 0) {
        log("");
        log("DRY RUN — nothing was written.");
        return finish(2, "dry run");
    }

    // ── read back ───────────────────────────────────────────────────────────
    log("");
    log("re-read from the base:");
    const after = await readTables();
    const problems = [];
    // Everything this run does not name stands as it was read before it.
    const madeIds = new Set([...written].filter(([, w]) => w.made).map(([id]) => id));
    const untouched = (list) =>
        JSON.parse(shape(list, new Map()))
            .map((t) => ({ ...t, fields: t.fields.filter((f) => !written.has(f.id) && !madeIds.has(f.id)), ...(written.has(t.id) ? { name: "", description: "" } : {}) }));
    const was = untouched(before);
    const now = untouched(after);
    // A link made gives its far side to the table it reaches, so the far side is left out of both,
    // and a table's own options for any link through it stand.
    if (JSON.stringify(was) !== JSON.stringify(now)) problems.push("a table or field this run does not name changed");
    for (const spec of TABLE_RENAMES) {
        const t = after.find((x) => x.id === ids.get(spec.to));
        if (t?.name !== spec.to || (t.description ?? "") !== spec.description) problems.push(`table ${ids.get(spec.to)} is not "${spec.to}" as described`);
    }
    for (const { spec, field } of fieldPlans) {
        const f = after.flatMap((t) => t.fields).find((x) => x.id === field.id);
        if (f?.name !== spec.to || (f.description ?? "") !== spec.description) problems.push(`${spec.table}.${field.id} is not "${spec.to}" as described`);
    }
    const hand = [];
    for (const spec of FIELDS_MADE) {
        const f = fieldNamed(after.find((t) => t.name === spec.table), spec.name);
        if (!f) problems.push(`${spec.table}."${spec.name}" is missing`);
        else if ((f.description ?? "") !== spec.description) problems.push(`${spec.table}."${spec.name}"'s description is not the one this writes`);
        else if (spec.link && f.options?.prefersSingleRecordLink !== true)
            hand.push(`in Airtable, ${spec.table} → ${spec.name} → turn off "Allow linking to multiple records".`);
    }
    const editLogField = fieldNamed(after.find((t) => t.name === EDIT_LOG.table), EDIT_LOG.field);
    if (!editLogField?.options?.choices?.some((c) => c.name === EDIT_LOG.choice))
        hand.push(`in Airtable, ${EDIT_LOG.table} → ${EDIT_LOG.field} → add the option "${EDIT_LOG.choice}" (first in the list).`);
    for (const spec of TABLE_RENAMES) log(`  ${spec.to}: ${ids.get(spec.to)}`);
    for (const { spec, field } of fieldPlans) log(`  ${spec.table}."${spec.to}": ${field.id}`);
    for (const spec of FIELDS_MADE) log(`  ${spec.table}."${spec.name}": ${fieldNamed(after.find((t) => t.name === spec.table), spec.name)?.id ?? "missing"}`);
    if (problems.length > 0) {
        for (const p of problems) log(`  WRONG: ${p}`);
        return finish(1, `${problems.length} problem(s)`);
    }
    if (hand.length > 0) {
        for (const h of hand) log(`  HAND STEP: ${h}`);
        return finish(2, "a hand step is due — re-run after it");
    }
    return finish(0, "the base holds the schema as specified");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
