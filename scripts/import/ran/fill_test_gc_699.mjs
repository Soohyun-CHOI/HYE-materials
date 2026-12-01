// Gives the TEST base's requests to GC and GC-furnished deliveries recorded before #699 a GC (#699).
//
// WHY. Since #699 a request to GC and a GC-furnished delivery each name the GC they are for, and a
// delivery is GC-furnished BY naming one — `Deliveries."GC"` took over from #694's `GC Furnished`
// checkbox. The rows recorded before hold none: on the test base 8 `Requested` rows of `GC Request
// Log` on `26-DEMO-08` and `26-DEMO-09` and one GC-furnished delivery, `HYE-DL-261130-09`, read
// 2026-12-01; the live base held neither (0 rows each, read the same day). Soo chose one test GC for
// all of them, and linking it to the two jobs, so the jobs do not read as working under no GC.
//
// WHAT IT WRITES, IN ORDER, each only where it is missing:
//   1. a `GCs` row named `Test GC`;
//   2. `Test GC` added to `Jobs."GCs"` of every job holding a row below — added, never replacing;
//   3. `GC Request Log."GC"` on every `Requested` row holding none;
//   4. `Deliveries."GC"` on every delivery whose `GC Furnished` is ticked and holding none.
// No number is written: a row recorded before #699 carries no `GC Material Code`, and the screens say
// none. `GC Furnished` is left as it is, since the code on main still reads it until #699 deploys.
//
// AND, FOR A WALK (`--walk-job=<Job Code>`), it makes `Test GC 2` too and links both to that job,
// which has to be one this issue made for checking rather than a demo job of another issue's.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/fill_test_gc_699-test-<at>.jsonl`,
// a line per write with what the cell held, before it is sent — so the ledger is also the revert.
//
// Usage (from the repo root):
//   node --env-file=.env.local --experimental-loader ./scripts/esm-ext-loader.mjs scripts/import/ran/fill_test_gc_699.mjs           (dry run)
//   node --env-file=.env.local --experimental-loader ./scripts/esm-ext-loader.mjs scripts/import/ran/fill_test_gc_699.mjs --apply
//   … --walk-job=26-DEMO-10 --apply
//
// Exit codes, per docs/notes/verification.md: 0 every row reads as this run leaves it, 1 something
// failed or the run was refused, 2 a dry run with something still to write.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

const SCRIPT = "fill_test_gc_699";
const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");
const TEST_GC = "Test GC";
const SECOND_GC = "Test GC 2";
/** The demo jobs of other issues, which the walk may not name: their rows are #693's, #694's and older. */
const OTHER_ISSUES_JOBS = /^26-DEMO-0[1-9]$/;

let ledger = null;

function log(line = "") {
    console.log(line);
}

function note(entry) {
    if (!ledger) {
        mkdirSync(LEDGER_DIR, { recursive: true });
        ledger = join(LEDGER_DIR, `${SCRIPT}-test-${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`);
        log(`  ledger: ${ledger}`);
    }
    appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n");
}

