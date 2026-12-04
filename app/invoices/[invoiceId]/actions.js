"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireUser, withAdminAction } from "@/lib/authz";
import { base, TABLES, getLinkedRecords } from "@/lib/airtable/client";
import { getInvoiceById, replaceInvoiceFile, updateInvoice } from "@/lib/airtable/invoices";
import { getJobByRecordId } from "@/lib/airtable/jobs";
import { getPRsByRecordIds } from "@/lib/airtable/purchaseRequests";
import { closedJobRefusal } from "@/lib/closedJob";
import { RETROACTIVE_COPY } from "@/lib/retroactiveRequest";
import { askSiteForRequest, declineSiteAsk, raiseRetroactiveRequest } from "@/lib/retroactiveRequest.server";
import { resolveInvoiceScope } from "@/lib/invoiceVisibility";
import { jobForInvoices } from "@/lib/invoiceJob";
import { confirmIngestThenDelete } from "@/lib/blobIngest";
import { isOurBlobUrl } from "@/lib/fileSource";
import { WAIT_STAGE, waitStage } from "@/lib/prWait";
import { CANONICAL_UNITS } from "@/lib/units";
import { createInvoiceItem, getItemsByInvoice, updateInvoiceItem } from "@/lib/airtable/invoiceItems";
import { getPOByRecordId } from "@/lib/airtable/purchaseOrders";
import {
    INVOICE_SPREAD_COPY,
    NOT_ON_PO_KEY,
    apartFromInvoice,
    invoicePositions,
    planShareEdits,
    positionCandidates,
    splitSum,
    spreadInvoiceItems,
    spreadSignature,
} from "@/lib/invoiceSpread";
import { itemLabel } from "@/lib/materialIdentity";
import { getSpreadOrderedItems } from "@/lib/invoiceSpread.server";
import { TOTALS_REASON_FIELDS, invoiceSum, totalsReasonRefusal, totalsReasonWrite } from "@/lib/invoiceTotals";
import { destroyInvoiceVarianceLogEntries } from "@/lib/airtable/invoiceVarianceLog";
import {
    ACCEPTANCE_COPY,
    ITEM_PRECISION_COPY,
    headerPrecisionRefusal,
    isAcceptableKind,
    isWholeCentPrice,
    isWholeQty,
} from "@/lib/variance";
import { acceptVariance, judgeInvoiceAgain, raiseWithVendor, recordInvoiceItemsRemoved, reopenVariance } from "@/lib/variance.server";
import { VARIANCE_WAIT_COPY, VENDOR_KINDS } from "@/lib/varianceWait";
import { ITEMS_MISSING_COPY, invoiceItemsMissing } from "@/lib/invoiceItemsMissing";
import { withOpsLabel } from "@/lib/airtableOps";

// Server Actions are directly callable regardless of what the page
// rendered, so the Admin check happens here too — same principle as
// createInvoiceAction (issue #16 keeps payment tracking Admin-only,
// matching who already creates/reconciles invoices; viewing this page is
// President-or-Admin, but marking Paid is not).
//
// Issue #147 — this file had already grown its own local requireAdminOrThrow
// wrapper for exactly the reason #147 generalises: the flag was too easy to
// drop. That local one is gone in favor of the shared withAdminAction, which
// keeps its wording and its throw.

/**
 * Toggles Invoices.Paid(+Date). Checking Paid requires a Date (this is a
 * record of a payment that already happened elsewhere — a paid invoice
 * with no date is a weak record); unchecking always clears Paid Date too,
 * so a stale date never lingers if it's checked again later.
 */
// Issue #185 — RETURNED, for the reason the two below already were:
// `PaymentSection.js` binds this through `useActionState`, so the refusal reaches
// `state.error` and the section's own red box shows it. The box is not new and not
// theoretical — it was where `Paid Date is required when marking as Paid.` landed,
// which was one of the two refusals on this screen a reader could produce. **#318
// renamed that file with its shape, moved the box inside the control, and removed that
// refusal with the checkbox that made it possible**: the form renders only once an
// Admin has opened it, so the box arrives where the reader who submitted is looking,
// and what can now arrive in it is the authorization refusal or an Airtable failure.
export const updatePaidAction = withAdminAction(
    () => ({ error: "Only an Admin can update payment status." }),
    updatePaidHandler
);

async function updatePaidHandler(prevState, formData) {
    return withOpsLabel("updatePaidAction", async () => {
        const invoiceId = formData.get("invoiceId");
        // #318 — ONE FIELD ARRIVES AND THERE IS NOTHING LEFT TO REFUSE. The form sent
        // `paid` and `paidDate`, and this refused the one combination it could see —
        // ticked with no date — while the reverse, a date on an invoice the box called
        // unpaid, was written without complaint. `Invoices."Paid"` is gone: a date IS
        // the payment, so an empty one is a value rather than a gap and records that
        // the invoice is not paid. `Paid Date is required when marking as Paid.` went
        // with the state it described.
        const paidDate = formData.get("paidDate") || null;

        const invoice = await getInvoiceById(invoiceId);
        if (!invoice) throw new Error("Invoice not found");

        try {
            await updateInvoice(invoice.id, { paidDate });
        } catch (err) {
            console.error("updatePaidAction failed", err);
            return { error: "Something went wrong updating payment status. Please try again." };
        }

        redirect(`/invoices/${invoiceId}`);
    });
}

