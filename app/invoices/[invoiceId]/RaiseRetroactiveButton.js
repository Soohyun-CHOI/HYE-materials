"use client";

import { useActionState } from "react";
import { RETROACTIVE_COPY } from "@/lib/retroactiveRequest";
import { raiseRetroactiveRequestAction } from "./actions";

/**
 * The control that raises a retroactive request from this invoice (#674). The press lands on
 * the draft it opened, so a refusal is the only thing this draws besides the button; the words
 * are lib/retroactiveRequest.js's.
 */
export default function RaiseRetroactiveButton({ invoiceId }) {
    const [state, formAction, pending] = useActionState(raiseRetroactiveRequestAction, null);

    return (
        <form action={formAction} className="mt-2">
            <input type="hidden" name="invoiceId" value={invoiceId} />
            <button
                type="submit"
                disabled={pending}
                className="rounded bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-50"
            >
                {pending ? RETROACTIVE_COPY.raising : RETROACTIVE_COPY.raise}
            </button>
            {state?.error && <p className="mt-1 text-xs text-red-700">{state.error}</p>}
        </form>
    );
}
