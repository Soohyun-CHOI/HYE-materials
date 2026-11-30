// A delivery recorded with no order, and linking it to one (#277) — the judgment and every word.
//
// WHAT A DELIVERY WITH NO ORDER IS. Material can arrive that no order in the app has to attach it
// to: nothing ordered it, or nothing on its job from its vendor did. `/deliveries/new` records such
// an item with an empty `PO Item`, its `Material` named through the catalog as a request names one
// (`/prs/new`'s category, size, maker and unit), so it counts as stock at the address it reached —
// `lib/materialStock.js` reads a delivery item's `Material` and its delivery's address and nothing
// else — and it waits on the list as `No order, office to check`. The office links it to an order
// once it knows which, and from then on it is a delivery like any other.
//
// A GC-FURNISHED DELIVERY (#694) HOLDS ONLY SUCH ITEMS AND NONE OF THEM WAITS. Material the GC
// furnishes is named through the catalog the same way and recorded with an empty `PO Item`, but no
// order stands behind it for the office to find: it carries no `No order, office to check`, offers no
// link, and a link pointed at one by hand is refused. Whether a delivery is one is asked of
// `lib/gcRequest.js:isGcFurnished` alone.
//
// LINKING IS ALLOCATION, NARROWED TO THE ORDER CHOSEN. The item's quantity is planned with
// `lib/deliveryAllocation.js:planDelivery` against the order picked, exactly as a packing list
// naming that PO plans it: the ordered items of that order for this material, oldest first, what
// is left undelivered on them taken first, and anything beyond on the last as an over-delivered
// row. So an excess reads `Over-delivered`, joins #217's strip of excesses awaiting a request and
// can be raised as an overage request, with nothing of its own here. The row recorded with no
// order takes the plan's first row and any further row is created beside it on the same delivery,
// so the item's total, its material and its delivery's address are what they were — the stock does
// not move. Order of linking decides, as order of entry does for a delivery recorded against an
// order (#162): a linked quantity fills what is undelivered when it is linked. THE DELIVERY'S
// ADDRESS NARROWS NOTHING HERE (#679): an order named is that order wherever it ships, as the
// packing list's is, so the office may link to an order shipping elsewhere — and the delivery then
// reads `Delivered elsewhere`, which is read off the two addresses and not stored by the link.
//
// WHICH ORDERS: THE DELIVERY'S JOB, ITS VENDOR AND THE ITEM'S MATERIAL. A delivery's vendor is
// fixed, and an order placed with another vendor is not this delivery's whatever it holds;
// `countsAsOrdered` keeps a withdrawn order out and an unsigned one in, the rule allocation reads.
// An order already delivered in full stays on the list with nothing undelivered — #162's reason for
// a wider dropdown: dropping it would say it was never ordered — and linking to one makes the whole
// quantity over-delivered, as recording against it would.
//
// WHO: THE OFFICE, `withAdminAction`. Recording is site work and deciding which order a delivery
// belongs to is the office's, as entering the invoice is (CLAUDE.md, the three kinds of people).
//
// ONE WRITER FOR THE LINK, SO A RETROACTIVE ORDER (#674) LINKS THE SAME WAY.
// `lib/deliveryLink.server.js:linkDeliveryItemToOrder` takes a delivery item and an order and
// nothing a screen holds, so the order a later issue raises for material bought before it is
// attached by this same function.
//
// A WRONG LINK IS CORRECTED AS A WRONG ALLOCATION IS: the delivery is deleted and recorded again,
// with the PO number its packing list names — record the right one first where some of it has been
// issued (#675). There is no unlinking: it would be the allocation-editing #162 left out, and the
// design draws none.
//
// PURE AND OFFLINE-SAFE: every import spells its extension, nothing here reaches the base, and the
// form, the page and the offline tier import it alike.

