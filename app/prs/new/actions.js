"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireUser } from "@/lib/authz";
import { base, TABLES } from "@/lib/airtable/client";
import {
    createPR,
    updatePR,
    getPRById,
    getPRByRecordId,
    getPRsByRecordIds,
} from "@/lib/airtable/purchaseRequests";
import { createItem, getItemsByPR, getItemsMatching } from "@/lib/airtable/prItems";
import { createSigner, getSignersByPR } from "@/lib/airtable/prSigners";
import { createQuotation, getQuotationsByPR, updateQuotation } from "@/lib/airtable/quotations";
import { getUserByRecordId } from "@/lib/airtable/users";
import { confirmIngestThenDelete } from "@/lib/blobIngest";
import { isOurBlobUrl } from "@/lib/fileSource";
import { notifyCurrentTurn } from "@/lib/notifications";
import { QUOTATION_ENTRY, QUOTATION_REUSE_COPY, planQuotationEntry } from "@/lib/quotationReuse";
// #170 — the merge rule and the empty-row test, both pure and both shared with the
// form. `isEmptyItemRow` moved there rather than being restated: the merge needs the
// same answer this write path needs.
import { isEmptyItemRow, mergeIdenticalItems } from "@/lib/prItemMerge";
import { retroactiveSaveRefusal } from "@/lib/retroactiveRequest.server";
import { withOpsLabel } from "@/lib/airtableOps";
import { getCategoriesByLeafCode } from "@/lib/airtable/materialCategories";
import { CATEGORY_PICKER_COPY, categoryItemFields } from "@/lib/materialCategory";
import { getAllAddresses } from "@/lib/airtable/addresses";
import { getAllJobs } from "@/lib/airtable/jobs";
import { closedJobRefusal } from "@/lib/closedJob";
import { ADDRESS_CHOICE_COPY } from "@/lib/addressChoice";
import { canAccessJobDeliveries } from "@/lib/deliveryAccess";
import { OWN_DRAFT_COPY, ownDraftRefusal, requesterOf } from "@/lib/prRequester";
import { userName } from "@/lib/userName";
import { normalizeItemText } from "@/lib/typedText";
import { isFormulaNumber } from "@/lib/airtableFormula";
// #308 — the same judgment and the same words the invoice write path has used since
// #254, asked here because this is where the figure is decided rather than where it
// is discovered.
import {
    ITEM_PRECISION_COPY,
    SHIPPING_FEE_PRECISION_COPY,
    isWholeCentPrice,
    isWholeQty,
} from "@/lib/variance";

// An item's duplicate-match identity — Item Name (case- and whitespace-
// insensitive, on the terms `normalizeItemText` stores it), Qty and Unit Price, per
// issue #61. Size/Unit/Remark deliberately excluded: the issue only calls out
// Name/Qty/Rate (Rate renamed to Unit Price in #78). The parts are what
// `getItemsMatching` asks the base for; the key is what this file compares.
function itemIdentity(item) {
    return {
        itemName: normalizeItemText(item.itemName || "").toLowerCase(),
        qty: parseFloat(item.qty),
        unitPrice: parseFloat(item.unitPrice),
    };
}
function itemKey(item) {
    const { itemName, qty, unitPrice } = itemIdentity(item);
    return `${itemName}|${qty}|${unitPrice}`;
}

// Issue #61 — flags a PR as a likely re-submission when some prior PR on the
// same job has the exact same set of items (Name/Qty/Unit Price, order and
// multiplicity insensitive), regardless of Status, since even one already PO
// Signed is still a forgotten-resubmission candidate.
//
// #708 — PER JOB, AND IN A NUMBER OF READS THE JOB'S HISTORY DOES NOT SET. Before,
// every earlier request in the narrower scope was read and then each one's items,
// one read apiece: 95 operations over 46 requests, measured on the test base. A job
// holds more requests still, so that walk would only have grown. This asks the base
// instead for the item rows holding one of the submitted name, quantity and price
// exactly (`getItemsMatching`, one read), keeps the ones on a request of this job —
// `job.purchaseRequests`, off the job row `judgeJob` already read — and takes a
// request whose matched rows are the submitted set exactly. That is necessary and not
// yet enough: the request may hold rows besides, which no match returns. So the
// requests that pass are read by id, one read, and one with exactly as many rows as
// were submitted is the duplicate. The requester is read only then. One read when
// nothing matches, three when something does.
//
// The first in the job's own link order wins, which is the order the requests were
// linked to it.
async function findDuplicatePR(job, items, excludeRecordId = null) {
    const onJob = new Set(job?.purchaseRequests ?? []);
    // Issue #72 — a resumed Draft is itself a PR on this job with these same
    // items, so skip it or it would always match itself on submit.
    if (excludeRecordId) onJob.delete(excludeRecordId);
    if (onJob.size === 0 || items.length === 0) return null;

    const identities = items.map(itemIdentity);
    // A figure `orByRows` cannot write as plain digits — a quantity past 1e21, which
    // `isWholeQty` admits — cannot be asked about, so such a submission goes on unwarned
    // rather than failing here.
    if (!identities.every((i) => isFormulaNumber(i.qty) && isFormulaNumber(i.unitPrice))) return null;
    const submittedKey = items.map(itemKey).sort().join(",");
    const matched = await getItemsMatching(identities);
    const keysByPR = new Map();
    for (const row of matched) {
        const prRecordId = row.pr?.[0];
        if (!onJob.has(prRecordId)) continue;
        keysByPR.set(prRecordId, [...(keysByPR.get(prRecordId) ?? []), itemKey(row)]);
    }
    const candidates = [...keysByPR].filter(([, keys]) => keys.sort().join(",") === submittedKey).map(([id]) => id);
    if (candidates.length === 0) return null;

    const linkOrder = job.purchaseRequests;
    const priorPr = (await getPRsByRecordIds(candidates))
        .filter((pr) => pr.itemRowIds.length === items.length)
        .sort((a, b) => linkOrder.indexOf(a.id) - linkOrder.indexOf(b.id))[0];
    if (!priorPr) return null;

    const requesterId = requesterOf(priorPr);
    const requester = requesterId ? await getUserByRecordId(requesterId) : null;

    return {
        priorPrId: priorPr.prId,
        // Issue #105 — now a full ISO timestamp (Created At); PRForm
        // formats it to a readable date in the browser's locale.
        priorDate: priorPr.createdAt,
        priorRequesterName: userName(requester) || "Unknown",
    };
}

