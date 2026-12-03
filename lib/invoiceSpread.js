// An item as the vendor wrote it, spread over the ordered items it charges (#660).
//
// A VENDOR WRITES ONE ITEM FOR A MATERIAL, AND THE OFFICE ORDERED IT TWICE. An invoice charging two
// orders is usually the same material bought again, so the vendor's `Elbow 7 EA` stands for five on
// the older order and two on the newer one. An invoice item names one ordered item (#278), so the
// office used to split that item by hand, and an item entered whole ran past what its ordered item
// had left and read as a quantity variance with nothing wrong. Now the item is entered as the vendor
// wrote it, choosing a material from the invoice's orders, and this module spreads it.
//
// WHAT IS ONE CHOICE: A MATERIAL AT ONE ORDERED PRICE. The invoice's orders' ordered items are grouped
// on #18's `Material` link — never `Item Name` text, the rule `lib/invoiceItemFold.js` states — and on
// the ordered item's `Unit Price`. A material ordered at one price on two orders is one choice and is
// spread over both; ordered at two prices it is two choices, one per price, and the office enters an
// item for each — a spread cannot put a $10 item on a $12 order without making a price variance the
// vendor never caused. An ordered item with no `Material` is a choice of its own.
//
// THE SPREAD IS `lib/deliveryAllocation.js:fillOrderedItems`, the pour a delivery is recorded with
// (#162): oldest order first, each ordered item up to what is left uninvoiced on it, and what no
// ordered item has left on the last one filled — where it reads as a quantity variance, the rule
// #623 already applies. Items are spread in the order the vendor wrote them, each taking only what
// the ones above it left, so a vendor writing one material twice on purpose is two items spread one
// after the other and never one item. Within one item an ordered item takes one share, so a saved
// invoice item still names one ordered item, as every invoice item has since #278.
//
// WHAT IS SAVED IS `Invoice Items."Position"`: every invoice item one written item was spread into
// holds that item's place on the invoice, 1 for the first. `invoicePositions` reads them back as one
// item with a share per order, which is what the invoice's page draws; a row with no number — made by
// hand — is an item of its own.
//
// ONE ITEM, ONE QUANTITY, ITS SPLIT BY PO UNDER IT, ON BOTH FORMS (#665). The entry form shows the
// spread a save will make and the edit form the saved one, and either can be changed by hand. A split
// set by hand is FIXED — `spreadInvoiceItems` takes it as given rather than pouring — and it has to
// add up to the item's quantity, which is the vendor's figure (`splitSum`). Changing the quantity, the
// choice, or the orders the item can be on drops it, and the item is spread again.
//
// WHAT A SAVE WRITES IS WHAT THE FORM SHOWED, OR NOTHING. Each action runs this module again over a
// fresh read and compares, item by item, the shares and whether each will be a quantity variance
// (`spreadSignature`); a difference means another invoice moved what is left on those orders since
// the form loaded, and the save is refused with the figures brought up to date rather than written.
//
// #674 — AND AN ITEM NO ORDER STANDS BEHIND IS ENTERED AS `Not on a PO` (`NOT_ON_PO_KEY`): typed, as
// the vendor wrote it, spread over nothing, and saved with no ordered item, so a retroactive request
// can be raised for it (`lib/retroactiveRequest.js`). An invoice may hold nothing else and charge no
// order at all.
//
// PURE, AND IMPORTED BY BOTH FORMS, so what an item shows before saving and what the actions write are
// one function. The explicit `.js` on each import is the offline tier's, which runs under plain `node`.

import { fillOrderedItems, sortCandidates } from "./deliveryAllocation.js";
import { itemLabel } from "./materialIdentity.js";
import { uninvoicedQty } from "./poItemQty.js";
import { formatUSD } from "./format.js";
import { checkQuantityVariance, varianceState } from "./variance.js";

/**
 * #674 — the choice an item takes when no order stands behind it. Spread over nothing, it is
 * written with no ordered item and with the name, size, maker and unit typed for it.
 */
export const NOT_ON_PO_KEY = "not-on-po";

