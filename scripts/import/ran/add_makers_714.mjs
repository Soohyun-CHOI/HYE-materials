// `Makers` (#714), made by this script on both bases, and `Materials."Maker"` and
// `Asset Categories."Maker"` turned from typed text into a link to it, each row linked to the maker
// its text named. Re-run safe: each step asks the base first and does only what is still undone, so
// a second run on a finished base writes nothing.
//
// WHY. A maker was typed on every row that named one, so `Kitz` on a material and `KITZ` on another,
// or `Dewalt` beside `DeWalt` on the catalog, were spellings nobody could correct in one place. Each
// table links a row of `Makers` now, and `lib/maker.js` holds how the name is read back. The field the
// code has always read by the name `Maker` stays the name: `Maker` is the link, and the text it
// replaces is kept beside it as `Maker (typed)` until it is deleted by hand once the merged code no
// longer reads it — `docs/notes/airtable-access.md`'s nineteenth entry, a field freeing its name.
//
// WHAT A RUN DOES, PER TABLE, IN ORDER, each step skipped where the base already holds its result:
//   0. makes `Makers`, its primary `Maker Name` described (once, for both tables);
//   1. renames the text `Maker` to `Maker (typed)`, freeing the name, and describes it as retired;
//   2. makes `Maker`, a link to `Makers`, and `Maker Name`, a lookup of `Makers."Maker Name"` through
//      it, and describes the link's far side on `Makers`;
//   3. makes each maker the typed text names that `Makers` does not hold, ten to a request, and links
//      each row whose text names a maker and whose link is empty — ten to a request again;
//   4. on `Materials`, PATCHes `Material Label`'s maker segment to read `Maker Name`, so the label
//      reads the link; `Asset Categories."Item Name"` is `classify_asset_categories_514.mjs`'s to
//      PATCH, with that table's descriptions, and runs after this.
//
// A ROW MADE SINCE THE SWITCH TYPES NOTHING. `upsertMaterial`, the catalog's save and the materials
// catalog's load (#722) write the link alone, so a run after them meets rows linking a maker with no
// text beside it — 3,955 on the test base's `Materials` once the catalog was loaded, which stopped
// the run until this was read as made since. Such a row is held to one maker read by its name; a row
// typing a maker, to the maker its text names.
//
// ONE MAKER IS ONE ROW, UNDER ITS SPELLING'S `textMatchKey`, AND THE SPELLING IS DECIDED BEFORE ANYTHING
// IS WRITTEN. A maker's spelling is the text the rows type, normalized; three were decided by Soo on
// 2026-12-03 (`SPELLINGS`): `Dewalt` is `DeWalt`, `Milwake` is `Milwaukee`, and `HY-LOK` is `Hy-Lok`, the
// materials catalog's (#722) — the catalog's spelling is the standard where it names the maker, and
// it names these three of the base's makers: `AGRU`, `Hy-Lok` and `Swagelok`, the first and last
// spelled alike already. Two rows typing one maker two ways that no decision covers stop the run,
// naming both, as does a maker `Makers` already holds under another spelling: either is a decision,
// not a write.
//
// `Asset Categories` WAITS FOR THE DEPLOYMENT ON THE LIVE BASE, SO IT TAKES A FLAG. Main reads
// `Maker` as text on every Equipment & Tools screen, and a link reads as record ids there; so the
// catalog's half ran on the live base once the production deployment holding #714 was ready, its
// code reading either shape until then. Its writers wrote the link alone, though, so a catalog save
// naming a maker between that deployment and this run made the maker and wrote nothing to its row —
// the live base's stray `Dewalt`, respelled by hand (`docs/notes/tools.md`). Without
// `--asset-categories` a run says that half is due and touches nothing of it. `Materials` takes no
// flag: the live base holds no material, and the materials screens are closed on production
// (`lib/openScreens.js`), so nothing deployed writes or reads one.
//
// ONCE `Maker (typed)` IS DELETED BY HAND, A RUN STOPS AT STEP 1, holding neither shape it reads,
// and writes nothing: its work is done, and `classify_asset_categories_514.mjs` reads the catalog.
//
// THE TEST DEPLOYMENT RUNS MAIN ON THE TEST BASE, so from this run until the merge `test.hyeusa.com`
// reads a material's and a catalog row's maker as record ids and refuses to write one: a delivery with
// no order, a request to GC naming a new material, and a catalog save there fail until main holds
// #714. That is the window #708 accepted for the same reason.
//
// `prefersSingleRecordLink` IS REFUSED ON CREATE (`docs/notes/airtable-access.md`), so each `Maker`
// is made allowing many records and every writer writes one. Turning it single is a hand step on each
// base, which the re-read reports, and the run exits 2 until it is done.
//
// A LEDGER BEFORE EACH WRITE, to `scripts/import/ledgers/add_makers_714-<base>-<instant>.jsonl`: each
// schema request with what it replaced, each maker made by its id and name, and each row linked by
// its id, the maker's id and the text it typed. There is no `--revert`: the links' way back is to
// empty them, and the schema's is the hand — a field is not deleted through the API.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_makers_714.mjs                              (dry run)
//   node --env-file=.env.local scripts/import/ran/add_makers_714.mjs --asset-categories --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_makers_714.mjs --apply   (Materials)
//
// No loader flag: this file imports only built-ins and modules whose extension they spell.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write, data.records:read, data.records:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base holds everything as specified, 1 something
// failed, was refused or is not as specified, 2 a dry run with something to do, or a link not yet
// single.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";
import { createRequestPace } from "../../../lib/airtablePace.js";
import { MAKER_FIELD, MAKER_NAME_FIELD, MAKER_NAME_TEXT, makerNameOf } from "../../../lib/maker.js";
import { normalizeItemText, textMatchKey } from "../../../lib/typedText.js";

