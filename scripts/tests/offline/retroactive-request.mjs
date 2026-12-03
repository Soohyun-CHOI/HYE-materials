// What a retroactive request may cover, and the words it says it in (#674).
//
// THE SILENT MUTANT THIS EXISTS FOR: A CAP THAT IS OFF BY ONE, OR GONE. The request starts at
// what its invoice item charges beyond an order and may not ask for more — that is the whole
// of the issue's rule, and it is enforced in one place, `retroactiveItemsRefusal`, which every
// save, submission and signer's edit asks. Loosen `>` to nothing and every screen still renders:
// the form shows its `Covers …, up to N` line, the request saves, its order generates, and the
// attach step quietly takes no more than the invoice has beyond (`Math.min`) — so the order
// states a quantity nobody was invoiced for and nothing on any page says so. Tighten it to `>=`
// and the requester can never ask for the whole excess, which reads as a form that will not
// save. So the boundary is asserted from both sides first.
//
// WHERE THE EXCESS LANDS IS THE OTHER HALF, and it is a composition: `lib/deliveryStatus.js`'s
// `fillOldestFirst` decides how much of each invoice item an ordered item reaches, and
// `beyondOrder` takes the rest. Each is pinned on its own elsewhere or below; what only this
// file holds is that the two together put an ordered item's excess on the LATER invoice item,
// the one that charged it.
//
// Pure: `lib/retroactiveRequest.js` imports only `lib/prWait.js` and `lib/prRequester.js`, and
// `lib/deliveryStatus.js` is the pure half of its pair. `offline/pr-wait.mjs` holds the
// listed/offered split this module folds, and `offline/pr-kind.mjs` the kind and its chip.

