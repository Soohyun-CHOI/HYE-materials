// A request is raised and read per job alone, and the word for the level it skipped is gone (#708).
//
// `Purchase Requests."Job"` is the request's own link. The level that stood between a job and its
// requests went in one issue — its table's module, the page that made its rows, every read, every
// field on the request form and the order and request pages, and every word for it in code,
// comments, checks, seeds, notes and briefs. A concept removed that way most often comes back as
// prose: a comment, a brief or a seed written from memory of how things were. So this holds the
// word itself.
//
// THE WORD IS BARRED IN EVERY FILE THE REPOSITORY HOLDS, the English abstract noun with it, so no
// reader has to tell two senses apart and nothing has to be excused per sense. Every text file
// `git ls-files` reports, tracked or new, and every path's own name. FOUR KINDS OF PLACE KEEP IT,
// each a record of something that ran rather than a rule a reader could follow:
//   - `scripts/import/ran/` and `scripts/import/ledgers/` — the one-offs whose live run is done and
//     the rows they wrote. #708's own script names the fields it renamed and filled.
//   - `scripts/import/remove_demo_data_537_plan.mjs` and `offline/demo-data-removal-537.mjs` — the
//     rules #537's removal picked the live base's demo rows by, and the check that holds them, as
//     they ran.
//   - a line under `docs/notes/` that names #708 — the record of the removal itself.
//   - this file, which has to spell what it looks for.
// Each is asked to still exist and still hold the word, so an exemption cannot outlive its reason.
//
// WHAT IT CANNOT SEE: the base. The table and the request's two old fields stay on each base until
// they are deleted by hand after the merge and the deployment (`docs/notes/airtable-access.md`).
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Per job alone — the word for the level #708 removed is gone";

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SELF = "scripts/tests/offline/job-alone.mjs";

/** The word, every case and every ending: the noun, its plural, the adjective and the verb. */
const WORD = /disciplin/i;

/** The records that keep it, by directory. */
const RECORD_DIRS = ["scripts/import/ran/", "scripts/import/ledgers/"];

/** The records that keep it, by file. */
const RECORD_FILES = ["scripts/import/remove_demo_data_537_plan.mjs", "scripts/tests/offline/demo-data-removal-537.mjs", SELF];

/** Notes keep it on a line that names the issue that removed it. */
const NOTES_DIR = "docs/notes/";
const REMOVAL = "#708";

/** Every path git knows of or would add, NUL-separated so a space cannot split one. */
function repoFiles() {
    const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
        cwd: REPO_ROOT,
        maxBuffer: 1 << 28,
        encoding: "buffer",
    });
    return [...new Set(out.toString("utf8").split("\0").filter(Boolean))].sort();
}

/** A file's text, or null for one that is gone from the working tree or is not text. */
function textOf(path) {
    const full = join(REPO_ROOT, path);
    if (!existsSync(full) || !statSync(full).isFile()) return null;
    const bytes = readFileSync(full);
    if (bytes.includes(0)) return null;
    return bytes.toString("utf8");
}

/** Whether `path` is one of the records, and so keeps the word. */
function isRecord(path) {
    return RECORD_DIRS.some((dir) => path.startsWith(dir)) || RECORD_FILES.includes(path);
}

/** The lines of `text` that carry the word and are not excused, as `path:line text`. */
export function offendingLines(path, text) {
    if (isRecord(path)) return [];
    const out = [];
    text.split(/\r?\n/).forEach((line, i) => {
        if (!WORD.test(line)) return;
        if (path.startsWith(NOTES_DIR) && line.includes(REMOVAL)) return;
        out.push(`${path}:${i + 1} ${line.trim().slice(0, 120)}`);
    });
    return out;
}

