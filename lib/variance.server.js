// The reads and writes of an invoice's variances (#648): judging them again after a write that
// can move them, accepting one, and since #672 taking one up with the vendor, asking the site for
// a retroactive request and that ask declined, and since #666 an Admin taking an acceptance back. The judgments and every word are `lib/variance.js`'s
// and `lib/varianceWait.js`'s; this is the half that reaches Airtable, which is why it is a pair
// (#184).
//
// ONE PLACE JUDGES A STORED INVOICE'S VARIANCES AGAIN, AND IT ENDS THE ACCEPTANCES IT HAS TO.
// `updateInvoiceAction` and an overage correction's split each recomputed both item flags inline
// until here — `lib/overage.server.js:recomputeInvoiceItemVariance` and a loop in the action —
// and an acceptance resting on figures either write moves has to end in the same pass, or the
// cache says `accepted` about a figure nobody accepted. So both call `judgeInvoiceAgain` — the
// split a retroactive request's since #674 — and
// `offline/variance-acceptance.mjs` holds that nothing else writes a flag on a stored row.
// `createInvoiceAction` still sets the flags on the rows it has just made, which no acceptance
// can stand on yet.
//
// WHAT IT READS, AND WHY IT IS LESS THAN THE TWO LOOPS READ. The invoice once, fresh — its
// `Calculated Total` is the rollup the items' edits have just moved, and its `Invoice Items` and
// `Invoice Variance Log` links are the two levels below; the items by those ids; each distinct ordered
// item once by `find`, which carries its `Qty`, `Unit Price` and `Invoiced Qty` together
// (`recordToPOItem`, #235) — the loops read the same record twice per item, once for the price
// and once for the rollup; and the log only when a cache says something is accepted. A `find`
// rather than a batched read for the ordered items because `Invoiced Qty` is a rollup the edit
// has just moved, and `getInvoicedQtyForPOItem`'s freshness was measured through `find`.
//
// AND SINCE #672 THE LOG ALSO WHERE A FLAG CLEARS, OR AN ASK'S CACHE STANDS ON A CLEARED ONE. A
// variance taken up with the vendor, or asked of the site, ends in a `Cleared` row when nothing is
// left of it, and only the log says whether a mark stands; an ask says so on its item. So an edit
// leaving every flag where it was reads what it did, and one clearing a flag on an invoice with no
// rows reads nothing more either.
//
// `Invoice Items."Site Asked At"` HAS ONE WRITER, `writeSiteAsk`, AND IT WRITES THE ROW THE CACHE
// COPIES. The cache follows the item's latest `Site asked` row: set to that row's moment when the
// office asks, emptied by the `Declined` or `Cleared` row that ends the ask. Two writers of the pair
// would let one move without the other, and the strip, which reads the cache alone, would list an
// item the log says nobody is waiting on.
//
// UNOBSERVED: a `Site asked` or `Declined` row whose cache write then fails is taken back out, but
// a delete that fails too leaves the row standing with the cache where it was — the strip and the
// invoice's page would then disagree about the ask until the next ask, decline or clearing writes
// it again. The server log names the row.
//
// UNOBSERVED (#666): an `Acceptance undone` row whose cache write then fails stays, an ending's
// shape, so until the reader presses `Reopen` again or an edit judges the invoice — either clears
// the cache with no second row — the badge reads accepted while the line under it names nobody.
// And two presses of `Reopen` at once can each find the acceptance standing and each write a row,
// as two presses of `Accept` can each write one: no lock is taken, because minting the row's ID
// takes the invoice's own and two locks are never nested.

import { getInvoiceById, getInvoiceByRecordId, updateInvoice } from "./airtable/invoices";
import { getInvoiceItemsByRecordIds, updateInvoiceItem } from "./airtable/invoiceItems";
import { getPOItemByRecordId } from "./airtable/poItems";
import { createInvoiceVarianceLogEntry, destroyInvoiceVarianceLogEntries, getInvoiceVarianceLogEntries } from "./airtable/invoiceVarianceLog";
import {
    ACCEPTANCE_EVENTS,
    ITEM_VARIANCE_KINDS,
    VARIANCE_EVENTS,
    VARIANCE_KINDS,
    acceptanceAfter,
    acceptedFieldOf,
    checkPriceVariance,
    checkQuantityVariance,
    checkTotalsDiffer,
    isAcceptableKind,
    latestVarianceEntry,
    varianceFigures,
    varianceState,
} from "./variance";
import { VENDOR_KINDS, latestSiteEntry, vendorMark } from "./varianceWait";


