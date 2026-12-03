// The chips #166's two list columns render.
//
// RENAMED FROM DeliveryChips.js BY #181, when it also held `QualifierMarker`, the `!`
// that composed WITH a chip rather than being one; `Marks` was the word both fit
// under. The marker went with its last caller, #167's overage button, in #674, and the
// name stays true: a chip is a mark too.
//
// ONE FILE FOR BOTH LISTS because the two columns are one idea at two ends: the
// invoice list says whether what was invoiced has been delivered, the deliveries
// list whether what was delivered has been invoiced. A reader crossing between them
// should recognize the shape, so a tone means the same thing on both — complete,
// partial, or neither — and neither list carries a palette of its own.
//
// Presentational only: no hooks, no imports beyond React's JSX, so a Server
// Component (the invoice list) and a Client Component (the deliveries list) can
// both use it. The semantic tone comes from lib/deliveryStatus.js; the colors are
// here, because which green is a rendering decision and "this is the complete
// state" is not.

const TONE_CLASS = {
    complete: "bg-green-100 text-green-800",
    partial: "bg-amber-100 text-amber-800",
    // A `variance` tone stood here (#232), red for the `Delivery variance` chip — an
    // error, kept off `partial`'s amber so the palette would not say a stage and an
    // error in one color. It went with that chip (#640): no chip value is an error now.
    none: "bg-zinc-100 text-zinc-600",
};

/**
 * One status chip — a closed set of values, the way an Airtable single select is.
 *
 * `absent` is deliberately NOT a chip. It means the comparison was never made
 * (every invoice item was free text), and dressing "we did not measure" as a
 * value would put it in the same set as the three that are measurements.
 */
export function StatusChip({ chip }) {
    if (!chip) return <span className="text-zinc-500">—</span>;
    if (chip.tone === "absent") return <span className="text-zinc-500">{chip.text}</span>;

    return (
        <span
            className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium ${TONE_CLASS[chip.tone]}`}
        >
            {chip.text}
        </span>
    );
}
