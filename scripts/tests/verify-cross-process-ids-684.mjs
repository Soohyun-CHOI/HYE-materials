// Minted IDs under two processes writing at one instant (#684), against the base this run
// reaches — the test base unless the run names the live one (`lib/airtableBase.js`, #534).
//
// WHY THIS TIER, AND WHY TWO PROCESSES. `withKeyLock` serializes a mint inside one process, so
// nothing a single process can do reaches the gap: two writers in one process take turns. The
// duplicate needs two processes that each read the day's highest number before either writes,
// which is what two Vercel invocations are. So every trial here spawns two node children of this
// same file, each loaded and waiting, and lets them go at one shared instant; the duplicate it
// looks for was seen twice that way on this base (`HYE-ML-261119-02`, `HYE-GCR-261130-09`,
// `docs/notes/id-generation.md`).
//
// FOUR FAMILIES, EACH THE SHAPE OF ONE WAY AN ID IS MINTED.
//   ml        `Material Log` — a daily family, one ID per create, the first family the gap was seen on.
//   gcr       `GC Request Log` — a daily family, the second.
//   assets    `Assets` — the daily family minted in a batch, through `createAssets` itself, three to a
//             child; an Equipment & Tools family, and the one whose ID is printed on a label.
//   assetlog  `Asset Log` under one asset — a child ID, through `generateChildId`.
// The rows of the first, second and fourth carry the ID and, where the table has room, the run's
// tag; they reach no screen, having no job and no event. The assets are a fixture kind's.
//
// WHAT A TRIAL ASKS. Every row both children wrote holds an ID no other row of the run holds, and
// the ID a child was handed is the ID its row holds at the end of the run — so an ID, once a
// writer has it, does not move. Run against the code before #684 (`--root` naming a copy of that
// tree) the first fails, which is the gap measured; against the current code it must pass.
//
// AND IT MEASURES THE ONE PROPERTY THE FIX STANDS ON. A writer that reads again after its write is
// safe only if a read started after another process's write was answered sees that write. Each
// child reads its family's rows once more after its mint returns and says when it started; for
// every pair where one child's read started after the other's mint returned, the read must hold
// the other's rows. That is reported as a count of pairs, and a miss fails the run.
//
// Fixtures are deleted within the run through scripts/tests/_fixtures.mjs. On the live base the
// run is refused before its first write (#531): `Assets` and `Asset Log` hold the site's records
// there (`scripts/protectedTables.mjs`), so a run naming it ends on 2 having run nothing.
//
// Run from the repo root:
//   node --env-file=.env.local --experimental-loader ./scripts/esm-ext-loader.mjs \
//     scripts/tests/verify-cross-process-ids-684.mjs [--trials N] [--families ml,gcr,assets,assetlog] [--root DIR]
//
// Exit codes, per docs/notes/verification.md: 0 all clear, 1 something failed or a row was left
// on the base, 2 no failures but a part could not run.

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createFixtures } from "./_fixtures.mjs";
import { printProvenance } from "./_provenance.mjs";
import { refusesProtectedWrite } from "../protectedTables.mjs";

const SELF = fileURLToPath(import.meta.url);
const REPO = path.resolve(path.dirname(SELF), "..", "..");
const FAMILIES = ["ml", "gcr", "assets", "assetlog"];
const ASSETS_PER_CHILD = 3;
// A child's answer is the one stdout line opening with this: `AIRTABLE_OPS_LOG` makes the ops
// counter print its own lines at exit, after it, so "the last line" is not the answer.
const ANSWER_MARK = "@@684 ";

const argv = process.argv.slice(2);
if (argv[0] === "--child") {
    await runChild(JSON.parse(argv[1]));
} else {
    await runParent();
}

/** The value after `--name`, or `fallback`. */
function option(name, fallback) {
    const at = argv.indexOf(`--${name}`);
    return at >= 0 && at + 1 < argv.length ? argv[at + 1] : fallback;
}

