// Every filterByFormula interpolation goes through formulaString (#159).
//
// FAIL-CLOSED, in the shape authz-structure.mjs set: this does not hunt for
// known-bad call sites, it enumerates every `filterByFormula` in lib/ and app/
// and requires each interpolated expression to be either escaped or listed as an
// exemption with a reason. A new lookup written next month is covered without
// anyone remembering to register it, and an interpolation nobody thought about
// fails rather than passing by not being looked for.
//
// The two halves it proves:
//   1. Behavior of the escape itself — formulaString is pure and imports
//      nothing, so its actual output is pinned here, including the replace order
//      and the hostile inputs measured against the live parser in #159.
//   2. Shape of every call site — parsed, not text-matched.
//
// WHAT THIS DOES NOT PROVE. Read this before treating a pass as safety:
//   - Source shape is not execution. It proves the TEXT at a call site wraps the
//     value in formulaString, not that the value which reached Airtable was
//     escaped. `formulaString(mangle(v))` passes. A value transformed before the
//     call passes.
//   - It cannot judge whether the escape is SUFFICIENT. Two characters being the
//     complete set for Airtable's double-quoted literal is a property of
//     Airtable's parser, not of this repo, and only a credentialed run against
//     the live base can test it — scripts/tests/verify-formula-escaping-159.mjs.
//     This file pins what formulaString does; that one pins that it is enough.
//   - An exemption is checked by NAME only. `PO_WITHDRAWN_STATUS` is on the list
//     because it is a module constant, but nothing here verifies that the
//     binding is really a const, or that nothing reassigns it. Same weakness
//     #147 recorded for its own exemptions: an exemption is worth less than a
//     wrapper, so the list is meant to stay short.
//   - Scope is lib/ and app/ only. scripts/ is excluded, and the basis is the
//     provenance of the values that are actually there rather than "a developer
//     typed them" (#159 checked, and none of them is a typed argument):
//       * scripts/demo/ and scripts/import/ build NO formula at all. The Python
//         importers query Airtable with fields[]/pageSize/offset and no filter,
//         and dedupe in Python. make-invoice-pdf.mjs takes a PO ID from argv but
//         hands it to getPOById, which escapes — it builds no formula itself.
//       * The only formulas under scripts/ are four in scripts/tests/, and every
//         interpolated value originates INSIDE the script: the run tag the
//         fixture helper generated (_fixtures.mjs, via prefixMatch), an
//         already-escaped value (verify-materials-cache-18.mjs, via
//         formulaString), a predicate its own callers build
//         (verify-invoice-ids-164.mjs), or a deliberately hostile literal, which
//         is the point of the file (verify-formula-escaping-159.mjs). No
//         process.argv reaches any of them. Re-counted in #174, which deleted
//         the two scripts this list used to cite.
//     So there is presently nothing here to catch. It is still a real limit: an
//     unescaped interpolation in a NEW script will not be caught, and if a script
//     ever interpolates a value read from a file or from Airtable, that is a
//     different case from any of the above and the scope should be revisited.
//   - Only `filterByFormula` is inspected. No other Airtable option takes a
//     formula today.

import { andSearchAll, changedSince, formulaString, isFormulaNumber, orByField, orByRecordId, orByRows, prefixMatch } from "../../../lib/airtableFormula.js";
import { isMain, standalone } from "./_harness.mjs";
import { listJsFiles, parseFile, repoPath, resolveFunction, toPosix, REPO_ROOT, walk } from "./_ast.mjs";

export const title = "filterByFormula escaping — every interpolation (#159)";

const SEARCH_DIRS = ["lib", "app"];

/**
 * Interpolations allowed WITHOUT formulaString, each with the reason. Keyed by
 * the exact source text of the interpolated expression.
 *
 * Every entry is a precedent the next author can copy, so the bar is "no
 * user-supplied value can reach this", not "this looked safe to me".
 */
const ALLOWED_RAW = {
    PO_NOT_WITHDRAWN:
        'module constant in purchaseOrders.js — the fragment `{Status} != "Withdrawn"`, ' +
        "built from PO_WITHDRAWN_STATUS, the Airtable select option's own name; no " +
        "caller supplies it and no user input reaches it. REPLACED the narrower " +
        "PO_WITHDRAWN_STATUS entry in #168, which moved that interpolation into this " +
        "one shared fragment so the invoice-side readers cannot answer differently " +
        "about the same PO — two of them then, three since #244. The list stays at " +
        "one entry rather than gaining a second",
};

