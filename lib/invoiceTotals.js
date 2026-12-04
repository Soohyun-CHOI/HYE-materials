/**
 * SETTLING A TOTALS DIFFERENCE WHILE ENTERING THE INVOICE (#673): the reasons a person entering
 * or editing an invoice may give for the vendor's Invoice Total differing from the sum of what
 * they typed in from it, the sum itself, when a save is refused for want of one, and what a save
 * writes.
 *
 * WHY HERE AND NOT AN OPEN ITEM. A vendor rarely adds a total up wrong, so the difference is
 * nearly always something on the document the items do not carry — a discount, a fee, rounding —
 * and the only person who knows which is the one holding the document. So the question is asked
 * on the entry and edit screens, before the save: correct the figures, or choose a reason and
 * save as it is. Nothing is left for an Admin to accept afterwards, and the invoice detail states
 * the reason under the Invoice Total. Price and quantity variances are not this: they compare
 * the invoice with its order, and stay `lib/variance.js`'s and `lib/varianceWait.js`'s.
 *
 * ONE SUM FOR THE FOUR PLACES THAT ASK (`invoiceSum`). Both forms show it as `Calculated total`
 * and decide from it whether to ask; both actions decide from it, before their first write,
 * whether to refuse. The stored `Calculated Total` is Airtable's formula over the same four terms
 * and is what `Totals Differ` is set from after the items are linked; the two agree because every
 * figure is a whole number of cents (`lib/variance.js`, #254, #405) and the half-cent rule is
 * `checkTotalsDiffer`'s alone. An edit's sum is its own action's: the quantity each item will add
 * up to once its writes land, times the unit price the save gives every share of it.
 *
 * WHAT A SAVE WRITES (`totalsReasonWrite`): a reason, its notes, who and when, while the totals
 * differ; nothing while they agree, and an edit that makes them agree empties all four. An edit
 * that leaves the reason, its notes and the difference as they were keeps who chose it and when,
 * so correcting a Due Date does not make the editor the one who explained the totals; one that
 * changes the difference asks again, and the edit form shows the stored reason only while the
 * difference it was given for stands (`storedReasonHolds`).
 *
 * The fields are `Invoices."Totals Reason"`, `"Totals Reason Notes"`, `"Totals Explained By"` and
 * `"Totals Explained At"`, written by `lib/airtable/invoices.js`; `TOTALS_REASONS` is the select's
 * list, in its order. Imports only `lib/variance.js`, which imports nothing, so both forms reach it.
 */
import { checkTotalsDiffer } from "./variance.js";

/** The reason that takes a description, required with it. */
export const OTHER_REASON = "Other";

/**
 * `Invoices."Totals Reason"`'s choices, in order. `Surcharge or fee` is a charge with no field of its
 * own — never shipping, tariff or sales tax, which have theirs and belong in them.
 */
export const TOTALS_REASONS = ["Discount or credit", "Surcharge or fee", "Rounding", "Vendor's math error", OTHER_REASON];

/**
 * The two controls' names, which are also what a refusal names for the form to take focus to
 * (#522): the field a form sends and the field an action refuses are one string.
 */
export const TOTALS_REASON_FIELDS = { reason: "totalsReason", notes: "totalsReasonNotes" };

/** Whether an action's answer refuses one of the two, so the form draws it beside them. */
export function refusesTotalsReason(state) {
    return Object.values(TOTALS_REASON_FIELDS).includes(state?.refused);
}

const figure = (value) => (Number.isFinite(value) ? value : 0);

/**
 * Items subtotal + Shipping Fee + Tariff + Sales Tax, a blank or unreadable figure counting as 0 —
 * `Invoices."Calculated Total"`'s formula, as both forms and both actions compute it before
 * anything is stored. A term a form has not added is handed as 0.
 */
export function invoiceSum({ itemsSubtotal, shippingFee, tariff, salesTax }) {
    return figure(itemsSubtotal) + figure(shippingFee) + figure(tariff) + figure(salesTax);
}

