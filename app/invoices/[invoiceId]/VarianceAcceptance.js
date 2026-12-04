"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRefusalFocus } from "@/app/components/Controls";
import Instant from "@/app/components/Instant";
import { DAY_FORMAT } from "@/lib/format";
import { ACCEPTANCE_COPY, VARIANCE_COPY, isAcceptableKind } from "@/lib/variance";
import { VARIANCE_WAIT_COPY } from "@/lib/varianceWait";
import { acceptVarianceAction, askSiteAction, declineSiteAskAction, raiseWithVendorAction, reopenVarianceAction } from "./actions";

// AN INVOICE'S VARIANCE AND, FOR AN ADMIN, THE CONTROL THAT ACCEPTS IT (#648).
//
// THE MARK IS WHAT EVERY READER SEES, AND THE CONTROL SITS BESIDE IT. A variance an Admin has
// accepted reads as accepted for everybody who reaches the row — who, when and why with it —
// because what the office decided about an invoice is a fact of the invoice, of the grade
// payment is (#309). `canAccept` is the page's `user.isAdmin`, the screen half of #185's pair
// with `acceptVarianceAction`'s `withAdminAction`, passed as a prop for the reason
// `PaymentSection.js` gives: a branch on the privilege at the page would carry the fact on one
// side and nothing on the other. Only the `Accept` button and its form are behind it.
//
// THE FORM OPENS WHERE THE MARK IS, `Edit payment`'s shape: the opener goes while it is open,
// `Cancel` closes it, and a save closes it by taking its control away — the variance reads
// accepted. The segment is NOT replaced: Next rejects the action's promise with the redirect so
// that `RedirectBoundary` remounts what is under it, and that reaches the boundary only through a
// component still drawn, which `AcceptForm` is not once the new page lands. So this mark keeps
// its state across the press, and since #666 closes a form whose control has gone as it draws,
// or `Reopen` pressed straight after `Accept` brings the reason form back open in place of
// `Accept` and `Raise with vendor` (read in a browser). `Reason` is not `required`: the action
// refuses a blank one — and one of spaces, which the attribute would let through — in the app's
// own words, inside the form.
//
// A REFUSED REASON TAKES THE CARET BACK (#522's rule, `useRefusalFocus`). The submit is disabled
// while the action runs, which drops focus to the page, so the refusal would leave the reader
// nowhere. The action marks a blank reason's refusal `refused: "reason"`; the box says it
// refuses (`data-refused`), carries the sentence as its description, and takes focus once the
// sentence has rendered.
//
// #672 — AND WHAT THE VARIANCE WAITS ON, BESIDE THE SAME BADGE. A quantity variance is not
// accepted any more; the office asks the site for a retroactive request, or raises the variance
// with the vendor, and either wait is a chip after the figures with who started it on a line
// under them (`lib/varianceWait.js:varianceWaits`, resolved on the server with the names).
// `Ask site` and `Raise with vendor` are one press each — nothing is typed — and `Decline`,
// the site's answer, opens the reason form `Accept` does. Every control arrives decided as
// `waits.controls`: the page knows who the reader is, and each action asks again.
//
// #666 — `Reopen` BESIDE AN ACCEPTED BADGE, behind `canAccept` as `Accept` is: one press, no
// reason, the one-press form `Ask site` uses. It is there the moment an acceptance lands, since
// the action's redirect draws the accepted badge with it, so undoing an acceptance made by
// mistake and reopening one accepted long ago are the same control. The line under a badge an
// Admin opened again names them, `Reopened by {name} · {day}`, in `Accepted by`'s shape.

/**
 * The badge, the line under it, and the control — for an item's price or quantity variance.
 * `figures` (#660) is what the variance compared, resolved on the server, beside the badge.
 * `waits` (#672) is `{ chips, notes, controls }`, each chip `{ key, text, href }` and each
 * note `{ key, lead, byName, at, tail }` with the names already resolved.
 */
