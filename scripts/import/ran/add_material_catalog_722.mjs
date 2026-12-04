// The schema the materials catalog loads into (#722), made by this script on both bases:
// `Material Catalog Categories`, and on `Materials` the fields a catalog row holds that a material
// the app makes does not — `Material ID`, `Catalog Category`, `Description`, `Material
// Specification`, `Interchange Group` and `Material Name`. Re-run safe: each step asks the base
// first and does only what is still undone, so a second run on a finished base writes nothing. The
// rows are `load_material_catalog_722.mjs`'s, which reads Soo's file and runs after this.
//
// NOT TO BE RUN AGAIN SINCE #723, which renamed the table `Material Categories` and the link
// `Category` — the names `lib/materialCatalog.js` holds now and this reads — and rewrote their
// descriptions: a run would describe them back as #722 did. `link_items_to_catalog_723.mjs` holds
// the base's state since.
//
// A CATALOG ROW IS A ROW WITH A `Material ID`. The app has made materials from the HQ tree since #356,
// keyed by `Category` + `Size` + `Maker` + `Unit`, and none of them holds an ID; every catalog row
// holds one and no `Category`. `Size`, `Part Number` (#725), `Maker` (#714) and `Unit` are the fields
// both kinds share, made before this. `lib/materialCatalog.js` holds the fields' names and the name's
// rule; `lib/airtable/materials.js` says how a reader tells the two kinds apart.
//
// THE NAME IS A FORMULA, AND THE API CREATES NONE (`docs/notes/airtable-access.md`). So `Material Name`
// is made as text, converted to a formula by hand — any expression; this run replaces it — and its
// expression PATCHed on the run after, `lib/materialCatalog.js:MATERIAL_NAME_FORMULA`, compared by
// field name since the API renders some formulas by field id. Only then does `Material Label`, the
// primary, take it: its expression is wrapped `IF({Material ID}, {Material Name}, …)`, so a catalog
// row, which has no `Item Name` to lead its label, is labeled by its name, and every other row's label
// is the expression it had — which the run reads back before and after the PATCH and holds to.
//
// `Catalog Category` TAKES ONE RECORD BY HAND, the API refusing `prefersSingleRecordLink` on create
// (`docs/notes/airtable-access.md`); the load writes one. Both hand steps are reported by the re-read,
// and the run exits 2 until they are done.
//
// A LEDGER BEFORE EACH WRITE, to `scripts/import/ledgers/add_material_catalog_722-<base>-<instant>.jsonl`:
// each schema request, and what a PATCH replaced. Schema alone, so no record's content is in it. There
// is no `--revert`: a field and a table are deleted by hand, and a formula's way back is the ledger's
// `before`.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_material_catalog_722.mjs            (dry run)
//   node --env-file=.env.local scripts/import/ran/add_material_catalog_722.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_material_catalog_722.mjs --apply
//
// No loader flag: this file imports only built-ins and modules whose extension they spell.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write, data.records:read.
//
// Exit codes, per docs/notes/verification.md: 0 the base holds everything as specified, 1 something
// failed, was refused or is not as specified, 2 a dry run with something to do, or a hand step due.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";
import { createRequestPace } from "../../../lib/airtablePace.js";
import {
    CATALOG_CATEGORIES_TABLE,
    CATALOG_CATEGORY_FIELDS,
    MATERIAL_CATALOG_FIELDS,
    MATERIAL_NAME_FIELD,
    MATERIAL_NAME_FORMULA,
} from "../../../lib/materialCatalog.js";

const SCRIPT = "add_material_catalog_722";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const MATERIALS = "Materials";
const LABEL_FIELD = "Material Label";
const F = MATERIAL_CATALOG_FIELDS;

/** What a catalog row's label is, ahead of the expression every other row keeps. */
const LABEL_HEAD = `IF({${F.materialId}}, {${MATERIAL_NAME_FIELD}}, `;

