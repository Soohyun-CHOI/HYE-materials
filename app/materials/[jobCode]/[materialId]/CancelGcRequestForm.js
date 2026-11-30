"use client";

import { startTransition, useActionState, useState } from "react";
import { GC_REQUEST_COPY } from "@/lib/gcRequest";
import { cancelGcRequestAction } from "./actions";
import { useReaderTimeZone } from "./readerDay";

const COPY = GC_REQUEST_COPY.cancel;

/**
 * Cancel what a request to GC has not yet received (#693): all of it unless fewer are typed, as
 * `CancelSendForm` takes back a send. `IssueForm`'s shape — sent from `onSubmit`, held while in
 * flight, a refusal over the field — and what it did is said by arriving (#321): the page redraws with
 * the request's new remainder and the activity row recording the cancel. Its day is the reader's
 * today, in the zone the press sends.
 */
export default function CancelGcRequestForm({ jobRecordId, requestRecordId, remaining, unit }) {
    const [state, formAction, pending] = useActionState(cancelGcRequestAction, null);
    const [qty, setQty] = useState(String(remaining));
    const timeZone = useReaderTimeZone();
    const id = `cancel-gc-${requestRecordId}`;

    function handleSubmit(event) {
        event.preventDefault();
        if (pending) return; // a second press while the first is on its way
        const form = new FormData(event.currentTarget);
        startTransition(() => formAction(form));
    }

    return (
        <form onSubmit={handleSubmit} className="mt-2 flex flex-wrap items-end gap-3">
            <input type="hidden" name="jobRecordId" value={jobRecordId} />
            <input type="hidden" name="requestRecordId" value={requestRecordId} />
            <input type="hidden" name="timeZone" value={timeZone} />
            {state?.error ? (
                <p role="alert" className="basis-full rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {state.error}
                </p>
            ) : null}
            <div>
                <label htmlFor={`${id}-qty`} className="block text-sm font-medium">
                    {COPY.qty}
                    {unit ? ` (${unit})` : ""}
                </label>
                <input
                    id={`${id}-qty`}
                    name="qty"
                    inputMode="numeric"
                    autoComplete="off"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="mt-1 w-28 rounded border border-zinc-300 px-3 py-2"
                />
            </div>
            <button type="submit" disabled={pending} className="rounded border border-zinc-300 px-4 py-2 text-sm disabled:opacity-60">
                {pending ? COPY.busy : COPY.submit}
            </button>
        </form>
    );
}