import { ordersOf, planDelivery, selectCandidates } from "./deliveryAllocation.js";
import { isGcFurnished } from "./gcRequest.js";
import { CATEGORY_LEVELS, narrowCategories } from "./materialCategory.js";
import { itemLabel, materialIdentityKey } from "./materialIdentity.js";
import { countsAsOrdered } from "./poItemQty.js";
import { CANONICAL_UNITS } from "./units.js";

/** Every word a delivery with no order says, on the form, the list and the delivery's page. */
export const NO_ORDER_COPY = Object.freeze({
    /** The list's mark on such a delivery, and its filter's label (the design's 2b). */
    mark: "No order, office to check",
    /** The delivery's `Order` cell for an item recorded with no order (2b). */
    orderCell: "No order",
    /** The form's choice on an item, and its button when every item takes it (2a). */
    choice: "Record without an order",
    /** What the form says of an item no order on the job has (2a). */
    sentence: (jobCode, label) => `No order on ${jobCode} has ${label}. ${NO_ORDER_TAIL}`,
    /**
     * Its second sentence alone, where an order on the job from another vendor has the item, or
     * one from this vendor the recorder passed over: the first would then be false.
     */
    tail: () => NO_ORDER_TAIL,
    /** An item recorded with no order needs a unit: an ordered item with none has no material to link to. */
    unitRequired: "Every item needs a unit.",
    /** The catalog an item is named through could not be read (`GET /api/deliveries/catalog`). */
    catalogFailed: "The catalog could not be read. Reload the page to try again.",
    /**
     * The delivery's page, one per item recorded with no order (2b). THE STOCK IS IN THE PAST TENSE,
     * WHERE THE DESIGN SAYS `are in stock`: an issue or a send from the address afterwards would make
     * the present false, while what the delivery did stays true (`docs/briefs/design-copy-findings.md`).
     * The item is named only on a delivery holding more than one, `describeDelivery`'s rule; the
     * instruction is said only to a reader who may link, since naming an action a reader cannot take
     * is worse than silence (#206).
     */
    banner: ({ qty, unit, label = null, addressLabel, canLink }) =>
        `Recorded without an order. The ${qty}${unit ? ` ${unit}` : ""}${label ? ` of ${label}` : ""} went into stock at ` +
        `${addressLabel || "its address"}${canLink ? "; link it to the order it belongs to" : ""}`,
});

const NO_ORDER_TAIL = "It goes into stock and shows in Deliveries for the office to check";

/** Every word linking a delivery to an order says (the design's 2b dialog, and its refusals). */
export const LINK_COPY = Object.freeze({
    /** The control that opens the dialog, and the dialog's title. */
    open: "Link to an order",
    /** The line under the title: which delivery, which item, how much. */
    context: (deliveryId, label, qty, unit) => `${deliveryId} · ${label} · ${qty}${unit ? ` ${unit}` : ""}`,
    /** The choice's label. */
    heading: (jobCode, label) => `Orders on ${jobCode} that have ${label}`,
    /**
     * An order's note in the choice: what is undelivered on it of the item, its vendor and where it
     * ships. The figure leads, where the design sets it apart on the right: the choice cuts a long
     * note at its end, and the figure is what the office picks an order by.
     */
    optionNote: ({ vendorName, addressLabel, undelivered, unit }) =>
        [`${undelivered}${unit ? ` ${unit}` : ""} undelivered`, vendorName, addressLabel ? `ship to ${addressLabel}` : null]
            .filter(Boolean)
            .join(" · "),
    /** Said in the choice before one is made. */
    unchosen: "Pick an order",
    /** Where the job has no order for the item at all: the design's 2a sentence, its first half. */
    none: (jobCode, label) => `No order on ${jobCode} has ${label}.`,
    cancel: "Cancel",
    submit: "Link order",
    busy: "Linking…",
    /** A reader who is not the office, which no screen offers the link to — the wrapper's refusal. */
    noAccess: "Only the office links a delivery to an order.",
    refusals: Object.freeze({
        gone: "That delivery no longer exists.",
        unchosen: "Pick the order this delivery belongs to.",
        linked: (label) => `${label || "This item"} was linked to an order since this page was drawn.`,
        "not-on-order": (poId, label) =>
            `${poId || "That order"} no longer has ${label || "this item"} from this delivery's vendor. Pick another order.`,
        /** #694 — a call no screen makes: a GC-furnished delivery's page offers no link. */
        "gc-furnished": "A GC-furnished delivery has no order to link.",
        failed: "Something went wrong linking this delivery. Please try again.",
    }),
});

