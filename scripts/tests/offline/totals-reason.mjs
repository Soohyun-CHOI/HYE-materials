// A totals difference is settled while the invoice is entered (#673).
//
// WHAT IS HELD, IN THE ORDER A DEFECT WOULD COST THE MOST.
//
//   1. THE JUDGMENT. A save whose Invoice Total differs from the sum of what was typed is
//      refused without a reason, or with `Other` and nothing typed, and the refusal names the
//      control it is about; totals that agree ask nothing. What a save writes follows from it:
//      a reason with who and when while they differ, all four fields emptied once they agree,
//      and nothing at all on an edit that leaves the reason, its notes and the difference as
//      they were — so correcting a Due Date does not make the editor the one who explained the
//      totals. The difference is what is compared, not the two totals: both moving by the same
//      figure leaves the reason standing.
//   2. BOTH ACTIONS REFUSE BEFORE THEIR FIRST WRITE, AND RETURN THE REFUSAL. The quiet mutant is
//      the refusal computed and dropped, or asked after the header is written — either saves an
//      invoice with a difference nobody explained, which is the open item #673 removed, with no
//      way left to see it: nothing marks a totals difference after the save any more.
//   3. THE WRITER WRITES THE FOUR FIELDS, AND EACH ACTION HANDS IT THE REASON. A reason chosen
//      on the form and dropped between the action and the record is the same open item.
//   4. THE FORMS ASK IT WHERE THE DIFFERENCE IS SAID, AND A REFUSAL TAKES FOCUS TO THE CONTROL
//      IT NAMES (#522). Both forms draw `TotalsReason` in the branch that says the totals
//      differ; it hands its box to `useRefusalFocus` once a refusal has rendered, and each of its
//      two boxes says it refuses on that refusal alone. Neither control is `required`, so the
//      refusal is the app's words and not the browser's bubble.
//   5. THE SELECT AND THE DETAIL. The reasons are the choices the schema script made, in its
//      order; the invoice's page ends its totals on the Invoice Total and states the reason
//      under it, and no stored screen wears `⚠ Totals differ` any more.
//
// The sum both forms show and both actions judge with is `invoiceSum`, held for every money term
// by `invoice-money-terms.mjs` beside the form's own declaration.

