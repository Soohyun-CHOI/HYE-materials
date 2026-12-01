// Which ordered item a delivered quantity belongs to (#162).
//
// Site staff record a delivery — a vendor, an item, a quantity, and a photo of the
// packing list where there is one (#700) — and never pick an ordered item. This module is the whole
// of that decision: which ordered items are candidates, in what order they are filled,
// how one entered quantity becomes several rows, and what happens to a quantity
// no order can absorb.
//
// PURE, AND FOR THREE REASONS RATHER THAN ONE. The obvious two are that
// scripts/tests/offline/delivery-allocation.mjs can pin every clause in CI, and
// that the Server Action re-runs it authoritatively at submit. The third is the
// one that shapes the API: the ENTRY FORM imports this same function to draw its
// pre-submit preview, so what the form promises and what the server writes are
// literally one function rather than two that agree today. That matters here
// more than usual, because there is no allocation-editing UI — a wrong
// allocation is corrected by deleting the delivery and entering it again, so the
// preview is the only chance to notice before the fact.
//
// NOTE THE EXPLICIT `.js` on the import below. The offline tier runs under plain
// `node` with no loader, which cannot resolve the extensionless intra-lib
// imports the rest of the app leaves to Next. lib/materialPriceView.js does the
// same thing for the same reason, and its comment records why deviating from the
// import style beats inlining a rule that already exists.

import { countsAsOrdered } from "./poItemQty.js";
import { itemLabel } from "./materialIdentity.js";
import { deliveredElsewhere, shipsElsewhere } from "./deliveryAddress.js";

/**
 * How much of an ordered item has not delivered yet.
 *
 * Deliberately NOT lib/poItemQty.js:uninvoicedQty with `deliveredQty` passed as
 * `invoicedQty`. The arithmetic coincides; the question does not. That one asks
 * "how much is left to invoice" and MUST keep a negative result, because a
 * vendor over-invoicing is a state the invoice screens surface. This one asks "how
 * much is left to be delivered", and a negative result is not a candidate for more
 * deliveries at all — it is over-delivery, which this module handles as its own
 * case rather than as a negative remainder. Two questions, two fields, two
 * rules; sharing the subtraction would only hide which was being asked.
 *
 * The SCREEN said `outstanding` for this until #181, which was one of two words
 * for the invoice subtraction as well, so the two questions read as one quantity
 * on the two screens even though the code had always kept them apart. It says
 * `undelivered` now, i.e. what this function is called.
 *
 * Blank/absent inputs count as 0: an ordered item with no deliveries has an empty
 * rollup, and Airtable returns undefined rather than 0 for it.
 */
export function undeliveredQty({ qty, deliveredQty }) {
    return (qty || 0) - (deliveredQty || 0);
}

/** Whether this ordered item can still absorb a delivery. */
export function hasUndeliveredQty(orderedItem) {
    return undeliveredQty(orderedItem) > 0;
}

/**
 * The ordered items this delivery could possibly belong to — the NARROWED
 * ORDERED ITEM SET.
 *
 * Four conditions, and each is a decision:
 *
 *   - the PO's vendor is the vendor who delivered. An ordered item bought from someone
 *     else is not this delivery whatever it says.
 *   - the ordered item points at the material the recorder picked. MATCHED ON #18's
 *     `Material` LINK, never on `Item Name` text — the vendor wrote the packing
 *     list and we wrote the PO, so the two strings do not agree, which is the
 *     whole reason the item axis exists. It is also why the recorder picks from
 *     a dropdown rather than typing.
 *   - `countsAsOrdered`, i.e. #18's `Ordered Qty` is above zero. This is how a
 *     withdrawn PO's ordered items are excluded, and it is READ rather than re-derived
 *     from the status string: the which-POs-count rule lives in that one named
 *     Airtable field (see docs/notes/deliveries-and-invoices.md), and #19's price
 *     screens read it the same way. It also excludes a Qty 0 ordered item, which
 *     has nothing to deliver anyway.
 *     Signature status is deliberately NOT a condition — site sometimes orders
 *     first and the PR and PO follow as a record, so an Awaiting Signature ordered item
 *     must still be able to receive its own delivery.
 *   - if the packing list named a PO, only that PO's ordered items. A HARD restriction,
 *     not a preference: see planDelivery on why excess never spills.
 *
 * Returned BEFORE the undelivered filter, because the narrowed set is what
 * decides whether an over-delivery row can name an ordered item (planDelivery).
 */
export function selectCandidates({ orderedItems, vendorRecordId, materialRecordId, poRecordId = null }) {
    return (orderedItems || []).filter((orderedItem) => {
        if (orderedItem.vendorRecordId !== vendorRecordId) return false;
        if (orderedItem.materialRecordId !== materialRecordId) return false;
        if (!countsAsOrdered({ orderedQty: orderedItem.orderedQty })) return false;
        if (poRecordId && orderedItem.poRecordId !== poRecordId) return false;
        return true;
    });
}

/**
 * Why a plan could not be written at all (#165). The first two mean the narrowed
 * set is empty, i.e. there is no ordered item to attach anything to — and since
 * every row must name an ordered item, the answer is to record nothing and say
 * why. The third (#679) means the recorder has to say which order it is first.
 *
 * Exported so the action and the form branch on the same value rather than on
 * their own reading of the plan, and so the copy below can be keyed on it.
 */
export const BLOCKED = {
    /** The packing list named a PO, and that PO carries no ordered item of this material. */
    poHasNoOrderedItem: "po-has-no-ordered-item",
    /** Nothing on this job from this vendor orders this item at all. */
    notOrdered: "not-ordered",
    /**
     * #679 — with no order named, nothing ships this item where it was delivered, or nothing
     * there is left undelivered while an order shipping elsewhere still waits for it: the
     * recorder chooses which of those orders it belongs to, or none (`elsewhereOrders`).
     */
    ordersElsewhere: "orders-elsewhere",
};

/**
 * One entry per order among some ordered items, oldest first, with what is undelivered on it of
 * them: `[{ poRecordId, poId, addressRecordId, undelivered }]`. An order delivered in full is kept,
 * with nothing undelivered — #162's reason for a wider dropdown. What the office's link offers
 * (`lib/deliveryLink.js:linkOptions`, #277) and what a recorder asked to choose is offered (#679).
 */
export function ordersOf(orderedItems) {
    const byOrder = new Map();
    for (const orderedItem of sortCandidates(orderedItems)) {
        const order = byOrder.get(orderedItem.poRecordId) ?? {
            poRecordId: orderedItem.poRecordId,
            poId: orderedItem.poId,
            addressRecordId: orderedItem.deliveryAddressRecordId ?? null,
            undelivered: 0,
        };
        order.undelivered += Math.max(0, undeliveredQty(orderedItem));
        byOrder.set(orderedItem.poRecordId, order);
    }
    return [...byOrder.values()];
}

