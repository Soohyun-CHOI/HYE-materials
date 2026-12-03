"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { refuseOversizeUpload } from "@/lib/uploadLimit";
import FileViewer from "@/app/components/FileViewer";
import { FILE_AXIS } from "@/lib/fileLinks";
import { createPRAction, saveDraftAction, deleteDraftAction } from "./actions";
import { PR_ITEM_MERGE_COPY, describeMerge } from "@/lib/prItemMerge";
import CategoryPicker from "@/app/components/CategoryPicker";
import SignerList from "./SignerList";
import { CANONICAL_UNITS } from "@/lib/units";
import { DAY_FORMAT, formatUSD } from "@/lib/format";
// #374 — this form is a Client Component and its three moments were already
// resolving against the reader on the CLIENT, and against the server in the
// markup they hydrate. The resume prompt renders on the first paint, so those
// two disagreed whenever the two zones did. The component waits for the mount,
// which is what makes the two renders identical.
import Instant from "@/app/components/Instant";
// #385 — the delivery address control: which addresses it offers, which branch a
// stored one came back as, and every word it says. Pure, so this Client
// Component may import it (#162: an import is an execution).
import {
    ADDRESS_CHOICE_COPY as ADDRESS_COPY,
    addressChoiceFromStored,
    addressOptions,
    chosenAddressId,
    jobDefaultAddressId,
} from "@/lib/addressChoice";
import { MODAL_BACKDROP, MODAL_CARD } from "@/app/components/modalStyles";
// #440 — the two answers a save can get about the draft it names, their words, and
// what this form does with its quotation entries once that draft is gone. Both
// modules are pure, so this Client Component may import them.
import { OWN_DRAFT_COPY, OWN_DRAFT_REFUSAL } from "@/lib/prRequester";
import { detachQuotations } from "@/lib/quotationReuse";
import { RETROACTIVE_COPY } from "@/lib/retroactiveRequest";

// quotationIndex: null until the Requester picks one (issue #67) — only
// meaningful once 2+ Quotations exist; ignored (and auto-resolved server-
// side to the sole Quotation, if any) when there's 0 or 1.
// categoryCodes: the four level codes, outermost first, blank until picked
// (#355). It replaced the typed itemName — `itemName` survives on the row only
// to carry what a pre-catalog Draft had, and is never edited here.
const EMPTY_ITEM = {
    categoryCodes: ["", "", "", ""],
    // Whether this row OPENED with a category picked (#367) — so clearing the
    // first level can be told from a row that never had one. Display only: the
    // save paths read the stored record rather than anything the browser sends.
    hadCategory: false,
    itemName: "",
    size: "",
    maker: "",
    unit: "",
    qty: "",
    unitPrice: "",
    remark: "",
    quotationIndex: null,
    // #674 — the invoice item a retroactive request's row covers, "" on any other row.
    invoiceItemRecordId: "",
};
// recordId is "" for an entry added in this session and the stored Quotation's
// record id for one hydrated from a Draft (#142).
const EMPTY_QUOTATION = { recordId: "", file: { status: "idle" }, vendorQuotationCode: "" };
const inputClass =
    "rounded border border-zinc-300 px-2 py-1";
const fieldClass =
    "mt-1 w-full rounded border border-zinc-300 px-3 py-2 disabled:opacity-50";

// Maps a loadPRDraft() result (#72 reload contract) into PRForm's client
// state shape. Shared by the #73 "Resume" button and the #74 open-a-draft
// path so both hydrate identically.
function formStateFromDraft(d, categories) {
    // #355 — a stored item carries a `Category` record id and the form works in
    // level codes, so the tree the page already fetched is what joins them. A
    // row whose link is gone (a path deleted in Airtable) resolves to nothing
    // and opens unpicked, which is the same state a pre-catalog row opens in.
    const codesByRecordId = new Map((categories || []).map((c) => [c.recordId, c.codes]));
    return {
        jobId: d.jobId || "",
        vendorId: d.vendorId || "",
        // #385 — the stored link. Which branch of the address control wrote it is
        // derived against the job's own default, in the component, because that is
        // where the job list is.
        deliveryAddressId: d.deliveryAddressId || "",
        shippingFee: d.shippingFee === "" || d.shippingFee == null ? "" : String(d.shippingFee),
        notes: d.notes || "",
        items: d.items.length
            ? d.items.map((it) => ({
                  categoryCodes:
                      codesByRecordId.get(it.categoryRecordId)?.slice() ?? ["", "", "", ""],
                  hadCategory: Boolean(codesByRecordId.get(it.categoryRecordId)),
                  itemName: it.itemName || "",
                  size: it.size || "",
                  maker: it.maker || "",
                  unit: it.unit || "",
                  qty: it.qty === "" || it.qty == null ? "" : String(it.qty),
                  unitPrice: it.unitPrice === "" || it.unitPrice == null ? "" : String(it.unitPrice),
                  remark: it.remark || "",
                  quotationIndex: it.quotationIndex ?? null,
                  invoiceItemRecordId: it.invoiceItemRecordId || "",
              }))
            : [{ ...EMPTY_ITEM }],
        signers: d.signers.map((s) => ({
            userId: s.userId,
            confirmationType: s.confirmationType || "Approval",
        })),
        quotations: d.quotations.length
            ? d.quotations.map((q) => ({
                  // #142 — carried so the save path can tell "the Requester
                  // never touched this file" from "this is a new upload". It
                  // travels in the same object as the url, so the two cannot
                  // come to describe different records; picking a new file
                  // replaces `file` and leaves recordId, which is exactly the
                  // "replaced" signal.
                  recordId: q.recordId || "",
                  // #331 — `quotationId` and `fileType` sit ON THE FILE rather than
                  // beside it, and that placement is the whole of what tells the two
                  // states apart. They describe the file Airtable holds, so picking a
                  // new one replaces this object and takes them with it — which is
                  // exactly #142's "replaced" signal, read one level down. Were they
                  // on the entry, a replaced file would still render a viewer pointed
                  // at the record's previous document.
                  file: q.url
                      ? {
                            status: "done",
                            url: q.url,
                            filename: q.filename,
                            quotationId: q.quotationId,
                            fileType: q.fileType,
                        }
                      : { status: "idle" },
                  vendorQuotationCode: q.vendorQuotationCode || "",
              }))
            : [{ ...EMPTY_QUOTATION }],
        draftRecordId: d.recordId || "",
    };
}

