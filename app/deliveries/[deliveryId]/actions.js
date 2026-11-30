"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { after } from "next/server";
import { requireUser, withAdminAction } from "@/lib/authz";
import { TABLES } from "@/lib/airtable/client";
import {
    getDeliveryById,
    replaceDeliveryPhoto,
    updateDelivery,
} from "@/lib/airtable/deliveries";
import { getDeliveryItemsByRecordIds } from "@/lib/airtable/deliveryItems";
import { getDeliveriesByRecordIds } from "@/lib/airtable/deliveries";
import { confirmIngestThenDelete } from "@/lib/blobIngest";
import { isOurBlobUrl } from "@/lib/fileSource";
import { describeOveragePreview } from "@/lib/overage";
import { createOverageDraft, getOverageContext } from "@/lib/overage.server";
import { canAccessJobDeliveries } from "@/lib/deliveryAccess";
import { correctionRefusalText } from "@/lib/deliveryAddress";
import { correctDeliveryAddress } from "@/lib/deliveryAddress.server";
import { deleteDeliveryAsUser } from "@/lib/deliveryDelete";
import { LINK_COPY, linkRefusalText } from "@/lib/deliveryLink";
import { linkDeliveryItemToOrder } from "@/lib/deliveryLink.server";
import { withOpsLabel } from "@/lib/airtableOps";

// Every export below but one gates on requireUser() and then compares per record, so
// none of lib/authz.js's role wrappers fits — the axis is Job membership or authorship,
// not a role. Same shape as withdrawPOAction (#138); each is listed as a requireUser
// exemption with that reason in scripts/tests/offline/authz-structure.mjs. The one is
// #277's link, which is the office's and takes withAdminAction.

/**
 * Resolve a delivery the caller is allowed to touch, or a refusal.
 *
 * A delivery on a Job the caller cannot reach reads exactly like one that does
 * not exist — never confirm that a record exists outside someone's scope, the
 * same posture the PR and PO detail pages take.
 */
async function loadForEdit(user, deliveryId) {
    const delivery = await getDeliveryById(deliveryId);
    if (!delivery) return { error: "That delivery no longer exists." };
    if (!canAccessJobDeliveries(user, delivery.job?.[0])) {
        return { error: "That delivery no longer exists." };
    }
    return { delivery };
}

/**
 * Edit the received date and the note in place.
 *
 * These two, the photo and the address (#680) are the only editable things on a
 * delivery. The item, the quantity, the vendor and the PO are not: changing any of
 * them changes what the delivery was allocated against, which would mean re-running
 * allocation and mutating or destroying existing Delivery Items. There is
 * deliberately no allocation-editing UI, so putting one right means delete and
 * re-enter.
 */
export async function updateDeliveryAction(prevState, formData) {
    return withOpsLabel("updateDeliveryAction", async () => {
        const user = await requireUser();
        const deliveryId = formData.get("deliveryId");
        const receivedDate = formData.get("receivedDate");
        const notes = formData.get("notes") || "";

        if (!receivedDate) return { error: "Received Date is required." };

        const loaded = await loadForEdit(user, deliveryId);
        if (loaded.error) return loaded;

        try {
            await updateDelivery(loaded.delivery.id, { receivedDate, notes });
        } catch (err) {
            console.error("updateDeliveryAction failed", err);
            return { error: "Something went wrong saving this delivery. Please try again." };
        }

        redirect(`/deliveries/${encodeURIComponent(deliveryId)}`);
    });
}

/**
 * Attach a freshly uploaded packing list photo to a delivery recorded with none (#700), or swap
 * the one it holds for it.
 *
 * A separate action from the one above rather than one combined save, and that is
 * #142's rule made structural: a save path that rebuilt the attachment from
 * whatever url the form was carrying is exactly how a photo gets lost, because
 * re-submitting an url Airtable issued returns success and silently empties the
 * field once it has expired. Here a photo write happens only when the recorder
 * actually uploaded a new file, and replaceDeliveryPhoto refuses any url that is
 * not a fresh Blob upload, so the failure mode is unreachable rather than merely
 * avoided.
 */