export function VarianceMark({ kind, state, invoiceId, itemRecordIds, note, canAccept, figures, waits }) {
    // Which reason form is open — `accept` or `decline` — or none.
    const [opened, setOpened] = useState(null);
    const accepted = state === "accepted";
    // #672 — a price variance, open: a quantity variance is not accepted, and since #673 the
    // totals are not a variance this marks.
    const acceptable = !accepted && isAcceptableKind(kind);
    // #666 — the same kinds, accepted: what an Admin accepted, an Admin may take back.
    const reopenable = accepted && isAcceptableKind(kind);
    const controls = waits?.controls ?? {};
    // #666 — A FORM WHOSE CONTROL HAS GONE IS CLOSED, as the mark draws, so it does not come back
    // open when the control does (the header says why the state outlives a press). `Decline`'s
    // too: the ask it answers ends with it, and its `opened` would hide the office's controls.
    if ((opened === "accept" && !(canAccept && acceptable)) || (opened === "decline" && !controls.decline)) {
        setOpened(null);
    }
    return (
        <>
            <span
                className={`ml-1 rounded px-1 text-xs ${
                    accepted ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                }`}
            >
                {accepted ? ACCEPTANCE_COPY.badge[kind] : VARIANCE_COPY[kind]}
            </span>
            {figures && <span className="ml-1 text-xs tabular-nums text-zinc-500">{figures}</span>}
            {(waits?.chips ?? []).map((chip) => (
                <WaitChip key={chip.key} chip={chip} />
            ))}
            {canAccept && acceptable && !opened && (
                <button type="button" onClick={() => setOpened("accept")} className="ml-1 text-xs text-zinc-500 underline">
                    {ACCEPTANCE_COPY.open}
                </button>
            )}
            {canAccept && reopenable && (
                <ReopenForm invoiceId={invoiceId} kind={kind} itemRecordIds={itemRecordIds} />
            )}
            {controls.askSite && !opened && (
                <AskSiteForm invoiceId={invoiceId} itemRecordId={itemRecordIds[0]} />
            )}
            {controls.raiseWithVendor && !opened && (
                <RaiseWithVendorForm invoiceId={invoiceId} kind={kind} itemRecordId={itemRecordIds[0]} />
            )}
            {controls.decline && !opened && (
                <button type="button" onClick={() => setOpened("decline")} className="ml-1 text-xs text-zinc-500 underline">
                    {VARIANCE_WAIT_COPY.decline}
                </button>
            )}
            <AcceptanceNote note={note} />
            {(waits?.notes ?? []).map((line) => (
                <WaitNote key={line.key} note={line} />
            ))}
            {canAccept && acceptable && opened === "accept" && (
                <AcceptForm
                    invoiceId={invoiceId}
                    kind={kind}
                    itemRecordIds={itemRecordIds}
                    onCancel={() => setOpened(null)}
                />
            )}
            {controls.decline && opened === "decline" && (
                <DeclineForm invoiceId={invoiceId} itemRecordId={itemRecordIds[0]} onCancel={() => setOpened(null)} />
            )}
        </>
    );
}

/**
 * A wait beside a badge (#672): `Waiting on vendor · 3d`, `Waiting on site · 2d`, or the stage of
 * the request raised for it, which opens that request where the reader may see it. The chip the
 * page already draws a draft's holder in.
 */
function WaitChip({ chip }) {
    return (
        <span className="ml-1 rounded bg-zinc-200 px-2 py-0.5 text-xs text-zinc-700">
            {chip.href ? (
                <Link href={chip.href} className="underline">
                    {chip.text}
                </Link>
            ) : (
                chip.text
            )}
        </span>
    );
}

/**
 * Who started a wait, or what ended one (#672), `AcceptanceNote`'s line: a lead, the name where
 * the line names somebody, the day in the reader's zone, then a dash and the rest.
 */
