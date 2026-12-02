"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { Button, Choice, Field } from "@/app/components/Controls";
import { DialogActions, DialogBody, DialogFrame } from "@/app/components/DialogFrame";
import { LINK_COPY } from "@/lib/deliveryLink";
import { linkDeliveryItemToOrderAction } from "./actions";

/**
 * The office's `Link to an order` for one item a delivery recorded with no order (#277), on the
 * design's dialog frame — the frame any screen may call since #258, and the old one is a list that
 * only shrinks (`offline/dialog-frame.mjs`). The page around it stands in `UndrawnPage` until the
 * delivery screens are drawn; the dialog's words are the design's 2b.
 *
 * `options` are the orders `lib/deliveryLink.js:linkOptions` offers, shaped by the page as the
 * choice's `{ value, label, note }`: the order's id, then its vendor, where it ships and what is
 * undelivered on it of the item. The server plans the link again from a fresh read, so what is
 * offered here is what the screen shows and not what the server trusts.
 *
 * SENT FROM `onSubmit` IN A TRANSITION, NOT A `<form action>`: React 19's form action resets a
 * controlled choice when it returns (#675). A link that lands redirects to the delivery, drawn again
 * with the item's order; a refusal stands above the actions until the reader closes the dialog.
 */
export default function LinkOrderDialog({ deliveryId, deliveryItemRecordId, context, heading, options }) {
    const refusalId = useId();
    const [open, setOpen] = useState(false);
    const [poRecordId, setPoRecordId] = useState("");
    const [pressed, setPressed] = useState(false);
    const [state, linkAction, pending] = useActionState(linkDeliveryItemToOrderAction, {});

    const submit = (event) => {
        event.preventDefault();
        if (!poRecordId) {
            setPressed(true);
            return;
        }
        const formData = new FormData(event.currentTarget);
        startTransition(() => linkAction(formData));
    };

    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className="text-sm underline">
                {LINK_COPY.open}
            </button>
            <DialogFrame
                open={open}
                onClose={() => setOpen(false)}
                busy={pending}
                title={LINK_COPY.open}
                subtitle={context}
                onSubmit={submit}
                // 0l's 480, a dialog that picks from a list, for the orders' notes.
                wide
            >
                <input type="hidden" name="deliveryId" value={deliveryId} />
                <input type="hidden" name="deliveryItemRecordId" value={deliveryItemRecordId} />
                <DialogBody>
                    <Field label={heading} labelAs="span" refusal={pressed && !poRecordId ? LINK_COPY.refusals.unchosen : null}>
                        {/* The orders can grow past seven, so the list stops at a form's lane
                            (Invoices 0a.43, #706). */}
                        <Choice
                            name="poRecordId"
                            options={options}
                            value={poRecordId}
                            onChange={setPoRecordId}
                            placeholder={LINK_COPY.unchosen}
                            lane
                        />
                    </Field>
                </DialogBody>
                <DialogActions refusal={state?.error} refusalId={refusalId}>
                    <Button variant="secondary" onClick={() => setOpen(false)}>
                        {LINK_COPY.cancel}
                    </Button>
                    <Button type="submit" busyLabel={LINK_COPY.busy}>
                        {LINK_COPY.submit}
                    </Button>
                </DialogActions>
            </DialogFrame>
        </>
    );
}