/**
 * The choice an ordered item belongs to: its material at its ordered price, or itself where it has
 * no material. Exported so a check can pin it rather than infer it from what grouped.
 */
export function spreadKey(orderedItem) {
    if (!orderedItem?.materialRecordId) return `item::${orderedItem?.id ?? ""}`;
    return `mat::${orderedItem.materialRecordId}::${orderedItem.unitPrice ?? ""}`;
}

/** What is left to invoice on an ordered item: never below nothing, since a negative is no room. */
function leftOn(orderedItem) {
    return Math.max(0, uninvoicedQty({ qty: orderedItem?.qty, invoicedQty: orderedItem?.invoicedQty }));
}

/**
 * The choices an item can be entered as, from the invoice's orders' ordered items — each
 * `{ id, poItemId, poRecordId, poId, poCreatedDate, materialRecordId, itemName, size, maker, unit,
 * qty, unitPrice, invoicedQty }`. One per `spreadKey`, its ordered items in fill order, carrying
 * what is uninvoiced on all of them and the orders they are on. Those with something uninvoiced
 * come first, then the rest — #57's order for the list this replaces — each in fill order.
 */
export function spreadChoices(orderedItems) {
    const byKey = new Map();
    for (const orderedItem of sortCandidates(orderedItems || [])) {
        const key = spreadKey(orderedItem);
        if (!byKey.has(key)) {
            byKey.set(key, {
                key,
                materialRecordId: orderedItem.materialRecordId ?? null,
                itemName: orderedItem.itemName || "",
                size: orderedItem.size || "",
                maker: orderedItem.maker || "",
                unit: orderedItem.unit || "",
                unitPrice: orderedItem.unitPrice ?? null,
                orderedItems: [],
                poIds: [],
                uninvoiced: 0,
            });
        }
        const choice = byKey.get(key);
        choice.orderedItems.push(orderedItem);
        if (orderedItem.poId && !choice.poIds.includes(orderedItem.poId)) choice.poIds.push(orderedItem.poId);
        choice.uninvoiced += leftOn(orderedItem);
    }
    const choices = [...byKey.values()];
    // Whether a material stands as two or more choices, which is when a choice has to say which.
    const perMaterial = new Map();
    for (const c of choices) if (c.materialRecordId) perMaterial.set(c.materialRecordId, (perMaterial.get(c.materialRecordId) || 0) + 1);
    for (const c of choices) c.sharesMaterial = (perMaterial.get(c.materialRecordId) || 0) > 1;
    return [...choices.filter((c) => c.uninvoiced > 0), ...choices.filter((c) => c.uninvoiced <= 0)];
}

/**
 * One order's part of a split as a number: a quantity that is not a positive number is nothing,
 * `planShareEdits`' rule, so an emptied box takes the item off that order.
 */
function splitQty(value) {
    const n = typeof value === "string" ? parseFloat(value) : Number(value);
    return Number.isFinite(n) && n > 0 ? n : 0;
}

/** What a split adds up to (#665), each part read as `splitQty` reads it. */
export function splitSum(split) {
    return (split || []).reduce((sum, part) => sum + splitQty(part?.qty), 0);
}

