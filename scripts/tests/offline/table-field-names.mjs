// No repository reference names a table or field the base does not have (#280).
//
// A TABLE OR FIELD RENAME HAS A WINDOW, AND THIS FILE IS WHAT CLOSES IT. `TABLES`
// holds display NAMES — `VENDORS: "Vendors"` — so `base(TABLES.VENDORS)`
// resolves by text, and so does every `record.get("Vendor Name")`. Rename the
// base and the repository is wrong until it follows; rename the repository and it is
// wrong until the base does. #280's whole procedure is that both halves ship in one
// commit, which keeps the window on one developer's machine.
//
// WHAT MAKES THAT WINDOW DANGEROUS IS THAT `npm test` CANNOT SEE IT. No file under
// `scripts/tests/offline/` imports anything from `lib/airtable/` — that is the tier
// boundary `verification.md` states, since `client.js` throws at module load without
// credentials — so nothing here has ever consulted the base and nothing here can.
// **MEASURED DURING #280: with all five base renames applied and the repository
// untouched, `npm test` passed 3019 of 3019 checks across 50 files while
// `base("Lines")` returned 403 on every one of the five paths that read it.** Green
// is blind in both directions: source consistent with itself says nothing about
// source consistent with the base.
//
// SO THIS CHECK ASKS THE ONE QUESTION THE TIER CAN ANSWER — is any SUPERSEDED name
// still used as a table or field reference? It cannot ask whether the base agrees
// (that needs credentials, and `verify-*` is where that lives); it can hold that no
// revision of this repository names something a previous rename removed. That turns
// a runtime-only failure into a failing check, which is the difference between a
// sweep proved and a sweep claimed.
//
// IT IS A DIFFERENT AXIS FROM `offline/line-vocabulary.mjs`, and both are needed.
// That file asks what a WORD is allowed to mean, over copy, prose and identifiers.
// This one asks what a STRING is allowed to address, over the positions where a
// string reaches Airtable. A comment may cite `Lines` as the name a table used to
// have — this file's own header does — and that must not fail; a `record.get("Line
// Name")` must.
//
// THE SUPERSEDED LIST IS THE FILE'S WHOLE JUDGMENT, and it grows by one entry per
// rename rather than being derived: what a name was BEFORE is not recoverable from
// the tree, which is exactly why the check is possible at all. Each entry carries
// the issue that retired it.
//
// #333 ADDED A SECOND RULE, AND IT IS ABOUT THE CONSTANT RATHER THAN THE NAME. Every
// `TABLES` key is the SCREAMING_SNAKE of its own value, 22 of 22, and a table rename
// is precisely when that stops being true: `EDIT_LOG: "PR Edit Log"` addresses the
// right table, resolves, and passes everything above while telling every reader of
// `TABLES.EDIT_LOG` that the base has a table called `Edit Log`. The key is derived
// from the value here rather than listed, so the rule is applied and not restated.
// It cannot ask the thing #333 actually decided — that a child table is named for
// its parent — because nothing in the tree says which table is whose child.
//
// #622 ADDED A THIRD, AND IT READS `scripts/` AS WELL. The rule above reads five
// positions under `app/` and `lib/`, which is where the app reaches the base; a
// script reaches it too, and `remove_demo_data_537_plan.mjs` read
// `Jobs (Delivery Address)` through a helper's argument, a position the collector has
// no name for. So the three names #622 retired are held over every literal in
// `app/`, `lib/` and `scripts/` — `.py` included — which is affordable for them
// alone: each is a link's whole name with its role in parentheses, so a literal equal
// to one is an address wherever it stands. Most older entries are not: `Tool` and
// `Paid` are screen words a check holds by value, and `Tool Items` is the name the
// script that retired it renames from.
//
// EXIT CODES, per `docs/notes/verification.md`: 0 all clear, 1 something failed.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { listJsFiles, parseFile, parseSource, repoPath, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "No reference names a retired table or field (#280, #333, #513, #622, #623, #685)";

/** Where a string reaches Airtable, and nothing else, over `app/` + `lib/`. */
const SCANNED_DIRS = ["app", "lib"];

/**
 * Names the base no longer has, with what retired each.
 *
 * `Line 1` and `Line 2` are NOT here and must never be: they are live `Addresses`
 * fields whose names merely start with the same word.
 */
