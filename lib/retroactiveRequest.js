// A retroactive request (#674): the request raised for material an invoice already charges
// and no order covers. The pure half — what an invoice item has beyond its order, which items
// are waiting for a request, what a retroactive request's items may be, and every word. The
// reads and writes are `lib/retroactiveRequest.server.js`'s.
//
// ONE KIND WHERE THERE WERE TWO. Material bought before its order reached a request as an
// overage request raised from a delivery past its ordered item (#167), or as a direct purchase
// recorded apart from the invoices (#272). Both are the same fact reaching the office at the
// same document: a vendor's invoice charging for something no order covers. So the request is
// raised from that invoice's item, and a delivery raises nothing.
//
// WHAT AN INVOICE ITEM HAS BEYOND ITS ORDER, which is the whole of what a request may cover:
// all of it, on an item recorded as `Not on a PO`; on an item charging an ordered item, what
// the ordered item's quantity does not reach once every invoice item on it is filled oldest
// first in entry order (`lib/deliveryStatus.js:fillOldestFirst`, the rule the three-way match
// already uses). So an ordered item invoiced twice past its quantity puts the excess on the
// later invoice, which is the one that charged it.
//
// AN ORDERED ITEM'S EXCESS WAITS ONLY ONCE THE OFFICE HAS ASKED THE SITE (#672). Whether it is
// material the site took or the vendor's mistake is the office's to find out first, since it
// holds the invoice, so a quantity billed past an order is nobody's to raise a request for until
// the office asks (`lib/varianceWait.js:asksForRequest`), and leaves the wait again when the site
// declines or a request raised after the ask is withdrawn. An item on no order waits as it did.
//
// LISTED AGAINST OFFERED, `lib/prWait.js`'s split. An item a draft covers is still waiting —
// the strip lists its invoice and names who holds the draft — but is not offered again; one a
// submitted request covers has left the wait, and one only a withdrawn request covered is
// offered again. Once the request's order is generated its item covers the part it asked
// for, split off onto that order, so a part it did not ask for waits again.
//
// Pure and import-free but for `lib/prWait.js`, `lib/prRequester.js` and `lib/varianceWait.js`,
// so a Client Component may hold it and the offline tier can pin it.

import { WAIT_STAGE, waitStage } from "./prWait.js";
import { requesterOf } from "./prRequester.js";
import { asksForRequest } from "./varianceWait.js";

/**
 * What one invoice item charges beyond its order, from what its ordered item's quantity
 * reached of it. `within` is that quantity, from the fill; an item naming no ordered item has
 * nothing within and all of it beyond.
 */
export function beyondOrder(item, within) {
    const qty = Math.max(0, Number(item?.qty) || 0);
    if (!item?.poItem?.[0]) return qty;
    return Math.max(0, qty - Math.max(0, Number(within) || 0));
}

/**
 * The requests covering one invoice item, each `{ prRecordId, prId, requesterId, stage }`
 * from `waitStage`, folded to the one answer each screen asks: `taken` — a submitted request
 * covers it, so it has left the wait — `heldBy` — the draft covering it, when one does — and
 * `offered`. `exceptRecordId` leaves a request out, which is the one a save is writing.
 */
export function coverState(covers, { exceptRecordId = null } = {}) {
    const live = (covers || []).filter((c) => c && c.prRecordId !== exceptRecordId && c.stage !== WAIT_STAGE.none);
    const taken = live.find((c) => c.stage === WAIT_STAGE.raised) ?? null;
    const heldBy = taken ? null : (live.find((c) => c.stage === WAIT_STAGE.draft) ?? null);
    return { taken, heldBy, offered: !taken && !heldBy };
}

/**
 * A request as one cover of an invoice item, for `coverState` — and, since #672, for whether an
 * ask stands and how far the request has got (`lib/varianceWait.js`): when it was raised and
 * withdrawn, its status, and whether its order is generated.
 */
export function coverOf(pr) {
    return {
        prRecordId: pr.id,
        prId: pr.prId,
        requesterId: requesterOf(pr),
        stage: waitStage(pr),
        status: pr.status ?? null,
        createdAt: pr.createdAt ?? null,
        withdrawnAt: pr.withdrawnAt ?? null,
        hasOrder: (pr.purchaseOrders || []).length > 0,
    };
}

/**
 * The invoice items of one invoice waiting for a retroactive request, from its coverage:
 * those with something beyond their order, on no order or asked for by the office (#672), that
 * no submitted request covers. Each keeps `offered`, false while a draft covers it.
 */
export function waitingItems(coverage) {
    return [...(coverage?.values?.() ?? [])]
        .filter((c) => c.beyond > 0 && asksForRequest(c))
        .map((c) => ({ ...c, ...coverState(c.covers) }))
        .filter((c) => !c.taken);
}

/**
 * Why a retroactive request's items cannot be saved as they are, or null.
 *
 * `items` are the form's rows, each naming the invoice item it covers as
 * `invoiceItemRecordId`; `coverage` is the request's invoice's, read afresh by the action;
 * `requestRecordId` is the request being saved, which its own items do not count against.
 * Asked on every save and every submission, and on a signer's edit turn, since each of them
 * writes a quantity onto the request: a draft may be half-finished, and a row with no
 * quantity yet is not refused for it, but a row asking for more than the invoice charges
 * beyond its order is not unfinished — it is wrong.
 */