/**
 * Spread the items as the vendor wrote them, in that order (#660), or take their split as given
 * (#665). `entries` are `[{ key, qty, split, within }]`; `orderedItems` the invoice's orders'
 * ordered items, as `spreadChoices` takes them.
 *
 *   - `key` — a choice's: the ordered items of its material at its ordered price.
 *   - `within` — the ordered items by id instead, where the edit screen says which an item may be
 *     on (`positionCandidates`).
 *   - `split` — `[{ orderedItemId, qty }]`, a split that is FIXED: the saved one, or one set by
 *     hand. Absent, the item is poured by `fillOrderedItems`.
 *
 * Each entry gets `{ key, qty, shares, candidates, left, over, fixed, foreign, unknown }`:
 *
 *   - `shares` — `[{ orderedItem, qty, room, quantityVariance, uninvoiced, beyond }]`, one per
 *     ordered item it is on, in fill order. A poured item's excess is merged into its last
 *     share's, so a saved item names one ordered item. `room` is what was uninvoiced on the
 *     ordered item once the items above had taken theirs; the variance figures are `judgeShares`'.
 *   - `candidates` — every ordered item it may be on, in fill order, each with its `room` and the
 *     item's `qty` on it (0 where it has no share): the split's boxes.
 *   - `left` — what was uninvoiced on its choice once the items above it had taken theirs.
 *   - `over` — for a poured item, what ran past `left`, which reads as a quantity variance on the
 *     last share; 0 for a fixed one, whose variances are its shares'.
 *   - `foreign` — a fixed split puts a quantity on an ordered item the item may not be on.
 *   - `unknown` — its key names no choice of these orders: the form's choice from an order since
 *     withdrawn, or a request that never came from the form. Nothing is spread.
 *   - `notOnPO` — its key is `NOT_ON_PO_KEY` (#674). Nothing is spread, and nothing is wrong.
 */
export function spreadInvoiceItems({ entries, orderedItems }) {
    const byId = new Map((orderedItems || []).map((orderedItem) => [orderedItem.id, orderedItem]));
    const byKey = new Map();
    for (const orderedItem of orderedItems || []) {
        const key = spreadKey(orderedItem);
        if (!byKey.has(key)) byKey.set(key, []);
        byKey.get(key).push(orderedItem);
    }
    // What the items above have already put on each ordered item.
    const taken = new Map();
    const remainingOf = (orderedItem) => Math.max(0, leftOn(orderedItem) - (taken.get(orderedItem.id) || 0));

    const results = (entries || []).map((entry) => {
        const narrowed = sortCandidates(
            Array.isArray(entry?.within)
                ? entry.within.map((id) => byId.get(id)).filter(Boolean)
                : byKey.get(entry?.key) || []
        );
        const qty = Number(entry?.qty);
        const fixed = Array.isArray(entry?.split);
        if (entry?.key === NOT_ON_PO_KEY) {
            return { key: entry.key, qty, shares: [], candidates: [], left: 0, over: 0, fixed, foreign: false, unknown: false, notOnPO: true };
        }
        if (narrowed.length === 0) {
            return { key: entry?.key, qty, shares: [], candidates: [], left: 0, over: 0, fixed, foreign: false, unknown: true };
        }
        const candidates = narrowed.map((orderedItem) => ({ orderedItem, room: remainingOf(orderedItem), qty: 0 }));
        const left = candidates.reduce((sum, c) => sum + c.room, 0);

        let shares;
        let over = 0;
        let foreign = false;
        if (fixed) {
            // Taken as given: what a person decided about which order the vendor billed is not
            // poured again. A part on an ordered item the item may not be on is reported, not kept.
            const wanted = new Map();
            for (const part of entry.split) {
                const n = splitQty(part?.qty);
                if (n <= 0) continue;
                if (!candidates.some((c) => c.orderedItem.id === part.orderedItemId)) {
                    foreign = true;
                    continue;
                }
                wanted.set(part.orderedItemId, (wanted.get(part.orderedItemId) || 0) + n);
            }
            shares = candidates
                .filter((c) => wanted.has(c.orderedItem.id))
                .map((c) => ({ orderedItem: c.orderedItem, qty: wanted.get(c.orderedItem.id) }));
        } else {
            const fill = fillOrderedItems({ narrowed, remainingOf, qty });
            shares = [];
            for (const row of fill.rows) {
                const same = shares.find((s) => s.orderedItem.id === row.orderedItem.id);
                if (same) same.qty += row.qty;
                else shares.push({ orderedItem: row.orderedItem, qty: row.qty });
            }
            over = fill.over;
        }
        for (const share of shares) {
            const candidate = candidates.find((c) => c.orderedItem.id === share.orderedItem.id);
            candidate.qty = share.qty;
            share.room = candidate.room;
            taken.set(share.orderedItem.id, (taken.get(share.orderedItem.id) || 0) + share.qty);
        }
        return { key: entry?.key, qty, shares, candidates, left, over, fixed, foreign, unknown: false };
    });
    judgeShares(results);
    return results;
}