/** What a set of ordered items can still absorb. */
function roomOn(orderedItems) {
    return (orderedItems || []).reduce((sum, item) => sum + Math.max(0, undeliveredQty(item)), 0);
}

/**
 * Whether a delivery naming no order asks the recorder which order a material belongs to (#679),
 * given the ordered items that may take it where it was delivered (`here`) and those shipping
 * elsewhere.
 *
 * TWO CASES, ONE QUESTION. No order ships the material where it was delivered; or every one that
 * does is delivered in full while an order elsewhere still waits for it. Soo's rule for the second:
 * such material is likely the other order's, and recording it over-delivered against the order
 * here would put a quantity difference on the invoice later. Where anything is left here, it fills
 * here and the rest is over-delivered on the last order here, as #165 has it; where nothing is left
 * anywhere, it is over-delivered here — no order elsewhere is waiting either.
 */
function asksForOrder(here, elsewhere) {
    if (elsewhere.length === 0) return false;
    if (here.length === 0) return true;
    return roomOn(here) <= 0 && roomOn(elsewhere) > 0;
}

/**
 * The ordered items a delivery of one material may be awaited by, address aside (#679): those
 * with something undelivered, or where none has, the last in fill order — where an excess would
 * go. What the address default asks (`lib/deliveryAddress.js:deliveryAddressDefault`), since the
 * plan itself waits on the address now and cannot say what it should be.
 */
export function awaitedOrderedItems({ orderedItems, vendorRecordId, materialRecordId, poRecordId = null }) {
    const ordered = selectCandidates({ orderedItems, vendorRecordId, materialRecordId, poRecordId });
    const open = ordered.filter(hasUndeliveredQty);
    return open.length > 0 ? open : sortCandidates(ordered).slice(-1);
}

/**
 * Oldest order first.
 *
 * FIFO is the reading site staff already have — "this delivery is against what
 * we ordered before" — and it closes the order that has been waiting longest.
 * It is also stable, which matters because the allocation is never recomputed.
 *
 * The date is the PO's `Created Date`, which is calendar-only, so several orders
 * on one day tie. `PO ID` breaks the tie and is monotonic within a day by
 * construction (lib/idSequence.server.js counts that day's POs), then `PO Item ID` orders
 * ordered items within one PO. Same tie-break chain, and the same reason for it, as
 * lib/materialPriceView.js:sortHistoryRows.
 *
 * An ordered item with no date sorts LAST rather than first: it cannot claim to be the
 * oldest, and putting an undated ordered item at the head of a FIFO queue would let a
 * data gap quietly take priority over a real order.
 */
export function sortCandidates(orderedItems) {
    return [...(orderedItems || [])].sort((a, b) => {
        const da = a.poCreatedDate || "";
        const db = b.poCreatedDate || "";
        if (da !== db) {
            if (!da) return 1;
            if (!db) return -1;
            return da.localeCompare(db);
        }
        const pa = a.poId || "";
        const pb = b.poId || "";
        if (pa !== pb) return pa.localeCompare(pb);
        return (a.poItemId || "").localeCompare(b.poItemId || "");
    });
}

/**
 * ONE QUANTITY POURED OVER ORDERED ITEMS, OLDEST ORDER FIRST, THE REST ON THE LAST (#162, #660).
 *
 * The fill `planDelivery` wrote inline until #660, out here because an invoice item is spread
 * the same way (`lib/invoiceSpread.js`): a vendor's one item for a material ordered on two orders
 * goes to the older order's ordered item up to what is left on it, then to the next. Two copies
 * of one pour would come to disagree about which order a quantity belongs to, and the office
 * reading a delivery and an invoice side by side would see two answers. What each caller adds
 * is its own: which ordered items are `narrowed`, and what `remainingOf` one has — undelivered
 * for a delivery, uninvoiced for an invoice.
 *
 * Only an ordered item with something left takes a share, in `sortCandidates` order. What is
 * left after them is the excess, and it goes on the LAST ORDERED ITEM FILLED, or where none had
 * room, the last of `narrowed` in the same order (#165): one comparator, so "last" is one
 * sentence on both branches. With `narrowed` empty there is nothing to attach the excess to,
 * and it comes back as `over` with no row — the caller's refusal, never an unlinked row.
 *
 * Returns `{ rows: [{ orderedItem, qty, over }], candidates, totalRemaining, allocated, over }`.
 * A quantity that is not positive pours nothing.
 */
export function fillOrderedItems({ narrowed, remainingOf, qty }) {
    const candidates = sortCandidates((narrowed || []).filter((item) => remainingOf(item) > 0));
    const totalRemaining = candidates.reduce((sum, item) => sum + remainingOf(item), 0);
    const wanted = Number.isFinite(qty) && qty > 0 ? qty : 0;

    const rows = [];
    let left = wanted;
    for (const orderedItem of candidates) {
        if (left <= 0) break;
        const take = Math.min(left, remainingOf(orderedItem));
        if (take <= 0) continue;
        rows.push({ orderedItem, qty: take, over: false });
        left -= take;
    }

    if (left > 0) {
        // The end of the fill order: the last ordered item this quantity filled, or the last
        // ordered item it would have filled if any had room.
        const attach = rows.at(-1)?.orderedItem ?? sortCandidates(narrowed).at(-1);
        if (attach) rows.push({ orderedItem: attach, qty: left, over: true });
    }

    return { rows, candidates, totalRemaining, allocated: wanted - left, over: left };
}