// Issue #117 — edit an invoice's own header fields and its existing invoice-item
// values (Tier 1: no adding/removing invoice items and no PO/PO Item relink, so the
// orders an invoice charges never change). Admin-only, re-checked here since
// Server Actions are directly callable. Invoice Total is an editable human entry
// (a mistyped vendor total is correctable) — "never overwritten" means the
// backend never auto-derives it, and any money change here recomputes the
// two variance flags below.
export const updateInvoiceAction = withAdminAction(
    () => ({ error: "Not authorized." }),
    updateInvoiceHandler
);

async function updateInvoiceHandler(prevState, formData) {
    return withOpsLabel("updateInvoiceAction", async () => {
        const invoiceId = formData.get("invoiceId");
        const vendorId = formData.get("vendorId");
        const vendorInvoiceCode = formData.get("vendorInvoiceCode") || "";
        const issueDate = formData.get("issueDate");
        const dueDate = formData.get("dueDate") || null;
        const invoiceTotal = formData.get("invoiceTotal");
        const shippingFee = formData.get("shippingFee") || 0;
        const tariff = formData.get("tariff");
        const salesTax = formData.get("salesTax");
        const items = JSON.parse(formData.get("itemsJson") || "[]");
        // #674 — present only where the form drew the field, on an invoice charging no order.
        const jobId = formData.has("jobId") ? formData.get("jobId") || "" : null;
        // #673 — why the totals differ, where they do: present once the form asked.
        const totalsReason = String(formData.get(TOTALS_REASON_FIELDS.reason) || "");
        const totalsReasonNotes = String(formData.get(TOTALS_REASON_FIELDS.notes) || "");

        // #672 — THE VENDOR'S CORRECTED INVOICE, where the form uploaded one to replace the file:
        // saved in the same press as the figures it corrects, so the file and what was typed from
        // it never stand apart. Absent on every save that keeps the file.
        const invoiceFileUrl = String(formData.get("invoiceFileUrl") || "");
        const invoiceFileFilename = String(formData.get("invoiceFileFilename") || "");

        if (!vendorId) return { error: "Select a Vendor." };
        if (!issueDate) return { error: "Issue Date is required." };
        if (!invoiceTotal) return { error: "Invoice Total is required." };
        // #438's refusal, `createInvoiceAction`'s words: a url on our Blob store, the file this
        // form uploaded, or nothing is written. Among the refusals, before the first write.
        if (invoiceFileUrl && !isOurBlobUrl(invoiceFileUrl)) {
            console.error("updateInvoiceAction refused an invoice file url that is not on our Blob store");
            return { error: "Attach the invoice file." };
        }
        // Issue #405 — the same four figures as `createInvoiceAction`'s, and this
        // screen is the one that can refuse over a box nobody touched: every save
        // from here sends all four, so an invoice carrying an off-cent `Tariff` is
        // refused on an edit that only changed the vendor. That is deliberate and it
        // is why the sentence names the figure — the control holding the bad value is
        // on this screen, filled in, a few rows above the button. The controls' own
        // `step="0.01"` does NOT do this job: with no `min` the browser's step base is
        // the `value` attribute, which these controls — bound to state since #673, as
        // the new-invoice form's are — keep on the typed figure, so the constraint
        // refuses nothing, `1.005` included (measured; this screen's brief carries it).
        // The alternative, checking only what changed, would need a before-and-after
        // this action does not have and would let a save write the header while
        // leaving a term of the total off the cent.
        const headerRefusal = headerPrecisionRefusal({
            shippingFee: parseFloat(shippingFee),
            tariff: tariff ? parseFloat(tariff) : null,
            salesTax: salesTax ? parseFloat(salesTax) : null,
            invoiceTotal: parseFloat(invoiceTotal),
        });
        if (headerRefusal) return { error: headerRefusal };
        // #660 — AN ITEM IS THE VENDOR'S. #665 — WITH ONE QUANTITY, AND ITS SPLIT BY PO IN ONE OF
        // THREE STATES (`mode`): `saved`, as stored, which this save reads again rather than
        // taking from the form; `poured`, a new quantity spread oldest order first; `hand`, a
        // split set in the form's boxes, every part a whole number and all of them adding up to
        // the quantity — the vendor's figure, which a split divides and never changes. Anything
        // else a request names is `saved`. #674 — and `typed`, an item not on a PO, whose name,
        // size, maker, unit and quantity are the reader's, as on the entry form; it is written as
        // typed only where this read finds the item on no order.
        for (const item of items) {
            item.mode = ["poured", "hand", "typed"].includes(item.mode) ? item.mode : "saved";
            if (!item.itemName || !item.unitPrice) {
                return { error: "Every item needs a name, quantity, and unit price." };
            }
            // Issue #254 — the same refusal as `createInvoiceAction`'s, and this
            // screen needs it more: both figures are freely editable here, where the
            // create form at least freezes the price to the ordered item.
            if (item.mode !== "saved") {
                const qty = parseFloat(item.qty);
                if (!(qty > 0)) return { error: "Every item needs a name, quantity, and unit price." };
                if (!isWholeQty(qty)) return { error: ITEM_PRECISION_COPY.qty };
            }
            if (item.mode === "typed" && !CANONICAL_UNITS.includes(item.unit)) {
                return { error: RETROACTIVE_COPY.entry.needsUnit };
            }
            if (item.mode === "hand") {
                if (!Array.isArray(item.split)) return { error: INVOICE_SPREAD_COPY.choiceGone };
                for (const part of item.split) {
                    const n = part?.qty === "" || part?.qty == null ? 0 : parseFloat(part.qty);
                    if (!isWholeQty(n)) return { error: ITEM_PRECISION_COPY.qty };
                }
                const sum = splitSum(item.split);
                if (sum !== parseFloat(item.qty)) {
                    return {
                        error: INVOICE_SPREAD_COPY.splitMismatchRefusal({
                            label: itemLabel(item),
                            sum,
                            total: parseFloat(item.qty),
                            unit: item.unit,
                        }),
                    };
                }
            }
            if (!isWholeCentPrice(parseFloat(item.unitPrice))) {
                return { error: ITEM_PRECISION_COPY.unitPrice };
            }
        }

        const invoice = await getInvoiceById(invoiceId);
        if (!invoice) return { error: "Invoice not found." };
        // #330 — THE ROWS THIS SAVE IS ABOUT TO WRITE AGAINST, COUNTED BEFORE ANY
        // WRITE. `updateInvoice` below is the first one and it lands on the header,
        // so a refusal read any later would already have changed the record it was
        // refusing to touch. The count costs NOTHING: `recordToInvoice` carries the
        // `Invoice Items` reverse-link, so it is on the record the line above just
        // loaded — the `getItemsByInvoice` call further down is for the item edits'
        // plan, not for this.
        //
        // A DIFFERENT FACT FROM `createInvoiceAction`'s, AND THEREFORE A DIFFERENT
        // SENTENCE. That one refuses a SUBMISSION with no rows and says
        // `Add at least one item.`, which is true on a form that can add one; this
        // refuses a RECORD with none, on a screen where adding is out of scope
        // (#117) and the answer is to delete and re-enter. Its words are the
        // detail screen's, because those two say the same thing.
        if (invoiceItemsMissing(invoice)) return { error: ITEMS_MISSING_COPY.absent };
        // #648 — whose edit this is, for the `Invoice Variance Log` row an edit writes when it moves
        // a figure an acceptance stands on. The gate above is the wrapper's; this reads the
        // person, as `createInvoiceAction` reads the recorder.
        const user = await requireUser();

        // #660 — WHAT EACH ITEM STANDS ON, READ BEFORE ANY WRITE, and the writes planned from
        // it: the invoice's items off the ids it carries, its orders, and their ordered items,
        // so a share can only land on an ordered item of the item's own material at its own
        // ordered price on one of this invoice's orders (`positionCandidates`). An item the form
        // sent that is not one of this invoice's is ignored, never written — the rule this
        // action always had for a row. An item left adding up to nothing is refused here,
        // before the header is touched.
        const existing = await getItemsByInvoice(invoice.id, { rowIds: invoice.invoiceItems || [] });
        const poRecordIds = [...new Set(existing.map((it) => it.po?.[0]).filter(Boolean))];
        const orders = await Promise.all(poRecordIds.map((id) => getPOByRecordId(id)));
        const orderedItems = await getSpreadOrderedItems(orders);
        const orderedItemById = new Map(orderedItems.map((o) => [o.id, o]));
        const positionList = invoicePositions({ items: existing, orderedItemById });
        const submittedByKey = new Map(items.map((item) => [item.key, item]));

        // #674 — THE JOB OF AN INVOICE CHARGING NO ORDER, the one this read finds, and only that:
        // an invoice charging an order takes its job from it (`lib/invoiceJob.js`), so a job sent
        // for one is not written. A job newly named is read, and refused when closed, as wherever
        // a job is newly chosen (#488); the one it holds stays, closed or not.
        let jobWrite = {};
        if (jobId !== null && existing.every((it) => !it.poItem?.[0])) {
            const held = invoice.job?.[0] ?? null;
            if ((jobId || null) !== held) {
                if (jobId) {
                    const job = await getJobByRecordId(jobId).catch(() => null);
                    if (!job) return { error: "Select a Job." };
                    const closed = closedJobRefusal(job, held ? [held] : []);
                    if (closed) return { error: closed };
                }
                jobWrite = { jobId: jobId || null };
            }
        }

        // #665 — EVERY ITEM SPREAD AGAIN, AS THE PAGE SPREAD IT, OVER THIS READ: the ordered items
        // as other invoices left them (`apartFromInvoice`), each item in the order written taking
        // what the ones above left — a saved item its split as stored now, a poured one its new
        // quantity oldest order first, a hand one its split as given. WHAT IS WRITTEN IS WHAT THE
        // FORM SHOWED, OR NOTHING: for every item the reader changed, the form sent the spread it
        // showed (`spreadSignature`), and where this read gives a different one, another invoice
        // or another edit moved what is left on those orders in between. The save is refused
        // before its first write and the page refreshed with it (#378), so the split under the
        // item becomes the one the next press writes, and the reader's changes, which are the
        // form's state, stay.
        const within = positionList.map((position) => positionCandidates({ position, orderedItems }).map((o) => o.id));
        const spread = spreadInvoiceItems({
            entries: positionList.map((position, index) => {
                // #674 — an item on no order is spread over nothing, as on the entry form.
                if (position.notOnPO) return { key: NOT_ON_PO_KEY, qty: 0 };
                const item = submittedByKey.get(position.key);
                const mode = item?.mode ?? "saved";
                const split =
                    mode === "saved"
                        ? position.shares
                              .filter((s) => s.orderedItem && within[index].includes(s.orderedItem.id))
                              .map((s) => ({ orderedItemId: s.orderedItem.id, qty: s.qty }))
                        : mode === "hand"
                          ? item.split
                          : null;
                return {
                    key: position.key,
                    within: within[index],
                    qty: mode === "saved" ? splitSum(split) : parseFloat(item.qty),
                    ...(split ? { split } : {}),
                };
            }),
            orderedItems: apartFromInvoice({ orderedItems, items: existing }),
        });
        if (spread.some((s) => s.foreign)) return { error: INVOICE_SPREAD_COPY.choiceGone };
        const moved = positionList
            .map((position, index) => ({ item: submittedByKey.get(position.key), result: spread[index] }))
            .filter(({ item, result }) => item && item.mode !== "saved" && spreadSignature(result) !== item.shown);
        if (moved.length > 0) {
            const poIds = [
                ...new Set(moved.flatMap(({ result }) => result.candidates.map((c) => c.orderedItem.poId)).filter(Boolean)),
            ];
            refresh();
            return { error: INVOICE_SPREAD_COPY.stale(poIds) };
        }

        const nextPosition =
            Math.max(0, ...existing.map((it) => (typeof it.position === "number" ? it.position : 0))) + 1;
        const plans = [];
        for (const [index, position] of positionList.entries()) {
            const item = submittedByKey.get(position.key);
            if (!item) continue;
            // #674 — an item not on a PO, typed: its one invoice item takes what was typed.
            if (position.notOnPO && item.mode === "typed" && position.shares.length === 1) {
                const qty = parseFloat(item.qty);
                if (!(qty > 0) || !String(item.itemName || "").trim()) {
                    return { error: "Every item needs a name, quantity, and unit price." };
                }
                plans.push({ item, position, typed: { id: position.shares[0].id, qty } });
                continue;
            }
            // The writes that make the item's shares the spread above: each candidate's quantity
            // on the share already there, or on one made. A share no candidate holds — only a
            // hand edit in Airtable makes one — is not named, and stays as it is.
            const existingShares = position.shares.map((s) => ({
                id: s.id,
                orderedItemId: s.orderedItem?.id ?? null,
                qty: s.qty,
            }));
            const plan = planShareEdits({
                existing: existingShares,
                candidates: within[index],
                submitted: spread[index].candidates.map((c) => ({
                    invoiceItemId: existingShares.find((s) => s.orderedItemId === c.orderedItem.id)?.id ?? null,
                    orderedItemId: c.orderedItem.id,
                    qty: c.qty,
                })),
            });
            if (plan.total <= 0) return { error: "Every item needs a name, quantity, and unit price." };
            // A row made by hand holds no `Position`; a share added beside it takes a number,
            // and so does the row, or the two would read back as two items.
            const number = position.position ?? (plan.creates.length > 0 ? nextPosition + plans.length : null);
            plans.push({ item, position, plan, number });
        }

        // #673 — THE TOTALS, JUDGED WITH THE SUM THIS SAVE WILL LEAVE, BEFORE ITS FIRST WRITE: each
        // item's quantity once its writes land, at the unit price the save gives every share of it;
        // an item the form did not send, as it stands; and the header's three terms. Where that
        // differs from the Invoice Total the save needs the figures corrected or a reason
        // (`lib/invoiceTotals.js`). A reason the invoice holds is kept — who chose it and when
        // with it — while the reason, its notes and the difference are as they were; totals that
        // agree empty all four fields.
        const planByKey = new Map(plans.map((planned) => [planned.position.key, planned]));
        const calculatedTotal = invoiceSum({
            itemsSubtotal: positionList.reduce((sum, position) => {
                const planned = planByKey.get(position.key);
                if (!planned) return sum + position.shares.reduce((s, share) => s + share.qty * (share.unitPrice || 0), 0);
                return sum + (planned.typed ? planned.typed.qty : planned.plan.total) * parseFloat(planned.item.unitPrice);
            }, 0),
            shippingFee: parseFloat(shippingFee),
            tariff: tariff ? parseFloat(tariff) : 0,
            salesTax: salesTax ? parseFloat(salesTax) : 0,
        });
        const totals = { invoiceTotal: parseFloat(invoiceTotal), calculatedTotal, reason: totalsReason, notes: totalsReasonNotes };
        const reasonRefusal = totalsReasonRefusal(totals);
        if (reasonRefusal) return reasonRefusal;
        const reasonWrite = totalsReasonWrite({ ...totals, stored: invoice });

        let replacedFile = null;
        try {
            await updateInvoice(invoice.id, {
                vendorId,
                vendorInvoiceCode,
                issueDate,
                dueDate,
                invoiceTotal: parseFloat(invoiceTotal),
                shippingFee: parseFloat(shippingFee) || 0,
                tariff: tariff ? parseFloat(tariff) : null,
                // Issue #283 — Tariff's coercion; see createInvoiceHandler for why
                // it is copied rather than improved on one of the two terms.
                salesTax: salesTax ? parseFloat(salesTax) : null,
                ...jobWrite,
                totalsReason: reasonWrite ? { ...reasonWrite, byUserId: user.id } : reasonWrite,
            });
            // #672 — the corrected invoice's file, with the header it was typed from.
            if (invoiceFileUrl) {
                replacedFile = await replaceInvoiceFile(invoice.id, { url: invoiceFileUrl, filename: invoiceFileFilename });
            }

            // Apply each item's edits to its own invoice items: every share it keeps takes the
            // item's name, unit price and remark with its own quantity; a share it gains is made
            // on that ordered item with the ordered item's frozen size, maker and unit (#84); a
            // share it loses goes, its variances' record ended first and kept.
            for (const { item, position, plan, number, typed } of plans) {
                const unitPrice = parseFloat(item.unitPrice);
                const remark = item.remark || "";
                if (typed) {
                    await updateInvoiceItem(typed.id, {
                        itemName: String(item.itemName).trim(),
                        size: item.size || "",
                        maker: item.maker || "",
                        unit: item.unit,
                        qty: typed.qty,
                        unitPrice,
                        remark,
                    });
                    continue;
                }
                for (const update of plan.updates) {
                    await updateInvoiceItem(update.id, {
                        itemName: item.itemName,
                        qty: update.qty,
                        unitPrice,
                        remark,
                        ...(position.position == null && number != null ? { position: number } : {}),
                    });
                }
                for (const create of plan.creates) {
                    const orderedItem = orderedItemById.get(create.orderedItemId);
                    await createInvoiceItem({
                        invoiceRecordId: invoice.id,
                        invoiceId: invoice.invoiceId,
                        poRecordId: orderedItem.poRecordId,
                        poItemRecordId: orderedItem.id,
                        itemName: item.itemName,
                        size: orderedItem.size,
                        maker: orderedItem.maker,
                        unit: orderedItem.unit,
                        qty: create.qty,
                        unitPrice,
                        remark,
                        position: number,
                    });
                }
                if (plan.removes.length > 0) {
                    // #660 — THE INVOICE STANDS, SO WHAT WAS DECIDED ABOUT THE ITEM STANDS: each
                    // variance the log follows on it ends in a `Cleared` row before it goes, and
                    // its rows stay, their `Invoice Item` link emptied by the destroy.
                    await recordInvoiceItemsRemoved({
                        invoice,
                        items: existing.filter((it) => plan.removes.includes(it.id)),
                        orderedItemById,
                        recordedByUserId: user.id,
                    });
                    for (const id of plan.removes) await base(TABLES.INVOICE_ITEMS).destroy([id]);
                }
            }

            // Judge every variance again AFTER the edits land (set AND clear, unlike
            // creation which only sets): a correction can remove a variance, so a
            // stale flag must be cleared — each item's against the fresh Unit Price and
            // the cumulative invoiced Qty (this invoice's new Qty already included),
            // then the totals against a fresh Calculated Total, whose rollup the edits
            // have just moved. An item whose ordered-item link a hand edit emptied has
            // nothing to be compared against, and its flags clear. #648 — and an
            // acceptance whose two figures this edit moved ends in the same pass:
            // `Reopened` while its variance still stands, `Cleared` once it does not,
            // with this Admin as the one whose edit it was. One function, shared with a
            // retroactive request's attach step (#674), since both writes can move a figure
            // an acceptance stands on (lib/variance.server.js).
            await judgeInvoiceAgain({ invoiceRecordId: invoice.id, recordedByUserId: user.id });
        } catch (err) {
            // No cross-table transaction: a mid-failure may leave some fields
            // updated and others not. Since #660 a save also makes and removes
            // invoice items, so a failure can leave an item with a share made and
            // another not yet moved; every row it leaves names an ordered item of
            // the item's own choice, so the invoice reads as a split by PO the
            // office can see and correct, and a re-submit of the same form
            // plans against what landed. The final variance pass above keeps the
            // flags consistent with whatever landed on success.
            console.error("updateInvoiceAction failed", err);
            return { error: "Something went wrong updating the invoice. Please try again." };
        }

        // #140's step, `createInvoiceAction`'s shape: every write landed, so Airtable holds the
        // corrected file and the uploaded object can go once its copy is confirmed. Outside the
        // try, so a failed save keeps the object for the retry the still-open form re-submits.
        if (replacedFile) {
            after(() =>
                confirmIngestThenDelete([
                    {
                        table: TABLES.INVOICES,
                        recordId: invoice.id,
                        field: "File",
                        blobUrl: invoiceFileUrl,
                        attachmentId: replacedFile.file?.[0]?.id,
                        label: `invoice file ${invoice.invoiceId}`,
                    },
                ])
            );
        }

        redirect(`/invoices/${invoiceId}`);
    });
}

