// Settling a variance through the site or the vendor (#672): where an invoice item's quantity
// variance stands with the site, whether a variance has been taken up with the vendor, what the
// invoice's page says about either and offers beside it, and every word. The pure half; every
// write is `lib/variance.server.js`'s, which writes each `Invoice Variance Log` row and the one
// cache beside it together.
//
// A QUANTITY VARIANCE IS NOT ACCEPTED ANY MORE. Accepting one approved material billed beyond
// its order without the signers a request for it would have had, so the two ways out are the
// ones that leave the decision with them or with the vendor: the office asks the site for a
// retroactive request (`Site asked`), whose order, once generated, holds what was billed and
// clears the variance; or the office takes it up with the vendor (`Raised with vendor`), and a
// corrected invoice, entered over the same invoice, clears it. A price variance can be taken up
// with the vendor too, and accepted while it waits, which ends the mark.
//
// THE OFFICE ASKS FIRST, AND THE SITE SEES NOTHING UNTIL IT DOES. Whether a quantity billed
// beyond an order is material the site took or a vendor's mistake is the office's to find out
// first, since it holds the invoice; a request raised for a vendor's mistake would have the
// signers approve it. So an ordered item's excess waits for a retroactive request — on the strip
// above `/prs` and under the invoice's `Raise retroactive request` — only once the office has
// asked (`lib/retroactiveRequest.js:waitingItems`). An item on no order waits as it did (#674):
// nobody ordered it, so there is nothing for the office to rule out.
//
// THE SITE'S TWO ANSWERS. It raises the request, or declines the ask with a reason
// (`Declined`) — its word that it ordered nothing more, which is what the office takes to the
// vendor. The app has no status that refuses a request (#122): a signer returns one for
// correction and only its requester ends one, by withdrawing it, so a declined ask is the site
// refusing the office, and a withdrawn request is the other way an ask ends. Either way the
// variance is the office's again, with `Ask site` and `Raise with vendor` beside it.
//
// AN ASK STANDS WHILE `Invoice Items."Site Asked At"` HOLDS ITS MOMENT AND NO REQUEST RAISED AFTER
// IT WAS WITHDRAWN WITH NONE OF THEM STILL STANDING. The cache is the strip's: it lists an asked
// item without reading the log, and it is cleared by the `Declined` or `Cleared` row that ends
// the ask, written with it. A withdrawal writes nothing here — it is the request's own act, on
// the request's own screens — so it is read off the requests covering the item, which the strip
// and the page read anyway, by their `Created At` against the ask's.
//
// A VENDOR MARK STANDS WHILE ITS KIND'S LATEST `Raised with vendor`, `Accepted` OR `Cleared` ROW
// IS THE FIRST. Nothing lists it but the invoice's own page, which reads the log already, so it
// keeps no cache. `Accepted` ends it on a price variance and `Cleared` on either, which is what a
// corrected invoice entered over the same invoice writes when it leaves no variance.
//
// AN ACCEPTANCE TAKEN BACK BRINGS NO MARK BACK (#666), so `Acceptance undone` is not among the
// rows a mark follows, as `Reopened` is not. Since the acceptance nobody has said the office
// waits on the vendor again, and a mark brought back would count its wait from the day it was
// first raised, the days it stood accepted included. The office raises it again in one press, and
// the earlier `Raised with vendor` row stays on the log.
//
// Pure and import-free but for the pure modules it names, so a Client Component may hold it and
// the offline tier can pin it.

import { daysWaiting } from "./deliveryStatus.js";
import { WAIT_STAGE } from "./prWait.js";
import { ACCEPTANCE_COPY, VARIANCE_EVENTS, latestVarianceEntry } from "./variance.js";

/** The kinds a vendor mark can be on. `Totals differ` is the invoice's own arithmetic (#673). */
export const VENDOR_KINDS = ["price", "quantity"];

/** The rows a vendor mark follows, and the rows an ask follows. */
const VENDOR_EVENTS = [VARIANCE_EVENTS.raisedWithVendor, VARIANCE_EVENTS.accepted, VARIANCE_EVENTS.cleared];
const SITE_EVENTS = [VARIANCE_EVENTS.siteAsked, VARIANCE_EVENTS.declined, VARIANCE_EVENTS.cleared];

