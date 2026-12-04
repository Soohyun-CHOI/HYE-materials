// An Admin accepts an invoice's variance with a reason, and a write that moves what it was
// accepted on ends it (#648).
//
// WHAT IS HELD, IN THE ORDER A DEFECT WOULD COST THE MOST.
//
//   1. THE JUDGMENT. `acceptanceAfter` over `varianceFigures`: an acceptance stands while its
//      variance stands on the two figures it was given, is `Reopened` when either figure moves
//      and the variance still stands, and `Cleared` when it no longer does. Each kind's figures
//      are its own — a quantity edit leaves a price acceptance standing — and a quantity's are the
//      item's own `Qty`, never `Invoiced Qty`, so another invoice charging the same ordered item
//      cannot be what reopens this one. A cache with no `Accepted` row under it stands on nothing.
//      An Admin's `Acceptance undone` (#666) leaves the mark open, naming who took it back.
//   2. ONE WRITER ENDS ACCEPTANCES, AND EVERY WRITE OF A FLAG ON A STORED ROW GOES THROUGH IT.
//      The quiet mutant is a third place recomputing a flag inline — the shape the edit action
//      and an overage's split each had until here — which would move a figure and leave the
//      cache saying `accepted`. So a flag is written in two places in `app/` and `lib/`: the
//      create action, on rows no acceptance can stand on yet, and `lib/variance.server.js`. The
//      acceptance cache is written there alone, after its `Invoice Variance Log` row — since #672
//      a quantity variance has none, and since #673 the totals none — by the acceptance, the
//      re-judgment and since #666 the Admin's taking it back, which keeps an ending's order and
//      no rollback; and so is `Site Asked At`, by `writeSiteAsk` alone, after its `Site asked` row
//      and with whatever ends it.
//   3. THE PAIR (#185). The control is behind `canAccept`, the page hands it `user.isAdmin`, and
//      the action is `withAdminAction` — `Accept` and since #666 `Reopen` both; what an acceptance
//      says — the badge and who, when and why — is behind neither, because it is a fact of the
//      invoice for every reader (#309's grade).
//      #672's three controls are behind the `controls` the page decided, and the office's two
//      actions are `withAdminAction` as accepting is. Since #666 every form the mark opens is
//      closed as it draws once what draws its control is gone, since its state outlives a press.
//   4. THE PAYMENT CHECK asks and never refuses, and states the delivery wait without a warning's
//      color.
//   5. THE WORDS. An accepted badge leads with its kind's word and carries no `⚠` — a price
//      variance's alone, a quantity variance having none since #672 and the totals none since
//      #673 — and the selects the schema scripts made hold the words the code writes, choice for
//      choice, and `Totals differ`, which #673 stopped writing.
//   6. A REFUSED REASON TAKES THE CARET BACK (#522's rule). The submit is disabled while the action
//      runs, which drops focus to the page, so the reason's form hands itself to `useRefusalFocus`
//      once a refusal its action marks as the reason's has rendered, and its box says it refuses
//      on that same test. The quiet mutant is a mark that drifts: an action that stops saying
//      `refused: "reason"`, a box marked on any refusal, or the controls' rule losing the
//      `textarea` it finds — each still renders the sentence, and the caret is gone.

import { readFileSync } from "node:fs";
import {
    ACCEPTABLE_KINDS,
    ACCEPTANCE_COPY,
    ACCEPTANCE_EVENTS,
    PAYMENT_CHECK_COPY,
    VARIANCE_COPY,
    VARIANCE_EVENTS,
    VARIANCE_EVENT_VALUES,
    VARIANCE_KINDS,
    VARIANCE_KIND_VALUES,
    acceptanceAfter,
    foldVarianceStates,
    isAcceptableKind,
    latestVarianceEntry,
    openVariances,
    varianceFigures,
    varianceNote,
    varianceState,
} from "../../../lib/variance.js";
import { foldInvoiceItems } from "../../../lib/invoiceItemFold.js";
import {
    callPassesProperty,
    calleeName,
    callsTo,
    insideCallTo,
    listJsFiles,
    parentMap,
    parseFile,
    parseSource,
    repoPath,
    resolveFunction,
    toPosix,
    walk,
} from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "An invoice's variances are accepted with a reason and reopened by what moves them (#648)";

/** Every call under `app/` and `lib/` to `fn` passing any of `props`, as `file:function`. */
function writesOf(files, fn, props) {
    const found = [];
    for (const file of files) {
        const rel = toPosix(file.slice(repoPath("").length));
        const source = readFileSync(file, "utf8");
        if (!source.includes(fn)) continue;
        const { ast } = parseSource(source, rel);
        const parents = parentMap(ast);
        for (const call of callsTo(ast, fn)) {
            if (!props.some((p) => (p === ACCEPTED_FIELD ? keysAcceptedField(call) : callPassesProperty(call, p)))) continue;
            found.push(`${rel}:${enclosingName(parents, call)}`);
        }
    }
    return found;
}

/**
 * The acceptance cache as `lib/variance.server.js` writes it: a computed key, `[acceptedFieldOf(kind)]`,
 * which names no field a property match could find. Until #673 the totals cache, written by name
 * beside it, was what found both of its writers.
 */