/** Each distinct ordered item the rows name, by `find`, keyed by record id. */
async function orderedItemsOf(items) {
    const ids = [...new Set(items.map((it) => it.poItem?.[0]).filter(Boolean))];
    const rows = await Promise.all(ids.map((id) => getPOItemByRecordId(id)));
    return new Map(rows.map((row) => [row.id, row]));
}

/**
 * Both item flags, judged as `createInvoiceAction` judges them. An item whose ordered item does
 * not resolve — a link a hand edit emptied — has nothing to be compared against, so both clear.
 */
function itemFlags(item, orderedItem) {
    if (!orderedItem) return { hasPriceVariance: false, hasQuantityVariance: false };
    return {
        hasPriceVariance: checkPriceVariance(item.unitPrice, orderedItem.unitPrice),
        hasQuantityVariance: checkQuantityVariance(orderedItem.invoicedQty || 0, orderedItem.qty),
    };
}

/**
 * The acceptances on one row that end, given the flags the row now carries: each kind whose
 * cache says accepted, and what it becomes — a `Reopened` or `Cleared` row to write, or, where
 * the log's latest row already ends it (a write that failed after its row and before its cache),
 * the cache alone to clear.
 */
function endings({ row, flags, kinds, entries, itemRecordId, figuresOf }) {
    const out = [];
    for (const kind of kinds) {
        if (!row[acceptedFieldOf(kind)]) continue;
        const latest = latestVarianceEntry(entries, kind, itemRecordId, ACCEPTANCE_EVENTS);
        const figures = figuresOf(kind);
        if (latest && latest.event !== VARIANCE_EVENTS.accepted) {
            out.push({ kind, event: null, figures });
            continue;
        }
        const accepted = latest ? { vendor: latest.vendorFigure, ours: latest.ourFigure } : null;
        const stands = varianceState({ ...row, ...flags }, kind) !== null;
        const event = acceptanceAfter({ stands, accepted, figures });
        if (event) out.push({ kind, event, figures });
    }
    return out;
}

/**
 * Judge a stored invoice's variances again, after a write that can move them (#623, #648): both
 * flags on its items — every item, or `itemRecordIds` alone — then `Totals Differ` unless
 * `totals` is false, writing what moved; then every acceptance whose figures moved ends, a
 * `Reopened` or `Cleared` row written before its cache is cleared, so a failure between the two
 * leaves the log saying so and the next judgment clears the cache without a second row. No
 * acceptance stands on the totals since #673: a reason for them is the edit's own write
 * (`lib/invoiceTotals.js`), made before this runs, and `Totals Differ` is what the invoice's
 * page asks before it states that reason.
 *
 * #672 — AND WHAT WAITS ON A VARIANCE THAT IS GONE ENDS WITH IT: a vendor mark, and an ask of the
 * site, each in the one `Cleared` row its kind takes in this pass, the ask's cache emptied with it.
 * That is how a corrected invoice entered over the same invoice ends a mark, and how a retroactive
 * request's order, holding what was billed, ends an ask.
 *
 * `totals: false` IS THE SPLIT'S. A retroactive request's order moves quantity between two items at one
 * price, so the invoice's sum does not move; reading `Calculated Total` straight after the new
 * item is created would read a rollup mid-flight, which the split never did before this either.
 *
 * `recordedByUserId` is the person whose write this follows, or null where none did — an
 * retroactive request's order is generated by an approval, with no reader in hand.
 */