import { readFileSync } from "node:fs";
import {
    OTHER_REASON,
    TOTALS_REASONS,
    TOTALS_REASON_COPY,
    TOTALS_REASON_FIELDS,
    refusesTotalsReason,
    storedReasonHolds,
    totalsExplanation,
    totalsReasonRefusal,
    totalsReasonWrite,
} from "../../../lib/invoiceTotals.js";
import { ACCEPTABLE_KINDS, VARIANCE_KINDS } from "../../../lib/variance.js";
import { callPassesProperty, callsTo, insideCallTo, listJsFiles, parentMap, parseFile, parseSource, repoPath, resolveFunction, toPosix, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A totals difference is settled while the invoice is entered (#673)";

const CREATE_ACTION = "app/invoices/new/actions.js";
const EDIT_ACTION = "app/invoices/[invoiceId]/actions.js";
const CREATE_FORM = "app/invoices/new/InvoiceForm.js";
const EDIT_FORM = "app/invoices/[invoiceId]/edit/EditInvoiceForm.js";
const COMPONENT = "app/invoices/TotalsReason.js";
const WRITER = "lib/airtable/invoices.js";
const DETAIL = "app/invoices/[invoiceId]/page.js";
const SCHEMA = "scripts/import/ran/add_totals_reason_673.mjs";

const FIELDS = ["Totals Reason", "Totals Reason Notes", "Totals Explained By", "Totals Explained At"];

/** Every string literal and template chunk in a subtree. */
function literalsIn(node) {
    const out = [];
    walk(node, (n) => {
        if (n.type === "Literal" && typeof n.value === "string") out.push(n.value);
        else if (n.type === "TemplateElement") out.push(n.value.cooked ?? "");
    });
    return out;
}

/** The first position of a call to any of `names` in `fn`, or Infinity. */
function firstOf(fn, names) {
    const starts = names.flatMap((name) => callsTo(fn, name).map((c) => c.start));
    return starts.length ? Math.min(...starts) : Infinity;
}

/** Whether `fn` returns what its call to `callee` answered: `const x = callee(…)` and a `return x`. */
function returnsResultOf(fn, callee) {
    const bound = [];
    walk(fn, (n) => {
        if (n.type === "VariableDeclarator" && n.init?.type === "CallExpression" && callsTo(n.init, callee)[0] === n.init) {
            bound.push(n.id.name);
        }
    });
    let returned = false;
    walk(fn, (n) => {
        if (n.type === "ReturnStatement" && n.argument?.type === "Identifier" && bound.includes(n.argument.name)) returned = true;
    });
    return returned;
}

/** The JSX elements named `tag` in a tree. */
function elementsNamed(ast, tag) {
    const out = [];
    walk(ast, (n) => {
        if (n.type === "JSXElement" && n.openingElement.name?.name === tag) out.push(n);
    });
    return out;
}

const attribute = (element, name) =>
    element.openingElement.attributes.find((a) => a.type === "JSXAttribute" && a.name?.name === name) ?? null;

/** `TOTALS_REASON_FIELDS.reason` → "reason", or null. */
const fieldKey = (expr) =>
    expr?.type === "MemberExpression" && expr.object?.name === "TOTALS_REASON_FIELDS" ? expr.property?.name : null;

/** Whether `element` sits in the consequent of a `totalsMismatch ? … : …` above it. */
function inMismatchBranch(ast, element) {
    const parents = parentMap(ast);
    let child = element;
    for (let cur = parents.get(element); cur; child = cur, cur = parents.get(cur)) {
        if (cur.type === "ConditionalExpression" && cur.test?.name === "totalsMismatch") return cur.consequent === child;
    }
    return false;
}

/** Each `data-refused` box in the component, by the field its test names; "?" where it tests none. */
function refusingBoxes(fn) {
    const out = [];
    walk(fn, (n) => {
        if (n.type !== "JSXElement") return;
        const attr = attribute(n, "data-refused");
        if (!attr) return;
        const test = attr.value?.expression?.test;
        const named =
            test?.type === "BinaryExpression" && test.operator === "===" && test.left?.name === "refused"
                ? fieldKey(test.right)
                : null;
        out.push(named ?? "?");
    });
    return out;
}

export function run({ check, assert, log }) {
    // -----------------------------------------------------------------------
    log("1. what a save is refused, and what it writes:");
    const differ = { invoiceTotal: 1620, calculatedTotal: 1710 };
    check("totals that agree ask nothing", totalsReasonRefusal({ invoiceTotal: 100, calculatedTotal: 100.004, reason: "" }), null);
    check(
        "  a difference with no reason is refused, naming the reason",
        totalsReasonRefusal({ ...differ, reason: "" })?.refused,
        TOTALS_REASON_FIELDS.reason
    );
    check("  as is a word that is not one of the reasons", totalsReasonRefusal({ ...differ, reason: "Because" })?.refused, TOTALS_REASON_FIELDS.reason);
    check(
        "  and Other with nothing typed, naming what it is",
        totalsReasonRefusal({ ...differ, reason: OTHER_REASON, notes: "   " })?.refused,
        TOTALS_REASON_FIELDS.notes
    );
    check("  a reason is enough", totalsReasonRefusal({ ...differ, reason: "Rounding" }), null);
    check("  and Other with what it is", totalsReasonRefusal({ ...differ, reason: OTHER_REASON, notes: "Pallet deposit" }), null);
    check(
        "  each refusal says what to do, in the copy's words",
        [totalsReasonRefusal({ ...differ, reason: "" })?.error, totalsReasonRefusal({ ...differ, reason: OTHER_REASON })?.error].join(" | "),
        `${TOTALS_REASON_COPY.refusals.reason} | ${TOTALS_REASON_COPY.refusals.notes}`
    );
    assert("  and a form can tell one of them from any other refusal", refusesTotalsReason(totalsReasonRefusal({ ...differ, reason: "" })) && !refusesTotalsReason({ error: "Select a Vendor." }));

    log("");
    log("   what an entry writes:");
    check("a difference writes its reason", JSON.stringify(totalsReasonWrite({ ...differ, reason: "Rounding", notes: "ignored" })), JSON.stringify({ reason: "Rounding", notes: "" }));
    check("  Other writes what was typed, trimmed", JSON.stringify(totalsReasonWrite({ ...differ, reason: OTHER_REASON, notes: "  Pallet deposit " })), JSON.stringify({ reason: OTHER_REASON, notes: "Pallet deposit" }));
    check("  totals that agree write nothing", totalsReasonWrite({ invoiceTotal: 100, calculatedTotal: 100, reason: "Rounding" }), undefined);

    log("");
    log("   what an edit writes, against what the invoice holds:");
    const stored = { totalsReason: "Rounding", totalsReasonNotes: "", invoiceTotal: 1620, calculatedTotal: 1710 };
    check("the same reason over the same difference keeps who and when", totalsReasonWrite({ ...differ, reason: "Rounding", stored }), undefined);
    check(
        "  and so does the same difference between two moved totals",
        totalsReasonWrite({ invoiceTotal: 1630, calculatedTotal: 1720, reason: "Rounding", stored }),
        undefined
    );
    check(
        "  a moved difference writes the reason again",
        JSON.stringify(totalsReasonWrite({ invoiceTotal: 1620, calculatedTotal: 1720, reason: "Rounding", stored })),
        JSON.stringify({ reason: "Rounding", notes: "" })
    );
    check("  as does a different reason", totalsReasonWrite({ ...differ, reason: "Discount or credit", stored })?.reason, "Discount or credit");
    const storedOther = { ...stored, totalsReason: OTHER_REASON, totalsReasonNotes: "Pallet deposit" };
    check("  and Other described differently", totalsReasonWrite({ ...differ, reason: OTHER_REASON, notes: "Crate fee", stored: storedOther })?.notes, "Crate fee");
    check("totals made to agree empty all four", totalsReasonWrite({ invoiceTotal: 1710, calculatedTotal: 1710, reason: "", stored }), null);
    check("  and an invoice holding none has nothing to empty", totalsReasonWrite({ invoiceTotal: 1710, calculatedTotal: 1710, reason: "", stored: { ...stored, totalsReason: null } }), undefined);
    check("the stored reason holds over its own difference", storedReasonHolds(stored, 1620, 1710.004), true);
    check("  not over another", storedReasonHolds(stored, 1620, 1720), false);
    check("  and none holds where none is stored", storedReasonHolds({ ...stored, totalsReason: null }, 1620, 1710), false);

    log("");
    log("   the line under the invoice's total:");
    const saved = { totalsDiffer: true, totalsReason: "Rounding", invoiceTotal: 1620, calculatedTotal: 1710, totalsExplainedBy: ["usrA"], totalsExplainedAt: "2026-12-03T20:00:00.000Z" };
    check(
        "a saved difference states the sum, the gap, which side, the reason, who and when",
        JSON.stringify(totalsExplanation(saved)),
        JSON.stringify({ sum: 1710, gap: 90, more: true, reason: "Rounding", by: "usrA", at: "2026-12-03T20:00:00.000Z" })
    );
    check("  a sum under the total is less", totalsExplanation({ ...saved, calculatedTotal: 1600 })?.more, false);
    check("  Other states what was typed", totalsExplanation({ ...saved, totalsReason: OTHER_REASON, totalsReasonNotes: "Pallet deposit" })?.reason, "Pallet deposit");
    check("  totals that agree state nothing, whatever is stored", totalsExplanation({ ...saved, totalsDiffer: false }), null);
    check("  nor a difference with no reason", totalsExplanation({ ...saved, totalsReason: null }), null);
    check(
        "  in words",
        TOTALS_REASON_COPY.detail({ sum: "$1,710.00", gap: "$90.00", more: true }),
        "The figures above add up to $1,710.00, $90.00 more than the Invoice Total."
    );

    // -----------------------------------------------------------------------
    log("");
    log("2. both actions refuse before their first write, and return the refusal:");
    for (const [path, name, writes] of [
        [CREATE_ACTION, "createInvoiceAction", ["createInvoice"]],
        [EDIT_ACTION, "updateInvoiceAction", ["updateInvoice", "replaceInvoiceFile", "updateInvoiceItem", "createInvoiceItem"]],
    ]) {
        const fn = resolveFunction(parseFile(path).ast, name);
        assert(`${name} resolves`, Boolean(fn));
        if (!fn) continue;
        const refusal = callsTo(fn, "totalsReasonRefusal");
        check(`  ${name} asks once`, refusal.length, 1);
        assert(`  ${name} asks before its first write`, refusal.length === 1 && refusal[0].start < firstOf(fn, writes));
        assert(`  ${name} returns what it was told`, returnsResultOf(fn, "totalsReasonRefusal"));
        // ANTI-VACUITY: the write it is placed against was found, or "before" compares with nothing.
        assert(`  ${name}'s first write was found`, firstOf(fn, writes) !== Infinity);
        const handed = callsTo(fn, writes[0]).filter((c) => callPassesProperty(c, "totalsReason"));
        check(`  and hands ${writes[0]} the reason`, handed.length, 1);
        check(`  ${name} has totalsReasonWrite decide it`, callsTo(fn, "totalsReasonWrite").length, 1);
    }
    const planted = parseSource(
        "async function h() { const r = totalsReasonRefusal({}); await createInvoice({ totalsReason: 1 }); if (r) return 'r'; }",
        "<planted>"
    ).ast;
    assert("  a planted refusal computed and dropped is seen", !returnsResultOf(planted, "totalsReasonRefusal"));

    // -----------------------------------------------------------------------
    log("");
    log("3. the writer writes the four fields:");
    const writerAst = parseFile(WRITER).ast;
    const fields = resolveFunction(writerAst, "totalsReasonFields");
    assert("totalsReasonFields resolves", Boolean(fields));
    // Each object it hands back with any field in it — the reason's and the emptying — names all
    // four, so a reason is never written without who and when, nor emptied leaving them.
    const returned = [];
    if (fields) {
        walk(fields, (n) => {
            if (n.type === "ReturnStatement" && n.argument?.type === "ObjectExpression" && n.argument.properties.length > 0) {
                returned.push(n.argument.properties.map((p) => p.key?.value ?? p.key?.name));
            }
        });
    }
    check("  it writes and empties", returned.length, 2);
    for (const field of FIELDS) check(`  both name "${field}"`, returned.filter((keys) => keys.includes(field)).length, 2);
    for (const name of ["createInvoice", "updateInvoice"]) {
        const fn = resolveFunction(writerAst, name);
        check(`  ${name} writes through it`, Boolean(fn) && callsTo(fn, "totalsReasonFields").length, 1);
    }
    const reader = resolveFunction(writerAst, "recordToInvoice");
    const read = reader ? literalsIn(reader) : [];
    for (const field of FIELDS) check(`  recordToInvoice reads "${field}"`, read.includes(field), true);
    assert("  and the reader walk saw the record's other fields", read.includes("Invoice Total"));
    check("  and reads the retired acceptance no longer", read.includes("Totals Differ Accepted"), false);

    // -----------------------------------------------------------------------
    log("");
    log("4. the forms ask it where the difference is said, and a refusal takes focus (#522):");
    for (const path of [CREATE_FORM, EDIT_FORM]) {
        const { ast } = parseFile(path);
        const drawn = elementsNamed(ast, "TotalsReason");
        check(`  ${path.split("/").at(-1)} draws it once`, drawn.length, 1);
        check(`  ${path.split("/").at(-1)} draws it in the branch saying the totals differ`, drawn.every((el) => inMismatchBranch(ast, el)), true);
        check(`  ${path.split("/").at(-1)} draws its refusal there rather than at the top`, callsTo(ast, "refusesTotalsReason").length, 1);
    }
    const { ast: componentAst } = parseFile(COMPONENT);
    let component = null;
    walk(componentAst, (n) => {
        if (n.type === "FunctionDeclaration" && n.id?.name === "TotalsReason") component = n;
    });
    assert("TotalsReason resolves", Boolean(component));
    let focusName = null;
    if (component) {
        walk(component, (n) => {
            if (n.type === "VariableDeclarator" && n.init?.type === "CallExpression" && n.init.callee?.name === "useRefusalFocus") focusName = n.id.name;
        });
    }
    const handOvers = component && focusName ? callsTo(component, focusName) : [];
    check(
        "  it hands its box to the controls' rule once a refusal has rendered",
        handOvers.filter((c) => insideCallTo(component, c, "useEffect") && c.arguments[0]?.type === "MemberExpression" && c.arguments[0].property?.name === "current").length,
        1
    );
    check("  each box says it refuses on its own field's refusal", (component ? refusingBoxes(component) : []).join(" "), "reason notes");
    const controls = component ? [...elementsNamed(component, "select"), ...elementsNamed(component, "textarea")] : [];
    check(
        "  the select and the box send the two fields",
        controls.map((el) => fieldKey(attribute(el, "name")?.value?.expression)).join(" "),
        "reason notes"
    );
    check("  and neither is required", controls.filter((el) => attribute(el, "required")).length, 0);
    const plantedBox = parseSource("function T({ refused }) { return <div data-refused=\"\"><select /></div>; }", "<planted>").ast;
    check("  a planted box marked on every refusal is seen", refusingBoxes(plantedBox).join(" "), "?");

    // -----------------------------------------------------------------------
    log("");
    log("5. the select, and the screens that no longer mark a difference:");
    const choices = [];
    walk(parseFile(SCHEMA).ast, (n) => {
        if (n.type !== "VariableDeclarator" || n.id?.name !== "TOTALS_REASON_CHOICES") return;
        for (const el of n.init.elements) choices.push(el.properties.find((p) => p.key.name === "name").value.value);
    });
    check("the reasons are the select's choices, in its order", TOTALS_REASONS.join(", "), choices.join(", "));
    assert("  the walk read the schema script's list", choices.length === 5);
    check("  Other is the last", TOTALS_REASONS.at(-1), OTHER_REASON);
    check("no variance kind is the totals", Object.keys(VARIANCE_KINDS).includes("totals") || ACCEPTABLE_KINDS.includes("totals"), false);
    const rows = [];
    walk(parseFile(DETAIL).ast, (n) => {
        if (n.type === "VariableDeclarator" && n.id?.name === "summaryRows") rows.push(...literalsIn(n.init));
    });
    check("the invoice's totals end on the Invoice Total", `${rows.includes("Invoice Total")} ${rows.includes("Calculated Total")}`, "true false");
    check("  and its page states the reason under them", callsTo(parseFile(DETAIL).ast, "totalsExplanation").length, 1);
    // The mark's own words are the forms' alone: every file under app/ naming them is one of the two.
    const marking = listJsFiles(repoPath("app"))
        .map((file) => toPosix(file.slice(repoPath("").length + 1)))
        .filter((rel) => /VARIANCE_COPY\.totalsDiffer\b|ACCEPTANCE_COPY\.badge\.totals\b/.test(readFileSync(repoPath(rel), "utf8")));
    check("no screen wears the totals mark", marking.join(", ") || "none", "none");
    assert(
        "  and the scan would see one",
        /VARIANCE_COPY\.totalsDiffer\b/.test("<span>{VARIANCE_COPY.totalsDiffer}</span>") && listJsFiles(repoPath("app")).length > 50
    );
}

if (isMain(import.meta.url)) standalone(title, run);