/**
 * REDRAW ONE ORDERED ITEM'S WITHIN/OVER BOUNDARY FROM ITS SURVIVING ROWS (#206).
 *
 * `Over Delivered` records a judgment made when its row was written, and
 * deleting a delivery can make it false: the row claims material was delivered beyond
 * what an order asked for while the ordered item it sits on is no longer
 * over-delivered. Deletion is the only way to correct an item or a quantity
 * (`lib/deliveryDelete.js` says so itself), so that is the ordinary correction
 * path rather than an odd ordering.
 *
 * IT REPRODUCES #162'S CONTRACT, NOT `planDelivery`'S ALLOCATION, and the
 * difference is the whole reason this function is small. The contract is two
 * statements about QUANTITY: the unflagged rows of an ordered item sum to what was
 * ordered, and the flagged rows sum to the excess. Allocation is a larger thing
 * — it also decides WHICH ordered item a delivery attaches to, by FIFO across
 * candidate ordered items. This deliberately does not redo that: it works inside one
 * ordered item and moves only the boundary. Holding it to "the same rows a fresh
 * allocation would produce" would apply a standard to row boundaries that is
 * already not applied to ordered item attribution, and the rows would differ for that
 * reason alone — an earlier delivery's freed room is not handed back to a later
 * delivery's row, because that would be re-allocating.
 *
 * SO NOTHING IS EVER MERGED. Two adjacent unflagged rows are redundant, not
 * false; the contract counts quantities and says nothing about how few rows
 * carry them. Merging would delete records — and `groupRowsByItem`'s `rowCount`,
 * the only thing that can see the difference, is read by no screen.
 *
 * THE STRADDLING ROW IS SPLIT, NOT ROUNDED. A row that begins inside the order
 * and ends beyond it is the one case where a flag alone cannot state the truth:
 * leaving it unflagged would claim the whole quantity delivered within the order,
 * and flagging it whole would claim the whole quantity was excess. Both are
 * false, and #162's contract is exactly what they break. There is AT MOST ONE
 * such row per ordered item, because every stored row has a positive `Qty` — both of
 * `planDelivery`'s push sites guarantee it — so the running total is strictly
 * increasing and crosses the ordered quantity once.
 *
 * WHICH PIECE KEEPS THE RECORD IS LOAD-BEARING. The existing row is resized to
 * the WITHIN piece and the excess becomes the new row, never the other way
 * round. A new row is minted by `generateChildId`, so it always sorts LAST — and
 * putting the within piece there would leave an ordered item reading `within, over,
 * within`, breaking the property this function relies on. Measured: with the
 * excess as the new row the result is stable under a second run; with the within
 * piece as the new row a second run moves the flag onto a different record,
 * which would silently take it off a row carrying an `Overage PR` link.
 *
 * That ordering also means the link never has to move. The resized row keeps
 * whatever it held and simply stops being flagged, which `isNoLongerOverDelivered`
 * is what reports; the new row is flagged and carries nothing.
 *
 * PURE, and that is load-bearing rather than tidy: the offline tier can only
 * hold this and `planDelivery` to the same contract if neither touches Airtable.
 *
 * Returns the desired state of the rows that already exist, plus the flagged
 * rows that have to be created. A caller applies `rows` first — see
 * lib/deliveryDelete.js for why that order is the safe one.
 */
export function recomputeOverDelivery({ orderedItemQty, rows } = {}) {
    const ordered = orderedItemQty || 0;
    const out = { rows: [], splits: [] };
    let filled = 0;

    for (const row of sortRowsByEntryOrder(rows)) {
        const qty = row.qty || 0;
        const room = Math.max(0, ordered - filled);

        if (room >= qty) {
            // Wholly inside the order.
            out.rows.push({ id: row.id, qty, overDelivered: false });
        } else if (room === 0) {
            // Wholly beyond it.
            out.rows.push({ id: row.id, qty, overDelivered: true });
        } else {
            // The one row that crosses. The record keeps the within piece.
            out.rows.push({ id: row.id, qty: room, overDelivered: false });
            out.splits.push({ fromRowId: row.id, qty: qty - room });
        }
        filled += qty;
    }

    return out;
}

/** Rows in the order they were entered — see recomputeOverDelivery on why the id is that order. */
function sortRowsByEntryOrder(rows) {
    return [...(rows || [])].sort((a, b) =>
        (a.deliveryItemId || "").localeCompare(b.deliveryItemId || "")
    );
}