// Issue #117 — delete an invoice and its children. Admin-only, re-checked
// here. Removes the Invoice Items and, since #648, its `Invoice Variance Log` rows, then the
// Invoice. #674 — refused while a retroactive request raised from it stands, withdrawn ones
// apart: its items cover the invoice's items, and once its order is generated the invoice's
// items charge that order. The linked POs and their
// PO Items are never touched: deleting an Invoice Item only detaches this
// invoice via reverse-links, so partial-invoicing tracking on the PO side stays
// intact. Children go first so a mid-failure can only leave harmless orphan
// rows, never a corrupted PO. There is no Vercel Blob original of the attached
// file to delete: `createInvoiceAction` removes it once Airtable has ingested
// the file (#140).
export const deleteInvoiceAction = withAdminAction(
    () => ({ error: "Only an Admin can delete invoices." }),
    deleteInvoiceHandler
);

async function deleteInvoiceHandler(invoiceId) {
    return withOpsLabel("deleteInvoiceAction", async () => {
        const invoice = await getInvoiceById(invoiceId);
        if (!invoice) return { error: "That invoice no longer exists." };
        if (invoice.purchaseRequests?.length) {
            const standing = (await getPRsByRecordIds(invoice.purchaseRequests)).filter(
                (pr) => waitStage(pr) !== WAIT_STAGE.none
            );
            if (standing.length > 0) {
                return { error: RETROACTIVE_COPY.refusal.deleteInvoice(standing.map((pr) => pr.prId)) };
            }
        }

        try {
            const items = await getLinkedRecords(
                TABLES.INVOICES,
                invoice.id,
                "Invoice Items",
                TABLES.INVOICE_ITEMS
            );
            await Promise.allSettled(items.map((r) => base(TABLES.INVOICE_ITEMS).destroy([r.id])));
            // #648 — the log is the invoice's child as its items are, so it goes with them
            // rather than staying behind naming an invoice that is gone.
            await destroyInvoiceVarianceLogEntries(invoice.invoiceVarianceLog);
            await base(TABLES.INVOICES).destroy([invoice.id]);
        } catch (err) {
            console.error("deleteInvoiceAction failed", err);
            return { error: "Couldn't delete the invoice. Please try again." };
        }

        redirect("/invoices");
    });
}