/** One trial's child: load from `root`, wait for `startAt`, mint once, read once, print one line. */
async function runChild({ family, startAt, root, tag, fixture }) {
    const lib = (rel) => import(pathToFileURL(path.join(root, rel)).href);
    const { base, TABLES } = await lib("lib/airtable/client.js");
    const minting = await lib("lib/idSequence.server.js");
    const { ID_KINDS, dailyIdPrefix } = await lib("lib/idSequence.js");
    const { prefixMatch } = await lib("lib/airtableFormula.js");
    const { resetOps, snapshot } = await lib("lib/airtableOps.js");
    const { createAssets } = await lib("lib/airtable/assets.js");

    // Asked again here, of the base this child's own client reaches, since the child is
    // what writes. It ends with a code rather than `process.exit`, so nothing in this
    // file exits ahead of the cleanup below it.
    if (refusesProtectedWrite({ script: "verify-cross-process-ids-684 (child)", baseId: base.getId(), writes: [TABLES.ASSETS, TABLES.ASSET_LOG] })) {
        process.exitCode = 2;
        return;
    }

    const shape = {
        ml: { table: TABLES.MATERIAL_LOG, idField: ID_KINDS.MATERIAL_LOG.idField, prefix: dailyIdPrefix(ID_KINDS.MATERIAL_LOG, new Date()) },
        gcr: { table: TABLES.GC_REQUEST_LOG, idField: ID_KINDS.GC_REQUEST_LOG.idField, prefix: dailyIdPrefix(ID_KINDS.GC_REQUEST_LOG, new Date()) },
        assets: { table: TABLES.ASSETS, idField: ID_KINDS.ASSET.idField, prefix: dailyIdPrefix(ID_KINDS.ASSET, new Date()) },
        assetlog: { table: TABLES.ASSET_LOG, idField: "Asset Log ID", prefix: fixture.assetId },
    }[family];

    const wait = startAt - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));

    resetOps();
    const startedAt = Date.now();
    let rows;
    if (family === "ml") {
        const record = await minting.generateNextMaterialLogId((id) => base(TABLES.MATERIAL_LOG).create({ [shape.idField]: id, Notes: tag }));
        rows = [{ recordId: record.id, id: record.get(shape.idField) }];
    } else if (family === "gcr") {
        const record = await minting.generateNextGcRequestLogId((id) => base(TABLES.GC_REQUEST_LOG).create({ [shape.idField]: id, Notes: tag }));
        rows = [{ recordId: record.id, id: record.get(shape.idField) }];
    } else if (family === "assets") {
        const { created } = await createAssets({ categoryRecordId: fixture.categoryRecordId, jobRecordId: fixture.jobRecordId, count: ASSETS_PER_CHILD });
        rows = created.map((asset) => ({ recordId: asset.id, id: asset.assetId }));
    } else {
        const record = await minting.generateChildId(
            {
                parentTableName: TABLES.ASSETS,
                parentRecordId: fixture.assetRecordId,
                parentLinkFieldName: "Asset Log",
                childTableName: TABLES.ASSET_LOG,
                prefix: fixture.assetId,
            },
            (id) => base(TABLES.ASSET_LOG).create({ [shape.idField]: id, Asset: [fixture.assetRecordId] })
        );
        rows = [{ recordId: record.id, id: record.get(shape.idField) }];
    }
    const mintedAt = Date.now();
    const mintOps = snapshot().total;

    const readStartedAt = Date.now();
    const seen = (
        await base(shape.table)
            .select({ filterByFormula: prefixMatch(shape.idField, shape.prefix), fields: [shape.idField] })
            .all()
    ).map((record) => record.id);

    process.stdout.write(`${ANSWER_MARK}${JSON.stringify({ rows, startedAt, mintedAt, mintOps, readStartedAt, seen })}\n`);
}

/** Spawn one child with this process's own node flags; resolve its one line, or reject. */
function spawnChild(job) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [...process.execArgv, SELF, "--child", JSON.stringify(job)], {
            cwd: REPO,
            env: process.env,
            stdio: ["ignore", "pipe", "pipe"],
        });
        let out = "";
        let err = "";
        child.stdout.on("data", (chunk) => (out += chunk));
        child.stderr.on("data", (chunk) => (err += chunk));
        child.on("close", (code) => {
            const line = out.split("\n").find((l) => l.startsWith(ANSWER_MARK));
            try {
                if (code !== 0) throw new Error(`exit ${code}`);
                if (!line) throw new Error("no answer line");
                resolve(JSON.parse(line.slice(ANSWER_MARK.length)));
            } catch (error) {
                reject(new Error(`child (${job.family}) failed: ${error.message}\n${err.split("\n").filter((l) => !/ExperimentalWarning|--import|trace-warnings|MODULE_TYPELESS|Reparsing|eliminate this/.test(l)).join("\n")}`));
            }
        });
    });
}