export default function PRForm({
    myJobs,
    otherJobs,
    // #639 — the job of the draft opened here when the reader is not offered it, or
    // null. Listed only while it is the one chosen, and never choosable: see the page.
    unofferedJob = null,
    // #488 — the closed job the draft opened here stands on, or null, with the draft's record
    // id and whether it is the reader's own: offered while the form edits that draft. And the
    // sentence saying every job the reader may use has closed, or null: the page's judgment
    // (`lib/closedJob.js:noOpenJob`), said under the choice.
    heldJob = null,
    noOpenJobNotice = null,
    vendors,
    users,
    // The whole category tree, fetched once by the page (#355). See
    // `getCategoryTree` for why it is one read rather than one per level.
    categories = [],
    // #385 — every address on the base, fetched once by the page. The picker's
    // two groups and the duplicate-free list both come out of this.
    addresses = [],
    initialDraft = null,
    draftLabel = null,
    autoResume = false,
    draftList = [],
    // #674 — when the draft handed in is a retroactive request: its record id, its invoice's
    // ID, and for each invoice item one of its rows covers, what it charges beyond an order —
    // `{ draftRecordId, invoiceId, covers: { [invoice item record id]: { invoiceItemId, beyond,
    // unit } } }`, or null.
    retroactive = null,
}) {
    // #440 — A SAVE REFUSED BECAUSE ITS DRAFT IS GONE LETS GO OF THAT DRAFT, HERE,
    // where the answer arrives, so it is handled once per answer rather than by an
    // effect that would have to tell a new answer from one it had already seen. Only
    // `gone`: the draft was deleted, from this tab's list or anywhere else, so what is
    // typed can only be kept by saving it as a new request. `submitted` keeps the
    // draft and its sentence sends the reader to the request that exists, because a
    // new one would be a second request for what is already in review.
    async function submitThenDetach(prev, formData) {
        const result = await createPRAction(prev, formData);
        if (result?.draftRefusal === OWN_DRAFT_REFUSAL.gone) detachFromDraft();
        return result;
    }
    async function saveThenDetach(prev, formData) {
        const result = await saveDraftAction(prev, formData);
        if (result?.draftRefusal === OWN_DRAFT_REFUSAL.gone) detachFromDraft();
        return result;
    }
    const [submitState, submitAction, submitPending] = useActionState(submitThenDetach, null);
    const [draftState, draftAction, draftPending] = useActionState(saveThenDetach, null);

    // Issue #74 — when the page hands us a Draft to open directly
    // (autoResume: an explicit pick from the drafts list, via ?draft), seed
    // the form straight from it. Initializing state from this avoids a
    // blank-then-fill flash and needs no resume prompt (the user already
    // chose it). The #73 "Resume" button applies the same mapping on click.
    const seed = autoResume && initialDraft ? formStateFromDraft(initialDraft, categories) : null;

    // Issue #72 — draft identity: both Save Draft and Submit re-target this
    // same record (Submit promoting Draft -> In Review) rather than creating
    // a new PR. Seeded when a Draft is opened directly, else set by
    // resumeDraft() or after the first successful Save.
    const [draftRecordId, setDraftRecordId] = useState(seed?.draftRecordId ?? "");
    // #674 — WHILE THE FORM EDITS A RETROACTIVE REQUEST, its vendor, its job and each row's
    // unit are its invoice's and are not chosen here, a row is not added, and each says what it
    // may ask for. Only while it holds that draft: a form let go of it writes a new request.
    const isRetroactive = Boolean(retroactive?.draftRecordId) && draftRecordId === retroactive.draftRecordId;

    const router = useRouter();

    // #385 — the two job groups flattened, so a job id resolves to its record
    // wherever it was listed. The page owns the grouping; this is the lookup. #639 —
    // and a draft's job the reader is not offered, so the address control below still
    // answers for the job the draft holds.
    // #488 — and the closed job a draft stands on, among its own group, while the form edits that
    // draft: `draftRecordId` is the record a save re-targets, so this is the draft the actions
    // keep the job for (`app/prs/new/actions.js:jobRefusal`). A new request does not see it.
    const heldNow = heldJob && draftRecordId === heldJob.draftRecordId ? heldJob : null;
    const mineOffered = useMemo(() => (heldNow?.mine ? [...(myJobs || []), heldNow] : myJobs || []), [myJobs, heldNow]);
    const othersOffered = useMemo(() => (heldNow && !heldNow.mine ? [...(otherJobs || []), heldNow] : otherJobs || []), [otherJobs, heldNow]);
    const allJobs = useMemo(
        () => [...mineOffered, ...othersOffered, ...(unofferedJob ? [unofferedJob] : [])],
        [mineOffered, othersOffered, unofferedJob]
    );
    const seedChoice = addressChoiceFromStored({
        storedAddressId: seed?.deliveryAddressId ?? "",
        defaultAddressId: jobDefaultAddressId(allJobs.find((j) => j.id === (seed?.jobId ?? ""))),
    });

    const [jobId, setJobId] = useState(seed?.jobId ?? "");
    // #385 — which branch of the address control is open, and what the picker
    // holds. Neither is stored: the request keeps ONE address link either way,
    // so these two exist only to produce the id the hidden input submits.
    const [useJobDefault, setUseJobDefault] = useState(seedChoice.useJobDefault);
    const [pickedAddressId, setPickedAddressId] = useState(seedChoice.pickedAddressId);
    // Set by the way out to `/addresses/new`, read by the draft-save effect
    // below: the same successful save either confirms and offers the PR list, or
    // carries the requester on to create the address they came for.
    const [leavingForAddress, setLeavingForAddress] = useState(false);
    const [vendorId, setVendorId] = useState(seed?.vendorId ?? "");
    const [items, setItems] = useState(seed?.items ?? [{ ...EMPTY_ITEM }]);
    const [signers, setSigners] = useState(seed?.signers ?? []);
    // Issue #69 — optional, left blank when the Requester doesn't know the
    // shipping cost yet at creation time.
    const [shippingFee, setShippingFee] = useState(seed?.shippingFee ?? "");
    // Issue #67 — a PR can have more than one Quotation over its lifetime
    // (a Vendor can send more than one quote), each with its own file and
    // Vendor Quotation Code; PR Items link to whichever one they're
    // actually based on. At least one is required, so — like Items —
    // this starts with one entry already visible rather than making the
    // Requester click "+ Add another quotation" first; the last
    // remaining entry can't be removed (see the Remove button below),
    // only added to. Each entry's file is uploaded in the background as
    // soon as it's picked (client-side direct upload to Vercel Blob — see
    // docs/notes/uploads-and-drafts.md: keeps the Server Action body under
    // Vercel's size limit). This named a CLAUDE.md section that has never
    // existed under that title; corrected per #181 while sweeping the
    // citations #366 left pointing at content it had routed out.
    // idle -> uploading -> done |
    // error — a file is required per entry before the PR can submit.
    const [quotations, setQuotations] = useState(seed?.quotations ?? [{ ...EMPTY_QUOTATION }]);
    // Controlled so a resumed Draft (#73) can populate it — was previously an
    // uncontrolled textarea read only at submit time.
    const [notes, setNotes] = useState(seed?.notes ?? "");

    // Issue #73 — resume prompt for the most-recent Draft. Suppressed when
    // the Draft was opened directly from the #74 list (autoResume), which
    // already hydrated the form above.
    const [showResumePrompt, setShowResumePrompt] = useState(Boolean(initialDraft) && !autoResume);
    // Issue #74 — the "Open a saved draft" list modal.
    const [showDraftList, setShowDraftList] = useState(false);
    // Issue #109 — the drafts list is a client mirror of the server-rendered
    // prop so a delete can drop a row (and the count) in place. openDraftPrId
    // is the PR ID of whichever Draft is currently loaded in the form, used
    // to mark its row "Editing" and to detach the form if that Draft is the
    // one deleted. confirmingPrId is the single row currently showing its
    // inline delete confirm (only one at a time).
    const [drafts, setDrafts] = useState(draftList);
    const [openDraftPrId, setOpenDraftPrId] = useState(
        autoResume && initialDraft ? initialDraft.prId : null
    );
    const [confirmingPrId, setConfirmingPrId] = useState(null);
    const [deletingPrId, setDeletingPrId] = useState(null);
    const [deleteError, setDeleteError] = useState(null);
    // The sentence saying the form has let go of a deleted draft, or null. Which of
    // the two it is depends on whether the draft's own quotation files went with it.
    const [detachNotice, setDetachNotice] = useState(null);

    // #440 — ONE WAY OF LETTING GO OF A DRAFT THAT IS GONE, for both ways of learning
    // it is: this tab's own list deleted it, or a save was refused as `gone`. The typed
    // content stays and the next save creates a new request. The quotation entries
    // are released too, which the list's path did not do before this: an entry
    // hydrated from the draft kept the draft's record id and Airtable's url for its
    // file, so the next save was refused as a quotation changed in another tab — see
    // `detachQuotations`. And the draft's row leaves the list of saved drafts, which
    // the list's own delete had already done and a `gone` answer did not: the notice
    // said the draft was deleted while the list beside it still counted it.
    function detachFromDraft() {
        const { entries, filesDropped } = detachQuotations(quotations);
        setQuotations(entries);
        setDrafts((prev) => prev.filter((d) => d.prId !== openDraftPrId));
        setDraftRecordId("");
        setOpenDraftPrId(null);
        setDetachNotice(filesDropped > 0 ? OWN_DRAFT_COPY.detachedWithoutFiles : OWN_DRAFT_COPY.detached);
    }

    async function handleDelete(prId) {
        setDeletingPrId(prId);
        setDeleteError(null);
        try {
            const res = await deleteDraftAction(prId);
            // #440 — a draft already gone is the outcome the reader asked for, so it
            // leaves the list the way a deleted one does. Any other refusal — the
            // draft was submitted in the meantime — stays on the row in its words.
            if (res?.error && res.draftRefusal !== OWN_DRAFT_REFUSAL.gone) {
                setDeleteError(res.error);
                setDeletingPrId(null);
                return;
            }
            setDrafts((prev) => prev.filter((d) => d.prId !== prId));
            // If the deleted Draft is the one open in the form, keep the
            // typed content but detach it so Save/Submit creates a NEW PR
            // rather than trying to update a now-deleted record.
            if (prId === openDraftPrId) detachFromDraft();
            setConfirmingPrId(null);
            setDeletingPrId(null);
        } catch {
            setDeleteError("Couldn't delete the draft. Please try again.");
            setDeletingPrId(null);
        }
    }

    function resumeDraft() {
        const s = formStateFromDraft(initialDraft, categories);
        setJobId(s.jobId);
        setVendorId(s.vendorId);
        // #385 — the same derivation the seed makes, against the job this draft
        // carries rather than the one on screen.
        const resumed = addressChoiceFromStored({
            storedAddressId: s.deliveryAddressId,
            defaultAddressId: jobDefaultAddressId(allJobs.find((j) => j.id === s.jobId)),
        });
        setUseJobDefault(resumed.useJobDefault);
        setPickedAddressId(resumed.pickedAddressId);
        setShippingFee(s.shippingFee);
        setNotes(s.notes);
        setItems(s.items);
        setSigners(s.signers);
        setQuotations(s.quotations);
        // Seed the #72 draft identity so Save Draft updates — and Submit
        // promotes (Draft -> In Review) — this same record rather than
        // creating a new PR.
        setDraftRecordId(s.draftRecordId);
        setOpenDraftPrId(initialDraft.prId);
        setShowResumePrompt(false);
    }

    // Issue #61 — the duplicate-submission warning is a confirm-then-resubmit
    // round trip through the same Server Action, not a separate pre-check
    // fetch. `confirmedRef` is a plain DOM ref (not React state) so "Submit
    // anyway" can flip the hidden input's value synchronously before the
    // native form submission fires — a state update here wouldn't reliably
    // commit to the DOM in time. `warningDismissed` resets on every new
    // action result so a later real resubmission re-evaluates the warning.
    const confirmedRef = useRef(null);
    const [warningDismissed, setWarningDismissed] = useState(false);

    useEffect(() => {
        setWarningDismissed(false);
        // A generic error (unrelated to the duplicate warning) means this
        // attempt already carried confirmed=true and still failed — reset it
        // so the next honest resubmission re-runs the duplicate check rather
        // than silently skipping it forever.
        if (submitState?.error && confirmedRef.current) {
            confirmedRef.current.value = "false";
        }
    }, [submitState]);

    // Issue #72 — after a successful Draft save, remember the PR's record id
    // so subsequent Save Draft / Submit target the same record. Also track
    // its PR ID (#109) as the currently-open draft, and clear any stale
    // "deleted draft" notice now that a fresh copy has been saved.
    //
    // #385 — AND IT IS WHERE THE WAY OUT TO `/addresses/new` LANDS. The requester
    // pressed a control that says it saves the draft first, so the navigation
    // waits for the save to have SUCCEEDED: a failed save leaves them on the form
    // with its own error and nothing lost, which is the whole reason the control
    // is not a plain link. The address screen is told which job (so it can list
    // what that job already ships to) and which request is waiting, and the way
    // back is `?draft=`, the resume path #74 already built.
    useEffect(() => {
        if (draftState?.savedDraft?.recordId) {
            setDraftRecordId(draftState.savedDraft.recordId);
            setOpenDraftPrId(draftState.savedDraft.prId);
            setDetachNotice(null);
            if (leavingForAddress) {
                const job = allJobs.find((j) => j.id === jobId);
                const query = new URLSearchParams({ from: draftState.savedDraft.prId });
                if (job?.jobCode) query.set("job", job.jobCode);
                router.push(`/addresses/new?${query.toString()}`);
            }
        }
    }, [draftState, leavingForAddress, allJobs, jobId, router]);

    function addQuotation() {
        setQuotations((prev) => [...prev, { ...EMPTY_QUOTATION }]);
    }

    function removeQuotation(index) {
        setQuotations((prev) => prev.filter((_, i) => i !== index));
        // A removed Quotation's index shifts every later one down by one,
        // and items pointing at it no longer have a valid target — rather
        // than silently relinking to whatever now occupies that index,
        // clear any item's choice that's no longer valid and shift the
        // rest to match.
        setItems((prev) =>
            prev.map((item) => {
                if (item.quotationIndex == null) return item;
                if (item.quotationIndex === index) return { ...item, quotationIndex: null };
                if (item.quotationIndex > index) return { ...item, quotationIndex: item.quotationIndex - 1 };
                return item;
            })
        );
    }

    function updateQuotationCode(index, value) {
        setQuotations((prev) =>
            prev.map((q, i) => (i === index ? { ...q, vendorQuotationCode: value } : q))
        );
    }

    async function handleQuotationFileChange(index, e) {
        const file = e.target.files?.[0];
        if (!file) return;

        setQuotations((prev) =>
            prev.map((q, i) => (i === index ? { ...q, file: { status: "uploading", filename: file.name } } : q))
        );
        try {
            refuseOversizeUpload(file);
            const blob = await upload(file.name, file, {
                access: "public",
                handleUploadUrl: "/api/quotations/upload",
            });
            setQuotations((prev) =>
                prev.map((q, i) =>
                    i === index ? { ...q, file: { status: "done", url: blob.url, filename: file.name } } : q
                )
            );
        } catch (err) {
            setQuotations((prev) =>
                prev.map((q, i) =>
                    i === index ? { ...q, file: { status: "error", filename: file.name, error: err.message } } : q
                )
            );
        }
    }

    // #385 — the address control's derived values. All four come out of two
    // lists the page already fetched, so none of this costs a request.
    const pickedJob = allJobs.find((j) => j.id === jobId) ?? null;
    const defaultAddressId = jobDefaultAddressId(pickedJob);
    const defaultAddress = addresses.find((a) => a.id === defaultAddressId) ?? null;
    const { onJob: addressesHere, others: addressesElsewhere } = useMemo(
        () => addressOptions(pickedJob, addresses),
        [pickedJob, addresses]
    );
    const deliveryAddressId = chosenAddressId({ useJobDefault, defaultAddressId, pickedAddressId });

    function handleJobChange(e) {
        const nextJobId = e.target.value;
        setJobId(nextJobId);
        // #385 — the address from the previous Job no longer applies. A default belongs to the job that
        // had it, so carrying the branch across would leave the control saying
        // "use this job's default" about a job that may have none. A specific
        // pick is dropped with it: an address is not job-scoped and could have
        // survived, but re-picking is one click and a control that sometimes
        // keeps its value and sometimes does not is the worse screen.
        const next = addressChoiceFromStored({
            storedAddressId: "",
            defaultAddressId: jobDefaultAddressId(allJobs.find((j) => j.id === nextJobId)),
        });
        setUseJobDefault(next.useJobDefault);
        setPickedAddressId(next.pickedAddressId);
    }

    function addItem() {
        setItems((prev) => [...prev, { ...EMPTY_ITEM }]);
    }

    function removeItem(index) {
        setItems((prev) => prev.filter((_, i) => i !== index));
    }

    function updateItem(index, field, value) {
        setItems((prev) =>
            prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
        );
    }

    const itemsSubtotal = items.reduce((sum, item) => {
        const qty = parseFloat(item.qty) || 0;
        const unitPrice = parseFloat(item.unitPrice) || 0;
        return sum + qty * unitPrice;
    }, 0);
    // Issue #69, renamed #78 — preview only, mirrors the Total Amount
    // formula field (Items Subtotal + Shipping Fee, blank treated as 0).
    const totalAmount = itemsSubtotal + (parseFloat(shippingFee) || 0);

    // Issue #67 — the per-item Quotation column only earns its keep once
    // there's an actual choice to make; with 0 or 1 Quotations every item
    // resolves to the same (possibly nonexistent) one automatically.
    const showQuotationColumn = quotations.length >= 2;
    const quotationLabel = (index) => quotations[index]?.vendorQuotationCode || `Quotation ${index + 1}`;
    // At least one Quotation is required (not optional) — a PR always
    // needs the vendor's actual quote on file.
    const quotationsIncomplete = quotations.length === 0 || quotations.some((q) => q.file.status !== "done");

    const showDuplicateWarning = Boolean(submitState?.duplicateWarning) && !warningDismissed;

    // #440 — a `gone` refusal is said by the notice the form shows once it has let go
    // of the draft, so the red line carries every other answer and never that one
    // twice. `submitted` is one of those others: its sentence is the reader's way on.
    const shownError =
        [submitState, draftState].find((s) => s?.error && s.draftRefusal !== OWN_DRAFT_REFUSAL.gone)?.error ?? null;

    // #170 — what the save will merge, read off the same rule the action writes with.
    // Recomputed per render on the rows in hand: it is a pure pass over a handful of
    // objects, and memoizing it would key on `items`, which changes on every
    // keystroke anyway.
    const mergePreview = describeMerge(items);

    return (
        <>
            {showResumePrompt && draftLabel && (
                <div className={MODAL_BACKDROP}>
                    <div className={`${MODAL_CARD} max-w-md`}>
                        <h2 className="text-lg font-semibold">Resume your draft?</h2>
                        <p className="mt-2 text-sm text-zinc-600">
                            You have an unfinished draft. Resume where you left off, or start a new
                            PR — starting fresh leaves the draft saved for later.
                        </p>
                        <div className="mt-3 rounded border border-zinc-200 p-3 text-sm">
                            <p className="font-medium">{draftLabel.prId}</p>
                            <p className="text-zinc-500">
                                Saved{" "}
                                <Instant at={draftLabel.createdAt} />
                            </p>
                            {(draftLabel.jobCode || draftLabel.vendorName) && (
                                <p className="text-zinc-500">
                                    {draftLabel.jobCode || "—"}
                                    {draftLabel.vendorName ? ` · ${draftLabel.vendorName}` : ""}
                                </p>
                            )}
                            <p className="text-zinc-500">
                                {draftLabel.itemCount} item{draftLabel.itemCount === 1 ? "" : "s"}
                            </p>
                        </div>
                        <div className="mt-4 flex flex-row-reverse gap-3">
                            <button
                                type="button"
                                onClick={resumeDraft}
                                className="flex-1 rounded bg-foreground px-3 py-2 text-background"
                            >
                                Resume draft
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowResumePrompt(false)}
                                className="flex-1 rounded border border-zinc-300 px-3 py-2 text-sm"
                            >
                                Start fresh
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Issue #74 — full list of the Requester's saved drafts. Opened
                only from the "Open a saved draft" button below (never chained
                off the resume prompt, to avoid a modal-to-modal hop). Picking
                a row navigates to ?draft=<prId>, which reloads this form
                pre-filled with that draft via the same loadPRDraft path. */}
            {showDraftList && (
                <div className={MODAL_BACKDROP}>
                    <div className={`${MODAL_CARD} max-w-lg`}>
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Your saved drafts</h2>
                            <button
                                type="button"
                                onClick={() => setShowDraftList(false)}
                                className="text-sm text-zinc-500"
                            >
                                Close
                            </button>
                        </div>
                        <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto">
                            {drafts.length === 0 ? (
                                <li className="rounded border border-zinc-200 p-3 text-sm text-zinc-500">
                                    No saved drafts.
                                </li>
                            ) : (
                                drafts.map((d) => (
                                    <li
                                        key={d.prId}
                                        className="rounded border border-zinc-200"
                                    >
                                        {confirmingPrId === d.prId ? (
                                            // Inline confirm — the row itself morphs, so no
                                            // second modal is stacked on the list (#109).
                                            <div className="p-3 text-sm">
                                                <p>
                                                    {d.prId === openDraftPrId
                                                        ? "Delete the saved copy of this draft? What you've typed stays in the form and can be saved as a new PR."
                                                        : "Delete this saved draft? This can't be undone."}
                                                </p>
                                                {deleteError && (
                                                    <p className="mt-1 text-red-600">{deleteError}</p>
                                                )}
                                                <div className="mt-2 flex flex-row-reverse gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(d.prId)}
                                                        disabled={deletingPrId === d.prId}
                                                        className="rounded bg-red-600 px-3 py-1 text-white disabled:opacity-50"
                                                    >
                                                        {deletingPrId === d.prId ? "Deleting..." : "Delete"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setConfirmingPrId(null);
                                                            setDeleteError(null);
                                                        }}
                                                        disabled={deletingPrId === d.prId}
                                                        className="rounded border border-zinc-300 px-3 py-1 disabled:opacity-50"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-stretch">
                                                <Link
                                                    href={`/prs/new?draft=${encodeURIComponent(d.prId)}`}
                                                    className="block flex-1 p-3 text-sm hover:bg-zinc-50"
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="font-medium">
                                                            {d.prId}
                                                            {d.prId === openDraftPrId && (
                                                                <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-xs font-normal text-zinc-500">
                                                                    Editing
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span className="text-zinc-500">{formatUSD(d.total)}</span>
                                                    </div>
                                                    <p className="text-zinc-500">
                                                        Saved{" "}
                                                        <Instant at={d.createdAt} />
                                                    </p>
                                                    {(d.jobCode || d.vendorName) && (
                                                        <p className="text-zinc-500">
                                                            {d.jobCode || "—"}
                                                            {d.vendorName ? ` · ${d.vendorName}` : ""}
                                                        </p>
                                                    )}
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setConfirmingPrId(d.prId);
                                                        setDeleteError(null);
                                                    }}
                                                    aria-label={`Delete draft ${d.prId}`}
                                                    className="flex items-center px-3 text-zinc-400 hover:text-red-600"
                                                >
                                                    <svg
                                                        width="16"
                                                        height="16"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        aria-hidden="true"
                                                    >
                                                        <polyline points="3 6 5 6 21 6" />
                                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                                        <line x1="10" y1="11" x2="10" y2="17" />
                                                        <line x1="14" y1="11" x2="14" y2="17" />
                                                    </svg>
                                                </button>
                                            </div>
                                        )}
                                    </li>
                                ))
                            )}
                        </ul>
                    </div>
                </div>
            )}

            {/* Issue #124 — a saved draft usually means "set this aside for
                later," not "keep editing," so on a successful save (whether a
                brand-new draft or a re-save of an existing one — both come back
                as draftState.savedDraft) we confirm and leave the form rather
                than staying in it. The single action takes the Requester to the
                PR list; the draft record itself is untouched and still
                resumable via the resume prompt (#73) / drafts list (#74). No
                "new PR" action here — starting another PR right after setting
                one aside is the rare case. */}
            {/* #385 — NOT WHEN THE SAVE WAS THE FIRST HALF OF LEAVING. A
                requester who pressed `Save draft and add an address` is being
                carried to the address screen, so a modal offering them the PR
                list would interrupt the one act they asked for with an answer to
                a question they did not ask. The save itself is identical; what
                differs is what it was for. */}
            {draftState?.savedDraft && !leavingForAddress && (
                <div className={MODAL_BACKDROP}>
                    <div className={`${MODAL_CARD} max-w-md`}>
                        <h2 className="text-lg font-semibold">Draft saved</h2>
                        <p className="mt-2 text-sm text-zinc-600">
                            Your draft was saved as{" "}
                            <span className="font-medium">{draftState.savedDraft.prId}</span>. You
                            can pick it back up anytime from your saved drafts.
                        </p>
                        <div className="mt-4 flex flex-row-reverse gap-3">
                            <Link
                                href="/prs"
                                className="flex-1 rounded bg-foreground px-3 py-2 text-center text-background"
                            >
                                Go to PR list
                            </Link>
                        </div>
                    </div>
                </div>
            )}
            <form action={submitAction} className="mt-6 space-y-8">
            {/* Issue #74 — entry point to the drafts list. Always shown for a
                consistent layout; disabled and faded when there are none. */}
            <div className="flex justify-end">
                <button
                    type="button"
                    onClick={() => setShowDraftList(true)}
                    disabled={drafts.length === 0}
                    className="rounded border border-zinc-300 px-3 py-1 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                    Open a saved draft ({drafts.length})
                </button>
            </div>
            {shownError && (
                <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {shownError}
                </p>
            )}
            {detachNotice && (
                <p className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {detachNotice}
                </p>
            )}
            {isRetroactive && (
                <p className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {RETROACTIVE_COPY.form({ invoiceId: retroactive.invoiceId })}
                </p>
            )}

            <div className="space-y-4">
                <div>
                    <label htmlFor="jobId" className="block text-sm font-medium">
                        Job
                    </label>
                    <select
                        id="jobId"
                        value={jobId}
                        onChange={handleJobChange}
                        required
                        disabled={isRetroactive}
                        className={fieldClass}
                    >
                        <option value="" disabled>
                            Select a Job
                        </option>
                        {/* #639 — the draft's own job when the reader is not offered it:
                            shown while it is the one chosen, so the control says what the
                            draft holds, and `disabled`, so it cannot be chosen again once
                            left. A disabled option still matches a controlled value. */}
                        {unofferedJob && jobId === unofferedJob.id && (
                            <option value={unofferedJob.id} disabled>
                                {unofferedJob.jobCode} — {unofferedJob.jobName}
                            </option>
                        )}
                        {/* #639 — A REQUESTER IS OFFERED THEIR OWN JOBS ALONE, so there is
                            nothing to group and the list is one. The office and the
                            President are offered every job, their own grouped first, as
                            every reader was until then. */}
                        {othersOffered.length === 0 ? (
                            mineOffered.map((j) => (
                                <option key={j.id} value={j.id}>
                                    {j.jobCode} — {j.jobName}
                                </option>
                            ))
                        ) : (
                            <>
                                {mineOffered.length > 0 && (
                                    <optgroup label="My Jobs">
                                        {mineOffered.map((j) => (
                                            <option key={j.id} value={j.id}>
                                                {j.jobCode} — {j.jobName}
                                            </option>
                                        ))}
                                    </optgroup>
                                )}
                                <optgroup label={mineOffered.length > 0 ? "All Jobs" : "Jobs"}>
                                    {othersOffered.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.jobCode} — {j.jobName}
                                        </option>
                                    ))}
                                </optgroup>
                            </>
                        )}
                    </select>
                    {noOpenJobNotice && <p className="mt-1 text-sm text-zinc-600">{noOpenJobNotice}</p>}
                </div>

                <div>
                    <label htmlFor="vendorId" className="block text-sm font-medium">
                        Vendor
                    </label>
                    <select
                        id="vendorId"
                        value={vendorId}
                        onChange={(e) => setVendorId(e.target.value)}
                        required
                        disabled={isRetroactive}
                        className={fieldClass}
                    >
                        <option value="" disabled>
                            Select a Vendor
                        </option>
                        {vendors.map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.vendorName}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* #385 — WHERE THIS REQUEST'S MATERIAL GOES. It sat on the job until
                now, so a request that had to ship somewhere else could not say
                so and the requester was the only person who knew. Two branches
                where the job has a default and a plain picker where it has none
                — which is the ordinary state on this base, since no screen in
                this app sets a job's default address. Every word is
                lib/addressChoice.js's; nothing here is written into the markup. */}
            <div>
                <label htmlFor="pickedAddressId" className="block text-sm font-medium">
                    {ADDRESS_COPY.label}
                </label>

                {defaultAddress ? (
                    <div className="mt-1 space-y-1">
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="radio"
                                name="addressChoice"
                                checked={useJobDefault}
                                onChange={() => setUseJobDefault(true)}
                            />
                            <span>{ADDRESS_COPY.jobDefault(defaultAddress.addressLabel)}</span>
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="radio"
                                name="addressChoice"
                                checked={!useJobDefault}
                                onChange={() => setUseJobDefault(false)}
                            />
                            <span>{ADDRESS_COPY.otherAddress}</span>
                        </label>
                    </div>
                ) : (
                    <p className="mt-1 text-sm text-zinc-600">{ADDRESS_COPY.noDefault}</p>
                )}

                {!useJobDefault && (
                    <div className="mt-2 space-y-2">
                        <select
                            id="pickedAddressId"
                            value={pickedAddressId}
                            onChange={(e) => setPickedAddressId(e.target.value)}
                            className={fieldClass}
                        >
                            <option value="">{ADDRESS_COPY.pickerUnchosen}</option>
                            {/* This job's own first, then every other address —
                                grouped rather than filtered, because borrowing a
                                place another job already uses is the case this
                                whole chain started from. */}
                            {addressesHere.length > 0 && (
                                <optgroup label={ADDRESS_COPY.groupOnJob}>
                                    {addressesHere.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.addressLabel}
                                        </option>
                                    ))}
                                </optgroup>
                            )}
                            <optgroup label={ADDRESS_COPY.groupOthers}>
                                {addressesElsewhere.map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {a.addressLabel}
                                    </option>
                                ))}
                            </optgroup>
                        </select>

                        {/* The way out, and the label is the whole of what makes
                            it honest: it SAVES first. A plain link here would
                            discard a half-filled form, which is the one thing a
                            requester sent away to create an address must not
                            lose. The save is the same action the button at the
                            foot of this form uses. */}
                        <div>
                            <button
                                type="submit"
                                formAction={draftAction}
                                formNoValidate
                                onClick={() => setLeavingForAddress(true)}
                                disabled={draftPending || submitPending}
                                className="rounded border border-zinc-300 px-3 py-1 text-sm disabled:opacity-50"
                            >
                                {ADDRESS_COPY.addAddress}
                            </button>
                            <p className="mt-1 text-xs text-zinc-500">
                                {ADDRESS_COPY.addAddressHint}
                            </p>
                        </div>
                    </div>
                )}
            </div>

            <div>
                <h2 className="text-lg font-semibold">Quotations</h2>
                <p className="text-sm text-zinc-600">
                    A Vendor can send more than one quotation — add one entry per quotation received.
                </p>
                <div className="mt-2 space-y-3">
                    {quotations.map((q, i) => (
                        <div key={i} className="rounded border border-zinc-300 p-3">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-medium">{quotationLabel(i)}</span>
                                {quotations.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => removeQuotation(i)}
                                        className="text-sm text-red-600"
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>
                            <div className="mt-2 space-y-2">
                                <input
                                    type="file"
                                    accept="application/pdf,image/jpeg,image/png"
                                    onChange={(e) => handleQuotationFileChange(i, e)}
                                    className="block text-sm"
                                />
                                {q.file.status === "uploading" && (
                                    <p className="text-sm text-zinc-500">Uploading {q.file.filename}...</p>
                                )}
                                {/* #331 — THE ONE PLACE IN THE APP WHERE BOTH KINDS OF
                                    FILE LINK LIVE ON ONE SCREEN, and the two are not
                                    the same thing. A file already on the draft is a
                                    record, so it opens over the page through our own
                                    route. A file picked in this session exists only as
                                    a Blob object nobody has ingested — there is no
                                    record for the route to gate on, and the viewer's
                                    download control would save it under the random
                                    suffix Blob puts in its own filename, so routing it
                                    here would give one control two behaviors. It keeps
                                    the anchor it always had, where `rel="noreferrer"`
                                    is correct rather than vestigial because that
                                    really is another origin. The wording is what makes
                                    the difference visible: `Uploaded` was false on a
                                    resumed draft, where nothing was uploaded. */}
                                {q.file.status === "done" &&
                                    (q.file.quotationId ? (
                                        <p className="text-sm text-green-700">
                                            Already attached{" "}
                                            <FileViewer
                                                axis={FILE_AXIS.quotation}
                                                documentId={q.file.quotationId}
                                                filename={q.file.filename}
                                                contentType={q.file.fileType}
                                            >
                                                {q.file.filename}
                                            </FileViewer>
                                        </p>
                                    ) : (
                                        <p className="text-sm text-green-700">
                                            Uploaded{" "}
                                            <a
                                                href={q.file.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="underline"
                                            >
                                                {q.file.filename}
                                            </a>
                                        </p>
                                    ))}
                                {q.file.status === "error" && (
                                    <p className="text-sm text-red-600">
                                        Upload failed: {q.file.error}. Try a different file
                                        {quotations.length > 1 ? ", or remove this entry." : "."}
                                    </p>
                                )}
                                {q.file.status !== "done" && (
                                    <p className="text-sm text-zinc-500">
                                        A file is required for each quotation — attach one
                                        {quotations.length > 1 ? " or remove this entry." : "."}
                                    </p>
                                )}
                                <input
                                    placeholder="Vendor Quotation Code (optional)"
                                    value={q.vendorQuotationCode}
                                    onChange={(e) => updateQuotationCode(i, e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                        </div>
                    ))}
                    <button
                        type="button"
                        onClick={addQuotation}
                        className="rounded border border-zinc-300 px-3 py-1 text-sm"
                    >
                        + Add another quotation
                    </button>
                </div>
            </div>

            <div>
                <h2 className="text-lg font-semibold">Items</h2>
                <div className="mt-2 space-y-3">
                    {items.map((item, i) => {
                        const amount = (parseFloat(item.qty) || 0) * (parseFloat(item.unitPrice) || 0);
                        const covers = isRetroactive ? retroactive.covers?.[item.invoiceItemRecordId] : null;
                        return (
                            <div key={i} className="rounded border border-zinc-300 p-3">
                                {/* #355's four levels, shared with the signer's
                                    edit form since #367 — see
                                    app/components/CategoryPicker.js for why the
                                    JSX moved rather than being copied. */}
                                <CategoryPicker
                                    categories={categories}
                                    codes={item.categoryCodes}
                                    itemName={item.itemName}
                                    hadCategory={item.hadCategory}
                                    fromInvoice={Boolean(covers)}
                                    onChange={(codes) => updateItem(i, "categoryCodes", codes)}
                                />
                                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                    <input
                                        placeholder="Size"
                                        value={item.size}
                                        onChange={(e) => updateItem(i, "size", e.target.value)}
                                        className={inputClass}
                                    />
                                    <input
                                        placeholder="Maker"
                                        value={item.maker}
                                        onChange={(e) => updateItem(i, "maker", e.target.value)}
                                        className={inputClass}
                                    />
                                    <select
                                        value={item.unit}
                                        onChange={(e) => updateItem(i, "unit", e.target.value)}
                                        disabled={Boolean(covers)}
                                        className={`${inputClass} disabled:opacity-50`}
                                    >
                                        <option value="">Unit</option>
                                        {CANONICAL_UNITS.map((u) => (
                                            <option key={u} value={u}>
                                                {u}
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        placeholder="Qty"
                                        required
                                        value={item.qty}
                                        onChange={(e) => updateItem(i, "qty", e.target.value)}
                                        className={inputClass}
                                    />
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="Unit Price"
                                        required
                                        value={item.unitPrice}
                                        onChange={(e) => updateItem(i, "unitPrice", e.target.value)}
                                        className={inputClass}
                                    />
                                    <input
                                        placeholder="Remark"
                                        value={item.remark}
                                        onChange={(e) => updateItem(i, "remark", e.target.value)}
                                        className={inputClass}
                                    />
                                </div>
                                {showQuotationColumn && (
                                    <div className="mt-2">
                                        <label className="block text-xs text-zinc-500">Quotation</label>
                                        <select
                                            value={item.quotationIndex ?? 0}
                                            onChange={(e) => updateItem(i, "quotationIndex", Number(e.target.value))}
                                            className={inputClass}
                                        >
                                            {quotations.map((_, qi) => (
                                                <option key={qi} value={qi}>
                                                    {quotationLabel(qi)}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                {covers && (
                                    <p className="mt-2 text-xs text-zinc-500">{RETROACTIVE_COPY.covers(covers)}</p>
                                )}
                                <div className="mt-2 flex items-center justify-between text-sm text-zinc-600">
                                    <span>Amount (preview): {amount.toFixed(2)}</span>
                                    {items.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => removeItem(i)}
                                            className="text-red-600"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
                {!isRetroactive && (
                    <button
                        type="button"
                        onClick={addItem}
                        className="mt-3 rounded border border-zinc-300 px-3 py-1 text-sm"
                    >
                        + Add item
                    </button>
                )}
                <p className="mt-2 text-sm font-medium">Items Subtotal (preview): {itemsSubtotal.toFixed(2)}</p>
            </div>

            <div>
                <label htmlFor="shippingFee" className="block text-sm font-medium">
                    Shipping Fee (optional)
                </label>
                <input
                    type="number"
                    step="0.01"
                    id="shippingFee"
                    name="shippingFee"
                    value={shippingFee}
                    onChange={(e) => setShippingFee(e.target.value)}
                    className={fieldClass}
                />
                <p className="mt-1 text-sm text-zinc-600">
                    Total Amount (preview): {totalAmount.toFixed(2)}
                </p>
            </div>

            <div>
                <h2 className="text-lg font-semibold">Signers</h2>
                <p className="text-sm text-zinc-600">
                    Drag to reorder — this is the order they&apos;ll sign in.
                </p>
                <SignerList users={users} signers={signers} onChange={setSigners} />
            </div>

            <div>
                <label htmlFor="notes" className="block text-sm font-medium">
                    Notes
                </label>
                <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={fieldClass}
                />
            </div>

            <input type="hidden" name="itemsJson" value={JSON.stringify(items)} />
            <input type="hidden" name="signersJson" value={JSON.stringify(signers)} />
            <input
                type="hidden"
                name="quotationsJson"
                value={JSON.stringify(
                    quotations.map((q) => ({
                        // #142 — empty for an entry added in this session.
                        recordId: q.recordId || "",
                        url: q.file.url,
                        filename: q.file.filename,
                        vendorQuotationCode: q.vendorQuotationCode,
                    }))
                )}
            />
            <input type="hidden" name="confirmed" ref={confirmedRef} defaultValue="false" />
            <input type="hidden" name="existingDraftRecordId" value={draftRecordId} />
            {/* #385 — THE REQUEST CARRIES AN ADDRESS AND NOT A CHOICE, so one id
                is submitted and the branch above is a way of picking it. The
                action re-derives nothing: it refuses a missing id at submit and
                checks that the id names a real address, which is what a directly
                callable Server Action owes. See lib/addressChoice.js. */}
            <input type="hidden" name="deliveryAddressId" value={deliveryAddressId} />
            {/* #639 — THE JOB AND THE VENDOR ARE SUBMITTED FROM STATE, AS
                EVERYTHING ELSE HERE IS, AND NOT FROM THEIR SELECTS. React resets
                this form once an action settles, and a controlled `<select>` has
                no `selected` attribute to fall back to, so it lands on its
                disabled placeholder — whose value a form does not submit — until
                the next render puts the selection back (the reset is recorded in
                `app/prs/[prId]/EditAndContinueForm.js`). Measured in a browser
                for #639: after a refused save the form's data held no vendor
                picked since the page loaded, nor the choice a draft resumed from
                the prompt had set, so `Save draft` pressed again with nothing
                changed would have written the draft without them. A hidden input
                keeps its value through a reset, since React writes it as the
                default too. The selects still look empty until that render. */}
            <input type="hidden" name="jobId" value={jobId} />
            <input type="hidden" name="vendorId" value={vendorId} />

            <div className="space-y-3">
                {/* #170 — SAID BEFORE THE SAVE, because the save is what merges. The
                    rule is one implementation in lib/prItemMerge.js: the Server Action
                    calls it to write and this calls it to describe, so the notice
                    cannot promise something the write does not do. It is NOT applied
                    to the rows here — the action owns the guarantee, since it is
                    directly callable and a client is not — and it could not be
                    applied here anyway: the hidden `itemsJson` is serialized at
                    render, so a merge in the submit handler would not reach the
                    FormData this submission already carries.

                    Nothing says it AFTER the save either, and that is forced rather
                    than chosen: a Draft save returns a confirmation without
                    re-hydrating the item rows (only re-opening a Draft does), so an
                    after-the-fact notice would describe rows still on screen
                    unmerged. */}
                {mergePreview.merging > 0 && (
                    <p className="rounded border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
                        {PR_ITEM_MERGE_COPY.willMerge(mergePreview.merging).text}
                    </p>
                )}

                {showDuplicateWarning && (
                    <div className="space-y-3 rounded border border-yellow-400 bg-yellow-50 px-3 py-2 text-sm text-yellow-900">
                        <p>
                            A matching PR already exists for this Job —{" "}
                            <strong>{submitState.duplicateWarning.priorPrId}</strong>, submitted by{" "}
                            {submitState.duplicateWarning.priorRequesterName} on{" "}
                            <Instant at={submitState.duplicateWarning.priorDate} format={DAY_FORMAT} />.
                            Submit this one anyway?
                        </p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setWarningDismissed(true)}
                                className="rounded border border-yellow-600 px-3 py-1 text-yellow-900"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitPending || quotationsIncomplete}
                                onClick={() => {
                                    confirmedRef.current.value = "true";
                                }}
                                className="rounded bg-yellow-600 px-3 py-1 text-white disabled:opacity-50"
                            >
                                {submitPending ? "Submitting..." : "Submit anyway"}
                            </button>
                        </div>
                    </div>
                )}

                {/* Final actions sit side by side. Submit stays FIRST in DOM
                    so Enter still triggers submission, not a draft save (a #72
                    decision); flex-row-reverse then places it on the RIGHT as
                    the emphasized primary (filled), with Save Draft on the
                    LEFT as the secondary (outline) — purely visual, DOM order
                    unchanged (#73 layout fix). Submit is hidden while the
                    duplicate warning owns the primary action above. */}
                <div className="flex flex-row-reverse gap-3">
                    {!showDuplicateWarning && (
                        <button
                            type="submit"
                            disabled={submitPending || quotationsIncomplete}
                            className="flex-1 rounded bg-foreground px-3 py-2 text-background disabled:opacity-50"
                        >
                            {submitPending ? "Submitting..." : "Submit PR"}
                        </button>
                    )}
                    {/* Issue #72 — Save Draft persists whatever's filled so
                        far (no required-field validation, hence formNoValidate)
                        and never blocks on incomplete quotations. */}
                    <button
                        type="submit"
                        formAction={draftAction}
                        formNoValidate
                        disabled={draftPending || submitPending}
                        className="flex-1 rounded border border-zinc-300 px-3 py-2 text-sm disabled:opacity-50"
                    >
                        {draftPending ? "Saving draft..." : draftRecordId ? "Save draft" : "Save as draft"}
                    </button>
                </div>
            </div>
            </form>
        </>
    );
}
