// Every path CLAUDE.md and the notes' module lists name exists (#575).
//
// CLAUDE.md states the rules about the code as it stands and names the files that hold them: a
// module in the service layer list, the check that enforces a rule, the notes file to read first.
// A file that moves or goes leaves the rule pointing at nothing, and nothing fails when one does:
// #575 found the notes listing `lib/airtable/tools.js` among the lock's callers after #507 had
// deleted it, and naming scripts at the addresses #572 had moved them from.
//
// THE NOTES' MODULE LISTS ARE HELD AS CLAUDE.md IS. CLAUDE.md's service layer list held a line per
// module until the file neared its ceiling; it keeps the modules whose rule binds code outside
// their area, and every other line moved, unchanged, into the notes file the index binds its path
// to, under a `Modules` heading. Each such line names a module as it stands and is no record, so it
// is read here as it was while it stood in CLAUDE.md: from that heading to the next one.
//
// THE REST OF THE NOTES IS LEFT OUT ON A MEASUREMENT. CLAUDE.md carries no history by
// its own rule ("No phase, milestone or branch status, ever"), so every path in it is a present
// one: on the tree #575 began from, all 177 distinct paths in it resolved and none needed telling
// apart. The notes are where history goes. Of the 1,369 paths in them rooted at a top-level
// directory, 140 did not resolve, 101 of those in `tools.md` alone, and most are records — a
// script before #572 moved it into `ran/`, a module before #513 renamed it — true of the issue
// that wrote them. Holding the notes to this would mean marking each such record apart from a
// present path, by a convention none of those files uses, so it is not done; the present paths
// #575 met in the notes it read were corrected by hand.
//
// WHAT COUNTS AS A PATH. A span in backticks with no whitespace that is rooted at a top-level
// directory (`app/`, `lib/`, `scripts/`, `docs/`, `public/`, `components/`, `.github/`), a check
// named as CLAUDE.md names checks (`offline/x.mjs`, under `scripts/tests/`), or a notes file named
// bare (`naming.md`, under `docs/notes/`). A `path:name` names a binding as well, which has to
// appear in the file as a whole word. A span holding `*`, `{`, `<` or `…` is a pattern, not a path.
//
// WHAT IT CANNOT SEE. A bare file name — `Menu.js` after `app/components/Controls.js` — names no
// directory, so it is skipped rather than guessed at; a path written without backticks; and
// whether what a sentence says about a file that exists is true, which is every other kind of
// drift. A record naming a path that has gone fails here, and the place for a record is the notes.
//
// EXIT CODES, per `docs/notes/verification.md`: 0 all clear, 1 something failed.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { repoPath } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Every path CLAUDE.md and the notes' module lists name exists (#575)";