/** The standing vendor mark on one kind of one item — its `Raised with vendor` row — or null. */
export function vendorMark(entries, kind, itemRecordId) {
    if (!VENDOR_KINDS.includes(kind)) return null;
    const latest = latestVarianceEntry(entries, kind, itemRecordId, VENDOR_EVENTS);
    return latest?.event === VARIANCE_EVENTS.raisedWithVendor ? latest : null;
}

/** An item's latest `Site asked`, `Declined` or `Cleared` row, or null. */
export function latestSiteEntry(entries, itemRecordId) {
    return latestVarianceEntry(entries, "quantity", itemRecordId, SITE_EVENTS);
}

const instant = (at) => (at ? Date.parse(at) : NaN);

/**
 * Whether the ask on an item stands, from its cache and the requests covering it: `{ standing,
 * withdrawn }`, `withdrawn` the request raised after the ask whose withdrawal ended it, latest
 * withdrawn first. `covers` are `lib/retroactiveRequest.js:coverOf`'s, which carry each request's
 * `createdAt`, `status` and `withdrawnAt`.
 */
export function siteAsk({ siteAskedAt, covers }) {
    const asked = instant(siteAskedAt);
    if (Number.isNaN(asked)) return { standing: false, withdrawn: null };
    const since = (covers || []).filter((c) => c && instant(c.createdAt) > asked);
    if (since.some((c) => c.stage !== WAIT_STAGE.none)) return { standing: true, withdrawn: null };
    const withdrawn = since
        .filter((c) => c.status === "Withdrawn")
        .sort((a, b) => String(a.withdrawnAt || "").localeCompare(String(b.withdrawnAt || "")))
        .at(-1);
    return withdrawn ? { standing: false, withdrawn } : { standing: true, withdrawn: null };
}

/**
 * Whether an invoice item waits for a retroactive request at all, before what covers it: one on
 * no order always, one charging an order past it once the office's ask stands. `entry` is one
 * `getCoverage` entry.
 */
export function asksForRequest(entry) {
    if (!entry?.poItem) return true;
    return siteAsk({ siteAskedAt: entry.siteAskedAt, covers: entry.covers }).standing;
}

/** How far the request covering an item has got, by the words its chip says. */
export function coverStage(cover) {
    if (!cover) return null;
    if (cover.stage === WAIT_STAGE.draft) return "draft";
    if (cover.hasOrder || cover.status === "PO Signed") return "ordered";
    if (cover.status === "Approved") return "approved";
    return "requested";
}

/**
 * What one share's variance of one kind says about its waits on the invoice's page, and what may
 * be done about it there: `{ chips, notes, controls }`.
 *
 *   `chips`    `{ key, text }` beside the badge: `Waiting on vendor · 3d`, then the site's —
 *              `Waiting on site · 2d` while nobody has raised the request, or the request's stage
 *              once somebody has, which `cover` carries for the page to name and link.
 *   `notes`    `{ key, lead, by, at, tail }` under it: who raised it with the vendor, who asked the
 *              site, who declined and why, or which withdrawn request reopened it. `by` is a user
 *              record id, or absent where the line names nobody.
 *   `controls` `{ askSite, raiseWithVendor, decline }`.
 *
 * `state` is `lib/variance.js:varianceState`'s; `entries` the invoice's log; `siteAskedAt` the
 * item's cache; `coverage` its `getCoverage` entry, absent where nothing on the invoice can be
 * beyond an order; `today` the server's day (`daysWaiting`'s). `office` is whether the reader
 * acts for the office — `Ask site` and `Raise with vendor` are its, as invoicing is — and `site`
 * whether they may raise a request on the invoice's job, which is who may decline the ask.
 */
