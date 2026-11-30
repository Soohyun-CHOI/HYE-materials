"use client";

import { startTransition, useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import CategoryPicker from "@/app/components/CategoryPicker";
import { refuseOversizeUpload } from "@/lib/uploadLimit";
import { createDeliveryAction } from "./actions";
import {
    availableItemOptions,
    buildItemOptions,
    describePlan,
    itemOptionLabel,
    planDelivery,
} from "@/lib/deliveryAllocation";
import { ADDRESS_CHOICE_COPY } from "@/lib/addressChoice";
import { DELIVERY_ADDRESS_COPY, addAddressPath, deliveryAddressDefault } from "@/lib/deliveryAddress";
import { NO_ORDER_COPY, noOrderItemNaming, orderedMaterialKeys } from "@/lib/deliveryLink";
import { addressesOnJob } from "@/lib/jobAddresses";
import { CANONICAL_UNITS } from "@/lib/units";

// EVERY IMPORT HERE MUST BE CLIENT-SAFE. lib/deliveryAllocation.js imports only
// lib/poItemQty.js, which imports nothing, so neither reaches lib/airtable/. That
// is load-bearing rather than incidental: this file used to import
// itemOptionLabel from lib/deliveryCandidates.js (lib/deliveryAllocation.server.js
// since #184), which pulls in lib/airtable/client.js, and client.js throws
// `Missing AIRTABLE_TEST_API_KEY` at module load — so selecting a job blew up in
// the browser. Importing a module EXECUTES it; "the readers are never called on
// this side" was not a defense.
// scripts/tests/offline/client-import-safety.mjs now fails on any such import.

// #277 — A ROW IS ONE OF TWO KINDS. `order` picks a material from the vendor's orders on the job,
// as every row did; `noOrder` names one through the catalog, as `/prs/new` names an item, and is
// recorded with no order for the office to link (`lib/deliveryLink.js`).
const EMPTY_ROW = { mode: "order", materialRecordId: "", qty: "", codes: ["", "", "", ""], size: "", maker: "", unit: "" };
const NO_ORDER_ROW = { ...EMPTY_ROW, mode: "noOrder" };

/**
 * One page: a header that narrows, then a repeating list of items (#162).
 *
 * A packing list usually names SEVERAL items from one vendor on one day, so the
 * item rows repeat the way the invoice form's do. What does not repeat is the
 * header — job, vendor, optional PO number, date, photo — because those are
 * properties of the delivery, not of a delivery item.
 *
 * Job -> vendor -> items, each narrowing the next. WITHOUT a PO number the
 * recorder picks the vendor and then the items, in that order, because the item
 * list is vendor-narrowed. WITH one, the PO fixes the vendor — the packing list
 * already says who shipped — so the vendor picker disappears and the item list
 * narrows to that PO's ordered items. Fewer decisions, and the ones left cannot
 * contradict the document.
 *
 * THE PREVIEW RUNS THE PRODUCTION ALLOCATION, per row. planDelivery is pure, so
 * this calls the same function createDeliveryAction re-runs on submit; what the
 * form promises and what the server writes cannot be two implementations that
 * drift. It is still only a preview — the server re-reads and re-allocates,
 * because a PO can be withdrawn or another delivery recorded while this page sits
 * open.
 *
 * NO INVOICE IS ASKED ABOUT HERE SINCE #640. #210 put an invoice picker on this form
 * and #231 replaced it with a computed pairing it previewed; invoices and deliveries
 * meet only through the ordered items both name now, so recording a delivery says
 * nothing about any invoice and the three-way match reads the two on their own.
 *
 * AN ITEM NO ORDER HAS IS RECORDED WITH NO ORDER (#277). The vendor is any vendor, since
 * material can come from one no order on the job names, and a row the vendor's orders do
 * not list is named through the catalog after `Record without an order` — or from the start
 * where the vendor has no order on the job. The catalog and every material's key are read
 * when the first such row appears (`GET /api/deliveries/catalog`), so a delivery recorded
 * against its orders costs what it did.
 *
 * SENT FROM `onSubmit` IN A TRANSITION SINCE #277, not as the form's `action`: React 19's form
 * action resets controlled choices when it returns (#675), and a refusal would have emptied
 * every row's category and unit.
 */
export default function DeliveryForm({
    jobs,
    orderedItems,
    vendorNames,
    addresses = [],
}) {
    const [state, formAction, pending] = useActionState(createDeliveryAction, {});

    // A single accessible job is preselected: making someone choose from a list of
    // one is a step with no decision in it.
    const [jobRecordId, setJobRecordId] = useState(jobs.length === 1 ? jobs[0].id : "");
    const [hasPoNumber, setHasPoNumber] = useState(false);
    const [poId, setPoId] = useState("");
    const [vendorId, setVendorId] = useState("");
    const [rows, setRows] = useState([{ ...EMPTY_ROW }]);
    const [receivedDate, setReceivedDate] = useState(() => new Date().toISOString().slice(0, 10));
    // #387 — `""` MEANS "NOT PICKED YET" AND NOT "NOTHING", which is what lets the
    // default follow the rows while a deliberate pick survives them. A recorder who
    // chooses an address and then fixes a quantity must not have their answer
    // silently replaced by a recomputed default; a recorder who has chosen nothing
    // should see the default move as the plan does. So the control's value is the
    // pick when there is one and the default otherwise, and the two are never merged
    // into one piece of state.
    const [pickedAddressId, setPickedAddressId] = useState("");
    const [notes, setNotes] = useState("");
    const [photo, setPhoto] = useState({ status: "empty" });

    const selectedJob = jobs.find((j) => j.id === jobRecordId) || null;

    // Everything below narrows within the selected job's ordered items, so no
    // downstream control can offer something from another job.
    const jobOrderedItems = useMemo(
        () =>
            jobRecordId ? orderedItems.filter((item) => item.jobRecordId === jobRecordId) : [],
        [orderedItems, jobRecordId]
    );

    // #277 — EVERY VENDOR, where this offered the vendors of the job's orders: material from a
    // vendor no order on the job names is recorded with no order now. The names were already
    // all here, read with the ordered items (`getDeliveryCandidates`), so this costs nothing.
    const vendors = useMemo(
        () =>
            Object.entries(vendorNames)
                .map(([id, vendorName]) => ({ id, vendorName: vendorName ?? "Unknown vendor" }))
                .sort((a, b) => a.vendorName.localeCompare(b.vendorName)),
        [vendorNames]
    );

    // A typed PO number fixes the vendor, resolved from the ordered items the page
    // already sent — no round trip. An unrecognized number leaves the vendor
    // unset, which the server refuses with a specific message rather than this
    // form guessing.
    const matchedPoItems = useMemo(() => {
        const wanted = poId.trim().toUpperCase();
        if (!wanted) return [];
        return jobOrderedItems.filter((item) => (item.poId || "").toUpperCase() === wanted);
    }, [poId, jobOrderedItems]);

    const poFixedVendorId = matchedPoItems[0]?.vendorRecordId ?? "";
    const usingPo = hasPoNumber && Boolean(poId.trim());
    const effectiveVendorId = usingPo ? poFixedVendorId : vendorId;
    const poRecordId = usingPo ? matchedPoItems[0]?.poRecordId ?? null : null;

    // With a PO in play the item list is that PO's ordered items; otherwise every
    // material the vendor supplied to this job. Both are wider than the allocation
    // candidate set on purpose — a fully delivered item stays listed, with 0
    // undelivered, so the screen can say what is true about it instead of hiding it
    // behind "not in the dropdown".
    const itemOptions = useMemo(
        () => buildItemOptions(usingPo ? matchedPoItems : jobOrderedItems, effectiveVendorId),
        [usingPo, matchedPoItems, jobOrderedItems, effectiveVendorId]
    );
    const optionByMaterial = useMemo(
        () => new Map(itemOptions.map((o) => [o.materialRecordId, o])),
        [itemOptions]
    );

    /**
     * One plan per material. The dropdowns stop a material appearing on two rows
     * (availableItemOptions), so in practice this is one plan per row — but the
     * grouping stays, mirroring the action, which sums duplicates because a Server
     * Action is callable regardless of what this form rendered.
     */
    // #277 — a vendor whose orders on the job list nothing records every item with no order,
    // so a row there is that kind whatever it was made as. Before a vendor is picked a row is
    // the list's, which says to pick one.
    const modeOf = (row) => (effectiveVendorId && itemOptions.length === 0 ? "noOrder" : row.mode);

    const plansByMaterial = useMemo(() => {
        if (!effectiveVendorId) return new Map();
        const wanted = new Map();
        for (const row of rows) {
            const q = Number(row.qty);
            if (row.mode !== "order" || !row.materialRecordId || !Number.isFinite(q) || q <= 0) continue;
            wanted.set(row.materialRecordId, (wanted.get(row.materialRecordId) || 0) + q);
        }
        const out = new Map();
        for (const [material, qty] of wanted) {
            out.set(
                material,
                planDelivery({
                    orderedItems: jobOrderedItems,
                    vendorRecordId: effectiveVendorId,
                    materialRecordId: material,
                    poRecordId,
                    qty,
                })
            );
        }
        return out;
    }, [rows, jobOrderedItems, effectiveVendorId, poRecordId]);

    // Nothing left to add once every option is on a row, so the control that would
    // add an unfillable row is disabled rather than left to produce one.
    const allItemsClaimed =
        itemOptions.length > 0 &&
        new Set(rows.filter((r) => r.mode === "order").map((r) => r.materialRecordId).filter(Boolean)).size >=
            itemOptions.length;

    // #277 — THE CATALOG, READ ONCE THE FIRST ROW IS RECORDED WITH NO ORDER. Every material's key
    // comes with it, so the row can say the design's first sentence only where no order on the
    // job, from any vendor, holds the item.
    const needsCatalog = Boolean(effectiveVendorId) && rows.some((row) => modeOf(row) === "noOrder");
    const [catalog, setCatalog] = useState({ status: "idle", categories: [], keyById: new Map() });
    useEffect(() => {
        if (!needsCatalog || catalog.status !== "idle") return;
        setCatalog((prev) => ({ ...prev, status: "loading" }));
        fetch("/api/deliveries/catalog")
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
            .then(({ categories, materials }) =>
                setCatalog({ status: "ready", categories, keyById: new Map(materials.map((m) => [m.id, m.key])) })
            )
            .catch(() => setCatalog({ status: "error", categories: [], keyById: new Map() }));
    }, [needsCatalog, catalog.status]);
    const orderedKeys = useMemo(
        () => orderedMaterialKeys(jobOrderedItems, catalog.keyById),
        [jobOrderedItems, catalog.keyById]
    );

    /** What a row recorded with no order holds: its leaf code, its sentence and what it lacks. */
    function noOrderNaming(row) {
        return noOrderItemNaming({
            categories: catalog.categories,
            codes: row.codes,
            size: row.size,
            maker: row.maker,
            unit: row.unit,
            qty: row.qty,
            jobCode: selectedJob?.jobCode ?? "",
            orderedKeys,
        });
    }

    function pickJob(id) {
        setJobRecordId(id);
        // Everything downstream was narrowed by the old job, so none of it can
        // survive the change.
        setVendorId("");
        setPoId("");
        setHasPoNumber(false);
        setRows([{ ...EMPTY_ROW }]);
        // #387 — a pick made under the old job survives nothing else here and must
        // not survive this either: the picker holds that JOB's addresses alone (#680),
        // and the default comes from orders the new job does not have.
        setPickedAddressId("");
    }

    function pickVendor(id) {
        setVendorId(id);
        setRows([{ ...EMPTY_ROW }]);
        // The address default is vendor-narrowed through the rows, so it goes back
        // to computed for the same reason the rows do. A pick is not kept across a
        // vendor change, since the orders it was taken from are no longer in play.
        setPickedAddressId("");
    }

    function updateRow(index, field, value) {
        setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
    }
    function addRow() {
        // #277 — once every item the vendor's orders list is on a row, the next one is recorded
        // with no order.
        setRows((prev) => [...prev, { ...(allItemsClaimed ? NO_ORDER_ROW : EMPTY_ROW) }]);
    }
    function recordWithoutOrder(index) {
        setRows((prev) => prev.map((r, i) => (i === index ? { ...NO_ORDER_ROW, qty: r.qty } : r)));
    }
    function removeRow(index) {
        setRows((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== index)));
    }

    async function onPhotoChange(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        setPhoto({ status: "uploading", filename: file.name });
        try {
            refuseOversizeUpload(file);
            const blob = await upload(file.name, file, {
                access: "public",
                handleUploadUrl: "/api/deliveries/upload",
            });
            setPhoto({ status: "done", url: blob.url, filename: file.name });
        } catch (err) {
            setPhoto({ status: "error", filename: file.name, error: err.message });
        }
    }

    // #387 — WHERE IT ARRIVED, DEFAULTED FROM THE ORDERS THE PLAN ATTACHES TO. Read
    // off the plans rather than off the rows, for `delivery` above's reason: a
    // material reaches an order only through allocation, so the rows cannot say
    // which orders are in play and the plan can. The rule itself is
    // `lib/deliveryAddress.js`, so this component decides nothing — it renders the
    // answer and the sentence that goes with it.
    //
    // #680 — AND ONLY AMONG THE JOB'S OWN ADDRESSES. A delivery's address is where
    // the job's stock is counted, so the list is `addressesOnJob` and nothing else,
    // and an address the orders agree on that is not the job's is no default.
    const jobAddresses = useMemo(() => addressesOnJob(selectedJob, addresses), [selectedJob, addresses]);
    const addressDefault = useMemo(
        () =>
            deliveryAddressDefault(
                [...plansByMaterial.values()].flatMap((p) =>
                    (p.rows || []).map((r) => r.orderedItem).filter(Boolean)
                ),
                jobAddresses.map((a) => a.id)
            ),
        [plansByMaterial, jobAddresses]
    );
    const chosenAddressId = pickedAddressId || addressDefault.addressId || "";
    const jobHasNoAddress = Boolean(selectedJob) && jobAddresses.length === 0;

    // #277 — what each row sends: a material and a quantity for a row on the vendor's orders, the
    // leaf code, size, maker, unit and quantity for one recorded with no order, which the action
    // resolves to a material. A row is filled when it lacks nothing; one begun and not finished
    // holds the button, as it did.
    const sentRows = rows.map((row) => {
        if (modeOf(row) === "order") {
            const filled = Boolean(row.materialRecordId) && Number(row.qty) > 0;
            return { row, filled, begun: Boolean(row.materialRecordId) || row.qty !== "", sent: { materialRecordId: row.materialRecordId, qty: row.qty } };
        }
        const naming = noOrderNaming(row);
        return {
            row,
            naming,
            filled: naming.lack === null,
            begun: row.codes.some(Boolean) || row.qty !== "" || Boolean(row.size || row.maker || row.unit),
            sent: { noOrder: true, categoryCode: naming.categoryCode, size: row.size, maker: row.maker, unit: row.unit, qty: row.qty },
        };
    });
    const filledRows = sentRows.filter((r) => r.filled).map((r) => r.sent);
    const everyRowWithoutOrder = filledRows.length > 0 && filledRows.every((r) => r.noOrder);
    // NO BLOCKED-PLAN BRANCH HERE, and that is measured rather than assumed (#165).
    // This form cannot produce one: with a PO in use the item options are built
    // from that PO's OWN ordered items (see itemOptions above), and both the
    // checkbox and the PO input reset the rows, so a selection made before the PO
    // was typed cannot survive into a mismatch either. Every material a row can
    // hold therefore has a candidate ordered item, so planDelivery never returns
    // `blocked`. The refusal lives in createDeliveryAction, which is where it is
    // reachable — a PO can be withdrawn while this form sits open, and the action
    // re-reads.
    const canSubmit =
        !pending &&
        photo.status === "done" &&
        Boolean(jobRecordId) &&
        Boolean(effectiveVendorId) &&
        filledRows.length > 0 &&
        filledRows.length === sentRows.filter((r) => r.begun).length &&
        Boolean(receivedDate) &&
        // #387 — required, like the date and the photo beside it. The action refuses
        // a missing one regardless, because a Server Action is callable whatever
        // this rendered; disabling here is what stops a recorder reaching that
        // refusal by way of a full form.
        Boolean(chosenAddressId);

    const inputClass =
        "mt-1 w-full rounded border border-zinc-300 px-3 py-2 text-sm";

    function submit(event) {
        event.preventDefault();
        if (!canSubmit) return;
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
    }

    return (
        <form onSubmit={submit} className="mt-6 space-y-6">
            <input type="hidden" name="jobRecordId" value={jobRecordId} />
            <input type="hidden" name="vendorRecordId" value={effectiveVendorId} />
            <input type="hidden" name="poId" value={usingPo ? poId.trim() : ""} />
            <input type="hidden" name="itemsJson" value={JSON.stringify(filledRows)} />
            <input type="hidden" name="packingListUrl" value={photo.url || ""} />
            <input type="hidden" name="packingListFilename" value={photo.filename || ""} />

            {/* --- Job ---------------------------------------------------------- */}
            <div>
                <label htmlFor="jobSelect" className="block text-sm font-medium">
                    Job
                </label>
                <select
                    id="jobSelect"
                    value={jobRecordId}
                    onChange={(e) => pickJob(e.target.value)}
                    className={inputClass}
                >
                    <option value="">Select a job…</option>
                    {jobs.map((j) => (
                        <option key={j.id} value={j.id}>
                            {j.jobCode}
                            {j.jobName ? ` — ${j.jobName}` : ""}
                        </option>
                    ))}
                </select>
                {/* #680 — a job with no address takes no delivery, since a delivery
                    stands at one of its job's. Said as soon as the job is picked, before
                    anything is typed, with the way to add one: the address form is open
                    to every reader (#384), and nothing here is a draft to lose. */}
                {jobHasNoAddress && (
                    <p className="mt-1 text-sm text-amber-700">
                        {DELIVERY_ADDRESS_COPY.noJobAddress(selectedJob.jobCode)}{" "}
                        <Link href={addAddressPath(selectedJob.jobCode)} className="underline">
                            {DELIVERY_ADDRESS_COPY.addAddress}
                        </Link>
                    </p>
                )}
            </div>

            {/* --- Optional PO number ------------------------------------------- */}
            <div className="rounded border border-zinc-200 p-4">
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={hasPoNumber}
                        disabled={!jobRecordId}
                        onChange={(e) => {
                            setHasPoNumber(e.target.checked);
                            setRows([{ ...EMPTY_ROW }]);
                            // The PO fixes the vendor and narrows the items, so a PO
                            // cleared here takes its number with it: a <select> holding
                            // a value that matches no option renders blank and loses it
                            // silently — the same trap the item rows guard against.
                            if (!e.target.checked) setPoId("");
                        }}
                    />
                    The packing list shows a PO number
                </label>

                {hasPoNumber && (
                    <div className="mt-3">
                        <label htmlFor="poIdInput" className="block text-sm font-medium">
                            PO number
                        </label>
                        <input
                            id="poIdInput"
                            value={poId}
                            onChange={(e) => {
                                setPoId(e.target.value);
                                setRows([{ ...EMPTY_ROW }]);
                                }}
                            placeholder="HYE-PO-YYMMDD-##"
                            className={inputClass}
                        />
                        {poId.trim() && matchedPoItems.length === 0 && (
                            <p className="mt-2 text-sm text-amber-700">
                                No purchase order {poId.trim()} on{" "}
                                {selectedJob?.jobCode ?? "this job"}. Check the number on the packing
                                list, or clear this box and pick the vendor instead.
                            </p>
                        )}
                        {matchedPoItems.length > 0 && (
                            <p className="mt-2 text-sm text-zinc-600">
                                Vendor:{" "}
                                <span className="font-medium">
                                    {vendorNames[poFixedVendorId] ?? "Unknown vendor"}
                                </span>{" "}
                                — taken from {poId.trim()}, so it cannot disagree with the order.
                            </p>
                        )}
                    </div>
                )}
            </div>

            {/* --- Vendor (only when no PO fixes it) ---------------------------- */}
            {!usingPo && (
                <div>
                    <label htmlFor="vendorSelect" className="block text-sm font-medium">
                        Vendor who delivered
                    </label>
                    <select
                        id="vendorSelect"
                        value={vendorId}
                        onChange={(e) => pickVendor(e.target.value)}
                        disabled={!jobRecordId || vendors.length === 0}
                        className={`${inputClass} disabled:opacity-50`}
                    >
                        <option value="">
                            {jobRecordId ? "Select a vendor…" : "Pick a job first…"}
                        </option>
                        {vendors.map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.vendorName}
                            </option>
                        ))}
                    </select>
                    {/* `No purchase order on {job} has reached this app yet…` stood here, with
                        the instruction to raise the request and record the delivery once its PO
                        was generated. #277 made both false: every vendor is offered, and an item no
                        order has is recorded with no order for the office to link. */}
                </div>
            )}

            {/* --- Items -------------------------------------------------------- */}
            <div>
                <div className="flex items-baseline justify-between">
                    <h2 className="text-sm font-medium">Items on the packing list</h2>
                    {/* #277 — open whenever a vendor is picked: once the vendor's orders are all
                        on rows, the next item is recorded with no order. */}
                    <button
                        type="button"
                        onClick={addRow}
                        disabled={!effectiveVendorId}
                        className="text-sm underline disabled:opacity-50"
                    >
                        + Add item
                    </button>
                </div>

                {/* `No purchase order on {job} names this vendor…` stood here and told the
                    recorder to come back once an order existed. #277 records such an item with no
                    order, so every row of this vendor is named through the catalog below. */}

                <div className="mt-2 space-y-3">
                    {rows.map((row, i) => {
                        // #277 — AN ITEM RECORDED WITH NO ORDER, named as `/prs/new` names one:
                        // the catalog's four levels, then the size, maker and unit the packing
                        // list gives, then how much. Its sentence is the design's 2a, said once
                        // the item is named, and its first half only where no order on the job
                        // holds the item (`noOrderSentence`).
                        if (modeOf(row) === "noOrder") {
                            const naming = sentRows[i].naming;
                            return (
                                <div key={i} className="rounded border border-zinc-200 p-3">
                                    <CategoryPicker
                                        categories={catalog.categories}
                                        codes={row.codes}
                                        onChange={(codes) => updateRow(i, "codes", codes)}
                                    />
                                    {catalog.status === "error" && (
                                        <p className="mt-1 text-xs text-red-700">{NO_ORDER_COPY.catalogFailed}</p>
                                    )}
                                    <div className="mt-2 flex gap-3">
                                        <input
                                            aria-label={`Size, item ${i + 1}`}
                                            placeholder="Size"
                                            value={row.size}
                                            onChange={(e) => updateRow(i, "size", e.target.value)}
                                            className={inputClass}
                                        />
                                        <input
                                            aria-label={`Maker, item ${i + 1}`}
                                            placeholder="Maker"
                                            value={row.maker}
                                            onChange={(e) => updateRow(i, "maker", e.target.value)}
                                            className={inputClass}
                                        />
                                        <select
                                            aria-label={`Unit, item ${i + 1}`}
                                            value={row.unit}
                                            onChange={(e) => updateRow(i, "unit", e.target.value)}
                                            className={inputClass}
                                        >
                                            <option value="">Unit</option>
                                            {CANONICAL_UNITS.map((u) => (
                                                <option key={u} value={u}>
                                                    {u}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            aria-label={`Qty, item ${i + 1}`}
                                            placeholder="Qty"
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={row.qty}
                                            onChange={(e) => updateRow(i, "qty", e.target.value)}
                                            className={inputClass}
                                        />
                                        <div className="flex items-end">
                                            <button
                                                type="button"
                                                onClick={() => removeRow(i)}
                                                disabled={rows.length === 1}
                                                aria-label={`Remove item ${i + 1}`}
                                                className="px-2 py-2 text-sm text-zinc-500 disabled:opacity-30"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    </div>
                                    {naming.sentence && (
                                        <p className="mt-2 text-xs text-amber-700">{naming.sentence}</p>
                                    )}
                                </div>
                            );
                        }

                        const option = optionByMaterial.get(row.materialRecordId) || null;
                        const plan = plansByMaterial.get(row.materialRecordId) || null;
                        // An item another row already claimed is not offered here —
                        // same rule as the invoice form's per-item PO Item dropdown
                        // (#91). This row's own selection always stays, or the
                        // select would render blank and lose it.
                        const rowOptions = availableItemOptions(itemOptions, rows, i);
                        // The preview belongs to the material. The dropdowns keep a
                        // material off two rows, so this is normally the only row
                        // for it; the guard stays because a duplicate arriving some
                        // other way must not print the same allocation twice.
                        const isFirstOfMaterial =
                            rows.findIndex((r) => r.materialRecordId === row.materialRecordId) === i;
                        const messages =
                            plan && isFirstOfMaterial
                                ? describePlan(plan, {
                                      unit: option?.unit || "",
                                      poId: usingPo ? poId.trim() : null,
                                  })
                                : [];

                        return (
                            <div
                                key={i}
                                className="rounded border border-zinc-200 p-3"
                            >
                                <div className="flex gap-3">
                                    <div className="flex-1">
                                        <label
                                            htmlFor={`item-${i}`}
                                            className="block text-xs text-zinc-500"
                                        >
                                            Item
                                        </label>
                                        <select
                                            id={`item-${i}`}
                                            value={row.materialRecordId}
                                            onChange={(e) =>
                                                updateRow(i, "materialRecordId", e.target.value)
                                            }
                                            disabled={!effectiveVendorId || itemOptions.length === 0}
                                            className={`${inputClass} disabled:opacity-50`}
                                        >
                                            <option value="">
                                                {effectiveVendorId
                                                    ? "Select an item…"
                                                    : "Pick a vendor first…"}
                                            </option>
                                            {rowOptions.map((o) => (
                                                <option
                                                    key={o.materialRecordId}
                                                    value={o.materialRecordId}
                                                >
                                                    {itemOptionLabel(o)}
                                                    {" — "}
                                                    {o.undelivered > 0
                                                        ? `${o.undelivered} undelivered`
                                                        : "fully delivered"}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="w-32">
                                        <label
                                            htmlFor={`qty-${i}`}
                                            className="block text-xs text-zinc-500"
                                        >
                                            Qty{option?.unit ? ` (${option.unit})` : ""}
                                        </label>
                                        <input
                                            id={`qty-${i}`}
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={row.qty}
                                            onChange={(e) => updateRow(i, "qty", e.target.value)}
                                            className={inputClass}
                                        />
                                    </div>
                                    <div className="flex items-end">
                                        <button
                                            type="button"
                                            onClick={() => removeRow(i)}
                                            disabled={rows.length === 1}
                                            aria-label={`Remove item ${i + 1}`}
                                            className="px-2 py-2 text-sm text-zinc-500 disabled:opacity-30"
                                        >
                                            ×
                                        </button>
                                    </div>
                                </div>

                                {/* #277 — the way to an item the vendor's orders do not list. */}
                                {effectiveVendorId && (
                                    <button
                                        type="button"
                                        onClick={() => recordWithoutOrder(i)}
                                        className="mt-2 text-xs underline"
                                    >
                                        {NO_ORDER_COPY.choice}
                                    </button>
                                )}

                                {/* The fourth state: ordered, but already fully delivered. */}
                                {option && option.undelivered === 0 && (
                                    <p className="mt-2 text-xs text-amber-700">
                                        Everything ordered from this vendor for this item on this job
                                        is already delivered. Recording it will be flagged as
                                        over-delivered — check the packing list against the order.
                                    </p>
                                )}

                                {plan && isFirstOfMaterial && (
                                    <div className="mt-2 border-t border-zinc-100 pt-2 text-xs">
                                        <ul className="space-y-0.5">
                                            {plan.rows.map((r, k) => (
                                                <li key={k} className="flex justify-between gap-4">
                                                    <span>
                                                        {/* Every planned row names an ordered item
                                                            (#165), so `Not against any order` went
                                                            from this line with #277, whose item with
                                                            no order is never planned. */}
                                                        {r.orderedItem?.poId}
                                                        {r.over && (
                                                            <span className="ml-2 text-amber-700">
                                                                over-delivered
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="tabular-nums">
                                                        {r.qty}
                                                        {option?.unit ? ` ${option.unit}` : ""}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                        {messages.map((m) => (
                                            <p
                                                key={m.key}
                                                className="mt-1 text-amber-700"
                                            >
                                                {m.text}
                                            </p>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {effectiveVendorId && itemOptions.length > 0 && (
                    <p className="mt-2 text-xs text-zinc-500">
                        This list holds only materials from purchase orders on this job for this
                        vendor. If something was ordered from a different vendor, record it as its own
                        delivery.
                    </p>
                )}
                {/* #277 — `An order placed before this app recorded deliveries will not appear
                    here — keep the packing list and tell the office.` ended the line above. Such
                    an item is recorded with no order now, and the office links it. */}
                <p className="mt-1 text-xs text-zinc-500">
                    The app decides which order each item belongs to. Correcting an item or a quantity
                    later means deleting this delivery and entering it again.
                </p>
            </div>

            {/* --- Date, photo, notes ------------------------------------------- */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label htmlFor="receivedDateInput" className="block text-sm font-medium">
                        Received Date
                    </label>
                    <input
                        id="receivedDateInput"
                        name="receivedDate"
                        type="date"
                        value={receivedDate}
                        onChange={(e) => setReceivedDate(e.target.value)}
                        className={inputClass}
                    />
                </div>

                {/* #387 — WHERE IT ACTUALLY ARRIVED. Beside the date, in the second
                    column this grid already declared and never filled, because both
                    are facts about the delivery rather than about an item — and
                    because the answer depends on the rows above, so it has to read
                    after them.

                    THE LABEL AND THE PLACEHOLDER ARE `/prs/new`'s OWN WORDS,
                    imported rather than re-coined: the two forms ask one question
                    about one table, and a second wording would be two words for one
                    fact the first time either was reworded. What is new is the
                    sentence under the control, which is about where the DEFAULT came
                    from — a question that does not arise on a form whose default is
                    the job's.

                    ONE LIST SINCE #680, THE JOB'S OWN ADDRESSES, so the request form's
                    two group headings are not drawn here: a delivery stands at one of
                    its job's addresses, which is where the job's stock is counted. */}
                <div>
                    <label htmlFor="deliveryAddressSelect" className="block text-sm font-medium">
                        {ADDRESS_CHOICE_COPY.label}
                    </label>
                    <select
                        id="deliveryAddressSelect"
                        value={chosenAddressId}
                        onChange={(e) => setPickedAddressId(e.target.value)}
                        disabled={jobHasNoAddress}
                        className={inputClass}
                    >
                        <option value="">{ADDRESS_CHOICE_COPY.pickerUnchosen}</option>
                        {jobAddresses.map((a) => (
                            <option key={a.id} value={a.id}>
                                {a.addressLabel}
                            </option>
                        ))}
                    </select>
                    {/* Gray reports what the app did, amber asks the recorder to
                        check — this screen's own grammar, the split #231's pairing
                        box used until #640 removed it. Nothing at all before anything is planned:
                        `empty` is a state, and a control with no sentence under it is
                        what "the app has nothing to claim yet" looks like.

                        `taken` STANDS DOWN ONCE THE RECORDER HAS PICKED, and the
                        other two do not. The difference is what each sentence is
                        ABOUT: `taken` is a claim about the VALUE IN THIS CONTROL, so
                        it goes false the moment somebody overrides it — found by
                        walking the form, where `Cedar Park Shop` sat under
                        `Taken from the order this delivery attaches to.` The other
                        two are claims about the ORDERS, which a pick does not change,
                        and they stay for the reason `ADDRESS_CHOICE_COPY.noDefault`
                        stays on `/prs/new` after a requester answers it. */}
                    {addressDefault.state === "agreed" && !pickedAddressId && (
                        <p className="mt-1 text-xs text-zinc-500">
                            {DELIVERY_ADDRESS_COPY.taken(addressDefault.orderCount)}
                            {addressDefault.partly && (
                                <span className="ml-1 text-amber-700">
                                    {DELIVERY_ADDRESS_COPY.partly}
                                </span>
                            )}
                        </p>
                    )}
                    {addressDefault.state === "no-order-address" && (
                        <p className="mt-1 text-xs text-zinc-500">
                            {DELIVERY_ADDRESS_COPY.noOrderAddress(addressDefault.orderCount)}
                        </p>
                    )}
                    {addressDefault.state === "disagree" && (
                        <p className="mt-1 text-xs text-amber-700">
                            {DELIVERY_ADDRESS_COPY.disagree}
                        </p>
                    )}
                    {/* #680 — about the ORDERS too, so it stays after a pick, gray as
                        `noOrderAddress` is: the recorder has done nothing wrong. */}
                    {addressDefault.state === "not-on-job" && (
                        <p className="mt-1 text-xs text-zinc-500">
                            {DELIVERY_ADDRESS_COPY.notOnJob(addressDefault.orderCount)}
                        </p>
                    )}
                </div>
            </div>
            <input type="hidden" name="deliveryAddressId" value={chosenAddressId} />

            <div>
                <label htmlFor="photoInput" className="block text-sm font-medium">
                    Packing list photo
                </label>
                <input
                    id="photoInput"
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    onChange={onPhotoChange}
                    className="mt-1 block w-full text-sm"
                />
                {photo.status === "uploading" && (
                    <p className="mt-1 text-xs text-zinc-500">Uploading {photo.filename}…</p>
                )}
                {photo.status === "done" && (
                    <p className="mt-1 text-xs text-green-700">
                        {photo.filename} attached
                    </p>
                )}
                {photo.status === "error" && (
                    <p className="mt-1 text-xs text-red-700">
                        Upload failed: {photo.error}
                    </p>
                )}
            </div>

            <div>
                <label htmlFor="notesInput" className="block text-sm font-medium">
                    Notes <span className="font-normal text-zinc-500">(optional)</span>
                </label>
                <textarea
                    id="notesInput"
                    name="notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Damage, a partial pallet, who signed for it…"
                    className={inputClass}
                />
            </div>

            {state?.error && <p className="text-sm text-red-700">{state.error}</p>}

            <button
                type="submit"
                disabled={!canSubmit}
                className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
                {pending ? "Recording…" : everyRowWithoutOrder ? NO_ORDER_COPY.choice : "Record delivery"}
            </button>
        </form>
    );
}
