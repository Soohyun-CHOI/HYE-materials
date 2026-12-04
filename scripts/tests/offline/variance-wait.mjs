// A variance settled through the site or the vendor (#672): what it waits on, and what may be
// done about it.
//
// THE SILENT MUTANT THIS EXISTS FOR: an ordered item's excess waiting on the site before the
// office has asked. Drop the ask from `lib/retroactiveRequest.js:waitingItems` and every screen
// still renders — the strip above `/prs` simply lists a vendor's mistake for the site to raise a
// request for, which the signers would then approve, and nothing on the invoice looks wrong. So
// the first assertions are that the same excess is listed with an ask standing and not without
// one, while an item on no order is listed either way (#674).
//
// THEN WHAT ENDS AN ASK. The cache (`Site Asked At`) says when the office asked; a request raised
// after it and withdrawn, with none of those still standing, ends it without a row, so the ask is
// computed against the requests' own moments, and a request older than the ask cannot end it.
//
// THEN THE PAGE'S ANSWER, `varianceWaits`: which chip a variance wears, which line goes under it,
// and which of the three controls the reader is offered. Each control is the office's or the
// site's, and each is withheld once what it would start has started.
//
// AND THE STRIP'S READ. `getInvoiceItemsPastAnOrder` is what the strip reads, without the log, so
// its formula has to name the cache or an asked item would never reach the strip at all.