// Both the Draft-save and the submit actions read the same set of hidden
// form fields — parse them in one place.
//
// #170 MERGES THE ITEMS HERE, WHICH IS WHY THE GUARANTEE IS THE ACTION'S AND NOT THE
// FORM'S. The form previews the same rule (lib/prItemMerge.js, one implementation
// read by both) but cannot enforce it: a Server Action is directly callable and a
// stale bundle is a client nobody controls. This exact point rather than
// persistPRFromForm, because `findDuplicatePR` (#61) runs before the write and keys a
// row on name + qty + unit price — two rows of 5 compared against a stored 10 are
// different keys, so an unmerged submission would miss a duplicate warning against a
// PR that was itself merged on save. Everything downstream of this line — the
// per-item validation, the duplicate check and the write — sees one set of items.
function parseFormState(formData) {
    const shippingFeeRaw = formData.get("shippingFee");
    return {
        jobId: formData.get("jobId") || "",
        vendorId: formData.get("vendorId") || "",
        notes: formData.get("notes") || "",
        shippingFeeRaw,
        // Issue #69 — optional; null (not 0) when left blank.
        shippingFee: shippingFeeRaw ? parseFloat(shippingFeeRaw) : null,
        // #385 — one address id, because the request stores an address and not a
        // choice: the form's two branches are a way of picking, and which one was
        // open is nothing the base keeps. See lib/addressChoice.js.
        deliveryAddressId: formData.get("deliveryAddressId") || "",
        items: mergeIdenticalItems(JSON.parse(formData.get("itemsJson") || "[]")),
        // Each entry: { userId, confirmationType } — issue #66's per-signer
        // Approval/Agreement tag, picked in SignerList.js.
        signers: JSON.parse(formData.get("signersJson") || "[]"),
        // Each entry: { url, filename, vendorQuotationCode } — issue #67.
        quotations: JSON.parse(formData.get("quotationsJson") || "[]"),
        // Issue #72 — set once a Draft has been saved/resumed; both save and
        // submit then re-target that record instead of creating a new PR. #440 —
        // read by resumedDraft and by nothing else, which is what lets a save ask
        // whose the record is before anything is computed about it.
        existingDraftRecordId: formData.get("existingDraftRecordId") || null,
        confirmed: formData.get("confirmed") === "true",
    };
}

/**
 * #674 — A RETROACTIVE REQUEST'S VENDOR AND JOB ARE ITS INVOICE'S, and each of its items
 * covers one of that invoice's items: the stored request's own vendor and job, whatever the
 * submission says, so the form's locked controls are what the screen offers and not what the
 * server trusts. Any other request's items cover nothing, whatever is sent. `existing` is the
 * judged draft (`resumedDraft`), so this runs after the owner is known.
 */
function retroactiveState(state, existing) {
    if (!existing?.invoice?.[0]) {
        return { ...state, items: state.items.map((item) => ({ ...item, invoiceItemRecordId: "" })) };
    }
    return { ...state, jobId: existing.job?.[0] ?? "", vendorId: existing.vendor?.[0] ?? "" };
}

