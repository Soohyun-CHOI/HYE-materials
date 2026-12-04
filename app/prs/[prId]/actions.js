"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireUser, withAdminAction } from "@/lib/authz";
import { base, TABLES } from "@/lib/airtable/client";
import { getPRById, updatePR } from "@/lib/airtable/purchaseRequests";
import { getSignersByPR, updateSigner } from "@/lib/airtable/prSigners";
import { getItemsByPR, updateItem } from "@/lib/airtable/prItems";
import { retroactiveSaveRefusal } from "@/lib/retroactiveRequest.server";
import {
    getEditRequestsByPR,
    createEditRequest,
    resolveEditRequest,
} from "@/lib/airtable/prEditRequests";
import { createEditLogEntry } from "@/lib/airtable/prEditLog";
import { ITEM_FIELDS, ITEM_FIELD_LABELS, SHIPPING_FEE_LABEL } from "@/lib/editLogFields";
import { createQuotation } from "@/lib/airtable/quotations";
import { getMaterialsByRecordIds } from "@/lib/airtable/materials";
import { itemLabel, materialCopy } from "@/lib/materialIdentity";
import { MATERIAL_PICK_COPY } from "@/lib/materialPick";
import { confirmIngestThenDelete } from "@/lib/blobIngest";
import { isOurBlobUrl } from "@/lib/fileSource";
import { getCurrentTurn, getReturnTargets, computeAdvance } from "@/lib/prSigning";
import { isRequester } from "@/lib/prRequester";
import { notifyCurrentTurn, notifyPOAwaitingSignature } from "@/lib/notifications";
import { generatePOForApprovedPR } from "@/lib/poGeneration";
// #308 — the same judgment and the same words the invoice write path has used since
// #254. `PRECISION_BLOCKED` is how the PO retry below tells this refusal apart from
// any other failure, since by then nobody can see the figure.
import {
    ITEM_PRECISION_COPY,
    PRECISION_BLOCKED,
    PRECISION_BLOCKED_COPY,
    SHIPPING_FEE_PRECISION_COPY,
    isWholeCentPrice,
    isWholeQty,
} from "@/lib/variance";
import { withOpsLabel } from "@/lib/airtableOps";
import {
    RESTORE_KEY,
    ROLLBACK_ACT,
    createRollbackLog,
    rollbackLogText,
    rollbackMessage,
} from "@/lib/rollbackReport";

// #181 — the diffed keys and the labels they log under moved to lib/, so both
// check tiers can read them: a `"use server"` module cannot be imported by a
// plain `node` script, which had forced the offline check to parse this file as
// text and had made the credentialed half unwritable. Nothing here may pass
// createEditLogEntry a string literal, or that enumeration stops being complete.
//
// #188 — EVERY RESTORE IN THIS FILE GOES THROUGH THE ROLLBACK LOG, and neither
// `.catch(() => {})` nor `Promise.allSettled` may appear here again: those were the
// two ways a failed restore went quiet, three sites by the first and four by the
// second. The rollback still cannot be made transactional, so what changed is that it
// reports — see lib/rollbackReport.js for why the report is words rather than a
// count, and why it never reaches Airtable. Nothing here may pass a restore key as a
// string literal, for the same reason the PR Edit Log labels may not.

/**
 * One item's quotation choice on Edit and continue, read once (#440). The form
 * encodes it as `existing:<Quotations record id>`, `new:<index into this turn's
 * newQuotationsJson>`, or "" for none (EditAndContinueForm.js), and this is the one
 * place that spells either prefix: the turn judges the answer before its `try` and
 * the loop inside the `try` walks what was judged, so the id the refusal looked at
 * is the id the write carries. Returns `{ existingId }`, `{ newIndex }` or `{}`.
 */
function readQuotationChoice(value) {
    if (typeof value !== "string") return {};
    if (value.startsWith("existing:")) {
        const existingId = value.slice("existing:".length);
        return existingId ? { existingId } : {};
    }
    if (value.startsWith("new:")) return { newIndex: Number(value.slice("new:".length)) };
    return {};
}

async function loadPRContext(prId) {
    const pr = await getPRById(prId);
    if (!pr) throw new Error("PR not found");

    const [signers, editRequests] = await Promise.all([
        getSignersByPR(pr.id),
        getEditRequestsByPR(pr.id),
    ]);

    return { pr, signers, editRequests };
}