const RETIRED = {
    Lines: "#280 renamed the table, and #708 removed it",
    "Line Name": "#280 renamed the field, and #708 removed it with its table",
    "Line Label": "#280 renamed the field, and #708 removed it with its table",
    Line: "#280 renamed the `Purchase Requests` link; the request's `Job` link replaced it (#708)",
    // #318 — THE FIRST ENTRY HERE THAT IS A DELETION RATHER THAN A RENAME, and it is
    // the same question either way: does any reference address a name the base does
    // not have. `Invoices."Paid"` was a checkbox beside `Paid Date`, and a date is the
    // whole of the payment now — so a reader of the flag would judge every invoice
    // unpaid, silently, on a base where no record disagrees today.
    //
    // `Paid Date` is NOT here and must never be: it is the live field this replaced
    // the flag with, and it merely starts with the same word — the trap `Line 1` and
    // `Line 2` already document one entry up.
    Paid: "#318 — the fact is `Paid Date`; there is no flag",
    // #333 — TWO TABLES AND SEVEN NAMES, WHICH IS WHAT A CHILD-TABLE RENAME COSTS.
    // A table's own name is one entry; what travels with it is its primary field and
    // every reverse link naming it, and those live on OTHER tables — two on
    // `Purchase Requests`, three on `Users` — which is exactly the set a sweep that
    // greps only the renamed table's own file would miss. One of the five, `Users."PR
    // Edit Requests (Sent To)"` — `(as Recipient)` since #622 — is read by
    // `recordToUser` and feeds `canViewPR` clause 6, so missing it would have refused
    // a signer their own request.
    //
    // `PR Edit Requests`, `PR Edit Log` and their `… ID` fields are NOT here and must
    // never be: they are the live successors, and `Edit Log` is the substring trap
    // `Line 1` documents at the top — a reference to `PR Edit Log` contains it, which
    // is why every entry here is matched whole rather than by prefix.
    "Correction Requests": "#333 — the table is `PR Edit Requests`",
    "Correction Request ID": "#333 — the field is `PR Edit Request ID`",
    "Correction Requests (Sent To)": "#333 — the `Users` link is `PR Edit Requests (as Recipient)` since #622",
    "Correction Requests (Initiated)": "#333 — the `Users` link is `PR Edit Requests (as Initiator)` since #622",
    "Edit Log": "#333 — the table is `PR Edit Log`",
    "Edit Log ID": "#333 — the field is `PR Edit Log ID`",
    // #334 — THE FIRST ENTRIES WITH NO SUCCESSOR NAME AT ALL, which is a third kind
    // after a rename (#280, #333) and a replaced field (#318's `Paid` → `Paid Date`).
    // Seven `{Parent} Record ID` lookups were deleted from the base and nothing
    // replaces them: what replaces the QUERY is a method — read the parent's
    // reverse-link, which is what `getLinkedRecords` has always done and what
    // CLAUDE.md's parent/child rule has always said. So the successor assertions
    // below have nothing to check for these three, and that is stated rather than
    // worked around.
    //
    // WHY THEY WENT: the lookups existed only to support filtering a child table by
    // its parent's record id, which this repository forbids — the lookup is computed
    // asynchronously and undercounts siblings created right after the parent,
    // reproduced for PO Items (`lib/idSequence.server.js:generateChildId`). No code read any of the
    // seven, and `PO Items."PO Record ID"` was additionally MISCONFIGURED for as long
    // as it existed (see docs/notes/purchase-orders.md). Deleting them makes the
    // banned query unwritable rather than merely forbidden.
    //
    // `Material Record ID` and `Vendor Record ID` are NOT here and must never be:
    // they are live on `Material Prices`, read by `getMaterialPrice`, and are
    // CLAUDE.md's stated exception — a price row is keyed by two links and has no
    // parent whose reverse-link would do. Same substring trap as `Line 1` at the top.
    // #381 — A PRIMARY FIELD RENAMED AND SPLIT IN TWO, which is the first entry
    // here about the field every link to a person RENDERS. The rename kept the
    // field id, so the 14 link fields pointing at a `Users` row were untouched
    // and nothing needed fixing on the Airtable side — but `record.get("User
    // Name")` would now return `undefined`, which the mappers turn into nothing
    // and which no screen would report: the quiet symptom this file's header
    // describes, one table over.
    //
    // `First Name` and `Last Name` are NOT here and must never be: they are the
    // live successors. The old name is barred whole, so neither contains it.
    "User Name": "#381 — the fields are `First Name` and `Last Name`",
    "PR Record ID": "#334 — the lookup is gone; read `Purchase Requests`' reverse-link",
    "Invoice Record ID": "#334 — the lookup is gone; read `Invoices`' reverse-link",
    "PO Record ID": "#334 — the lookup is gone; read `Purchase Orders`' reverse-link",
    // #384 — A SECOND SLOT REMOVED RATHER THAN RENAMED, which is #318's `Paid`
    // shape: the fact survives under another field, not under another name.
    // `Jobs` held `Delivery Address` and `Alternate Delivery Address` and could
    // therefore hold exactly two, so a third place to ship to meant a third field.
    // The second slot is gone and `Addresses."Jobs"` carries as many as a job
    // uses, with `Delivery Address` naming the default among them.
    //
    // `Delivery Address` is NOT here and must never be: it is the live field this
    // one sat beside, and it is a SUBSTRING of the retired name — the `Line 1`
    // trap at the top of this map, which is why every entry is matched whole.
    "Alternate Delivery Address": "#384 — a job's other addresses are `Addresses.\"Jobs\"`",
    // #386 — THE SUBSTRING TRAP RUNS THE OTHER WAY HERE, which is why it is worth a
    // second note beside the first. `Line 1` is a live name whose PREFIX is retired;
    // this is a retired name that CONTAINS a live one — `Purchase Orders."Delivery
    // Address"` is the link that replaced it, and `Jobs."Delivery Address"` and
    // `Purchase Requests."Delivery Address"` were live throughout. Whole-name
    // matching is what keeps all three passing, and a switch to substring matching
    // would fail every one of them.
    //
    // IT IS A DELETION RATHER THAN A RENAME, like `Paid` two entries up. The select
    // named which of a job's two addresses an order used and could name nothing once
    // #384 removed the second slot; a type change is refused by the Metadata API and
    // the code that writes the replacement has to WRITE it, so there is no ordering
    // in which a retype leaves the committed code correct — see
    // docs/notes/purchase-orders.md. The field is deleted by hand and the fact moved
    // to another field, not to another name.
    "Delivery Address Used": "#386 — the order freezes `Purchase Orders.\"Delivery Address\"`",
    // #492 — THE FIRST TABLE DELETED RATHER THAN RENAMED, AND ONE NAME COVERS THE
    // TABLE AND TWO FIELDS. `Invoice-PO Link` held a second copy of which orders an
    // invoice charges, which each invoice item already names through its own `PO`
    // link; the table goes by hand once nothing reads it. Its two link fields gave
    // `Purchase Orders` and `Invoices` a reverse link of the same name, and a table
    // deletion leaves those standing as empty text fields (#335's measurement in
    // `airtable-access.md`), so this entry keeps a reference off them whether or not
    // they have gone. No successor name, like #334's three: the pairing is read off
    // `Invoice Items."PO"` and its reverse `Purchase Orders."Invoice Items"`.
    "Invoice-PO Link": "#492 — read `Invoice Items.\"PO\"`, or its reverse `Purchase Orders.\"Invoice Items\"`",
    // #513 — THREE TABLES AND EVERY NAME THAT TRAVELED WITH THEM, the #333 shape
    // three times over: each table's own name, its fields, and the reverse links it
    // gave `Jobs` and `Users`. Two of the old names were BOTH a table and a reverse
    // link (`Tool Items` on `Tools` and `Jobs`, `Tool Log` on `Tool Items`, `Jobs`
    // and `Users`), so one entry here retires every position each of them held.
    //
    // `Tool` IS A PREFIX OF FIVE OF THESE, which is the `Line 1` trap again and why
    // every entry is matched whole. It is also still a screen word — `Tool` heads a
    // column and labels a field — and that is not a position this file reads: a copy
    // string is a property's VALUE, and nothing here collects one.
    Tools: "#513 — the table is `Asset Categories`",
    "Tool Name": "#513 — the field is `Item Name`",
    "Tool Items": "#513 — the table is `Assets`, and so are the links naming it on `Asset Categories` and `Jobs`",
    "Tool Item ID": "#513 — the field is `Asset ID`",
    Tool: "#513 — the `Assets` link is `Category`",
    "Tool Log": "#513 — the table is `Asset Log`, and so are the links naming it on `Assets`, `Jobs` and `Users`",
    "Tool Log ID": "#513 — the field is `Asset Log ID`",
    "Tool Item": "#513 — the `Asset Log` link is `Asset`",
    // #552 — A FIELD DELETED WITH NOTHING IN ITS PLACE, #334's kind: `Asset Categories."Class"`,
    // `A` or `B` from #507, which no act read and the office stopped keeping. Its values are in
    // `scripts/import/ran/keep_asset_class_552.mjs`' ledgers, and that script's plan names the field
    // for it, the catalog's check and the earlier catalog scripts — all under `scripts/`, which
    // this file does not read. Under `app/` and `lib/` the name addresses nothing, whether the
    // hand step has taken it off a base yet or not.
    Class: "#552 — the class is off the catalog; its values are kept in keep_asset_class_552's ledgers",
    // #622 — THREE REVERSE LINKS RENAMED SO THEIR ROLE READS `(as …)`, the shape every
    // other second relation between two tables on the base has (`Jobs (as PIC)`,
    // `Purchase Orders (as Sender)`, `Assets (as Owner)`). Renamed by id on both bases
    // by `scripts/import/ran/rename_role_links_622.mjs`; type, link and values unchanged.
    // `(as Recipient)` is the one the app reads, the #333 entry's quiet symptom again:
    // `record.get()` of the old name returns `undefined`, the mapper makes it `[]`, and
    // `canViewPR` clause 6 stops admitting a recipient with nothing thrown. These three
    // are held over `scripts/` as well, by `RETIRED_EVERYWHERE` below.
    "PR Edit Requests (Initiated)": "#622 — the `Users` link is `PR Edit Requests (as Initiator)`",
    "PR Edit Requests (Sent To)": "#622 — the `Users` link is `PR Edit Requests (as Recipient)`",
    "Jobs (Delivery Address)": "#622 — the `Addresses` link is `Jobs (as Delivery Address)`",
    // #623 — BOTH VARIANCE FLAGS WERE `Variance Flag`, AND THE VENDOR'S TOTAL `Amount Due`.
    // Renamed by id on both bases by `scripts/import/ran/rename_invoice_variances_623.mjs`:
    // `Invoices."Totals Differ"`, `Invoice Items."Has Price Variance"` beside a new
    // `Has Quantity Variance`, and `Invoices."Invoice Total"`. The test base wore
    // `Has Total Variance` and `Has Order Variance` between that issue's two passes. No
    // screen says any of the four since, so a literal equal to one is a retired address
    // wherever it stands, and they are held over `scripts/` as well.
    "Variance Flag": "#623 — `Invoices.\"Totals Differ\"` and `Invoice Items.\"Has Price Variance\"`",
    "Has Total Variance": "#623 — the test base's name for `Invoices.\"Totals Differ\"` between the issue's two passes",
    "Has Order Variance": "#623 — split into `Has Price Variance` and `Has Quantity Variance`",
    "Amount Due": "#623 — the field is `Invoices.\"Invoice Total\"`, and no screen says `Amount due`",
    // #685 — THE QUANTITY ON ORDERS NOT WITHDRAWN WAS `Committed Qty` WHILE EVERY SCREEN SAID
    // `Ordered`. Renamed by id on both bases, on `PO Items` and `Materials`, by
    // `scripts/import/ran/rename_ordered_qty_685.mjs`; a formula and a rollup, values unchanged.
    // `record.get()` of the old name returns `undefined`, and `countsAsOrdered` then counts
    // nothing — the quiet symptom again. No screen says it, so it is held over `scripts/` too.
    "Committed Qty": "#685 — the field is `Ordered Qty` on `PO Items` and on `Materials`",
    // #674 — A TABLE AND A LINK PAIR DELETED, #492's shape: what a request was raised from
    // is its own `Invoice` link now, for both of the kinds that merged into one. The table's
    // name was also the reverse link it gave `Jobs`, `Vendors`, `Users` and `Purchase
    // Requests`, so one entry covers every position. Deleted by hand once the code reading
    // them had shipped; under `app/` and `lib/` they address nothing either way.
    "Direct Purchases": "#674 — a retroactive request's `Invoice` link names what it was raised from",
    "Direct Purchase ID": "#674 — the table and its `HYE-DP` family are gone",
    "Overage PR": "#674 — a delivery raises no request; read the request's `Invoice` link",
    "Overage Delivery Items": "#674 — the reverse of `Overage PR`, gone with it",
};

