// The view rules for the purchase order list (#168) — the Status column's text,
// which empty state a viewer gets, and which orders the two strips above the table
// select.
//
// Pure, so the offline tier pins every clause (offline/po-list-view.mjs). Same split
// as lib/materialPriceView.js and lib/deliveryStatus.js: the page fetches and gates,
// this decides what the rows look like once it has them. Its one import is
// `./prKind.js` (#674), which is pure too, so this file stays loadable under plain
// `node`; the extension is spelled out for that tier, which runs with no loader. The
// strip's ordering is the page's, with `sortLongestWaitingFirst` (#295).
//
// ORDERING IS NOT HERE. It was a `sortPORows` comparator over `Created Date` with
// `PO ID` as the tie-break; the list now sorts by `PO ID` alone, which Airtable
// does server-side in getAllPOs — exactly as getAllInvoices sorts by `Invoice ID`.
// A PO ID is fixed width and zero-padded, so ID order IS date order, and there is
// nothing left for JS to decide. The comparator's undated-last clause went with
// it: every PO has an ID.

import { PR_KIND, prKind } from "./prKind.js";

/**
 * What the Status column says.
 *
 * THE STATUS VALUE IS RENDERED VERBATIM, which is deliberate rather than lazy:
 * this column's whole job is to report the field, so the screen word and the
 * Airtable option agree and no row is needed in the screen-words table in
 * docs/notes/naming.md.
 *
 * `Awaiting Signature` GETS NO SPECIAL TREATMENT HERE — no warning, no emphasis.
 * An unsigned purchase order is an ordinary state of a purchase order, not a
 * problem. The combination worth flagging is "unsigned AND already invoiced",
 * which is a fact about the invoice screens rather than this list, and is its own
 * Phase 3 issue.
 *
 * NO DATES AT ALL, which is what makes this column a CLOSED SET a reader learns
 * once and then recognizes — the property #166 identified as the difference
 * between a list cell and a sentence. It carried `Signed 2026-07-27` and
 * `Withdrawn 2026-07-27` first; both dates went, and neither is lost. When a PO
 * was signed is on `/pos/[poId]`, which shows President Signed and its instant,
 * and the list already carries `Created` for the date a reader scans by.
 *
 * That is also why there is no separate Signed column: it would be blank for
 * every unsigned and withdrawn row, and the table's declared widths already
 * spend all 832px the page has, so a further column would have to take its
 * width from Vendor, the one column with nothing to spare. **This said a
 * SEVENTH column and the table has carried eight since #311** — the widths now
 * declare 932px against the page's 832 and scroll inside their own container,
 * so a ninth would widen that scroll rather than wrap; Vendor is still the only
 * place width could come back from.
 *
 * An unrecognized status is returned as-is rather than swallowed — the same
 * posture as #19's `PO: <status>` tag, so an option added to the field later
 * shows up instead of vanishing.
 */
export function statusLabel(po) {
    const status = po?.status || "";
    return status || "—";
}

// THE THREE EMPTY STATES AND THEIR JUDGMENT MOVED OUT IN #324, to
// `lib/listFilters.js`, where all four document lists read them. They were written
// here with this page and this was the only list that obeyed the rule they state —
// `/prs` folded "nothing yet" into "nothing for you", and `/deliveries` told a reader
// whose jobs simply hold no delivery that none had been recorded. Neither the
// sentences nor the ordering changed; what changed is that three more lists became
// callers, which is why the judgment could not stay in one list's own view module.

// ─────────────────────────────────────────────────────────────────────────────
// APPROVED REQUESTS WITH NO PURCHASE ORDER (#176)
//
// PO generation runs inside the approving action and never rolls the approval
// back, so an Approved PR can sit with no PO forever. The retry exists —
// generatePOAction, Admin-only — but it is rendered only on that PR's own detail
// page, so finding the PR requires already knowing which one it is. The failure
// reaches console.error and nothing else.
//
// THIS LIVES ON `/pos`, AND WHO CAN ACT IS WHY. Generating an order is
// Admin-only, Admin is office staff, and the office works from that screen; a
// strip on the request list would offer an action most of its readers cannot
// take. The requester's path to knowing is unchanged and is that PR's own detail
// page, whose copy #176 also corrects.
//
// That a missing order cannot appear in a list of orders is why this is a STRIP
// RATHER THAN A COLUMN. A strip is what shows a list what the list structurally
// cannot: there is no row here to carry the fact, because the row is the thing
// that does not exist.
//
// WHY THE FILTER IS HALF FORMULA AND HALF JS. `Status` is a plain select, so
// filtering it server-side is fine (CLAUDE.md's rule bars link fields, not
// selects). Whether `Purchase Orders` is EMPTY is asked of the mapped record
// instead — a formula sees a link field as its primary-field text and there is
// no honest emptiness test — which is the same thing lib/poGeneration.js already
// does one line before it decides to generate.
//
// `PO Signed` IS IN THE SET, AND SHOULD NEVER MATCH. That status fires when the
// President signs the generated PO, so a `PO Signed` PR necessarily has one; a
// row here in that status is a broken record rather than a failed generation.
// It is included because generatePOHandler accepts both statuses and the PR
// detail page renders its PO section for both, so a narrower set here would
// disagree with the two places that already decided this — and because an
// anomaly is better surfaced than filtered out.