/**
 * Whether the reason an invoice holds still answers the difference on the screen: the difference
 * it was given for, the stored Invoice Total less the stored Calculated Total, is the one the
 * figures make now, to the half cent. False where it holds none.
 */
export function storedReasonHolds(stored, invoiceTotal, calculatedTotal) {
    if (!stored?.totalsReason) return false;
    const before = figure(stored.invoiceTotal) - figure(stored.calculatedTotal);
    return !checkTotalsDiffer(before, figure(invoiceTotal) - figure(calculatedTotal));
}

/**
 * The refusal of a save whose totals differ and that gives no reason, or `Other` with nothing
 * typed: `{ error, refused }`, the field named for the form to take focus to (#522), or null.
 * Totals that agree need no reason, and whatever was sent is not written.
 */
export function totalsReasonRefusal({ invoiceTotal, calculatedTotal, reason, notes }) {
    if (!checkTotalsDiffer(figure(invoiceTotal), figure(calculatedTotal))) return null;
    if (!TOTALS_REASONS.includes(reason)) {
        return { error: TOTALS_REASON_COPY.refusals.reason, refused: TOTALS_REASON_FIELDS.reason };
    }
    if (reason === OTHER_REASON && !String(notes ?? "").trim()) {
        return { error: TOTALS_REASON_COPY.refusals.notes, refused: TOTALS_REASON_FIELDS.notes };
    }
    return null;
}

/**
 * What a save writes to the four fields, once `totalsReasonRefusal` has passed it: `undefined`
 * leaves them, `null` empties them, `{ reason, notes }` writes the reason with the saver and the
 * moment. `stored` is the invoice before an edit; an entry has none. Notes are kept for `Other`
 * alone.
 */
export function totalsReasonWrite({ invoiceTotal, calculatedTotal, reason, notes, stored = null }) {
    if (!checkTotalsDiffer(figure(invoiceTotal), figure(calculatedTotal))) {
        return stored?.totalsReason ? null : undefined;
    }
    const next = { reason, notes: reason === OTHER_REASON ? String(notes ?? "").trim() : "" };
    const unchanged =
        storedReasonHolds(stored, invoiceTotal, calculatedTotal) &&
        stored.totalsReason === next.reason &&
        (stored.totalsReasonNotes || "") === next.notes;
    return unchanged ? undefined : next;
}

/**
 * The line under an invoice's total on its detail, or null: an invoice saved with its totals
 * differing and a reason for it. `sum` is the stored Calculated Total, `gap` how far it is from
 * the Invoice Total and `more` which side; `reason` is the word, or what was typed for `Other`.
 */
export function totalsExplanation(invoice) {
    if (!invoice?.totalsDiffer || !TOTALS_REASONS.includes(invoice.totalsReason)) return null;
    const sum = figure(invoice.calculatedTotal);
    const gap = sum - figure(invoice.invoiceTotal);
    return {
        sum,
        gap: Math.abs(gap),
        more: gap > 0,
        reason: invoice.totalsReason === OTHER_REASON ? invoice.totalsReasonNotes || OTHER_REASON : invoice.totalsReason,
        by: invoice.totalsExplainedBy?.[0] ?? null,
        at: invoice.totalsExplainedAt ?? null,
    };
}

/** What the two forms and the detail say about a reason. */
export const TOTALS_REASON_COPY = {
    label: "Reason for the difference",
    choose: "Choose a reason",
    notesLabel: "Describe the reason",
    refusals: {
        reason: "Choose a reason for the difference, or correct the figures.",
        notes: "Describe the reason.",
    },
    /** `The figures above add up to $1,710.00, $90.00 more than the Invoice Total.` — handed formatted. */
    detail: ({ sum, gap, more }) => `The figures above add up to ${sum}, ${gap} ${more ? "more" : "less"} than the Invoice Total.`,
    /** `Explained by {name} · {day} — {reason}`: the day is an `Instant`, drawn in the reader's zone. */
    explainedBy: "Explained by",
};
