// What kind of request this is, for the signer who has to decide it (#272, #674).
//
// TWO KINDS BECAUSE THERE ARE TWO DECISIONS. An ordinary request asks whether to buy
// something; a retroactive request asks whether to accept a purchase a vendor has already
// invoiced and no order covered. Approving is the same act in the app and a different act
// in the world, and the screen says which. #272 made three of them — an overage request
// and a direct-purchase request beside the ordinary one — and #674 made the two exceptional
// kinds one, raised from the invoice item that charges what no order covers.
//
// THE KIND IS READ FROM A LINK AND NOT STORED. A retroactive request links the invoice it
// was raised from, `Purchase Requests."Invoice"`, which `recordToPR` carries, so the kind
// costs nothing to read on any screen holding a mapped request.
//
// SO THERE IS NO `Kind` FIELD, AND THAT WAS THE DECISION RATHER THAN AN OVERSIGHT. A
// field would be a second home for a fact the link already states: it would have to be
// written by every path that ever creates one, nothing would fail if a future path forgot,
// and the request would then read as ordinary — the worst possible failure for a mark whose
// only job is to say "this one is not". The link is written when the request is created,
// by the one function that raises it (`lib/retroactiveRequest.server.js`), and `updatePR`
// has no parameter for it.
//
// WHAT THAT COSTS, STATED: the kind cannot be selected in a `filterByFormula` by name, and
// a request whose invoice was deleted by hand loses its kind. `/prs` filters in the browser
// over rows it already holds, and this base does not delete records.
//
// ORDINARY IS SILENT. See PR_KIND_COPY.
//
// Pure, so `PRListClient` may hold it and the offline tier can pin it — the same reason
// lib/poUnsigned.js is. Its one import is pure too.

import { RETROACTIVE_COPY } from "./retroactiveRequest.js";

export const PR_KIND = {
    /** Nothing has been bought. The signer is deciding whether to buy. */
    ordinary: "ordinary",
    /** #674 — a vendor has invoiced material no order covered. */
    retroactive: "retroactive",
};

/** Which kind a request is, from the invoice it links. */
export function prKind(pr) {
    return pr?.invoice?.length ? PR_KIND.retroactive : PR_KIND.ordinary;
}

export const PR_KIND_COPY = {
    /**
     * The mark beside a request's id, and `null` for the ordinary kind.
     *
     * SILENCE IS THE ANSWER FOR ORDINARY, NOT A GAP. A mark exists to say this decision is
     * not the usual one; a word on every row makes the exceptional rows ordinary, which is
     * the failure it exists to prevent. It is also #232's judgment applied again — that
     * issue deleted a caption whose only content was "nothing unusual here".
     *
     * NOT A `lib/deliveryStatus.js` TONE. Those are one closed vocabulary for how far
     * something has got on an axis; this says what kind of thing a request is.
     * `docs/briefs/_shared.md` records it among the distinctions that are not tones.
     */
    chip: {
        [PR_KIND.ordinary]: null,
        [PR_KIND.retroactive]: RETROACTIVE_COPY.chip,
    },

    /**
     * The sentence a signer reads on the request itself — retroactive only. It says what
     * approving means, which is the reason the kind exists: the material is bought and the
     * vendor has invoiced it, so what is approved is the company accepting it, and naming
     * the vendor and the invoice is what lets that be checked rather than taken on trust.
     */
    signer: {
        [PR_KIND.retroactive]: (f) => ({ key: "kind-retroactive", text: RETROACTIVE_COPY.signer(f || {}) }),
    },
};

/**
 * The kinds `/prs` can be filtered to, each with the mark it already wears (#324).
 *
 * ONE AND NOT TWO, BECAUSE ORDINARY HAS NO WORD AND MUST NOT ACQUIRE ONE HERE: a select
 * offering `Ordinary` would coin exactly the word the chip withholds. What the filter
 * offers is the mark the list actually renders, read off `chip` rather than written again.
 */
export const PR_KIND_CHOICES = [PR_KIND.retroactive].map((kind) => ({
    value: kind,
    label: PR_KIND_COPY.chip[kind],
}));