const ROOTED = /^(app|lib|scripts|docs|public|components|\.github)\//;
const PATTERN = /[*{<…]/;

/** Every span CLAUDE.md puts in backticks, in order. */
export function spansOf(text) {
    return [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
}

/** The repo path a span names and the binding it names in it, or null when it names no path. */
export function pathOf(span) {
    if (/\s/.test(span) || PATTERN.test(span)) return null;
    const [path, binding = null, ...rest] = span.split(":");
    if (rest.length > 0) return null;
    if (ROOTED.test(path)) return { span, path, binding };
    if (/^offline\/[\w.-]+\.mjs$/.test(path)) return { span, path: `scripts/tests/${path}`, binding };
    if (/^[a-z-]+\.md$/.test(path)) return { span, path: `docs/notes/${path}`, binding };
    return null;
}

/** A notes file's module list: the lines under its `Modules` heading, up to the next heading. Null with none. */
export function moduleListOf(text) {
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    const at = lines.findIndex((l) => /^#{2,3} Modules$/.test(l));
    if (at === -1) return null;
    const end = lines.findIndex((l, i) => i > at && /^#{1,6} /.test(l));
    return lines.slice(at + 1, end === -1 ? lines.length : end).join("\n");
}

/** What is wrong with each named path: a file that is not there, or a binding not in it. */
export function findingsOf(named, exists = (path) => existsSync(repoPath(path)), read = (path) => readFileSync(repoPath(path), "utf8")) {
    const findings = [];
    for (const { span, path, binding } of named) {
        if (!exists(path)) {
            findings.push(`${span}: no ${path}`);
            continue;
        }
        if (binding === null || path.endsWith("/")) continue;
        const escaped = binding.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (!new RegExp(`(^|[^\\w$])${escaped}($|[^\\w$])`).test(read(path))) findings.push(`${span}: ${path} has no ${binding}`);
    }
    return findings;
}

export function run({ check, assert, log }) {
    const claude = readFileSync(repoPath("CLAUDE.md"), "utf8");
    const spans = spansOf(claude);
    const named = spans.map(pathOf).filter(Boolean);
    const unique = [...new Map(named.map((n) => [n.span, n])).values()];

    log(`${spans.length} spans in backticks; ${named.length} name a path, ${unique.length} distinct`);
    const kinds = {
        rooted: unique.filter((n) => ROOTED.test(n.span)).length,
        offline: unique.filter((n) => n.span.startsWith("offline/")).length,
        notes: unique.filter((n) => n.path.startsWith("docs/notes/") && !n.span.startsWith("docs/")).length,
        bindings: unique.filter((n) => n.binding !== null).length,
    };
    log(`  ${kinds.rooted} rooted, ${kinds.offline} checks by their short name, ${kinds.notes} notes files by name, ${kinds.bindings} naming a binding`);

    // ANTI-VACUITY. "Nothing is missing" is also what a parse that found nothing reports, so the
    // parse has to be seen to find each kind, and its count of one prefix is held against a
    // second count made without the span pattern at all.
    log("");
    log("anti-vacuity — the spans were really read:");
    for (const [kind, count] of Object.entries(kinds)) assert(`  CLAUDE.md names at least one path of the kind ${kind}`, count > 0);
    for (const known of ["lib/airtableOps.js", "offline/notes-index.mjs", "naming.md", "lib/poPdf.js:HYE_BUYER_NAME"]) {
        assert(`  the parse found ${known}`, unique.some((n) => n.span === known));
    }
    check("  every `lib/ in the text begins a span the parse read", spans.filter((s) => s.startsWith("lib/")).length, claude.split("`lib/").length - 1);

    log("");
    log("every path CLAUDE.md names exists, and every binding it names is in its file:");
    check("  findings", findingsOf(unique).join("; ") || "none", "none");

    // The module lists, read the same way. Each finding names its notes file.
    const notesDir = "docs/notes";
    const lists = readdirSync(repoPath(notesDir))
        .filter((f) => f.endsWith(".md"))
        .sort()
        .map((file) => ({ file, list: moduleListOf(readFileSync(repoPath(`${notesDir}/${file}`), "utf8")) }))
        .filter(({ list }) => list !== null);
    const listed = lists.flatMap(({ file, list }) => [...new Map(spansOf(list).map(pathOf).filter(Boolean).map((n) => [n.span, { ...n, file }])).values()]);
    log("");
    log(`${lists.length} notes files carry a module list, naming ${listed.length} distinct paths between them`);

    // ANTI-VACUITY, as above: the lists have to be seen to be found and read, every list to name a
    // path, and the count of one prefix held against a count made without the span pattern.
    log("");
    log("anti-vacuity — the module lists were really read:");
    assert("  at least one notes file carries a module list", lists.length > 0);
    check("  module lists naming no path", lists.filter(({ file }) => !listed.some((n) => n.file === file)).map(({ file }) => file).join(", ") || "none", "none");
    assert("  the parse found lib/airtable/client.js in airtable-access.md's", listed.some((n) => n.span === "lib/airtable/client.js" && n.file === "airtable-access.md"));
    const listText = lists.map(({ list }) => list).join("\n");
    check("  every `lib/ in the lists begins a span the parse read", spansOf(listText).filter((s) => s.startsWith("lib/")).length, listText.split("`lib/").length - 1);

    log("");
    log("every path a module list names exists, and every binding it names is in its file:");
    check("  findings", listed.flatMap((n) => findingsOf([n]).map((f) => `${n.file}: ${f}`)).join("; ") || "none", "none");

    // The predicates on planted spans, so a check that passes is one that could have failed.
    log("");
    log("anti-vacuity — the predicates on planted spans:");
    check("  a check by its short name is under scripts/tests/", pathOf("offline/x.mjs")?.path, "scripts/tests/offline/x.mjs");
    check("  a notes file by its name is under docs/notes/", pathOf("naming.md")?.path, "docs/notes/naming.md");
    check("  a binding is split off its path", JSON.stringify(pathOf("lib/idSequence.server.js:mintDailyIds")), JSON.stringify({ span: "lib/idSequence.server.js:mintDailyIds", path: "lib/idSequence.server.js", binding: "mintDailyIds" }));
    check("  a pattern is no path", pathOf("lib/airtable/{table}.js"), null);
    check("  a glob is no path", pathOf("scripts/tests/verify-*.mjs"), null);
    check("  a bare file name is no path", pathOf("Menu.js"), null);
    check("  a sentence is no path", pathOf("lib/idSequence.server.js and more"), null);
    check("  a path that is not there is found", findingsOf([pathOf("lib/airtable/tools.js")]).join("; "), "lib/airtable/tools.js: no lib/airtable/tools.js");
    check("  a binding that is not in its file is found", findingsOf([pathOf("lib/idSequence.server.js:upsertTool")]).join("; "), "lib/idSequence.server.js:upsertTool: lib/idSequence.server.js has no upsertTool");
    check("  a binding met only inside a longer word is found", findingsOf([pathOf("lib/idSequence.server.js:mintDaily")]).join("; "), "lib/idSequence.server.js:mintDaily: lib/idSequence.server.js has no mintDaily");
    check("  a binding in its file passes", findingsOf([pathOf("lib/idSequence.server.js:mintDailyIds")]).join("; "), "");
    check("  a directory passes", findingsOf([pathOf("app/(assets)/")]).join("; "), "");
    const planted = "# T\n\nIntro `lib/intro.js`.\n\n### Modules\n\n- `lib/a.js` — x\r\n\n### Next\n\n- `lib/b.js` — y\n";
    check("  a module list runs from its heading to the next", moduleListOf(planted), "\n- `lib/a.js` — x\n");
    check("  a file with no Modules heading has no list", moduleListOf("# T\n\n### Modulesque\n\n- `lib/a.js` — x\n"), null);
    check("  a list ending the file runs to its end", moduleListOf("## Modules\n- `lib/a.js` — x"), "- `lib/a.js` — x");
}

if (isMain(import.meta.url)) standalone(title, run);