const CATEGORIES_TABLE = {
    name: CATALOG_CATEGORIES_TABLE,
    description:
        "The materials catalog's categories (#722): one row per category, its name and its three-letter code, the code every Material ID " +
        "filed under it carries (HYE-MAT-{code}-{five digits}). Loaded from Soo's catalog by " +
        "scripts/import/ran/load_material_catalog_722.mjs. A name or a code here is never changed once loaded; plain names for a reader " +
        "are #723's.",
    fields: [
        {
            name: CATALOG_CATEGORY_FIELDS.name,
            type: "singleLineText",
            description: "The category's name as the catalog writes it — Valves, Pipe Fittings (#722).",
        },
        {
            name: CATALOG_CATEGORY_FIELDS.code,
            type: "singleLineText",
            description: "The category's three-letter code (#722), the one in each Material ID filed under it — VLV, FTG. Never changed once loaded.",
        },
    ],
};

/** The far side of `Catalog Category` on the categories table. */
const FAR_SIDE = { name: MATERIALS, description: "The materials filed under this category (#722): their Catalog Category, written from Materials." };

/** The fields a catalog row holds on `Materials`, in the order the catalog says them; `Material Name` last, made as text. */
const FIELDS = [
    {
        name: F.materialId,
        type: "singleLineText",
        description:
            "The materials catalog's ID for this material (#722), HYE-MAT-{category code}-{five digits}: loaded from Soo's catalog, and never " +
            "changed or given to another material once loaded. Empty on a material the app made from a request, which is how the two kinds " +
            "are told apart. Minting the next one is #724's.",
    },
    {
        name: F.category,
        type: "multipleRecordLinks",
        link: true,
        description:
            "The materials catalog's category this material is filed under (#722): one row of Material Catalog Categories, set to one record by " +
            "hand since the API refuses to. Empty on a material the app made, which is filed under Category, the HQ tree; which of the two a " +
            "request picks from is #723's.",
    },
    {
        name: F.description,
        type: "singleLineText",
        description:
            "What the material is, in the catalog's words (#722) — Ball Valve, 90 Elbow — and the first part of Material Name. Empty on a " +
            "material the app made.",
    },
    {
        name: F.specification,
        type: "singleLineText",
        description:
            "The material's grade or standard as the catalog writes it (#722), and the part of Material Name after the first comma. Empty where " +
            "the catalog gives none, and on a material the app made.",
    },
    {
        name: F.interchangeGroup,
        type: "singleLineText",
        description:
            "The catalog's group of materials that stand in for one another (#722), IG- and four digits: every material in one group is one " +
            "description, size and specification from different makers. Kept for #711, which reads it; nothing reads it yet. Never changed " +
            "once loaded.",
    },
    {
        name: MATERIAL_NAME_FIELD,
        type: "formula",
        createdAs: "singleLineText",
        description:
            "The material's name (#722): {Description} {Size}, {Material Specification}, {Maker Name} ({Part Number}), a part left out with the " +
            "separator before it — the catalog's own rule — and what a screen names a catalog row by. Empty on a row with no Material ID. A " +
            "formula generated by lib/materialCatalog.js and PATCHed by scripts/import/ran/add_material_catalog_722.mjs; edit it there.",
    },
];

const LABEL_DESCRIPTION =
    "The row's label, the primary: a catalog row's Material Name (#722), and on a material the app made " +
    "{Item Name}_{Size}_{Maker Name}_{Unit} (#629), a blank part left out with its underscore. A formula; a label is no key, and nothing " +
    "the app writes reads it.";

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
const tableNamed = (tables, name) => tables.find((t) => t.name === name) ?? null;
const fieldNamed = (table, name) => table?.fields.find((f) => f.name === name) ?? null;

/** A formula with every field it names by id put back to the field's name, as the API renders either. */
function byName(table, formula) {
    const names = new Map(table.fields.map((f) => [f.id, f.name]));
    return String(formula ?? "").replace(/\{(fld[A-Za-z0-9]{14})\}/g, (whole, id) => (names.has(id) ? `{${names.get(id)}}` : whole));
}