// Issue #648 — accept one kind of variance on an invoice, with a reason. Admin-only,
// re-checked here since Server Actions are directly callable: accepting is invoicing,
// which is the office's (CLAUDE.md's role convention), and the control renders only
// where `user.isAdmin` is — #185's pair, held by `offline/variance-acceptance.mjs`.
//
// RETURNED, NOT THROWN (#185): `VarianceAcceptance.js` binds this through
// `useActionState`, so a refusal reaches the form it came from, beside the badge.
//
// A REFUSAL ABOUT THE PAGE BEING OUT OF DATE REFRESHES AS IT REFUSES (#378). Nothing open
// of that kind to accept means the page was drawn before an edit or another press moved
// it, and the sentence alone would stand beside a badge that is no longer true; the
// refresh redraws the page with it. A typed reason is lost by that redraw only when
// there is nothing left for it to be about.
export const acceptVarianceAction = withAdminAction(
    () => ({ error: "Only an Admin can accept a variance." }),
    acceptVarianceHandler
);

async function acceptVarianceHandler(prevState, formData) {
    return withOpsLabel("acceptVarianceAction", async () => {
        const invoiceId = formData.get("invoiceId");
        const kind = formData.get("kind");
        const itemRecordIds = formData.getAll("invoiceItemId").filter(Boolean);
        const reason = String(formData.get("reason") || "").trim();

        // #672 — a price variance: a quantity variance is not accepted, and since #673 neither
        // are the totals, whose reason is given as the invoice is entered.
        if (!isAcceptableKind(kind)) return { error: ACCEPTANCE_COPY.refusals.failed };
        // The reason's own refusal says so, and its form puts the caret back in the box (#522).
        if (!reason) return { error: ACCEPTANCE_COPY.refusals.reason, refused: "reason" };

        const user = await requireUser();
        let result;
        try {
            result = await acceptVariance({ invoiceId, kind, itemRecordIds, reason, recordedByUserId: user.id });
        } catch (err) {
            console.error("acceptVarianceAction failed", err);
            return { error: ACCEPTANCE_COPY.refusals.failed };
        }
        if (result.stale) {
            refresh();
            return { error: ACCEPTANCE_COPY.refusals.stale };
        }

        redirect(`/invoices/${invoiceId}`);
    });
}