import { readFileSync } from "node:fs";
import { coverOf, waitingItems } from "../../../lib/retroactiveRequest.js";
import { VARIANCE_EVENTS, VARIANCE_KINDS } from "../../../lib/variance.js";
import {
    VARIANCE_WAIT_COPY,
    asksForRequest,
    coverStage,
    latestSiteEntry,
    siteAsk,
    varianceWaits,
    vendorMark,
} from "../../../lib/varianceWait.js";
import { repoPath } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A variance waits on the site or the vendor, and the office asks first (#672)";

const ASKED = "2026-12-01T15:00:00.000Z";
const TODAY = "2026-12-03";

/** One request covering an invoice item, as the coverage carries it. */
const cover = (status, createdAt, extra = {}) =>
    coverOf({
        id: extra.id ?? "recPR1",
        prId: extra.prId ?? "HYE-PR-261202-01",
        requester: ["recKim"],
        status,
        createdAt,
        withdrawnAt: extra.withdrawnAt ?? null,
        purchaseOrders: extra.purchaseOrders ?? [],
    });

/** One invoice item's coverage entry. */
const entryOf = ({ poItem = "recPOI1", beyond = 2, siteAskedAt = null, covers = [] } = {}) => ({
    id: "recII1",
    invoiceItemId: "HYE-INV-261201-01-01",
    poItem,
    beyond,
    siteAskedAt,
    covers,
});

let sequence = 0;
/** An `Invoice Variance Log` row as the mapper hands it, numbered in the order written. */
const logRow = (kind, event, eventAt, extra = {}) => ({
    invoiceVarianceLogId: `HYE-INV-261201-01-${String(++sequence).padStart(3, "0")}`,
    variance: VARIANCE_KINDS[kind],
    event,
    invoiceItem: ["recII1"],
    recordedBy: [extra.by ?? "usrOffice"],
    eventAt,
    reason: extra.reason ?? "",
});

export function run({ check, assert, log }) {
    // -----------------------------------------------------------------------
    log("1. an ordered item's excess waits on the site only once the office has asked:");
    const listed = (entry) => waitingItems(new Map([[entry.id, entry]])).length;
    check("an excess nobody has asked about is not listed", listed(entryOf()), 0);
    check("  and is listed once the office asks", listed(entryOf({ siteAskedAt: ASKED })), 1);
    check("an item on no order is listed with no ask, as #674 lists it", listed(entryOf({ poItem: null })), 1);
    check("an ask with nothing beyond the order lists nothing", listed(entryOf({ beyond: 0, siteAskedAt: ASKED })), 0);
    assert("asksForRequest gives the two answers", !asksForRequest(entryOf()) && asksForRequest(entryOf({ siteAskedAt: ASKED })));

    // -----------------------------------------------------------------------
    log("");
    log("2. an ask stands until it is declined, cleared, or answered and withdrawn:");
    check("no moment, no ask", siteAsk({ siteAskedAt: null, covers: [] }).standing, false);
    check("a moment and nothing since: it stands", siteAsk({ siteAskedAt: ASKED, covers: [] }).standing, true);
    const before = cover("Withdrawn", "2026-11-30T10:00:00.000Z", { withdrawnAt: "2026-11-30T11:00:00.000Z" });
    check("a request withdrawn before the ask does not end it", siteAsk({ siteAskedAt: ASKED, covers: [before] }).standing, true);
    const after = cover("Withdrawn", "2026-12-02T09:00:00.000Z", { withdrawnAt: "2026-12-02T16:00:00.000Z" });
    const ended = siteAsk({ siteAskedAt: ASKED, covers: [after] });
    check("a request raised after it and withdrawn ends it", `${ended.standing} ${ended.withdrawn?.prId}`, "false HYE-PR-261202-01");
    const live = cover("In Review", "2026-12-02T12:00:00.000Z", { id: "recPR2", prId: "HYE-PR-261202-02" });
    check("  unless another raised after it still stands", siteAsk({ siteAskedAt: ASKED, covers: [after, live] }).standing, true);
    check("a request in review since the ask: it stands", siteAsk({ siteAskedAt: ASKED, covers: [live] }).standing, true);
    check(
        "the latest withdrawal is the one named",
        siteAsk({
            siteAskedAt: ASKED,
            covers: [
                cover("Withdrawn", "2026-12-02T13:00:00.000Z", { prId: "HYE-PR-261202-03", withdrawnAt: "2026-12-03T08:00:00.000Z" }),
                after,
            ],
        }).withdrawn?.prId,
        "HYE-PR-261202-03"
    );

    // -----------------------------------------------------------------------
    log("");
    log("3. how far the request covering it has got:");
    check("a draft", coverStage(cover("Draft", "2026-12-02T09:00:00.000Z")), "draft");
    check("in review: requested", coverStage(cover("In Review", "2026-12-02T09:00:00.000Z")), "requested");
    check("approved", coverStage(cover("Approved", "2026-12-02T09:00:00.000Z")), "approved");
    check("its order generated", coverStage(cover("Approved", "2026-12-02T09:00:00.000Z", { purchaseOrders: ["recPO9"] })), "ordered");
    check("  or signed", coverStage(cover("PO Signed", "2026-12-02T09:00:00.000Z")), "ordered");
    check("and nothing for nothing", coverStage(null), null);

    // -----------------------------------------------------------------------
    log("");
    log("4. the vendor mark stands until Accepted or Cleared:");
    const raised = logRow("price", VARIANCE_EVENTS.raisedWithVendor, "2026-11-30T10:00:00.000Z");
    check("a Raised with vendor row is the mark", vendorMark([raised], "price", "recII1")?.invoiceVarianceLogId, raised.invoiceVarianceLogId);
    check("  ended by an acceptance", vendorMark([raised, logRow("price", VARIANCE_EVENTS.accepted, "2026-12-01T10:00:00.000Z")], "price", "recII1"), null);
    check("  and by a Cleared row", vendorMark([raised, logRow("price", VARIANCE_EVENTS.cleared, "2026-12-01T10:00:00.000Z")], "price", "recII1"), null);
    check("  but not by a row about the site", vendorMark([raised, logRow("price", VARIANCE_EVENTS.siteAsked, "2026-12-01T10:00:00.000Z")], "price", "recII1")?.event, VARIANCE_EVENTS.raisedWithVendor);
    // #666 — taking the acceptance back opens the variance and says nothing of the vendor.
    check(
        "an acceptance taken back brings no mark back",
        vendorMark(
            [
                raised,
                logRow("price", VARIANCE_EVENTS.accepted, "2026-12-01T10:00:00.000Z"),
                logRow("price", VARIANCE_EVENTS.undone, "2026-12-02T10:00:00.000Z"),
            ],
            "price",
            "recII1"
        ),
        null
    );
    check(
        "  and its open variance offers Raise with vendor again",
        varianceWaits({
            kind: "price",
            state: "open",
            entries: [
                raised,
                logRow("price", VARIANCE_EVENTS.accepted, "2026-12-01T10:00:00.000Z"),
                logRow("price", VARIANCE_EVENTS.undone, "2026-12-02T10:00:00.000Z"),
            ],
            itemRecordId: "recII1",
            today: TODAY,
            office: true,
            site: false,
        }).controls.raiseWithVendor,
        true
    );
    check("one kind's mark is not the other's", vendorMark([raised], "quantity", "recII1"), null);
    check("and the totals take none (#673)", vendorMark([raised], "totals", "recII1"), null);

    // -----------------------------------------------------------------------
    log("");
    log("5. what the page says and offers:");
    const waits = (over) =>
        varianceWaits({
            kind: "quantity",
            state: "open",
            entries: [],
            itemRecordId: "recII1",
            siteAskedAt: null,
            coverage: entryOf(),
            today: TODAY,
            office: true,
            site: false,
            ...over,
        });
    const offered = (w) => Object.entries(w.controls).filter(([, on]) => on).map(([name]) => name).join(",") || "none";

    check("the office, nothing asked: Ask site and Raise with vendor", offered(waits()), "askSite,raiseWithVendor");
    check("  and nothing beyond the order: no Ask site", offered(waits({ coverage: entryOf({ beyond: 0 }) })), "raiseWithVendor");
    check("the site, nothing asked: nothing", offered(waits({ office: false, site: true })), "none");
    check("a price variance: Raise with vendor alone", offered(waits({ kind: "price" })), "raiseWithVendor");
    check("an accepted one: nothing at all", JSON.stringify(waits({ kind: "price", state: "accepted" })), JSON.stringify({ chips: [], notes: [], controls: { askSite: false, raiseWithVendor: false, decline: false } }));
    check("the totals: nothing (#673)", offered(waits({ kind: "totals", state: "open" })), "none");

    const askRow = logRow("quantity", VARIANCE_EVENTS.siteAsked, ASKED);
    const asked = waits({ entries: [askRow], siteAskedAt: ASKED, coverage: entryOf({ siteAskedAt: ASKED }), office: false, site: true });
    check("asked: the site may decline", offered(asked), "decline");
    check("  it waits on the site, counted from the ask", asked.chips.map((c) => c.text).join(","), VARIANCE_WAIT_COPY.waitingOnSite(2));
    check("  and says who asked", `${asked.notes[0]?.lead} ${asked.notes[0]?.by}`, `${VARIANCE_WAIT_COPY.siteAskedBy} usrOffice`);
    check("  while the office is not offered it again", offered(waits({ entries: [askRow], siteAskedAt: ASKED, coverage: entryOf({ siteAskedAt: ASKED }) })), "raiseWithVendor");

    const answered = waits({ entries: [askRow], siteAskedAt: ASKED, coverage: entryOf({ siteAskedAt: ASKED, covers: [live] }), office: false, site: true });
    check("answered with a request: its stage instead, and no Decline", `${answered.chips[0]?.stage} ${answered.chips[0]?.cover?.prId} ${offered(answered)}`, "requested HYE-PR-261202-02 none");
    check("  in the words the chip says", VARIANCE_WAIT_COPY.stage.requested("HYE-PR-261202-02"), "Requested · HYE-PR-261202-02");

    const withdrawnWaits = waits({ entries: [askRow], siteAskedAt: ASKED, coverage: entryOf({ siteAskedAt: ASKED, covers: [after] }) });
    check("a request since withdrawn: reopened, naming it", `${withdrawnWaits.notes[0]?.lead} ${withdrawnWaits.notes[0]?.tail}`, `Reopened ${VARIANCE_WAIT_COPY.withdrawn("HYE-PR-261202-01")}`);
    check("  and the office may ask again", offered(withdrawnWaits), "askSite,raiseWithVendor");
    assert("  with nothing saying it waits on the site", withdrawnWaits.chips.every((c) => c.key !== "site"));

    const declineRow = logRow("quantity", VARIANCE_EVENTS.declined, "2026-12-02T10:00:00.000Z", { by: "usrSite", reason: "We used 10." });
    const declined = waits({ entries: [askRow, declineRow] });
    check("declined: who and why", `${declined.notes[0]?.lead} ${declined.notes[0]?.by} ${declined.notes[0]?.tail}`, `${VARIANCE_WAIT_COPY.declinedBy} usrSite We used 10.`);
    check("  and the office may ask again", offered(declined), "askSite,raiseWithVendor");
    check("latestSiteEntry follows the site's rows alone", latestSiteEntry([askRow, declineRow, logRow("quantity", VARIANCE_EVENTS.raisedWithVendor, "2026-12-02T11:00:00.000Z")], "recII1")?.event, VARIANCE_EVENTS.declined);

    const vendorRow = logRow("quantity", VARIANCE_EVENTS.raisedWithVendor, "2026-11-30T10:00:00.000Z");
    const atVendor = waits({ entries: [vendorRow] });
    check("raised with the vendor: it waits on the vendor, counted from the mark", atVendor.chips.map((c) => c.text).join(","), VARIANCE_WAIT_COPY.waitingOnVendor(3));
    check("  says who raised it", `${atVendor.notes[0]?.lead} ${atVendor.notes[0]?.by}`, `${VARIANCE_WAIT_COPY.raisedWithVendorBy} usrOffice`);
    check("  and is not offered twice, while the site can still be asked", offered(atVendor), "askSite");

    // -----------------------------------------------------------------------
    log("");
    log("6. the strip reads asked items without the log:");
    const source = readFileSync(repoPath("lib/airtable/invoiceItems.js"), "utf8");
    const fn = source.slice(source.indexOf("export async function getInvoiceItemsPastAnOrder"));
    const formula = fn.slice(0, fn.indexOf("\n}"));
    assert("its formula names the cache", formula.includes("{Site Asked At}"));
    assert("  beside the quantity variance it asks about", formula.includes("{Has Quantity Variance}"));
    assert("  and still the items on no order", formula.includes(`{PO Item} = ""`));
    assert("  and the mapper hands the cache on", source.includes(`siteAskedAt: record.get("Site Asked At")`));
}

if (isMain(import.meta.url)) standalone(title, run);