const SCRIPT = "add_makers_714";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

const MAKERS = "Makers";
const MATERIALS = "Materials";
const ASSET_CATEGORIES = "Asset Categories";
const TYPED = "Maker (typed)";

/** Soo's spellings, 2026-12-03, by the key of what a row types (the header). */
const SPELLINGS = Object.freeze({ dewalt: "DeWalt", milwake: "Milwaukee", "hy-lok": "Hy-Lok" });

const MAKERS_TABLE = {
    name: MAKERS,
    description:
        "Who makes an item (#714): one row per maker, linked from Materials and Asset Categories through their Maker field, which held " +
        "the maker's name typed until #714. Names are compared without regard to case or runs of spaces, so one maker is one row, and " +
        "the spelling here is the one every screen and every computed name says: correct it here and every material and catalog row " +
        "linking it follows. The app makes a row when a request, a delivery or the catalog page names a maker it does not hold, and the " +
        "materials catalog's load (#722) made the catalog's.",
    fields: [
        {
            name: MAKER_NAME_FIELD,
            type: "singleLineText",
            description:
                "The maker's name as every screen says it (#714). One row per maker: the app compares names without regard to case or runs " +
                "of spaces, and finds this row before it makes another (lib/airtable/makers.js).",
        },
    ],
};

/** What each table's half writes: the link's description, its far side's, and the retired text's. */
const PARTS = [
    {
        table: MATERIALS,
        flag: null,
        link:
            "Who makes the material (#714): a link to one row of Makers, set to one record by hand since the API refuses to. Part of the " +
            "natural key, Category + Size + Maker + Unit (#629), compared by the maker's name without regard to case. Written once, by " +
            "upsertMaterial, which finds the maker's row by name or makes it, and by the materials catalog's load (#722); empty where no " +
            "maker is named. Maker Name reads the name through it. Typed text until #714, kept as Maker (typed).",
        lookup:
            "The maker's name, looked up from Maker (#714): what Material Label, Material Name and every screen read. Correct a maker in " +
            "Makers and it follows here.",
        farSide: "The materials this maker makes (#714): their Maker link, written from Materials.",
        typed:
            "The maker as typed until #714, which linked each row to its row of Makers through Maker. Read by nothing; delete it by hand " +
            "once the production deployment holding #714 is ready.",
    },
    {
        table: ASSET_CATEGORIES,
        flag: "--asset-categories",
        // The link's and the lookup's own descriptions are `classify_asset_categories_514.mjs`'s, which writes
        // every field's of this table; made blank here, they are written by its next run.
        link: "",
        lookup: "",
        farSide: "The catalog rows this maker makes (#714): their Maker link, written from Asset Categories.",
        typed:
            "The maker as typed until #714, which linked each row to its row of Makers through Maker. Read by nothing; delete it by hand " +
            "once the production deployment holding #714 is ready on this base.",
    },
];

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
const byName = (tables, name) => tables.find((t) => t.name === name) ?? null;
const fieldNamed = (table, name) => table?.fields.find((f) => f.name === name) ?? null;