/**
 * The whole allocation, in one call. The ONLY entry point callers should use —
 * select, sort and fill are exported for the checks, but reaching for them
 * individually is how a caller ends up filling an unsorted candidate list.
 *
 * Returns:
 *   rows          — one per Delivery Item to create, in creation order:
 *                   { orderedItem, qty, over }. EVERY row names an ordered item;
 *                   see the invariant below. The property was `line` until #227,
 *                   and `offline/delivery-allocation.mjs` now pins that the two
 *                   readers of these rows name it the same thing this writer does.
 *   blocked       — null, or a reason this delivery cannot be recorded at all
 *   narrowed      — the narrowed ordered item set, for the caller's copy
 *   candidates    — the sorted subset that could absorb quantity
 *   totalUndelivered — how much the candidates could absorb in total
 *   allocated     — how much landed on real ordered items
 *   over          — how much delivered beyond what was ordered (0 when none)
 *   poRecordIds   — distinct POs the non-over rows drew on
 *   elsewhere     — the orders the rows fill that ship elsewhere (#679), one each
 *   elsewhereOrders — on a plan blocked `ordersElsewhere`, the orders to choose from
 *
 * THE ADDRESS NARROWS ONLY WHERE NO ORDER IS NAMED (#679). `addressRecordId` is where
 * the delivery stands. With `poRecordId` — the packing list's PO, an order the
 * recorder chose, the office's link — the order decides and the address only says
 * whether that order ships elsewhere. Without one, the candidates are the orders
 * shipping to the address or recording none, oldest first as ever; an order shipping
 * elsewhere is offered to the recorder when nothing here can take the material
 * (`asksForOrder`) and is filled by no guess. A delivery on a job with two addresses
 * used to fill the oldest order wherever it shipped.
 *
 * ONE QUANTITY BECOMES SEVERAL ROWS, and that is structural rather than
 * cosmetic. A link field carries no quantity, so a single Delivery Item
 * pointing at two ordered items would contribute its FULL Qty to both ordered items'
 * `Delivered Qty` rollups — a rollup counts the row once per linked parent — and
 * double-count. Splitting 20 into 15 + 5 is what makes the rollup correct.
 *
 * OVER-DELIVERY IS FLAGGED, NEVER REFUSED. The vendor shipped what it shipped,
 * and refusing the entry would mean the delivery is not recorded at all. The
 * excess becomes its OWN row rather than swelling the last allocated row, so the
 * flagged quantity IS the excess and needs no arithmetic to recover, and every
 * unflagged row stays a within-order fact — which is what lets #20 filter on the
 * flag directly.
 *
 * THE OVER ROW ALWAYS NAMES AN ORDERED ITEM (#165), and it attaches to THE END OF THE
 * FILL ORDER: the last ordered item this delivery actually filled, or — when it filled
 * nothing, because every order for the material is already complete — the last
 * ordered item in the same ordering, i.e. the most recent PO's.
 *
 * #162 left it unattached whenever the narrowed set held more than one ordered item, on
 * the grounds that no single order had been over-delivered and a guess written
 * into `Delivered Qty` would be reported as fact. The cost of NOT attaching
 * turned out to be worse than the imprecision it avoided: an unlinked row is in
 * no ordered item's `Delivered Qty`, so it is invisible on the invoice axis, and a
 * delivery delivered in full reads as less delivered than was invoiced. That
 * misreading points at withholding payment, which is the expensive direction to
 * be wrong in. Attaching is imprecise about WHICH order absorbed the surplus;
 * not attaching was wrong about WHETHER the material was delivered.
 *
 * THE TAIL IS TAKEN FROM sortCandidates, NOT FROM A SECOND COMPARATOR. Both
 * branches are positions in the one order this module already fills in, so
 * "most recent" is `sortCandidates(...).at(-1)` rather than a reversed copy of
 * the same rule — one comparator, and the two branches read as one sentence:
 * the last ordered item filled, or the last that would have been. A consequence worth
 * naming: sortCandidates deliberately sorts an UNDATED ordered item last so a data gap
 * cannot take FIFO priority, so the tail picks that ordered item as "most recent". That
 * stays coherent under the same reading — last to be filled, last to be blamed —
 * and it is unreachable while every PO on this base carries a Created Date, which
 * docs/notes/backlog.md records with the date it was measured.
 *
 * NOT DEPENDENT ON ONE PO HOLDING ONE ORDERED ITEM PER MATERIAL. sortCandidates is a
 * total order, so both branches are defined whether a PO carries one ordered item of a
 * material or five — which is the whole reason #162's `narrowed.length === 1`
 * test is gone rather than widened. It also settles the sub-case #162 could only
 * record at PO level: a PO that carries two ordered items of the same material now
 * resolves to an ordered item by fill order, so `Deliveries.PO` is no longer carrying
 * that fact alone.
 *
 * A supplied PO ID still HARD-RESTRICTS the choice, unchanged: both branches
 * draw only from `narrowed`, which selectCandidates has already filtered to that
 * PO, so excess never spills onto another order.
 *
 * THE INVARIANT, and the one new outcome it forces: a plan is either BLOCKED or
 * every row it produces names an ordered item. There is one way to have nothing
 * to attach to — the narrowed set is empty — and #162 wrote a row with no link
 * and blank frozen fields for exactly that.
 *
 * WHERE `blocked` IS ACTUALLY REACHABLE, written out because getting it wrong put
 * a false claim in three files at once. `ordersElsewhere` (#679) IS THE FORM'S, and
 * the form draws the choice it asks for rather than a refusal. The other two are
 * NOT FROM THE ENTRY FORM. With a PO in use
 * the form builds its item options from that PO's OWN ordered items, and both the PO
 * checkbox and the PO input reset the item rows, so a recorder cannot be holding a
 * selection the typed PO does not carry — not even transiently. With no PO the
 * options come from ordered items already filtered by vendor and `countsAsOrdered`, so
 * every offered material has a candidate. The form refuses these combinations by
 * never offering them, which is why it has no branch of its own for either.
 *
 * They are reachable at SUBMIT, which is why the refusal lives in the Server Action.
 * That re-runs this from a fresh read, and a PO can be withdrawn while the form
 * sits open: `countsAsOrdered` then drops its ordered items and the narrowed set
 * empties under a selection that was valid when it was made. A direct call on the
 * action, which needs no form at all, is the other way in. Both end in a refusal
 * carrying the reason rather than an unlinked row — overriding the document the
 * recorder is holding would be worse than asking them to fix it.
 *
 * WHAT THIS DOES NOT DO: re-allocate. The plan is computed once, from one
 * snapshot, and the rows it produces are never revisited. So entering a
 * backdated delivery after a newer one allocates it against whatever is still
 * open at entry time — ORDER OF ENTRY DECIDES, not order of delivery. Accepted
 * rather than solved: re-allocation would mean mutating existing Delivery Items,
 * and there is deliberately no allocation-editing UI. The correction is to
 * delete and re-enter, which is the only correction path anyway.
 *
 * THAT PARAGRAPH NOW HAS ONE EXCEPTION, AND IT WAS WRITTEN WITHOUT SEEING IT.
 * It reasons about BACKDATED ENTRY — a delivery recorded after a newer one —
 * where the plan is imprecise about which order carries a surplus but no stored
 * flag is false. Deleting a delivery is the other half of the same "delete and
 * re-enter" it recommends, and there the flags DO become false: a row can be
 * left claiming an excess on an ordered item that is no longer over-delivered.
 * So #206 mutates existing rows on the delete path — see recomputeOverDelivery
 * — and the exception is narrow on purpose. It redraws the within/over boundary
 * inside ONE ordered item and never revisits which ordered item a delivery
 * attached to, so the FIFO attribution this paragraph is really about is still
 * computed once and never revised.
 */
export function planDelivery({ orderedItems, vendorRecordId, materialRecordId, poRecordId = null, addressRecordId = null, qty }) {
    // #679 — WITH NO ORDER NAMED, THE ADDRESS IS WHAT NARROWS, so a call naming neither has
    // nothing to fill but every order regardless of where it ships — the guess this rule exists
    // to stop. Refused as a fault in the caller rather than planned: the form plans only once an
    // address is chosen, and the action refuses a delivery with none before it plans.
    if (!poRecordId && !addressRecordId) {
        throw new Error("planDelivery: with no order named, the address the delivery stands at decides which orders it fills (#679), and none was given");
    }
    const ordered = selectCandidates({ orderedItems, vendorRecordId, materialRecordId, poRecordId });
    // #679 — A NAMED ORDER IS NEVER NARROWED BY THE ADDRESS: the packing list's PO, a recorder's
    // choice and the office's link (#277) each name one, and the material is that order's
    // wherever it was delivered. With none named, only orders shipping where it was delivered, or
    // recording no address, may take it; the rest are offered to the recorder when nothing here
    // can (`asksForOrder`), and never filled on a guess.
    const elsewhereItems = poRecordId ? [] : ordered.filter((item) => shipsElsewhere(item.deliveryAddressRecordId, addressRecordId));
    const narrowed = poRecordId ? ordered : ordered.filter((item) => !shipsElsewhere(item.deliveryAddressRecordId, addressRecordId));
    const wanted = Number(qty);
    const planned = Number.isFinite(wanted) && wanted > 0;
    // #660 — THE FILL IS `fillOrderedItems`, WHICH AN INVOICE ITEM'S SPREAD POURS TOO. What
    // stays here is what only a delivery has: the narrowing above, the two refusals below and
    // the row shape the action writes.
    const fill = fillOrderedItems({ narrowed, remainingOf: undeliveredQty, qty: planned ? wanted : 0 });
    const { candidates } = fill;
    const totalUndelivered = fill.totalRemaining;

    const empty = (blocked = null) => ({
        rows: [],
        blocked,
        narrowed,
        candidates,
        totalUndelivered,
        allocated: 0,
        over: 0,
        poRecordIds: [],
        elsewhereOrders: blocked === BLOCKED.ordersElsewhere ? ordersOf(elsewhereItems) : [],
        elsewhere: [],
    });

    // A non-positive or non-numeric quantity plans nothing. The caller refuses
    // it with a message first; this is here so the planner has no undefined
    // behavior of its own and the check can pin it. Not `blocked`: there is
    // nothing wrong with the delivery, only with the number typed for it.
    if (!planned) return empty();

    // Nothing to attach to, so nothing is written. Which reason it is depends
    // only on whether the packing list named a PO, and the two are worth
    // separating because they ask the recorder for different things: fix the PO
    // number, or check whether this item was ordered here at all.
    if (ordered.length === 0) {
        return empty(poRecordId ? BLOCKED.poHasNoOrderedItem : BLOCKED.notOrdered);
    }
    // #679 — the recorder says which order, or none, before anything is planned.
    if (asksForOrder(narrowed, elsewhereItems)) return empty(BLOCKED.ordersElsewhere);

    // `narrowed` is non-empty here, so the fill's excess row always names an ordered item.
    const { rows, allocated, over: left } = fill;

    const poRecordIds = [
        ...new Set(rows.filter((r) => !r.over && r.orderedItem).map((r) => r.orderedItem.poRecordId)),
    ];

    return {
        rows,
        blocked: null,
        narrowed,
        candidates,
        totalUndelivered,
        allocated,
        over: left,
        poRecordIds,
        // #679 — the orders this plan fills that ship elsewhere: only ever a named one's.
        elsewhere: deliveredElsewhere(
            rows.map(({ orderedItem }) => ({
                poRecordId: orderedItem.poRecordId,
                poId: orderedItem.poId,
                addressRecordId: orderedItem.deliveryAddressRecordId ?? null,
            })),
            addressRecordId
        ),
        elsewhereOrders: [],
    };
}