/**
 * Shared by approveAction and editAndContinueAction: both "finish" a turn
 * the same way once the actor's own record is updated — resolve a pending
 * edit request and resume to its initiator if the actor was
 * resuming from a return, otherwise advance normally (see
 * lib/prSigning.js:computeAdvance). Rolls back everything it wrote on
 * failure, using the pre-write snapshots the caller already has.
 *
 * Returns { nextStep, prApproved } so the caller can notify whoever the
 * chain now points at (see notifyCurrentTurn calls below) — nextStep is
 * null when prApproved is true, since there's no next signer to notify.
 *
 * #188 — `rollback` is the CALLER'S log, not one of this function's own. Its own
 * rollback runs inside the caller's turn and then re-throws into the caller's catch,
 * so a restore that fails here is one of that turn's failures: a log of its own would
 * report two thirds of a turn and call it the whole of it.
 */
async function finishTurn({ pr, turn, signers, editRequests, rollback }) {
    const { resolveEditRequestId, nextStep, prApproved } = computeAdvance({
        turn,
        signers,
        editRequests,
    });

    let resolvedEditRequestId = null;
    let resumedSignerId = null;

    try {
        if (resolveEditRequestId) {
            await resolveEditRequest(resolveEditRequestId);
            resolvedEditRequestId = resolveEditRequestId;

            // The person we're resuming to had their PR Signer status set
            // to "Returned" when they delegated the correction — flip it
            // back to "Pending" now that it's their turn again, so the UI
            // shows them as actionable instead of stale "Returned".
            const initiatorSigner = signers.find((s) => s.sequenceOrder === nextStep);
            if (initiatorSigner) {
                await updateSigner(initiatorSigner.id, { status: "Pending" });
                resumedSignerId = initiatorSigner.id;
            }
        }

        await updatePR(pr.id, prApproved ? { status: "Approved" } : { currentSignerStep: nextStep });
    } catch (err) {
        if (resumedSignerId) {
            await rollback.attempt(RESTORE_KEY.resumedSigner, resumedSignerId, () =>
                updateSigner(resumedSignerId, { status: "Returned" })
            );
        }
        if (resolvedEditRequestId) {
            await rollback.attempt(RESTORE_KEY.correctionResolved, resolvedEditRequestId, () =>
                base(TABLES.PR_EDIT_REQUESTS).update([
                    {
                        id: resolvedEditRequestId,
                        fields: {
                            Status: "Pending",
                            "Resolved At": null,
                        },
                    },
                ])
            );
        }
        throw err;
    }

    return { nextStep, prApproved };
}

// THE ONE WRITE PATH #190 MEASURES, and the label is wrapped INLINE rather than
// around an extracted body on purpose: `requireUser()` has to stay lexically
// inside the exported function, both because offline/authz-structure.mjs reads
// this export's own subtree for its exemption and because an export whose gate
// sits one level down is a weaker thing than one whose gate is right there.
//
// Chosen over the other write paths because on the FINAL signer's turn it
// contains the heaviest write in the app — the signer row, the PR status, then
// generatePOForApprovedPR, which creates the PO, one PO Item per PR item, and the
// #18 materials cache (an upsertMaterialPrice per material ordered since
// #723). It is also the ordinary path every PR takes,
// unlike generatePOAction, which is the Admin retry.
export async function approveAction(prevState, formData) {
    return withOpsLabel("approveAction", async () => {
        const user = await requireUser();
        const prId = formData.get("prId");

        const { pr, signers, editRequests } = await loadPRContext(prId);
        const turn = getCurrentTurn(pr, signers);

        if (!turn || turn.type !== "signer" || turn.userId !== user.id) {
            return { error: "It's not your turn to act on this PR." };
        }
        if (pr.status !== "In Review") {
            return { error: "This PR isn't currently in review." };
        }

        const signerBefore = signers.find((s) => s.id === turn.prSignerRecordId);
        const rollback = createRollbackLog();
        let advance;

        try {
            await updateSigner(turn.prSignerRecordId, {
                status: "Approved",
                signedAt: new Date().toISOString(),
            });

            advance = await finishTurn({ pr, turn, signers, editRequests, rollback });
        } catch (err) {
            await rollback.attempt(RESTORE_KEY.signer, turn.prSignerRecordId, () =>
                updateSigner(turn.prSignerRecordId, {
                    status: signerBefore.status,
                    signedAt: signerBefore.signedAt || null,
                })
            );

            // #188 — this action's own restore is one write and finishTurn's are two,
            // so a report covering only the callee's would leave the commonest of the
            // three silent. See lib/rollbackReport.js.
            console.error(rollbackLogText("approveAction", pr.prId, rollback), err);
            return { error: rollbackMessage(ROLLBACK_ACT.approve, rollback) };
        }

        // Best-effort — see lib/notifications.js. No notification when the PR
        // just reached its final Approved state (no next signer, per scope).
        if (!advance.prApproved) {
            const nextTurn = getCurrentTurn({ ...pr, currentSignerStep: advance.nextStep }, signers);
            await notifyCurrentTurn({ pr, turn: nextTurn });
        } else {
            // Best-effort, but unlike notifications a failure here leaves a
            // real gap (an Approved PR with no PO) rather than just a missed
            // email — see lib/poGeneration.js. Never rolls back the approval
            // that just committed; app/prs/[prId]/page.js surfaces a manual
            // "generate PO" retry (generatePOAction below) when this fails.
            try {
                const result = await generatePOForApprovedPR(pr);
                if (!result.alreadyExisted) {
                    await notifyPOAwaitingSignature({ poRecordId: result.poRecordId, pr });
                }
            } catch (err) {
                console.error("Auto PO generation failed after PR approval (non-fatal, retry available on PR page)", err);
            }
        }

        redirect(`/prs/${pr.prId}`);
    });
}