/**
 * The draft a save names, and whether the reader may save onto it — asked before
 * anything is computed about that record (#440).
 *
 * `existingDraftRecordId` is whatever the form, or a direct call, says it is, and
 * `getPRByRecordId` returns any request by id, so until #440 a save rewrote whichever
 * request it named: someone else's, or one already submitted. A second tab holding
 * the same draft reached the second from the screen — once one tab submits, the
 * other's save replaced the request's signers and erased the approvals given.
 *
 * FIRST, AHEAD OF THE DUPLICATE CHECK AS WELL AS EVERY WRITE. `findDuplicatePR`
 * leaves the named request out of its comparison and can answer a submission in
 * place of the refusal, so running it first computed something about a record before
 * anybody knew it was the reader's — and its warning names another request, who
 * raised it and when. The judgment is `lib/prRequester.js:ownDraftRefusal`, which
 * `deleteDraftAction` asks too.
 *
 * Returns `{ existing }` — the reader's own Draft, or null when the save names none
 * — or `{ refusal }`, one of `OWN_DRAFT_REFUSAL`, or `{ failed }` when the read
 * itself went wrong.
 *
 * A READ THAT THROWS IS `gone` ONLY WHEN AIRTABLE ANSWERED ABOUT THE RECORD. An id
 * that resolves to nothing throws rather than returning null — `403 NOT_AUTHORIZED`,
 * for one that never existed and for a deleted one alike, measured for #440 — and
 * that is an answer about the record and not the key, which read the session one
 * operation earlier. A 5xx or a lost connection is not an answer about the record,
 * and reading it as `gone` would have the form let go of a draft that still exists,
 * so the next save makes a second one; it is the retryable failure it always was
 * instead.
 *
 * AN ID OF ANOTHER TABLE DOES NOT THROW. `find` answers with that table's record and
 * the mapper builds a request with no `Requester` out of it (`airtable-access.md`),
 * so it is identity that refuses it — and a `Users` row maps to `status: "Active"`,
 * which a judgment asking status first would have answered as `submitted`.
 */
async function resumedDraft(user, recordId) {
    if (!recordId) return { existing: null };
    let pr;
    try {
        pr = await getPRByRecordId(recordId);
    } catch (err) {
        const status = err?.statusCode ?? 0;
        if (status >= 400 && status < 500 && status !== 401 && status !== 429) pr = null;
        else return { failed: err };
    }
    const refusal = ownDraftRefusal(user, pr);
    return refusal ? { refusal } : { existing: pr };
}

/**
 * The refusal of a job this reader may not raise a request on (#639). Its words name
 * the control to change, in the screen's own `Select a Job`.
 */
const JOB_NOT_OFFERED = "Select a Job you're assigned to.";

/**
 * The job a save or a submission names, and whether this reader may raise a request on
 * it (#639): `{ job }` — its row, or null when none is named — or `{ refusal }`, the
 * sentence to return.
 *
 * THE RULE IS `canAccessJobDeliveries` — a requester's own `Assigned Jobs`, every job for
 * the office and the President — and the page offers the jobs `accessibleJobs` answers
 * with it, so the screen and this agree by being one function. The job is the request's
 * own `Job` link since #708, and it is what is judged.
 *
 * `getAllJobs` RATHER THAN A FIND, for `getAllAddresses`' reason below: it is the read
 * the form's own picker was built from, and an id naming no job — or a row of another
 * table, which `find` would hand back as though it were one — is simply not in it. Such
 * an id is unreachable from the screen and is answered as a job not chosen. The row it
 * finds carries `purchaseRequests`, which the duplicate check reads, so a submission
 * reads the jobs once.
 *
 * ASKED ON A SAVE AS WELL AS AT SUBMIT, which is #308's posture rather than #72's: a draft
 * may be half-finished, and a job the reader may not raise on is not an unfinished
 * answer but a wrong one. So a draft written on a job the office has since taken the
 * reader off saves again only once its job is one of theirs.
 *
 * #488 — AND A CLOSED JOB IS REFUSED, BUT FOR THE ONE THE DRAFT ALREADY STANDS ON, which is
 * the page's rule for the jobs it offers: `existing` is the draft this save re-targets, and
 * the job it stands on is its own, so a draft on a job that has closed since keeps it, saved
 * and submitted, while a new request or a draft moved to another job may not take a closed
 * one. A retroactive request is written with its invoice's job (#674), so every request
 * that stands on a job names it. The jobs are read only when a job is named.
 */
async function judgeJob(user, jobId, existing = null) {
    if (!jobId) return { job: null };
    const jobs = await getAllJobs();
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return { refusal: "Select a Job." };
    if (!canAccessJobDeliveries(user, job.id)) return { refusal: JOB_NOT_OFFERED };
    const held = existing?.job?.[0] ?? null;
    const closed = closedJobRefusal(job, held);
    if (closed) return { refusal: closed };
    return { job };
}

/**
 * What a save answers for a refusal, with the key the form reads beside the words:
 * `gone` lets the form go of the draft so the next save makes a new one, and
 * `submitted` must not, since that would make a second request for one in review.
 */
function draftRefusal(refusal) {
    return { error: OWN_DRAFT_COPY[refusal], draftRefusal: refusal };
}

/**
 * Fill each item's `categoryRecordId` and `itemName` from the catalog (#355).
 *
 * THE FORM CARRIES CODES AND THE WRITE NEEDS A RECORD ID, and this is the one
 * place the two meet. One query for every code the request carries, through
 * `orByField`, so a 20-item request costs 1 operation rather than 20 — and a
 * request whose rows are all still half-picked costs none at all.
 *
 * `Item Name` IS WRITTEN HERE RATHER THAN TYPED, from the category's own
 * `Category Label`. That keeps the frozen-copy convention every item table
 * follows — the PO snapshot copies this string, the invoice copies that — and it
 * keeps the exact text the PO PDF prints for the vendor. **The pair comes from
 * `categoryItemFields` since #367**, which is the one expression that writes the
 * two together — this path and the signing chain's edit turn are its two callers,
 * and neither may spell the assignment for itself. Nothing normalizes it:
 * `createItem` runs `normalizeItemText` on the way in as it always has, and a
 * label composed by an Airtable formula from trimmed cells has nothing to
 * collapse.
 *
 * A ROW WHOSE FOUR LEVELS ARE NOT SETTLED IS LEFT ALONE rather than refused
 * here. A Draft saves without per-item validation and that is deliberate (#72);
 * the submit path is what refuses, with a sentence about categories rather than
 * about a lookup that returned nothing.
 */