export async function replaceDeliveryPhotoAction(prevState, formData) {
    return withOpsLabel("replaceDeliveryPhotoAction", async () => {
        const user = await requireUser();
        const deliveryId = formData.get("deliveryId");
        const url = formData.get("packingListUrl");
        const filename = formData.get("packingListFilename");

        if (!url) return { error: "Upload a photo first." };
        // Issue #438 — refused here in the sentence a missing photo gets, before the
        // delivery is read, rather than left to replaceDeliveryPhoto's throw, which
        // reached a reader as "Something went wrong". The throw stays behind this as
        // the backstop; the real reason is logged — createDirectPurchaseAction's
        // shape.
        if (!isOurBlobUrl(url)) {
            console.error("replaceDeliveryPhotoAction refused a packing list url that is not on our Blob store");
            return { error: "Upload a photo first." };
        }

        const loaded = await loadForEdit(user, deliveryId);
        if (loaded.error) return loaded;

        let updated;
        try {
            updated = await replaceDeliveryPhoto(loaded.delivery.id, { url, filename });
        } catch (err) {
            console.error("replaceDeliveryPhotoAction failed", err);
            // #700 — in the words of what was pressed: a delivery holding none was attaching one.
            const verb = (loaded.delivery.packingListFile ?? []).length > 0 ? "replacing" : "attaching";
            return { error: `Something went wrong ${verb} the photo. Please try again.` };
        }

        // Issue #140 — the write succeeded, so Airtable now holds the new photo and
        // the uploaded object has served its purpose. Outside any rollback and
        // scheduled rather than awaited, for the same reasons as every other upload
        // path. The photo Airtable previously held, where there was one, is simply
        // overwritten, which is what the recorder asked for; its Blob object was already
        // deleted after its own ingest, so nothing is orphaned by the swap.
        after(() =>
            confirmIngestThenDelete([
                {
                    table: TABLES.DELIVERIES,
                    recordId: updated.id,
                    field: "Packing List File",
                    blobUrl: url,
                    attachmentId: updated.packingListFile?.[0]?.id,
                    label: `packing list ${updated.deliveryId}`,
                },
            ])
        );

        redirect(`/deliveries/${encodeURIComponent(deliveryId)}`);
    });
}

/**
 * Correct the delivery's address to another of its job's (#680).
 *
 * A thin wrapper, `deleteDeliveryAction`'s arrangement: who may, every refusal, the
 * stock read on either side of the write and the activity row are
 * `lib/deliveryAddress.server.js:correctDeliveryAddress`, so a script can call the
 * real guard. This adds the session and the landing. Whoever may record a delivery
 * on the job may correct one — `canAccessJobDeliveries`, the job open — which no
 * role wrapper covers.
 *
 * A PAGE DRAWN BEFORE THE ADDRESS CHANGED REFRESHES AS IT REFUSES (#378): the form
 * names the address it was drawn with, and a correction made since leaves its
 * screen saying something false, so the refusal comes with the screen as it stands.
 */
export async function correctDeliveryAddressAction(prevState, formData) {
    return withOpsLabel("correctDeliveryAddressAction", async () => {
        const user = await requireUser();
        const deliveryId = formData.get("deliveryId") || "";

        let result;
        try {
            result = await correctDeliveryAddress({
                deliveryId,
                chosenAddressId: formData.get("addressRecordId") || "",
                shownAddressId: formData.get("shownAddressId") || "",
                actingUser: user,
            });
        } catch (err) {
            console.error("correctDeliveryAddressAction failed", err);
            return { error: correctionRefusalText("failed") };
        }
        if (result.reason === "moved") refresh();
        if (result.error) return { error: result.error };

        redirect(`/deliveries/${encodeURIComponent(result.deliveryId)}`);
    });
}

/**
 * Link an item the delivery recorded with no order to an order (#277) — the office's, so the one
 * export in this file a role wrapper fits: an Admin reaches every job's deliveries, and nothing
 * else is asked of the reader. Everything else is `lib/deliveryLink.server.js:linkDeliveryItemToOrder`,
 * this file's arrangement for the address correction: the reads, the refusals, the writes and the
 * activity row, so a later issue linking a retroactive order (#674) calls the same function.
 *
 * A PAGE DRAWN BEFORE THE ITEM WAS LINKED, OR BEFORE ITS ORDER LEFT THE CHOICE, REFRESHES AS IT
 * REFUSES (#378): the item's `No order` and the dialog's orders are the screen's claims, and a
 * refusal leaving them standing would contradict itself. A reader who is no longer the office is
 * shown the page they may see.
 */
export const linkDeliveryItemToOrderAction = withAdminAction(() => {
    refresh();
    return { error: LINK_COPY.noAccess };
}, linkDeliveryItemToOrderHandler);

async function linkDeliveryItemToOrderHandler(prevState, formData) {
    return withOpsLabel("linkDeliveryItemToOrderAction", async () => {
        const user = await requireUser();

        let result;
        try {
            result = await linkDeliveryItemToOrder({
                deliveryId: String(formData.get("deliveryId") ?? ""),
                deliveryItemRecordId: String(formData.get("deliveryItemRecordId") ?? ""),
                poRecordId: String(formData.get("poRecordId") ?? ""),
                actingUser: user,
            });
        } catch (err) {
            console.error("linkDeliveryItemToOrderAction failed", err);
            return { error: linkRefusalText("failed") };
        }
        if (result.reason === "linked" || result.reason === "not-on-order") refresh();
        if (result.error) return { error: result.error };

        redirect(`/deliveries/${encodeURIComponent(result.deliveryId)}`);
    });
}