export async function editAndContinueAction(prevState, formData) {
    return withOpsLabel("editAndContinueAction", async () => {
        const user = await requireUser();
        const prId = formData.get("prId");
        const notes = formData.get("notes") || "";
        const editedItems = JSON.parse(formData.get("itemsJson") || "[]");
        // Issue #67 — Quotations added in this same edit session (a PR can
        // pick up a 2nd, 3rd, ... Quotation later, not just at submission).
        const newQuotations = JSON.parse(formData.get("newQuotationsJson") || "[]");
        // Issue #69 — Shipping Fee is the one PR-header-level field editable
        // through this same action, alongside PR Items: same gating (only
        // reachable via Edit and continue, never a free-standing edit form).
        const shippingFeeRaw = formData.get("shippingFee");
        const newShippingFee = shippingFeeRaw === "" || shippingFeeRaw === null ? null : parseFloat(shippingFeeRaw);

        for (const q of newQuotations) {
            if (!q.url) return { error: "Every quotation needs a file attached." };
            // Issue #438 — a quotation added on this turn is one this session
            // uploaded, so its url is on our Blob store; anything else came from a
            // direct call, and Airtable would fetch and keep whatever it points at.
            // Refused here, before this turn reads or writes anything, with the
            // sentence a missing file gets; the real reason is logged.
            if (!isOurBlobUrl(q.url)) {
                console.error("editAndContinueAction refused a quotation file url that is not on our Blob store");
                return { error: "Every quotation needs a file attached." };
            }
        }
        if (shippingFeeRaw && Number.isNaN(newShippingFee)) {
            return { error: "Shipping Fee must be a number." };
        }
        // #308 — a second question about the same box: the one above asks whether a
        // figure was typed, this asks where it lands.
        if (!isWholeCentPrice(newShippingFee)) {
            return { error: SHIPPING_FEE_PRECISION_COPY };
        }
        // EVERY SUBMITTED ROW, NOT ONLY THE ONES THAT CHANGED, and the reason is two
        // things this turn can otherwise do. A row whose figure was broken outside
        // this app — a hand edit in Airtable, the one path #254 records as reaching
        // nothing — would otherwise ride through on a turn that edited its remark and
        // freeze into the order. And #188's rollback restores the STORED figures, so a
        // turn allowed to start over a bad row would meet the service guard on the way
        // back out and report a failed restore. Refusing the whole submission up front
        // closes both, and the figure is on screen in an editable box, which is the
        // condition #254 required of a refusal like this.
        //
        // `parseFloat` MATCHES THE DIFF BELOW, deliberately. That is also what makes
        // an emptied box refusable here: it previously became `NaN`, was written as a
        // change, and reached Airtable as a 422 the signer met as a generic failure.
        for (const submitted of editedItems) {
            if (!isWholeQty(parseFloat(submitted.qty))) {
                return { error: ITEM_PRECISION_COPY.qty };
            }
            if (!isWholeCentPrice(parseFloat(submitted.unitPrice))) {
                return { error: ITEM_PRECISION_COPY.unitPrice };
            }
        }

        const { pr, signers, editRequests } = await loadPRContext(prId);
        const turn = getCurrentTurn(pr, signers);

        if (!turn || turn.userId !== user.id) {
            return { error: "It's not your turn to act on this PR." };
        }
        if (pr.status !== "In Review") {
            return { error: "This PR isn't currently in review." };
        }

        const shippingFeeChanged = String(pr.shippingFee ?? "") !== String(newShippingFee ?? "");

        const originalItems = await getItemsByPR(pr.id);
        const originalById = Object.fromEntries(originalItems.map((it) => [it.id, it]));

        // #674 — a signer's turn writes quantities onto a retroactive request as its requester's
        // save does, so each item is asked against what its invoice item charges beyond an order
        // now, its unit and quantity as this turn would leave them — its unit is the one it was
        // raised with, since a covering row keeps its unit through a change of material (#723).
        if (pr.invoice?.[0]) {
            const submittedById = new Map(editedItems.map((it) => [it.id, it]));
            const retroactiveRefusal = await retroactiveSaveRefusal({
                request: pr,
                items: originalItems.map((original) => {
                    const submitted = submittedById.get(original.id);
                    return {
                        invoiceItemRecordId: original.invoiceItem?.[0] || "",
                        unit: original.unit,
                        qty: submitted ? parseFloat(submitted.qty) : original.qty,
                    };
                }),
            });
            if (retroactiveRefusal) return { error: retroactiveRefusal };
        }

        // #723 — the materials this turn moves a row to, read by id in ONE query
        // for the whole submission rather than one per item. A row left on its
        // material asks nothing, so a turn that changed no material reads none.
        const movedMaterialIds = [
            ...new Set(
                editedItems
                    .filter((it) => it.materialRecordId && it.materialRecordId !== originalById[it.id]?.material?.[0])
                    .map((it) => it.materialRecordId)
            ),
        ];
        const materialsById = new Map(
            (movedMaterialIds.length ? await getMaterialsByRecordIds(movedMaterialIds) : []).map((m) => [m.id, m])
        );

        // Diff submitted values against what's actually on record — only
        // fields that really changed get an Edit Log entry and a write,
        // matching Edit Log's per-field granularity (docs/notes/data-model.md).
        const changes = []; // { itemId, field, oldValue, newValue }
        // itemId -> the link and the copies to write with it, for the rows whose
        // material actually moved. Built by `materialCopy` so the link, the name
        // and the unit come from one expression and cannot be written apart.
        const materialWrites = new Map();
        for (const submitted of editedItems) {
            const original = originalById[submitted.id];
            if (!original) continue;

            const storedMaterialId = original.material?.[0] ?? null;
            const pickedMaterialId = submitted.materialRecordId || null;
            // Refused BEFORE the try, with nothing written yet. A row may stay as it
            // was — a row from before the catalog links no material and may be left
            // so — but a material is not taken away, and one that names no row of the
            // catalog is not one a picker offered. Both reach here only by a direct
            // call or a catalog row gone while the form was open.
            const picked = pickedMaterialId && pickedMaterialId !== storedMaterialId ? materialsById.get(pickedMaterialId) : null;
            if ((storedMaterialId && !pickedMaterialId) || (picked !== null && !picked?.materialId)) {
                return { error: MATERIAL_PICK_COPY.unpicked };
            }

            if (picked) {
                const { unit, ...copy } = materialCopy(picked);
                materialWrites.set(submitted.id, { ...copy, unit: original.invoiceItem?.[0] ? original.unit : unit });
            }

            for (const field of ITEM_FIELDS) {
                if (field === "material") {
                    // THE VALUES ARE THE TWO NAMES, NOT THE TWO RECORD IDS. `Field`
                    // names what changed and the values are what a reader knows
                    // the item by — and the old one is the item's own line because
                    // its copies are the frozen copy of the old name, so this costs
                    // no read and states what the document actually said. A row
                    // from before the catalog reads its typed name, size and maker
                    // there, which is still the honest answer to "what was it".
                    if (picked) {
                        changes.push({
                            itemId: submitted.id,
                            field,
                            oldValue: itemLabel(original),
                            newValue: picked.materialName,
                        });
                    }
                    continue;
                }
                const oldValue = original[field];
                const newValue = field === "qty" || field === "unitPrice" ? parseFloat(submitted[field]) : submitted[field];
                if (String(oldValue ?? "") !== String(newValue ?? "")) {
                    changes.push({ itemId: submitted.id, field, oldValue, newValue });
                }
            }
        }

        // #440 — A QUOTATION THIS TURN WOULD LINK IS ONE OF THIS REQUEST'S, ASKED
        // BEFORE ANYTHING IS WRITTEN. The request's own quotations are
        // `pr.quotationRowIds`, the reverse link on the record `loadPRContext` already
        // read — the same link the page built this form's dropdown from — so the
        // question costs no read. Only a choice that differs from the item's stored
        // link is asked, because only that one is written: a row somebody else linked
        // wrongly and this signer left alone must not lock the whole turn. Reachable
        // only by a direct call, or by a quotation removed in Airtable while the form
        // was open, so the sentence is short and the real reason is logged.
        const requestQuotationIds = new Set(pr.quotationRowIds);
        const quotationChoices = new Map();
        for (const submitted of editedItems) {
            const original = originalById[submitted.id];
            if (!original) continue;
            const choice = readQuotationChoice(submitted.quotationChoice);
            const storedQuotationId = original.quotation?.[0] || null;
            if (
                choice.existingId &&
                choice.existingId !== storedQuotationId &&
                !requestQuotationIds.has(choice.existingId)
            ) {
                console.error(`editAndContinueAction refused a quotation ${pr.prId} does not have`);
                return { error: "One of the quotations picked for an item is not on this PR. Reload the page and try again." };
            }
            quotationChoices.set(submitted.id, choice);
        }

        const createdEditLogIds = [];
        const touchedItemIds = new Set(changes.map((c) => c.itemId));
        // itemId -> { newQuotationId, oldQuotationId } — only populated for
        // items whose resolved Quotation choice actually differs from what's
        // currently stored (see below), so an edit session that never touches
        // Quotations writes nothing here.
        const quotationLinkChanges = new Map();
        let advance;
        const createdQuotationIds = [];
        // Issue #140 — Blob objects ingested by this turn's new Quotations.
        const blobCleanups = [];
        const rollback = createRollbackLog();

        try {
            // Newly-added Quotations are created before resolving item links
            // below, since a "new:<index>" choice needs the real record id —
            // sequential (not Promise.all), same reasoning as the PR creation
            // form's loop.
            for (const q of newQuotations) {
                const created = await createQuotation({
                    prRecordId: pr.id,
                    prId: pr.prId,
                    vendorId: pr.vendor?.[0],
                    vendorQuotationCode: q.vendorQuotationCode,
                    file: [{ url: q.url, filename: q.filename || undefined }],
                });
                createdQuotationIds.push(created.id);
                // Issue #140 — collected now, cleaned up after this action's last
                // write (below the catch): the rollback destroys these Quotations —
                // all but one an unrestored item still links to (#188) — and the
                // signer's retry re-submits the same URLs.
                if (isOurBlobUrl(q.url)) {
                    blobCleanups.push({
                        table: TABLES.QUOTATIONS,
                        recordId: created.id,
                        field: "File",
                        blobUrl: q.url,
                        attachmentId: created.file?.[0]?.id,
                        label: `quotation file ${created.quotationId}`,
                    });
                }
            }

            // Resolve each submitted item's Quotation choice, as judged above,
            // against its actually-stored current link — an item whose choice
            // didn't change (the common case: it was never shown a dropdown, or
            // the Requester left it alone) gets no write at all. A "new:<index>"
            // choice needs the real record id, which is why this half waits for
            // the creates above.
            for (const [itemId, choice] of quotationChoices) {
                const original = originalById[itemId];
                const newQuotationId =
                    choice.newIndex !== undefined ? createdQuotationIds[choice.newIndex] : choice.existingId ?? null;

                const oldQuotationId = original.quotation?.[0] || null;
                if (newQuotationId !== oldQuotationId) {
                    quotationLinkChanges.set(itemId, { newQuotationId, oldQuotationId });
                    touchedItemIds.add(itemId);
                }
            }

            // One updateItem call per item (batching its changed fields, plus
            // any Quotation link change), but one PR Edit Log entry per changed
            // field — Quotation link changes aren't logged (its `Field`
            // is a fixed select without a Quotation option, and this is a
            // linking correction, not a value edit the way Material/Qty/
            // etc. are). Since #181 that select has no `typecast` behind it, so
            // logging one would now fail the write rather than mint an option.
            //
            // #367, #723 — THE MATERIAL IS THE ONE CHANGE WHOSE FIELD IS NOT ITS
            // OWN VALUE. Its log row carries the two names; what the record takes
            // is the link AND the copies taken from it, which is why they are
            // spliced in from `materialWrites` rather than read off the change.
            // All land in this one update, so no write of this turn can leave
            // `Material` and `Item Name` describing different things.
            for (const itemId of touchedItemIds) {
                const itemChanges = changes.filter((c) => c.itemId === itemId);
                const fields = Object.fromEntries(
                    itemChanges.filter((c) => c.field !== "material").map((c) => [c.field, c.newValue])
                );
                if (materialWrites.has(itemId)) Object.assign(fields, materialWrites.get(itemId));
                if (quotationLinkChanges.has(itemId)) {
                    fields.quotationRecordId = quotationLinkChanges.get(itemId).newQuotationId;
                }
                await updateItem(itemId, fields);

                for (const change of itemChanges) {
                    const entry = await createEditLogEntry({
                        prRecordId: pr.id,
                        prId: pr.prId,
                        changedById: user.id,
                        field: ITEM_FIELD_LABELS[change.field],
                        oldValue: change.oldValue,
                        newValue: change.newValue,
                        // Issue #69 — Edit Log gained a shared Notes field;
                        // the turn's own Notes doubles as the reason for every
                        // field this same edit session touched, not just
                        // Shipping Fee.
                        notes,
                    });
                    createdEditLogIds.push(entry.id);
                }
            }

            // Issue #69 — same Edit Log trail as item fields, but a PR-level
            // (not per-item) change; the turn's own Notes doubles as the
            // "reason for this change" the issue asks for, rather than adding
            // a second note field just for this one field.
            if (shippingFeeChanged) {
                await updatePR(pr.id, { shippingFee: newShippingFee });
                const entry = await createEditLogEntry({
                    prRecordId: pr.id,
                    prId: pr.prId,
                    changedById: user.id,
                    field: SHIPPING_FEE_LABEL,
                    oldValue: pr.shippingFee,
                    newValue: newShippingFee,
                    notes,
                });
                createdEditLogIds.push(entry.id);
            }

            if (turn.type === "signer") {
                await updateSigner(turn.prSignerRecordId, {
                    status: "Edited",
                    signedAt: new Date().toISOString(),
                    notes,
                });
            }

            advance = await finishTurn({ pr, turn, signers, editRequests, rollback });
        } catch (err) {
            // The items go back before the Quotations they may point at are
            // destroyed — an unlink has to precede its target going.
            //
            // EVERY FIELD COALESCES, AND A BLANK ORIGINAL IS THE REASON (#188). An
            // Airtable field with nothing in it comes back from `record.get` as
            // `undefined`, and `updateItem` skips an `undefined` field by design — so
            // `remark: original.remark` asked it to restore a blank and it wrote
            // nothing, leaving the EDIT standing while the rollback reported success
            // and destroyed its `Edit Log` row. That is this issue's own end state
            // reached with nothing failing, which is worse than the silence this
            // issue removes: the report would say the turn rolled back cleanly and be
            // wrong. Found by forcing the failure in a browser rather than by
            // reading, and the neighbors were already written this way —
            // `pr.shippingFee ?? null` below, `signerBefore.notes || ""` under it.
            for (const itemId of touchedItemIds) {
                const original = originalById[itemId];
                await rollback.attempt(RESTORE_KEY.items, itemId, () =>
                    updateItem(itemId, {
                        itemName: original.itemName ?? "",
                        size: original.size ?? "",
                        maker: original.maker ?? "",
                        unit: original.unit ?? null,
                        qty: original.qty ?? null,
                        unitPrice: original.unitPrice ?? null,
                        remark: original.remark ?? "",
                        quotationRecordId: original.quotation?.[0] || null,
                        // #367, #723 — RESTORED BESIDE THE NAME BECAUSE THEY WENT
                        // IN TOGETHER. Leaving it out would put back the item's
                        // old name over the new material, which is exactly the
                        // disagreement #367 exists to make impossible — and the
                        // rollback would report success. `|| null` rather than
                        // `?? ""` for the same reason as the quotation above: a
                        // row that had no material is cleared back to none rather
                        // than left holding this turn's.
                        materialRecordId: original.material?.[0] || null,
                    })
                );
            }
            if (shippingFeeChanged) {
                await rollback.attempt(RESTORE_KEY.shippingFee, pr.id, () =>
                    updatePR(pr.id, { shippingFee: pr.shippingFee ?? null })
                );
            }
            await rollback.attemptAll(RESTORE_KEY.history, createdEditLogIds, (id) =>
                base(TABLES.PR_EDIT_LOG).destroy([id])
            );

            // #188 — A QUOTATION AN UNRESTORED ITEM STILL POINTS AT IS KEPT, and this
            // is the one place #206's precondition shape does apply. Airtable clears a
            // link when its target is destroyed, so destroying it here would take that
            // item's Quotation to empty — and unlike every other failure in this
            // catch, that one is unreportable: the record the reader would be sent to
            // look at is the record that went. Keeping it leaves a quotation on the
            // request, which is visible on the page, nameable in the sentence below
            // and deletable by hand.
            const strandedQuotationIds = new Set(
                rollback
                    .failed(RESTORE_KEY.items)
                    .map((itemId) => quotationLinkChanges.get(itemId)?.newQuotationId)
                    .filter((id) => createdQuotationIds.includes(id))
            );
            for (const id of strandedQuotationIds) {
                rollback.keep(
                    RESTORE_KEY.quotation,
                    id,
                    "an item whose restore failed still links to it"
                );
            }
            await rollback.attemptAll(
                RESTORE_KEY.quotation,
                createdQuotationIds.filter((id) => !strandedQuotationIds.has(id)),
                (id) => base(TABLES.QUOTATIONS).destroy([id])
            );

            if (turn.type === "signer") {
                const signerBefore = signers.find((s) => s.id === turn.prSignerRecordId);
                await rollback.attempt(RESTORE_KEY.signer, turn.prSignerRecordId, () =>
                    updateSigner(turn.prSignerRecordId, {
                        status: signerBefore.status,
                        signedAt: signerBefore.signedAt || null,
                        notes: signerBefore.notes || "",
                    })
                );
            }

            console.error(rollbackLogText("editAndContinueAction", pr.prId, rollback), err);
            return { error: rollbackMessage(ROLLBACK_ACT.edit, rollback) };
        }

        // Issue #140 — every rollback-able write of this turn has landed, so the
        // uploaded quotation objects can go. Scheduled with after() (see
        // saveDraftAction) so the signer isn't held for it; ordering is unaffected
        // since it can only run once the writes above have succeeded.
        after(() => confirmIngestThenDelete(blobCleanups));

        // Best-effort — see lib/notifications.js. No notification when the PR
        // just reached its final Approved state (no next signer, per scope).
        if (!advance.prApproved) {
            const nextTurn = getCurrentTurn({ ...pr, currentSignerStep: advance.nextStep }, signers);
            await notifyCurrentTurn({ pr, turn: nextTurn });
        } else {
            // Best-effort, but unlike notifications a failure here leaves a
            // real gap (an Approved PR with no PO) rather than just a missed
            // email — see lib/poGeneration.js. Never rolls back the approval
            // that just committed; app/prs/[prId]/page.js surfaces a manual
            // "generate PO" retry (generatePOAction below) when this fails.
            try {
                const result = await generatePOForApprovedPR(pr);
                if (!result.alreadyExisted) {
                    await notifyPOAwaitingSignature({ poRecordId: result.poRecordId, pr });
                }
            } catch (err) {
                console.error("Auto PO generation failed after PR approval (non-fatal, retry available on PR page)", err);
            }
        }

        redirect(`/prs/${pr.prId}`);
    });
}