async function resolveItemCategories(items) {
    const leafCodes = items.map((item) => item.categoryCodes?.[3] || "").filter(Boolean);
    const byCode = await getCategoriesByLeafCode(leafCodes);

    return items.map((item) => {
        const category = byCode.get(item.categoryCodes?.[3] || "");
        if (!category) return { ...item, categoryRecordId: "" };
        return { ...item, ...categoryItemFields(category) };
    });
}

// Blank numeric fields on a Draft become undefined so createItem omits them
// rather than writing NaN into Airtable's number columns.
function toNumberOrUndefined(value) {
    if (value === "" || value == null) return undefined;
    const n = parseFloat(value);
    return Number.isNaN(n) ? undefined : n;
}

async function collectChildIds(prRecordId) {
    const [items, signers, quotations] = await Promise.all([
        getItemsByPR(prRecordId),
        getSignersByPR(prRecordId),
        getQuotationsByPR(prRecordId),
    ]);
    return {
        itemIds: items.map((i) => i.id),
        signerIds: signers.map((s) => s.id),
        quotationIds: quotations.map((q) => q.id),
    };
}

async function destroyChildren({ itemIds = [], signerIds = [], quotationIds = [] }) {
    // Items link to Quotations, so drop items/signers before the quotations
    // they point at.
    await Promise.allSettled([
        ...signerIds.map((id) => base(TABLES.PR_SIGNERS).destroy([id])),
        ...itemIds.map((id) => base(TABLES.PR_ITEMS).destroy([id])),
    ]);
    await Promise.allSettled(quotationIds.map((id) => base(TABLES.QUOTATIONS).destroy([id])));
}