export async function judgeInvoiceAgain({ invoiceRecordId, itemRecordIds, totals = true, recordedByUserId = null }) {
    const invoice = await getInvoiceByRecordId(invoiceRecordId);
    const ids = itemRecordIds ? itemRecordIds.filter((id) => invoice.invoiceItems.includes(id)) : invoice.invoiceItems;
    const items = await getInvoiceItemsByRecordIds(ids);
    const ordered = await orderedItemsOf(items);

    const itemFlagsById = new Map();
    for (const item of items) {
        const flags = itemFlags(item, ordered.get(item.poItem?.[0]));
        itemFlagsById.set(item.id, flags);
        if (item.hasPriceVariance !== flags.hasPriceVariance || item.hasQuantityVariance !== flags.hasQuantityVariance) {
            // Both, always — the join #623 split coming back would be one flag written on
            // `price || quantity` (`offline/variance-copy.mjs`).
            await updateInvoiceItem(item.id, {
                hasPriceVariance: flags.hasPriceVariance,
                hasQuantityVariance: flags.hasQuantityVariance,
            });
        }
    }

    if (totals) {
        const totalsDiffer = checkTotalsDiffer(invoice.invoiceTotal, invoice.calculatedTotal || 0);
        if (invoice.totalsDiffer !== totalsDiffer) await updateInvoice(invoice.id, { totalsDiffer });
    }

    // The log, only where something on it can end: a cache saying accepted, an ask whose
    // variance is gone, or a flag this pass cleared on an invoice that has rows (#672).
    const anyAccepted = items.some((it) =>
        ITEM_VARIANCE_KINDS.some((kind) => acceptedFieldOf(kind) && it[acceptedFieldOf(kind)])
    );
    const gone = (item, kind) => varianceState({ ...item, ...itemFlagsById.get(item.id) }, kind) === null;
    const askEnds = items.some((it) => it.siteAskedAt && gone(it, "quantity"));
    const flagCleared = items.some((it) => VENDOR_KINDS.some((kind) => varianceState(it, kind) !== null && gone(it, kind)));
    const hasRows = (invoice.invoiceVarianceLog || []).length > 0;
    if (!anyAccepted && !askEnds && !(flagCleared && hasRows)) return { ended: [] };
    const entries = await getInvoiceVarianceLogEntries(invoice.invoiceVarianceLog);

    const ended = [];
    for (const item of items) {
        const orderedItem = ordered.get(item.poItem?.[0]);
        const figuresOf = (kind) => varianceFigures(kind, { item, orderedItem });
        const found = endings({
            row: item,
            flags: itemFlagsById.get(item.id),
            kinds: ITEM_VARIANCE_KINDS.filter((kind) => acceptedFieldOf(kind)),
            entries,
            itemRecordId: item.id,
            figuresOf,
        });
        const clearedKinds = new Set();
        for (const end of found) {
            await recordEnding({ invoice, itemRecordId: item.id, end, recordedByUserId });
            await updateInvoiceItem(item.id, { [acceptedFieldOf(end.kind)]: false });
            if (end.event === VARIANCE_EVENTS.cleared) clearedKinds.add(end.kind);
            ended.push({ itemRecordId: item.id, ...end });
        }
        // #672 — the ask, its row and its cache in one write, where its variance is gone. Its
        // `Cleared` row ends a quantity vendor mark too, so it is the kind's one row; none where
        // the log already ended the ask and nothing else stands, which leaves the cache alone to empty.
        if (item.siteAskedAt && gone(item, "quantity")) {
            const asked = latestSiteEntry(entries, item.id)?.event === VARIANCE_EVENTS.siteAsked;
            const marked = vendorMark(entries, "quantity", item.id) !== null;
            await writeSiteAsk({
                invoice,
                item,
                orderedItem,
                event: VARIANCE_EVENTS.cleared,
                writeRow: asked || marked,
                recordedByUserId,
            });
            clearedKinds.add("quantity");
            ended.push({ itemRecordId: item.id, kind: "quantity", event: asked || marked ? VARIANCE_EVENTS.cleared : null });
        }
        // A vendor mark on a variance that is gone, which no row above has ended.
        for (const kind of VENDOR_KINDS) {
            if (clearedKinds.has(kind) || !gone(item, kind) || !vendorMark(entries, kind, item.id)) continue;
            const end = { kind, event: VARIANCE_EVENTS.cleared, figures: figuresOf(kind) };
            await recordEnding({ invoice, itemRecordId: item.id, end, recordedByUserId });
            ended.push({ itemRecordId: item.id, ...end });
        }
    }
    return { ended };
}