/** Whether a stored delivery item names no ordered item — recorded with no order and linked to none. */
function isWithoutOrder(item) {
    return !(item?.poItem ?? [])[0];
}

/**
 * A delivery's items recorded with no order and waiting for the office to link them, in the order they
 * were entered. NONE ON A GC-FURNISHED DELIVERY (#694): every item on one names no order, and no order
 * stands behind any of them for the office to find (`lib/gcRequest.js:isGcFurnished`).
 */
export function itemsWithoutOrder(items, delivery) {
    if (isGcFurnished(delivery)) return [];
    return [...(items ?? [])]
        .filter(isWithoutOrder)
        .sort((a, b) => String(a.deliveryItemId ?? "").localeCompare(String(b.deliveryItemId ?? "")));
}

/** Whether any of a delivery's items waits for the office — the list's mark and its filter; never a GC-furnished one's (#694). */
export function holdsItemWithoutOrder(items, delivery) {
    return !isGcFurnished(delivery) && (items ?? []).some(isWithoutOrder);
}

/**
 * The orders a delivery item recorded with no order may be linked to: those on the delivery's job
 * from its vendor holding an ordered item of its material that counts as ordered, oldest first,
 * one per order with what is undelivered on it of the material. `orderedItems` is
 * `getDeliveryCandidates`'s, already the job's.
 */
export function linkOptions({ orderedItems, vendorRecordId, materialRecordId }) {
    // #679 — one entry per order is `ordersOf`, which the recorder's own choice of an order
    // shipping elsewhere lists by too, so the office and the site read one note per order.
    return ordersOf(selectCandidates({ orderedItems, vendorRecordId, materialRecordId }));
}

/** Whether any order on the job, from any vendor, holds a material — what makes the form's first sentence true. */
export function jobOrdersMaterial(orderedItems, materialRecordId) {
    return (orderedItems ?? []).some((item) => item.materialRecordId === materialRecordId && countsAsOrdered(item));
}

/** The fields one planned row writes onto a delivery item: its ordered item, quantity, flag and frozen copies. */
function orderFields(row) {
    return {
        poItemRecordId: row.orderedItem.id,
        qty: row.qty,
        overDelivered: row.over,
        itemName: row.orderedItem.itemName ?? "",
        size: row.orderedItem.size ?? "",
        maker: row.orderedItem.maker ?? "",
        unit: row.orderedItem.unit ?? "",
    };
}

/**
 * What linking one delivery item to one order writes: `{ update, creates }` — the fields the item
 * itself takes, which are the plan's first row, and one new row for each row after it — or
 * `{ refusal }`: `gone` for no item, `linked` for one that already names an ordered item,
 * `unchosen` for no order, `not-on-order` for an order with nothing of this material from this
 * vendor on the job. The module header has why it is the delivery's own allocation.
 */
export function planLink({ orderedItems, vendorRecordId, item, poRecordId }) {
    if (!item) return { refusal: "gone" };
    if (!isWithoutOrder(item)) return { refusal: "linked" };
    if (!poRecordId) return { refusal: "unchosen" };
    const plan = planDelivery({
        orderedItems,
        vendorRecordId,
        materialRecordId: (item.material ?? [])[0] ?? null,
        poRecordId,
        qty: Number(item.qty),
    });
    if (plan.blocked || plan.rows.length === 0) return { refusal: "not-on-order" };
    const [first, ...rest] = plan.rows.map(orderFields);
    return { update: first, creates: rest };
}

