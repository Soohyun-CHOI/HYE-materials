// An item as the vendor wrote it, spread over its orders (#660), and its split by PO (#665).
//
// WHAT THIS HOLDS. The office enters an invoice's items as the vendor wrote them — a material,
// a quantity, a price — and `lib/invoiceSpread.js` spreads each over the ordered items of the
// invoice's orders holding that material at that ordered price, oldest order first, what no
// ordered item has left on the last one filled. The pour is `fillOrderedItems`, a delivery's
// (#162), so the first half here is the rule's clauses and the second is that it is ONE pour:
// the delivery planner and the invoice spread both call it, and neither carries a loop of its
// own. Then what is saved and read back: `Position` on every share, an item read back as its
// shares in fill order, and where an item names its order.
//
// THE EDIT SCREEN'S TWO HALVES ARE HERE TOO, because both are judgments: which ordered items an
// item may be on, and what a save of its split writes. And the record: an invoice item an edit
// removes leaves its variances' rows standing with a `Cleared` row, written before the destroy,
// never a deletion of them.
//
// #665 — ONE ITEM, ONE QUANTITY, ITS SPLIT BY PO UNDER IT ON BOTH FORMS. First in `run()`, so
// nothing older throws before it: a split set by hand taken as given and counted for the items
// below it; whether each share will be a quantity variance by `lib/variance.js`'s own predicate,
// over every share of the invoice; the sentences that say so; and that a save writes what the
// form showed or nothing — both actions spread again and compare before their first write.