/** Every row's label, by id, a hundred to a request. */
async function readLabels(tableId) {
    const labels = new Map();
    let offset;
    do {
        const query = new URLSearchParams({ pageSize: "100" });
        query.append("fields[]", LABEL_FIELD);
        if (offset) query.set("offset", offset);
        const page = await request("GET", `/${airtable.baseId}/${tableId}?${query}`);
        for (const r of page.records) labels.set(r.id, r.fields[LABEL_FIELD] ?? "");
        offset = page.offset;
    } while (offset);
    return labels;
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
    log("The materials catalog's schema: its categories, and a catalog row's fields on Materials (#722)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    let tables = await readTables();
    let pending = 0;
    const hand = [];

    // ── 0. the categories table ─────────────────────────────────────────────
    let categories = tableNamed(tables, CATALOG_CATEGORIES_TABLE);
    if (categories) {
        const primary = categories.fields.find((f) => f.id === categories.primaryFieldId);
        if (primary.name !== CATALOG_CATEGORY_FIELDS.name || primary.type !== "singleLineText") {
            log(`  STOPPED: ${CATALOG_CATEGORIES_TABLE} stands with a primary ${JSON.stringify(primary.name)} (${primary.type}) — somebody else's table`);
            return finish(1, "a table is not the one this expects");
        }
        log(`  ${CATALOG_CATEGORIES_TABLE} (${categories.id}) stands`);
        for (const spec of CATEGORIES_TABLE.fields) {
            const live = fieldNamed(categories, spec.name);
            if (!live) {
                log(`  STOPPED: ${CATALOG_CATEGORIES_TABLE} holds no ${spec.name}`);
                return finish(1, "a table is not the one this expects");
            }
            if ((live.description ?? "") === spec.description) continue;
            pending++;
            if (!apply) log(`  would describe ${CATALOG_CATEGORIES_TABLE}.${spec.name}`);
            else {
                await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${categories.id}/fields/${live.id}`, { description: spec.description }, { description: live.description ?? "" });
                log(`  described ${CATALOG_CATEGORIES_TABLE}.${spec.name}`);
            }
        }
        if ((categories.description ?? "") !== CATEGORIES_TABLE.description) {
            pending++;
            if (!apply) log(`  would describe ${CATALOG_CATEGORIES_TABLE}`);
            else {
                await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${categories.id}`, { description: CATEGORIES_TABLE.description }, { description: categories.description ?? "" });
                log(`  described ${CATALOG_CATEGORIES_TABLE}`);
            }
        }
    } else if (!apply) {
        log(`  would make ${CATALOG_CATEGORIES_TABLE}: ${CATEGORIES_TABLE.fields.map((f) => f.name).join(", ")}`);
        pending++;
    } else {
        categories = await schemaWrite("POST", `/meta/bases/${baseId}/tables`, CATEGORIES_TABLE);
        log(`  made ${CATALOG_CATEGORIES_TABLE} (${categories.id})`);
        tables = await readTables();
        categories = tableNamed(tables, CATALOG_CATEGORIES_TABLE);
    }

    // ── 1. a catalog row's fields on Materials ──────────────────────────────
    log("");
    log(`── ${MATERIALS} ──`);
    let materials = tableNamed(tables, MATERIALS);
    for (const spec of FIELDS) {
        const live = fieldNamed(materials, spec.name);
        if (live) {
            const fits = spec.link
                ? live.type === "multipleRecordLinks" && live.options?.linkedTableId === categories?.id
                : live.type === spec.type || live.type === spec.createdAs;
            if (!fits) {
                log(`  STOPPED: ${MATERIALS}."${spec.name}" is a ${live.type}${live.options?.linkedTableId ? ` to ${live.options.linkedTableId}` : ""}, not the field this makes`);
                return finish(1, "a field is not the one this expects");
            }
            log(`  ${spec.name} (${live.id}) is a ${live.type}`);
            continue;
        }
        pending++;
        const body = spec.link
            ? { name: spec.name, type: "multipleRecordLinks", options: { linkedTableId: categories?.id }, description: spec.description }
            : { name: spec.name, type: spec.createdAs ?? spec.type, description: spec.description };
        if (!apply) {
            log(`  would make ${spec.name}, a ${spec.link ? `link to ${CATALOG_CATEGORIES_TABLE}` : body.type}`);
            continue;
        }
        const made = await schemaWrite("POST", `/meta/bases/${baseId}/tables/${materials.id}/fields`, body);
        log(`  made ${spec.name} (${made.id}), a ${made.type}`);
    }
    if (apply) {
        tables = await readTables();
        materials = tableNamed(tables, MATERIALS);
        categories = tableNamed(tables, CATALOG_CATEGORIES_TABLE);
    }

    // The link's far side, named and described on the categories table.
    const link = fieldNamed(materials, F.category);
    if (link && categories) {
        const far = categories.fields.find((f) => f.id === link.options?.inverseLinkFieldId);
        if (far && (far.name !== FAR_SIDE.name || (far.description ?? "") !== FAR_SIDE.description)) {
            pending++;
            if (!apply) log(`  would name ${CATALOG_CATEGORIES_TABLE}' far side ${FAR_SIDE.name} and describe it`);
            else {
                await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${categories.id}/fields/${far.id}`, FAR_SIDE, { name: far.name, description: far.description ?? "" });
                log(`  named ${CATALOG_CATEGORIES_TABLE}' far side ${FAR_SIDE.name} and described it`);
            }
        }
        if (link.options?.prefersSingleRecordLink !== true) hand.push(`in Airtable, ${MATERIALS} → ${F.category} → turn off "Allow linking to multiple records".`);
    }

    // Descriptions are synced, not only set on create: the base's copy is the one somebody reads
    // while typing into the cell.
    for (const spec of FIELDS) {
        const live = fieldNamed(materials, spec.name);
        if (!live || (live.description ?? "") === spec.description) continue;
        pending++;
        if (!apply) log(`  would describe ${spec.name}`);
        else {
            await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${materials.id}/fields/${live.id}`, { description: spec.description }, { description: live.description ?? "" });
            log(`  described ${spec.name}`);
        }
    }

    // ── 2. the name's expression ────────────────────────────────────────────
    const name = fieldNamed(materials, MATERIAL_NAME_FIELD);
    let named = false;
    if (!name) log(`  ${MATERIAL_NAME_FIELD}'s expression waits for the field`);
    else if (name.type !== "formula") {
        hand.push(`in Airtable, ${MATERIALS} → ${MATERIAL_NAME_FIELD} → change its type to Formula, any expression (this run's next pass PATCHes it).`);
        log(`  ${MATERIAL_NAME_FIELD} is still a ${name.type}: its expression waits for the hand step`);
    } else if (byName(materials, name.options?.formula) === MATERIAL_NAME_FORMULA) {
        named = true;
        log(`  ${MATERIAL_NAME_FIELD}'s expression is MATERIAL_NAME_FORMULA`);
    } else if (!apply) {
        pending++;
        log(`  would PATCH ${MATERIAL_NAME_FIELD}'s expression to MATERIAL_NAME_FORMULA`);
    } else {
        await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${materials.id}/fields/${name.id}`, { options: { formula: MATERIAL_NAME_FORMULA } }, name.options?.formula ?? "");
        named = true;
        log(`  PATCHed ${MATERIAL_NAME_FIELD}'s expression to MATERIAL_NAME_FORMULA`);
        tables = await readTables();
        materials = tableNamed(tables, MATERIALS);
    }

    // ── 3. the label, once the name it reads is the formula ─────────────────
    const label = materials.fields.find((f) => f.id === materials.primaryFieldId);
    if (label.name !== LABEL_FIELD || label.type !== "formula") {
        log(`  STOPPED: ${MATERIALS}' primary is ${JSON.stringify(label.name)} (${label.type}), not the ${LABEL_FIELD} formula`);
        return finish(1, "a field is not the one this expects");
    }
    const now = byName(materials, label.options?.formula);
    if (now.startsWith(LABEL_HEAD)) log(`  ${LABEL_FIELD} labels a catalog row by its name`);
    else if (!named) log(`  ${LABEL_FIELD} waits for ${MATERIAL_NAME_FIELD}'s expression`);
    else if (!apply) {
        pending++;
        log(`  would wrap ${LABEL_FIELD}'s expression: ${LABEL_HEAD}…)`);
    } else {
        const before = await readLabels(materials.id);
        const ids = new Set();
        let offset;
        do {
            const query = new URLSearchParams({ pageSize: "100", filterByFormula: `NOT({${F.materialId}} = "")` });
            query.append("fields[]", F.materialId);
            if (offset) query.set("offset", offset);
            const page = await request("GET", `/${baseId}/${materials.id}?${query}`);
            for (const r of page.records) ids.add(r.id);
            offset = page.offset;
        } while (offset);
        await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${materials.id}/fields/${label.id}`, { options: { formula: `${LABEL_HEAD}${now})` } }, label.options?.formula ?? "");
        const after = await readLabels(materials.id);
        const moved = [...before].filter(([id, value]) => !ids.has(id) && after.get(id) !== value);
        log(`  wrapped ${LABEL_FIELD}'s expression; ${ids.size} catalog row(s) take their name, ${moved.length} other label(s) moved`);
        if (moved.length > 0) {
            for (const [id, value] of moved) log(`  WRONG: ${id} read ${JSON.stringify(value)} and reads ${JSON.stringify(after.get(id))}`);
            return finish(1, "a label moved that is no catalog row's — PATCH the ledger's formula back");
        }
    }
    if ((label.description ?? "") !== LABEL_DESCRIPTION) {
        pending++;
        if (!apply) log(`  would describe ${LABEL_FIELD}`);
        else {
            await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${materials.id}/fields/${label.id}`, { description: LABEL_DESCRIPTION }, { description: label.description ?? "" });
            log(`  described ${LABEL_FIELD}`);
        }
    }

    if (!apply && pending > 0) {
        log("");
        for (const h of hand) log(`  HAND STEP: ${h}`);
        log("DRY RUN — nothing was written.");
        return finish(2, "dry run");
    }

    // ── read back ───────────────────────────────────────────────────────────
    log("");
    log("re-read from the base:");
    tables = await readTables();
    materials = tableNamed(tables, MATERIALS);
    categories = tableNamed(tables, CATALOG_CATEGORIES_TABLE);
    const problems = [];
    if (!categories) problems.push(`${CATALOG_CATEGORIES_TABLE} is missing`);
    for (const spec of FIELDS) {
        const live = fieldNamed(materials, spec.name);
        if (!live) problems.push(`${MATERIALS}.${spec.name} is missing`);
        else if ((live.description ?? "") !== spec.description) problems.push(`${MATERIALS}.${spec.name}'s description is not the one this writes`);
    }
    const nameLive = fieldNamed(materials, MATERIAL_NAME_FIELD);
    const labelLive = materials.fields.find((f) => f.id === materials.primaryFieldId);
    const done = nameLive?.type === "formula" && byName(materials, nameLive.options?.formula) === MATERIAL_NAME_FORMULA;
    if (done && !byName(materials, labelLive.options?.formula).startsWith(LABEL_HEAD)) problems.push(`${LABEL_FIELD} does not label a catalog row by its name`);
    log(`  ${CATALOG_CATEGORIES_TABLE}: ${categories ? categories.id : "missing"}`);
    log(`  ${MATERIALS}: ${FIELDS.filter((f) => fieldNamed(materials, f.name)).length} of ${FIELDS.length} catalog fields; ${MATERIAL_NAME_FIELD} ${done ? "is the formula" : "waits"}`);
    if (problems.length > 0) {
        for (const p of problems) log(`  WRONG: ${p}`);
        return finish(1, `${problems.length} problem(s)`);
    }
    if (hand.length > 0) {
        for (const h of hand) log(`  HAND STEP: ${h}`);
        return finish(2, "a hand step is due — re-run after it");
    }
    return finish(0, "the base holds the catalog's schema as specified");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