// ---------------------------------------------------------------------------
// Copy
//
// Two voices, side by side on purpose, the same arrangement lib/poWithdraw.js
// uses: `preview` addresses the recorder about to act (second person, future),
// `banner` addresses whoever later opens the delivery (third person, past).
// Keeping the pair in one object is the point — a later change to one voice
// cannot quietly leave the other describing the old behavior.
//
// Each builder returns { key, text }. The key is what the checks pin, so a
// reworded message does not fail a test that was never about wording, while
// choosing the WRONG BRANCH still does.
//
// SWEPT IN #166, which is another issue's work reaching into this module on
// purpose. That issue put the same facts on the invoice screens, and the two
// would otherwise have said `arrived` here and `delivered` there for one fact
// whose table is `Deliveries` and whose rollup is `Delivered Qty`. A second name
// makes a reader ask what the difference is, and there is none.
//
// SWEPT AGAIN IN #181, which finished the job on the Airtable side. #166 left the
// field named `Over Delivery` and said renaming it would break a lookup rather
// than fix a word — measured wrong since #167: a rename carries every formula,
// rollup, lookup and view filter with it, because the name is a rendering and the
// field id is the storage. So the field is `Over Delivered` now, a participle like
// `President Signed`, and the only thing the rename could break was a string
// literal in this repo. #181 also retired `outstanding` from this module's copy in
// favor of `undelivered`, for the same one-word-per-fact reason: `Materials` had
// a field of that name holding a DIFFERENT subtraction.

/** #679 — the second sentence of the question a delivery naming no order asks of an item. */
const ORDER_CHOICE_TAIL = "Choose the order it belongs to, or record it without an order.";

function poList(rows) {
    return rows
        .filter((r) => r.orderedItem)
        .map((r) => `${r.orderedItem.poId} ${r.qty}`)
        .join(", ");
}