// Shared persistence for both the Draft-save and the submit paths (issue
// #72). On a first save it creates the PR record (Status: Draft, via
// createPR). On a re-save of an existing Draft it updates the scalar fields
// and rebuilds the children from the current form state.
//
// Children are rebuilt "create the new generation, then delete the old one"
// rather than the reverse, so a failure partway through leaves the previous
// generation intact — a re-save never loses already-saved children. On a
// first-save failure the freshly created PR record is removed too, so a
// failed save leaves no trace (same guarantee the original submit had).
//
// Issue #142 — Quotations are the exception to that rebuild, because they are
// the only child here holding an attachment. Rebuilding one means handing
// Airtable the url the form is carrying, and for an entry that came from a
// re-opened Draft that url is Airtable's own signed url, good for ~2h. Past
// that window the attachment write still SUCCEEDS and silently lands empty
// (docs/notes/uploads-and-drafts.md), so re-saving a Draft the next morning deleted the
// quotation file. The fix is not to refresh the url before re-submitting —
// that narrows the window without closing it — but to stop rewriting an
// attachment that never changed: such an entry keeps its existing Quotation
// record, and only a genuinely new upload creates one.
//
// Issue #438 — AND A URL THAT WOULD BE WRITTEN IS ONE OF OURS, OR NOTHING IS
// WRITTEN. The reads below come first so that every entry's fate is decided before
// the first write, and a refusal comes back as `{ refusal }` — the sentence for the
// caller to return — with the Draft exactly as it was.
//
// #440 — `existing` ARRIVES JUDGED. It is the reader's own Draft, which each caller
// learned from resumedDraft before computing anything else about it, or null for a
// new request; this function reads no request by id, so there is no second place
// whose owner could go unasked.
async function persistPRFromForm({ user, state, existing }) {
    const { jobId, vendorId, notes, shippingFee, deliveryAddressId, items, signers, quotations } =
        state;

    const oldChildIds = existing ? await collectChildIds(existing.id) : null;

    // Which Quotation records this PR actually has right now. A recordId the
    // form carries that is absent here is not reusable: two tabs on the same
    // Draft, one of which replaces a file and saves, is enough to make one,
    // since a replacement is a destroy-and-create and the other tab's copy of
    // that record id is dead afterwards. Such an entry fell through to the
    // create path with a url that may have expired — the hole #142 narrowed —
    // and is refused since #438 instead.
    const liveQuotationIds = new Set(oldChildIds?.quotationIds ?? []);

    // Issue #438 — WHAT EACH ENTRY BECOMES, DECIDED ONCE AND BEFORE ANYTHING IS
    // WRITTEN. The rule and its reasoning live in lib/quotationReuse.js; this
    // supplies the facts. The loop below walks this same plan, so the entry the
    // refusal judged and the entry the loop writes cannot be judged twice.
    const plan = quotations.map((q) => ({
        q,
        fate: planQuotationEntry({
            recordId: q.recordId,
            hasFile: Boolean(q.url),
            hasCode: Boolean((q.vendorQuotationCode || "").trim()),
            isLiveRecord: liveQuotationIds.has(q.recordId),
            isOurFile: isOurBlobUrl(q.url),
        }),
    }));
    const refused = plan.find(
        ({ fate }) => fate === QUOTATION_ENTRY.changedElsewhere || fate === QUOTATION_ENTRY.notOurFile
    );
    if (refused) {
        // The reader is told what they can act on; the real reason is logged —
        // #438's shape.
        console.error(`persistPRFromForm refused a quotation file url that is not on our Blob store (${refused.fate})`);
        return {
            refusal:
                refused.fate === QUOTATION_ENTRY.changedElsewhere
                    ? QUOTATION_REUSE_COPY.changedElsewhere
                    : "Every quotation needs a file attached.",
        };
    }

    let pr;
    if (existing) {
        pr = { id: existing.id, prId: existing.prId };
        await updatePR(existing.id, {
            jobId,
            vendorId,
            notes,
            shippingFee,
            deliveryAddressId,
        });
    } else {
        pr = await createPR({
            requesterId: user.id,
            jobId,
            vendorId,
            notes,
            shippingFee,
            deliveryAddressId,
        });
    }

    const createdQuotationIds = [];
    const createdItemIds = [];
    const createdSignerIds = [];
    // Issue #140 — Blob objects this persist ingested, handed back to the
    // caller (saveDraftAction / createPRAction) to clean up at the end of its
    // transaction rather than here, mid-transaction.
    const blobCleanups = [];
    // Issue #142 — Quotation records carried over from the previous generation
    // instead of rebuilt, so the teardown below spares them.
    const reusedQuotationIds = new Set();
    // Code edits on those carried-over records, applied only once the new
    // generation is fully in place: a reused record belongs to the previous
    // generation, and the rollback cannot undo a write to it.
    const pendingCodeUpdates = [];

    try {
        // Quotations first — each becomes its own record and items link to
        // them. Index-aligned with the form array (null for skipped
        // entries) so item.quotationIndex still maps correctly. A Draft
        // keeps any entry with a file OR a typed code; fully-empty entries
        // are dropped (issue #72 decision).
        const quotationByIndex = [];
        for (const { q, fate } of plan) {
            if (fate === QUOTATION_ENTRY.skip) {
                quotationByIndex.push(null);
                continue;
            }

            // Issue #142 — picking a new file goes through upload(), so a
            // replacement reads as a fresh upload and takes the create path below
            // with a url Airtable can actually fetch. Editing only the code leaves
            // the url alone, so the file is kept and only the code is written.
            if (fate === QUOTATION_ENTRY.reuse) {
                reusedQuotationIds.add(q.recordId);
                pendingCodeUpdates.push({
                    recordId: q.recordId,
                    vendorQuotationCode: (q.vendorQuotationCode || "").trim(),
                });
                quotationByIndex.push(q.recordId);
                continue;
            }

            const created = await createQuotation({
                prRecordId: pr.id,
                prId: pr.prId,
                vendorId,
                vendorQuotationCode: q.vendorQuotationCode,
                file: q.url ? [{ url: q.url, filename: q.filename || undefined }] : [],
            });
            quotationByIndex.push(created.id);
            createdQuotationIds.push(created.id);
            // Issue #140 — remember what to clean up, but don't clean up here:
            // the caller does it once its own last write has landed, so a
            // rollback below leaves the object available for the retry.
            // isOurBlobUrl filters out an entry carrying a code and no file — the
            // only created entry whose url is not ours, since the plan refused
            // every other one before anything was written (#438).
            if (isOurBlobUrl(q.url)) {
                blobCleanups.push({
                    table: TABLES.QUOTATIONS,
                    recordId: created.id,
                    field: "File",
                    blobUrl: q.url,
                    // Airtable's id for the attachment it just accepted; the
                    // confirm check follows this exact attachment.
                    attachmentId: created.file?.[0]?.id,
                    label: `quotation file ${created.quotationId}`,
                });
            }
        }
        const persistedQuotationIds = quotationByIndex.filter(Boolean);

        for (const item of items) {
            if (isEmptyItemRow(item)) continue;
            // 0 kept quotations: no link. Exactly 1: every item auto-links to
            // it. 2+: quotationIndex picks which (defaulting to the first);
            // that slot may have been dropped, in which case no link.
            const quotationRecordId =
                persistedQuotationIds.length === 0
                    ? null
                    : persistedQuotationIds.length === 1
                      ? persistedQuotationIds[0]
                      : quotationByIndex[item.quotationIndex ?? 0] ?? null;

            const created = await createItem({
                prRecordId: pr.id,
                prId: pr.prId,
                itemName: item.itemName,
                categoryRecordId: item.categoryRecordId || "",
                size: item.size,
                maker: item.maker,
                unit: item.unit,
                qty: toNumberOrUndefined(item.qty),
                unitPrice: toNumberOrUndefined(item.unitPrice),
                remark: item.remark,
                quotationRecordId,
                // #674 — the invoice item a retroactive request's row covers; none on any other.
                invoiceItemRecordId: existing?.invoice?.[0] ? item.invoiceItemRecordId || null : null,
            });
            createdItemIds.push(created.id);
        }

        for (let i = 0; i < signers.length; i++) {
            const created = await createSigner({
                prRecordId: pr.id,
                prId: pr.prId,
                signerUserId: signers[i].userId,
                sequenceOrder: i + 1,
                confirmationType: signers[i].confirmationType,
            });
            createdSignerIds.push(created.id);
        }
    } catch (err) {
        // Roll back only the generation we just created; any previous
        // generation is still present and untouched.
        await destroyChildren({
            itemIds: createdItemIds,
            signerIds: createdSignerIds,
            quotationIds: createdQuotationIds,
        });
        if (!existing && pr) {
            await base(TABLES.PURCHASE_REQUESTS).destroy([pr.id]).catch(() => {});
        }
        throw err;
    }

    // Success — on a re-save, drop the previous generation of children now
    // that the new one is fully in place. Issue #142: except the Quotation
    // records that were carried over rather than rebuilt, which ARE the new
    // generation for their entries.
    if (oldChildIds) {
        await destroyChildren({
            ...oldChildIds,
            quotationIds: oldChildIds.quotationIds.filter((id) => !reusedQuotationIds.has(id)),
        });
    }

    // Issue #142 — deferred to here so a failure above leaves the carried-over
    // records exactly as they were; the rollback can only undo what this pass
    // created. Best-effort per record: the file is safe either way, and losing
    // the user's save over a code that didn't take would be backwards.
    for (const update of pendingCodeUpdates) {
        await updateQuotation(update.recordId, {
            vendorQuotationCode: update.vendorQuotationCode,
        }).catch((err) =>
            console.error(`[#142] couldn't update Vendor Quotation Code on ${update.recordId}`, err)
        );
    }

    return { pr, blobCleanups };
}