// #666 — AN ADMIN TAKES AN ACCEPTANCE BACK, right after making it or at any time since: an
// `Acceptance undone` row and the cache cleared, so the variance reads open again. One press and
// no reason — `lib/variance.js` has why. Admin-only, as accepting is, and re-checked here since
// Server Actions are directly callable; the control renders where `user.isAdmin` is (#185's
// pair). Returned, not thrown — `VarianceAcceptance.js` binds it — and a refusal about the page
// being out of date refreshes as it refuses (#378): nothing accepted left to reopen means an
// edit or another press moved it.
export const reopenVarianceAction = withAdminAction(
    () => ({ error: "Only an Admin can reopen a variance." }),
    reopenVarianceHandler
);

async function reopenVarianceHandler(prevState, formData) {
    return withOpsLabel("reopenVarianceAction", async () => {
        const invoiceId = String(formData.get("invoiceId") || "");
        const kind = String(formData.get("kind") || "");
        const itemRecordIds = formData.getAll("invoiceItemId").filter(Boolean);
        if (!isAcceptableKind(kind)) return { error: ACCEPTANCE_COPY.refusals.reopen };

        const user = await requireUser();
        let result;
        try {
            result = await reopenVariance({ invoiceId, kind, itemRecordIds, recordedByUserId: user.id });
        } catch (err) {
            console.error("reopenVarianceAction failed", err);
            return { error: ACCEPTANCE_COPY.refusals.reopen };
        }
        if (result.stale) {
            refresh();
            return { error: ACCEPTANCE_COPY.refusals.stale };
        }

        redirect(`/invoices/${invoiceId}`);
    });
}