/**
 * #622 — the retired names held over every literal in `app/`, `lib/` and `scripts/`, not
 * only the five positions above, each with the script that renames it from that name. A
 * name belongs here only if a literal equal to it can be nothing but an address: a link's
 * whole name, its role in parentheses, or one of #623's four, which no screen says.
 */
const RETIRED_EVERYWHERE_BY = Object.freeze({
    "PR Edit Requests (Initiated)": "scripts/import/ran/rename_role_links_622.mjs",
    "PR Edit Requests (Sent To)": "scripts/import/ran/rename_role_links_622.mjs",
    "Jobs (Delivery Address)": "scripts/import/ran/rename_role_links_622.mjs",
    "Variance Flag": "scripts/import/ran/rename_invoice_variances_623.mjs",
    "Has Total Variance": "scripts/import/ran/rename_invoice_variances_623.mjs",
    "Has Order Variance": "scripts/import/ran/rename_invoice_variances_623.mjs",
    "Amount Due": "scripts/import/ran/rename_invoice_variances_623.mjs",
    "Committed Qty": "scripts/import/ran/rename_ordered_qty_685.mjs",
});
const RETIRED_EVERYWHERE = Object.freeze(Object.keys(RETIRED_EVERYWHERE_BY));

/**
 * The files that name them on purpose: the script that renames them from these names, and
 * this check, which lists them. A path here that no longer exists fails, so moving the
 * script is a change to this list.
 */