export const AWAITING_PO_STATUSES = ["Approved", "PO Signed"];

/**
 * Which approved requests have no purchase order, oldest first.
 *
 * SORTED BY `PR ID` ASCENDING, AND THAT IS AN APPROXIMATION THIS FILE OWES THE
 * READER. A worklist wants the longest-stuck item at the top, and the honest key
 * for that would be when the PR was approved — but `Purchase Requests` records no
 * approval instant. It has `Created At` and `Withdrawn At` and nothing between
 * them, so the only date in hand is when the request was raised, which `PR ID`
 * already encodes (`HYE-PR-YYMMDD-##`, fixed width and zero-padded, so string
 * order is date order).
 *
 * The approximation is wrong in one direction: a request raised long ago and
 * approved today sorts above one raised and approved yesterday, so it floats too
 * high rather than sinking too low. That is the direction to be wrong in — a
 * non-urgent row near the top costs a reader one glance, where an urgent row
 * pushed to the bottom of a growing list costs them the whole point of the strip.
 * Descending was the first choice and is exactly the inversion of that.
 */
export function selectPRsAwaitingPO(prs) {
    // `sort` mutates, but it is sorting what `filter` already copied, so the
    // caller's array is untouched without a defensive `slice()` — one was here
    // and was removed as dead: no mutation of it could make any assertion fail,
    // which is the shape offline/_harness.mjs's anti-vacuity rule is about.
    return (prs ?? [])
        .filter((pr) => AWAITING_PO_STATUSES.includes(pr?.status))
        .filter((pr) => (pr?.purchaseOrders?.length ?? 0) === 0)
        .sort((a, b) => String(a?.prId ?? "").localeCompare(String(b?.prId ?? "")));
}

/**
 * What the strip says, in two voices.
 *
 * THE HEADING IS ONE VOICE AND THE EXPLANATION IS TWO, because the fact is the
 * same for everyone and the next step is not. Only an Admin can run the retry,
 * and a strip that offers an action to someone who cannot take it is worse than
 * no strip: it reads as their fault. Same split lib/poWithdraw.js makes between
 * `modal` (the person about to act) and `banner` (the person reading about it).
 *
 * NEITHER VOICE SAYS "YET", AND THAT IS THE HALF OF #176 THAT IS COPY. The PR
 * detail page said "PO generation hasn't completed yet", which reads as work in
 * progress. Generation is synchronous inside the approving action, so a request
 * that reaches this strip is not on its way — it already failed, and the word
 * `yet` told a reader to wait for something that will never happen on its own.
 */
export const AWAITING_PO_COPY = {
    heading: (n) =>
        n === 1
            ? "1 approved request has no purchase order"
            : `${n} approved requests have no purchase order`,
    explain: {
        admin: "Generation failed when the request was approved. Generate the order here.",
        other: "Generation failed when the request was approved. Ask the office to generate it.",
    },
};