// #674 — RAISE THE RETROACTIVE REQUEST for what this invoice charges beyond its orders: a draft
// whose requester is the reader, covering every waiting item no draft holds, opened on
// `/prs/new` where its items are lowered or removed and its signers named, as on any draft.
//
// NOT ADMIN, AND THAT IS THE POINT: the office recorded the invoice because it could not raise
// the request, so the request is the site's. The reader must see the invoice — the walk the page
// takes, `resolveInvoiceScope`, so one they may not see reads as not found, never as refused —
// and reach its job's deliveries (`canAccessJobDeliveries`, inside `raiseRetroactiveRequest`),
// the axis the overage request and the direct purchase's claim stood on before it. Everything
// is read again here, so a request raised in another tab lands as a refusal and not a second
// draft.
//
// A BARE BUTTON RATHER THAN #217's PREVIEW. That preview existed so a reader saw the invoice, its
// unit prices and the file the quotation is taken from before becoming the requester; the
// button stands on the invoice's own page, under all three.
export async function raiseRetroactiveRequestAction(prevState, formData) {
    return withOpsLabel("raiseRetroactiveRequestAction", async () => {
        const user = await requireUser();
        const invoiceId = String(formData.get("invoiceId") || "");
        const invoice = invoiceId ? await getInvoiceById(invoiceId).catch(() => null) : null;
        if (!invoice) return { error: "Invoice not found." };
        const items = await getItemsByInvoice(invoice.id, { rowIds: invoice.invoiceItems || [] });
        const { visible, poById, prById } = await resolveInvoiceScope(user, [invoice], items);
        if (!visible.has(invoice.id)) return { error: "Invoice not found." };
        const jobRecordId =
            jobForInvoices({ invoices: [invoice], invoiceItems: items, poById, prById }).get(invoice.id) ?? null;

        let result;
        try {
            result = await raiseRetroactiveRequest({ user, invoice, invoiceItems: items, jobRecordId });
        } catch (err) {
            console.error("raiseRetroactiveRequestAction failed", err);
            return { error: "Couldn't open the request draft. Please try again." };
        }
        if (result.refusal) return { error: result.refusal };

        // #140 — every write has landed, so Airtable holds the quotation's file and the Blob
        // object can go; scheduled, which also survives the redirect below throwing.
        after(() => confirmIngestThenDelete(result.blobCleanups));
        redirect(`/prs/new?draft=${encodeURIComponent(result.pr.prId)}`);
    });
}