const RETIRED_EVERYWHERE_KEPT_BY = Object.freeze([
    ...new Set(Object.values(RETIRED_EVERYWHERE_BY)),
    "scripts/tests/offline/table-field-names.mjs",
]);

/** What `RETIRED_EVERYWHERE` is held over. */
const EVERYWHERE_DIRS = ["app", "lib", "scripts"];

/** Every `.js`, `.mjs` and `.py` file under a directory, as repo-relative posix paths. */
function sourceFiles(dir, out = []) {
    for (const entry of readdirSync(repoPath(dir), { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name.startsWith(".") || entry.name === "__pycache__") continue;
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) sourceFiles(rel, out);
        else if (/\.(m?js|py)$/.test(entry.name)) out.push(rel);
    }
    return out;
}

/**
 * Every literal in a source equal to one of `names`, with its line. A JavaScript file is
 * parsed and its string literals and template parts read whole, so prose citing a name —
 * a comment, a sentence in a template — is not one; a Python file has no parser here, so a
 * quoted string on one line equal to a name is what is read.
 */
function literalsFromSource(source, relPath, names) {
    const out = [];
    const lineOf = (offset) => source.slice(0, offset).split("\n").length;
    if (relPath.endsWith(".py")) {
        for (const m of source.matchAll(/"([^"\n]*)"|'([^'\n]*)'/g)) {
            const value = m[1] ?? m[2];
            if (names.includes(value)) out.push({ value, line: lineOf(m.index) });
        }
        return out;
    }
    walk(parseSource(source, relPath).ast, (node) => {
        const value = node.type === "Literal" ? node.value : node.type === "TemplateElement" ? node.value.cooked : undefined;
        if (typeof value === "string" && names.includes(value)) out.push({ value, line: lineOf(node.start) });
    });
    return out;
}

/**
 * The names a reference may use, parsed out of `TABLES` rather than imported.
 *
 * Same reason `line-vocabulary.mjs` parses it: `lib/airtable/client.js` throws at
 * module load without credentials.
 */
export function tableNamesFromSource(relPath = "lib/airtable/client.js") {
    return tableEntriesFromSource(relPath).map((e) => e.value);
}

/**
 * The same literal, as `{ key, value }` pairs — what the key rule below needs.
 *
 * Split out rather than inlined because a name and its constant are two questions:
 * everything above asks whether a NAME is live, and the rule at the bottom asks
 * whether the KEY still spells it.
 */
export function tableEntriesFromSource(relPath = "lib/airtable/client.js") {
    const entries = [];
    let ast;
    try {
        ({ ast } = parseFile(relPath));
    } catch {
        return entries;
    }
    walk(ast, (node) => {
        if (node.type !== "VariableDeclarator") return;
        if (node.id?.name !== "TABLES" || node.init?.type !== "ObjectExpression") return;
        for (const prop of node.init.properties) {
            const key = prop.key?.name ?? prop.key?.value;
            if (prop.value?.type === "Literal" && typeof prop.value.value === "string") {
                entries.push({ key, value: prop.value.value });
            }
        }
    });
    return entries;
}

/** `PR Edit Requests` → `PR_EDIT_REQUESTS`. The whole of the key convention. */
export function keyForTableName(name) {
    return name.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
}