export function varianceWaits({ kind, state, entries, itemRecordId, siteAskedAt, coverage, today, office, site }) {
    const chips = [];
    const notes = [];
    const controls = { askSite: false, raiseWithVendor: false, decline: false };
    if (state !== "open" || !VENDOR_KINDS.includes(kind)) return { chips, notes, controls };

    const mark = vendorMark(entries, kind, itemRecordId);
    if (mark) {
        const days = daysWaiting(String(mark.eventAt || "").slice(0, 10), today);
        chips.push({ key: "vendor", text: VARIANCE_WAIT_COPY.waitingOnVendor(days ?? 0) });
        notes.push({ key: "vendor", lead: VARIANCE_WAIT_COPY.raisedWithVendorBy, by: mark.recordedBy?.[0] ?? null, at: mark.eventAt });
    }
    controls.raiseWithVendor = office && !mark;

    if (kind === "quantity") {
        const covers = coverage?.covers ?? [];
        const ask = siteAsk({ siteAskedAt, covers });
        const live = covers.find((c) => c.stage === WAIT_STAGE.raised) ?? covers.find((c) => c.stage === WAIT_STAGE.draft) ?? null;
        const asked = latestSiteEntry(entries, itemRecordId);
        if (ask.standing) {
            if (live) chips.push({ key: "site", stage: coverStage(live), cover: live });
            else {
                const days = daysWaiting(String(siteAskedAt).slice(0, 10), today);
                chips.push({ key: "site", text: VARIANCE_WAIT_COPY.waitingOnSite(days ?? 0) });
            }
            notes.push({
                key: "site",
                lead: VARIANCE_WAIT_COPY.siteAskedBy,
                by: asked?.event === VARIANCE_EVENTS.siteAsked ? (asked.recordedBy?.[0] ?? null) : null,
                at: siteAskedAt,
            });
        } else if (ask.withdrawn) {
            notes.push({
                key: "site",
                lead: ACCEPTANCE_COPY.reopened,
                at: ask.withdrawn.withdrawnAt,
                tail: VARIANCE_WAIT_COPY.withdrawn(ask.withdrawn.prId),
            });
        } else if (asked?.event === VARIANCE_EVENTS.declined) {
            notes.push({ key: "site", lead: VARIANCE_WAIT_COPY.declinedBy, by: asked.recordedBy?.[0] ?? null, at: asked.eventAt, tail: asked.reason });
        }
        if (!ask.standing && live) chips.push({ key: "site", stage: coverStage(live), cover: live });
        controls.askSite = office && !ask.standing && !live && (coverage?.beyond ?? 0) > 0;
        controls.decline = site && ask.standing && !live;
    }
    return { chips, notes, controls };
}

/**
 * The words (#672). The two chips take `Nd`, the figure `⚠ Overdue · 10d` and the delivery wait
 * give theirs in; a stage chip leads with the stage and names the request after the dot. A line
 * under a badge is `ACCEPTANCE_COPY`'s shape — a lead, a person, a day, then a dash and the rest.
 */
export const VARIANCE_WAIT_COPY = {
    askSite: "Ask site",
    asking: "Asking...",
    raiseWithVendor: "Raise with vendor",
    raising: "Raising...",
    decline: "Decline",
    declining: "Declining...",
    reasonLabel: ACCEPTANCE_COPY.reasonLabel,
    cancel: ACCEPTANCE_COPY.cancel,
    waitingOnSite: (days) => `Waiting on site · ${days}d`,
    waitingOnVendor: (days) => `Waiting on vendor · ${days}d`,
    siteAskedBy: "Site asked by",
    raisedWithVendorBy: "Raised with vendor by",
    declinedBy: "Declined by",
    withdrawn: (prId) => `${prId || "The request"} was withdrawn.`,
    /** The chip the request covering an asked item wears, by `coverStage`; a draft's is `WAIT_COPY.draftChip`. */
    stage: {
        requested: (prId) => `Requested · ${prId}`,
        approved: (prId) => `Approved · ${prId}`,
        ordered: (prId) => `PO created · ${prId}`,
    },
    refusals: {
        reason: ACCEPTANCE_COPY.refusals.reason,
        stale: ACCEPTANCE_COPY.refusals.stale,
        askSite: "Something went wrong asking the site. Please try again.",
        raiseWithVendor: "Something went wrong saving that. Please try again.",
        decline: "Something went wrong declining. Please try again.",
    },
};