/** The fields that put a delivery item back as it was recorded, for a link that has to be taken back. */
export function unlinkedFields(item) {
    return {
        poItemRecordId: null,
        qty: item.qty,
        overDelivered: Boolean(item.overDelivered),
        itemName: item.itemName ?? "",
        size: item.size ?? "",
        maker: item.maker ?? "",
        unit: item.unit ?? "",
    };
}

/** The sentence a refusal of a link says, `refusal` a key of `LINK_COPY.refusals`. */
export function linkRefusalText(refusal, { poId = null, label = "" } = {}) {
    const text = LINK_COPY.refusals[refusal] ?? LINK_COPY.refusals.failed;
    if (refusal === "linked") return text(label);
    if (refusal === "not-on-order") return text(poId, label);
    return text;
}

// ---------------------------------------------------------------------------
// The form: an item recorded with no order.

/**
 * The identity an item recorded with no order will have, from what the form holds: the leaf code
 * of its category, its size, maker and unit — `lib/materialIdentity.js`'s key, so the form and
 * `upsertMaterial` cannot judge two items differently. null until the category is complete.
 */
export function noOrderItemKey({ categoryCode, size, maker, unit }) {
    return materialIdentityKey({ categoryCode, size, maker, unit });
}

/**
 * The identity keys of the materials the job's orders hold, from any vendor, counting as ordered —
 * `keyById` mapping a material's record id to its key (`GET /api/deliveries/catalog`). An item the
 * form records with no order and whose key is here is one the first sentence may not claim.
 */
export function orderedMaterialKeys(orderedItems, keyById) {
    return new Set(
        (orderedItems ?? [])
            .filter((item) => countsAsOrdered(item))
            .map((item) => keyById.get(item.materialRecordId))
            .filter(Boolean)
    );
}

/**
 * What the form says of an item recorded with no order once it is named: the design's two
 * sentences when no order on the job holds it, from any vendor, and the second alone when one does
 * — `orderedKeys` being the identity keys of the job's ordered materials.
 */
export function noOrderSentence({ jobCode, label, key, orderedKeys }) {
    if (!key) return null;
    return orderedKeys.has(key) ? NO_ORDER_COPY.tail() : NO_ORDER_COPY.sentence(jobCode, label);
}

/**
 * What the form knows of an item it records with no order, from the catalog and what was typed:
 * `{ categoryCode, label, sentence, lack }` — the leaf code once the four levels resolve to one
 * category, the line the item is named by, the design's sentence for it (`noOrderSentence`) and what
 * it lacks (`noOrderItemLack`). The narrowing is `lib/materialCategory.js:narrowCategories`, so the
 * row and the shared picker drawn above it resolve one category and no screen walks the tree twice.
 */
export function noOrderItemNaming({ categories, codes, size, maker, unit, qty, jobCode, orderedKeys }) {
    const walk = narrowCategories(categories, codes);
    const categoryCode = walk.complete ? (codes ?? [])[CATEGORY_LEVELS.length - 1] ?? "" : "";
    const label = walk.complete ? itemLabel({ itemName: walk.selected.itemName, size: String(size ?? "").trim(), maker: String(maker ?? "").trim() }) : "";
    const key = categoryCode && unit ? noOrderItemKey({ categoryCode, size, maker, unit }) : null;
    return {
        categoryCode,
        label,
        sentence: noOrderSentence({ jobCode, label, key, orderedKeys }),
        lack: noOrderItemLack({ categoryCode, unit, qty }),
    };
}

/**
 * What an item recorded with no order lacks, or null: `category` for a category whose four levels
 * are not settled, `unit` for none of the canonical units, `qty` for no positive quantity. A key
 * rather than words, because two of the three sentences are ones the form's other items already say
 * (`createDeliveryAction`, `CATEGORY_PICKER_COPY.incomplete`) and the caller says them.
 */
export function noOrderItemLack({ categoryCode, unit, qty }) {
    if (!categoryCode) return "category";
    if (!unit || !CANONICAL_UNITS.includes(unit)) return "unit";
    const q = Number(qty);
    if (!Number.isFinite(q) || q <= 0) return "qty";
    return null;
}