// #672 — THE OFFICE ASKS THE SITE FOR A RETROACTIVE REQUEST for one item's quantity variance: a
// `Site asked` row and the item's `Site Asked At`, after which the item waits on the strip above
// `/prs` and under this invoice's `Raise retroactive request`. Admin-only, as accepting is: asking
// is the office's half of settling an invoice, and the control renders only where `user.isAdmin`
// is (#185's pair). Returned, not thrown — `VarianceAcceptance.js` binds it — and a refusal about
// the page being out of date refreshes as it refuses (#378).
export const askSiteAction = withAdminAction(
    () => ({ error: "Only an Admin can ask the site." }),
    askSiteHandler
);

async function askSiteHandler(prevState, formData) {
    return withOpsLabel("askSiteAction", async () => {
        const invoiceId = String(formData.get("invoiceId") || "");
        const itemRecordId = String(formData.get("invoiceItemId") || "");
        const invoice = invoiceId ? await getInvoiceById(invoiceId).catch(() => null) : null;
        if (!invoice) return { error: "Invoice not found." };
        const user = await requireUser();
        let result;
        try {
            result = await askSiteForRequest({ invoice, itemRecordId, recordedByUserId: user.id });
        } catch (err) {
            console.error("askSiteAction failed", err);
            return { error: VARIANCE_WAIT_COPY.refusals.askSite };
        }
        if (result.stale) {
            refresh();
            return { error: VARIANCE_WAIT_COPY.refusals.stale };
        }
        redirect(`/invoices/${invoiceId}`);
    });
}