export async function returnForCorrectionAction(prevState, formData) {
    return withOpsLabel("returnForCorrectionAction", async () => {
        const user = await requireUser();
        const prId = formData.get("prId");
        const targetValue = formData.get("target");
        const notes = formData.get("notes");

        if (!notes) {
            return { error: "Explain what needs to be corrected." };
        }

        const { pr, signers, editRequests } = await loadPRContext(prId);
        const turn = getCurrentTurn(pr, signers);

        if (!turn || turn.type !== "signer" || turn.userId !== user.id) {
            return { error: "It's not your turn to act on this PR." };
        }
        if (pr.status !== "In Review") {
            return { error: "This PR isn't currently in review." };
        }

        // Recompute the valid target set server-side rather than trusting the
        // submitted value — same reasoning as every admin Server Action being
        // wrapped by withAdminAction (#147) instead of trusting whatever page
        // rendered the form: what reaches a Server Action is caller-supplied,
        // whoever the caller is.
        const validTargets = getReturnTargets(pr, signers, turn.sequenceOrder);
        const target = validTargets.find((t) => t.value === targetValue);
        if (!target) {
            return { error: "Not a valid target for this PR's current step." };
        }

        const signerBefore = signers.find((s) => s.id === turn.prSignerRecordId);
        const targetStep = target.type === "requester" ? 0 : target.sequenceOrder;

        let createdEditRequestId = null;
        const rollback = createRollbackLog();

        try {
            const editRequest = await createEditRequest({
                prRecordId: pr.id,
                prId: pr.prId,
                initiatedById: user.id,
                sentToId: target.userId,
                notes,
            });
            createdEditRequestId = editRequest.id;

            await updateSigner(turn.prSignerRecordId, { status: "Returned" });
            await updatePR(pr.id, { currentSignerStep: targetStep });
        } catch (err) {
            if (createdEditRequestId) {
                await rollback.attempt(RESTORE_KEY.correctionCreated, createdEditRequestId, () =>
                    base(TABLES.PR_EDIT_REQUESTS).destroy([createdEditRequestId])
                );
            }
            await rollback.attempt(RESTORE_KEY.signer, turn.prSignerRecordId, () =>
                updateSigner(turn.prSignerRecordId, {
                    status: signerBefore.status,
                    signedAt: signerBefore.signedAt || null,
                    notes: signerBefore.notes || "",
                })
            );

            console.error(rollbackLogText("returnForCorrectionAction", pr.prId, rollback), err);
            return { error: rollbackMessage(ROLLBACK_ACT.returnForCorrection, rollback) };
        }

        // Best-effort — see lib/notifications.js.
        await notifyCurrentTurn({
            pr,
            turn: { type: target.type, userId: target.userId },
            context: `Returned for correction: ${notes}`,
        });

        redirect(`/prs/${pr.prId}`);
    });
}