/** The canonical module. A local helper of the same name must not satisfy this. */
const CANONICAL_IMPORT = /(\.\.\/)+airtableFormula|@\/lib\/airtableFormula|\.\/airtableFormula/;

function sourceOf(source, node) {
    return source.slice(node.start, node.end);
}

/**
 * The escape boundaries this check accepts, all exported from
 * lib/airtableFormula.js.
 *
 * `formulaString` escapes ONE value. The two OR-list builders exist because a
 * batched read interpolates a joined LIST, and a `chunk.map(...).join()` at the
 * call site is invisible to this check — it would fail closed, correctly, since
 * the AST cannot see whether anything inside was escaped (#19 hit exactly that).
 * Moving the list-building next to the escape makes it one audited
 * implementation instead of a per-call-site exemption saying "trust the code
 * inside", which is the weak shape #147 warned about.
 *
 * Adding a name here widens what passes, so each must be a function whose entire
 * job is escaping, living in that module, with its own behavioral cases below.
 */
const ESCAPE_BUILDERS = new Set(["formulaString", "orByRecordId", "orByField", "orByRows", "andSearchAll", "prefixMatch", "changedSince"]);

/**
 * Builders that return a COMPLETE formula, so a bare call to one is an accepted
 * value for filterByFormula on its own — no template literal involved.
 *
 * This is stronger than the template-literal form, not weaker: there the check
 * verifies each hole is escaped and takes the surrounding text on trust, whereas
 * here the entire string comes from the audited module. formulaString is
 * deliberately absent — it escapes a value, it does not produce a predicate.
 */
const WHOLE_FORMULA_BUILDERS = new Set(["orByRecordId", "orByField", "orByRows", "andSearchAll", "prefixMatch", "changedSince"]);

function isEscapeBuilderCall(node) {
    return (
        node.type === "CallExpression" &&
        node.callee.type === "Identifier" &&
        ESCAPE_BUILDERS.has(node.callee.name)
    );
}

/** Every filterByFormula property in one parsed file. */
function findFilterProperties({ ast, source }) {
    const found = [];
    walk(ast, (node) => {
        if (node.type !== "Property") return;
        const key = node.key;
        const name = key?.type === "Identifier" ? key.name : key?.type === "Literal" ? key.value : null;
        if (name !== "filterByFormula") return;
        found.push({ node, value: node.value, text: sourceOf(source, node.value) });
    });
    return found;
}

function importsCanonicalFormulaString({ ast }) {
    let ok = false;
    walk(ast, (node) => {
        if (node.type !== "ImportDeclaration") return;
        if (!CANONICAL_IMPORT.test(node.source.value)) return;
        for (const spec of node.specifiers) {
            if (spec.type === "ImportSpecifier" && ESCAPE_BUILDERS.has(spec.imported.name)) ok = true;
        }
    });
    return ok;
}