export const ALLOCATION_COPY = {
    preview: {
        /** More than one order will be drawn on. */
        split: (plan) => ({
            key: "split",
            text:
                `This quantity spans ${plan.poRecordIds.length} purchase orders, so it will be ` +
                `recorded against ${plan.rows.filter((r) => !r.over).length} ordered items: ${poList(plan.rows.filter((r) => !r.over))}.`,
        }),
        /** Excess, recorded against the last order this delivery filled (#165). */
        overAttached: (plan, unit) => {
            const orderedItem = plan.rows.find((r) => r.over)?.orderedItem;
            return {
                key: "over-attached",
                text:
                    `${plan.over}${unit ? " " + unit : ""} more than the ${plan.totalUndelivered} still ` +
                    `undelivered on ${orderedItem?.poId ?? "that order"}. The extra will be recorded ` +
                    `against it and flagged as over-delivered.`,
            };
        },
        /**
         * Nothing left undelivered at all — the fourth state (#162 review). The
         * builder was `overNothingOutstanding` until #181 retired that word here;
         * `fully delivered` is what the message itself says, which is the better
         * name for the branch anyway. Now says
         * WHERE the excess lands (#165): it goes on the most recent order rather
         * than nowhere, and a recorder should be told which one, since the number
         * on that order's `Delivered Qty` will exceed what it asked for.
         */
        overFullyDelivered: (plan, unit) => {
            const orderedItem = plan.rows.find((r) => r.over)?.orderedItem;
            return {
                key: "over-fully-delivered",
                text:
                    `Everything ordered for this item from this vendor on this job is already ` +
                    `delivered, so all ${plan.over}${unit ? " " + unit : ""} will be flagged as over-delivered ` +
                    `and recorded against ${orderedItem?.poId ?? "the most recent order"}. Check the packing ` +
                    `list against the order first.`,
            };
        },
        /**
         * Nothing can be recorded (#165). The first two cases mean there is no ordered
         * item to attach to, and the fix differs, so they are two messages rather than
         * one: the first is a contradiction between the PO number and the item,
         * the second says the item was never ordered here. The third (#679) asks which
         * order it is.
         *
         * THE FIRST TWO ARE CONSUMED BY createDeliveryAction, not rendered as a live
         * preview — the form cannot produce either (see planDelivery on where `blocked`
         * is reachable). The third is the form's question above the choice it asks for,
         * and the action's refusal for a row sent without one. It sits in `preview`
         * rather than `banner` because the voice is right: it addresses the recorder
         * who is acting, about something that will not be recorded as it stands, not a
         * later viewer reading history.
         */
        blocked: (plan, { poId = null, label = "", jobCode = "", addressLabel = "" } = {}) => {
            if (plan.blocked === BLOCKED.poHasNoOrderedItem) {
                return {
                    key: "blocked-po-has-no-ordered-item",
                    text:
                        `${poId ?? "That purchase order"} does not include ${label || "this item"}. ` +
                        `Check the number on the packing list, or clear it to record the delivery ` +
                        `against this job's other orders.`,
                };
            }
            // #679 — THE FORM'S QUESTION AND THE ACTION'S REFUSAL ALIKE, Soo's words. The first
            // sentence has two cases, since with an order here delivered in full "no order ships"
            // would be false; the second is the same choice either way.
            if (plan.blocked === BLOCKED.ordersElsewhere) {
                const job = jobCode || "this job";
                const item = label || "this item";
                const address = addressLabel || "that address";
                return plan.narrowed.length === 0
                    ? {
                          key: "blocked-orders-elsewhere",
                          text: `No order on ${job} ships ${item} to ${address}. ${ORDER_CHOICE_TAIL}`,
                      }
                    : {
                          key: "blocked-delivered-here",
                          text: `The orders on ${job} for ${item} at ${address} are already delivered in full. ${ORDER_CHOICE_TAIL}`,
                      };
            }
            return {
                key: "blocked-not-ordered",
                text:
                    `Nothing on this job orders ${label || "this item"} from this vendor, so there is ` +
                    `no order to record it against.`,
            };
        },
        /**
         * #679 — the choice's last option: the item is recorded with no order, its material the
         * one the row picked, for the office to link (#277).
         */
        noneOfThese: "None of these, record it without an order",
        /**
         * #679 — an item on a delivery whose address is not chosen yet, where no PO is named: the
         * address decides which orders it fills, so there is nothing to show until it is picked.
         */
        noAddress: "Pick where the material was delivered to see which order it goes to.",
        /**
         * #679 — the order the recorder chose cannot absorb it all. #165's `over-po-narrowed`
         * with the recorder's choice in place of the packing list as the reason it stays there.
         */
        overOrderChosen: (plan, unit, poId) => ({
            key: "over-order-chosen",
            text:
                `${poId} has ${plan.totalUndelivered}${unit ? " " + unit : ""} still undelivered, less than ` +
                `the ${plan.allocated + plan.over} on this packing list. Because you chose ${poId}, the extra ` +
                `is recorded against it and flagged rather than allocated to another order.`,
        }),
        /**
         * The packing list named a PO and that PO cannot absorb it all. Said
         * separately because the reason it does not spill onto another order is
         * the DOCUMENT, and a recorder holding that document should be told so
         * rather than left to wonder why a later order was not used.
         */
        overPoNarrowed: (plan, unit, poId) => ({
            key: "over-po-narrowed",
            text:
                `${poId} has ${plan.totalUndelivered}${unit ? " " + unit : ""} still undelivered, less than ` +
                `the ${plan.allocated + plan.over} on this packing list. Because the packing list names ` +
                `${poId}, the extra is recorded against it and flagged rather than allocated to another order.`,
        }),
    },
    banner: {
        split: (rows) => ({
            key: "split",
            text: `Recorded across ${
                new Set(rows.filter((r) => !r.over && r.poId).map((r) => r.poId)).size
            } purchase orders.`,
        }),
        // `label` is the item name, supplied only when the delivery holds more
        // than one item — see describeDelivery on why it is conditional.
        overAttached: (qty, unit, poId, label = null) => ({
            key: "over-attached",
            text:
                `Over-delivered — ${qty}${unit ? " " + unit : ""}${label ? " of " + label : ""} ` +
                `delivered beyond what ${poId} ordered.`,
        }),
        /**
         * KEPT AFTER #165, although the planner no longer produces an unattached
         * row. This reads STORED rows, and a stored row is not ours to guarantee:
         * a `PO Item` link removed by hand in Airtable would otherwise render as
         * an attached over-delivery naming no order, or as nothing at all. Showing
         * the unexpected state beats swallowing it — the same call #19's status
         * tag makes for an option nobody registered. Measured at the time of
         * #165: 0 stored rows lack the link.
         */
        overUnattached: (qty, unit, label = null) => ({
            key: "over-unattached",
            text:
                `Over-delivered — ${qty}${unit ? " " + unit : ""}${label ? " of " + label : ""} delivered ` +
                `beyond what was ordered, and could not be attributed to one order.`,
        }),
    },
    /**
     * The delivery detail's own table, since its rows fold (#238).
     *
     * HOW MUCH OF A FOLDED ROW FELL BEYOND THE ORDER. It replaces the
     * `Over-delivered` tag that used to sit in the `Order` cell, which the fold
     * made false: a folded row holds the within piece and the excess together, so
     * a tag on it says the whole quantity was excess. The figure says which part,
     * which is what the tag could not.
     *
     * `(over)` IS THIS BASE'S OWN WORD AND IS NOT COINED HERE — `/pos/[poId]`
     * writes `13 (over)` in its `Delivered` column for the same fact one frame up.
     * The quantity is what the fold adds to it.
     *
     * NO UNIT, because the total it follows carries one and the two are the same
     * by construction: a folded row's members share a `Material`, whose natural
     * key includes the Unit. `15 EA (5 over)` rather than `15 EA (5 EA over)`.
     */
    table: {
        overPortion: (qty) => ({ key: "over-portion", text: `(${qty} over)` }),
    },
};

/**
 * The preview messages for one plan, in the order they should be shown.
 *
 * All the branching lives here so neither the form nor the detail page decides
 * which case it is looking at. Returns [] for a plan that allocates cleanly onto
 * one order — silence is right there, because nothing happened that the recorder
 * did not already type.
 */
export function describePlan(plan, { unit = "", poId = null, chosenPoId = null, label = "", jobCode = "", addressLabel = "" } = {}) {
    // A blocked plan writes nothing, so nothing else it might say is true. One
    // message, and it is the reason (#165).
    if (plan.blocked) return [ALLOCATION_COPY.preview.blocked(plan, { poId, label, jobCode, addressLabel })];

    const messages = [];
    if (plan.poRecordIds.length > 1) messages.push(ALLOCATION_COPY.preview.split(plan));

    if (plan.over > 0) {
        if (poId) {
            messages.push(ALLOCATION_COPY.preview.overPoNarrowed(plan, unit, poId));
        } else if (chosenPoId) {
            // #679 — an order the recorder chose holds the excess as a packing list's does.
            messages.push(ALLOCATION_COPY.preview.overOrderChosen(plan, unit, chosenPoId));
        } else if (plan.candidates.length === 0) {
            messages.push(ALLOCATION_COPY.preview.overFullyDelivered(plan, unit));
        } else {
            // The only remaining case: the excess attaches to the last ordered item
            // filled. There is no unattached branch any more (#165) — every over
            // row names an ordered item, or the plan was blocked above.
            messages.push(ALLOCATION_COPY.preview.overAttached(plan, unit));
        }
    }

    return messages;
}