/**
 * The `Reopened`, `Cleared` or, since #666, `Acceptance undone` row an ending writes; none where
 * the log already says it ended.
 */
async function recordEnding({ invoice, itemRecordId, end, recordedByUserId }) {
    if (!end.event) return;
    await createInvoiceVarianceLogEntry({
        invoiceRecordId: invoice.id,
        invoiceId: invoice.invoiceId,
        invoiceItemRecordId: itemRecordId,
        variance: VARIANCE_KINDS[end.kind],
        event: end.event,
        vendorFigure: end.figures.vendor,
        ourFigure: end.figures.ours,
        recordedByUserId,
    });
}

/**
 * What the log says of invoice items an edit is about to take off their invoice (#660). The edit
 * screen splits an item by PO (#665), and an order's part set to nothing, or poured to nothing by a
 * new quantity, removes the invoice item that charged it. The invoice stands, so its record of what was decided about that
 * item stands with it — the item's rows are kept, which is not `deleteInvoiceAction`'s case, where
 * the invoice goes too — and each kind still running on the item ends: where an acceptance's latest
 * row is `Accepted`, `Reopened` or, since #666, `Acceptance undone` — open again, as a `Reopened`
 * variance is — a vendor mark stands or, since #672, an ask's latest row is
 * `Site asked`, one `Cleared` row for the kind, carrying the item's two figures as they
 * stand, by the person whose edit it is, at this moment. Written BEFORE the item goes, so each row
 * names it until then; after, its `Invoice Item` link reads empty and its `Invoice` link, its kind,
 * figures, person and moment are what is left. A kind the log never mentioned writes nothing, as a
 * variance nobody accepted writes nothing when an edit clears it. Reads the log once, and only
 * where the invoice has one.
 *
 * `items` are the invoice items going, as `lib/airtable/invoiceItems.js` maps them;
 * `orderedItemById` the ordered items they name, for the figures.
 */
export async function recordInvoiceItemsRemoved({ invoice, items, orderedItemById, recordedByUserId = null }) {
    if ((items || []).length === 0 || (invoice.invoiceVarianceLog || []).length === 0) return { cleared: 0 };
    const entries = await getInvoiceVarianceLogEntries(invoice.invoiceVarianceLog);
    let cleared = 0;
    for (const item of items) {
        for (const kind of ITEM_VARIANCE_KINDS) {
            const acceptance = latestVarianceEntry(entries, kind, item.id, ACCEPTANCE_EVENTS)?.event;
            const running =
                acceptance === VARIANCE_EVENTS.accepted ||
                acceptance === VARIANCE_EVENTS.reopened ||
                acceptance === VARIANCE_EVENTS.undone ||
                vendorMark(entries, kind, item.id) !== null ||
                (kind === "quantity" && latestSiteEntry(entries, item.id)?.event === VARIANCE_EVENTS.siteAsked);
            if (!running) continue;
            const figures = varianceFigures(kind, { item, orderedItem: orderedItemById?.get(item.poItem?.[0]) ?? null });
            await recordEnding({
                invoice,
                itemRecordId: item.id,
                end: { kind, event: VARIANCE_EVENTS.cleared, figures },
                recordedByUserId,
            });
            cleared++;
        }
    }
    return { cleared };
}

/**
 * Accept one kind of variance on an invoice (#648): on each of `itemRecordIds` whose variance of
 * that kind is open — a folded row's members, one row for each, all with the one reason. Each gets its `Accepted` row, holding the two figures it
 * stands on now, and then its cache; a cache that fails to write takes its row back out, so the
 * log never says accepted where the screen does not. A price variance taken up with the vendor
 * is accepted the same way, and the `Accepted` row ends the mark (#672).
 *
 * Answers `{ stale: true }` when there is nothing open of that kind to accept — the page was
 * drawn before an edit, or another press, moved it — and `{ accepted: n }` otherwise. A kind an
 * Admin may not accept — a quantity variance, since #672 — throws: the action refuses it first. A
 * totals difference is not a kind at all since #673, which settles it as the invoice is entered.
 */