/**
 * Every `TABLES.<KEY>` a file names, with its line.
 *
 * THIS EXISTS BECAUSE THE POSITIONS ABOVE CANNOT SEE A TABLE THIS REPOSITORY
 * ADDRESSES CORRECTLY (#333). `base(TABLES.X)` is the shape every call site in this
 * repo uses — the anti-vacuity below asserts there is no literal table argument
 * anywhere — so the collector that catches a retired NAME never reads a table
 * reference at all. What it misses is the same defect one indirection up: a rename
 * moves the `TABLES` key, and a call site left on the old key is `base(undefined)`.
 *
 * IT WAS A LIVE DEFECT IN #333's OWN BRANCH, which is why the check is here rather
 * than proposed. `TABLES.EDIT_LOG` survived in `editAndContinueAction`'s rollback,
 * where the whole offline tier passed 3469 of 3469 over it: `npm test` never
 * evaluates `TABLES`, `client-import-safety.mjs` only walks imports, and the
 * `TABLES.X` resolution in `id-sequence.mjs` covers `generateChildId` call sites
 * only. The path it sat on is a rollback, so it would have run first on a failed
 * Edit-and-continue turn — the branch that exists to keep an edit's evidence — and
 * `base(undefined)` throws inside a catch.
 */
export function tableConstantRefs(relPath) {
    const out = [];
    let ast, source;
    try {
        ({ ast, source } = parseFile(relPath));
    } catch {
        return out;
    }
    const lineOf = (offset) => source.slice(0, offset).split("\n").length;
    walk(ast, (node) => {
        if (node.type !== "MemberExpression") return;
        if (node.object?.type !== "Identifier" || node.object.name !== "TABLES") return;
        const key = node.property?.name;
        if (key) out.push({ key, line: lineOf(node.start) });
    });
    return out;
}

/**
 * Every string in a position that ADDRESSES Airtable, with its file and line.
 *
 * FIVE POSITIONS, AND THEY ARE NOT QUITE THE ENUMERATION `airtable-access.md` MAKES:
 * "the only thing a rename breaks is a string literal in this repo, and those are
 * enumerable: `record.get("...")`, a `filterByFormula` fragment, a `fields:`
 * projection, a `parentLinkFieldName`." This adds a table argument, which the
 * base-name half needs, and it does NOT collect a `parentLinkFieldName` — this said it
 * dropped nothing until #513 planted the old link name at both call sites in
 * `lib/airtable/toolLog.js` and this file passed. `offline/id-sequence.mjs` is what
 * fails there, since a link name no relation in `CHILD_KINDS` carries leaves a call
 * site unregistered.
 *
 * NOR DOES IT COLLECT A KEY WRITTEN WITHOUT QUOTES, which is how a one-word field goes
 * into a payload — `Job: [id]`, `Status: …`. #513 planted `Tool: [toolRecordId]` in
 * `createToolItems` and nothing in this tier failed. Airtable refuses an unknown field
 * on the write, so the symptom would be a refused registration rather than a quiet
 * one; no such key has reached the base wrong.
 *
 *   1  `base(X)` / `findByRecordIds(X, …)` / `findChildRecords(X, …)` /
 *      `findByFieldValues(X, …)` / `getLinkedRecords(…, X, Y)` — a table.
 *   2  `record.get("…")` — a field.
 *   3  a `fields:` array of field names.
 *   4  a `filterByFormula` string, where a field appears as `{Name}`.
 *   5  an object key written as a string literal in a `create`/`update` payload.
 *
 * POSITION 5 IS THE LOOSE ONE and it is loose on purpose: a quoted key anywhere is
 * collected, because `{ "Vendor Name": x }` is indistinguishable from any other
 * quoted key without knowing the call it sits in. The cost is over-collection, which
 * costs nothing here — a quoted key that happens to equal a retired name is worth a
 * second look wherever it is.
 */
export function airtableStrings(relPath) {
    try {
        const { ast, source } = parseFile(relPath);
        return collect(ast, source);
    } catch {
        return [];
    }
}

/** The same collector over a source string, so its positions can be proved. */
export function airtableStringsFromSource(source) {
    return collect(parseSource(source).ast, source);
}

function collect(ast, source) {
    const out = [];
    const lineOf = (offset) => source.slice(0, offset).split("\n").length;
    const add = (value, node, position) => {
        if (typeof value === "string") out.push({ value, position, line: lineOf(node.start) });
    };

    const TABLE_ARG_FIRST = new Set([
        "base",
        "findByRecordIds",
        "findChildRecords",
        "findByFieldValues",
    ]);

    walk(ast, (node) => {
        // 1 — a table argument.
        if (node.type === "CallExpression") {
            const name =
                node.callee?.type === "Identifier"
                    ? node.callee.name
                    : node.callee?.property?.name;
            if (TABLE_ARG_FIRST.has(name)) {
                const a = node.arguments?.[0];
                if (a?.type === "Literal") add(a.value, a, `${name}() table`);
            }
            if (name === "getLinkedRecords") {
                for (const a of node.arguments || []) {
                    if (a?.type === "Literal") add(a.value, a, "getLinkedRecords() name");
                }
            }
            // 2 — record.get("Field")
            if (name === "get") {
                const a = node.arguments?.[0];
                if (a?.type === "Literal") add(a.value, a, "record.get()");
            }
        }
        // 3 and 4 and 5 — a `fields:` array, a formula string, a quoted key.
        if (node.type === "Property") {
            const key = node.key?.name ?? node.key?.value;
            if (key === "fields" && node.value?.type === "ArrayExpression") {
                for (const el of node.value.elements || []) {
                    if (el?.type === "Literal") add(el.value, el, "fields: projection");
                }
            }
            if (key === "filterByFormula") {
                walk(node.value, (n) => {
                    if (n.type === "Literal" && typeof n.value === "string") {
                        for (const m of n.value.matchAll(/\{([^}]+)\}/g)) {
                            out.push({
                                value: m[1],
                                position: "filterByFormula field",
                                line: lineOf(n.start),
                            });
                        }
                    } else if (n.type === "TemplateElement") {
                        for (const m of (n.value.cooked ?? "").matchAll(/\{([^}]+)\}/g)) {
                            out.push({
                                value: m[1],
                                position: "filterByFormula field",
                                line: lineOf(node.start),
                            });
                        }
                    }
                });
            }
            if (node.key?.type === "Literal" && typeof node.key.value === "string") {
                add(node.key.value, node.key, "quoted payload key");
            }
        }
    });
    return out;
}