async function main() {
    const apply = process.argv.includes("--apply");
    const walkJobCode = (process.argv.find((a) => a.startsWith("--walk-job=")) ?? "").slice("--walk-job=".length);
    let airtable;
    try {
        airtable = resolveAirtableBase();
    } catch (error) {
        log(`${error.message} — run with --env-file=.env.local`);
        return 1;
    }
    log(`${SCRIPT} — ${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    if (airtable.live) {
        log("  REFUSED: the live base holds no request to GC and no delivery (read 2026-12-01), and a test GC is the test base's alone.");
        return 1;
    }
    if (walkJobCode && OTHER_ISSUES_JOBS.test(walkJobCode)) {
        log(`  REFUSED: ${walkJobCode} holds another issue's walk; a walk job here is one this issue made.`);
        return 1;
    }

    // Imported after the base is resolved: the client throws at load without its key.
    const { base, TABLES } = await import("../../../lib/airtable/client.js");

    const [gcs, jobs, entries, deliveries] = await Promise.all([
        base(TABLES.GCS).select({ fields: ["GC Name"] }).all(),
        base(TABLES.JOBS).select({ fields: ["Job Code", "GCs"] }).all(),
        base(TABLES.GC_REQUEST_LOG).select({ fields: ["GC Request Log ID", "Job", "Event", "GC"] }).all(),
        base(TABLES.DELIVERIES).select({ fields: ["Delivery ID", "Job", "GC Furnished", "GC"] }).all(),
    ]);
    const gcNamed = (name) => gcs.filter((gc) => gc.get("GC Name") === name);
    for (const name of [TEST_GC, SECOND_GC]) {
        if (gcNamed(name).length > 1) {
            log(`  STOPPED: ${gcNamed(name).length} GCs are named ${name}; nothing was written.`);
            return 1;
        }
    }
    const jobByCode = new Map(jobs.map((job) => [job.get("Job Code"), job]));
    const walkJob = walkJobCode ? jobByCode.get(walkJobCode) : null;
    if (walkJobCode && !walkJob) {
        log(`  STOPPED: no job ${walkJobCode}; nothing was written.`);
        return 1;
    }

    const requests = entries.filter((e) => e.get("Event") === "Requested" && !(e.get("GC") ?? []).length);
    const furnished = deliveries.filter((d) => d.get("GC Furnished") === true && !(d.get("GC") ?? []).length);
    const fillJobIds = new Set([...requests, ...furnished].map((row) => (row.get("Job") ?? [])[0]).filter(Boolean));
    const jobCodeOf = (id) => jobs.find((job) => job.id === id)?.get("Job Code") ?? id;

    log(`  ${TEST_GC}: ${gcNamed(TEST_GC).length ? "stands" : "to make"}`);
    log(`  requests to GC with no GC: ${requests.length} (${requests.map((r) => r.get("GC Request Log ID")).join(", ") || "none"})`);
    log(`  GC-furnished deliveries with no GC: ${furnished.length} (${furnished.map((d) => d.get("Delivery ID")).join(", ") || "none"})`);
    log(`  jobs holding them: ${[...fillJobIds].map(jobCodeOf).join(", ") || "none"}`);
    if (walkJob) log(`  walk job ${walkJobCode}: ${TEST_GC} and ${SECOND_GC} linked to it`);

    const testGcId = gcNamed(TEST_GC)[0]?.id ?? null;
    const missingLinks = (gcId, jobIds) =>
        [...jobIds].map((id) => jobs.find((job) => job.id === id)).filter((job) => !gcId || !(job.get("GCs") ?? []).includes(gcId));
    const toLink = missingLinks(testGcId, fillJobIds);
    const pending = !testGcId || toLink.length > 0 || requests.length > 0 || furnished.length > 0 || Boolean(walkJob);
    if (!apply) return pending ? 2 : 0;

    // 1. the GC
    let gcId = testGcId;
    if (!gcId) {
        note({ kind: "create", table: TABLES.GCS, fields: { "GC Name": TEST_GC } });
        gcId = (await base(TABLES.GCS).create([{ fields: { "GC Name": TEST_GC } }]))[0].id;
        log(`  made ${TEST_GC} ${gcId}`);
    }
    // 2. the jobs, added to and never replaced
    for (const job of missingLinks(gcId, fillJobIds)) {
        const before = job.get("GCs") ?? [];
        note({ kind: "update", table: TABLES.JOBS, id: job.id, field: "GCs", before, after: [...before, gcId] });
        await base(TABLES.JOBS).update([{ id: job.id, fields: { GCs: [...before, gcId] } }]);
        log(`  linked ${TEST_GC} to ${job.get("Job Code")}`);
    }
    // 3. and 4. the rows, ten to a request
    for (const [table, rows, label] of [
        [TABLES.GC_REQUEST_LOG, requests, "GC Request Log ID"],
        [TABLES.DELIVERIES, furnished, "Delivery ID"],
    ]) {
        for (let i = 0; i < rows.length; i += 10) {
            const chunk = rows.slice(i, i + 10);
            for (const row of chunk) note({ kind: "update", table, id: row.id, label: row.get(label), field: "GC", before: [], after: [gcId] });
            await base(table).update(chunk.map((row) => ({ id: row.id, fields: { GC: [gcId] } })));
        }
        log(`  gave ${rows.length} ${table} row(s) ${TEST_GC}`);
    }
    // The walk's job: both GCs, the second made if missing.
    if (walkJob) {
        let secondId = gcNamed(SECOND_GC)[0]?.id ?? null;
        if (!secondId) {
            note({ kind: "create", table: TABLES.GCS, fields: { "GC Name": SECOND_GC } });
            secondId = (await base(TABLES.GCS).create([{ fields: { "GC Name": SECOND_GC } }]))[0].id;
            log(`  made ${SECOND_GC} ${secondId}`);
        }
        const before = walkJob.get("GCs") ?? [];
        const after = [...new Set([...before, gcId, secondId])];
        if (after.length !== before.length) {
            note({ kind: "update", table: TABLES.JOBS, id: walkJob.id, field: "GCs", before, after });
            await base(TABLES.JOBS).update([{ id: walkJob.id, fields: { GCs: after } }]);
            log(`  linked ${TEST_GC} and ${SECOND_GC} to ${walkJobCode}`);
        }
    }

    // Read back.
    const [entriesAfter, deliveriesAfter, jobsAfter] = await Promise.all([
        base(TABLES.GC_REQUEST_LOG).select({ fields: ["Event", "GC", "Job"] }).all(),
        base(TABLES.DELIVERIES).select({ fields: ["GC Furnished", "GC", "Job"] }).all(),
        base(TABLES.JOBS).select({ fields: ["Job Code", "GCs"] }).all(),
    ]);
    const wrong = [];
    for (const e of entriesAfter) if (e.get("Event") === "Requested" && !(e.get("GC") ?? []).length) wrong.push(`request ${e.id} names no GC`);
    for (const d of deliveriesAfter) if (d.get("GC Furnished") === true && !(d.get("GC") ?? []).length) wrong.push(`delivery ${d.id} names no GC`);
    for (const row of [...entriesAfter, ...deliveriesAfter]) {
        const gc = (row.get("GC") ?? [])[0];
        const job = jobsAfter.find((j) => j.id === (row.get("Job") ?? [])[0]);
        if (gc && !(job?.get("GCs") ?? []).includes(gc)) wrong.push(`${row.id} names a GC its job ${job?.get("Job Code")} is not linked to`);
    }
    for (const p of wrong) log(`  WRONG: ${p}`);
    log(wrong.length ? `  ${wrong.length} problem(s)` : "  re-read: every request and GC-furnished delivery names a GC its job is linked to");
    return wrong.length ? 1 : 0;
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
