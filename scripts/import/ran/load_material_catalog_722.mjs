// Loads Soo's materials catalog into `Materials` (#722), once per base: its categories, the makers it
// names, each material, Samsung C&T as a GC, and Samsung C&T's number for each material it numbers.
// The file is named on the command line and read where it lies; nothing of it is copied into the
// repository, and the ledger keeps record ids, Material IDs, category codes and maker names alone —
// the file holds what the company paid each vendor, and a ledger is committed.
//
// WHAT IS READ. The `Materials` tab, a row per material — `Material ID`, `Category`, `Description`,
// `Size`, `Material Specification`, `Part Number`, `Maker`, `Unit`, `GC Material Code`, `Interchange
// Group` and `Material Name` — and the `Categories` tab's rows of the `Category` column, each a
// category's code and name. No other tab: the vendors are not loaded.
//
// THE FILE IS HELD TO ITSELF BEFORE THE BASE IS ASKED ANYTHING. Every Material ID is
// `lib/materialCatalog.js:MATERIAL_ID_PATTERN`, once, and carries its category's code; every unit is
// one of `lib/units.js:CANONICAL_UNITS` and an option of `Materials."Unit"`; every name is the one
// `composeMaterialName` gives the row's parts, which is the rule `Material Name`'s formula computes,
// so the base's name is the file's; no two spellings name one maker or one category; a material holds
// one GC number at most; and every text is already `normalizeItemText`'s. Any of them failing stops
// the run before it writes, naming the Material IDs.
//
// A MATERIAL ID IS NEVER CHANGED ONCE LOADED, AND THE LOAD RUNS ONCE. A re-run finds each material by
// its ID and writes only the ones the base does not hold, so a run cut short resumes where it stopped.
// A row the base holds under an ID with other content, an ID the base holds that the file does not, or
// a file whose sha256 differs from the one an earlier run on the same base recorded each stop the run:
// a change to a loaded material is #724's, not a second load's.
//
// THE CATALOG SPELLS THE MAKERS (#714). A maker `Makers` holds is linked as it stands, compared by
// `textMatchKey`; one it does not hold is made in the catalog's spelling; one `Makers` spells otherwise
// stops the run, naming both, since which spelling stands is Soo's to decide. The same holds for a
// category, found by its code.
//
// SAMSUNG C&T'S NUMBERS ARE ITS MDG CODES (#699, #725). The catalog's `GC Material Code` is Samsung C&T's
// number for the material, kept in `GC Material Codes` against the GC, which this makes where `GCs`
// holds none by that name. A number may stand for several materials (#725); a material holding another
// of Samsung C&T's numbers stops the run (`lib/gcMaterialCode.js:gcMaterialCodeConflict`'s rule). The GC
// is linked to no job: which jobs work under it is Soo's to set.
//
// THE NAME IS CHECKED ONCE THE FORMULA IS. The read-back compares every catalog row's `Material Name`
// with the file's, which proves the formula, the maker links and the parts together; while
// `Material Name` is still the text `add_material_catalog_722.mjs` made it, that comparison is a step
// due and the run exits 2.
//
// Paced to five requests a second (`lib/airtablePace.js`), ten records to a write, and after a 429
// Airtable's thirty seconds. A LEDGER LINE BEFORE EACH WRITE AND AFTER IT, to
// `scripts/import/ledgers/load_material_catalog_722-<base>-<instant>.jsonl`, its first line the file's
// sha256 and row count. There is no `--revert`: the rows are the base's records of the catalog from
// here on, and #724 changes them.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/load_material_catalog_722.mjs <catalog.xlsx>            (dry run)
//   node --env-file=.env.local scripts/import/ran/load_material_catalog_722.mjs <catalog.xlsx> --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/load_material_catalog_722.mjs <catalog.xlsx> --apply
//
// No loader flag: this file imports only built-ins, `fflate`, and modules whose extension they spell.
//
// Airtable PAT scopes: schema.bases:read, data.records:read, data.records:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base holds the catalog as the file has it, 1
// something failed, was refused or does not match, 2 a dry run with something to do, or the name's
// check waiting for its formula.

