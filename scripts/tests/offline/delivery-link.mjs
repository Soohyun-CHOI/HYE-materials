// A delivery recorded with no order, and linking it to one (#277).
//
// WHAT THIS FILE HOLDS, each with the mutant it exists for:
//
//   1. THE WORDS ARE THE DESIGN'S, by value — the list's mark, the `Order` cell, the form's choice,
//      the dialog's title and commitment — and the delivery's line says the stock WENT in, in the
//      past, where the design says `are in stock`: an issue from the address afterwards would make
//      the present false. Mutant: the design's present tense put back.
//   2. WHICH ORDERS A LINK OFFERS: the job's orders from the delivery's vendor holding the item's
//      material, counting as ordered, one per order, oldest first, with what is undelivered on it.
//      Mutants: the vendor or the material left out of the narrowing, a withdrawn order kept, a
//      fully delivered one dropped.
//   3. A LINK IS THE DELIVERY'S OWN ALLOCATION NARROWED TO THE ORDER CHOSEN: what fits fills what is
//      undelivered, the rest is one over-delivered row on the same order, a fully delivered order
//      takes all of it as over, and an order holding two ordered items of the material is filled
//      oldest first. Mutant: the link written as one row whatever the quantity, which would put more
//      within an order than it asked for.
//   4. THE STOCK DOES NOT MOVE. The rows a link writes add up to the item's quantity and name its
//      material, and `foldJobInventory` counts the same figure at the same address before and after.
//      Mutant: the over row dropped, or the material written from the ordered item.
//   5. ITS REFUSALS, in order: no item, an item already on an order, no order chosen, an order with
//      nothing of the material from the vendor.
//   6. WHAT THE FORM SAYS of an item recorded with no order: the design's two sentences where no
//      order on the job holds the item, from any vendor, and the second alone where one does — the
//      first would then be false. Mutant: the first sentence said whatever the job's orders hold.
//   7. THE WRITE'S SHAPE: `setDeliveryItemOrder` writes the ordered item, the quantity, the flag and
//      the frozen copies, and neither the material nor `Former PO Item`; the link writes the item's
//      own row inside the lock and takes it back when what follows fails.
//
// WHAT IT CANNOT SEE: anything the base holds or a page draws — whether a no-order delivery is
// left out of the strip above `/invoices`, whether the dialog opens and lands, whether the form
// names an item through the catalog. Those were walked in a browser on the test base, in the pull
// request.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import {
    LINK_COPY,
    NO_ORDER_COPY,
    holdsItemWithoutOrder,
    itemsWithoutOrder,
    jobOrdersMaterial,
    linkOptions,
    linkRefusalText,
    noOrderItemKey,
    noOrderItemLack,
    noOrderItemNaming,
    noOrderSentence,
    orderedMaterialKeys,
    planLink,
    unlinkedFields,
} from "../../../lib/deliveryLink.js";
import { foldJobInventory, stockAt } from "../../../lib/materialStock.js";
import { callsTo, insideCallTo, parseFile, resolveFunction, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A delivery recorded with no order, and linking it to one (#277)";

const VENDOR = "recVendor";
const OTHER_VENDOR = "recOtherVendor";
const PIPE = "recMatPipe";
const VALVE = "recMatValve";

/** One ordered item, in `getDeliveryCandidates`' shape. */
function ordered({ id, po, date, vendor = VENDOR, material = PIPE, qty = 10, delivered = 0, withdrawn = false, address = null }) {
    return {
        id,
        poItemId: `${po}-001`,
        poRecordId: `rec${po}`,
        poId: po,
        poCreatedDate: date,
        poStatus: withdrawn ? "Withdrawn" : "Signed",
        jobRecordId: "recJob",
        vendorRecordId: vendor,
        materialRecordId: material,
        itemName: "Pipe, A53",
        size: '2"',
        maker: "",
        unit: "EA",
        qty,
        orderedQty: withdrawn ? 0 : qty,
        deliveredQty: delivered,
        deliveryAddressRecordId: address,
    };
}

/** One stored delivery item recorded with no order. */
function noOrderItem({ id = "recItem", qty = 24, material = PIPE } = {}) {
    return {
        id,
        deliveryItemId: "HYE-DL-261130-01-001",
        delivery: ["recDelivery"],
        poItem: [],
        material: [material],
        itemName: "Pipe, A53",
        size: '2"',
        maker: "",
        unit: "EA",
        qty,
        overDelivered: false,
    };
}

const sum = (rows) => rows.reduce((n, r) => n + (r.qty || 0), 0);

export function run({ check, assert, log }) {
    log("the words are the design's (2a, 2b):");
    check("  the list's mark", NO_ORDER_COPY.mark, "No order, office to check");
    check("  the Order cell", NO_ORDER_COPY.orderCell, "No order");
    check("  the form's choice", NO_ORDER_COPY.choice, "Record without an order");
    check("  the dialog's title", LINK_COPY.open, "Link to an order");
    check("  the dialog's commitment", LINK_COPY.submit, "Link order");
    check("  the dialog's choice label", LINK_COPY.heading("26-USA-05", 'Pipe Hanger SS304 3/8"'), 'Orders on 26-USA-05 that have Pipe Hanger SS304 3/8"');
    check(
        "  the form's two sentences",
        NO_ORDER_COPY.sentence("26-USA-05", 'Pipe Hanger SS304 3/8"'),
        'No order on 26-USA-05 has Pipe Hanger SS304 3/8". It goes into stock and shows in Deliveries for the office to check'
    );

    log("");
    log("the delivery's line says the stock went in, and tells only the office to link it:");
    const office = NO_ORDER_COPY.banner({ qty: 24, unit: "EA", addressLabel: "1530 FM 973 #304", canLink: true });
    check(
        "  the office's line, in the past tense",
        office,
        "Recorded without an order. The 24 EA went into stock at 1530 FM 973 #304; link it to the order it belongs to"
    );
    check("  not the design's present tense", /are in stock/.test(office), false);
    check(
        "  a reader who may not link reads the fact alone",
        NO_ORDER_COPY.banner({ qty: 24, unit: "EA", addressLabel: "1530 FM 973 #304", canLink: false }),
        "Recorded without an order. The 24 EA went into stock at 1530 FM 973 #304"
    );
    check(
        "  the item is named on a delivery of several",
        NO_ORDER_COPY.banner({ qty: 24, unit: "EA", label: 'Pipe, A53 2"', addressLabel: "Yard", canLink: false }),
        'Recorded without an order. The 24 EA of Pipe, A53 2" went into stock at Yard'
    );

    log("");
    log("which of a delivery's items wait for the office:");
    const linkedRow = { ...noOrderItem({ id: "recLinked" }), deliveryItemId: "HYE-DL-261130-01-002", poItem: ["recPOI"] };
    check("  an item with no ordered item waits", itemsWithoutOrder([linkedRow, noOrderItem()]).map((i) => i.id).join(","), "recItem");
    check("  a delivery holding one is marked", holdsItemWithoutOrder([linkedRow, noOrderItem()]), true);
    check("  a delivery holding none is not", holdsItemWithoutOrder([linkedRow]), false);

    log("");
    log("the orders a link offers:");
    const orderedItems = [
        ordered({ id: "recNew", po: "HYE-PO-261121-02", date: "2026-11-21", qty: 30, delivered: 6, address: "recYard" }),
        ordered({ id: "recOld", po: "HYE-PO-261107-05", date: "2026-11-07", qty: 60, delivered: 0 }),
        ordered({ id: "recFull", po: "HYE-PO-261101-01", date: "2026-11-01", qty: 5, delivered: 5 }),
        ordered({ id: "recGone", po: "HYE-PO-261102-01", date: "2026-11-02", withdrawn: true }),
        ordered({ id: "recElse", po: "HYE-PO-261103-01", date: "2026-11-03", vendor: OTHER_VENDOR }),
        ordered({ id: "recValve", po: "HYE-PO-261104-01", date: "2026-11-04", material: VALVE }),
    ];
    const options = linkOptions({ orderedItems, vendorRecordId: VENDOR, materialRecordId: PIPE });
    check(
        "  the vendor's orders of the material, oldest first",
        options.map((o) => o.poId).join(","),
        "HYE-PO-261101-01,HYE-PO-261107-05,HYE-PO-261121-02"
    );
    check("  each with what is undelivered on it", options.map((o) => o.undelivered).join(","), "0,60,24");
    check("  and where it ships", options.map((o) => o.addressRecordId ?? "-").join(","), "-,-,recYard");
    check(
        "  an order's note says what is undelivered, then its vendor and where it ships",
        LINK_COPY.optionNote({ vendorName: "Pacific Steel Supply", addressLabel: "1530 FM 973 #304", undelivered: 24, unit: "EA" }),
        "24 EA undelivered · Pacific Steel Supply · ship to 1530 FM 973 #304"
    );
    check("  an order shipping nowhere named says nothing of it", LINK_COPY.optionNote({ vendorName: "PSS", undelivered: 0, unit: "EA" }), "0 EA undelivered · PSS");
    check("  any vendor's order counts for the form's first sentence", jobOrdersMaterial(orderedItems, VALVE), true);
    check("  and a withdrawn one does not", jobOrdersMaterial([ordered({ id: "x", po: "P", date: "2026-01-01", withdrawn: true })], PIPE), false);

    log("");
    log("a link is the delivery's allocation, narrowed to the order chosen:");
    const fits = planLink({ orderedItems, vendorRecordId: VENDOR, item: noOrderItem({ qty: 20 }), poRecordId: "recHYE-PO-261121-02" });
    check("  what fits is one row on the order's ordered item", `${fits.update.poItemRecordId} ${fits.update.qty} ${fits.update.overDelivered}`, "recNew 20 false");
    check("  and nothing more is created", fits.creates.length, 0);
    // #679 — THE OFFICE NAMES THE ORDER, SO NO ADDRESS NARROWS A LINK: that order ships to the
    // yard and is filled, and `planLink` hands `planDelivery` no address to narrow by.
    const fitsOn = orderedItems.find((o) => o.id === fits.update?.poItemRecordId);
    check("  an order shipping to an address is linked like any other", `${fitsOn?.id}@${fitsOn?.deliveryAddressRecordId}`, "recNew@recYard");
    const planLinkFn = resolveFunction(parseFile("lib/deliveryLink.js").ast, "planLink");
    const linkPlanCall = callsTo(planLinkFn, "planDelivery")[0];
    const linkPlanKeys = (linkPlanCall?.arguments?.[0]?.properties ?? []).map((p) => p.key?.name);
    check("  planLink names the order to planDelivery", linkPlanKeys.includes("poRecordId"), true);
    check("  and no address", linkPlanKeys.includes("addressRecordId"), false);
    const beyond = planLink({ orderedItems, vendorRecordId: VENDOR, item: noOrderItem({ qty: 30 }), poRecordId: "recHYE-PO-261121-02" });
    check("  what is beyond the order fills it first", `${beyond.update.qty} ${beyond.update.overDelivered}`, "24 false");
    check("  and the rest is one over-delivered row on the same ordered item", beyond.creates.map((r) => `${r.poItemRecordId} ${r.qty} ${r.overDelivered}`).join(";"), "recNew 6 true");
    const full = planLink({ orderedItems, vendorRecordId: VENDOR, item: noOrderItem({ qty: 3 }), poRecordId: "recHYE-PO-261101-01" });
    check("  an order delivered in full takes all of it as over", `${full.update.poItemRecordId} ${full.update.qty} ${full.update.overDelivered}`, "recFull 3 true");
    const twice = [
        ordered({ id: "recA", po: "HYE-PO-261110-01", date: "2026-11-10", qty: 4 }),
        { ...ordered({ id: "recB", po: "HYE-PO-261110-01", date: "2026-11-10", qty: 4 }), poItemId: "HYE-PO-261110-01-002" },
    ];
    const split = planLink({ orderedItems: twice, vendorRecordId: VENDOR, item: noOrderItem({ qty: 6 }), poRecordId: "recHYE-PO-261110-01" });
    check("  an order with two ordered items of it fills them oldest first", [split.update, ...split.creates].map((r) => `${r.poItemRecordId} ${r.qty}`).join(";"), "recA 4;recB 2");
    check("  the frozen copies are the ordered item's", `${beyond.update.itemName}|${beyond.update.size}|${beyond.update.unit}`, 'Pipe, A53|2"|EA');
    check("  no row a link writes names a material — the item keeps its own", [beyond.update, ...beyond.creates].some((r) => "materialRecordId" in r), false);
    for (const [name, plan, qty] of [["fits", fits, 20], ["beyond", beyond, 30], ["full", full, 3], ["split", split, 6]]) {
        check(`  the rows add up to the item's quantity (${name})`, sum([plan.update, ...plan.creates]), qty);
    }

    log("");
    log("the stock does not move:");
    const delivery = { id: "recDelivery", deliveryId: "HYE-DL-261130-01", deliveryAddress: ["recYard"] };
    const before = foldJobInventory({ deliveries: [delivery], deliveryItems: [noOrderItem({ qty: 30 })] });
    const linkedRows = [
        { ...noOrderItem({ qty: 30 }), ...beyond.update, poItem: [beyond.update.poItemRecordId] },
        ...beyond.creates.map((r, i) => ({ ...noOrderItem({ id: `recNew${i}` }), ...r, poItem: [r.poItemRecordId] })),
    ];
    const after = foldJobInventory({ deliveries: [delivery], deliveryItems: linkedRows });
    check("  in stock at the address before the link", stockAt(before, PIPE, "recYard"), 30);
    check("  and after it, across the rows it was split into", stockAt(after, PIPE, "recYard"), 30);
    check("  the delivered figure too", after.get(PIPE)?.delivered, 30);

    log("");
    log("a link refuses, in order:");
    check("  no item", planLink({ orderedItems, vendorRecordId: VENDOR, item: null, poRecordId: "recHYE-PO-261121-02" }).refusal, "gone");
    check("  an item already on an order", planLink({ orderedItems, vendorRecordId: VENDOR, item: linkedRow, poRecordId: "recHYE-PO-261121-02" }).refusal, "linked");
    check("  no order chosen", planLink({ orderedItems, vendorRecordId: VENDOR, item: noOrderItem(), poRecordId: "" }).refusal, "unchosen");
    for (const [name, po] of [
        ["another vendor's order", "recHYE-PO-261103-01"],
        ["a withdrawn order", "recHYE-PO-261102-01"],
        ["an order of another material", "recHYE-PO-261104-01"],
    ]) {
        check(`  ${name}`, planLink({ orderedItems, vendorRecordId: VENDOR, item: noOrderItem(), poRecordId: po }).refusal, "not-on-order");
    }
    check(
        "  the refusal names the order and the item",
        linkRefusalText("not-on-order", { poId: "HYE-PO-261103-01", label: 'Pipe, A53 2"' }),
        "HYE-PO-261103-01 no longer has Pipe, A53 2\" from this delivery's vendor. Pick another order."
    );
    check("  a refusal with no words of its own reads as a failure", linkRefusalText("nonsense"), LINK_COPY.refusals.failed);
    const restored = unlinkedFields(noOrderItem({ qty: 30 }));
    check("  a link taken back puts the item as it was recorded", `${restored.poItemRecordId} ${restored.qty} ${restored.overDelivered}`, "null 30 false");

    log("");
    log("what the form says of an item recorded with no order:");
    const pipeKey = noOrderItemKey({ categoryCode: "0101001001", size: '2"', maker: "", unit: "EA" });
    const valveKey = noOrderItemKey({ categoryCode: "0202002002", size: "1in", maker: "Kitz", unit: "EA" });
    check("  a key needs a category", noOrderItemKey({ categoryCode: "", size: '2"', unit: "EA" }), null);
    check("  the key is the material identity's: case and spacing are one size", noOrderItemKey({ categoryCode: "0101001001", size: ' 2" ', maker: "", unit: "ea" }), pipeKey);
    const keyById = new Map([[PIPE, pipeKey], [VALVE, valveKey]]);
    const keys = orderedMaterialKeys(orderedItems, keyById);
    check("  the job's ordered keys, any vendor's", [...keys].sort().join("|"), [pipeKey, valveKey].sort().join("|"));
    check("  none ordered: both sentences", noOrderSentence({ jobCode: "26-DEMO-01", label: "Hanger", key: "material::9::x::::ea", orderedKeys: keys }), NO_ORDER_COPY.sentence("26-DEMO-01", "Hanger"));
    check("  one ordered: the second alone", noOrderSentence({ jobCode: "26-DEMO-01", label: "Pipe", key: pipeKey, orderedKeys: keys }), NO_ORDER_COPY.tail());
    check("  not named yet: nothing", noOrderSentence({ jobCode: "26-DEMO-01", label: "", key: null, orderedKeys: keys }), null);
    check("  a lack is the category first", noOrderItemLack({ categoryCode: "", unit: "", qty: "" }), "category");
    check("  then the unit", noOrderItemLack({ categoryCode: "0101001001", unit: "", qty: 3 }), "unit");
    check("  a unit off the canonical list is none", noOrderItemLack({ categoryCode: "0101001001", unit: "DRUM", qty: 3 }), "unit");
    check("  then the quantity", noOrderItemLack({ categoryCode: "0101001001", unit: "EA", qty: 0 }), "qty");
    check("  and an item lacking nothing", noOrderItemLack({ categoryCode: "0101001001", unit: "EA", qty: 3 }), null);
    const tree = [
        { recordId: "recCat", itemName: "Pipe, A53", codes: ["01", "0101", "0101001", "0101001001"], names: ["Steel", "Pipe", "A53", "ERW"] },
        { recordId: "recCat2", itemName: "Pipe, A106", codes: ["01", "0101", "0101001", "0101001002"], names: ["Steel", "Pipe", "A53", "SML"] },
    ];
    const named = noOrderItemNaming({ categories: tree, codes: ["01", "0101", "0101001", "0101001001"], size: ' 2" ', maker: "", unit: "EA", qty: 4, jobCode: "26-DEMO-01", orderedKeys: keys });
    check("  a complete path names the item by its category's item name", `${named.categoryCode} ${named.label}`, '0101001001 Pipe, A53 2"');
    check("  and says the second sentence where the job orders it", named.sentence, NO_ORDER_COPY.tail());
    const half = noOrderItemNaming({ categories: tree, codes: ["01", "0101", "", ""], size: "", maker: "", unit: "EA", qty: 4, jobCode: "26-DEMO-01", orderedKeys: keys });
    check("  a half-picked path names nothing and lacks its category", `${half.categoryCode}|${half.sentence}|${half.lack}`, "|null|category");
    const stale = noOrderItemNaming({ categories: tree, codes: ["01", "0101", "0101001", "0101001009"], size: "", maker: "", unit: "EA", qty: 4, jobCode: "26-DEMO-01", orderedKeys: keys });
    check("  a leaf the catalog no longer has names nothing", stale.categoryCode, "");

    log("");
    log("the write's shape:");
    const items = parseFile("lib/airtable/deliveryItems.js");
    const writer = resolveFunction(items.ast, "setDeliveryItemOrder");
    const keysWritten = [];
    walk(writer, (node) => {
        if (node.type === "Property" && node.key && ["PO Item", "Qty", "Over Delivered", "Item Name", "Size", "Maker", "Unit", "Material", "Former PO Item"].includes(node.key.name ?? node.key.value)) {
            keysWritten.push(node.key.name ?? node.key.value);
        }
    });
    check("  setDeliveryItemOrder writes the order, quantity, flag and copies", keysWritten.sort().join(","), ["Item Name", "Maker", "Over Delivered", "PO Item", "Qty", "Size", "Unit"].join(","));
    const server = parseFile("lib/deliveryLink.server.js");
    const link = resolveFunction(server.ast, "linkDeliveryItemToOrder");
    check("  the link resolves", Boolean(link), true);
    const writes = link ? callsTo(link, "setDeliveryItemOrder") : [];
    const logWrite = link ? callsTo(link, "createDeliveryLogEntry")[0] : null;
    check("  the link writes the item twice: the link, and its take-back", writes.length, 2);
    check("  the link itself is written inside the lock", Boolean(writes[0]) && insideCallTo(link, writes[0], "withKeyLock"), true);
    check("  and the take-back outside it, after the rows that failed", Boolean(writes[1]) && !insideCallTo(link, writes[1], "withKeyLock"), true);
    check("  the activity row is written outside the lock", Boolean(logWrite) && !insideCallTo(link, logWrite, "withKeyLock"), true);

    // #694 found it: the action refuses a vendor the candidates' names do not hold, and a job with
    // no discipline — so no order — returned none, so every vendor was refused on such a job.
    log("");
    log("every vendor is a delivery's, on a job with no order too:");
    const candidates = parseFile("lib/deliveryAllocation.server.js");
    const walkFn = resolveFunction(candidates.ast, "getDeliveryCandidates");
    const early = walkFn ? candidates.source.slice(walkFn.start, walkFn.end).replace(/\r\n/g, "\n") : "";
    const noDiscipline = early.slice(early.indexOf("if (disciplineIds.length === 0)"), early.indexOf("findByRecordIds(TABLES.DISCIPLINES"));
    check("  a job with no discipline still hands over every vendor's name", /vendorNameById: new Map\(\(await getAllVendors\(\)\)\.map\(\(v\) => \[v\.id, v\.vendorName\]\)\)/.test(noDiscipline), true);
    assert("  the early return was found", noDiscipline.startsWith("if (disciplineIds.length === 0)"));
}

if (isMain(import.meta.url)) await standalone(title, run);