/**
 * WHETHER EACH SHARE WILL BE A QUANTITY VARIANCE, BY `lib/variance.js`'s OWN PREDICATE (#665), over
 * the figure the save will judge it on: the ordered item's `Invoiced Qty` with every share of this
 * invoice on it, items below included — `createInvoiceAction` judges once every share is written,
 * and `judgeInvoiceAgain` once every edit is. With it, the two figures the sentence under the item
 * names: what was uninvoiced on the ordered item before this invoice, and how much of this
 * invoice's part runs past it. Apart from `spreadInvoiceItems` so the pour stays the fill's alone.
 */
function judgeShares(results) {
    const onThisInvoice = new Map();
    for (const result of results) {
        for (const share of result.shares) {
            onThisInvoice.set(share.orderedItem.id, (onThisInvoice.get(share.orderedItem.id) || 0) + share.qty);
        }
    }
    for (const result of results) {
        for (const share of result.shares) {
            const { orderedItem } = share;
            const mine = onThisInvoice.get(orderedItem.id);
            const after = (orderedItem.invoicedQty || 0) + mine;
            share.quantityVariance = checkQuantityVariance(after, orderedItem.qty);
            share.uninvoiced = Math.max(0, uninvoicedQty({ qty: orderedItem.qty, invoicedQty: orderedItem.invoicedQty }));
            share.beyond = share.quantityVariance ? Math.min(after - (orderedItem.qty || 0), mine) : 0;
        }
    }
}

/**
 * What a form showed of one item and what a save would write, as one string (#665): each share's
 * ordered item, quantity, and whether it will be a quantity variance. The form sends it with the
 * item; the action computes it again over a fresh read and refuses where the two differ.
 */
export function spreadSignature(spread) {
    return (spread?.shares || [])
        .map((share) => `${share.orderedItem.id}:${share.qty}:${share.quantityVariance ? 1 : 0}`)
        .sort()
        .join("|");
}

/**
 * The sentences under one item about its quantity variances (#665): `over` where a poured item runs
 * past what its choice had left, on the share that excess fell on; `orderOver` for every other share
 * that will be one — a split set by hand, or an ordered item another item of this invoice also
 * fills. Nothing for a share `judgeShares` clears.
 */
export function spreadWarnings(spread, unit) {
    const last = spread?.shares?.at(-1);
    const coveredId =
        spread && !spread.fixed && spread.over > 0 && last?.quantityVariance ? last.orderedItem.id : null;
    const out = [];
    if (coveredId) out.push(INVOICE_SPREAD_COPY.over({ over: spread.over, left: spread.left, unit }));
    for (const share of spread?.shares || []) {
        if (!share.quantityVariance || share.orderedItem.id === coveredId) continue;
        out.push(
            INVOICE_SPREAD_COPY.orderOver({
                beyond: share.beyond,
                uninvoiced: share.uninvoiced,
                unit,
                poId: shareLabel(share.orderedItem, spread.candidates),
            })
        );
    }
    return out;
}

/**
 * What names one order's part of a split: its PO ID, or the ordered item's own ID where two of the
 * item's candidates are on one order — two request items differing only in their remark (#408).
 */
export function shareLabel(orderedItem, candidates) {
    const onOrder = (candidates || []).filter((c) => (c.orderedItem ?? c)?.poRecordId === orderedItem?.poRecordId);
    return (onOrder.length > 1 ? orderedItem?.poItemId : orderedItem?.poId) || "—";
}

/**
 * The ordered items as the rest of the world stands, apart from one invoice (#665): `Invoiced Qty`
 * less what `items` — that invoice's rows — charge each, so the edit screen spreads and judges an
 * item as the entry screen does, against what other invoices have taken.
 */