import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { strFromU8, unzipSync } from "fflate";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";
import { createRequestPace } from "../../../lib/airtablePace.js";
import { gcMaterialCodeKey, normalizeGcMaterialCode } from "../../../lib/gcMaterialCode.js";
import { MAKER_FIELD, MAKER_NAME_FIELD } from "../../../lib/maker.js";
import {
    CATALOG_CATEGORIES_TABLE,
    CATALOG_CATEGORY_FIELDS,
    MATERIAL_CATALOG_FIELDS,
    MATERIAL_ID_PATTERN,
    MATERIAL_NAME_FIELD,
    composeMaterialName,
} from "../../../lib/materialCatalog.js";
import { normalizeItemText, textMatchKey } from "../../../lib/typedText.js";
import { CANONICAL_UNITS } from "../../../lib/units.js";

const SCRIPT = "load_material_catalog_722";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const MATERIALS = "Materials";
const MAKERS = "Makers";
const GCS = "GCs";
const GC_NAME = "GC Name";
const GC_CODES = "GC Material Codes";
const GC_CODE_FIELDS = Object.freeze({ code: "GC Material Code", gc: "GC", material: "Material" });

/** The GC whose numbers the catalog's `GC Material Code` column holds. */
const SAMSUNG = "Samsung C&T";

/** What an interchange group is called in the file. */
const IG_PATTERN = /^IG-\d{4}$/;

/** The `Materials` tab's columns, by what each holds. */
const COLUMNS = Object.freeze({
    materialId: "Material ID",
    category: "Category",
    description: "Description",
    size: "Size",
    specification: "Material Specification",
    partNumber: "Part Number",
    maker: "Maker",
    unit: "Unit",
    gcCode: "GC Material Code",
    interchangeGroup: "Interchange Group",
    name: "Material Name",
});

/** The parts a loaded row is compared by, against the base's fields. */
const PARTS = ["description", "size", "specification", "partNumber", "unit", "interchangeGroup"];
const F = MATERIAL_CATALOG_FIELDS;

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

// ── the file ────────────────────────────────────────────────────────────────

const decode = (s) =>
    s
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
        .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
        .replace(/&amp;/g, "&");

/** A string item's text: its runs joined, phonetic runs left out. */
function textOf(xml) {
    let out = "";
    for (const m of xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) out += decode(m[1]);
    return out;
}

function columnIndex(ref) {
    let n = 0;
    for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
}

