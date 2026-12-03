// Gives every Issued row on the TEST base that names no usage address the address its stock left
// (#717), so every Issued row names where its materials were used and nothing reads a blank one.
//
// WHY. `Material Log."Usage Address"` arrived with #717, and an Issued row recorded before it names
// none. The form starts on the address the stock leaves and most issues keep it, so that is what the
// earlier rows take, at Soo's choice; leaving them blank would have every screen and count handle a
// second case. The live base held no Material Log row when the field was made (0 rows, read
// 2026-12-03), so the gap is the test base's alone, and this refuses to write the live one.
//
// IT IS RUN TWICE: once when the field is made, and once more after #717 is merged and deployed.
// Until then `test.hyeusa.com` and every checkout on main record issues with main's code, which
// writes no usage address; the second run fills those. A row that names one is never touched.
//
// WHAT IT WRITES. `Material Log."Usage Address"`, on an Issued row whose cell is empty, to the one
// record its `Address` names. An Issued row with no address stops the run before any write, naming
// the row. Ten rows per request, the batch form.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/fill_usage_addresses_717-test-<at>.jsonl`,
// a line per row with the address it takes, before the first request. Each row's cell was empty,
// so the ledger is also the revert: empty the cells it names.
//
// Usage (from the repo root):
//   node --env-file=.env.local scripts/import/ran/fill_usage_addresses_717.mjs           (dry run)
//   node --env-file=.env.local scripts/import/ran/fill_usage_addresses_717.mjs --apply
//
// No loader flag: this file imports only built-ins and the base's module.
//
// Airtable PAT scopes: data.records:read, data.records:write.
//
// Exit codes, per docs/notes/verification.md: 0 every Issued row names a usage address, 1 something
// failed or the run was refused, 2 a dry run with rows still to fill.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

const SCRIPT = "fill_usage_addresses_717";
const API_ROOT = "https://api.airtable.com/v0";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");
const TABLE_NAME = "Material Log";

let airtable = null;
let calls = 0;

function log(line = "") {
    console.log(line);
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

/** Every Issued row, with the three fields this reads. */
async function issuedRows() {
    const rows = [];
    let offset = "";
    const fields = ["Material Log ID", "Address", "Usage Address"].map((f) => `fields%5B%5D=${encodeURIComponent(f)}`).join("&");
    const formula = encodeURIComponent("{Event}='Issued'");
    do {
        const page = await request("GET", `/${airtable.baseId}/${encodeURIComponent(TABLE_NAME)}?pageSize=100&${fields}&filterByFormula=${formula}${offset ? `&offset=${offset}` : ""}`);
        rows.push(...page.records);
        offset = page.offset ?? "";
    } while (offset);
    return rows;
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
    log(`${SCRIPT} — ${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);

    const rows = await issuedRows();
    const blank = rows.filter((row) => (row.fields["Usage Address"] ?? []).length === 0);
    log(`  ${rows.length} Issued row(s), ${blank.length} naming no usage address`);
    const noAddress = blank.filter((row) => (row.fields.Address ?? []).length !== 1);
    if (noAddress.length > 0) {
        for (const row of noAddress) log(`  STOPPED: ${row.fields["Material Log ID"] ?? row.id} (${row.id}) names ${(row.fields.Address ?? []).length} addresses, not one`);
        log("  Nothing was written.");
        return finish(1, "an Issued row is not the one this expects");
    }
    if (blank.length === 0) return finish(0, "every Issued row names a usage address");
    if (airtable.live) {
        log("  REFUSED: the live base held no Material Log row when the field was made (read 2026-12-03); a row there is the site's, and filling it is Soo's call.");
        return finish(1, "refused on the live base");
    }
    if (!apply) {
        for (const row of blank) log(`  would fill ${row.fields["Material Log ID"]} (${row.id}) with its Address ${row.fields.Address[0]}`);
        return finish(2, "dry run");
    }

    mkdirSync(LEDGER_DIR, { recursive: true });
    const ledger = join(LEDGER_DIR, `${SCRIPT}-test-${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`);
    log(`  ledger: ${ledger}`);
    for (const row of blank) {
        appendFileSync(ledger, JSON.stringify({ id: row.id, materialLogId: row.fields["Material Log ID"], usageAddress: row.fields.Address[0], before: [] }) + "\n");
    }
    for (let i = 0; i < blank.length; i += 10) {
        const chunk = blank.slice(i, i + 10);
        await request("PATCH", `/${airtable.baseId}/${encodeURIComponent(TABLE_NAME)}`, {
            records: chunk.map((row) => ({ id: row.id, fields: { "Usage Address": [row.fields.Address[0]] } })),
        });
        log(`  filled ${chunk.map((row) => row.fields["Material Log ID"]).join(", ")}`);
    }

    // Read back: every Issued row names a usage address, and each filled one names its own Address.
    const after = await issuedRows();
    const filled = new Map(blank.map((row) => [row.id, row.fields.Address[0]]));
    const wrong = after.filter((row) => {
        const usage = row.fields["Usage Address"] ?? [];
        if (usage.length !== 1) return true;
        return filled.has(row.id) && usage[0] !== filled.get(row.id);
    });
    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const row of wrong) log(`  WRONG: ${row.fields["Material Log ID"]} (${row.id}) names ${JSON.stringify(row.fields["Usage Address"] ?? [])}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    log(`  ${after.length} Issued row(s), each naming one usage address; ${blank.length} filled with their own Address`);
    return finish(0, "every Issued row names a usage address");
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