function WaitNote({ note }) {
    return (
        <span className="block text-xs text-zinc-500">
            {note.lead}
            {"byName" in note && <> {note.byName || "—"}</>}
            {note.at && (
                <>
                    {" "}
                    <span aria-hidden="true">·</span> <Instant at={note.at} format={DAY_FORMAT} />
                </>
            )}
            {note.tail && <> — {note.tail}</>}
        </span>
    );
}

/**
 * The two controls that act in one press (#672), nothing typed. Each binds its own action, so a
 * refusal lands beside its own badge, as `AcceptForm`'s does.
 */
function AskSiteForm({ invoiceId, itemRecordId }) {
    const [state, formAction, pending] = useActionState(askSiteAction, null);
    return (
        <PressFields
            state={state}
            formAction={formAction}
            pending={pending}
            fields={{ invoiceId, invoiceItemId: itemRecordId }}
            label={VARIANCE_WAIT_COPY.askSite}
            pendingLabel={VARIANCE_WAIT_COPY.asking}
        />
    );
}

function RaiseWithVendorForm({ invoiceId, kind, itemRecordId }) {
    const [state, formAction, pending] = useActionState(raiseWithVendorAction, null);
    return (
        <PressFields
            state={state}
            formAction={formAction}
            pending={pending}
            fields={{ invoiceId, kind, invoiceItemId: itemRecordId }}
            label={VARIANCE_WAIT_COPY.raiseWithVendor}
            pendingLabel={VARIANCE_WAIT_COPY.raising}
        />
    );
}

/**
 * Taking an acceptance back (#666), one press: every member of the row, as `AcceptForm` sends
 * them, since an acceptance was made on all of them at once.
 */
function ReopenForm({ invoiceId, kind, itemRecordIds }) {
    const [state, formAction, pending] = useActionState(reopenVarianceAction, null);
    return (
        <PressFields
            state={state}
            formAction={formAction}
            pending={pending}
            fields={{ invoiceId, kind }}
            itemRecordIds={itemRecordIds}
            label={ACCEPTANCE_COPY.reopen}
            pendingLabel={ACCEPTANCE_COPY.reopening}
        />
    );
}

/**
 * A one-press form: its hidden fields, the button, and the refusal under it. `itemRecordIds`, for
 * a press on a row's every member, `ReasonFields`' own.
 */
function PressFields({ state, formAction, pending, fields, itemRecordIds = [], label, pendingLabel }) {
    return (
        <form action={formAction} className="inline">
            {Object.entries(fields).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value ?? ""} />
            ))}
            {itemRecordIds.map((id) => (
                <input key={id} type="hidden" name="invoiceItemId" value={id} />
            ))}
            <button type="submit" disabled={pending} className="ml-1 text-xs text-zinc-500 underline disabled:opacity-50">
                {pending ? pendingLabel : label}
            </button>
            {state?.error && (
                <span className="mt-1 block rounded border border-red-300 bg-red-50 px-2 py-1 text-xs text-red-700">
                    {state.error}
                </span>
            )}
        </form>
    );
}

/**
 * Who accepted it, when and why — or, for a variance open again, when it was reopened, and who
 * reopened it where an Admin did (#666). The day is the reader's own, as `Recorded by` draws it.
 * `byName` is resolved on the server by `lib/userName.js`, an em dash where the row names nobody.
 */
function AcceptanceNote({ note }) {
    if (!note) return null;
    if (note.kind === "accepted" || note.kind === "undone") {
        return (
            <span className="block text-xs text-zinc-500">
                {note.kind === "accepted" ? ACCEPTANCE_COPY.acceptedBy : ACCEPTANCE_COPY.reopenedBy} {note.byName || "—"}
                {note.at && (
                    <>
                        {" "}
                        <span aria-hidden="true">·</span> <Instant at={note.at} format={DAY_FORMAT} />
                    </>
                )}
                {note.reason && <> — {note.reason}</>}
            </span>
        );
    }
    return (
        <span className="block text-xs text-zinc-500">
            {ACCEPTANCE_COPY.reopened}
            {note.at && (
                <>
                    {" "}
                    <span aria-hidden="true">·</span> <Instant at={note.at} format={DAY_FORMAT} />
                </>
            )}{" "}
            — {ACCEPTANCE_COPY.reopenedWhy}
        </span>
    );
}

