// A delivery's activity (#680): what `Delivery Log` records has happened to a recorded delivery,
// and every word its page says about it.
//
// TWO EVENTS. `Address corrected` is #680's: the delivery's address was corrected from one of its
// job's addresses to another, which moves its stock with it. `Order attached` is #277's: the office
// linked an item recorded with no order to an order (`lib/deliveryLink.js`), which moves no stock.
// The stored choice keeps #680's word, made with the select because Airtable writes a select's
// choices only when the field is made; the screen says `Linked to`, the design's verb for the act
// (`Link to an order`), and a screen word is not a field name (`docs/notes/naming.md`).
//
// PURE AND OFFLINE-SAFE: `lib/airtable/deliveryLog.js` takes the events from here, the page its
// rows and words, and the offline tier pins both.

/** `Delivery Log."Event"`'s choices. #680 writes the first and #277 the second. */
export const DELIVERY_LOG_EVENTS = Object.freeze({
    ADDRESS_CORRECTED: "Address corrected",
    ORDER_ATTACHED: "Order attached",
});

/** Every word the delivery's activity says. */
export const DELIVERY_ACTIVITY_COPY = Object.freeze({
    heading: "Activity",
    addressCorrected: (from, to) => `Address corrected from ${from} to ${to}`,
    orderAttached: (poId, label) => `Linked to ${poId}${label ? ` · ${label}` : ""}`,
    by: (name) => `by ${name}`,
});

/**
 * The delivery's activity, newest first: one row per `Delivery Log` row — `{ key, text, by, at }`,
 * `by` the person's id and `at` the instant, for the page to name and draw. An address or an order
 * the base no longer resolves reads as an em dash rather than an id, a material the delivery no
 * longer holds goes unnamed, and an event with no words here reads as itself.
 */
export function deliveryActivity(entries, addressLabelById, { poIdById = new Map(), materialLabelById = new Map() } = {}) {
    const label = (link) => addressLabelById.get((link ?? [])[0]) ?? "—";
    const text = (entry) => {
        if (entry.event === DELIVERY_LOG_EVENTS.ADDRESS_CORRECTED) {
            return DELIVERY_ACTIVITY_COPY.addressCorrected(label(entry.formerAddress), label(entry.address));
        }
        if (entry.event === DELIVERY_LOG_EVENTS.ORDER_ATTACHED) {
            return DELIVERY_ACTIVITY_COPY.orderAttached(
                poIdById.get((entry.po ?? [])[0]) ?? "—",
                materialLabelById.get((entry.material ?? [])[0]) ?? null
            );
        }
        return String(entry.event ?? "");
    };
    return [...(entries ?? [])]
        .sort((a, b) => String(b.eventAt ?? "").localeCompare(String(a.eventAt ?? "")) || String(b.deliveryLogId ?? "").localeCompare(String(a.deliveryLogId ?? ""), "en", { numeric: true }))
        .map((entry) => ({
            key: entry.id,
            text: text(entry),
            by: (entry.recordedBy ?? [])[0] ?? null,
            at: entry.eventAt ?? null,
        }));
}