const ACCEPTED_FIELD = Symbol("acceptedFieldOf");
const keysAcceptedField = (call) =>
    callPassesProperty(call, "priceVarianceAccepted") ||
    (call.arguments[1]?.properties ?? []).some((p) => p.computed && calleeName(p.key) === "acceptedFieldOf");

/** The name of the function or `const` a node sits in, outermost-named. */
function enclosingName(parents, node) {
    let cur = parents.get(node);
    let name = "<module>";
    while (cur) {
        if (cur.type === "FunctionDeclaration" && cur.id) name = cur.id.name;
        if (cur.type === "VariableDeclarator" && cur.id?.type === "Identifier" && name === "<module>") name = cur.id.name;
        cur = parents.get(cur);
    }
    return name;
}

/**
 * The JSX elements named `tag` in a function, each with whether an ancestor expression tests
 * `guard` — a `guard && …` or a `guard ? … : …` above it.
 */
function guardedElements(fn, tag, guard) {
    const parents = parentMap(fn);
    const out = [];
    walk(fn, (node) => {
        if (node.type !== "JSXElement") return;
        const name = node.openingElement.name;
        if (name.type !== "JSXIdentifier" || name.name !== tag) return;
        let cur = parents.get(node);
        let guarded = false;
        while (cur && cur !== fn) {
            const test = cur.type === "LogicalExpression" ? cur.left : cur.type === "ConditionalExpression" ? cur.test : null;
            if (test) {
                walk(test, (n) => {
                    if (n.type === "Identifier" && n.name === guard) guarded = true;
                });
            }
            cur = parents.get(cur);
        }
        out.push({ node, guarded });
    });
    return out;
}

/**
 * Whether an expression tests a refusal of the reason — `….refused === "reason"` in it, or in the
 * initializer of a `const` it names inside `fn`.
 */
function testsReasonRefusal(expr, fn, seen = new Set()) {
    const unwrap = (s) => (s?.type === "ChainExpression" ? s.expression : s);
    let yes = false;
    walk(expr, (n) => {
        if (yes) return;
        if (n.type === "BinaryExpression" && n.operator === "===") {
            const sides = [n.left, n.right].map(unwrap);
            const literal = sides.some((s) => s.type === "Literal" && s.value === "reason");
            const member = sides.some((s) => s.type === "MemberExpression" && s.property?.name === "refused");
            if (literal && member) yes = true;
        }
        if (n.type === "Identifier" && !seen.has(n.name)) {
            seen.add(n.name);
            walk(fn, (d) => {
                if (!yes && d.type === "VariableDeclarator" && d.id?.name === n.name && d.init) {
                    if (testsReasonRefusal(d.init, fn, seen)) yes = true;
                }
            });
        }
    });
    return yes;
}

/** A JSX element's attribute by name, or null. */
function jsxAttribute(element, name) {
    return element.openingElement.attributes.find((a) => a.type === "JSXAttribute" && a.name?.name === name) ?? null;
}

/**
 * What #522's rule asks of the form that holds the reason (#672): the reason's `textarea`, whether
 * an element around it says it refuses on a test of the reason's refusal, and whether the box
 * itself is marked invalid and described on the same test.
 */
function reasonBox(fn) {
    const parents = parentMap(fn);
    const boxes = [];
    walk(fn, (node) => {
        if (node.type !== "JSXElement" || node.openingElement.name?.name !== "textarea") return;
        if (jsxAttribute(node, "name")?.value?.value !== "reason") return;
        let inRefusingBox = false;
        for (let cur = parents.get(node); cur && cur !== fn; cur = parents.get(cur)) {
            if (cur.type !== "JSXElement") continue;
            const refused = jsxAttribute(cur, "data-refused")?.value?.expression;
            if (refused && testsReasonRefusal(refused, fn)) inRefusingBox = true;
        }
        const on = (attr) => {
            const value = jsxAttribute(node, attr)?.value?.expression;
            return Boolean(value) && testsReasonRefusal(value, fn);
        };
        boxes.push({ inRefusingBox, invalid: on("aria-invalid"), described: on("aria-describedby") });
    });
    return boxes;
}

/** An `Invoice Variance Log` row as the mapper hands it. */
const entry = (id, kind, event, item, extra = {}) => ({
    invoiceVarianceLogId: `HYE-INV-261113-01-${String(id).padStart(3, "0")}`,
    variance: VARIANCE_KINDS[kind],
    event,
    invoiceItem: item ? [item] : [],
    recordedBy: ["usrA"],
    eventAt: `2026-11-13T0${id % 10}:00:00.000Z`,
    reason: "agreed with the vendor",
    ...extra,
});

/**
 * The two selects as the schema scripts last made them, read off their ASTs rather than run (they
 * write): `Variance` as #648 made it, `Event` as #672 and then #666 extended it.
 */
function schemaChoices() {
    const lists = {};
    for (const [file, names] of [
        ["scripts/import/ran/add_invoice_variance_log_648.mjs", ["VARIANCE_CHOICES"]],
        ["scripts/import/ran/add_acceptance_undone_666.mjs", ["EVENT_CHOICES"]],
    ]) {
        walk(parseFile(file).ast, (node) => {
            if (node.type !== "VariableDeclarator" || !names.includes(node.id?.name)) return;
            lists[node.id.name] = node.init.elements.map(
                (el) => el.properties.find((p) => p.key.name === "name").value.value
            );
        });
    }
    return lists;
}

