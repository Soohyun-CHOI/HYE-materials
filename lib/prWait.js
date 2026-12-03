// How far a request raised for a waiting record has got (#272, #674).
//
// #272 WROTE IT FOR TWO STRIPS, AND #674 MADE THEM ONE. An over-delivery waited for an
// overage request and a direct purchase for a request of its own; an invoice item charging
// what no order covers now waits for a retroactive request, listed on the strip above
// `/prs` and on its invoice's page. `lib/retroactiveRequest.js:coverState` folds the
// stages below into the answers those two ask.
//
// THE DEFECT THIS EXISTS TO CLOSE, and it was live in #167 before #272. The overage
// strip dropped a row the moment ANY request covered it, Draft included. So the first
// person to press the button took the excess off everyone else's screen, and if they
// then closed the tab, the row was invisible: a Draft is visible to its requester alone
// (`canViewPR`'s first clause), the strip had let it go, and nothing else on any screen
// said the excess was still unsettled.
//
// SO LISTING AND OFFERING ARE TWO QUESTIONS. They were one because a Draft was
// assumed to mean somebody was working on it; the assumption is what cost the
// row. A record is LISTED until the request it produced has been submitted, and
// the button is OFFERED only while no request covers it at all. Between them is
// the state this module names: someone has a draft, nobody has been asked to
// approve it, and the row says so with their name on it.
//
// A WITHDRAWN REQUEST IS NO REQUEST, #167's rule carried here unchanged: withdrawal
// reopens the record for a fresh attempt, and that is the whole reason nothing stores
// a boolean for "covered".
//
// Pure and import-free: the strip and the page are rendered from server components but
// the copy is read in the browser, and the offline tier pins the rule.

/** How far the request raised from a waiting record has got. */
export const WAIT_STAGE = {
    /** Nothing covers it — or what did was withdrawn. Offer the control. */
    none: "none",
    /** Somebody has a draft and has not submitted it. List it, offer nothing. */
    draft: "draft",
    /** It is in review or beyond, so `/prs` carries it. Let the row go. */
    raised: "raised",
};

/**
 * The stage of the request a waiting record produced, from that request alone.
 *
 * AN UNKNOWN STATUS READS AS `raised`: it decides whether to LIST, and a status
 * this app does not know is still a request somebody can find on `/prs`, and it
 * offers nothing twice, since a raised request is not offered again. The raise and
 * every save of a retroactive request read the coverage afresh before they write.
 */
export function waitStage(pr) {
    if (!pr) return WAIT_STAGE.none;
    if (pr.status === "Withdrawn") return WAIT_STAGE.none;
    if (pr.status === "Draft") return WAIT_STAGE.draft;
    return WAIT_STAGE.raised;
}

export const WAIT_COPY = {
    /**
     * The chip a listed-but-unoffered row carries, on the strip and the invoice's page.
     *
     * IT NAMES THE PERSON, because what a reader does about it is go and ask
     * them — the row is not blocked on anything the app can report, it is blocked
     * on somebody finishing. That is also why it is a chip rather than a sentence:
     * the strip gives a row one line (#217), and this one fits in three words.
     *
     * THE NAME COMES FROM `lib/userName.js`, which is what every other screen that
     * prints a person reads — the PR list's Requester column, the history
     * timeline, the signer chain. It is the FIRST name (#381), because this chip
     * reports somebody rather than asking the reader to choose them; the pickers
     * and the two vendor-facing surfaces are the places that print both names.
     * **This paragraph said the name was `Users."User Name"` and that it was the
     * email's local part because nothing else set it** — the field is `First Name`
     * now, typed by its owner at their first sign-in, and the local part survives
     * only as that module's fallback while a row has not been named. Inventing a
     * second way to name people here would still be the thing to avoid.
     */
    draftChip: (name) => (name ? `draft with ${name}` : "draft, not submitted"),
};