/**
 * Issue #122 — a Requester withdraws their own still-in-review PR
 * (circumstances changed, or it was submitted in error). This is a state
 * transition to a new terminal Status "Withdrawn", NOT a delete: the PR,
 * its signer chain, its edit-request history, and the PR Edit Log stay on record so
 * the request remains distinguishable and auditable (contrast the Draft
 * *delete* path in app/prs/new/actions.js — Drafts are deleted, submitted
 * PRs are withdrawn).
 *
 * Distinct from a signer's "Return for correction": withdraw ENDS the
 * request rather than starting a correction cycle, and only the Requester
 * can do it (signers keep Return; modeling withdraw as a signer rejection
 * would break the deliberate "no Rejected status" design — see the
 * Withdrawn note in docs/notes/purchase-requests.md).
 *
 * Scope (issue #122): allowed ONLY from "In Review". Approved / PO Signed /
 * Draft / already-Withdrawn are all rejected here. Approved is deferred to
 * a follow-up because an Approved PR already has an auto-generated PO
 * (Awaiting Signature) whose lifecycle would need handling; an In-Review
 * PR has no PO yet, so
 * this narrower scope sidesteps that entirely.
 *
 * No in-flight chain cleanup is needed beyond the Status flip: every
 * actionable path (getCurrentTurn/SigningPanel on the page, and the
 * approve/edit/return actions above) is gated behind Status === "In
 * Review", so flipping Status to "Withdrawn" is the single master switch
 * that makes the whole chain non-actionable. Pending PR Signers rows, any
 * open edit requests, and Current Signer Step are deliberately left
 * untouched — overwriting them would corrupt the audit trail ("this signer
 * never actually acted" is the truth worth preserving); the signer
 * progress bar reads Withdrawn as ended via lib/prSigning.js instead.
 */