// #210's `attachDeliveryInvoiceAction` AND `detachDeliveryInvoiceAction` STOOD HERE and
// went with the pairing they wrote (#640): invoices and deliveries meet only through
// the ordered items both name, so there is no link to attach or detach.

/**
 * Delete a delivery and its delivery items.
 *
 * Deliberately a thin wrapper: everything that decides anything (authorship or
 * Admin) and the write itself live in lib/deliveryDelete.js, so the guard this
 * action enforces is the same object a verification script can call directly.
 * This file contributes only the two things that cannot leave Next — the session
 * gate and the redirect. Same arrangement as withdrawPOAction.
 */
export async function deleteDeliveryAction(prevState, formData) {
    return withOpsLabel("deleteDeliveryAction", async () => {
        const user = await requireUser();
        const deliveryId = formData.get("deliveryId");

        const delivery = await getDeliveryById(deliveryId);
        if (!delivery) return { error: "That delivery no longer exists." };
        // Job scope first, so someone outside it learns nothing about who recorded
        // what — the authorship comparison happens inside the shared write path.
        if (!canAccessJobDeliveries(user, delivery.job?.[0])) {
            return { error: "That delivery no longer exists." };
        }

        const result = await deleteDeliveryAsUser({ deliveryRecordId: delivery.id, actingUser: user });
        if (result.error) return result;

        redirect("/deliveries");
    });
}

/**
 * Raise the overage request for one over-delivery (#167).
 *
 * JOB-SCOPED, not office-gated, per the issue: raising the request is site work.
 * That was a NARROWING of #166, which withheld invoice existence from site staff on
 * the deliveries LIST while this affordance and its preview deliberately revealed
 * that the over-delivered ordered item is invoiced, by which invoice and at what unit
 * price, because none of that can be hidden from someone raising a request quoted
 * from it. #211 THEN RELEASED THE LIST COLUMN TO EVERY VIEWER, so this is no longer
 * an exception to anything — the reasoning is kept because it is what the
 * disclosure here rests on, not because the contrast survives.
 *
 * RE-AUTHORIZES AND RE-DERIVES EVERYTHING. A Server Action is callable directly, so
 * the button having rendered proves nothing: the Job check runs again and
 * getOverageContext recomputes eligibility from a fresh read. A PO withdrawn or a
 * request raised in another tab while this page sat open lands here as a refusal
 * rather than a second Draft.
 */
export async function createOverageDraftAction(prevState, formData) {
    return withOpsLabel("createOverageDraftAction", async () => {
        const user = await requireUser();
        const deliveryItemId = formData.get("deliveryItemId");
        if (!deliveryItemId) return { error: "Nothing to correct." };

        const [row] = await getDeliveryItemsByRecordIds([deliveryItemId]);
        if (!row) return { error: "That delivery item no longer exists." };

        const delivery = row.delivery?.[0]
            ? (await getDeliveriesByRecordIds([row.delivery[0]]))[0]
            : null;
        if (!delivery || !canAccessJobDeliveries(user, delivery.job?.[0])) {
            return { error: "That delivery no longer exists." };
        }

        const context = (
            await getOverageContext([row], {
                deliveryIds: new Map([[delivery.id, delivery.deliveryId]]),
            })
        ).get(row.id);
        if (!context?.eligibility?.eligible) {
            // The pure module already words every refusal, so the action does not
            // invent a second phrasing for the same state.
            const [message] = describeOveragePreview(context?.eligibility ?? {}, context?.facts ?? {});
            return { error: message?.text ?? "This over-delivery cannot be corrected." };
        }

        if (!context.originalPR) return { error: "Couldn't find the request behind that order." };

        let result;
        try {
            result = await createOverageDraft({
                user,
                delivery,
                row,
                orderedItem: context.orderedItem,
                invoice: context.invoice,
                originalPR: context.originalPR,
            });
        } catch (err) {
            console.error("createOverageDraftAction failed", err);
            return { error: "Couldn't open the request draft. Please try again." };
        }

        // Issue #140 — the END of this action's transaction, which is here: every write
        // has landed, so Airtable has the quotation file and the Blob object can go.
        // Never inside createOverageDraft, whose rollback has to leave the same url
        // available to a retry. Scheduled rather than awaited, which also survives the
        // redirect below throwing.
        after(() => confirmIngestThenDelete(result.blobCleanups));

        // Straight into the existing Draft resume path (#72), which loadPRDraft
        // hydrates — including the signer chain, so a requester can add whoever the
        // copy dropped for being inactive.
        redirect(`/prs/new?draft=${encodeURIComponent(result.pr.prId)}`);
    });
}