/** Every row of a table, `fields` alone, a hundred to a request. */
async function readRows(tableId, fields) {
    const rows = [];
    let offset;
    do {
        const query = new URLSearchParams({ pageSize: "100" });
        for (const f of fields) query.append("fields[]", f);
        if (offset) query.set("offset", offset);
        const page = await request("GET", `/${airtable.baseId}/${tableId}?${query}`);
        rows.push(...page.records);
        offset = page.offset;
    } while (offset);
    return rows;
}

/** The spelling a typed maker is written in: Soo's where decided, else the text normalized. */
function spellingOf(typed) {
    const text = normalizeItemText(typed);
    return SPELLINGS[textMatchKey(text)] ?? text;
}

/**
 * The key a typed maker is found under: its spelling's, so a decision joining two words — `Milwake`
 * to `Milwaukee` — files both under one maker. Keyed by the typed text, the live base's `Milwake` and
 * `Milwaukee` were two makers of one name, which the live dry run of 2026-12-04 showed before a write.
 */
function makerKeyOf(typed) {
    return textMatchKey(spellingOf(typed));
}

/**
 * The makers a table's rows type, by key: the spelling each is written in, and the spellings typed.
 * Two spellings under one key that no decision covers are returned as `clashes`.
 */
function makersTyped(rows, typedName) {
    const byKey = new Map();
    for (const row of rows) {
        const typed = normalizeItemText(row.fields[typedName]);
        if (!typed) continue;
        const key = makerKeyOf(typed);
        const entry = byKey.get(key) ?? { spelling: spellingOf(typed), typed: new Set() };
        entry.typed.add(typed);
        byKey.set(key, entry);
    }
    const undecided = (entry) => [...entry.typed].filter((t) => !SPELLINGS[textMatchKey(t)]);
    const clashes = [...byKey.values()].filter((entry) => undecided(entry).length > 1).map((entry) => [...entry.typed]);
    return { byKey, clashes };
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
    const parts = PARTS.filter((part) => part.flag === null || process.argv.includes(part.flag));
    log("=".repeat(72));
    log("Makers, and the maker each material and catalog row names linked to its row (#714)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log(`tables: ${parts.map((p) => p.table).join(", ")}${parts.length < PARTS.length ? `   (${ASSET_CATEGORIES} takes --asset-categories)` : ""}`);
    log("=".repeat(72));

    let tables = await readTables();
    let pending = 0;

    // ── 0. the table ────────────────────────────────────────────────────────
    let makers = byName(tables, MAKERS);
    if (makers) {
        const primary = makers.fields.find((f) => f.id === makers.primaryFieldId);
        if (primary.name !== MAKER_NAME_FIELD || primary.type !== "singleLineText") {
            log(`  STOPPED: ${MAKERS} stands with a primary ${JSON.stringify(primary.name)} (${primary.type}) — somebody else's table`);
            return finish(1, "a table is not the one this expects");
        }
        log(`  ${MAKERS} (${makers.id}) stands`);
    } else if (!apply) {
        log(`  would make ${MAKERS}, its primary ${MAKER_NAME_FIELD}`);
        pending++;
    } else {
        makers = await schemaWrite("POST", `/meta/bases/${baseId}/tables`, MAKERS_TABLE);
        log(`  made ${MAKERS} (${makers.id})`);
        tables = await readTables();
        makers = byName(tables, MAKERS);
    }

    for (const part of parts) {
        log("");
        log(`── ${part.table} ──`);
        let table = byName(tables, part.table);
        const typedField = fieldNamed(table, TYPED);
        let link = fieldNamed(table, MAKER_FIELD);
        // The text the rows type, before the rename or after it — the field the label's segment reads by id.
        const textId = typedField?.id ?? (link?.type === "singleLineText" ? link.id : null);

        // ── 1. the name freed ───────────────────────────────────────────────
        if (typedField) {
            if (typedField.type !== "singleLineText") {
                log(`  STOPPED: ${part.table}."${TYPED}" is a ${typedField.type}`);
                return finish(1, "a field is not the one this expects");
            }
            log(`  ${TYPED} (${typedField.id}) stands`);
        } else if (link?.type === "singleLineText") {
            if (!apply) {
                log(`  would rename ${MAKER_FIELD} (${link.id}) to ${TYPED} and describe it as retired`);
                pending++;
            } else {
                await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${table.id}/fields/${link.id}`, { name: TYPED, description: part.typed }, { name: link.name, description: link.description ?? "" });
                log(`  renamed ${MAKER_FIELD} (${link.id}) to ${TYPED}`);
            }
        } else {
            log(`  STOPPED: ${part.table} holds neither a typed ${MAKER_FIELD} nor ${TYPED}`);
            return finish(1, "a field is not the one this expects");
        }

        // ── 2. the link and the lookup ──────────────────────────────────────
        if (apply) {
            tables = await readTables();
            table = byName(tables, part.table);
            link = fieldNamed(table, MAKER_FIELD);
        } else if (!typedField) link = null;
        if (link && (link.type !== "multipleRecordLinks" || link.options?.linkedTableId !== makers?.id)) {
            log(`  STOPPED: ${part.table}."${MAKER_FIELD}" is a ${link.type}, not a link to ${MAKERS}`);
            return finish(1, "a field is not the one this expects");
        }
        if (link) log(`  ${MAKER_FIELD} (${link.id}) links ${MAKERS}`);
        else if (!apply) {
            log(`  would make ${MAKER_FIELD}, a link to ${MAKERS}, and ${MAKER_NAME_FIELD}, a lookup through it`);
            pending++;
        } else {
            link = await schemaWrite("POST", `/meta/bases/${baseId}/tables/${table.id}/fields`, {
                name: MAKER_FIELD,
                type: "multipleRecordLinks",
                options: { linkedTableId: makers.id },
                ...(part.link ? { description: part.link } : {}),
            });
            log(`  made ${MAKER_FIELD} (${link.id}), a link to ${MAKERS}`);
        }
        let lookup = fieldNamed(table, MAKER_NAME_FIELD);
        if (lookup) {
            const source = makers.fields.find((f) => f.id === makers.primaryFieldId);
            if (lookup.type !== "multipleLookupValues" || lookup.options?.recordLinkFieldId !== link?.id || lookup.options?.fieldIdInLinkedTable !== source.id) {
                log(`  STOPPED: ${part.table}."${MAKER_NAME_FIELD}" is not a lookup of ${MAKERS}."${MAKER_NAME_FIELD}" through ${MAKER_FIELD}`);
                return finish(1, "a field is not the one this expects");
            }
            log(`  ${MAKER_NAME_FIELD} (${lookup.id}) looks up ${MAKERS}."${MAKER_NAME_FIELD}"`);
        } else if (!apply) {
            if (link) {
                log(`  would make ${MAKER_NAME_FIELD}, a lookup through ${MAKER_FIELD}`);
                pending++;
            }
        } else {
            lookup = await schemaWrite("POST", `/meta/bases/${baseId}/tables/${table.id}/fields`, {
                name: MAKER_NAME_FIELD,
                type: "multipleLookupValues",
                options: { recordLinkFieldId: link.id, fieldIdInLinkedTable: makers.primaryFieldId },
                ...(part.lookup ? { description: part.lookup } : {}),
            });
            log(`  made ${MAKER_NAME_FIELD} (${lookup.id}), a lookup through ${MAKER_FIELD}`);
        }
        if (apply) {
            tables = await readTables();
            makers = byName(tables, MAKERS);
            table = byName(tables, part.table);
            const far = makers.fields.find((f) => f.id === fieldNamed(table, MAKER_FIELD).options.inverseLinkFieldId);
            if (far.name !== part.table || (far.description ?? "") !== part.farSide) {
                await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${makers.id}/fields/${far.id}`, { name: part.table, description: part.farSide }, { name: far.name, description: far.description ?? "" });
                log(`  named ${MAKERS}' far side ${part.table} and described it`);
            }
        }

        // ── 3. the makers and the links ─────────────────────────────────────
        const typedName = fieldNamed(table, TYPED) ? TYPED : MAKER_FIELD;
        const rows = await readRows(table.id, typedName === TYPED ? [TYPED, MAKER_FIELD, MAKER_NAME_FIELD] : [MAKER_FIELD]);
        const { byKey, clashes } = makersTyped(rows, typedName);
        if (clashes.length > 0) {
            for (const clash of clashes) log(`  STOPPED: one maker typed ${clash.map((t) => JSON.stringify(t)).join(" and ")}, which no decision spells`);
            return finish(1, "a spelling is Soo's to decide");
        }
        const standing = makers ? await readRows(makers.id, [MAKER_NAME_FIELD]) : [];
        const makerByKey = new Map();
        for (const row of standing) {
            const key = textMatchKey(row.fields[MAKER_NAME_FIELD]);
            if (makerByKey.has(key)) {
                log(`  STOPPED: ${MAKERS} holds ${JSON.stringify(row.fields[MAKER_NAME_FIELD])} twice (${makerByKey.get(key).id}, ${row.id})`);
                return finish(1, "Makers holds one maker twice");
            }
            makerByKey.set(key, { id: row.id, name: row.fields[MAKER_NAME_FIELD] });
        }
        const spelledOtherwise = [...byKey.entries()].filter(([key, entry]) => makerByKey.has(key) && makerByKey.get(key).name !== entry.spelling);
        if (spelledOtherwise.length > 0) {
            for (const [key, entry] of spelledOtherwise) log(`  STOPPED: ${MAKERS} spells ${JSON.stringify(makerByKey.get(key).name)} where this writes ${JSON.stringify(entry.spelling)}`);
            return finish(1, "a spelling is Soo's to decide");
        }
        const toMake = [...byKey.entries()].filter(([key]) => !makerByKey.has(key));
        const decided = [...byKey.values()].filter((entry) => [...entry.typed].some((t) => t !== entry.spelling));
        log(`  rows ${rows.length}; makers typed ${byKey.size}, of which ${MAKERS} holds ${byKey.size - toMake.length} and ${toMake.length} to make`);
        for (const entry of decided) log(`    spelled ${JSON.stringify(entry.spelling)}, typed ${[...entry.typed].map((t) => JSON.stringify(t)).join(", ")}`);
        if (toMake.length > 0) {
            if (!apply) {
                log(`  would make ${toMake.length} maker(s): ${toMake.map(([, e]) => e.spelling).join(", ")}`);
                pending++;
            } else {
                for (let i = 0; i < toMake.length; i += 10) {
                    const chunk = toMake.slice(i, i + 10);
                    ledgerLine({ kind: "makers", names: chunk.map(([, e]) => e.spelling) });
                    const made = await request("POST", `/${baseId}/${makers.id}`, { records: chunk.map(([, e]) => ({ fields: { [MAKER_NAME_FIELD]: e.spelling } })) });
                    ledgerLine({ kind: "made", makers: made.records.map((r) => ({ id: r.id, name: r.fields[MAKER_NAME_FIELD] })) });
                    for (const r of made.records) makerByKey.set(textMatchKey(r.fields[MAKER_NAME_FIELD]), { id: r.id, name: r.fields[MAKER_NAME_FIELD] });
                }
                log(`  made ${toMake.length} maker(s)`);
            }
        }
        const toLink = [];
        const wrong = [];
        for (const row of rows) {
            const typed = typedName === TYPED ? row.fields[TYPED] : row.fields[MAKER_FIELD];
            const key = makerKeyOf(typeof typed === "string" ? typed : "");
            const linked = typedName === TYPED ? row.fields[MAKER_FIELD] ?? [] : [];
            // A row typing nothing that links a maker was made since the switch — by a writer or by the
            // materials catalog's load (#722) — and holds only that it links one.
            if (!key) {
                if (linked.length > 1) wrong.push(`${row.id} types no maker and links ${linked.join(", ")}`);
                continue;
            }
            const maker = makerByKey.get(key);
            if (linked.length === 0) toLink.push({ row, typed, maker });
            else if (!maker || linked.length !== 1 || linked[0] !== maker.id) wrong.push(`${row.id} types ${JSON.stringify(typed)} and links ${linked.join(", ")}`);
        }
        if (wrong.length > 0) {
            for (const w of wrong) log(`  STOPPED: ${w}`);
            return finish(1, "a row links a maker its text does not name");
        }
        if (toLink.length > 0) {
            if (!apply) {
                log(`  would link ${toLink.length} row(s) to their maker`);
                pending++;
            } else {
                for (let i = 0; i < toLink.length; i += 10) {
                    const chunk = toLink.slice(i, i + 10);
                    ledgerLine({ kind: "links", table: part.table, rows: chunk.map(({ row, typed, maker }) => ({ id: row.id, maker: maker.id, typed })) });
                    await request("PATCH", `/${baseId}/${table.id}`, { records: chunk.map(({ row, maker }) => ({ id: row.id, fields: { [MAKER_FIELD]: [maker.id] } })) });
                }
                log(`  linked ${toLink.length} row(s)`);
            }
        } else log(`  every row typing a maker links it`);

        // ── 4. the label ────────────────────────────────────────────────────
        if (part.table === MATERIALS) {
            const label = table.fields.find((f) => f.id === table.primaryFieldId);
            const now = label.options?.formula ?? "";
            const reads = (id) => `IF({${id}}, "_" & {${id}}, "")`;
            const after = textId ? now.replace(reads(textId), `IF(${MAKER_NAME_TEXT}, "_" & ${MAKER_NAME_TEXT}, "")`) : now;
            if (now.includes(MAKER_NAME_TEXT) || now.includes(`{${lookup?.id}}`)) log(`  ${label.name} reads ${MAKER_NAME_FIELD}`);
            else if (!textId || after === now) {
                log(`  STOPPED: ${label.name}'s expression holds no maker segment this recognizes: ${now}`);
                return finish(1, "a formula is not the one this expects");
            } else if (!apply) {
                log(`  would PATCH ${label.name}'s maker segment to read ${MAKER_NAME_FIELD}`);
                pending++;
            } else {
                const labelsBefore = new Map((await readRows(table.id, [label.name])).map((r) => [r.id, r.fields[label.name] ?? ""]));
                await schemaWrite("PATCH", `/meta/bases/${baseId}/tables/${table.id}/fields/${label.id}`, { options: { formula: after } }, now);
                const labelsAfter = new Map((await readRows(table.id, [label.name])).map((r) => [r.id, r.fields[label.name] ?? ""]));
                const respelled = new Set(toLink.filter(({ typed, maker }) => normalizeItemText(typed) !== maker.name).map(({ row }) => row.id));
                const moved = [...labelsBefore].filter(([id, value]) => labelsAfter.get(id) !== value);
                const unexpected = moved.filter(([id]) => !respelled.has(id));
                log(`  PATCHed ${label.name}'s maker segment; ${moved.length} label(s) moved, ${moved.length - unexpected.length} of them respelled`);
                if (unexpected.length > 0) {
                    for (const [id, value] of unexpected) log(`  WRONG: ${id} read ${JSON.stringify(value)} and reads ${JSON.stringify(labelsAfter.get(id))}`);
                    return finish(1, "a label moved that no respelling moves — PATCH the ledger's formula back");
                }
            }
        }
    }

    if (pending > 0) {
        log("");
        log("DRY RUN — nothing was written.");
        return finish(2, "dry run");
    }

    // ── read back ───────────────────────────────────────────────────────────
    log("");
    log("re-read from the base:");
    tables = await readTables();
    makers = byName(tables, MAKERS);
    const makerRows = await readRows(makers.id, [MAKER_NAME_FIELD]);
    const makerName = new Map(makerRows.map((r) => [r.id, r.fields[MAKER_NAME_FIELD]]));
    const problems = [];
    const hand = [];
    for (const part of parts) {
        const table = byName(tables, part.table);
        const link = fieldNamed(table, MAKER_FIELD);
        const rows = await readRows(table.id, [TYPED, MAKER_FIELD, MAKER_NAME_FIELD]);
        let linked = 0;
        let since = 0;
        for (const row of rows) {
            const typed = normalizeItemText(row.fields[TYPED]);
            const reads = makerNameOf(row.fields);
            const ids = row.fields[MAKER_FIELD] ?? [];
            if (!typed && ids.length > 0) {
                // Made since the switch: one maker, read by its name.
                since++;
                if (ids.length !== 1 || !reads || makerName.get(ids[0]) !== reads) problems.push(`${part.table} ${row.id} types no maker and reads ${JSON.stringify(reads)} through ${ids.join(", ")}`);
                continue;
            }
            const want = typed ? spellingOf(typed) : "";
            if (ids.length > 0) linked++;
            if (reads !== want || (want && makerName.get(ids[0]) !== want)) problems.push(`${part.table} ${row.id} types ${JSON.stringify(typed)} and reads ${JSON.stringify(reads)}`);
        }
        log(`  ${part.table}: ${rows.length} row(s), ${linked} linked, each reading the maker its text named${since ? `, and ${since} made since the switch, each linking one maker` : ""}`);
        if (link.options?.prefersSingleRecordLink !== true) hand.push(`in Airtable, ${part.table} → ${MAKER_FIELD} → turn off "Allow linking to multiple records".`);
    }
    log(`  ${MAKERS}: ${makerRows.length} row(s)`);
    if (!parts.some((p) => p.table === ASSET_CATEGORIES)) log(`  ${ASSET_CATEGORIES}: not this run's — its half takes --asset-categories once the deployment reads either shape`);
    if (problems.length > 0) {
        for (const p of problems) log(`  WRONG: ${p}`);
        return finish(1, `${problems.length} problem(s)`);
    }
    if (hand.length > 0) {
        for (const h of hand) log(`  HAND STEP: ${h}`);
        return finish(2, "a link allows several records until the hand step");
    }
    return finish(0, "the base holds the makers as this run leaves them");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