export function run({ check, assert, log }) {
    // -----------------------------------------------------------------------
    log("1. what an acceptance becomes when its row is judged again:");
    const at = { vendor: 9, ours: 8.5 };
    check("the same figures, the variance standing: it stands", acceptanceAfter({ stands: true, accepted: at, figures: { vendor: 9, ours: 8.5 } }), null);
    check("  and binary noise under half a cent is the same figure", acceptanceAfter({ stands: true, accepted: at, figures: { vendor: 9.0000000001, ours: 8.5 } }), null);
    check("the vendor's figure moved a cent: reopened", acceptanceAfter({ stands: true, accepted: at, figures: { vendor: 9.01, ours: 8.5 } }), VARIANCE_EVENTS.reopened);
    check("our figure moved: reopened", acceptanceAfter({ stands: true, accepted: at, figures: { vendor: 9, ours: 8.75 } }), VARIANCE_EVENTS.reopened);
    check("the variance is gone: cleared, whatever the figures", acceptanceAfter({ stands: false, accepted: at, figures: { vendor: 9, ours: 8.5 } }), VARIANCE_EVENTS.cleared);
    check("  and gone with the figures moved too: still cleared, not reopened", acceptanceAfter({ stands: false, accepted: at, figures: { vendor: 8.5, ours: 8.5 } }), VARIANCE_EVENTS.cleared);
    check("a cache with no Accepted row under it stands on nothing", acceptanceAfter({ stands: true, accepted: null, figures: { vendor: 9, ours: 8.5 } }), VARIANCE_EVENTS.reopened);
    check("  a blank figure is not a figure of zero", acceptanceAfter({ stands: true, accepted: { vendor: null, ours: 10 }, figures: { vendor: 0, ours: 10 } }), VARIANCE_EVENTS.reopened);

    log("");
    log("   each kind's figures are its own:");
    const ordered = { qty: 10, unitPrice: 8.5, invoicedQty: 15 };
    const before = { qty: 12, unitPrice: 9 };
    check("price: the item's unit price and the order's", JSON.stringify(varianceFigures("price", { item: before, orderedItem: ordered })), JSON.stringify({ vendor: 9, ours: 8.5 }));
    check("quantity: the item's own Qty and the order's — never Invoiced Qty", JSON.stringify(varianceFigures("quantity", { item: before, orderedItem: ordered })), JSON.stringify({ vendor: 12, ours: 10 }));
    // #673 — the totals are no kind: a difference is settled as the invoice is entered.
    let totalsFigures = "a kind";
    try {
        varianceFigures("totals", { invoice: { invoiceTotal: 100, calculatedTotal: 99 } });
    } catch {
        totalsFigures = "refused";
    }
    check("totals: no kind since #673, so no figures", totalsFigures, "refused");
    const qtyEdited = { ...before, qty: 13 };
    const priceEdited = { ...before, unitPrice: 9.5 };
    const after = (kind, item, orderedItem = ordered) => {
        const was = varianceFigures(kind, { item: before, orderedItem: ordered });
        return acceptanceAfter({ stands: true, accepted: was, figures: varianceFigures(kind, { item, orderedItem }) });
    };
    check("a quantity edit leaves a price acceptance standing", after("price", qtyEdited), null);
    check("  and reopens a quantity one", after("quantity", qtyEdited), VARIANCE_EVENTS.reopened);
    check("a price edit leaves a quantity acceptance standing", after("quantity", priceEdited), null);
    check("  and reopens a price one", after("price", priceEdited), VARIANCE_EVENTS.reopened);
    check(
        "another invoice charging the same ordered item does not reopen this one",
        after("quantity", before, { ...ordered, invoicedQty: 18 }),
        null
    );

    log("");
    log("   a row's state, and a folded row's:");
    check("a flag clear with a cache set draws nothing", varianceState({ hasPriceVariance: false, priceVarianceAccepted: true }, "price"), null);
    check("a flag set and accepted", varianceState({ hasPriceVariance: true, priceVarianceAccepted: true }, "price"), "accepted");
    check("a flag set and not", varianceState({ hasPriceVariance: true }, "price"), "open");
    check("a fold is open while a half nobody accepted carries one", foldVarianceStates(["accepted", "open"]), "open");
    check("  accepted once every half carrying one is", foldVarianceStates(["accepted", null]), "accepted");
    check("  and nothing where no half carries one", foldVarianceStates([null, null]), null);
    const folded = foldInvoiceItems([
        { id: "r1", materialRecordId: "m1", unitPrice: 9, qty: 10, hasPriceVariance: true, priceVarianceAccepted: true },
        { id: "r2", materialRecordId: "m1", unitPrice: 9, qty: 2, hasPriceVariance: true, priceVarianceAccepted: false },
    ]);
    check("the items table's fold applies it", `${folded.length} ${folded[0].priceVariance} ${folded[0].quantityVariance}`, "1 open null");

    log("");
    log("   which row a mark speaks from:");
    const rows = [
        entry(999, "price", VARIANCE_EVENTS.accepted, "itA"),
        entry(1000, "price", VARIANCE_EVENTS.reopened, "itA"),
        entry(2, "price", VARIANCE_EVENTS.accepted, "itB"),
    ];
    check("the latest is by sequence, -1000 after -999 and not before it", latestVarianceEntry(rows, "price", "itA")?.event, VARIANCE_EVENTS.reopened);
    check("  one item's rows are not another's", latestVarianceEntry(rows, "price", "itB")?.invoiceVarianceLogId, "HYE-INV-261113-01-002");
    check("an open mark reopened says when", varianceNote(rows, "price", ["itA"], "open")?.kind, "reopened");
    check("an accepted mark says who, when and why", JSON.stringify(varianceNote(rows, "price", ["itB"], "accepted")), JSON.stringify({ kind: "accepted", by: "usrA", at: rows[2].eventAt, reason: "agreed with the vendor" }));
    check("an accepted mark whose last row is not an Accepted one names nobody", varianceNote(rows, "price", ["itA"], "accepted"), null);
    check("an open mark whose last row cleared says nothing", varianceNote([entry(4, "price", VARIANCE_EVENTS.cleared, "itC")], "price", ["itC"], "open"), null);
    // #666 — an Admin's taking an acceptance back, named as the acceptance is, with no reason.
    const undoneRows = [
        entry(5, "price", VARIANCE_EVENTS.accepted, "itD"),
        entry(6, "price", VARIANCE_EVENTS.undone, "itD", { recordedBy: ["usrB"], reason: "" }),
    ];
    check(
        "an open mark an Admin reopened says who and when",
        JSON.stringify(varianceNote(undoneRows, "price", ["itD"], "open")),
        JSON.stringify({ kind: "undone", by: "usrB", at: undoneRows[1].eventAt })
    );
    check("  an acceptance taken back is the latest row an acceptance follows", latestVarianceEntry(undoneRows, "price", "itD", ACCEPTANCE_EVENTS)?.event, VARIANCE_EVENTS.undone);
    check("  and a cache still set over it names nobody", varianceNote(undoneRows, "price", ["itD"], "accepted"), null);
    check(
        "accepted again, the mark says the new acceptance",
        varianceNote([...undoneRows, entry(7, "price", VARIANCE_EVENTS.accepted, "itD", { recordedBy: ["usrC"] })], "price", ["itD"], "accepted")?.by,
        "usrC"
    );
    check("an edit's reopening still names nobody", JSON.stringify(varianceNote(rows, "price", ["itA"], "open")), JSON.stringify({ kind: "reopened", at: rows[1].eventAt }));

    // -----------------------------------------------------------------------
    log("");
    log("2. one place writes a flag on a stored row, and it ends what the write moves:");
    const files = [...listJsFiles(repoPath("app")), ...listJsFiles(repoPath("lib"))];
    const flagWrites = [
        ...writesOf(files, "updateInvoiceItem", ["hasPriceVariance", "hasQuantityVariance"]),
        ...writesOf(files, "updateInvoice", ["totalsDiffer"]),
    ];
    const ALLOWED_FLAGS = ["/app/invoices/new/actions.js:createInvoiceHandler", "/lib/variance.server.js:judgeInvoiceAgain"];
    check(
        "every flag write is the create action's or the re-judgment's",
        flagWrites.filter((w) => !ALLOWED_FLAGS.includes(w)).join(", ") || "none",
        "none"
    );
    check("  and both are found writing one", ALLOWED_FLAGS.filter((w) => flagWrites.includes(w)).length, 2);
    const cacheWrites = writesOf(files, "updateInvoiceItem", [ACCEPTED_FIELD]);
    check(
        "the acceptance cache is written in lib/variance.server.js alone",
        [...new Set(cacheWrites.map((w) => w.split(":")[0]))].join(", "),
        "/lib/variance.server.js"
    );
    check(
        "  by its three functions, the third an Admin taking an acceptance back (#666)",
        [...new Set(cacheWrites.map((w) => w.split(":")[1]))].sort().join(", "),
        "acceptVariance, judgeInvoiceAgain, reopenVariance"
    );
    // #672 — the retired cache has no writer, and the ask's has one: the function that writes the
    // row it copies, so the strip's copy cannot stand apart from the log.
    check("  and the retired quantity cache none", writesOf(files, "updateInvoiceItem", ["quantityVarianceAccepted"]).join(", ") || "none", "none");
    check("  nor the retired totals cache (#673)", writesOf(files, "updateInvoice", ["totalsDifferAccepted"]).join(", ") || "none", "none");
    check(
        "Site Asked At is written by writeSiteAsk alone",
        [...new Set(writesOf(files, "updateInvoiceItem", ["siteAskedAt"]))].join(", ") || "none",
        "/lib/variance.server.js:writeSiteAsk"
    );

    const edit = resolveFunction(parseFile("app/invoices/[invoiceId]/actions.js").ast, "updateInvoiceAction");
    // #674 — the split a retroactive request's order makes, which replaced #167's overage split.
    const split = resolveFunction(parseFile("lib/retroactiveRequest.server.js").ast, "attachRetroactiveItems");
    assert("the edit action judges the invoice again", Boolean(edit) && callsTo(edit, "judgeInvoiceAgain").length === 1);
    assert("  and names whose edit it was", Boolean(edit) && callsTo(edit, "judgeInvoiceAgain").every((c) => callPassesProperty(c, "recordedByUserId")));
    assert("a retroactive request's split judges its items again", Boolean(split) && callsTo(split, "judgeInvoiceAgain").length === 1);
    assert(
        "  and leaves the totals alone, which it does not move",
        Boolean(split) && callsTo(split, "judgeInvoiceAgain").every((c) => callPassesProperty(c, "totals"))
    );

    const serverAst = parseFile("lib/variance.server.js").ast;
    const judge = resolveFunction(serverAst, "judgeInvoiceAgain");
    const accept = resolveFunction(serverAst, "acceptVariance");
    const position = (fn, name) => callsTo(fn, name)[0]?.start ?? -1;
    const cacheClears = (fn) =>
        [...callsTo(fn, "updateInvoiceItem"), ...callsTo(fn, "updateInvoice")].filter((c) =>
            callPassesProperty(c, "priceVarianceAccepted") ||
            c.arguments[1]?.properties?.some((p) => p.computed)
        );
    assert(
        "an ending's row is written before its cache is cleared",
        Boolean(judge) && cacheClears(judge).length >= 1 && cacheClears(judge).every((c) => position(judge, "recordEnding") < c.start)
    );
    assert(
        "an acceptance's row is written before its cache is set",
        Boolean(accept) && cacheClears(accept).length >= 1 && cacheClears(accept).every((c) => position(accept, "createInvoiceVarianceLogEntry") < c.start)
    );
    assert("  and a cache that fails takes the row back out", Boolean(accept) && callsTo(accept, "destroyInvoiceVarianceLogEntries").length === 1);
    // #666 — taking an acceptance back is an ending: its row before the cache, and a cache that
    // fails leaves the row for the next press or judgment to finish, so nothing is taken out.
    const reopen = resolveFunction(serverAst, "reopenVariance");
    assert(
        "an acceptance taken back writes its row before it clears the cache",
        Boolean(reopen) && cacheClears(reopen).length === 1 && cacheClears(reopen).every((c) => position(reopen, "recordEnding") > -1 && position(reopen, "recordEnding") < c.start)
    );
    assert("  and takes nothing back out, an ending's shape", Boolean(reopen) && callsTo(reopen, "destroyInvoiceVarianceLogEntries").length === 0);
    let undoneWritten = false;
    if (reopen) {
        for (const call of callsTo(reopen, "recordEnding")) {
            walk(call, (n) => {
                if (n.type === "MemberExpression" && n.object?.name === "VARIANCE_EVENTS" && n.property?.name === "undone") undoneWritten = true;
            });
        }
    }
    assert("  the row it writes is an Acceptance undone one", undoneWritten);
    let readsAccepted = false;
    if (reopen) {
        walk(reopen, (n) => {
            if (n.type !== "BinaryExpression" || n.operator !== "===") return;
            const sides = [n.left, n.right];
            if (sides.some((s) => calleeName(s) === "varianceState") && sides.some((s) => s.type === "Literal" && s.value === "accepted")) {
                readsAccepted = true;
            }
        });
    }
    assert("  and only on a variance that reads accepted", readsAccepted);
    // An item taken off its invoice ends an acceptance taken back as it ends a `Reopened` one: the
    // variance is open again in both, and the log closes it.
    const removed = resolveFunction(serverAst, "recordInvoiceItemsRemoved");
    const runningEvents = [];
    if (removed) {
        walk(removed, (n) => {
            if (n.type === "VariableDeclarator" && n.id?.name === "running") {
                walk(n.init, (m) => {
                    if (m.type === "MemberExpression" && m.object?.name === "VARIANCE_EVENTS") runningEvents.push(m.property.name);
                });
            }
        });
    }
    check("an item removed ends what runs on it, an acceptance taken back included", runningEvents.sort().join(", "), "accepted, reopened, siteAsked, undone");
    const siteAsk = resolveFunction(serverAst, "writeSiteAsk");
    const askCache = siteAsk ? callsTo(siteAsk, "updateInvoiceItem").filter((c) => callPassesProperty(c, "siteAskedAt")) : [];
    assert(
        "an ask's row is written before its cache",
        askCache.length === 1 && askCache.every((c) => position(siteAsk, "createInvoiceVarianceLogEntry") < c.start)
    );
    assert("  and a cache that fails takes the row back out", Boolean(siteAsk) && callsTo(siteAsk, "destroyInvoiceVarianceLogEntries").length === 1);
    assert("the re-judgment ends an ask through it", Boolean(judge) && callsTo(judge, "writeSiteAsk").length >= 1);

    // -----------------------------------------------------------------------
    log("");
    log("3. the control is the office's and the fact is everybody's (#185):");
    const marks = parseFile("app/invoices/[invoiceId]/VarianceAcceptance.js").ast;
    for (const name of ["VarianceMark"]) {
        const fn = resolveFunction(marks, name);
        assert(`${name} resolves`, Boolean(fn));
        if (!fn) continue;
        // The button that opens `Accept`, among #672's others.
        const opensAccept = (c) => {
            let yes = false;
            walk(c.node, (n) => {
                if (n.type === "MemberExpression" && n.object?.name === "ACCEPTANCE_COPY" && n.property?.name === "open") yes = true;
            });
            return yes;
        };
        const controls = [
            ...guardedElements(fn, "button", "canAccept").filter(opensAccept),
            ...guardedElements(fn, "AcceptForm", "canAccept"),
        ];
        check(`  ${name}'s button and form are behind canAccept`, `${controls.length} ${controls.filter((c) => !c.guarded).length}`, "2 0");
        // #666 — what an Admin accepted, an Admin takes back.
        const reopens = guardedElements(fn, "ReopenForm", "canAccept");
        check(`  and so is Reopen (#666)`, `${reopens.length} ${reopens.filter((c) => !c.guarded).length}`, "1 0");
        const notes = guardedElements(fn, "AcceptanceNote", "canAccept");
        check(`  and what it says is not`, `${notes.length} ${notes.filter((c) => c.guarded).length}`, "1 0");
        // #666 — every form the mark opens is closed as it draws once what draws its control is
        // gone. The state outlives a press that lands, so without it `Reopen` straight after
        // `Accept` brings the reason form back open, and a `Decline` hides the office's controls.
        const opens = new Set();
        walk(fn, (n) => {
            if (n.type === "CallExpression" && n.callee?.name === "setOpened" && typeof n.arguments[0]?.value === "string") {
                opens.add(n.arguments[0].value);
            }
        });
        const closes = [];
        for (const stmt of fn.body.body) {
            if (stmt.type !== "IfStatement") continue;
            let closing = false;
            walk(stmt.consequent, (n) => {
                if (n.type === "CallExpression" && n.callee?.name === "setOpened" && n.arguments[0]?.type === "Literal" && n.arguments[0].value === null) closing = true;
            });
            if (!closing) continue;
            walk(stmt.test, (n) => {
                const form = n.type === "LogicalExpression" && n.operator === "&&" && n.left.type === "BinaryExpression" && n.left.left?.name === "opened" ? n.left.right?.value : null;
                if (typeof form !== "string") return;
                const ids = new Set();
                const properties = new Set();
                walk(n.right, (m) => {
                    if (m.type === "MemberExpression" && !m.computed) properties.add(m.property);
                });
                walk(n.right, (m) => {
                    if (m.type === "Identifier" && !properties.has(m)) ids.add(m.name);
                });
                closes.push(`${form}:${[...ids].sort().join(",")}`);
            });
        }
        check(
            `  a form whose control has gone is closed as the mark draws, each one it opens (#666)`,
            `${[...opens].sort().join(",")} | ${closes.sort().join(" ")}`,
            "accept,decline | accept:acceptable,canAccept decline:controls"
        );
    }
    const page = parseFile("app/invoices/[invoiceId]/page.js").ast;
    const handed = [];
    walk(page, (node) => {
        if (node.type === "JSXAttribute" && node.name?.name === "canAccept") {
            const v = node.value?.expression;
            handed.push(v?.type === "MemberExpression" ? `${v.object.name}.${v.property.name}` : "?");
        }
    });
    check("the page hands every mark user.isAdmin", `${handed.length} ${[...new Set(handed)].join(",")}`, "1 user.isAdmin");
    // #672 — the three controls a wait brings are each behind what the page decided.
    const mark = resolveFunction(marks, "VarianceMark");
    const waitControls = mark
        ? ["AskSiteForm", "RaiseWithVendorForm", "DeclineForm"].flatMap((tag) => guardedElements(mark, tag, "controls"))
        : [];
    check(
        "  each of the wait's controls is behind the page's controls",
        `${waitControls.length} ${waitControls.filter((c) => !c.guarded).length}`,
        "3 0"
    );
    const actionsAst = parseFile("app/invoices/[invoiceId]/actions.js").ast;
    let wrapper = null;
    walk(actionsAst, (node) => {
        if (node.type === "VariableDeclarator" && node.id?.name === "acceptVarianceAction") wrapper = node.init?.callee?.name;
    });
    check("  and the action it posts to is withAdminAction", wrapper, "withAdminAction");
    const wrappers = {};
    walk(actionsAst, (node) => {
        if (node.type === "VariableDeclarator" && ["askSiteAction", "raiseWithVendorAction"].includes(node.id?.name)) {
            wrappers[node.id.name] = node.init?.callee?.name;
        }
    });
    check(
        "  and so are the office's two (#672)",
        `${wrappers.askSiteAction} ${wrappers.raiseWithVendorAction}`,
        "withAdminAction withAdminAction"
    );
    let reopenWrapper = null;
    walk(actionsAst, (node) => {
        if (node.type === "VariableDeclarator" && node.id?.name === "reopenVarianceAction") reopenWrapper = node.init?.callee?.name;
    });
    const reopenForm = resolveFunction(marks, "ReopenForm");
    check(
        "  and Reopen posts to an action that is withAdminAction too (#666)",
        `${reopenForm ? callsTo(reopenForm, "useActionState")[0]?.arguments[0]?.name : "?"} ${reopenWrapper}`,
        "reopenVarianceAction withAdminAction"
    );
    // ANTI-VACUITY: the guard reader sees an unguarded control when there is one.
    const planted = parseSource(
        "function VarianceMark({ canAccept }) { return <>{<button />}{canAccept && <AcceptForm />}<AcceptanceNote /></>; }",
        "<planted>"
    ).ast;
    const plantedFn = resolveFunction(planted, "VarianceMark");
    check(
        "  a planted unguarded button is seen",
        guardedElements(plantedFn, "button", "canAccept").filter((c) => !c.guarded).length,
        1
    );

    // -----------------------------------------------------------------------
    log("");
    log("4. the payment check asks, lists what is open, and states the wait as information:");
    const lines = openVariances({
        folded: [
            { key: "a", label: "Gate valve 2 in", priceVariance: "open", quantityVariance: "accepted" },
            { key: "b", label: "Elbow", priceVariance: "accepted", quantityVariance: null },
        ],
        invoice: { totalsDiffer: true },
    });
    check(
        "an open variance is listed by its badge and its item, an accepted one is not",
        lines.map((l) => l.text).join(" | "),
        `${VARIANCE_COPY.price} — Gate valve 2 in`
    );
    // #673 — an invoice saves with its totals differing only with the reason for them.
    check("  nor a totals difference", openVariances({ folded: [], invoice: { totalsDiffer: true } }).length, 0);
    const payment = parseFile("app/invoices/[invoiceId]/PaymentSection.js");
    let ask = null;
    walk(payment.ast, (node) => {
        if (node.type === "FunctionDeclaration" && node.id?.name === "askFirst") ask = node;
    });
    assert("the question stops the submission", Boolean(ask) && callsTo(ask, "preventDefault").length === 1);
    let form = null;
    walk(payment.ast, (node) => {
        if (node.type === "JSXElement" && node.openingElement.name.name === "form") form = node;
    });
    const onSubmit = form?.openingElement.attributes.find((a) => a.name?.name === "onSubmit")?.value?.expression?.name;
    check("  as the form's onSubmit, so Enter in the field asks too", onSubmit, "askFirst");
    let deliveryClass = null;
    walk(payment.ast, (node) => {
        if (node.type !== "JSXElement" || node.openingElement.name.name !== "li") return;
        let names = false;
        walk(node, (n) => {
            if (n.type === "MemberExpression" && n.property?.name === "delivery") names = true;
        });
        if (!names) return;
        const cls = node.openingElement.attributes.find((a) => a.name?.name === "className");
        deliveryClass = cls?.value?.value ?? null;
    });
    assert("the delivery's sentence is drawn", deliveryClass !== null);
    assert("  in neither red nor amber", deliveryClass !== null && !/red|amber/.test(deliveryClass));
    const confirms = [];
    walk(payment.ast, (node) => {
        if (node.type !== "JSXElement" || node.openingElement.name.name !== "button") return;
        let says = false;
        walk(node, (n) => {
            if (n.type === "MemberExpression" && n.object?.name === "PAYMENT_CHECK_COPY" && n.property?.name === "confirm") says = true;
        });
        if (!says) return;
        confirms.push(node.openingElement.attributes.find((a) => a.name?.name === "type")?.value?.value);
    });
    check("the confirming button is a submit and says so", confirms.join(","), "submit");
    assert("  in words of its own", PAYMENT_CHECK_COPY.confirm === "Save payment anyway");

    // -----------------------------------------------------------------------
    log("");
    log("5. the words:");
    check("the kinds an Admin may accept", ACCEPTABLE_KINDS.join(", "), "price");
    assert("  a quantity variance is not one of them (#672)", !isAcceptableKind("quantity") && !ACCEPTANCE_COPY.badge.quantity);
    assert("  nor is a word that is no kind", !isAcceptableKind("other"));
    check("  and a stored quantity cache draws open, not accepted", varianceState({ hasQuantityVariance: true, quantityVarianceAccepted: true }, "quantity"), "open");
    for (const kind of ACCEPTABLE_KINDS) {
        const open = VARIANCE_COPY[kind];
        const accepted = ACCEPTANCE_COPY.badge[kind];
        assert(`${kind}: the open badge is the kind's word marked`, open === `⚠ ${VARIANCE_KINDS[kind]}`);
        assert(`  the accepted badge leads with the same word`, accepted.startsWith(VARIANCE_KINDS[kind]));
        assert(`  carries no warning mark`, !accepted.includes("⚠"));
        assert(`  and is not the open badge`, accepted !== open);
    }
    const choices = schemaChoices();
    // #673 stopped writing `Totals differ`; the choice stays on the base until Soo deletes it
    // after the deploy, which is why the script that made it still lists it.
    check(
        "the schema's Variance choices are the words the code writes, and the one #673 retired",
        (choices.VARIANCE_CHOICES || []).join(", "),
        [...VARIANCE_KIND_VALUES, "Totals differ"].join(", ")
    );
    check("the schema's Event choices are the events the code writes", (choices.EVENT_CHOICES || []).join(", "), VARIANCE_EVENT_VALUES.join(", "));
    assert(`quantity: the open badge is the kind's word marked`, VARIANCE_COPY.quantity === `⚠ ${VARIANCE_KINDS.quantity}`);
    check(
        "  seven events, #648's three, then #672's, then #666's",
        VARIANCE_EVENT_VALUES.join(", "),
        "Accepted, Reopened, Cleared, Raised with vendor, Site asked, Declined, Acceptance undone"
    );
    assert("an acceptance taken back reads as reopened, by whom (#666)", ACCEPTANCE_COPY.reopenedBy === `${ACCEPTANCE_COPY.reopened} by`);
    assert("a reason is required, in the app's words", ACCEPTANCE_COPY.refusals.reason === "Reason is required.");

    // -----------------------------------------------------------------------
    log("");
    log("6. a refused reason takes the caret back, by the controls' one rule (#522):");
    const reasonFields = resolveFunction(marks, "ReasonFields");
    assert("ReasonFields resolves", Boolean(reasonFields));
    let importsRule = false;
    walk(marks, (node) => {
        if (node.type !== "ImportDeclaration" || node.source.value !== "@/app/components/Controls") return;
        if (node.specifiers.some((s) => s.imported?.name === "useRefusalFocus")) importsRule = true;
    });
    let focusName = null;
    let formRef = null;
    if (reasonFields) {
        walk(reasonFields, (node) => {
            if (node.type === "VariableDeclarator" && node.init?.type === "CallExpression" && node.init.callee?.name === "useRefusalFocus") {
                focusName = node.id.name;
            }
            if (node.type === "JSXElement" && node.openingElement.name?.name === "form") {
                formRef = jsxAttribute(node, "ref")?.value?.expression?.name ?? null;
            }
        });
    }
    check("the reason's form asks the controls' rule for a refused press", `${importsRule} ${Boolean(focusName)}`, "true true");
    const handOvers = reasonFields && focusName ? callsTo(reasonFields, focusName) : [];
    const handOverParents = reasonFields ? parentMap(reasonFields) : new Map();
    const handsOver = handOvers.filter((call) => {
        const arg = call.arguments[0];
        const theForm = arg?.type === "MemberExpression" && arg.object?.name === formRef && arg.property?.name === "current";
        let onReason = false;
        for (let cur = handOverParents.get(call); cur && cur !== reasonFields; cur = handOverParents.get(cur)) {
            if (cur.type === "IfStatement" && testsReasonRefusal(cur.test, reasonFields)) onReason = true;
        }
        return theForm && onReason && insideCallTo(reasonFields, call, "useEffect");
    });
    check(
        "  and hands it the form once the reason's refusal has rendered",
        `${Boolean(formRef)} ${handsOver.length}`,
        "true 1"
    );
    const boxes = reasonFields ? reasonBox(reasonFields) : [];
    check(
        "  the reason's box says it refuses, on that refusal",
        boxes.map((b) => b.inRefusingBox).join(" "),
        "true"
    );
    check(
        "  and is marked invalid and described by it",
        boxes.map((b) => `${b.invalid} ${b.described}`).join(" "),
        "true true"
    );
    const selectors = [];
    const ruleFn = resolveFunction(parseFile("app/components/Controls.js").ast, "useRefusalFocus");
    if (ruleFn) {
        for (const call of callsTo(ruleFn, "querySelectorAll")) {
            const arg = call.arguments[0];
            if (arg?.type === "Literal") selectors.push(arg.value);
        }
    }
    assert(
        "the controls' rule finds a text box in a refused field",
        selectors.some((s) => s.split(",").map((part) => part.trim()).includes("textarea"))
    );
    assert(
        "  and a select, which a totals reason is (#673)",
        selectors.some((s) => s.split(",").map((part) => part.trim()).includes("select"))
    );
    // Each form that holds a reason, by the action it posts to; and each of those actions marks its
    // blank reason's refusal as the reason's, the only one ReasonFields takes the caret back for.
    const holders = [];
    walk(marks, (node) => {
        if (node.type !== "FunctionDeclaration" || node === reasonFields) return;
        let holds = false;
        walk(node, (n) => {
            if (n.type === "JSXElement" && n.openingElement.name?.name === "ReasonFields") holds = true;
        });
        if (!holds) return;
        const bound = callsTo(node, "useActionState")[0]?.arguments[0]?.name ?? "?";
        holders.push(`${node.id.name}:${bound}`);
    });
    check(
        "the forms holding a reason are Accept's and Decline's",
        holders.sort().join(" "),
        "AcceptForm:acceptVarianceAction DeclineForm:declineSiteAskAction"
    );
    for (const name of ["acceptVarianceAction", "declineSiteAskAction"]) {
        const handler = resolveFunction(actionsAst, name);
        const refusals = [];
        if (handler) {
            walk(handler, (node) => {
                if (node.type !== "ReturnStatement" || node.argument?.type !== "ObjectExpression") return;
                const props = node.argument.properties;
                const error = props.find((p) => p.key?.name === "error")?.value;
                const isReason = error?.type === "MemberExpression" && error.property?.name === "reason" && error.object?.property?.name === "refusals";
                if (!isReason) return;
                const refused = props.find((p) => p.key?.name === "refused")?.value;
                refusals.push(refused?.type === "Literal" ? refused.value : "unmarked");
            });
        }
        check(`  ${name} marks its blank reason's refusal as the reason's`, refusals.join(" "), "reason");
    }
    // ANTI-VACUITY: a reason outside the box that says it refuses, and a box no refusal marks.
    const plantedReason = parseSource(
        'function ReasonFields({ state }) { return <form><div data-refused={state?.refused === "reason" ? "" : undefined} />' +
            '<textarea name="reason" aria-invalid={state?.refused === "reason"} />' +
            '<div data-refused={state?.error ? "" : undefined}><textarea name="reason" /></div></form>; }',
        "<planted>"
    ).ast;
    check(
        "  a planted reason outside its box, and one in a box any refusal marks, are seen",
        reasonBox(resolveFunction(plantedReason, "ReasonFields")).map((b) => `${b.inRefusingBox} ${b.invalid}`).join(" | "),
        "false true | false false"
    );
}

if (isMain(import.meta.url)) standalone(title, run);
