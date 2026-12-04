"use client";

import { useEffect, useRef } from "react";
import { useRefusalFocus } from "@/app/components/Controls";
import {
    OTHER_REASON,
    TOTALS_REASONS,
    TOTALS_REASON_COPY,
    TOTALS_REASON_FIELDS,
    refusesTotalsReason,
} from "@/lib/invoiceTotals";

// WHY THE TOTALS DIFFER, ASKED UNDER THE TWO FIGURES ON BOTH INVOICE FORMS (#673). A form draws
// this while its Invoice Total and its calculated total disagree, under the sentence saying so;
// the reader corrects the figures, which takes it away, or chooses a reason, and `Other` opens a
// box for what it is. The choice and the box are the form's state, handed in, since the edit
// form shows the stored reason only while the difference it was given for stands
// (`lib/invoiceTotals.js:storedReasonHolds`).
//
// NEITHER CONTROL IS `required`. The action refuses a save with no reason, or `Other` with
// nothing typed, in the app's own words, and the refusal is drawn here beside the two rather than
// at the top of the form, which may be a screen away. Focus follows it to the control it names
// (#522), once the sentence has rendered — `useRefusalFocus` reaches a `select` since #673.
//
// The look is the forms' own: their field class, handed in, and the red box `ReasonFields` draws
// a refusal in on the invoice's page.
export default function TotalsReason({ state, reason, onReason, notes, onNotes, fieldClass }) {
    const boxRef = useRef(null);
    const focusRefused = useRefusalFocus();
    const refused = refusesTotalsReason(state) ? state.refused : null;
    // Each refusal is a new state, so pressing again with nothing chosen brings it back too.
    useEffect(() => {
        if (refused) focusRefused(boxRef.current);
    }, [state, refused, focusRefused]);
    const refusalId = "totals-reason-refusal";
    const describedBy = (field) => (refused === field ? refusalId : undefined);
    return (
        <div ref={boxRef} className="mt-2 space-y-2">
            <div data-refused={refused === TOTALS_REASON_FIELDS.reason ? "" : undefined}>
                <label htmlFor={TOTALS_REASON_FIELDS.reason} className="block text-sm font-medium">
                    {TOTALS_REASON_COPY.label}
                </label>
                <select
                    id={TOTALS_REASON_FIELDS.reason}
                    name={TOTALS_REASON_FIELDS.reason}
                    value={reason}
                    onChange={(e) => onReason(e.target.value)}
                    aria-invalid={refused === TOTALS_REASON_FIELDS.reason || undefined}
                    aria-describedby={describedBy(TOTALS_REASON_FIELDS.reason)}
                    className={fieldClass}
                >
                    <option value="" disabled>
                        {TOTALS_REASON_COPY.choose}
                    </option>
                    {TOTALS_REASONS.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                </select>
            </div>
            {reason === OTHER_REASON && (
                <div data-refused={refused === TOTALS_REASON_FIELDS.notes ? "" : undefined}>
                    <label htmlFor={TOTALS_REASON_FIELDS.notes} className="block text-sm font-medium">
                        {TOTALS_REASON_COPY.notesLabel}
                    </label>
                    <textarea
                        id={TOTALS_REASON_FIELDS.notes}
                        name={TOTALS_REASON_FIELDS.notes}
                        rows={2}
                        value={notes}
                        onChange={(e) => onNotes(e.target.value)}
                        aria-invalid={refused === TOTALS_REASON_FIELDS.notes || undefined}
                        aria-describedby={describedBy(TOTALS_REASON_FIELDS.notes)}
                        className={fieldClass}
                    />
                </div>
            )}
            {refused && (
                <p id={refusalId} className="rounded border border-red-300 bg-red-50 px-2 py-1 text-xs text-red-700">
                    {state.error}
                </p>
            )}
        </div>
    );
}