export function run({ check, log, assert }) {
    // --- Part 1: the escape's own behavior ------------------------------
    log("the escape itself (pure, so pinnable here):");
    check("a double quote is escaped", formulaString('2"'), '2\\"');
    check("a backslash is escaped", formulaString("a\\b"), "a\\\\b");
    // Order matters and is the one way to get this wrong: quote-first would let
    // the backslash pass re-escape the backslashes it just added, yielding
    // `a\\"b` — a literal backslash followed by a LIVE terminator.
    check("backslash runs first, so its own output is not re-escaped", formulaString('a"b'), 'a\\"b');
    check("a value that is only a quote", formulaString('"'), '\\"');
    check("backslash before a quote keeps both", formulaString('a\\"b'), 'a\\\\\\"b');
    check("nullish becomes an empty string", formulaString(undefined), "");
    check("null becomes an empty string, not the word", formulaString(null), "");
    check("a number is stringified", formulaString(42), "42");

    log("");
    log("the hostile values #159 measured against the live parser — all inert:");
    // Each of these was run read-only against the base and matched nothing.
    // Pinned here so a change to the escape has to break a named case.
    check(
        "the tautology loses its quotes",
        formulaString('" & {Vendor Name} & "'),
        '\\" & {Vendor Name} & \\"'
    );
    check("formula code is defanged", formulaString('IF(1, "x", "y")'), 'IF(1, \\"x\\", \\"y\\")');
    // Not escaped, and measured not to need it: inside a double-quoted literal
    // these are ordinary characters. Recorded as cases so "why isn't this
    // escaped" has an answer.
    check("a field reference is left alone (inert inside a literal)", formulaString("{Token}"), "{Token}");
    check("a single quote is left alone", formulaString("it's"), "it's");
    check("an ampersand is left alone", formulaString("a & b"), "a & b");
    check("a real newline is left alone", formulaString("a\nb"), "a\nb");

    log("");
    log("the OR-list builders — one audited boundary, not a per-site exemption:");
    check(
        "orByRecordId wraps and escapes every id",
        orByRecordId(["recA", 'rec"B']),
        'OR(RECORD_ID() = "recA", RECORD_ID() = "rec\\"B")'
    );
    // An empty list must match NOTHING rather than everything: Airtable rejects a
    // bare OR(), and a caller with no ids wants no rows, not the whole table.
    check("an empty id list matches nothing", orByRecordId([]), "FALSE()");
    check("nullish ids are dropped", orByRecordId(["recA", null, undefined]), 'OR(RECORD_ID() = "recA")');
    check(
        "orByField escapes each value and keeps the field a reference",
        orByField("Material Record ID", ["recA", 'a"b']),
        'OR({Material Record ID} = "recA", {Material Record ID} = "a\\"b")'
    );
    check("an empty value list matches nothing", orByField("F", []), "FALSE()");
    // #699 — a GC's number compared ignoring case: the field lowered in the formula, the value
    // lowered before it is escaped, and still escaped.
    check(
        "orByField ignoringCase lowers both sides and still escapes",
        orByField("GC Material Code", ["AB-1", 'x"Y'], { ignoringCase: true }),
        'OR(LOWER({GC Material Code}) = "ab-1", LOWER({GC Material Code}) = "x\\"y")'
    );
    // The field name is a {reference}, not a string literal, so escaping it would
    // be wrong. It is always our own constant, so a brace in it is a bug: the
    // builder refuses rather than emitting a formula that means something else.
    const refuses = (fn) => {
        try {
            fn();
            return "accepted";
        } catch {
            return "refused";
        }
    };
    check(
        "a field name containing a brace is refused, not escaped",
        refuses(() => orByField('F} = "x" OR {G', ["v"])),
        "refused"
    );
    check("an empty field name is refused", refuses(() => orByField("", ["v"])), "refused");
    check("a non-string field name is refused", refuses(() => orByField(null, ["v"])), "refused");
    // AND, not OR: another typed word must narrow the result, never widen it.
    check(
        "andSearchAll ANDs one SEARCH per needle",
        andSearchAll("Material Label", ["pipe", '2"']),
        'AND(SEARCH("pipe", LOWER({Material Label})), SEARCH("2\\"", LOWER({Material Label})))'
    );
    check("no needles matches nothing, not everything", andSearchAll("F", []), "FALSE()");
    check("a braced field name is refused here too", refuses(() => andSearchAll("F}{", ["v"])), "refused");
    // SEVERAL FIELDS JOIN INTO ONE HAYSTACK PER TOKEN (#416), so every word has to
    // appear somewhere rather than all of them in one field.
    check(
        "andSearchAll spans several fields",
        andSearchAll(["Material Label", "Category Path"], ["pipe"]),
        'AND(SEARCH("pipe", LOWER({Material Label} & " " & {Category Path})))'
    );
    // **`LOWER()` WRAPS THE WHOLE JOIN, AND THIS IS PINNED BY SHAPE BECAUSE THE
    // WRONG FORM FAILS SILENTLY.** `LOWER({a lookup})` returns blank on Airtable —
    // measured, `SEARCH("stainless", LOWER({Category Path}))` matched 0 of 37
    // materials where the joined form matched 35 — so lowering each field
    // separately makes the search match nothing and raise no error. Nothing in this
    // tier executes a formula, so the shape is the only thing this tier can hold.
    const spanned = andSearchAll(["A", "B"], ["x"]);
    check("  with one LOWER around the join, not one per field", spanned.split("LOWER(").length - 1, 1);
    check("  and the fields joined by a space, so no token straddles the seam", spanned.includes('{A} & " " & {B}'), true);
    check("a single field is unchanged by the array form", andSearchAll(["F"], ["x"]), andSearchAll("F", ["x"]));

    // prefixMatch (#164) is here for the same reason the OR builders are: the ID
    // counter needs a whole predicate, and the alternative was a per-call-site
    // exemption saying "trust the code inside". Its behavior against the live
    // parser is in verify-invoice-ids-164.mjs; scripts/tests/offline/id-sequence.mjs
    // pins what it means for the counter. These are its escaping cases.
    check(
        "prefixMatch anchors with FIND and escapes the prefix",
        prefixMatch("Invoice ID", 'HYE-INV-2608"03'),
        'FIND("HYE-INV-2608\\"03", {Invoice ID}) = 1'
    );
    // FIND("", x) = 1 for every row, so an empty prefix is the whole table — the
    // answer MATCH_NOTHING exists to avoid. It refuses instead.
    check("an empty prefix is refused, not matched against everything", refuses(() => prefixMatch("F", "")), "refused");
    check("a braced field name is refused here too", refuses(() => prefixMatch("F}{", "HYE")), "refused");

    // changedSince (#560) is the question the Tools & Equipment list asks on every view: the rows
    // whose field changed after a moment. Its behavior against the live parser is
    // verify-asset-status-memory-560.mjs'; these are its shape and its refusals.
    check(
        "changedSince compares the field's own modified time with the moment in UTC",
        changedSince(["Status"], new Date(Date.UTC(2026, 9, 22, 13, 5, 0))),
        'IS_AFTER(LAST_MODIFIED_TIME({Status}), DATETIME_PARSE("2026-10-22T13:05:00.000Z"))'
    );
    check(
        "  and the latest of several fields' when it names several (#541)",
        changedSince(["Status", "Asset ID"], new Date(Date.UTC(2026, 9, 22, 13, 5, 0))),
        'IS_AFTER(LAST_MODIFIED_TIME({Status}, {Asset ID}), DATETIME_PARSE("2026-10-22T13:05:00.000Z"))'
    );
    check(
        "  and no field at all is refused, since it would ask after the whole row",
        [refuses(() => changedSince([], new Date(0))), refuses(() => changedSince("Status", new Date(0)))].join(" "),
        "refused refused"
    );
    check("a moment that is not a Date is refused, not guessed at", refuses(() => changedSince(["Status"], "2026-10-22")), "refused");
    check("an invalid Date is refused", refuses(() => changedSince(["Status"], new Date("never"))), "refused");
    check("changedSince refuses a braced field name, wherever it stands", refuses(() => changedSince(["Status", "F}{"], new Date(0))), "refused");
    // A computed moment is asked by its value (#540): `LAST_MODIFIED_TIME` sees no change to it.
    check(
        "a computed moment it is handed is asked by its own value, beside the modified time",
        changedSince(["Status", "Asset ID"], new Date(Date.UTC(2026, 9, 22, 13, 5, 0)), { momentsAfter: ["Last Event At"] }),
        'OR(IS_AFTER(LAST_MODIFIED_TIME({Status}, {Asset ID}), DATETIME_PARSE("2026-10-22T13:05:00.000Z")), IS_AFTER({Last Event At}, DATETIME_PARSE("2026-10-22T13:05:00.000Z")))'
    );
    check("  and a braced one is refused there too", refuses(() => changedSince(["Status"], new Date(0), { momentsAfter: ["F}{"] })), "refused");

    // orByRows (#708) — one clause per row, every field of a row ANDed, the rows ORed: the
    // duplicate warning's one read of `PR Items`.
    check(
        "orByRows ANDs a row's fields and ORs the rows, a string escaped and a number bare",
        orByRows([{ "Item Name": 'Pipe 2"', Qty: 3, "Unit Price": 12.5 }, { "Item Name": "Elbow", Qty: 1, "Unit Price": 0 }]),
        'OR(AND({Item Name} = "Pipe 2\\"", {Qty} = 3, {Unit Price} = 12.5), AND({Item Name} = "Elbow", {Qty} = 1, {Unit Price} = 0))'
    );
    check(
        "  and a field it is told to ignore the case of is lowered on both sides, still escaped",
        orByRows([{ "Item Name": 'SML"S Pipe', Qty: 2 }], { ignoringCase: ["Item Name"] }),
        'OR(AND(LOWER({Item Name}) = "sml\\"s pipe", {Qty} = 2))'
    );
    check("  a field it is not told about keeps its case", orByRows([{ A: "Xy" }], { ignoringCase: ["B"] }), 'OR(AND({A} = "Xy"))');
    check("  a negative number is written as one", orByRows([{ Qty: -2 }]), "OR(AND({Qty} = -2))");
    check("no rows matches nothing, not everything", orByRows([]), "FALSE()");
    // A number is written into the formula bare, so the guard is what it may look like.
    check(
        "a number the formula would read as something else is refused",
        [1e21, NaN, Infinity, 1e-7].map((n) => refuses(() => orByRows([{ Qty: n }]))).join(" "),
        "refused refused refused refused"
    );
    check(
        "a value that is neither a string nor a number is refused, not stringified",
        [null, undefined, true, ["a"]].map((v) => refuses(() => orByRows([{ A: v }]))).join(" "),
        "refused refused refused refused"
    );
    check("a row with no field is refused, not written as an empty AND()", refuses(() => orByRows([{}])), "refused");
    check("orByRows refuses a braced field name", refuses(() => orByRows([{ "F}{": "v" }])), "refused");
    // The guard a caller asks first, which is the one orByRows asks.
    check(
        "isFormulaNumber answers what orByRows writes as a number",
        [12.5, -2, 0, 8.11, 1e21, 1e-7, NaN, Infinity, "3"].map(isFormulaNumber).join(" "),
        "true true true true false false false false false"
    );
    check(
        "  and orByRows refuses exactly what it does not",
        [12.5, 1e21, NaN].map((n) => refuses(() => orByRows([{ Qty: n }])) === (isFormulaNumber(n) ? "accepted" : "refused")).join(" "),
        "true true true"
    );

    // --- Part 2: every call site ----------------------------------------
    log("");
    log(`call sites under ${SEARCH_DIRS.join("/ and ")}/ (enumerated, fail-closed):`);

    const files = SEARCH_DIRS.flatMap((dir) => listJsFiles(repoPath(dir)));
    const relFiles = files.map((f) => toPosix(f.slice(REPO_ROOT.length + 1)));

    let totalSites = 0;
    let totalInterpolations = 0;
    const violations = [];
    const unparsed = [];
    const usedExemptions = new Set();
    const escapedSites = [];

    for (const rel of relFiles) {
        let parsed;
        try {
            parsed = parseFile(rel);
        } catch (err) {
            // An unparsed file is an unchecked file — the #147 rule.
            unparsed.push(err.message);
            continue;
        }

        const props = findFilterProperties(parsed);
        if (props.length === 0) continue;

        const fileImportsCanonical = importsCanonicalFormulaString(parsed);

        for (const prop of props) {
            totalSites++;

            // A bare call to a whole-formula builder: the entire predicate comes
            // from the audited module, so there is nothing left to inspect.
            if (
                prop.value.type === "CallExpression" &&
                prop.value.callee.type === "Identifier" &&
                WHOLE_FORMULA_BUILDERS.has(prop.value.callee.name)
            ) {
                if (!fileImportsCanonical) {
                    violations.push(
                        `${rel}: calls ${prop.value.callee.name}() but does not import it from ` +
                        `lib/airtableFormula — a local definition of that name would pass this check`
                    );
                }
                escapedSites.push(rel);
                continue;
            }

            // Anything else that is not a template literal is a shape this check
            // cannot reason about — a variable, a concatenation, an indirect
            // call. Fail rather than skip: "unrecognized" must never read as
            // "fine".
            if (prop.value.type !== "TemplateLiteral") {
                violations.push(
                    `${rel}: filterByFormula is a ${prop.value.type}, not a template literal — ` +
                    `this check cannot verify it, so it fails by default`
                );
                continue;
            }

            let usesEscape = false;
            for (const expr of prop.value.expressions) {
                totalInterpolations++;
                const text = sourceOf(parsed.source, expr);

                if (isEscapeBuilderCall(expr)) {
                    usesEscape = true;
                    continue;
                }
                if (Object.prototype.hasOwnProperty.call(ALLOWED_RAW, text)) {
                    usedExemptions.add(text);
                    continue;
                }
                violations.push(
                    `${rel}: \`\${${text}}\` is interpolated into a filterByFormula without ` +
                    `an escape builder (${[...ESCAPE_BUILDERS].join(" / ")}) and is not an exemption`
                );
            }

            if (usesEscape) {
                escapedSites.push(rel);
                if (!fileImportsCanonical) {
                    // A local function with one of those names would satisfy the
                    // shape check while escaping nothing.
                    violations.push(
                        `${rel}: uses an escape builder but does not import one from lib/airtableFormula — ` +
                        `a local definition of that name would pass this check while doing nothing`
                    );
                }
            }
        }
    }

    log(`found ${totalSites} filterByFormula sites across ${relFiles.length} files, ` +
        `${totalInterpolations} interpolated expressions`);

    assert(`every file under ${SEARCH_DIRS.join("/ and ")}/ parsed`, unparsed.length === 0);
    for (const message of unparsed) log(`    ${message}`);

    // A check that finds nothing has stopped checking. #152's lesson: the
    // failure mode to fear is green-regardless, not a false alarm.
    assert("the walk actually found filterByFormula sites (else this check is inert)", totalSites > 0);
    assert("and found interpolations to judge", totalInterpolations > 0);

    assert(
        violations.length === 0
            ? "every interpolation is escaped or exempt"
            : `${violations.length} unescaped interpolation(s):`,
        violations.length === 0
    );
    for (const v of violations) log(`    ${v}`);

    // A stale exemption is a blanket permission nobody is reading any more.
    log("");
    log("exemptions (each must still be present, or the list has rotted):");
    for (const [text, reason] of Object.entries(ALLOWED_RAW)) {
        assert(`\`${text}\` is still interpolated somewhere — ${reason}`, usedExemptions.has(text));
    }

    // The auth path is the reason this issue exists; name it so a regression
    // there fails with the right label rather than as one of N sites. Two sites
    // since #148, and both take an unauthenticated caller's value: the token a
    // link carries, and the address a request for an email names.
    log("");
    const authTokens = parseFile("lib/airtable/authTokens.js");
    const authProps = findFilterProperties(authTokens);
    check("authTokens.js has two filterByFormula sites", authProps.length, 2);
    for (const [fnName, label] of [
        ["getAuthTokenRecord", "the unauthenticated magic-link token lookup escapes its token"],
        ["getRecentSignInRows", "the read a request for an email makes escapes the address it names (#148)"],
    ]) {
        const fn = resolveFunction(authTokens.ast, fnName);
        const props = fn ? findFilterProperties({ ast: fn, source: authTokens.source }) : [];
        assert(
            label,
            props.length === 1 &&
                props[0].value.type === "TemplateLiteral" &&
                props[0].value.expressions.length > 0 &&
                props[0].value.expressions.every(isEscapeBuilderCall)
        );
    }
    assert(
        "and imports the escape from the canonical module",
        importsCanonicalFormulaString(authTokens)
    );

    // The move out of client.js is load-bearing for this file existing at all:
    // if formulaString went back behind the env fail-fast, Part 1 above could
    // not run and only the shape half would survive.
    log("");
    const client = parseFile("lib/airtable/client.js");
    let clientExportsIt = false;
    walk(client.ast, (node) => {
        if (node.type === "FunctionDeclaration" && node.id?.name === "formulaString") clientExportsIt = true;
        if (node.type === "ExportSpecifier" && node.exported?.name === "formulaString") clientExportsIt = true;
    });
    assert(
        "formulaString is NOT also in lib/airtable/client.js (one rule, one import path)",
        clientExportsIt === false
    );
}

if (isMain(import.meta.url)) standalone(title, run);