/** The reason and the two buttons. One form per mark, so a refusal lands beside its own badge. */
function AcceptForm({ invoiceId, kind, itemRecordIds, onCancel }) {
    const [state, formAction, pending] = useActionState(acceptVarianceAction, null);
    return (
        <ReasonFields
            state={state}
            formAction={formAction}
            pending={pending}
            fields={{ invoiceId, kind }}
            itemRecordIds={itemRecordIds}
            fieldId={`reason-${kind}-${itemRecordIds[0] ?? "invoice"}`}
            submitLabel={ACCEPTANCE_COPY.submit}
            pendingLabel={ACCEPTANCE_COPY.pending}
            onCancel={onCancel}
        />
    );
}

/** The site's answer to the office's ask (#672): a reason, which is what the office takes to the vendor. */
function DeclineForm({ invoiceId, itemRecordId, onCancel }) {
    const [state, formAction, pending] = useActionState(declineSiteAskAction, null);
    return (
        <ReasonFields
            state={state}
            formAction={formAction}
            pending={pending}
            fields={{ invoiceId, invoiceItemId: itemRecordId }}
            fieldId={`decline-${itemRecordId}`}
            submitLabel={VARIANCE_WAIT_COPY.decline}
            pendingLabel={VARIANCE_WAIT_COPY.declining}
            onCancel={onCancel}
        />
    );
}

/**
 * A reason and the two buttons, for either action that takes one: accepting a variance, and since
 * #672 declining the office's ask. The action is bound by the caller, so each refusal is its own.
 */
function ReasonFields({ state, formAction, pending, fields, itemRecordIds = [], fieldId, submitLabel, pendingLabel, onCancel }) {
    const formRef = useRef(null);
    const focusRefused = useRefusalFocus();
    const reasonRefused = state?.refused === "reason";
    const refusalId = `${fieldId}-refusal`;
    // Each refusal is a new state, so pressing again with the box still blank brings it back too.
    useEffect(() => {
        if (state?.refused === "reason") focusRefused(formRef.current);
    }, [state, focusRefused]);
    return (
        <form ref={formRef} action={formAction} className="mt-1 block space-y-1 text-zinc-900">
            {state?.error && (
                <p id={refusalId} className="rounded border border-red-300 bg-red-50 px-2 py-1 text-xs text-red-700">
                    {state.error}
                </p>
            )}
            {Object.entries(fields).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value ?? ""} />
            ))}
            {itemRecordIds.map((id) => (
                <input key={id} type="hidden" name="invoiceItemId" value={id} />
            ))}
            <div data-refused={reasonRefused ? "" : undefined} className="space-y-1">
                <label htmlFor={fieldId} className="block text-xs font-medium">
                    {ACCEPTANCE_COPY.reasonLabel}
                </label>
                <textarea
                    id={fieldId}
                    name="reason"
                    rows={2}
                    autoFocus
                    aria-invalid={reasonRefused || undefined}
                    aria-describedby={reasonRefused ? refusalId : undefined}
                    className="block w-full max-w-md rounded border border-zinc-300 px-2 py-1 text-sm"
                />
            </div>
            <div className="flex items-center gap-3">
                <button
                    type="submit"
                    disabled={pending}
                    className="rounded bg-foreground px-3 py-1 text-xs text-background disabled:opacity-50"
                >
                    {pending ? pendingLabel : submitLabel}
                </button>
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={pending}
                    className="text-xs text-zinc-500 underline disabled:opacity-50"
                >
                    {ACCEPTANCE_COPY.cancel}
                </button>
            </div>
        </form>
    );
}