export function apartFromInvoice({ orderedItems, items }) {
    const mine = new Map();
    for (const item of items || []) {
        const id = item?.poItem?.[0];
        if (id) mine.set(id, (mine.get(id) || 0) + (item.qty || 0));
    }
    return (orderedItems || []).map((orderedItem) =>
        mine.has(orderedItem.id)
            ? { ...orderedItem, invoicedQty: Math.max(0, (orderedItem.invoicedQty || 0) - mine.get(orderedItem.id)) }
            : orderedItem
    );
}

/** The fill order's comparison, for two shares or two orders: the same chain `sortCandidates` uses. */
function byFillOrder(a, b) {
    const sorted = sortCandidates([a, b]);
    return sorted[0] === a ? -1 : 1;
}

/**
 * An invoice's items read back as the vendor wrote them (#660). `items` are its `Invoice Items`
 * rows; `orderedItemById` the ordered items they name, as a `Map` of `{ id, poItemId, poRecordId,
 * poId, poCreatedDate, materialRecordId, qty, unitPrice, invoicedQty }`. One entry per `Position`, in
 * that order — a row with no number is one of its own, after the numbered ones in `Invoice Item ID`
 * order — each with its total quantity and amount and a share per invoice item in fill order:
 * `{ id, invoiceItemId, poRecordId, poId, orderedItem, onOrder, qty, amount, priceVariance,
 * quantityVariance, hasPriceVariance, hasQuantityVariance, remark }`. `split` is whether it has more
 * than one; `notOnPO` whether none of its invoice items names an ordered item (#674), which is an item
 * entered as `Not on a PO` — `onOrder` is the row's own link, so a share whose ordered item this
 * read did not resolve still counts as on one.
 */
export function invoicePositions({ items, orderedItemById }) {
    const rows = [...(items || [])].filter(Boolean).sort((a, b) =>
        String(a.invoiceItemId || "").localeCompare(String(b.invoiceItemId || ""), "en", { numeric: true })
    );
    const byKey = new Map();
    for (const row of rows) {
        const key = row.position != null ? `pos::${row.position}` : `row::${row.id}`;
        if (!byKey.has(key)) byKey.set(key, { key, position: row.position ?? null, rows: [] });
        byKey.get(key).rows.push(row);
    }
    const groups = [...byKey.values()].sort((a, b) => {
        if (a.position == null || b.position == null) return a.position == null ? (b.position == null ? 0 : 1) : -1;
        return a.position - b.position;
    });

    return groups.map((group) => {
        const shares = group.rows
            .map((row) => {
                const orderedItem = orderedItemById?.get(row.poItem?.[0]) ?? null;
                return {
                    id: row.id,
                    invoiceItemId: row.invoiceItemId,
                    poRecordId: row.po?.[0] ?? orderedItem?.poRecordId ?? null,
                    poId: orderedItem?.poId ?? null,
                    orderedItem,
                    onOrder: Boolean(row.poItem?.[0]),
                    qty: row.qty || 0,
                    amount: row.amount || 0,
                    unitPrice: row.unitPrice ?? null,
                    hasPriceVariance: Boolean(row.hasPriceVariance),
                    hasQuantityVariance: Boolean(row.hasQuantityVariance),
                    priceVariance: varianceState(row, "price"),
                    quantityVariance: varianceState(row, "quantity"),
                    remark: (row.remark || "").trim(),
                    // The fill order's three keys, so shares sort the way they were poured.
                    poCreatedDate: orderedItem?.poCreatedDate ?? null,
                    poItemId: orderedItem?.poItemId ?? row.invoiceItemId ?? "",
                };
            })
            .sort(byFillOrder);
        const first = group.rows[0];
        const remarks = [...new Set(shares.map((s) => s.remark).filter(Boolean))];
        return {
            key: group.key,
            position: group.position,
            itemName: first.itemName || "",
            size: first.size || "",
            maker: first.maker || "",
            unit: first.unit || "",
            unitPrice: first.unitPrice ?? null,
            qty: shares.reduce((sum, s) => sum + s.qty, 0),
            amount: shares.reduce((sum, s) => sum + s.amount, 0),
            remark: remarks.join("; "),
            shares,
            split: shares.length > 1,
            notOnPO: shares.every((s) => !s.onOrder),
        };
    });
}