// Issue #72 — persist the in-progress PR as a Draft. Deliberately skips the
// full submit-time validation (Job/Vendor/items/signers/quotations may all
// be incomplete or empty) and the duplicate-PR check. Bound to useActionState
// in PRForm.js; returns { savedDraft } or { error } rather than redirecting,
// so the Requester stays on the form and can keep editing.
export async function saveDraftAction(prevState, formData) {
    return withOpsLabel("saveDraftAction", async () => {
        const user = await requireUser();
        const parsed = parseFormState(formData);
        // #440 — whose the named draft is, before anything else is asked about the
        // save; see resumedDraft for why it is first.
        const resumed = await resumedDraft(user, parsed.existingDraftRecordId);
        if (resumed.refusal) return draftRefusal(resumed.refusal);
        if (resumed.failed) {
            console.error("saveDraftAction could not read the draft it names", resumed.failed);
            return { error: "Couldn't save the draft. Please try again." };
        }
        const forced = retroactiveState(parsed, resumed.existing);
        // #639 — the job the draft would be on, before anything is resolved or written.
        const judged = await judgeJob(user, forced.jobId, resumed.existing);
        if (judged.refusal) return { error: judged.refusal };
        // Resolved even on a Draft, so a saved row carries its link and its
        // composed name rather than being repaired at submit — and so a Draft
        // re-opened tomorrow shows the same item text a signer will see. Rows
        // still half-picked come back untouched; that is the state a Draft is
        // allowed to be in.
        const state = { ...forced, items: await resolveItemCategories(forced.items) };

        if (state.shippingFeeRaw && Number.isNaN(state.shippingFee)) {
            return { error: "Shipping Fee must be a number." };
        }
        // #308 — A SECOND QUESTION ABOUT THE SAME BOX, NOT A REPLACEMENT FOR THE ONE
        // ABOVE. That one asks whether a figure was typed at all; this asks where it
        // lands. An empty box and `1.005` are two mistakes and their readers need two
        // sentences.
        if (!isWholeCentPrice(state.shippingFee)) {
            return { error: SHIPPING_FEE_PRECISION_COPY };
        }
        // THE DRAFT REFUSES TOO, AND THAT IS THE POINT RATHER THAN AN OVERSIGHT. #72
        // lets a Draft be half-finished, and a fraction is not an unfinished state —
        // it is a wrong value, and the whole of #308 is that the later it is caught
        // the worse it is. Without this the service guard would still stop the write
        // and the person who typed `2.5` would get `Couldn't save the draft. Please
        // try again.` on an input they could fix — the exact shape #254 spent an issue
        // removing from the invoice form.
        //
        // COERCED THE WAY THIS PATH ALREADY COERCES, which is what keeps it from
        // refusing a Draft for being a Draft: `toNumberOrUndefined` is what
        // `persistPRFromForm` writes with, and both predicates abstain on `undefined`,
        // so a row with an empty quantity saves exactly as it did before.
        for (const item of state.items) {
            if (!isWholeQty(toNumberOrUndefined(item.qty))) {
                return { error: ITEM_PRECISION_COPY.qty };
            }
            if (!isWholeCentPrice(toNumberOrUndefined(item.unitPrice))) {
                return { error: ITEM_PRECISION_COPY.unitPrice };
            }
        }
        // #674 — no item of a retroactive request asks for more than its invoice item
        // charges beyond an order, a draft too: a figure past it is wrong, not unfinished.
        const retroactiveRefusal = await retroactiveSaveRefusal({
            request: resumed.existing,
            items: state.items.filter((item) => !isEmptyItemRow(item)),
        });
        if (retroactiveRefusal) return { error: retroactiveRefusal };

        try {
            const result = await persistPRFromForm({ user, state, existing: resumed.existing });
            // Issue #438 — refused before anything was written, so nothing was saved
            // and there is no object of ours to clean up: the sentence is the answer.
            if (result.refusal) return { error: result.refusal };
            const { pr, blobCleanups } = result;
            // Issue #140 — the Draft save IS this action's whole transaction, so
            // this is its end: Airtable has the quotation files, the Blob objects
            // can go. Never inside persistPRFromForm, whose rollback has to be
            // able to hand the same URLs back to a retry.
            //
            // Scheduled with after() rather than awaited: the Requester has no
            // stake in cleanup and shouldn't wait ~1s per file for it. Ordering is
            // unaffected — after() only runs once the writes above have succeeded
            // and the response is on its way — and if it doesn't run at all the
            // result is one orphan, the same outcome a failed del() already has.
            after(() => confirmIngestThenDelete(blobCleanups));
            return { savedDraft: { prId: pr.prId, recordId: pr.id } };
        } catch (err) {
            console.error("saveDraftAction failed", err);
            return { error: "Couldn't save the draft. Please try again." };
        }
    });
}