export function run({ check, assert, log }) {
    const paths = repoFiles();
    const texts = new Map();
    for (const path of paths) {
        const text = textOf(path);
        if (text !== null) texts.set(path, text);
    }

    // ── anti-vacuity: the walk reaches what it is about ──────────────────────
    log("the walk reaches every kind of file the word was in:");
    assert(`listed ${paths.length} paths, read ${texts.size} as text`, texts.size > 500);
    for (const known of [
        "CLAUDE.md",
        "app/prs/new/actions.js",
        "lib/airtable/purchaseRequests.js",
        "docs/briefs/prs-new.md",
        "docs/notes/purchase-requests.md",
        "scripts/demo/seed_full_demo.mjs",
        "scripts/tests/verify-deliveries-162.mjs",
        SELF,
    ]) {
        assert(`  reads ${known}`, texts.has(known));
    }
    // A file new to the tree is read too: before its first commit is when a new file brings the
    // word back. On a clean checkout there is none, and this asks nothing.
    const untracked = execFileSync("git", ["ls-files", "-z", "--others", "--exclude-standard"], { cwd: REPO_ROOT, encoding: "utf8" })
        .split("\0")
        .filter(Boolean);
    assert(`  and every file git does not track yet (${untracked.length})`, untracked.every((path) => paths.includes(path)));

    // ── the matcher ──────────────────────────────────────────────────────────
    log("");
    log("the matcher sees every form of the word, and nothing else:");
    const forms = ["Disciplines", "DISCIPLINE_NAME", "disciplineId", "a disciplined approach", "getPRsByDiscipline"];
    check("every form is seen", forms.filter((f) => WORD.test(f)).length, forms.length);
    check("  and neighbors are not", ["discipleship", "Job", "principle", "Line Label"].filter((f) => WORD.test(f)).length, 0);
    check(
        "a notes line naming the removal is excused",
        offendingLines("docs/notes/naming.md", `- the level's table went (${REMOVAL}) — Disciplines`).length,
        0
    );
    check("  but the same line in a brief is not", offendingLines("docs/briefs/prs-new.md", `- Disciplines (${REMOVAL})`).length, 1);
    check("  and a notes line naming another issue is not", offendingLines("docs/notes/naming.md", "- a Discipline (#280)").length, 1);
    check("a record keeps it", offendingLines("scripts/import/ran/add_pr_job_708.mjs", "Discipline").length, 0);
    check("  and a file beside the records does not", offendingLines("scripts/import/add_unit_options.py", "Discipline").length, 1);

    // ── the rule ─────────────────────────────────────────────────────────────
    log("");
    log("no file and no path carries the word outside the records:");
    const offenders = [...texts].flatMap(([path, text]) => offendingLines(path, text));
    offenders.slice(0, 20).forEach((o) => log(`    ${o}`));
    check(`lines carrying the word${offenders.length ? ` (${offenders.length})` : ""}`, offenders.length, 0);
    const named = paths.filter((path) => WORD.test(path) && !isRecord(path));
    named.slice(0, 10).forEach((p) => log(`    ${p}`));
    check(`paths carrying the word${named.length ? ` (${named.length})` : ""}`, named.length, 0);

    // ── the exemptions still stand on something ──────────────────────────────
    log("");
    log("each record that keeps the word still exists and still holds it:");
    for (const dir of RECORD_DIRS) {
        const held = [...texts].filter(([path, text]) => path.startsWith(dir) && WORD.test(text)).length;
        assert(`${dir} holds it (${held} files)`, held > 0);
    }
    for (const file of RECORD_FILES) {
        assert(`${file} holds it`, WORD.test(texts.get(file) ?? ""));
    }
    const noted = [...texts]
        .filter(([path]) => path.startsWith(NOTES_DIR))
        .flatMap(([, text]) => text.split(/\r?\n/).filter((line) => WORD.test(line)));
    check(`${NOTES_DIR} records the removal, on lines naming ${REMOVAL}`, noted.length > 0 && noted.every((line) => line.includes(REMOVAL)), true);
}

if (isMain(import.meta.url)) standalone(title, run);