/**
 * Where an item names its order (#660), from the invoice's orders, oldest first by the fill's chain:
 *
 *   - `none` — the invoice charges one order, so every item is on it and naming it says nothing.
 *   - `split` — every item has a share on the oldest order: the newer ones only bought more of what
 *     it had. An item spread over two orders names each on its shares, and nothing else names one.
 *   - `every` — some item has no share on the oldest order, so which order an item is on is not
 *     the same answer for every item: every item names its order, on its shares where it has two.
 *
 * `orders` are `{ id, poId, createdDate }`; `positions` are `invoicePositions`'.
 */
export function orderNaming({ positions, orders }) {
    const distinct = [...new Map((orders || []).filter(Boolean).map((o) => [o.id, o])).values()];
    if (distinct.length <= 1) return "none";
    const oldest = sortCandidates(distinct.map((o) => ({ id: o.id, poCreatedDate: o.createdDate, poId: o.poId })))[0];
    const everyOnOldest = (positions || []).every((p) => p.shares.some((s) => s.poRecordId === oldest.id));
    return everyOnOldest ? "split" : "every";
}

/** Whether one share names its order, under `orderNaming`'s answer. */
export function namesOrder(mode, position) {
    if (mode === "none") return false;
    if (mode === "every") return true;
    return Boolean(position?.split);
}

/**
 * The ordered items a saved item may be on (#660, #665): every ordered item of the invoice's orders
 * on the choice of any of its shares — its material at its ordered price — and each it is on now,
 * in fill order. The edit screen's split offers these and the update action writes nowhere else.
 *
 * #660's `editableShares` returned these with what was uninvoiced on each apart from the whole
 * invoice, which counted the room twice where the vendor wrote one material on two items; the room
 * is `spreadInvoiceItems`' now, over `apartFromInvoice`, each item taking what the ones above left.
 */
export function positionCandidates({ position, orderedItems }) {
    const own = position.shares.map((s) => s.orderedItem).filter(Boolean);
    const keys = new Set(own.map(spreadKey));
    return sortCandidates(
        (orderedItems || []).filter((o) => keys.has(spreadKey(o)) || own.some((x) => x.id === o.id))
    );
}

/**
 * What a save of one item's quantities per order writes (#660): the invoice items to change, to
 * make and to remove. `existing` are the item's own invoice items `{ id, orderedItemId, qty }`;
 * `candidates` the ordered items it may take a new share on, by id; `submitted`
 * `[{ invoiceItemId, orderedItemId, qty }]` — a share the item has by its invoice item, a new one
 * by its ordered item. A new share on an ordered item that is not a candidate, or that the item
 * already has a share on, is ignored, as the edit action ignores a row of another invoice; an
 * existing share sent no quantity keeps its own. A quantity that is not a positive number is
 * nothing. `total` is what the item adds up to, which a save refuses at zero.
 */
export function planShareEdits({ existing, candidates, submitted }) {
    const allowed = new Set(candidates || []);
    const own = new Set((existing || []).map((row) => row.orderedItemId).filter(Boolean));
    const byRow = new Map();
    const byOrdered = new Map();
    for (const s of submitted || []) {
        const n = Number(s?.qty);
        const qty = Number.isFinite(n) && n > 0 ? n : 0;
        if (s?.invoiceItemId) byRow.set(s.invoiceItemId, qty);
        else if (allowed.has(s?.orderedItemId) && !own.has(s.orderedItemId)) byOrdered.set(s.orderedItemId, qty);
    }
    const updates = [];
    const removes = [];
    const creates = [];
    let total = 0;
    for (const row of existing || []) {
        const qty = byRow.has(row.id) ? byRow.get(row.id) : row.qty || 0;
        if (qty > 0) {
            updates.push({ id: row.id, qty });
            total += qty;
        } else {
            removes.push(row.id);
        }
    }
    for (const [orderedItemId, qty] of byOrdered) {
        if (qty <= 0) continue;
        creates.push({ orderedItemId, qty });
        total += qty;
    }
    return { updates, creates, removes, total };
}