/** Both halves resolved for one render, so a call site never picks a voice by hand. */
export function awaitingPOCopy({ count, isAdmin }) {
    return {
        heading: AWAITING_PO_COPY.heading(count),
        explain: isAdmin ? AWAITING_PO_COPY.explain.admin : AWAITING_PO_COPY.explain.other,
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// SIGNED ORDERS NOBODY HAS SENT (#295)
//
// #281 put the send in the app and gave it to the requester and the office; #290 tells
// the requester once, by mail, at the moment of signature. After that the only trace
// is a control on a page nobody has a reason to open, so an order whose owner read
// that mail on leave never reaches the vendor and no screen tells anyone. #281 wrote
// this strip down as the work it was not doing.
//
// IT COUNTS `Sent At` AND NEVER THE STATUS BESIDE IT, which is #281's rule applied
// rather than a new one: the two are written in one operation and disagree only after
// a hand edit or a send whose record failed, and there "the timestamp is the fact
// while the status is the stage". The direction that matters is the dangerous one — an
// order the vendor HAS, whose status write failed, would be listed by a status test
// and told to somebody as work to do, which is the one thing a strip about sending
// must never say. `offline/po-list-view.mjs` pins both directions.
//
// `"Withdrawn"` IS SPELLED HERE BECAUSE THE CONSTANT IS OUT OF REACH, and this joins
// the sweep #281 recorded rather than starting one. `PO_WITHDRAWN_STATUS` lives in
// `lib/airtable/purchaseOrders.js`, which throws at module load without credentials,
// so no offline-safe module can import it — `lib/poSend.js:getPOSendEligibility`
// spells the same string for the same reason. Reading the status rather than
// `Withdrawn At` is deliberate: `isPOWithdrawn` is the app's one implementation of
// this question and it reads the status, so a second answer keyed on the timestamp
// would be two judgments about one row.
//
// WHY THERE IS NO THRESHOLD, and #263 supplies the axis. That issue put one on the
// invoice strip because "the vendor emails the invoice at shipment, so an invoice with
// no delivery matched to it is what an ordinary Tuesday looks like", and it recorded
// the other side of its own rule in the same breath: "material standing uninvoiced
// reads as waiting from the first day, so `AWAITING_INVOICE_COPY` carries no threshold
// and must not grow one". What is waited for here is not a vendor's shipment but one
// click by a colleague who was emailed at the signature, so this axis is the second
// kind — it reads as waiting from the first day. The only threshold that would fit it
// is "not today's", which would hide exactly the case #295 names for as long as it
// takes to matter. **If the office ever reports same-day orders as noise, the shape to
// copy is #263's**: a constant in this file, a sentence in the copy below that names
// it, and a check pinning the two together so a tuned number cannot leave the strip
// claiming the old one.
//
// `Sent By` IS EMPTY ON EVERY ROW THIS SELECTS, BY CONSTRUCTION, and it is written
// down because the obvious next column would cost a read. The send writes `Status`,
// `Sent At`, `Sent By` and `Sent To` in one `updatePO`, so a row with no `Sent At` has
// no sender either — **measured on this base: 0 of the 30 rows this selects carry
// one**. Naming the person who has not acted would mean resolving a Users record per
// row, and there is no person to name.

/**
 * Which orders carry a signature and no send, in no particular order.
 *
 * ORDERING IS THE CALLER'S, deliberately, and it is `sortLongestWaitingFirst`'s —
 * that comparator takes `waitingSince`/`createdKey` rows rather than order records,
 * so the page maps first and sorts second, exactly as `app/invoices/page.js` does for
 * the strip this one is modeled on. `selectPRsAwaitingPO` above sorts inside itself
 * because its key is the record's own id and no shared rule exists for it.
 *
 * THE SIGNATURE TEST IS `presidentSigned`, WHICH IS `getPOSendEligibility`'s. That
 * predicate refuses an unsigned order on the same flag, so the strip and the control
 * it points at agree about what "signed" means without either reading a status string.
 *
 * #674 — AND AN ORDER RECORDING A RETROACTIVE REQUEST IS NEVER LISTED, for the same
 * predicate's reason: it is never sent, so it never waits for a send. `prById` holds the
 * orders' requests, which the page has read for the table.
 */
export function selectPOsAwaitingSend(pos, prById = new Map()) {
    return (pos ?? []).filter(
        (po) =>
            po?.presidentSigned === true &&
            !po?.sentAt &&
            po?.status !== "Withdrawn" &&
            prKind(prById.get(po?.pr?.[0])) !== PR_KIND.retroactive
    );
}

/**
 * What the strip says, in ONE voice.
 *
 * NO SECOND VOICE, BECAUSE THERE IS NO CONTROL — #263's reason for the invoice strip
 * carrying one line: "This one offers no action at all … With nothing to act on there
 * is nothing for a voice to split over." #176's strip needs two because it offers a
 * retry only an Admin can run, and a strip that offers an action to someone who cannot
 * take it reads as their fault.
 *
 * AND NO CONTROL BECAUSE OF WHERE THE SEND HAS TO HAPPEN. #281 put the vendor's
 * address above the button and made that the reason there is no confirmation dialog —
 * "the reader has already seen where it goes" — so a button in a strip row, with no
 * address beside it, would owe that dialog. The row links to the order, where the
 * address, the control and the document all are.
 *
 * IT NAMES NO CONTROL EITHER, which is #263's call for the same reason one step on:
 * who may send is per record rather than per role (#281), so copy pointing at a button
 * would be describing something some readers cannot use on the row in front of them.
 * The last clause says why the state matters instead — sending IS placing the order,
 * which is the whole of #281 and the thing a reader has to know to act.
 */
export const AWAITING_SEND_COPY = {
    heading: (n) =>
        n === 1
            ? "1 signed order has not been sent to the vendor"
            : `${n} signed orders have not been sent to the vendor`,
    explain:
        "Longest wait first. The vendor has not received these, and sending one to " +
        "the vendor is what places the order.",
};