export async function acceptVariance({ invoiceId, kind, itemRecordIds, reason, recordedByUserId }) {
    if (!isAcceptableKind(kind)) throw new Error(`acceptVariance: "${kind}" is not a kind an Admin accepts`);
    const invoice = await getInvoiceById(invoiceId);
    if (!invoice) return { stale: true };

    // Only the invoice's own items, whatever the form sent: an id from another invoice is
    // ignored rather than written, the edit action's own rule for its rows.
    const own = (itemRecordIds || []).filter((id) => invoice.invoiceItems.includes(id));
    const items = (await getInvoiceItemsByRecordIds(own)).filter((it) => varianceState(it, kind) === "open");
    if (items.length === 0) return { stale: true };
    const ordered = await orderedItemsOf(items);
    const targets = items.map((item) => ({
        itemRecordId: item.id,
        figures: varianceFigures(kind, { item, orderedItem: ordered.get(item.poItem?.[0]) }),
    }));

    for (const target of targets) {
        const entry = await createInvoiceVarianceLogEntry({
            invoiceRecordId: invoice.id,
            invoiceId: invoice.invoiceId,
            invoiceItemRecordId: target.itemRecordId,
            variance: VARIANCE_KINDS[kind],
            event: VARIANCE_EVENTS.accepted,
            reason,
            vendorFigure: target.figures.vendor,
            ourFigure: target.figures.ours,
            recordedByUserId,
        });
        try {
            await updateInvoiceItem(target.itemRecordId, { [acceptedFieldOf(kind)]: true });
        } catch (error) {
            // The create-then-delete rollback `createInvoiceAction` uses: this run's own row, gone
            // before the error leaves, so no `Accepted` row stands for a cache that never moved.
            await destroyInvoiceVarianceLogEntries([entry.id]).catch(() => {});
            throw error;
        }
    }
    return { accepted: targets.length };
}

/**
 * An Admin takes back the acceptance of one kind on an invoice (#666): on each of `itemRecordIds`
 * whose variance of that kind reads accepted — a folded row's members, as `acceptVariance` takes
 * them — an `Acceptance undone` row holding the two figures it stands on now, by the Admin, and
 * then the cache cleared, so the variance reads open everywhere the cache is read: this page, the
 * edit screen, the order's page and the payment check. Undoing an acceptance just made and
 * reopening one made long ago are this one write.
 *
 * AN ENDING'S ORDER, NOT AN ACCEPTANCE'S. The row first and the cache after, as `judgeInvoiceAgain`
 * ends one; a cache that fails leaves the row, and the next press or the next judgment, finding
 * the latest row already an ending, clears the cache without a second row. An acceptance takes
 * its row back out instead, because a lone `Accepted` row under a clear cache is one nothing
 * would ever end; a lone ending under a set cache is one both of these finish.
 *
 * NO VENDOR MARK COMES BACK. An acceptance ended a `Raised with vendor` mark (#672), and taking it
 * back does not say the office waits on the vendor again; `lib/varianceWait.js` has why.
 *
 * Answers `{ stale: true }` when nothing of that kind reads accepted — the page was drawn before
 * an edit, or another press, moved it — and `{ reopened: n }` otherwise. A kind no Admin accepts
 * throws: the action refuses it first.
 */
export async function reopenVariance({ invoiceId, kind, itemRecordIds, recordedByUserId }) {
    if (!isAcceptableKind(kind)) throw new Error(`reopenVariance: "${kind}" is not a kind an Admin accepts`);
    const invoice = await getInvoiceById(invoiceId);
    if (!invoice) return { stale: true };

    // Only the invoice's own items, whatever the form sent, as `acceptVariance` takes them.
    const own = (itemRecordIds || []).filter((id) => invoice.invoiceItems.includes(id));
    const items = (await getInvoiceItemsByRecordIds(own)).filter((it) => varianceState(it, kind) === "accepted");
    if (items.length === 0) return { stale: true };
    const entries = await getInvoiceVarianceLogEntries(invoice.invoiceVarianceLog);
    // A row for each acceptance the log says still stands — its latest row `Accepted`, or none
    // under a cache ticked by hand — and none where an ending was written before its cache failed.
    const toWrite = items.filter((item) => {
        const latest = latestVarianceEntry(entries, kind, item.id, ACCEPTANCE_EVENTS);
        return !latest || latest.event === VARIANCE_EVENTS.accepted;
    });
    const ordered = await orderedItemsOf(toWrite);

    for (const item of items) {
        if (toWrite.includes(item)) {
            const figures = varianceFigures(kind, { item, orderedItem: ordered.get(item.poItem?.[0]) });
            await recordEnding({
                invoice,
                itemRecordId: item.id,
                end: { kind, event: VARIANCE_EVENTS.undone, figures },
                recordedByUserId,
            });
        }
        await updateInvoiceItem(item.id, { [acceptedFieldOf(kind)]: false });
    }
    return { reopened: items.length };
}