export async function withdrawAction(prevState, formData) {
    return withOpsLabel("withdrawAction", async () => {
        const user = await requireUser();
        const prId = formData.get("prId");

        const pr = await getPRById(prId);
        if (!pr) return { error: "PR not found." };
        // Re-checked server-side, independent of any UI gating — a forged prId
        // for someone else's PR, or a stale request against a PR that has since
        // advanced, must both be rejected.
        if (!isRequester(user, pr)) {
            return { error: "You can only withdraw your own PR." };
        }
        if (pr.status !== "In Review") {
            return { error: "Only a PR that's still in review can be withdrawn." };
        }

        try {
            await updatePR(pr.id, {
                status: "Withdrawn",
                withdrawnAt: new Date().toISOString(),
            });
        } catch (err) {
            console.error("withdrawAction failed", err);
            return { error: "Something went wrong withdrawing this PR. Please try again." };
        }

        redirect(`/prs/${pr.prId}`);
    });
}

/**
 * Manual fallback for when the auto-trigger in approveAction/
 * editAndContinueAction failed (see lib/poGeneration.js) — re-invokes the
 * exact same generation function. Safe to click more than once: it's a
 * no-op if a PO already exists for this PR (see generatePOForApprovedPR).
 */
// Issue #134 — Admin-only: generating a PO (even the retry) is office work,
// not a floor action, and must not be reachable by any active user for an
// arbitrary Approved PR. Kept in step with the retry control's render gate in
// app/prs/[prId]/page.js. Issue #147 — the check is the wrapper now, and the
// hand-written mirror of this guard in the authz verification script is gone
// with it: the structural check plus the wrapper's own control-flow test
// cover what that copy claimed to.
export const generatePOAction = withAdminAction(
    () => ({ error: "Only an Admin can generate a PO." }),
    generatePOHandler
);

