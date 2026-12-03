// What kind of request this is, and the mark that says so (#272, #674).
//
// THE SILENT MUTANT THIS EXISTS FOR: a deriver that answers the same kind for
// every request. Make `prKind` always return `ordinary` and no chip appears
// anywhere — which is exactly what the screen looks like on the ordinary day, so
// nothing about it reads as broken. Make it always return `retroactive` and every
// row carries one word, which reads as a design decision rather than a bug. No
// page fails, no test of anything else notices, and the signer this exists for is
// back to reading `Notes`.
//
// SO THE FIRST ASSERTION IS THAT THE TWO INPUTS PRODUCE TWO DIFFERENT ANSWERS,
// before any per-kind detail. It is the same shape #237's always-agree, #241's
// always-silent and #242's removed narrowing each needed, and the same shape
// `pr-wait.mjs` opens with one module over.
//
// The kind is read from one link and stored nowhere, so these fixtures are the
// whole input: a request carrying `Invoice`, the invoice it was raised from, and
// one carrying none. #272 read three kinds off two reverse-links; #674 made the two
// exceptional kinds one.

import { PR_KIND, PR_KIND_CHOICES, PR_KIND_COPY, prKind } from "../../../lib/prKind.js";
import { RETROACTIVE_COPY } from "../../../lib/retroactiveRequest.js";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A request's kind — two decisions, one link, no field (#272, #674)";

const ordinary = { prId: "HYE-PR-260824-01" };
const retroactive = { prId: "HYE-PR-260824-02", invoice: ["recInvoice1"] };

export function run({ check, assert, log }) {
    // ── the mutant, first ───────────────────────────────────────────────────
    log("two inputs, two kinds — a deriver that always answers the same is the defect:");
    const answers = [prKind(ordinary), prKind(retroactive)];
    assert("the two answers are distinct", new Set(answers).size === 2);
    check("nothing linked", prKind(ordinary), PR_KIND.ordinary);
    check("an invoice it was raised from", prKind(retroactive), PR_KIND.retroactive);
    check("the kinds are these two and no third", Object.values(PR_KIND).sort().join(" "), "ordinary retroactive");

    // ── shape robustness ────────────────────────────────────────────────────
    log("");
    log("an empty array is not a link:");
    check("empty invoice array", prKind({ invoice: [] }), PR_KIND.ordinary);
    check("a request with no arrays at all", prKind({}), PR_KIND.ordinary);
    check("null does not throw", prKind(null), PR_KIND.ordinary);
    check("undefined does not throw", prKind(undefined), PR_KIND.ordinary);

    // ── the chip ────────────────────────────────────────────────────────────
    log("");
    log("the mark, and the silence that is also an answer:");
    check("ordinary carries none", PR_KIND_COPY.chip[PR_KIND.ordinary], null);
    check("the retroactive kind", PR_KIND_COPY.chip[PR_KIND.retroactive], "Retroactive");
    check("  which is the word the invoice's page and the PO wear", PR_KIND_COPY.chip[PR_KIND.retroactive], RETROACTIVE_COPY.chip);
    const chips = Object.values(PR_KIND_COPY.chip).filter(Boolean);
    assert("and it is not empty", chips.length === 1 && chips.every((c) => c.trim().length > 0));
    // #227/#269's vocabulary: no chip may borrow a noun a table already owns, and
    // `correction` is barred because the screen calls a signer's send-back `Return
    // for correction` (#272's sweep, standing on #333's ground since that table went).
    assert("no chip says correction", chips.every((c) => !/correct/i.test(c)));
    assert("no chip calls a row a line", chips.every((c) => !/\blines?\b/i.test(c)));
    check(
        "the list's kind filter offers the mark, and ordinary has no option",
        PR_KIND_CHOICES.map((c) => `${c.value}=${c.label}`).join(" "),
        "retroactive=Retroactive"
    );

    // ── the signer's sentence ───────────────────────────────────────────────
    log("");
    log("what a signer reads on the request itself:");
    const sentence = PR_KIND_COPY.signer[PR_KIND.retroactive]({
        vendorName: "Lone Star Pipe & Supply",
        invoiceId: "HYE-INV-261203-01",
    }).text;
    assert("it names the vendor", sentence.includes("Lone Star Pipe & Supply"));
    assert("  and the invoice it was raised from", sentence.includes("HYE-INV-261203-01"));
    // The reason the kind exists: the decision differs, so the sentence has to say
    // what approving means rather than merely labeling the request.
    assert("  and says what approving it means", /records a purchase already made/.test(sentence));
    assert("  and that its PO is not sent", /isn't sent to the vendor/.test(sentence));
    const bare = PR_KIND_COPY.signer[PR_KIND.retroactive]({}).text;
    assert("it still reads with no facts at all", bare.length > 40 && !bare.includes("undefined"));
    check("the ordinary kind has none", PR_KIND_COPY.signer[PR_KIND.ordinary], undefined);

    // ── anti-vacuity ────────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — the fixtures really carry what the rule reads:");
    assert("the retroactive fixture has a link", retroactive.invoice.length === 1);
    assert("the ordinary fixture has none", !ordinary.invoice);
    // And the rule is reading THAT field rather than anything else on the record:
    // a link under another name must not change the answer.
    check(
        "a link under any other name is not a kind",
        prKind({ invoiceItems: ["recX"], overageDeliveryItemRowIds: ["recY"], directPurchaseRowIds: ["recZ"] }),
        PR_KIND.ordinary
    );
}

if (isMain(import.meta.url)) standalone(title, run);