// ---------------------------------------------------------------------------
// The item dropdown
//
// These two live HERE rather than in lib/deliveryAllocation.server.js, where they
// started, and the reason is a bug this move fixes: the entry form is a Client
// Component, and importing anything from deliveryAllocation.server.js pulls
// lib/airtable/client.js into the browser bundle, where it throws
// `Missing AIRTABLE_TEST_API_KEY` at module load. Importing a module EXECUTES it —
// "the readers are never called on this side" is not a defense, and no amount of
// tree-shaking removes a dependency whose evaluation throws.
//
// So the boundary is not "which functions does the client call" but "which
// modules does the client import". Everything the form needs has to be reachable
// without touching lib/airtable/, which is exactly what this module already
// guarantees. They belong here on their own merits too: what the dropdown offers
// is the other half of the allocation decision, and this module's line in
// `docs/notes/deliveries-and-invoices.md` names the two side by side.

/**
 * The item dropdown for one vendor: every material that vendor supplied to these
 * ordered items, with how much of it is still undelivered.
 *
 * DELIBERATELY WIDER THAN THE ALLOCATION CANDIDATE SET. It lists a material whose
 * orders are already fully delivered, with `undelivered: 0`, instead of dropping
 * it. Narrowing to undelivered-only would make that item VANISH, and the recorder
 * would then land on the "not in the dropdown" message — which says the item may
 * never have been ordered here. That would be false: it was ordered, the app
 * knows it, and it is merely satisfied. Showing it lets the screen say the true
 * thing and flag the entry as over-delivery, which is what "over-delivery is
 * flagged, not blocked" requires.
 *
 * Withdrawn ordered items ARE excluded, by the same `countsAsOrdered` judgment
 * allocation applies, so an item ordered only on a canceled PO does not appear.
 * The caller filters by Job first; this only narrows by vendor.
 */
export function buildItemOptions(orderedItems, vendorRecordId) {
    const byMaterial = new Map();

    for (const orderedItem of orderedItems || []) {
        if (orderedItem.vendorRecordId !== vendorRecordId) continue;
        if (!countsAsOrdered({ orderedQty: orderedItem.orderedQty })) continue;

        const undelivered = Math.max(0, undeliveredQty(orderedItem));
        const existing = byMaterial.get(orderedItem.materialRecordId);
        if (existing) {
            existing.ordered += orderedItem.qty || 0;
            existing.delivered += orderedItem.deliveredQty || 0;
            existing.undelivered += undelivered;
            existing.orderedItemCount += 1;
        } else {
            byMaterial.set(orderedItem.materialRecordId, {
                materialRecordId: orderedItem.materialRecordId,
                // First ordered item's spelling wins the label, the same
                // first-seen rule Materials itself uses for `Item Name` (#18).
                itemName: orderedItem.itemName,
                size: orderedItem.size,
                maker: orderedItem.maker,
                unit: orderedItem.unit,
                ordered: orderedItem.qty || 0,
                delivered: orderedItem.deliveredQty || 0,
                undelivered,
                orderedItemCount: 1,
            });
        }
    }

    return [...byMaterial.values()].sort((a, b) =>
        itemLabel(a).localeCompare(itemLabel(b))
    );
}

/** A label for one item option — `Pipe 2" (EA)`, `Pipe 2", Kitz (EA)` — blanks omitted. */
export function itemOptionLabel(option) {
    return [itemLabel(option), option.unit ? `(${option.unit})` : ""].filter(Boolean).join(" ");
}

/**
 * The options one entry row may offer: everything except what ANOTHER row has
 * already claimed.
 *
 * Same rule as the invoice form's per-item PO Item dropdown (#91) and for the
 * same reason — an item already on the delivery is not a second thing to add, so
 * offering it invites a duplicate that says nothing new. Here it does one more
 * job: quantities for one material are summed before allocation runs, so two rows
 * of it would collapse into one plan and the second row's preview would have
 * nothing of its own to show. Better not to offer the choice.
 *
 * THIS ROW'S OWN SELECTION IS ALWAYS KEPT, whatever the other rows hold. Dropping
 * it would leave a `<select>` whose value matches no option, which renders blank
 * and silently loses what the recorder picked.
 *
 * Pure, and here rather than inline in the form, so the offline tier can pin it —
 * a rule about what a control may offer is still a rule.
 */
export function availableItemOptions(options, rows, index) {
    const claimedElsewhere = new Set(
        (rows || [])
            .filter((_, i) => i !== index)
            .map((r) => r.materialRecordId)
            .filter(Boolean)
    );
    const own = (rows || [])[index]?.materialRecordId ?? null;
    return (options || []).filter(
        (o) => o.materialRecordId === own || !claimedElsewhere.has(o.materialRecordId)
    );
}

// ---------------------------------------------------------------------------
// Reading a recorded delivery back
//
// A delivery holds one row per ALLOCATED SLICE, so the rows are two things at
// once: several items, and several orders per item. Every surface that shows a
// delivery has to collapse that back into items, so the collapse is one function
// here rather than one per screen.

/**
 * The stored rows grouped into the items a person entered, in entry order.
 *
 * Keyed on `materialRecordId` when present — the item axis identity, not the
 * printed name — and on the frozen name/size/unit otherwise, so an
 * unattributable over-delivery row still groups with its own item. Entry order
 * is first-appearance order, which is `Delivery Item ID` order, which is the
 * order the recorder listed them.
 *
 * `qty` sums every slice, so an item split across three orders reads as the one
 * quantity delivered. `over` is true when ANY of its slices was flagged,
 * because the question a reader is asking is "was more of this delivered than we
 * ordered", not "which slice carried the excess".
 */
export function groupRowsByItem(rows) {
    const byItem = new Map();

    for (const row of rows || []) {
        const key =
            row.materialRecordId ||
            [row.itemName || "", row.size || "", row.maker || "", row.unit || ""].join("::");
        const existing = byItem.get(key);
        if (existing) {
            existing.qty += row.qty || 0;
            existing.over = existing.over || Boolean(row.over);
            existing.rowCount += 1;
            if (row.poId) existing.poIds.add(row.poId);
        } else {
            byItem.set(key, {
                key,
                materialRecordId: row.materialRecordId ?? null,
                itemName: row.itemName || "",
                size: row.size || "",
                maker: row.maker || "",
                unit: row.unit || "",
                qty: row.qty || 0,
                over: Boolean(row.over),
                rowCount: 1,
                poIds: new Set(row.poId ? [row.poId] : []),
            });
        }
    }

    return [...byItem.values()];
}