async function runParent() {
    const { TABLES, base, findByRecordIds } = await import("../../lib/airtable/client.js");
    const { getJobByCode } = await import("../../lib/airtable/jobs.js");
    const { createAssets } = await import("../../lib/airtable/assets.js");
    const { ASSET_CATEGORY_FIELDS } = await import("../../lib/assetCategory.js");

    const root = path.resolve(option("root", REPO));
    const trials = Number(option("trials", "3"));
    const families = option("families", FAMILIES.join(",")).split(",");
    for (const family of families) if (!FAMILIES.includes(family)) throw new Error(`no family "${family}" — one of ${FAMILIES.join(", ")}`);
    if (!Number.isInteger(trials) || trials < 1) throw new Error(`--trials ${trials} is not a positive whole number`);

    printProvenance({
        title: "verify-cross-process-ids-684 — minted IDs under two processes writing at one instant",
        extra: [`children load the code at: ${root}${root === REPO ? " (this tree)" : ""}`],
    });

    let pass = true;
    let incomplete = false;
    const log = (text = "") => console.log(text);
    function assert(label, ok) {
        if (!ok) pass = false;
        log(`  ${ok ? "PASS" : "FAIL"}  ${label}`);
        return ok;
    }

    // Rows whose minted ID is the subject cannot carry the tag in that field, so the two log
    // tables are found by their `Notes` and the assets and their log rows are tracked by id and
    // reached through the fixture kind, the path `_fixtures.mjs` documents for minted ids. The log
    // rows are DISCOVERED by the tag rather than tracked: a child writes them, and a child that
    // dies before it answers leaves rows this process never held an id for.
    const fixtures = createFixtures({
        tag: "V684",
        buckets: [
            { name: "materialLog", table: TABLES.MATERIAL_LOG, label: "Material Log row", tagField: "Notes", discoverByTag: true },
            { name: "gcRequestLog", table: TABLES.GC_REQUEST_LOG, label: "GC Request Log row", tagField: "Notes", discoverByTag: true },
            { name: "assetLog", table: TABLES.ASSET_LOG, label: "Asset Log row" },
            { name: "assets", table: TABLES.ASSETS, label: "Asset", children: [{ link: "Asset Log", table: TABLES.ASSET_LOG, label: "Asset Log row" }] },
            {
                name: "kinds",
                table: TABLES.ASSET_CATEGORIES,
                label: "Asset kind",
                tagField: ASSET_CATEGORY_FIELDS.level3,
                children: [{ link: "Assets", table: TABLES.ASSETS, label: "Asset" }],
            },
        ],
    });
    const TAG = fixtures.TAG;
    const bucketOf = { ml: "materialLog", gcr: "gcRequestLog", assets: "assets", assetlog: "assetLog" };
    const tableOf = { ml: TABLES.MATERIAL_LOG, gcr: TABLES.GC_REQUEST_LOG, assets: TABLES.ASSETS, assetlog: TABLES.ASSET_LOG };
    const idFieldOf = { ml: "Material Log ID", gcr: "GC Request Log ID", assets: "Asset ID", assetlog: "Asset Log ID" };
    log(`run tag: ${TAG}; ${trials} trial(s) of ${families.join(", ")}`);
    log();

    let complete = false;
    const premise = { pairs: 0, held: 0 };
    const opsByFamily = {};
    try {
        const refused = refusesProtectedWrite({ script: "verify-cross-process-ids-684", baseId: base.getId(), writes: [TABLES.ASSET_CATEGORIES, TABLES.ASSETS, TABLES.ASSET_LOG] });
        const job = refused ? null : await getJobByCode("26-DEMO-01");
        if (refused) {
            log("SKIPPED — the races write into Assets and Asset Log, the site's records on the live base since #531.");
            incomplete = true;
        } else if (!job) {
            log("SKIPPED — needs Job 26-DEMO-01.");
            incomplete = true;
        } else {
            const kind = await base(TABLES.ASSET_CATEGORIES).create({ [ASSET_CATEGORY_FIELDS.level3]: `${TAG} race probe` });
            fixtures.track("kinds", kind.id);
            const fixture = { categoryRecordId: kind.id, jobRecordId: job.id };
            if (families.includes("assetlog")) {
                const { created } = await createAssets({ categoryRecordId: kind.id, jobRecordId: job.id, count: 1 });
                if (created.length !== 1) throw new Error("the fixture asset for the Asset Log race was not written");
                fixtures.track("assets", created[0].id);
                Object.assign(fixture, { assetRecordId: created[0].id, assetId: created[0].assetId });
            }

            const handedOut = [];
            const soloOps = {};
            for (const family of families) {
                log(`${family}:`);
                opsByFamily[family] = [];
                // One writer with no rival first: what a mint costs when nothing collides,
                // which is every mint but a race's.
                try {
                    const solo = await spawnChild({ family, startAt: Date.now() + 3000, root, tag: TAG, fixture });
                    for (const row of solo.rows) fixtures.track(bucketOf[family], row.recordId);
                    soloOps[family] = solo.mintOps;
                    handedOut.push(...solo.rows.map((row) => ({ ...row, family })));
                    log(`    alone: ${solo.rows.map((r) => r.id).join(" ")} (${solo.mintOps} ops, ${solo.mintedAt - solo.startedAt} ms)`);
                } catch (error) {
                    log(`    ${error.message}`);
                    assert("    the writer alone answered", false);
                }
                for (let trial = 1; trial <= trials; trial += 1) {
                    const startAt = Date.now() + 6000;
                    const job1 = { family, startAt, root, tag: TAG, fixture };
                    // Both outcomes of each child are kept by hand, and every one is read below.
                    const results = await Promise.all(
                        [spawnChild(job1), spawnChild(job1)].map((child) => child.then((value) => ({ value }), (reason) => ({ reason })))
                    );
                    const answered = results.filter((r) => !r.reason).map((r) => r.value);
                    for (const r of results) if (r.reason) log(`    ${r.reason.message}`);
                    for (const a of answered) for (const row of a.rows) fixtures.track(bucketOf[family], row.recordId);
                    if (answered.length < 2) {
                        assert(`trial ${trial}: both children answered`, false);
                        continue;
                    }
                    const rows = answered.flatMap((a, child) => a.rows.map((row) => ({ ...row, child })));
                    const holders = new Map();
                    for (const row of rows) holders.set(row.id, [...(holders.get(row.id) ?? []), row.recordId]);
                    const shared = [...holders.entries()].filter(([, ids]) => ids.length > 1);
                    log(`    trial ${trial}: ${answered.map((a, i) => `child ${i + 1} ${a.rows.map((r) => r.id).join(" ")} (${a.mintOps} ops, ${a.mintedAt - a.startedAt} ms)`).join("; ")}`);
                    assert(`    trial ${trial}: no two of the ${rows.length} rows hold one ID${shared.length ? ` — shared: ${shared.map(([id]) => id).join(", ")}` : ""}`, shared.length === 0);
                    for (const a of answered) opsByFamily[family].push(a.mintOps);
                    for (const [i, reader] of answered.entries()) {
                        const writer = answered[1 - i];
                        if (reader.readStartedAt <= writer.mintedAt) continue;
                        premise.pairs += 1;
                        if (writer.rows.every((row) => reader.seen.includes(row.recordId))) premise.held += 1;
                    }
                    handedOut.push(...rows.map((row) => ({ ...row, family })));
                }
            }

            log();
            log("an ID once handed to a writer is the ID its row holds now:");
            for (const family of families) {
                const mine = handedOut.filter((row) => row.family === family);
                if (mine.length === 0) continue;
                const now = await findByRecordIds(tableOf[family], mine.map((row) => row.recordId), { fields: [idFieldOf[family]] });
                const byRecord = new Map(now.map((record) => [record.id, record.get(idFieldOf[family])]));
                const moved = mine.filter((row) => byRecord.get(row.recordId) !== row.id);
                assert(`${family}: ${mine.length - moved.length} of ${mine.length} rows hold the ID their writer was handed${moved.length ? ` — moved: ${moved.map((row) => `${row.id}→${byRecord.get(row.recordId)}`).join(", ")}` : ""}`, moved.length === 0);
            }

            log();
            log("a read started after another process's write was answered sees that write:");
            assert(`${premise.held} of ${premise.pairs} such reads held the other child's rows`, premise.held === premise.pairs);
            if (premise.pairs === 0) {
                log("  (no pair had one read start after the other's mint returned, so the property went unmeasured)");
                incomplete = true;
            }
            log();
            log("operations per mint, as each child counted its own — alone, then in the races:");
            for (const [family, ops] of Object.entries(opsByFamily)) log(`  ${family}: alone ${soloOps[family] ?? "—"}; raced ${ops.join(", ")}`);
            complete = true;
        }
    } catch (error) {
        pass = false;
        log();
        log(`UNCAUGHT: ${error?.stack || error}`);
    }

    log();
    const teardown = await fixtures.teardown({ complete });
    log(fixtures.describe(teardown));

    log();
    log("=".repeat(60));
    const leaked = teardown.leaked.length > 0;
    if (!pass || leaked) {
        log(leaked ? "FAILED — and rows were left on the base, see above" : "FAILED");
        process.exit(1);
    }
    if (incomplete) {
        log("NO FAILURES, but a part could not run — see SKIPPED above");
        process.exit(2);
    }
    log("ALL CHECKS PASSED");
    process.exit(0);
}