// Issue #109 — delete one of the Requester's own Draft PRs from the drafts
// list. Re-checks server-side, independent of any frontend guard, that the
// PR exists, is still a Draft, and belongs to the caller: a forged prId for
// someone else's PR or one already In Review is rejected. Removes the child
// records first (destroying a Quotations record also drops its Airtable File
// attachment), then the PR itself. The Vercel Blob originals of quotation
// files are intentionally not touched here (tracked separately).
//
// #440 — THE SAME JUDGMENT AS A SAVE, IN THE SAME WORDS. This asked status before
// identity and answered a stranger `You can only delete your own drafts.` and
// `Only drafts can be deleted here.`, which told anyone holding a guessable PR ID
// that a request by that id existed and whether it was still a draft. It is
// `ownDraftRefusal` now, so another person's request reads as one that does not
// exist, and the requester of one submitted in the meantime is told that.
export async function deleteDraftAction(prId) {
    return withOpsLabel("deleteDraftAction", async () => {
        const user = await requireUser();

        const pr = await getPRById(prId);
        const refusal = ownDraftRefusal(user, pr);
        if (refusal) return draftRefusal(refusal);

        try {
            // Children (best-effort, allSettled) before the PR, so a mid-failure
            // can only leave harmless orphan child rows — never a half-deleted PR
            // still visible in the list. The list row is removed by the client
            // only on { ok: true }, so a failed PR destroy keeps the row.
            const childIds = await collectChildIds(pr.id);
            await destroyChildren(childIds);
            await base(TABLES.PURCHASE_REQUESTS).destroy([pr.id]);
        } catch (err) {
            console.error("deleteDraftAction failed", err);
            return { error: "Couldn't delete the draft. Please try again." };
        }

        return { ok: true, deletedPrId: prId };
    });
}