/**
 * The stored rows grouped into one row per ITEM AND ORDER, for the delivery
 * detail's own table (#238).
 *
 * A DIFFERENT KEY FROM `groupRowsByItem`'s, AND THE TABLE'S `Order` COLUMN IS WHY.
 * That function answers "what was delivered", for a headline and a list row that name no
 * order, so `Material` alone is the identity and an item spanning three orders is
 * one line. This table has an order per row, so a group folded on the material
 * alone would have no single value for that cell — the situation #167 met on the
 * invoice's items table, where the `PO` column had to go instead. Here the column
 * is the point of the table, so the ORDER joins the key rather than the column
 * leaving. The two are one question at two scopes, which is why they live side by
 * side rather than one calling the other.
 *
 * KEYED ON RECORD IDS, never on the printed `HYE-PO-…`: the material is #18's item
 * axis and the order is a record, so two orders cannot merge on a shared label. A
 * row missing either link is ITS OWN GROUP, keyed on its own record id — the rule
 * `lib/invoiceItemFold.js` follows, and for its reason: falling back to matching
 * names would merge rows that were never one, and here it would also merge them
 * under an `Order` cell that has nothing to say. An over-delivery row whose
 * `PO Item` link was removed by hand is the reachable case, and it renders alone.
 *
 * `qty` sums every member, `overQty` only the flagged ones — so a folded row can
 * state what was delivered against that order AND how much of it fell beyond, which is
 * the split the tag it replaces could not carry. Both are quantities of one Unit
 * by construction: the members share a `Material`, whose natural key includes it.
 *
 * `overRowIds` IS WRITTEN FOR A READER THAT DOES NOT EXIST YET, and that is
 * deliberate rather than an oversight — the shape #182 would otherwise sweep. The
 * correction affordance #167 offers is NOT in this table: it is built from the raw
 * rows and rendered in its own block under the banner, one per flagged row, so
 * folding the table reaches nothing it needs. What this field is for is the move
 * that puts the button on the row it corrects, and it is a LIST because a singular
 * would be wrong: `recomputeOverDelivery` flags every row after the ordered
 * quantity is filled, so one delivery can hold two flagged rows against one ordered
 * item — 6, 6, 6 against an order of 10 leaves a split remainder and a wholly
 * flagged row, which `offline/delivery-allocation.mjs` produces with that function
 * rather than asserting by hand. Today's base has at most one; the code does not.
 */
export function groupRowsByItemAndOrder(rows) {
    const byKey = new Map();

    for (const row of rows || []) {
        const key =
            row.materialRecordId && row.poRecordId
                ? `mat::${row.materialRecordId}::po::${row.poRecordId}`
                : `row::${row.id}`;
        const existing = byKey.get(key);

        if (existing) {
            existing.qty += row.qty || 0;
            if (row.over) {
                existing.overQty += row.qty || 0;
                existing.overRowIds.push(row.id);
            }
            existing.rowIds.push(row.id);
        } else {
            byKey.set(key, {
                key,
                materialRecordId: row.materialRecordId ?? null,
                itemName: row.itemName || "",
                size: row.size || "",
                maker: row.maker || "",
                unit: row.unit || "",
                poRecordId: row.poRecordId ?? null,
                poId: row.poId ?? null,
                // #699 — on an item of a GC-furnished delivery, the GC's number it was recorded with.
                // Such an item names no order, so it is never folded with another.
                gcMaterialCode: row.gcMaterialCode || "",
                qty: row.qty || 0,
                overQty: row.over ? row.qty || 0 : 0,
                rowIds: [row.id],
                overRowIds: row.over ? [row.id] : [],
            });
        }
    }

    return [...byKey.values()];
}

/**
 * A one-line summary of a delivery for a list: the first item in full, then how
 * many more there are.
 *
 * `extraCount` is deliberately a COUNT rather than more names. A list row has one
 * line of space, and the useful thing there is "there is more here than you can
 * see" — the detail page is where the rest belongs. Callers must render it as its
 * own tag, not appended to the label, or `+2` reads as part of the item name.
 *
 * Returns `null` for a delivery with no rows, which is not a state the app can
 * create (allocation always produces at least one row) but is what a caller sees
 * if the rows have not been fetched.
 */
export function summarizeDelivery(rows) {
    const items = groupRowsByItem(rows);
    if (items.length === 0) return null;

    const [first] = items;
    return {
        first: {
            label: itemLabel(first),
            qty: first.qty,
            unit: first.unit,
        },
        extraCount: items.length - 1,
        itemCount: items.length,
        // Any item over-delivered flags the whole delivery, so a list can carry
        // the same tag the detail page does without re-deriving the condition.
        hasOverDelivery: items.some((i) => i.over),
    };
}

/**
 * The banner messages for a delivery that already exists, from its stored rows.
 *
 * Takes rows as READ BACK from Airtable — `{ qty, over, poId, unit }` — not the
 * plan, because by the time anyone opens the page the plan is gone and the rows
 * are the record. That is also why this cannot share a code path with
 * describePlan: same decisions, different tense, different input.
 */
export function describeDelivery(rows) {
    const messages = [];
    const list = rows || [];
    const orders = new Set(list.filter((r) => !r.over && r.poId).map((r) => r.poId));
    if (orders.size > 1) messages.push(ALLOCATION_COPY.banner.split(list));

    // ONE MESSAGE PER OVER-DELIVERED ITEM, not per flagged row, and it names the
    // item once a delivery holds more than one. With a single item the name is
    // already the headline and repeating it in the banner is noise; with several,
    // "3 EA delivered beyond what was ordered" does not say beyond what.
    const items = groupRowsByItem(list);
    const nameIt = items.length > 1;
    for (const item of items.filter((i) => i.over)) {
        const overRows = list.filter((r) => r.over && sameItem(r, item));
        const overQty = overRows.reduce((sum, r) => sum + (r.qty || 0), 0);
        // Attached only if every flagged slice of this item names one order —
        // otherwise the honest statement is the unattached one.
        const poIds = new Set(overRows.map((r) => r.poId).filter(Boolean));
        const label = nameIt ? itemLabel(item) : null;
        messages.push(
            poIds.size === 1 && overRows.every((r) => r.poId)
                ? ALLOCATION_COPY.banner.overAttached(overQty, item.unit, [...poIds][0], label)
                : ALLOCATION_COPY.banner.overUnattached(overQty, item.unit, label)
        );
    }

    return messages;
}

/** Does a stored row belong to this grouped item? Same key rule as groupRowsByItem. */
function sameItem(row, item) {
    if (item.materialRecordId) return row.materialRecordId === item.materialRecordId;
    return (
        (row.itemName || "") === item.itemName &&
        (row.size || "") === item.size &&
        (row.maker || "") === item.maker &&
        (row.unit || "") === item.unit
    );
}