export function retroactiveItemsRefusal({ items, coverage, invoiceId, requestRecordId = null }) {
    const seen = new Set();
    for (const item of items || []) {
        const id = item?.invoiceItemRecordId || "";
        if (!id) return RETROACTIVE_COPY.refusal.noInvoiceItem;
        const covered = coverage?.get?.(id);
        if (!covered) return RETROACTIVE_COPY.refusal.notOnInvoice(invoiceId);
        if (seen.has(id)) return RETROACTIVE_COPY.refusal.twice(covered.invoiceItemId);
        seen.add(id);
        const { taken, heldBy } = coverState(covered.covers, { exceptRecordId: requestRecordId });
        const other = taken ?? heldBy;
        if (other) return RETROACTIVE_COPY.refusal.taken(covered.invoiceItemId, other.prId);
        if ((item.unit || "") !== (covered.unit || "")) return RETROACTIVE_COPY.refusal.unit(covered);
        const qty = item.qty === "" || item.qty == null ? null : Number(item.qty);
        if (qty !== null && qty > covered.beyond) return RETROACTIVE_COPY.refusal.tooMany(covered);
    }
    return null;
}

const plural = (n, one, many) => (n === 1 ? one : many);

export const RETROACTIVE_COPY = {
    /** The mark on a retroactive request and its PO, on the lists and their pages. */
    chip: "Retroactive",
    /** The mark on an invoice item no order stands behind. */
    noPO: "No PO",
    /** The choice on the invoice forms that records one. */
    notOnPO: "Not on a PO",
    /** The invoice entry form's words for an invoice charging no order. */
    entry: {
        needsChoice: "Every invoice item needs an ordered item, or Not on a PO.",
        needsUnit: "Every item not on a PO needs a unit.",
        addJob: "+ Add Job",
        jobHint: "The job this material went to. Its site can raise the retroactive request once it's added.",
    },
    /** The invoice's page: what is waiting, and the control that raises the request. */
    waiting: (n) =>
        plural(n, "1 item on this invoice isn't covered by a PO.", `${n} items on this invoice aren't covered by a PO.`),
    raise: "Raise retroactive request",
    raising: "Raising…",
    /** The office's line on an invoice charging no order whose job it has not added yet. */
    noJob: "Add the job to this invoice so a retroactive request can be raised for it.",
    /** The section on the invoice's page listing the requests raised from it. */
    requests: "Retroactive requests",
    /** The strip above `/prs`. */
    strip: {
        heading: (n) =>
            plural(n, "1 invoice is waiting for a retroactive request", `${n} invoices are waiting for a retroactive request`),
        explain: "Each charges for material no PO covers. Open the invoice to raise the request.",
        items: (n) => plural(n, "1 item", `${n} items`),
    },
    /** The sentence on the request's page, for its signers. */
    signer: ({ invoiceId, vendorName }) =>
        `This request covers material ${vendorName || "the vendor"} has already invoiced on ${invoiceId || "an invoice"} ` +
        "that no PO covered. Approving it records a purchase already made, and its PO isn't sent to the vendor.",
    /** The line at the top of the request form for one. */
    form: ({ invoiceId }) =>
        `Retroactive request for ${invoiceId}. Its vendor and job are the invoice's, and each item can ask for no ` +
        "more than the invoice charges for it beyond a PO.",
    /** Under each item of one, on the form. */
    covers: ({ invoiceItemId, beyond, unit }) => `Covers ${invoiceItemId}, up to ${beyond}${unit ? ` ${unit}` : ""}`,
    refusal: {
        noInvoiceItem: "Each item on a retroactive request has to cover something its invoice charges.",
        notOnInvoice: (invoiceId) =>
            `This request covers an invoice item that isn't on ${invoiceId || "this invoice"}. Reload the page and try again.`,
        twice: (invoiceItemId) => `Two items cover ${invoiceItemId}. Remove one of them.`,
        taken: (invoiceItemId, prId) => `${invoiceItemId} is already covered by ${prId}.`,
        tooMany: ({ invoiceItemId, beyond, unit }) =>
            beyond > 0
                ? `${invoiceItemId} charges ${beyond}${unit ? ` ${unit}` : ""} beyond its PO, so its item can't ask for more.`
                : `${invoiceItemId} no longer charges anything beyond a PO. Remove its item.`,
        unit: ({ invoiceItemId, unit }) => `The item covering ${invoiceItemId} has to be in ${unit || "the invoice's unit"}.`,
        nothingWaiting: "Nothing on this invoice is waiting for a retroactive request.",
        /** An invoice a request still stands on, which the office may not delete. */
        deleteInvoice: (prIds) =>
            `${(prIds || []).join(", ") || "A retroactive request"} ${prIds?.length > 1 ? "were" : "was"} raised from this ` +
            "invoice, so it can't be deleted.",
        job: "You can't raise a request on this invoice's job.",
    },
    /** The PO's page, where the send control would be. */
    send: "This PO records a retroactive request, so it isn't sent to the vendor.",
    /**
     * The PO's page, where the withdraw control would be, and the withdrawal's own refusal
     * (`lib/poWithdraw.js`). The purchase it records was already made and invoiced, and the
     * invoice items it covers move onto it as it is generated, so `invoice-linked`'s
     * "an Admin has to unlink it first" would name a step no screen offers.
     */
    withdraw: "This PO records a retroactive request, so it can't be withdrawn.",
    /** The mark on the PO's PDF. */
    pdf: "RETROACTIVE — records a purchase already made. Not an order to ship.",
};