export function run({ check, assert, log }) {
    const files = SCANNED_DIRS.flatMap((dir) =>
        listJsFiles(repoPath(dir)).map((abs) => abs.split("\\").join("/"))
    );
    const collected = [];
    for (const abs of files) {
        const relPath = abs.slice(abs.lastIndexOf("/app/") >= 0 ? abs.lastIndexOf("/app/") + 1 : 0);
        const path = relPath.includes("/lib/")
            ? relPath.slice(relPath.lastIndexOf("/lib/") + 1)
            : relPath;
        for (const s of airtableStrings(path)) collected.push({ ...s, file: path });
    }

    // ── anti-vacuity, first ─────────────────────────────────────────────────
    // "No retired name is referenced" and "no reference was read" are the same
    // result, so the collector has to be seen working before its answer means
    // anything. Each of the positions it claims is proved on a live name.
    log("the collector reaches every position it claims:");
    assert(`walked ${files.length} files under ${SCANNED_DIRS.join(" + ")}`, files.length > 100);
    assert(`collected ${collected.length} Airtable references`, collected.length > 200);
    const positions = new Set(collected.map((c) => c.position));
    for (const p of ["record.get()", "quoted payload key", "fields: projection", "filterByFormula field"]) {
        assert(`  ${p} is reached in the real tree`, positions.has(p));
    }
    // A LITERAL TABLE ARGUMENT IS PROVED ON A SNIPPET, BECAUSE THE TREE HAS NONE —
    // every `base(...)` in this repo passes `TABLES.X`, which is the property that
    // makes one constant the single place a table is named. The position still has to
    // be watched: `base("Vendors")` is what somebody writes in a hurry, and it
    // would be invisible to a check that only ever saw the shapes already present.
    // So the matcher is exercised where the answer is known instead.
    const probe = airtableStringsFromSource(
        [
            'base("Lines").select();',
            'findByRecordIds("Lines", ids);',
            'getLinkedRecords("Lines", id, "Purchase Requests", T);',
        ].join("\n")
    );
    const probePositions = new Set(probe.map((c) => c.position));
    assert("  base() table is reached, on a snippet", probePositions.has("base() table"));
    assert(
        "  and so are the batched readers",
        probePositions.has("findByRecordIds() table") &&
            probePositions.has("getLinkedRecords() name")
    );
    assert(
        "  and the snippet's names are the retired ones this rule is about",
        probe.filter((c) => RETIRED[c.value]).length >= 3
    );
    assert("  no literal table argument in the real tree", !positions.has("base() table"));
    // And on LIVE names, so the collector is reading the real tree rather than
    // returning something that happens to satisfy a lookup.
    const values = new Set(collected.map((c) => c.value));
    assert("  and it sees live names", values.has("Purchase Requests") && values.has("Vendor Name"));
    assert("  including one on another table", values.has("Item Name") || values.has("Qty"));

    // ── the rule ────────────────────────────────────────────────────────────
    log("");
    log("no reference names a table or field a rename retired:");
    const hits = collected.filter((c) => RETIRED[c.value]);
    for (const h of hits) {
        log(`  ${h.file}:${h.line}  [${h.position}]  ${JSON.stringify(h.value)}  — ${RETIRED[h.value]}`);
    }
    check("references to a retired name", hits.length, 0);
    // The matcher has to be seen to say YES, or the pass above is a pass of an empty
    // predicate. Planted rather than found: `Line Name` is in `RETIRED`, so a
    // reference carrying it is what a regression looks like.
    assert(
        "  a planted reference to a retired field is caught",
        [{ value: "Line Name" }].filter((c) => RETIRED[c.value]).length === 1
    );
    assert(
        "  and a live field sharing the word is not",
        !RETIRED["Line 1"] && !RETIRED["Line 2"]
    );

    // ── every retired name has a live replacement in TABLES or in the tree ──
    // What stops `RETIRED` becoming a list of words nobody can act on: the entry
    // says what the name IS now or which issue removed it, and a renamed table's new
    // name has to be in `TABLES`.
    log("");
    log("each retired table name has a live successor:");
    const tables = tableNamesFromSource();
    assert(`parsed ${tables.length} names out of TABLES without importing it`, tables.length >= 20);
    assert("  and the parse resolves real names", tables.includes("Purchase Requests"));
    const stillPresent = Object.keys(RETIRED).filter((n) => tables.includes(n));
    // A FIELD ENTRY PASSES THE TABLE TEST BY NOT BEING A TABLE, so #318's says what it
    // is instead: the successor is addressed by the tree, which is the only evidence
    // this tier can offer that a retired field was replaced rather than dropped.
    assert(
        "  and the field #318 retired has its successor addressed in the tree",
        collected.some((c) => c.value === "Paid Date")
    );
    // #333's five field entries, the same way. FOUR OF THE FIVE, AND THE FIFTH IS THE
    // HONEST PART: `Users."PR Edit Requests (Initiated)"` is read by nothing in this
    // repository — it was renamed so the pair on `Users` says one word, not to keep
    // anything working — so requiring it here would be requiring a reference that
    // should not exist. Naming that rather than quietly dropping it is the point.
    // #622 renamed two of the five again, and their successors are asked below.
    for (const successor of ["PR Edit Request ID", "PR Edit Log ID", "PR Edit Requests", "PR Edit Log"]) {
        assert(
            `  and #333's successor ${JSON.stringify(successor)} is addressed in the tree`,
            collected.some((c) => c.value === successor)
        );
    }
    // #622's two on `Users`, the same split: `(as Recipient)` is read by `recordToUser` and
    // required, and `(as Initiator)` is read by nothing, as its old name was. The third,
    // `Jobs (as Delivery Address)`, is read by no file under `app/` or `lib/` — a script
    // reads it, and the rule over `scripts/` below asks that.
    assert(
        `  and #622's successor "PR Edit Requests (as Recipient)" is addressed in the tree`,
        collected.some((c) => c.value === "PR Edit Requests (as Recipient)")
    );
    assert(
        "  while the one nothing reads is deliberately not required",
        !collected.some((c) => c.value === "PR Edit Requests (as Initiator)")
    );
    // #381's two successors, and BOTH are required — unlike #333's fifth, which is
    // read by nothing. These are read by `recordToUser` and written by
    // `setUserName`, so a sweep that renamed the field and missed either would
    // leave a screen naming nobody.
    for (const successor of ["First Name", "Last Name"]) {
        assert(
            `  and #381's successor ${JSON.stringify(successor)} is addressed in the tree`,
            collected.some((c) => c.value === successor)
        );
    }
    // #513's successors that only the assets axis reads. `Item Name` and `Category` are
    // not here: `Material Categories`, `Materials` and `PR Items` address both already,
    // so requiring either would be satisfied by the materials axis whatever this
    // rename left behind.
    for (const successor of ["Asset ID", "Asset Log ID", "Asset", "Assets", "Asset Log"]) {
        assert(
            `  and #513's successor ${JSON.stringify(successor)} is addressed in the tree`,
            collected.some((c) => c.value === successor)
        );
    }
    check(
        `retired names still in TABLES${stillPresent.length ? ` (${stillPresent.join(", ")})` : ""}`,
        stillPresent.length,
        0
    );

    // ── #622's three, over every literal in app/, lib/ and scripts/ ─────────
    // The five positions above cannot see a script, and a script reads the base by name
    // as the app does. Read whole files, failing closed: a file that cannot be parsed is
    // a file this rule did not read.
    log("");
    log("no literal under app/, lib/ or scripts/ names what #622, #623 or #685 renamed, but the files that rename it:");
    const SUCCESSORS_622 = ["PR Edit Requests (as Initiator)", "PR Edit Requests (as Recipient)", "Jobs (as Delivery Address)"];
    const SUCCESSORS_623 = ["Totals Differ", "Has Price Variance", "Has Quantity Variance", "Invoice Total"];
    const SUCCESSORS_685 = ["Ordered Qty"];
    const RETIRED_623 = RETIRED_EVERYWHERE.filter((n) => RETIRED_EVERYWHERE_BY[n].includes("_623"));
    const everywhere = EVERYWHERE_DIRS.flatMap((dir) => sourceFiles(dir));
    const unread = [];
    const literals = everywhere.flatMap((file) => {
        try {
            return literalsFromSource(readFileSync(repoPath(file), "utf8"), file, [...RETIRED_EVERYWHERE, ...SUCCESSORS_622, ...SUCCESSORS_623, ...SUCCESSORS_685]).map((l) => ({ ...l, file }));
        } catch {
            unread.push(file);
            return [];
        }
    });
    assert(`walked ${everywhere.length} files under app + lib + scripts`, everywhere.length > 300);
    assert(
        "  .mjs and .py files among them, which the collector above does not list",
        everywhere.some((f) => f.endsWith(".mjs")) && everywhere.some((f) => f.endsWith(".py"))
    );
    for (const file of unread) log(`  could not parse ${file}`);
    check("files this rule could not read", unread.length, 0);
    const outside = literals.filter((l) => RETIRED_EVERYWHERE.includes(l.value) && !RETIRED_EVERYWHERE_KEPT_BY.includes(l.file));
    for (const h of outside) log(`  ${h.file}:${h.line}  ${JSON.stringify(h.value)}  — ${RETIRED[h.value]}`);
    check("literals of a name #622, #623 or #685 retired, outside the files that rename it", outside.length, 0);
    // #623's four: a literal of one anywhere but its own script and this check.
    check(
        "literals of the names #623 retired, outside the files that rename them",
        outside.filter((l) => RETIRED_623.includes(l.value)).length,
        0
    );
    // The matcher has to be seen to say YES on the real tree, and the script that renames
    // the three is where it must: it names each as the name it renames from.
    assert(
        "  the script that renames them names all three, so the rule reads the real tree",
        RETIRED_EVERYWHERE.filter((n) => RETIRED_EVERYWHERE_BY[n].includes("_622")).every((n) =>
            literals.some((l) => l.file === RETIRED_EVERYWHERE_BY[n] && l.value === n)
        )
    );
    assert(
        "  and #623's script names each name it renames from",
        RETIRED_623.length === 4 && RETIRED_623.every((n) => literals.some((l) => l.file === RETIRED_EVERYWHERE_BY[n] && l.value === n))
    );
    assert(
        "  a planted label saying the retired total is caught",
        literalsFromSource("const label = \"Amount Due\";", "planted.js", RETIRED_EVERYWHERE).length === 1
    );
    assert(
        "  a planted write naming #623's flag is caught",
        literalsFromSource('fields["Variance Flag"] = true;', "planted.js", RETIRED_EVERYWHERE).length === 1
    );
    assert(
        `  and #623's successors are named outside the files that rename them`,
        SUCCESSORS_623.every((n) => literals.some((l) => l.value === n && !RETIRED_EVERYWHERE_KEPT_BY.includes(l.file)))
    );
    assert("  every file kept by name exists", RETIRED_EVERYWHERE_KEPT_BY.every((f) => existsSync(repoPath(f))));
    assert(
        "  a planted helper argument naming one is caught",
        literalsFromSource('mark("Addresses", allGone("Jobs", "Jobs (Delivery Address)"));', "planted.mjs", RETIRED_EVERYWHERE).length === 1
    );
    assert(
        "  and so is a planted Python string",
        literalsFromSource("FIELD = 'PR Edit Requests (Sent To)'\n", "planted.py", RETIRED_EVERYWHERE).length === 1
    );
    assert(
        "  while prose citing one is not",
        literalsFromSource('// `Jobs (Delivery Address)` until #622\nlog(`"PR Edit Requests (Sent To)" was renamed`);', "planted.mjs", RETIRED_EVERYWHERE)
            .length === 0
    );
    assert(
        `  and #622's successor "Jobs (as Delivery Address)" is named outside the files that rename it`,
        literals.some((l) => l.value === "Jobs (as Delivery Address)" && !RETIRED_EVERYWHERE_KEPT_BY.includes(l.file))
    );
    // #685's one, the same three ways: none outside its script, its script naming it, and
    // the successor read outside it — by both mappers and the credentialed checks.
    check(
        "literals of the name #685 retired, outside the files that rename it",
        outside.filter((l) => l.value === "Committed Qty").length,
        0
    );
    assert(
        "  and #685's script names the name it renames from",
        literals.some((l) => l.file === RETIRED_EVERYWHERE_BY["Committed Qty"] && l.value === "Committed Qty")
    );
    assert(
        "  a planted read of #685's old name is caught",
        literalsFromSource('const qty = record.get("Committed Qty");', "planted.js", RETIRED_EVERYWHERE).length === 1
    );
    assert(
        `  and #685's successor "Ordered Qty" is read outside the files that rename it`,
        literals.some((l) => l.value === "Ordered Qty" && l.file.startsWith("lib/") && !RETIRED_EVERYWHERE_KEPT_BY.includes(l.file))
    );

    // ── the TABLES key spells its own value ─────────────────────────────────
    // #333's rule made mechanical. A child table is named for its parent, which no
    // check can ask; that its CONSTANT still names the table is the half that can be,
    // and it is the half a rename actually gets wrong — `EDIT_LOG: "PR Edit Log"`
    // compiles, resolves, and passes every other check in this tier while telling
    // every reader of `TABLES.EDIT_LOG` that the base has a table called `Edit Log`.
    // True 22 of 22 before this issue, so the convention is being pinned rather than
    // introduced.
    log("");
    log("every TABLES key is the SCREAMING_SNAKE of its own value:");
    const entries = tableEntriesFromSource();
    assert(`parsed ${entries.length} key/value pairs`, entries.length >= 20);
    const mismatched = entries.filter((e) => e.key !== keyForTableName(e.value));
    for (const e of mismatched) {
        log(`  ${e.key}: ${JSON.stringify(e.value)} — expected ${keyForTableName(e.value)}`);
    }
    check("keys that do not spell their value", mismatched.length, 0);
    // The derivation has to be seen to say NO, or the pass above is a pass of an empty
    // predicate — and it has to say YES on the two shapes that are not plain words.
    assert(
        "  a key left behind by a rename is caught",
        keyForTableName("PR Edit Log") !== "EDIT_LOG"
    );
    assert(
        "  a hyphen and a two-word name both derive correctly",
        keyForTableName("Invoice-PO Link") === "INVOICE_PO_LINK" &&
            keyForTableName("PR Edit Requests") === "PR_EDIT_REQUESTS"
    );

    // ── every TABLES.<KEY> a call site names actually exists ────────────────
    // The other half of a table rename, and the one that got past #333's own sweep.
    // See tableConstantRefs' docstring for what the tier could not see and why the
    // path it survived on was the worst available.
    log("");
    log("every TABLES.<KEY> a call site names is a key TABLES has:");
    const keys = new Set(entries.map((e) => e.key));
    const refs = [];
    for (const abs of files) {
        const relPath = abs.slice(abs.lastIndexOf("/app/") >= 0 ? abs.lastIndexOf("/app/") + 1 : 0);
        const path = relPath.includes("/lib/")
            ? relPath.slice(relPath.lastIndexOf("/lib/") + 1)
            : relPath;
        for (const r of tableConstantRefs(path)) refs.push({ ...r, file: path });
    }
    assert(`read ${refs.length} TABLES.<KEY> references`, refs.length > 50);
    assert("  and the reader resolves live keys", refs.some((r) => keys.has(r.key)));
    const dangling = refs.filter((r) => !keys.has(r.key));
    for (const d of dangling) log(`  ${d.file}:${d.line}  TABLES.${d.key} — no such key`);
    check("references to a key TABLES does not have", dangling.length, 0);
    // Planted, because "none dangling" and "none read" are the same result: the key a
    // rename leaves behind is what a regression looks like, and it must be seen. This
    // is #333's actual defect, spelled as the data the predicate is given.
    assert(
        "  a reference left behind by a rename is caught",
        [{ key: "EDIT_LOG" }, { key: "CORRECTION_REQUESTS" }].filter((r) => !keys.has(r.key))
            .length === 2
    );

    log("");
    log(
        `  ${Object.keys(RETIRED).length} retired names, ${collected.length} references ` +
            `read across ${files.length} files`
    );
    log("  what this CANNOT say: whether the base agrees — no offline check reads it");
}

if (isMain(import.meta.url)) standalone(title, run);