/** One sheet of the workbook as rows of cell texts, its first row the header: `[{ header: text }]`. */
function readSheet(files, name) {
    const get = (path) => (files[path] ? strFromU8(files[path]) : null);
    const shared = [...(get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
    const targets = {};
    for (const m of get("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*)\/?>/g)) {
        const target = m[1].match(/Target="([^"]+)"/)[1];
        targets[m[1].match(/Id="([^"]+)"/)[1]] = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
    }
    const sheet = [...get("xl/workbook.xml").matchAll(/<sheet\b([^>]*)\/>/g)].find((m) => decode(m[1].match(/name="([^"]+)"/)[1]) === name);
    if (!sheet) throw new Error(`the workbook holds no ${JSON.stringify(name)} tab`);
    const xml = get(targets[sheet[1].match(/r:id="([^"]+)"/)[1]]);
    const rows = [];
    for (const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
        const cells = [];
        for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
            const type = (c[1].match(/\bt="([^"]+)"/) ?? [])[1];
            const body = c[2] ?? "";
            const v = (body.match(/<v>([\s\S]*?)<\/v>/) ?? [])[1];
            let text;
            if (type === "s") text = shared[Number(v)];
            else if (type === "inlineStr") text = textOf(body);
            else text = v === undefined ? "" : decode(v);
            cells[columnIndex(c[1].match(/\br="([A-Z]+)\d+"/)[1])] = text ?? "";
        }
        rows.push(cells);
    }
    const header = (rows[0] ?? []).map((h) => String(h ?? ""));
    return rows.slice(1).map((cells) => Object.fromEntries(header.map((h, i) => [h, String(cells[i] ?? "")])));
}

/** The catalog as the file has it, and every way it fails itself. */
function readCatalogFile(path) {
    const bytes = readFileSync(path);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const files = unzipSync(new Uint8Array(bytes));
    const problems = [];
    const sheet = readSheet(files, "Materials");
    const missing = Object.values(COLUMNS).filter((c) => sheet.length > 0 && !(c in sheet[0]));
    if (missing.length > 0) throw new Error(`the Materials tab has no ${missing.join(", ")} column`);
    const categoryRows = readSheet(files, "Categories").filter((row) => row.Column === "Category");
    const categories = new Map();
    for (const row of categoryRows) {
        const code = normalizeItemText(row["Category Code"]);
        const name = normalizeItemText(row.Name);
        if (categories.has(code)) problems.push(`the Categories tab names ${code} twice`);
        categories.set(code, name);
    }
    const codeOfCategory = new Map([...categories].map(([code, name]) => [textMatchKey(name), code]));

    const rows = [];
    const seen = new Set();
    for (const raw of sheet) {
        if (Object.values(raw).every((v) => v.trim() === "")) continue;
        const row = Object.fromEntries(Object.entries(COLUMNS).map(([key, column]) => [key, normalizeItemText(raw[column])]));
        const id = row.materialId || "(no ID)";
        const unnormalized = Object.entries(COLUMNS).filter(([key, column]) => row[key] !== raw[column]).map(([, column]) => column);
        if (unnormalized.length > 0) problems.push(`${id}: ${unnormalized.join(", ")} carry spaces normalizing would change`);
        const idMatch = row.materialId.match(MATERIAL_ID_PATTERN);
        if (!idMatch) problems.push(`${id}: not an ID of the shape HYE-MAT-XXX-00000`);
        if (seen.has(row.materialId)) problems.push(`${id}: twice in the file`);
        seen.add(row.materialId);
        const code = codeOfCategory.get(textMatchKey(row.category));
        if (!code) problems.push(`${id}: its category is not on the Categories tab`);
        else if (idMatch && idMatch[1] !== code) problems.push(`${id}: filed under ${code}`);
        row.categoryCode = code ?? "";
        if (!row.description) problems.push(`${id}: no description`);
        if (!CANONICAL_UNITS.includes(row.unit)) problems.push(`${id}: a unit the app does not know`);
        if (row.interchangeGroup && !IG_PATTERN.test(row.interchangeGroup)) problems.push(`${id}: an interchange group not of the shape IG-0000`);
        if (/[,;\n]/.test(row.gcCode)) problems.push(`${id}: more than one GC number`);
        row.gcCode = normalizeGcMaterialCode(row.gcCode);
        if (composeMaterialName(row) !== row.name) problems.push(`${id}: its name is not the one its parts compose`);
        rows.push(row);
    }

    // One spelling per maker.
    const makers = new Map();
    for (const row of rows) {
        if (!row.maker) continue;
        const key = textMatchKey(row.maker);
        const spelling = makers.get(key);
        if (spelling && spelling !== row.maker) problems.push(`the maker ${JSON.stringify(spelling)} is also spelled ${JSON.stringify(row.maker)}`);
        makers.set(key, spelling ?? row.maker);
    }
    return { sha256, rows, categories, makers, problems: [...new Set(problems)] };
}

// ── the base ────────────────────────────────────────────────────────────────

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
        if (!res.ok) throw new Error(`${method} ${path.replace(airtable.baseId, "{baseId}")} -> ${res.status} ${text}`);
        return text === "" ? null : JSON.parse(text);
    }
}

/** Every row of a table, `fields` alone, a hundred to a request, optionally filtered. */
async function readRows(tableId, fields, filterByFormula = "") {
    const rows = [];
    let offset;
    do {
        const query = new URLSearchParams({ pageSize: "100" });
        for (const f of fields) query.append("fields[]", f);
        if (filterByFormula) query.set("filterByFormula", filterByFormula);
        if (offset) query.set("offset", offset);
        const page = await request("GET", `/${airtable.baseId}/${tableId}?${query}`);
        rows.push(...page.records);
        offset = page.offset;
    } while (offset);
    return rows;
}

/** Records made ten to a request, a ledger line before each request and after it. */
async function createAll(tableId, items, { kind, fieldsOf, before, after }) {
    const made = [];
    for (let i = 0; i < items.length; i += 10) {
        const chunk = items.slice(i, i + 10);
        ledgerLine({ kind, writing: chunk.map(before) });
        const response = await request("POST", `/${airtable.baseId}/${tableId}`, { records: chunk.map((item) => ({ fields: fieldsOf(item) })) });
        ledgerLine({ kind, made: response.records.map((record, j) => after(record, chunk[j])) });
        made.push(...response.records.map((record, j) => ({ record, item: chunk[j] })));
        if (made.length % 500 < 10 && items.length > 50) log(`    ${made.length} of ${items.length}`);
    }
    return made;
}

const first = (value) => (Array.isArray(value) ? value[0] : value) ?? "";

/** The sha256 an earlier run on this base recorded, or null. */
function earlierSha256() {
    if (!existsSync(LEDGER_DIR)) return null;
    const prefix = `${SCRIPT}-${airtable.live ? "live" : "test"}-`;
    for (const name of readdirSync(LEDGER_DIR).filter((n) => n.startsWith(prefix)).sort()) {
        const line = readFileSync(join(LEDGER_DIR, name), "utf8").split("\n")[0];
        if (!line) continue;
        const entry = JSON.parse(line);
        if (entry.kind === "file") return entry.sha256;
    }
    return null;
}

function finish(code, verdict) {
    log("");
    log(`${calls} Airtable API call(s). ${verdict}.`);
    return code;
}

async function main() {
    const apply = process.argv.includes("--apply");
    const path = process.argv.slice(2).find((a) => !a.startsWith("--"));
    if (!path) {
        log("name the catalog file: load_material_catalog_722.mjs <catalog.xlsx> [--apply]");
        return 1;
    }
    try {
        airtable = resolveAirtableBase();
    } catch (error) {
        log(`${error.message} — run with --env-file=.env.local`);
        return 1;
    }
    log("=".repeat(72));
    log("The materials catalog, loaded into Materials (#722)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    // ── the file, held to itself ────────────────────────────────────────────
    const file = readCatalogFile(path);
    log(`  ${basename(path)}: sha256 ${file.sha256}`);
    log(`  ${file.rows.length} material(s), ${file.categories.size} categor(ies), ${file.makers.size} maker(s), ` +
        `${file.rows.filter((r) => r.gcCode).length} with a GC number (${new Set(file.rows.filter((r) => r.gcCode).map((r) => gcMaterialCodeKey(r.gcCode))).size} distinct), ` +
        `${file.rows.filter((r) => r.interchangeGroup).length} in an interchange group`);
    if (file.problems.length > 0) {
        for (const p of file.problems.slice(0, 40)) log(`  FILE: ${p}`);
        if (file.problems.length > 40) log(`  … and ${file.problems.length - 40} more`);
        return finish(1, `the file fails itself in ${file.problems.length} way(s); nothing was read from the base`);
    }
    const earlier = earlierSha256();
    if (earlier && earlier !== file.sha256) {
        log(`  STOPPED: an earlier run on this base loaded a file whose sha256 is ${earlier}`);
        return finish(1, "a loaded catalog is changed by #724, not by a second load");
    }

    // ── the base as it stands ───────────────────────────────────────────────
    const tables = (await request("GET", `/meta/bases/${airtable.baseId}/tables`)).tables;
    const table = (name) => tables.find((t) => t.name === name) ?? null;
    const materials = table(MATERIALS);
    const categoriesTable = table(CATALOG_CATEGORIES_TABLE);
    const makersTable = table(MAKERS);
    const gcsTable = table(GCS);
    const codesTable = table(GC_CODES);
    const absent = [
        ...[CATALOG_CATEGORIES_TABLE, MAKERS, GCS, GC_CODES].filter((n) => !table(n)),
        ...[...Object.values(F), MAKER_NAME_FIELD, MATERIAL_NAME_FIELD].filter((n) => !materials?.fields.some((f) => f.name === n)).map((n) => `${MATERIALS}.${n}`),
    ];
    if (absent.length > 0) {
        log(`  STOPPED: the base holds no ${absent.join(", ")} — add_material_catalog_722.mjs and add_makers_714.mjs make them`);
        return finish(1, "the schema is not there yet");
    }
    const unitField = materials.fields.find((f) => f.name === F.unit);
    const unitOptions = new Set((unitField.options?.choices ?? []).map((c) => c.name));
    const missingUnits = [...new Set(file.rows.map((r) => r.unit))].filter((u) => !unitOptions.has(u));
    if (missingUnits.length > 0) {
        log(`  STOPPED: ${MATERIALS}.${F.unit} has no option ${missingUnits.join(", ")}`);
        return finish(1, "a unit is not an option");
    }
    const problems = [];

    // Categories, by code.
    const categoryByCode = new Map();
    for (const r of await readRows(categoriesTable.id, Object.values(CATALOG_CATEGORY_FIELDS))) {
        const code = normalizeItemText(r.fields[CATALOG_CATEGORY_FIELDS.code]);
        const name = normalizeItemText(r.fields[CATALOG_CATEGORY_FIELDS.name]);
        if (categoryByCode.has(code)) problems.push(`${CATALOG_CATEGORIES_TABLE} holds ${code} twice`);
        categoryByCode.set(code, { id: r.id, name });
        if (file.categories.has(code) && file.categories.get(code) !== name) problems.push(`${CATALOG_CATEGORIES_TABLE} names ${code} ${JSON.stringify(name)} where the file says ${JSON.stringify(file.categories.get(code))}`);
    }
    const categoriesToMake = [...file.categories].filter(([code]) => !categoryByCode.has(code));

    // Makers, by key.
    const makerByKey = new Map();
    for (const r of await readRows(makersTable.id, [MAKER_NAME_FIELD])) {
        const name = normalizeItemText(r.fields[MAKER_NAME_FIELD]);
        const key = textMatchKey(name);
        if (!key) continue;
        if (makerByKey.has(key)) problems.push(`${MAKERS} holds ${JSON.stringify(name)} twice`);
        makerByKey.set(key, { id: r.id, name });
    }
    for (const [key, spelling] of file.makers) {
        const held = makerByKey.get(key);
        if (held && held.name !== spelling) problems.push(`${MAKERS} spells ${JSON.stringify(held.name)} where the catalog spells ${JSON.stringify(spelling)}`);
    }
    const makersToMake = [...file.makers].filter(([key]) => !makerByKey.has(key)).map(([, spelling]) => spelling);

    // The GC.
    const gcs = (await readRows(gcsTable.id, [GC_NAME])).filter((r) => textMatchKey(r.fields[GC_NAME]) === textMatchKey(SAMSUNG));
    if (gcs.length > 1) problems.push(`${GCS} holds ${SAMSUNG} ${gcs.length} times`);
    let gcId = gcs[0]?.id ?? null;

    // Materials, by ID.
    const fileById = new Map(file.rows.map((r) => [r.materialId, r]));
    const heldById = new Map();
    const loaded = await readRows(materials.id, [F.materialId, F.catalogCategory, F.description, F.size, F.specification, F.partNumber, MAKER_FIELD, F.unit, F.interchangeGroup], `NOT({${F.materialId}} = "")`);
    for (const r of loaded) {
        const id = normalizeItemText(r.fields[F.materialId]);
        if (heldById.has(id)) problems.push(`${MATERIALS} holds ${id} twice`);
        heldById.set(id, r);
        const row = fileById.get(id);
        if (!row) {
            problems.push(`${MATERIALS} holds ${id}, which the file does not`);
            continue;
        }
        const differs = PARTS.filter((part) => normalizeItemText(first(r.fields[F[part]])) !== row[part]);
        const makerId = row.maker ? makerByKey.get(textMatchKey(row.maker))?.id : undefined;
        if ((r.fields[MAKER_FIELD] ?? [])[0] !== makerId) differs.push("maker");
        if ((r.fields[F.catalogCategory] ?? [])[0] !== categoryByCode.get(row.categoryCode)?.id) differs.push("category");
        if (differs.length > 0) problems.push(`${id}: the base holds another ${differs.join(", ")}`);
    }
    const materialsToMake = file.rows.filter((r) => !heldById.has(r.materialId));

    // Samsung C&T's numbers, by material.
    const codesAtGc = gcId ? (await readRows(codesTable.id, Object.values(GC_CODE_FIELDS))).filter((r) => (r.fields[GC_CODE_FIELDS.gc] ?? [])[0] === gcId) : [];
    const codesByMaterial = new Map();
    for (const r of codesAtGc) {
        const material = (r.fields[GC_CODE_FIELDS.material] ?? [])[0];
        codesByMaterial.set(material, [...(codesByMaterial.get(material) ?? []), r.fields[GC_CODE_FIELDS.code]]);
    }
    const codeRowsHeld = (row) => {
        const record = heldById.get(row.materialId);
        return record ? codesByMaterial.get(record.id) ?? [] : [];
    };
    for (const row of file.rows) {
        const held = codeRowsHeld(row);
        if (held.some((code) => gcMaterialCodeKey(code) !== gcMaterialCodeKey(row.gcCode))) problems.push(`${row.materialId}: ${SAMSUNG} numbers it otherwise already`);
    }
    const codesToMake = file.rows.filter((r) => r.gcCode && codeRowsHeld(r).length === 0);

    if (problems.length > 0) {
        for (const p of problems.slice(0, 40)) log(`  STOPPED: ${p}`);
        if (problems.length > 40) log(`  … and ${problems.length - 40} more`);
        return finish(1, `${problems.length} disagreement(s) between the file and the base; nothing was written`);
    }

    log("");
    log(`  ${CATALOG_CATEGORIES_TABLE}: holds ${file.categories.size - categoriesToMake.length}, to make ${categoriesToMake.length}${categoriesToMake.length ? ` (${categoriesToMake.map(([code]) => code).join(", ")})` : ""}`);
    log(`  ${MAKERS}: the catalog names ${file.makers.size}; holds ${file.makers.size - makersToMake.length}, to make ${makersToMake.length}`);
    if (makersToMake.length > 0) log(`    ${makersToMake.join(", ")}`);
    log(`  ${GCS}: ${gcId ? `${SAMSUNG} stands (${gcId})` : `to make ${SAMSUNG}, linked to no job`}`);
    log(`  ${MATERIALS}: holds ${heldById.size} catalog row(s), to make ${materialsToMake.length}`);
    log(`  ${GC_CODES}: ${SAMSUNG}'s numbers held for ${file.rows.filter((r) => r.gcCode).length - codesToMake.length} material(s), to make ${codesToMake.length}`);
    const writes = Math.ceil(categoriesToMake.length / 10) + Math.ceil(makersToMake.length / 10) + (gcId ? 0 : 1) + Math.ceil(materialsToMake.length / 10) + Math.ceil(codesToMake.length / 10);
    log(`  ${writes} write request(s)`);

    const toDo = categoriesToMake.length + makersToMake.length + (gcId ? 0 : 1) + materialsToMake.length + codesToMake.length;
    if (!apply) {
        log("");
        log(toDo > 0 ? "DRY RUN — nothing was written." : "DRY RUN — nothing to write.");
        if (toDo > 0) return finish(2, "dry run");
    }

    if (apply && toDo > 0) {
        log("");
        ledgerLine({ kind: "file", sha256: file.sha256, materials: file.rows.length });
        if (categoriesToMake.length > 0) {
            const made = await createAll(categoriesTable.id, categoriesToMake, {
                kind: "categories",
                fieldsOf: ([code, name]) => ({ [CATALOG_CATEGORY_FIELDS.name]: name, [CATALOG_CATEGORY_FIELDS.code]: code }),
                before: ([code]) => code,
                after: (record, [code]) => ({ id: record.id, code }),
            });
            for (const { record, item } of made) categoryByCode.set(item[0], { id: record.id, name: item[1] });
            log(`  made ${made.length} categor(ies)`);
        }
        if (makersToMake.length > 0) {
            const made = await createAll(makersTable.id, makersToMake, {
                kind: "makers",
                fieldsOf: (name) => ({ [MAKER_NAME_FIELD]: name }),
                before: (name) => name,
                after: (record, name) => ({ id: record.id, name }),
            });
            for (const { record, item } of made) makerByKey.set(textMatchKey(item), { id: record.id, name: item });
            log(`  made ${made.length} maker(s)`);
        }
        if (!gcId) {
            const [made] = await createAll(gcsTable.id, [SAMSUNG], {
                kind: "gc",
                fieldsOf: (name) => ({ [GC_NAME]: name }),
                before: (name) => name,
                after: (record, name) => ({ id: record.id, name }),
            });
            gcId = made.record.id;
            log(`  made ${SAMSUNG} (${gcId})`);
        }
        if (materialsToMake.length > 0) {
            log(`  making ${materialsToMake.length} material(s)`);
            const made = await createAll(materials.id, materialsToMake, {
                kind: "materials",
                fieldsOf: (row) => {
                    const fields = {
                        [F.materialId]: row.materialId,
                        [F.catalogCategory]: [categoryByCode.get(row.categoryCode).id],
                        [F.unit]: row.unit,
                    };
                    for (const part of ["description", "size", "specification", "partNumber", "interchangeGroup"]) if (row[part]) fields[F[part]] = row[part];
                    if (row.maker) fields[MAKER_FIELD] = [makerByKey.get(textMatchKey(row.maker)).id];
                    return fields;
                },
                before: (row) => row.materialId,
                after: (record, row) => ({ id: record.id, materialId: row.materialId }),
            });
            for (const { record, item } of made) heldById.set(item.materialId, record);
            log(`  made ${made.length} material(s)`);
        }
        if (codesToMake.length > 0) {
            log(`  keeping ${codesToMake.length} of ${SAMSUNG}'s numbers`);
            const made = await createAll(codesTable.id, codesToMake, {
                kind: "gc-codes",
                fieldsOf: (row) => ({
                    [GC_CODE_FIELDS.code]: row.gcCode,
                    [GC_CODE_FIELDS.gc]: [gcId],
                    [GC_CODE_FIELDS.material]: [heldById.get(row.materialId).id],
                }),
                before: (row) => row.materialId,
                after: (record, row) => ({ id: record.id, materialId: row.materialId }),
            });
            log(`  kept ${made.length} number(s)`);
        }
    }

    // ── read back ───────────────────────────────────────────────────────────
    log("");
    log("re-read from the base:");
    const nameField = materials.fields.find((f) => f.name === MATERIAL_NAME_FIELD);
    const back = await readRows(materials.id, [F.materialId, MATERIAL_NAME_FIELD, MAKER_NAME_FIELD, F.catalogCategory], `NOT({${F.materialId}} = "")`);
    const wrong = [];
    const ids = new Set();
    for (const r of back) {
        const id = normalizeItemText(r.fields[F.materialId]);
        ids.add(id);
        const row = fileById.get(id);
        if (!row) wrong.push(`${id} is in the base and not the file`);
        else if (normalizeItemText(first(r.fields[MAKER_NAME_FIELD])) !== row.maker) wrong.push(`${id} reads another maker`);
        else if ((r.fields[F.catalogCategory] ?? []).length !== 1) wrong.push(`${id} is filed under ${(r.fields[F.catalogCategory] ?? []).length} categories`);
        else if (nameField.type === "formula" && (r.fields[MATERIAL_NAME_FIELD] ?? "") !== row.name) wrong.push(`${id} is named otherwise than the file names it`);
    }
    const notLoaded = file.rows.filter((r) => !ids.has(r.materialId));
    const gcRows = gcId ? (await readRows(codesTable.id, Object.values(GC_CODE_FIELDS))).filter((r) => (r.fields[GC_CODE_FIELDS.gc] ?? [])[0] === gcId) : [];
    const recordOf = new Map(back.map((r) => [r.id, normalizeItemText(r.fields[F.materialId])]));
    const codeOf = new Map(gcRows.map((r) => [recordOf.get((r.fields[GC_CODE_FIELDS.material] ?? [])[0]), r.fields[GC_CODE_FIELDS.code]]));
    for (const row of file.rows.filter((r) => r.gcCode)) if (gcMaterialCodeKey(codeOf.get(row.materialId)) !== gcMaterialCodeKey(row.gcCode)) wrong.push(`${row.materialId} holds no ${SAMSUNG} number, or another`);
    log(`  ${MATERIALS}: ${back.length} catalog row(s); ${notLoaded.length} of the file's not loaded`);
    log(`  ${GC_CODES}: ${gcRows.length} of ${SAMSUNG}'s numbers`);
    if (wrong.length > 0 || notLoaded.length > 0) {
        for (const w of wrong.slice(0, 40)) log(`  WRONG: ${w}`);
        if (wrong.length > 40) log(`  … and ${wrong.length - 40} more`);
        return finish(1, `${wrong.length + notLoaded.length} problem(s)`);
    }
    if (nameField.type !== "formula") {
        log(`  every row reads its maker and one category; ${MATERIAL_NAME_FIELD} is still a ${nameField.type}, so the names wait for add_material_catalog_722.mjs's formula`);
        return finish(2, "the names' check waits for the formula — re-run after it");
    }
    log(`  every row reads its maker, one category, and the name the file gives it`);
    return finish(0, "the base holds the catalog as the file has it");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