// Bound to useActionState (see PRForm.js): takes (prevState, formData),
// returns { error }/{ duplicateWarning } on a validation/write failure
// instead of throwing — a thrown error has no error boundary to land on in
// this app and would show Next's generic server error page instead of
// telling the requester what to fix.
export async function createPRAction(prevState, formData) {
    return withOpsLabel("createPRAction", async () => {
        const user = await requireUser();
        const parsed = parseFormState(formData);
        // #440 — whose the named draft is, before the duplicate check below leaves
        // it out of a comparison and before anything is written; see resumedDraft.
        const resumed = await resumedDraft(user, parsed.existingDraftRecordId);
        if (resumed.refusal) return draftRefusal(resumed.refusal);
        if (resumed.failed) {
            console.error("createPRAction could not read the draft it names", resumed.failed);
            return { error: "Something went wrong creating the PR. Please try again." };
        }
        const forced = retroactiveState(parsed, resumed.existing);
        // Before the duplicate check, deliberately: #61 keys a row on its name,
        // and a name is composed from the category now — so the incoming rows
        // have to carry theirs before they can be compared with a stored PR's.
        const state = { ...forced, items: await resolveItemCategories(forced.items) };
        const {
            jobId,
            vendorId,
            items,
            signers,
            quotations,
            shippingFee,
            shippingFeeRaw,
            deliveryAddressId,
            confirmed,
        } =
            state;

        if (!jobId) return { error: "Select a Job." };
        // #639 — the job, first. What matters most is that it runs ahead of the
        // duplicate check below, which names another request on the same job, who
        // raised it and when: not this reader's to learn about a job they may not
        // raise on.
        const judged = await judgeJob(user, jobId, resumed.existing);
        if (judged.refusal) return { error: judged.refusal };
        if (!vendorId) return { error: "Select a Vendor." };
        // #385 — REQUIRED AT SUBMIT AND NOT AT SAVE, which is every other required
        // field's shape on this form: a Draft is allowed to be half-finished (#72)
        // and this is the moment every answer has to be there. Without it the
        // order document goes on printing a dash where a vendor reads the ship-to,
        // which is the state this whole chain exists to end.
        if (!deliveryAddressId) return { error: ADDRESS_CHOICE_COPY.required };
        // And it has to name a row. Unreachable from the screen, which offers only
        // addresses it loaded — but a Server Action is directly callable, and an
        // id that names nothing would fail the whole write at Airtable rather than
        // here. One list, the same read the form's own picker was built from.
        if (!(await getAllAddresses()).some((a) => a.id === deliveryAddressId)) {
            return { error: ADDRESS_CHOICE_COPY.unknown };
        }
        if (items.length === 0) {
            return { error: "Add at least one item." };
        }
        for (const item of items) {
            // The category first, because it is the one a person can be halfway
            // through: an unresolved row means the four levels were not settled,
            // or were settled on a path that has since left the catalog. Naming
            // the category rather than the name is what makes the sentence
            // actionable — there is no name field to go and fill in.
            if (!item.categoryRecordId) {
                return { error: CATEGORY_PICKER_COPY.incomplete.text };
            }
            if (!item.qty || !item.unitPrice) {
                return { error: "Every item needs a quantity and a unit price." };
            }
            // #308 — AFTER the presence check, so a blank is answered by the sentence
            // that is about blankness. `parseFloat` because the form submits a hidden
            // `itemsJson` of strings, which is the same coercion the invoice actions
            // make and the reason `isWholeQty("3")` would be false.
            if (!isWholeQty(parseFloat(item.qty))) {
                return { error: ITEM_PRECISION_COPY.qty };
            }
            if (!isWholeCentPrice(parseFloat(item.unitPrice))) {
                return { error: ITEM_PRECISION_COPY.unitPrice };
            }
        }
        if (signers.length === 0) {
            return { error: "Assign at least one signer." };
        }
        if (shippingFeeRaw && Number.isNaN(shippingFee)) {
            return { error: "Shipping Fee must be a number." };
        }
        // #308 — the fee lands in `Purchase Orders."Total Amount"` beside the item
        // amounts, which is the TOTAL line the vendor reads.
        if (!isWholeCentPrice(shippingFee)) {
            return { error: SHIPPING_FEE_PRECISION_COPY };
        }
        // At least one Quotation is required (not optional) — a PR always
        // needs the vendor's actual quote on file.
        if (quotations.length === 0) {
            return { error: "Add at least one quotation." };
        }
        // A Quotation entry with no file attached can't become a real
        // Quotations record — the Requester must either attach one or remove
        // the entry (PRForm.js disables Submit for this same reason; this is
        // the authoritative check).
        for (const quotation of quotations) {
            if (!quotation.url) {
                return { error: "Every quotation needs a file attached." };
            }
        }
        // #674 — a retroactive request's items, against what its invoice charges beyond an
        // order now; read afresh, since another request may have taken an item meanwhile.
        const retroactiveRefusal = await retroactiveSaveRefusal({ request: resumed.existing, items });
        if (retroactiveRefusal) return { error: retroactiveRefusal };

        // Submit-time check, skipped once the Requester has confirmed past a
        // previously-shown warning.
        if (!confirmed) {
            const duplicate = await findDuplicatePR(judged.job, items, resumed.existing?.id ?? null);
            if (duplicate) {
                return { duplicateWarning: duplicate };
            }
        }

        let pr;
        let blobCleanups = [];
        try {
            const result = await persistPRFromForm({ user, state, existing: resumed.existing });
            // Issue #438 — refused before the first write, so a Draft being submitted
            // is still the Draft it was, and nothing is flipped to In Review.
            if (result.refusal) return { error: result.refusal };
            pr = result.pr;
            blobCleanups = result.blobCleanups;
            // Submission starts the review chain — whether this PR began as a
            // fresh form or a resumed Draft (issue #72), reaching here is the
            // actual submission. Current Signer Step 1 = the first signer's turn.
            // The same record transitions Draft -> In Review, keeping its PR ID,
            // Created At, and history continuous.
            await updatePR(pr.id, { status: "In Review", currentSignerStep: 1 });
        } catch (err) {
            // persistPRFromForm already rolled back its own partial writes (and,
            // for a fresh submit, the PR record itself). A failure in the status
            // flip after a successful persist leaves a resumable Draft rather
            // than a corrupt half-PR, which is acceptable.
            console.error("createPRAction failed", err);
            return { error: "Something went wrong creating the PR. Please try again." };
        }

        // Issue #140 — after the last write of the submit transaction (the
        // Draft -> In Review flip above), not after the quotation write inside
        // persistPRFromForm: a failure between the two rolls the children back,
        // and the Requester's retry re-submits these same URLs. Deferred via
        // after() (see saveDraftAction), which also removes a placement trap
        // here: this action ends in redirect(), which throws, so an awaited
        // cleanup only works while it sits above that line.
        after(() => confirmIngestThenDelete(blobCleanups));

        // Best-effort — see lib/notifications.js. Signer #1 is signers[0]
        // (Sequence Order 1, the PR's starting Current Signer Step).
        await notifyCurrentTurn({ pr, turn: { type: "signer", userId: signers[0].userId } });

        // Issue #121 — land on the submitted PR's detail page (matching the
        // invoice flow, #115), whether this was a fresh submit or a promoted
        // Draft: both end as the same In Review PR, so both go to its detail.
        redirect(`/prs/${encodeURIComponent(pr.prId)}`);
    });
}