import { readFileSync } from "node:fs";
import {
    INVOICE_SPREAD_COPY,
    apartFromInvoice,
    invoicePositions,
    namesOrder,
    orderNaming,
    planShareEdits,
    positionCandidates,
    shareLabel,
    splitSum,
    spreadChoices,
    spreadInvoiceItems,
    spreadKey,
    spreadSignature,
    spreadWarnings,
} from "../../../lib/invoiceSpread.js";
import { VARIANCE_COPY } from "../../../lib/variance.js";
import { callsBefore, callsTo, parseFile, repoPath, resolveFunction, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Invoice spread — an item as the vendor wrote it, over its orders (#660, #665)";

const PO_A = { id: "recPoA", poId: "HYE-PO-260901-01", createdDate: "2026-09-01" };
const PO_B = { id: "recPoB", poId: "HYE-PO-260905-01", createdDate: "2026-09-05" };
const PO_C = { id: "recPoC", poId: "HYE-PO-260907-01", createdDate: "2026-09-07" };

const ordered = (id, po, seq, over = {}) => ({
    id,
    poItemId: `${po.poId}-${String(seq).padStart(3, "0")}`,
    poRecordId: po.id,
    poId: po.poId,
    poCreatedDate: po.createdDate,
    materialRecordId: "recElbow",
    itemName: "Elbow",
    size: '3"',
    maker: "",
    unit: "EA",
    qty: 5,
    unitPrice: 10,
    invoicedQty: 0,
    ...over,
});

// Elbow at $10 on A (5) and B (4); a Tee on B; Elbow at $12 on C; an item with no material on A.
const A1 = ordered("recA1", PO_A, 1);
const B1 = ordered("recB1", PO_B, 1, { qty: 4 });
const B2 = ordered("recB2", PO_B, 2, { materialRecordId: "recTee", itemName: "Tee", qty: 3, unitPrice: 7 });
const C1 = ordered("recC1", PO_C, 1, { qty: 6, unitPrice: 12 });
const A2 = ordered("recA2", PO_A, 2, { materialRecordId: null, itemName: "Cap", qty: 2, unitPrice: 5 });
const ALL = [B2, C1, A2, B1, A1]; // deliberately out of fill order

const ELBOW = spreadKey(A1);
const shareSummary = (s) => s.shares.map((x) => `${x.orderedItem.id}:${x.qty}`).join(" ");

export function run({ check, assert, log }) {
    splitChecks({ check, assert, log });

    log("");
    log("one choice is a material at one ordered price:");
    check("the key is the material and the ordered price", ELBOW, "mat::recElbow::10");
    check("  so one material on two orders at one price is one choice", spreadKey(B1), ELBOW);
    check("  and at another price, another", spreadKey(C1) === ELBOW, false);
    check("an ordered item with no material is a choice of its own", spreadKey(A2), "item::recA2");
    const choices = spreadChoices(ALL);
    const elbow = choices.find((c) => c.key === ELBOW);
    check("the choices, one per key", choices.length, 4);
    check("  a choice holds its ordered items in fill order", elbow.orderedItems.map((o) => o.id).join(","), "recA1,recB1");
    check("  and what is uninvoiced on all of them", elbow.uninvoiced, 9);
    check("  and the orders it is on", elbow.poIds.join(","), "HYE-PO-260901-01,HYE-PO-260905-01");
    check("a material at two prices says so on both choices", choices.filter((c) => c.sharesMaterial).length, 2);
    const full = spreadChoices([ordered("recF", PO_A, 3, { materialRecordId: "recFull", invoicedQty: 5 }), ...ALL]);
    check("a choice with nothing uninvoiced comes last", full.at(-1).materialRecordId, "recFull");
    check(
        "the label names orders and price only where the material stands twice",
        [INVOICE_SPREAD_COPY.choice(choices.find((c) => c.materialRecordId === "recTee")), INVOICE_SPREAD_COPY.choice(elbow)].join(" | "),
        'Tee 3" (Uninvoiced: 3) | Elbow 3" · HYE-PO-260901-01, HYE-PO-260905-01 · $10.00 (Uninvoiced: 9)'
    );

    log("");
    log("the spread — oldest order first, the rest on the last one filled:");
    const one = (qty, items = ALL) => spreadInvoiceItems({ entries: [{ key: ELBOW, qty }], orderedItems: items })[0];
    check("within what is left: the older order first, then the newer", shareSummary(one(7)), "recA1:5 recB1:2");
    check("  nothing over", one(7).over, 0);
    check("  and what was left is said", one(7).left, 9);
    check("all of it on the older order when it has room", shareSummary(one(3)), "recA1:3");
    check("past everything left: the excess on the last share", shareSummary(one(12)), "recA1:5 recB1:7");
    check("  and it is over", one(12).over, 3);
    const spent = [ordered("recA1", PO_A, 1, { invoicedQty: 5 }), ordered("recB1", PO_B, 1, { qty: 4, invoicedQty: 4 })];
    check("nothing left anywhere: all of it on the newest", shareSummary(one(2, spent)), "recB1:2");
    check("  over by all of it, with nothing left", `${one(2, spent).over} ${one(2, spent).left}`, "2 0");
    const sameDay = [
        ordered("recX2", { ...PO_A, id: "recPoX2", poId: "HYE-PO-260901-02" }, 1),
        ordered("recX1", { ...PO_A, id: "recPoX1", poId: "HYE-PO-260901-01" }, 1),
    ];
    check("orders of one day go by PO ID", shareSummary(one(7, sameDay)), "recX1:5 recX2:2");
    check("a price the choice is not at is never reached", one(20).shares.some((s) => s.orderedItem.id === "recC1"), false);
    const twice = spreadInvoiceItems({ entries: [{ key: ELBOW, qty: 3 }, { key: ELBOW, qty: 4 }], orderedItems: ALL });
    check("a material written twice is two items, the second taking what the first left", twice.map(shareSummary).join(" / "), "recA1:3 / recA1:2 recB1:2");
    check("  and its left is what the first left", twice[1].left, 6);
    check("one ordered item, one share, however the excess fell", new Set(one(12).shares.map((s) => s.orderedItem.id)).size, one(12).shares.length);
    const gone = spreadInvoiceItems({ entries: [{ key: "mat::recGone::1", qty: 1 }], orderedItems: ALL })[0];
    check("a choice these orders do not hold spreads nothing", `${gone.unknown} ${gone.shares.length}`, "true 0");

    log("");
    log("the words for an item past what is left:");
    check("  with something left", INVOICE_SPREAD_COPY.over({ over: 2, left: 5, unit: "EA" }), "2 EA more than the 5 EA uninvoiced on these orders — it will show as a Quantity variance.");
    check("  with nothing left", INVOICE_SPREAD_COPY.over({ over: 7, left: 0, unit: "EA" }), "Nothing on these orders is left uninvoiced — all 7 EA will show as a Quantity variance.");

    log("");
    log("read back by Position, each item with its shares in fill order:");
    const row = (id, iid, position, po, orderedItem, qty, over = {}) => ({
        id,
        invoiceItemId: iid,
        position,
        po: [po.id],
        poItem: [orderedItem.id],
        itemName: orderedItem.itemName,
        size: orderedItem.size,
        unit: "EA",
        qty,
        unitPrice: orderedItem.unitPrice,
        amount: qty * orderedItem.unitPrice,
        ...over,
    });
    const byId = new Map([A1, B1, B2, C1, A2].map((o) => [o.id, o]));
    const items = [
        row("r3", "INV-01-003", 2, PO_B, B2, 3),
        row("r2", "INV-01-002", 1, PO_A, A1, 5),
        row("r1", "INV-01-001", 1, PO_B, B1, 2, { hasQuantityVariance: true }),
        row("r4", "INV-01-004", null, PO_A, A2, 1),
    ];
    const positions = invoicePositions({ items, orderedItemById: byId });
    check("one item per Position, in its order, a row with none after", positions.map((p) => p.key).join(","), "pos::1,pos::2,row::r4");
    check("  its shares in fill order, not entry order", positions[0].shares.map((s) => s.id).join(","), "r2,r1");
    check("  the item's quantity and amount are its shares'", `${positions[0].qty} ${positions[0].amount}`, "7 70");
    check("  split where it has two", positions.map((p) => p.split).join(","), "true,false,false");
    check("  a share carries its variance", positions[0].shares[1].quantityVariance, "open");

    log("");
    log("where an item names its order:");
    check("one order: nowhere", orderNaming({ positions: positions.slice(0, 1), orders: [PO_A] }), "none");
    const allOnOldest = invoicePositions({ items: items.slice(1, 3), orderedItemById: byId });
    check("every item on the oldest order: the shares", orderNaming({ positions: allOnOldest, orders: [PO_B, PO_A] }), "split");
    check("an item on a newer order alone: every item", orderNaming({ positions, orders: [PO_A, PO_B] }), "every");
    check(
        "  a share names its order under `split` only where its item is split",
        [namesOrder("split", { split: true }), namesOrder("split", { split: false }), namesOrder("every", { split: false }), namesOrder("none", { split: true })].join(","),
        "true,false,true,false"
    );

    log("");
    log("the edit screen — which ordered items an item may be on, and what a save writes:");
    const single = invoicePositions({ items: [row("r9", "INV-02-001", 1, PO_A, A1, 3)], orderedItemById: byId })[0];
    check(
        "every ordered item of its choice on the invoice's orders, in fill order",
        positionCandidates({ position: single, orderedItems: ALL }).map((o) => o.id).join(","),
        "recA1,recB1"
    );
    const plan = planShareEdits({
        existing: [{ id: "r1", orderedItemId: "recA1", qty: 5 }, { id: "r2", orderedItemId: "recB1", qty: 2 }],
        candidates: ["recA1", "recB1", "recB9"],
        submitted: [
            { invoiceItemId: "r1", orderedItemId: "recA1", qty: "4" },
            { invoiceItemId: "r2", orderedItemId: "recB1", qty: "0" },
            { invoiceItemId: null, orderedItemId: "recB9", qty: "3" },
            { invoiceItemId: null, orderedItemId: "recC1", qty: "9" },
            { invoiceItemId: null, orderedItemId: "recA1", qty: "8" },
        ],
    });
    check("  a share changed", JSON.stringify(plan.updates), '[{"id":"r1","qty":4}]');
    check("  a share at nothing removed", plan.removes.join(","), "r2");
    check("  a share given a quantity made", JSON.stringify(plan.creates), '[{"orderedItemId":"recB9","qty":3}]');
    check("  and what it adds up to", plan.total, 7);
    check(
        "a share sent no quantity keeps its own",
        planShareEdits({ existing: [{ id: "r1", orderedItemId: "recA1", qty: 5 }], candidates: [], submitted: [] }).total,
        5
    );

    log("");
    log("a variance's figures, in one shape — what the order says, then what was invoiced:");
    check("quantity, with another invoice on it: cumulative, this invoice's part bracketed", VARIANCE_COPY.quantityFigures({ ordered: 5, invoiced: 7, thisInvoice: 2 }), "Ordered 5 · Invoiced 7 (2 on this invoice)");
    check("quantity, with none: no bracket", VARIANCE_COPY.quantityFigures({ ordered: 5, invoiced: 7, thisInvoice: 7 }), "Ordered 5 · Invoiced 7");
    check("price", VARIANCE_COPY.priceFigures("$10.00", "$12.00"), "Ordered $10.00 · Invoiced $12.00");
    const page = readFileSync(repoPath("app/invoices/[invoiceId]/page.js"), "utf8");
    assert("  the page hands the ordered item's Invoiced Qty as the cumulative figure", page.includes("invoiced: Math.max(o.invoicedQty || 0, mine)"));

    log("");
    log("ONE pour, called by both — the delivery planner and the invoice spread:");
    const alloc = parseFile("lib/deliveryAllocation.js").ast;
    const spreadAst = parseFile("lib/invoiceSpread.js").ast;
    check("planDelivery pours through fillOrderedItems", callsTo(resolveFunction(alloc, "planDelivery"), "fillOrderedItems").length, 1);
    check("  and so does the invoice spread", callsTo(resolveFunction(spreadAst, "spreadInvoiceItems"), "fillOrderedItems").length, 1);
    let ownLoop = false;
    walk(resolveFunction(spreadAst, "spreadInvoiceItems"), (node) => {
        // A share taken here rather than by the fill is a `Math.min` of what is left and what is wanted.
        if (node.type === "CallExpression" && node.callee?.property?.name === "min") ownLoop = true;
    });
    check("  which takes no share of its own", ownLoop, false);

    log("");
    log("what is saved, and by whom:");
    const create = parseFile("app/invoices/new/actions.js").ast;
    const handler = resolveFunction(create, "createInvoiceAction");
    check("the create action spreads before it writes", callsBefore(handler, "spreadInvoiceItems", "createInvoice"), true);
    const writes = callsTo(handler, "createInvoiceItem");
    check("  and writes a Position on every share", writes.length > 0 && writes.every((c) => /"name":"position"/.test(JSON.stringify(c.arguments))), true);
    const form = parseFile("app/invoices/new/InvoiceForm.js").ast;
    check("the entry form says what it says from the same spread", callsTo(form, "spreadInvoiceItems").length, 1);
    // #674 — the split a retroactive request's order makes, which replaced #167's overage split.
    const split = readFileSync(repoPath("lib/retroactiveRequest.server.js"), "utf8");
    assert("a retroactive request's split copies the Position onto the share it makes", /position: covered\.position/.test(split));

    log("");
    log("an edit that removes a share keeps its record:");
    const update = resolveFunction(parseFile("app/invoices/[invoiceId]/actions.js").ast, "updateInvoiceAction");
    check("the Cleared rows are written before the destroy", callsBefore(update, "recordInvoiceItemsRemoved", "destroy"), true);
    check("  and no log row is destroyed by an edit", callsTo(update, "destroyInvoiceVarianceLogEntries").length, 0);
    const removed = resolveFunction(parseFile("lib/variance.server.js").ast, "recordInvoiceItemsRemoved");
    let writesCleared = false;
    // The event the ending carries, not any mention of `cleared`: the function also compares the
    // log's latest row against it, and that comparison must not satisfy this.
    walk(removed, (node) => {
        if (node.type !== "Property" || node.key?.name !== "event") return;
        if (node.value?.object?.name === "VARIANCE_EVENTS" && node.value?.property?.name === "cleared") writesCleared = true;
    });
    check("  each a Cleared row", writesCleared, true);
    check("  through the one writer of an ending", callsTo(removed, "recordEnding").length, 1);
}

// #665 — the split by PO, and that a save writes what the form showed.
function splitChecks({ check, assert, log }) {
    const flags = (s) => s.shares.map((x) => (x.quantityVariance ? "over" : "ok")).join(",");
    const handSplit = [
        { orderedItemId: "recA1", qty: "2" },
        { orderedItemId: "recB1", qty: "5" },
    ];

    log("a split set by hand is taken as given (#665):");
    const [byHand, below] = spreadInvoiceItems({
        entries: [
            { key: ELBOW, qty: 7, split: handSplit },
            { key: ELBOW, qty: 4 },
        ],
        orderedItems: ALL,
    });
    check("each order's part as typed, not poured again", shareSummary(byHand), "recA1:2 recB1:5");
    check("  its boxes, every ordered item it can be on, with its part on each", byHand.candidates.map((c) => `${c.orderedItem.id}:${c.qty}`).join(","), "recA1:2,recB1:5");
    check("  and with what each had uninvoiced before it", byHand.candidates.map((c) => c.room).join(","), "5,4");
    check("  a split by hand runs over nothing as a whole", byHand.over, 0);
    check("the item below pours into what the split left", shareSummary(below), "recA1:4");
    check("  and its left is what the split left", below.left, 3);
    const stray = spreadInvoiceItems({ entries: [{ key: ELBOW, qty: 3, split: [{ orderedItemId: "recC1", qty: 3 }] }], orderedItems: ALL })[0];
    check("a part on an ordered item the item may not be on is reported, not kept", `${stray.foreign} ${stray.shares.length}`, "true 0");
    const within = spreadInvoiceItems({ entries: [{ key: "ignored", within: ["recB1", "recA1"], qty: 7 }], orderedItems: ALL })[0];
    check("an item the edit screen names by its ordered items pours over those, in fill order", shareSummary(within), "recA1:5 recB1:2");
    check("what a split adds up to, each part read as a quantity", splitSum([{ qty: "2" }, { qty: "" }, { qty: "-1" }, { qty: 3 }, null]), 5);

    log("");
    log("whether each share will be a quantity variance — lib/variance.js's predicate, over the invoice:");
    check("a part past its ordered item's uninvoiced is one", flags(byHand), "over,over");
    check("  counted with the item below on the same ordered item", flags(below), "over");
    const sharing = spreadInvoiceItems({
        entries: [
            { key: ELBOW, qty: 5, split: [{ orderedItemId: "recA1", qty: 5 }] },
            { key: ELBOW, qty: 1, split: [{ orderedItemId: "recA1", qty: 1 }] },
        ],
        orderedItems: ALL,
    });
    check("two items that only together run past an ordered item are both one", sharing.map(flags).join(" / "), "over / over");
    check("a pour within what is left is none", flags(spreadInvoiceItems({ entries: [{ key: ELBOW, qty: 7 }], orderedItems: ALL })[0]), "ok,ok");
    const spreadAst = parseFile("lib/invoiceSpread.js").ast;
    check("the judgment is checkQuantityVariance's", callsTo(resolveFunction(spreadAst, "judgeShares"), "checkQuantityVariance").length, 1);
    check("  and every spread is judged", callsTo(resolveFunction(spreadAst, "spreadInvoiceItems"), "judgeShares").length, 1);

    log("");
    log("what is said under an item:");
    const poured = spreadInvoiceItems({ entries: [{ key: ELBOW, qty: 12 }], orderedItems: ALL })[0];
    check(
        "a pour past what is left: the one sentence it always had",
        spreadWarnings(poured, "EA").join(" | "),
        "3 EA more than the 9 EA uninvoiced on these orders — it will show as a Quantity variance."
    );
    check(
        "a split by hand: a sentence per order it puts past what is left",
        spreadWarnings(byHand, "EA").join(" | "),
        "1 EA more than the 5 EA uninvoiced on HYE-PO-260901-01 — it will show as a Quantity variance. | " +
            "1 EA more than the 4 EA uninvoiced on HYE-PO-260905-01 — it will show as a Quantity variance."
    );
    check("nothing where nothing will be one", spreadWarnings(spreadInvoiceItems({ entries: [{ key: ELBOW, qty: 7 }], orderedItems: ALL })[0], "EA").length, 0);
    check(
        "an order with nothing left says so",
        INVOICE_SPREAD_COPY.orderOver({ beyond: 2, uninvoiced: 0, unit: "EA", poId: "HYE-PO-260905-01" }),
        "Nothing on HYE-PO-260905-01 is left uninvoiced — all 2 EA will show as a Quantity variance."
    );
    check("a split's part, folded", INVOICE_SPREAD_COPY.splitPart("HYE-PO-260901-01", 5, "EA"), "HYE-PO-260901-01: 5 EA");
    check("a split that does not add up, on the form", INVOICE_SPREAD_COPY.splitMismatch({ sum: 6, total: 7, unit: "EA" }), "The split by PO adds up to 6 EA, not 7 EA.");
    check(
        "  and as a save's refusal, naming the item",
        INVOICE_SPREAD_COPY.splitMismatchRefusal({ label: 'Elbow 3"', sum: 6, total: 7, unit: "EA" }),
        'Elbow 3": the split by PO adds up to 6 EA, not 7 EA.'
    );
    check(
        "a split a change of POs discarded",
        INVOICE_SPREAD_COPY.recalculated,
        "The POs on this invoice changed, so this split was recalculated from the oldest PO."
    );
    check(
        "a save refused because the figures moved names the orders",
        INVOICE_SPREAD_COPY.stale(["HYE-PO-260901-01", "HYE-PO-260905-01"]),
        "What's uninvoiced on HYE-PO-260901-01, HYE-PO-260905-01 changed since this form was opened. The split now uses the current figures — check it and save again."
    );
    const twoOnOne = [{ orderedItem: A1 }, { orderedItem: ordered("recA3", PO_A, 3) }];
    check("a part is named by its PO", shareLabel(A1, [{ orderedItem: A1 }, { orderedItem: B1 }]), "HYE-PO-260901-01");
    check("  or by its ordered item where two of the item's are on one PO", shareLabel(A1, twoOnOne), "HYE-PO-260901-01-001");

    log("");
    log("what the form showed, and the figures it showed it from:");
    const seven = (items) => spreadSignature(spreadInvoiceItems({ entries: [{ key: ELBOW, qty: 7 }], orderedItems: items })[0]);
    check("a spread as one string: each share, its quantity, whether it will be a variance", seven(ALL), "recA1:5:0|recB1:2:0");
    check(
        "  another when another invoice moved what is left",
        seven(ALL.map((o) => (o.id === "recA1" ? { ...o, invoicedQty: 1 } : o))) === seven(ALL),
        false
    );
    check("  and another when only whether a share is a variance moved", spreadSignature({ shares: [{ orderedItem: A1, qty: 5, quantityVariance: true }] }), "recA1:5:1");
    check(
        "the ordered items apart from this invoice: its own rows off Invoiced Qty",
        apartFromInvoice({
            orderedItems: [{ ...A1, invoicedQty: 7 }, B1],
            items: [
                { poItem: ["recA1"], qty: 3 },
                { poItem: ["recA1"], qty: 2 },
                { poItem: ["recB1"], qty: 9 },
            ],
        })
            .map((o) => `${o.id}:${o.invoicedQty}`)
            .join(","),
        "recA1:2,recB1:0"
    );

    log("");
    log("a save writes what the form showed, or nothing:");
    const create = resolveFunction(parseFile("app/invoices/new/actions.js").ast, "createInvoiceAction");
    check("the create action refuses a split that does not add up before it writes", callsBefore(create, "splitMismatchRefusal", "createInvoice"), true);
    check("  compares the spread the form showed before it creates the invoice", callsBefore(create, "spreadSignature", "createInvoice"), true);
    let handsBack = false;
    walk(create, (node) => {
        if (node.type === "Property" && node.key?.name === "invoicedNow") handsBack = true;
    });
    check("  and hands back the figures it read", handsBack, true);
    const update = resolveFunction(parseFile("app/invoices/[invoiceId]/actions.js").ast, "updateInvoiceAction");
    check("the update action spreads every item again", callsTo(update, "spreadInvoiceItems").length, 1);
    check("  over the ordered items apart from this invoice", callsTo(update, "apartFromInvoice").length, 1);
    check("  refuses a split that does not add up before it writes", callsBefore(update, "splitMismatchRefusal", "updateInvoice"), true);
    check("  compares the spread the form showed before it updates the invoice", callsBefore(update, "spreadSignature", "updateInvoice"), true);
    check("  and refreshes the page as it refuses", callsBefore(update, "refresh", "updateInvoice"), true);
    const entryForm = parseFile("app/invoices/new/InvoiceForm.js").ast;
    const editForm = parseFile("app/invoices/[invoiceId]/edit/EditInvoiceForm.js").ast;
    check("the edit form shows the spread a save will make", callsTo(editForm, "spreadInvoiceItems").length, 1);
    check("  and sends it", callsTo(editForm, "spreadSignature").length, 1);
    check("the entry form sends the spread it shows", callsTo(entryForm, "spreadSignature").length, 1);
    const drawsSplit = (file) => (readFileSync(repoPath(file), "utf8").match(/<InvoiceItemSplit\b/g) || []).length;
    check(
        "both forms draw a split one way",
        [drawsSplit("app/invoices/new/InvoiceForm.js"), drawsSplit("app/invoices/[invoiceId]/edit/EditInvoiceForm.js")].join(","),
        "1,1"
    );
    for (const route of ["app/api/pos/search/route.js", "app/api/invoices/detect-po/route.js"]) {
        assert(
            `  an order the entry form finds sorts as the save sorts it: ${route}`,
            /createdDate: po\.createdDate/.test(readFileSync(repoPath(route), "utf8"))
        );
    }
    // A refusal is where the split is drawn again with what the save read, so what was typed
    // has to outlive it: a form whose action is its `action` prop is reset once that returns.
    for (const file of ["app/invoices/new/InvoiceForm.js", "app/invoices/[invoiceId]/edit/EditInvoiceForm.js"]) {
        const source = readFileSync(repoPath(file), "utf8");
        assert(`a refusal keeps what was typed: ${file} sends from its submit`, /<form onSubmit=\{handleSubmit\}/.test(source));
        assert(`  handing the action the form: ${file}`, /startTransition\(\(\) => formAction\(form\)\)/.test(source));
        assert(`  never as the form's action: ${file}`, !/action=\{formAction\}/.test(source));
    }
}

if (isMain(import.meta.url)) standalone(title, run);