/**
 * THE ONE WRITER OF `Invoice Items."Site Asked At"` (#672), AND OF THE ROW IT COPIES. `event` is
 * `Site asked`, which sets the cache to the row's own moment, or `Declined` or `Cleared`, which
 * empty it. The row comes first and the cache after; an ask or a decline whose cache fails is
 * taken back out, so the log never says what the strip does not show. A `Cleared` row stays —
 * it is `judgeInvoiceAgain`'s, and its next pass finds the cache standing on a variance that is
 * gone and empties it with `writeRow: false`, which writes no second row.
 */
export async function writeSiteAsk({ invoice, item, orderedItem, event, reason = "", writeRow = true, recordedByUserId }) {
    let entry = null;
    if (writeRow) {
        const figures = varianceFigures("quantity", { item, orderedItem });
        entry = await createInvoiceVarianceLogEntry({
            invoiceRecordId: invoice.id,
            invoiceId: invoice.invoiceId,
            invoiceItemRecordId: item.id,
            variance: VARIANCE_KINDS.quantity,
            event,
            reason,
            vendorFigure: figures.vendor,
            ourFigure: figures.ours,
            recordedByUserId,
        });
    }
    const siteAskedAt = event === VARIANCE_EVENTS.siteAsked ? entry.eventAt : null;
    try {
        await updateInvoiceItem(item.id, { siteAskedAt });
    } catch (error) {
        if (entry && event !== VARIANCE_EVENTS.cleared) {
            await destroyInvoiceVarianceLogEntries([entry.id]).catch((undo) =>
                console.error(`writeSiteAsk: ${entry.invoiceVarianceLogId} stands with its cache unwritten`, undo)
            );
        }
        throw error;
    }
    return entry;
}

/** One invoice item of an invoice, read afresh with its ordered item, or null when it is not one of the invoice's. */
async function freshItem(invoice, itemRecordId) {
    if (!itemRecordId || !(invoice.invoiceItems || []).includes(itemRecordId)) return null;
    const [item] = await getInvoiceItemsByRecordIds([itemRecordId]);
    if (!item) return null;
    const orderedItem = item.poItem?.[0] ? await getPOItemByRecordId(item.poItem[0]) : null;
    return { item, orderedItem };
}

/**
 * The office marks one item's price or quantity variance as taken up with the vendor (#672): a
 * `Raised with vendor` row, holding the two figures it stands on, and no cache — only the
 * invoice's page shows the mark, and it reads the log. `{ stale: true }` where the variance is not
 * open or a mark already stands.
 */
export async function raiseWithVendor({ invoiceId, kind, itemRecordId, recordedByUserId }) {
    if (!VENDOR_KINDS.includes(kind)) throw new Error(`raiseWithVendor: "${kind}" is not a kind a vendor mark is on`);
    const invoice = await getInvoiceById(invoiceId);
    if (!invoice) return { stale: true };
    const fresh = await freshItem(invoice, itemRecordId);
    if (!fresh || varianceState(fresh.item, kind) !== "open") return { stale: true };
    const entries = await getInvoiceVarianceLogEntries(invoice.invoiceVarianceLog);
    if (vendorMark(entries, kind, fresh.item.id)) return { stale: true };
    const figures = varianceFigures(kind, fresh);
    const entry = await createInvoiceVarianceLogEntry({
        invoiceRecordId: invoice.id,
        invoiceId: invoice.invoiceId,
        invoiceItemRecordId: fresh.item.id,
        variance: VARIANCE_KINDS[kind],
        event: VARIANCE_EVENTS.raisedWithVendor,
        vendorFigure: figures.vendor,
        ourFigure: figures.ours,
        recordedByUserId,
    });
    return { raised: entry };
}