// #672 — THE OFFICE MARKS ONE ITEM'S PRICE OR QUANTITY VARIANCE AS TAKEN UP WITH THE VENDOR: a
// `Raised with vendor` row, which a corrected invoice clearing the variance ends, or for a price
// an Admin's acceptance. Admin-only, returned, refreshing on a stale refusal — `askSiteAction`'s
// shape for the same reasons.
export const raiseWithVendorAction = withAdminAction(
    () => ({ error: "Only an Admin can raise a variance with the vendor." }),
    raiseWithVendorHandler
);

async function raiseWithVendorHandler(prevState, formData) {
    return withOpsLabel("raiseWithVendorAction", async () => {
        const invoiceId = String(formData.get("invoiceId") || "");
        const kind = String(formData.get("kind") || "");
        const itemRecordId = String(formData.get("invoiceItemId") || "");
        if (!VENDOR_KINDS.includes(kind)) return { error: VARIANCE_WAIT_COPY.refusals.raiseWithVendor };
        const user = await requireUser();
        let result;
        try {
            result = await raiseWithVendor({ invoiceId, kind, itemRecordId, recordedByUserId: user.id });
        } catch (err) {
            console.error("raiseWithVendorAction failed", err);
            return { error: VARIANCE_WAIT_COPY.refusals.raiseWithVendor };
        }
        if (result.stale) {
            refresh();
            return { error: VARIANCE_WAIT_COPY.refusals.stale };
        }
        redirect(`/invoices/${invoiceId}`);
    });
}

// #672 — THE SITE DECLINES THE OFFICE'S ASK, with a reason: a `Declined` row, and the item's
// `Site Asked At` emptied with it, so it leaves the strip and the variance is the office's again.
//
// NOT ADMIN, `raiseRetroactiveRequestAction`'s axis: who may decline the ask is who may answer it
// with a request — a reader who sees the invoice (`resolveInvoiceScope`, the page's own walk, so
// one outside their scope reads as not found) and reaches its job's deliveries, asked in
// `declineSiteAsk`. The office passes the same gate. Everything is read again there, so an ask
// already answered in another tab refreshes as it refuses (#378).
export async function declineSiteAskAction(prevState, formData) {
    return withOpsLabel("declineSiteAskAction", async () => {
        const user = await requireUser();
        const invoiceId = String(formData.get("invoiceId") || "");
        const itemRecordId = String(formData.get("invoiceItemId") || "");
        const reason = String(formData.get("reason") || "").trim();
        if (!reason) return { error: VARIANCE_WAIT_COPY.refusals.reason, refused: "reason" };
        const invoice = invoiceId ? await getInvoiceById(invoiceId).catch(() => null) : null;
        if (!invoice) return { error: "Invoice not found." };
        const items = await getItemsByInvoice(invoice.id, { rowIds: invoice.invoiceItems || [] });
        const { visible, poById, prById } = await resolveInvoiceScope(user, [invoice], items);
        if (!visible.has(invoice.id)) return { error: "Invoice not found." };
        const jobRecordId =
            jobForInvoices({ invoices: [invoice], invoiceItems: items, poById, prById }).get(invoice.id) ?? null;

        let result;
        try {
            result = await declineSiteAsk({ user, invoice, jobRecordId, itemRecordId, reason });
        } catch (err) {
            console.error("declineSiteAskAction failed", err);
            return { error: VARIANCE_WAIT_COPY.refusals.decline };
        }
        if (result.refusal) return { error: result.refusal };
        if (result.stale) {
            refresh();
            return { error: VARIANCE_WAIT_COPY.refusals.stale };
        }
        redirect(`/invoices/${invoiceId}`);
    });
}