async function generatePOHandler(prevState, formData) {
    return withOpsLabel("generatePOAction", async () => {
        const prId = formData.get("prId");

        const pr = await getPRById(prId);
        if (!pr) throw new Error("PR not found");

        // "PO Signed" is included alongside "Approved" (issue #63: PR Status
        // advances again once the President signs) — generatePOForApprovedPR
        // is a no-op once a PO already exists, so this stays safe to call in
        // either state; it's just that the retry form itself never renders
        // once a PO exists (see app/prs/[prId]/page.js).
        if (pr.status !== "Approved" && pr.status !== "PO Signed") {
            return { error: "This PR isn't fully approved yet." };
        }

        let result;
        try {
            result = await generatePOForApprovedPR(pr);
        } catch (err) {
            console.error("Manual PO generation retry failed", err);
            // #308 — the one failure this retry can explain, and the one it must:
            // every other cause is worth another press and this one never is.
            if (err?.code === PRECISION_BLOCKED) return { error: PRECISION_BLOCKED_COPY };
            return { error: "Something went wrong generating the PO. Please try again." };
        }

        if (!result.alreadyExisted) {
            await notifyPOAwaitingSignature({ poRecordId: result.poRecordId, pr });
        }

        redirect(`/prs/${pr.prId}`);
    });
}