export const INVOICE_SPREAD_COPY = {
    /** The choice list's prompt, before an item is chosen. */
    placeholder: "Select an item",
    /**
     * One choice: the item and what is uninvoiced on it, `(Uninvoiced: N)` as the list this replaced
     * said it. Where the material stands as two or more choices — two ordered prices — each says
     * which orders it is on and at what price, the only case the office enters an item per order.
     */
    choice: (choice) =>
        `${itemLabel(choice) || "That item"}` +
        `${choice?.sharesMaterial ? ` · ${(choice.poIds || []).join(", ")} · ${formatUSD(choice.unitPrice)}` : ""}` +
        ` (Uninvoiced: ${choice?.uninvoiced ?? 0})`,
    /**
     * Under a poured item whose quantity runs past what its orders have uninvoiced (#660), on both
     * forms since #665, where the item's own excess is what makes the variance.
     */
    over: ({ over, left, unit }) => {
        const u = unit ? ` ${unit}` : "";
        return left > 0
            ? `${over}${u} more than the ${left}${u} uninvoiced on these orders — it will show as a Quantity variance.`
            : `Nothing on these orders is left uninvoiced — all ${over}${u} will show as a Quantity variance.`;
    },
    /**
     * `over` for one order, under an item whose split puts more on that order than it has
     * uninvoiced (#665): a split set by hand, or an order another item on the invoice also fills.
     */
    orderOver: ({ beyond, uninvoiced, unit, poId }) => {
        const u = unit ? ` ${unit}` : "";
        return uninvoiced > 0
            ? `${beyond}${u} more than the ${uninvoiced}${u} uninvoiced on ${poId} — it will show as a Quantity variance.`
            : `Nothing on ${poId} is left uninvoiced — all ${beyond}${u} will show as a Quantity variance.`;
    },
    /** A choice the orders no longer hold, refused on save. */
    choiceGone: "An item is no longer on the selected POs. Reload the form and try again.",
    /** The edit screen's sentence above its items. */
    editIntro:
        "Edit item values. Where an item can be on more than one PO, its split by PO is under it. Size, " +
        "Maker and Unit are fixed on an item from a PO — to add or remove items, delete and recreate the invoice.",
    /** Beside one order's box in an open split: what is uninvoiced on it once the items above took theirs. */
    uninvoiced: (n, unit) => `${n}${unit ? ` ${unit}` : ""} uninvoiced`,
    /** One order's part of an item's split, folded under the item (#665): `HYE-PO-261116-01: 5 EA`. */
    splitPart: (label, n, unit) => `${label}: ${n}${unit ? ` ${unit}` : ""}`,
    /** The control that opens an item's split to change it, and the same control once it is open. */
    editSplit: "Edit split",
    closeSplit: "Done",
    /** Under an item whose split set by hand does not add up to its quantity. */
    splitMismatch: ({ sum, total, unit }) => {
        const u = unit ? ` ${unit}` : "";
        return `The split by PO adds up to ${sum}${u}, not ${total}${u}.`;
    },
    /** The save's refusal of the same, naming the item, since it lands above the form. */
    splitMismatchRefusal: ({ label, sum, total, unit }) => {
        const u = unit ? ` ${unit}` : "";
        return `${label || "An item"}: the split by PO adds up to ${sum}${u}, not ${total}${u}.`;
    },
    /**
     * Under an item whose split set by hand was dropped because the POs it can be on changed: a PO
     * added to the invoice, or one removed. The split shown is poured again, oldest PO first.
     */
    recalculated: "The POs on this invoice changed, so this split was recalculated from the oldest PO.",
    /**
     * A save refused because what is left on its orders moved since the form loaded, so what it
     * would write is not what the form showed. The form takes the current figures as it refuses.
     */
    stale: (poIds) =>
        `What's uninvoiced on ${poIds?.length ? poIds.join(", ") : "these POs"} changed since this form ` +
        "was opened. The split now uses the current figures — check it and save again.",
};