import { fillOldestFirst } from "../../../lib/deliveryStatus.js";
import {
    RETROACTIVE_COPY,
    beyondOrder,
    coverOf,
    retroactiveItemsRefusal,
} from "../../../lib/retroactiveRequest.js";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A retroactive request covers no more than its invoice charges beyond a PO (#674)";

/** One invoice item's coverage, as `getCoverage` builds it. */
const covered = (id, { beyond = 3, unit = "EA", covers = [] } = {}) => ({
    id,
    invoiceItemId: `HYE-INV-261203-01-0${id.slice(-1)}`,
    unit,
    qty: 5,
    beyond,
    covers,
});

/** A request covering an invoice item, as `coverOf` folds one. */
const request = (status, id = "recOther", prId = "HYE-PR-261203-09") =>
    coverOf({ id, prId, requester: ["recKim"], status });

const INVOICE = "HYE-INV-261203-01";

export function run({ check, assert, log }) {
    const coverage = new Map([["recItem1", covered("recItem1")]]);
    const refusal = (items, extra = {}) =>
        retroactiveItemsRefusal({ items, coverage: extra.coverage ?? coverage, invoiceId: INVOICE, ...extra });
    const row = (qty, extra = {}) => ({ invoiceItemRecordId: "recItem1", unit: "EA", qty, ...extra });

    // ── the cap, from both sides ────────────────────────────────────────────
    log("an item asks for no more than its invoice item charges beyond a PO:");
    check("asking for all of it is allowed", refusal([row("3")]), null);
    check("asking for less is allowed", refusal([row("1")]), null);
    check(
        "asking for one more is refused, in words that name the item and the figure",
        refusal([row("4")]),
        "HYE-INV-261203-01-01 charges 3 EA beyond its PO, so its item can't ask for more."
    );
    check("a number typed as a number is held the same", refusal([row(4)]) !== null, true);
    // A draft may be half-finished: a row with no quantity yet is not refused for it.
    check("a row with no quantity yet is not refused", refusal([row("")]), null);
    check("  nor one whose quantity is missing", refusal([row(undefined)]), null);
    check(
        "an item with nothing beyond a PO any more says so instead",
        refusal([row("1")], { coverage: new Map([["recItem1", covered("recItem1", { beyond: 0 })]]) }),
        "HYE-INV-261203-01-01 no longer charges anything beyond a PO. Remove its item."
    );

    // ── what beyond an order is ─────────────────────────────────────────────
    log("");
    log("what an invoice item charges beyond its order:");
    check("on no ordered item, all of it", beyondOrder({ qty: 5, poItem: [] }, 0), 5);
    check("  whatever a fill says", beyondOrder({ qty: 5 }, 5), 5);
    check("on an ordered item, what the order did not reach", beyondOrder({ qty: 5, poItem: ["recPOI"] }, 3), 2);
    check("  nothing once the order reaches all of it", beyondOrder({ qty: 5, poItem: ["recPOI"] }, 5), 0);
    check("  and never less than nothing", beyondOrder({ qty: 5, poItem: ["recPOI"] }, 9), 0);
    check("an item charging nothing has nothing beyond", beyondOrder({ qty: 0, poItem: [] }, 0), 0);

    // ── the composition: the excess lands on the later invoice item ────────────
    log("");
    log("an ordered item invoiced past its quantity puts the excess on the later invoice item:");
    const earlier = { id: "recEarly", entryKey: "HYE-INV-261201-01-01", qty: 8, poItem: ["recPOI"] };
    const later = { id: "recLate", entryKey: "HYE-INV-261203-01-01", qty: 5, poItem: ["recPOI"] };
    // Handed over later-first, so a fill that kept the order it was given would get it wrong.
    const within = fillOldestFirst(10, [later, earlier]);
    check("the earlier invoice item is within the order", beyondOrder(earlier, within.get(earlier.id)), 0);
    check("  and the later one carries the excess", beyondOrder(later, within.get(later.id)), 3);

    // ── every refusal, and the order they are asked in ───────────────────────
    log("");
    log("the other refusals, each in its own words:");
    check("an empty request is not refused here", refusal([]), null);
    check("nor a missing list", retroactiveItemsRefusal({ coverage, invoiceId: INVOICE }), null);
    check("a row covering nothing", refusal([{ unit: "EA", qty: "1" }]), RETROACTIVE_COPY.refusal.noInvoiceItem);
    check(
        "a row covering an item not on the invoice",
        refusal([row("1", { invoiceItemRecordId: "recElsewhere" })]),
        "This request covers an invoice item that isn't on HYE-INV-261203-01. Reload the page and try again."
    );
    check(
        "two rows covering one item",
        refusal([row("1"), row("1")]),
        "Two items cover HYE-INV-261203-01-01. Remove one of them."
    );
    check(
        "a row in another unit",
        refusal([row("1", { unit: "FT" })]),
        "The item covering HYE-INV-261203-01-01 has to be in EA."
    );
    const heldElsewhere = new Map([["recItem1", covered("recItem1", { covers: [request("Draft")] })]]);
    check(
        "an item another request's draft covers",
        refusal([row("1")], { coverage: heldElsewhere }),
        "HYE-INV-261203-01-01 is already covered by HYE-PR-261203-09."
    );
    const takenElsewhere = new Map([["recItem1", covered("recItem1", { covers: [request("In Review")] })]]);
    check(
        "  and one a submitted request covers",
        refusal([row("1")], { coverage: takenElsewhere }),
        "HYE-INV-261203-01-01 is already covered by HYE-PR-261203-09."
    );
    check(
        "the request being saved does not count against itself",
        refusal([row("1")], { coverage: heldElsewhere, requestRecordId: "recOther" }),
        null
    );
    const withdrawnElsewhere = new Map([["recItem1", covered("recItem1", { covers: [request("Withdrawn")] })]]);
    check("a withdrawn request covers nothing", refusal([row("1")], { coverage: withdrawnElsewhere }), null);
    // The cap is asked after the unit: a quantity in another unit is not comparable to it.
    check(
        "a row in another unit is refused for the unit, whatever it asks for",
        refusal([row("9", { unit: "FT" })]),
        "The item covering HYE-INV-261203-01-01 has to be in EA."
    );

    // ── the words ───────────────────────────────────────────────────────────
    log("");
    log("what the screens say:");
    check("one item waiting", RETROACTIVE_COPY.waiting(1), "1 item on this invoice isn't covered by a PO.");
    check("several", RETROACTIVE_COPY.waiting(2), "2 items on this invoice aren't covered by a PO.");
    check("the strip, one invoice", RETROACTIVE_COPY.strip.heading(1), "1 invoice is waiting for a retroactive request");
    check("  several", RETROACTIVE_COPY.strip.heading(3), "3 invoices are waiting for a retroactive request");
    check("the line under an item on the form", RETROACTIVE_COPY.covers({ invoiceItemId: "HYE-INV-261203-01-01", beyond: 3, unit: "EA" }), "Covers HYE-INV-261203-01-01, up to 3 EA");
    check("  with no unit", RETROACTIVE_COPY.covers({ invoiceItemId: "HYE-INV-261203-01-01", beyond: 3, unit: "" }), "Covers HYE-INV-261203-01-01, up to 3");
    const signer = RETROACTIVE_COPY.signer({ invoiceId: INVOICE, vendorName: "Acme Pipe" });
    assert("the signer's sentence names the invoice and the vendor", signer.includes(INVOICE) && signer.includes("Acme Pipe"));
    assert("  and says the PO is not sent", /isn't sent to the vendor/.test(signer));
    assert("the form's line names the invoice", RETROACTIVE_COPY.form({ invoiceId: INVOICE }).includes(INVOICE));
    check(
        "one request standing on an invoice the office would delete",
        RETROACTIVE_COPY.refusal.deleteInvoice(["HYE-PR-261203-09"]),
        "HYE-PR-261203-09 was raised from this invoice, so it can't be deleted."
    );
    check(
        "  and two",
        RETROACTIVE_COPY.refusal.deleteInvoice(["HYE-PR-261203-09", "HYE-PR-261203-10"]),
        "HYE-PR-261203-09, HYE-PR-261203-10 were raised from this invoice, so it can't be deleted."
    );
    assert("the PO's page says why it is not sent", /retroactive request/.test(RETROACTIVE_COPY.send) && /isn't sent/.test(RETROACTIVE_COPY.send));
    // An order recording one always has its invoice linked, so the withdrawal's
    // `invoice-linked` sentence would send its reader to an unlink no screen offers.
    assert(
        "  and why it cannot be withdrawn, naming no unlink",
        /retroactive request/.test(RETROACTIVE_COPY.withdraw) && /can't be withdrawn/.test(RETROACTIVE_COPY.withdraw) && !/unlink/i.test(RETROACTIVE_COPY.withdraw)
    );
    assert("the PDF's mark says it is not an order to ship", /^RETROACTIVE/.test(RETROACTIVE_COPY.pdf) && /Not an order to ship/.test(RETROACTIVE_COPY.pdf));

    // ── anti-vacuity ────────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — the corpus reaches every refusal the function can give:");
    const corpus = [
        [{ unit: "EA", qty: "1" }],
        [row("1", { invoiceItemRecordId: "recElsewhere" })],
        [row("1"), row("1")],
        [row("1", { unit: "FT" })],
        [row("4")],
    ].map((items) => refusal(items));
    corpus.push(refusal([row("1")], { coverage: heldElsewhere }));
    check("six different refusals", new Set(corpus).size, 6);
    assert("  and none of them is the allowed answer", corpus.every((r) => typeof r === "string" && r.length > 0));
}

if (isMain(import.meta.url)) standalone(title, run);
