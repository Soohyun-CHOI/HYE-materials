"use client";

import { startTransition, useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import CategoryPicker from "@/app/components/CategoryPicker";
import { refuseOversizeUpload } from "@/lib/uploadLimit";
import { createDeliveryAction } from "./actions";
import {
    ALLOCATION_COPY,
    BLOCKED,
    availableItemOptions,
    awaitedOrderedItems,
    buildItemOptions,
    describePlan,
    itemOptionLabel,
    planDelivery,
} from "@/lib/deliveryAllocation";
import { ADDRESS_CHOICE_COPY } from "@/lib/addressChoice";
import {
    DELIVERY_ADDRESS_COPY,
    addAddressPath,
    deliveryAddressDefault,
    describeDeliveredElsewhere,
} from "@/lib/deliveryAddress";
import { LINK_COPY, NO_ORDER_COPY, noOrderItemKey, noOrderItemNaming, orderedMaterialKeys } from "@/lib/deliveryLink";
import { GC_COPY, GC_FURNISHED_COPY, gcDeliveryPreview } from "@/lib/gcRequest";
import { addressesOnJob } from "@/lib/jobAddresses";
import { qtyText } from "@/lib/materialStock";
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
// #679 — `orderChoice` is what the recorder chose where the row's orders ship elsewhere: an
// order's record id, `NONE`, or "" for nothing yet. Read only while the row asks for it.
// #709 — `requested` picks a material requested from the GC on a GC-furnished delivery, which
// names every other material through the catalog as a `noOrder` row.
const EMPTY_ROW = { mode: "order", materialRecordId: "", qty: "", orderChoice: "", codes: ["", "", "", ""], size: "", maker: "", unit: "" };
const NONE = "none";
const NO_ORDER_ROW = { ...EMPTY_ROW, mode: "noOrder" };
const REQUESTED_ROW = { ...EMPTY_ROW, mode: "requested" };
/** #709 — what a GC-furnished delivery's rows know of the requests to its GC before they are read. */
const NO_GC_REQUESTS = { key: "", status: "idle", requests: [], delivered: {}, materials: [] };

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
 *
 * A GC-FURNISHED DELIVERY (#694) IS CHOSEN UNDER THE JOB. Material the GC furnishes comes from no
 * vendor of ours and on no order, so the choice takes the PO number and the vendor off the form and
 * makes every row one named through the catalog, as an item recorded with no order is — with none
 * of that item's sentences, since nobody is asked to link it. It goes into stock where it was
 * delivered and fills the job's requests to GC (`lib/gcRequest.js`).
 *
 * #699 — AND IT NAMES ONE OF THE JOB'S GCs. A job linked to one GC names it; one linked to several
 * asks which; one linked to none holds the choice and says the office links a job's GCs.
 *
 * #709 — EACH ROW PICKS WHAT THE GC WAS ASKED FOR, and no row takes a GC's number: the job's
 * requests to the GC are read once it is known (`GET /api/deliveries/gc-requests`), a row picks a
 * material with something not yet received, and its preview pours the quantity by the fill the
 * screens read once it is recorded (`gcDeliveryPreview`) — the requests made by the received date,
 * oldest first, the rest into stock without a request to GC. Material nobody requested is named
 * through the catalog, as an item with no order is, the catalog read only once a row needs it.
 *
 * THE PHOTO IS OPTIONAL (#700). Material can come with no packing list, or before anyone can
 * photograph one, and a delivery is recorded either way; one can be attached later on its edit
 * screen. The button waits only while a photo is uploading, so a delivery is never recorded
 * without the photo its recorder is attaching.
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
    const [gcFurnished, setGcFurnished] = useState(false);
    // #699 — the GC picked where the job has several; a job with one names it.
    const [gcPick, setGcPick] = useState("");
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
    // #699 — the job's GCs, and the one this delivery names: the job's only one, or the one picked.
    const jobGcList = selectedJob?.gcs ?? [];
    const gcRecordId = jobGcList.length === 1 ? jobGcList[0].id : jobGcList.some((gc) => gc.id === gcPick) ? gcPick : "";
    const gcName = jobGcList.find((gc) => gc.id === gcRecordId)?.gcName ?? "";

    // #709 — THE JOB'S REQUESTS TO THE GC, read once the delivery is GC-furnished and its GC is known,
    // and again for another job or GC; an answer for one the form has left is dropped.
    const gcRequestsKey = gcFurnished && jobRecordId && gcRecordId ? `${jobRecordId}|${gcRecordId}` : "";
    const [gcRequests, setGcRequests] = useState(NO_GC_REQUESTS);
    useEffect(() => {
        if (!gcRequestsKey || gcRequests.key === gcRequestsKey) return;
        setGcRequests({ ...NO_GC_REQUESTS, key: gcRequestsKey, status: "loading" });
        const [job, gc] = gcRequestsKey.split("|");
        fetch(`/api/deliveries/gc-requests?job=${encodeURIComponent(job)}&gc=${encodeURIComponent(gc)}`)
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
            .then(({ requests, delivered, materials }) =>
                setGcRequests((prev) => (prev.key === gcRequestsKey ? { key: gcRequestsKey, status: "ready", requests, delivered, materials } : prev))
            )
            .catch(() => setGcRequests((prev) => (prev.key === gcRequestsKey ? { ...prev, status: "error" } : prev)));
    }, [gcRequestsKey, gcRequests.key]);
    const gcList = gcRequests.key === gcRequestsKey ? gcRequests : NO_GC_REQUESTS;
    const gcOptions = gcList.materials;
    const gcOptionByMaterial = useMemo(() => new Map(gcList.materials.map((o) => [o.materialRecordId, o])), [gcList.materials]);
    /** Whether the GC has nothing requested still to receive on the job, so every row is named through the catalog. */
    const gcNothingOpen = gcList.status === "ready" && gcOptions.length === 0;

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
    // #709 — on a GC-furnished delivery a row picks from the requests to GC or is named through the
    // catalog, and every row is the second where the GC has nothing requested still to receive.
    const modeOf = (row) => {
        if (gcFurnished) return row.mode === "noOrder" || gcNothingOpen ? "noOrder" : "requested";
        return effectiveVendorId && itemOptions.length === 0 ? "noOrder" : row.mode;
    };
    const emptyRow = () => ({ ...(gcFurnished ? REQUESTED_ROW : EMPTY_ROW) });

    // #387 — WHERE IT WAS DELIVERED, DEFAULTED FROM THE ORDERS STILL AWAITING ITS ITEMS. The rule
    // itself is `lib/deliveryAddress.js`, so this component decides nothing — it renders the answer
    // and the sentence that goes with it.
    //
    // #679 — ASKED OF THE ORDERS AWAITING EACH MATERIAL, NOT OF THE PLAN, AND ABOVE IT: the plan
    // narrows by this address now, so it cannot also say what the address should be.
    //
    // #680 — AND ONLY AMONG THE JOB'S OWN ADDRESSES. A delivery's address is where
    // the job's stock is counted, so the list is `addressesOnJob` and nothing else,
    // and an address the orders agree on that is not the job's is no default.
    const jobAddresses = useMemo(() => addressesOnJob(selectedJob, addresses), [selectedJob, addresses]);
    const addressDefault = useMemo(() => {
        const materials = new Set(
            effectiveVendorId ? rows.filter((r) => r.mode === "order" && r.materialRecordId).map((r) => r.materialRecordId) : []
        );
        return deliveryAddressDefault(
            [...materials].flatMap((materialRecordId) =>
                awaitedOrderedItems({ orderedItems: jobOrderedItems, vendorRecordId: effectiveVendorId, materialRecordId, poRecordId })
            ),
            jobAddresses.map((a) => a.id)
        );
    }, [rows, jobOrderedItems, effectiveVendorId, poRecordId, jobAddresses]);
    const chosenAddressId = pickedAddressId || addressDefault.addressId || "";
    const jobHasNoAddress = Boolean(selectedJob) && jobAddresses.length === 0;
    const addressLabelById = useMemo(() => new Map(addresses.map((a) => [a.id, a.addressLabel])), [addresses]);

    // #679 — ONE PLAN PER MATERIAL, THE ACTION'S OWN: the same `planDelivery`, handed the same
    // address and the same choice `createDeliveryAction` is sent, so what this shows is what the
    // save writes. `asked` is the plan with no order chosen, which says whether the row asks;
    // `plan` is what would be written — the chosen order's, none for `None of these`, and nothing
    // while the address is not picked and no PO names an order.
    const plansByMaterial = useMemo(() => {
        if (!effectiveVendorId) return new Map();
        const wanted = new Map();
        for (const row of rows) {
            const q = Number(row.qty);
            if (row.mode !== "order" || !row.materialRecordId || !Number.isFinite(q) || q <= 0) continue;
            const prev = wanted.get(row.materialRecordId);
            wanted.set(row.materialRecordId, { qty: (prev?.qty || 0) + q, orderChoice: prev ? prev.orderChoice : row.orderChoice });
        }
        const out = new Map();
        for (const [material, { qty, orderChoice }] of wanted) {
            if (!poRecordId && !chosenAddressId) {
                out.set(material, { asked: null, plan: null, choice: "", awaitingAddress: true });
                continue;
            }
            const plan = (orderRecordId) =>
                planDelivery({
                    orderedItems: jobOrderedItems,
                    vendorRecordId: effectiveVendorId,
                    materialRecordId: material,
                    poRecordId: orderRecordId,
                    addressRecordId: chosenAddressId || null,
                    qty,
                });
            const asked = plan(poRecordId);
            if (asked.blocked !== BLOCKED.ordersElsewhere) {
                out.set(material, { asked: null, plan: asked, choice: "" });
                continue;
            }
            const offered = asked.elsewhereOrders.some((o) => o.poRecordId === orderChoice);
            const choice = orderChoice === NONE || offered ? orderChoice : "";
            out.set(material, { asked, plan: choice && choice !== NONE ? plan(choice) : null, choice });
        }
        return out;
    }, [rows, jobOrderedItems, effectiveVendorId, poRecordId, chosenAddressId]);

    // Nothing left to add once every option is on a row, so the control that would
    // add an unfillable row is disabled rather than left to produce one.
    const allItemsClaimed =
        itemOptions.length > 0 &&
        new Set(rows.filter((r) => r.mode === "order").map((r) => r.materialRecordId).filter(Boolean)).size >=
            itemOptions.length;
    // #709 — the same, for the materials requested from the GC.
    const allGcRequestsClaimed =
        gcOptions.length > 0 &&
        new Set(rows.filter((r) => r.mode === "requested").map((r) => r.materialRecordId).filter(Boolean)).size >= gcOptions.length;

    // #277 — THE CATALOG, READ ONCE THE FIRST ROW IS RECORDED WITH NO ORDER. Every material's key
    // comes with it, so the row can say the design's first sentence only where no order on the
    // job, from any vendor, holds the item.
    // #709 — on a GC-furnished delivery, once a row names material nobody requested.
    const needsCatalog = (gcFurnished ? Boolean(gcRecordId) : Boolean(effectiveVendorId)) && rows.some((row) => modeOf(row) === "noOrder");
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

    // #709 — WHICH MATERIAL A GC-FURNISHED ROW FILLS REQUESTS FOR: the one it picked, or, for a row named
    // through the catalog, a material the job requested from the GC that it names after all — the fill
    // reads a delivery's material and never how its row was chosen, so the preview says so too.
    const gcRequestedByKey = useMemo(() => {
        const byKey = new Map();
        for (const materialRecordId of Object.keys(gcList.delivered ?? {})) {
            const key = catalog.keyById.get(materialRecordId);
            if (key) byKey.set(key, materialRecordId);
        }
        return byKey;
    }, [gcList.delivered, catalog.keyById]);
    function gcMaterialOf(row) {
        if (modeOf(row) === "requested") return row.materialRecordId;
        const naming = noOrderNaming(row);
        if (!naming.categoryCode || !row.unit) return "";
        return gcRequestedByKey.get(noOrderItemKey({ categoryCode: naming.categoryCode, size: row.size, maker: row.maker, unit: row.unit })) ?? "";
    }
    // One preview per material, over every row of it, said on its first row — the action's one item.
    const gcPreviews = new Map();
    if (gcFurnished && gcList.status === "ready") {
        const qtyByMaterial = new Map();
        for (const row of rows) {
            const materialRecordId = gcMaterialOf(row);
            const q = Number(row.qty);
            if (!materialRecordId || !Number.isFinite(q) || q <= 0) continue;
            qtyByMaterial.set(materialRecordId, (qtyByMaterial.get(materialRecordId) ?? 0) + q);
        }
        for (const [materialRecordId, qty] of qtyByMaterial) {
            gcPreviews.set(
                materialRecordId,
                gcDeliveryPreview({ requests: gcList.requests, delivered: gcList.delivered[materialRecordId] ?? [], materialRecordId, receivedDate, qty })
            );
        }
    }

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
        // survive the change. #699 — a GC is the old job's, and a job with none takes no
        // GC-furnished delivery.
        setGcPick("");
        if (!(jobs.find((j) => j.id === id)?.gcs ?? []).length) setGcFurnished(false);
        setVendorId("");
        setPoId("");
        setHasPoNumber(false);
        setRows([emptyRow()]);
        // #387 — a pick made under the old job survives nothing else here and must
        // not survive this either: the picker holds that JOB's addresses alone (#680),
        // and the default comes from orders the new job does not have.
        setPickedAddressId("");
    }

    /**
     * #694 — a GC-furnished delivery has no vendor and no PO number, so the choice clears both and
     * starts the rows again — #709: as picks from the requests to GC, or as the vendor's list once it
     * is cleared. A picked address is one of the job's whichever way, so it stays.
     */
    function pickGcFurnished(checked) {
        setGcFurnished(checked);
        setVendorId("");
        setPoId("");
        setHasPoNumber(false);
        setRows([{ ...(checked ? REQUESTED_ROW : EMPTY_ROW) }]);
    }

    /** #709 — another GC's requests are another list, so the rows start again. */
    function pickGc(id) {
        setGcPick(id);
        setRows([{ ...REQUESTED_ROW }]);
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
        // #679 — an order chosen for one material is no answer for another.
        const reset = field === "materialRecordId" ? { orderChoice: "" } : {};
        setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value, ...reset } : r)));
    }
    function addRow() {
        // #277 — once every item the vendor's orders list is on a row, the next one is recorded
        // with no order. #709 — and once every material requested from the GC is, without a request.
        if (gcFurnished) {
            setRows((prev) => [...prev, { ...(allGcRequestsClaimed ? NO_ORDER_ROW : REQUESTED_ROW) }]);
            return;
        }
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

    // #277 — what each row sends: a material and a quantity for a row on the vendor's orders, the
    // leaf code, size, maker, unit and quantity for one recorded with no order, which the action
    // resolves to a material. A row is filled when it lacks nothing; one begun and not finished
    // holds the button, as it did.
    // #679 — a row whose orders ship elsewhere is filled once the recorder has chosen, and sends the
    // choice: the action honors it as this preview did, and plans nothing else for the row.
    const sentRows = rows.map((row) => {
        if (modeOf(row) === "order") {
            const planned = plansByMaterial.get(row.materialRecordId) ?? null;
            const orderChoice = planned?.asked ? planned.choice : "";
            const filled = Boolean(row.materialRecordId) && Number(row.qty) > 0 && (!planned?.asked || Boolean(orderChoice));
            return {
                row,
                filled,
                begun: Boolean(row.materialRecordId) || row.qty !== "",
                sent: { materialRecordId: row.materialRecordId, qty: row.qty, orderChoice },
                withoutOrder: orderChoice === NONE,
            };
        }
        if (modeOf(row) === "requested") {
            // #709 — a material requested from the GC, and how much of it came.
            return {
                row,
                filled: Boolean(row.materialRecordId) && Number(row.qty) > 0,
                begun: Boolean(row.materialRecordId) || row.qty !== "",
                sent: { requested: true, materialRecordId: row.materialRecordId, qty: row.qty },
            };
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
    // #694 — a GC-furnished delivery's rows are catalog rows too, and its button is still `Record
    // delivery`: nothing on it is recorded without an order it should have had.
    const everyRowWithoutOrder =
        !gcFurnished && filledRows.length > 0 && sentRows.filter((r) => r.filled).every((r) => r.sent.noOrder || r.withoutOrder);
    // NO REFUSAL BRANCH HERE, and that is measured rather than assumed (#165).
    // This form cannot produce one: with a PO in use the item options are built
    // from that PO's OWN ordered items (see itemOptions above), and both the
    // checkbox and the PO input reset the rows, so a selection made before the PO
    // was typed cannot survive into a mismatch either. Every material a row can
    // hold therefore has a candidate ordered item, so planDelivery never returns
    // either refusal. They live in createDeliveryAction, which is where they are
    // reachable — a PO can be withdrawn while this form sits open, and the action
    // re-reads. The one blocked plan this form does meet is #679's question, which
    // it draws as the choice it asks for (`plansByMaterial`).
    const canSubmit =
        !pending &&
        // #700 — the photo is optional, so only one still uploading holds the button: a delivery is
        // not recorded without the photo its recorder is attaching. One that failed is no photo.
        photo.status !== "uploading" &&
        Boolean(jobRecordId) &&
        // #694 — a GC-furnished delivery names no vendor; #699 — it names one of the job's GCs.
        (gcFurnished ? Boolean(gcRecordId) : Boolean(effectiveVendorId)) &&
        filledRows.length > 0 &&
        filledRows.length === sentRows.filter((r) => r.begun).length &&
        Boolean(receivedDate) &&
        // #387 — required, like the date beside it. The action refuses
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
            <input type="hidden" name="gcFurnished" value={gcFurnished ? "1" : ""} />
            <input type="hidden" name="gcRecordId" value={gcFurnished ? gcRecordId : ""} />
            <input type="hidden" name="vendorRecordId" value={gcFurnished ? "" : effectiveVendorId} />
            <input type="hidden" name="poId" value={!gcFurnished && usingPo ? poId.trim() : ""} />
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

            {/* --- GC-furnished (#694) ------------------------------------------- */}
            <div className="rounded border border-zinc-200 p-4">
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={gcFurnished}
                        disabled={!jobRecordId || jobGcList.length === 0}
                        onChange={(e) => pickGcFurnished(e.target.checked)}
                    />
                    {GC_FURNISHED_COPY.mark}
                </label>
                {/* #699 — a job the office has linked no GC to takes no GC-furnished delivery. */}
                {selectedJob && jobGcList.length === 0 && (
                    <p className="mt-2 text-xs text-zinc-500">{GC_FURNISHED_COPY.noGc(selectedJob.jobCode)}</p>
                )}
                {selectedJob && jobGcList.length > 0 && (
                    <p className="mt-2 text-xs text-zinc-500">{GC_FURNISHED_COPY.hint(selectedJob.jobCode)}</p>
                )}
                {/* #699 — which GC: named where the job has one, asked where it has several. */}
                {gcFurnished && jobGcList.length === 1 && (
                    <p className="mt-3 text-sm">
                        {GC_COPY.label}: <span className="font-medium">{jobGcList[0].gcName}</span>
                    </p>
                )}
                {gcFurnished && jobGcList.length > 1 && (
                    <div className="mt-3">
                        <label htmlFor="gcSelect" className="block text-sm font-medium">
                            {GC_COPY.label}
                        </label>
                        <select id="gcSelect" value={gcPick} onChange={(e) => pickGc(e.target.value)} className={inputClass}>
                            <option value="">{GC_COPY.placeholder}</option>
                            {jobGcList.map((gc) => (
                                <option key={gc.id} value={gc.id}>
                                    {gc.gcName}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            {/* --- Optional PO number, which a GC-furnished delivery has none of -- */}
            {!gcFurnished && (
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
            )}

            {/* --- Vendor (only when no PO fixes it, and none on a GC-furnished delivery) */}
            {!usingPo && !gcFurnished && (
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
                        on rows, the next item is recorded with no order. #694 — and on a
                        GC-furnished delivery once its GC is known (#709). */}
                    <button
                        type="button"
                        onClick={addRow}
                        disabled={gcFurnished ? !gcRecordId : !effectiveVendorId}
                        className="text-sm underline disabled:opacity-50"
                    >
                        + Add item
                    </button>
                </div>

                {/* `No purchase order on {job} names this vendor…` stood here and told the
                    recorder to come back once an order existed. #277 records such an item with no
                    order, so every row of this vendor is named through the catalog below. */}

                {/* #709 — where the requests to the GC stand: being read, unread, or holding nothing
                    still to receive, when every row is named through the catalog. */}
                {gcFurnished && gcList.status === "loading" && (
                    <p className="mt-2 text-xs text-zinc-500">{GC_FURNISHED_COPY.requests.loading}</p>
                )}
                {gcFurnished && gcList.status === "error" && (
                    <p className="mt-2 text-xs text-red-700">{GC_FURNISHED_COPY.requests.failed}</p>
                )}
                {gcFurnished && gcNothingOpen && (
                    <p className="mt-2 text-xs text-zinc-500">{GC_FURNISHED_COPY.requests.none(gcName, selectedJob?.jobCode ?? "")}</p>
                )}

                <div className="mt-2 space-y-3">
                    {rows.map((row, i) => {
                        const removeButton = (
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
                        );
                        // #709 — WHICH REQUESTS TO GC THE ROW FILLS, said once per material on its first
                        // row: each request with what it takes, then what goes into stock without one.
                        const gcMaterial = gcFurnished ? gcMaterialOf(row) : "";
                        const gcPreview =
                            gcMaterial && rows.findIndex((r) => gcMaterialOf(r) === gcMaterial) === i ? gcPreviews.get(gcMaterial) ?? null : null;
                        const gcUnit = modeOf(row) === "requested" ? gcOptionByMaterial.get(row.materialRecordId)?.unit ?? "" : row.unit;
                        const gcPreviewBlock = gcPreview && (
                            <div className="mt-2 border-t border-zinc-100 pt-2 text-xs">
                                <ul className="space-y-0.5">
                                    {gcPreview.fills.map(({ request, qty }) => (
                                        <li key={request.id} className="flex justify-between gap-4">
                                            <span>{GC_FURNISHED_COPY.requests.fills(request)}</span>
                                            <span className="tabular-nums">{qtyText(qty, gcUnit)}</span>
                                        </li>
                                    ))}
                                    {gcPreview.beyond > 0 && (
                                        <li className="flex justify-between gap-4">
                                            <span>{GC_FURNISHED_COPY.requests.beyondLabel}</span>
                                            <span className="tabular-nums">{qtyText(gcPreview.beyond, gcUnit)}</span>
                                        </li>
                                    )}
                                </ul>
                                {gcPreview.beyond > 0 && (
                                    <p className="mt-1 text-amber-700">{GC_FURNISHED_COPY.requests.beyond(gcPreview.beyond, gcUnit)}</p>
                                )}
                                {gcPreview.later && <p className="mt-1 text-zinc-500">{GC_FURNISHED_COPY.requests.later}</p>}
                            </div>
                        );

                        // #709 — A MATERIAL REQUESTED FROM THE GC, picked as an order's item is: what the
                        // job asked the GC for and has not received in full, the GC's number for it as
                        // its requests carry it, and how much came.
                        if (modeOf(row) === "requested") {
                            const rowOptions = availableItemOptions(gcOptions, rows, i);
                            return (
                                <div key={i} className="rounded border border-zinc-200 p-3">
                                    <div className="flex gap-3">
                                        <div className="flex-1">
                                            <label htmlFor={`item-${i}`} className="block text-xs text-zinc-500">
                                                Item
                                            </label>
                                            <select
                                                id={`item-${i}`}
                                                value={row.materialRecordId}
                                                onChange={(e) => updateRow(i, "materialRecordId", e.target.value)}
                                                disabled={gcOptions.length === 0}
                                                className={`${inputClass} disabled:opacity-50`}
                                            >
                                                <option value="">
                                                    {gcRecordId ? GC_FURNISHED_COPY.requests.placeholder : GC_FURNISHED_COPY.requests.pickGc}
                                                </option>
                                                {rowOptions.map((o) => (
                                                    <option key={o.materialRecordId} value={o.materialRecordId}>
                                                        {GC_FURNISHED_COPY.requests.option(o)}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="w-32">
                                            <label htmlFor={`qty-${i}`} className="block text-xs text-zinc-500">
                                                Qty{gcUnit ? ` (${gcUnit})` : ""}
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
                                        {removeButton}
                                    </div>
                                    {/* The way to material nobody requested, as `Record without an order` is
                                        to an item the vendor's orders do not list. */}
                                    {gcRecordId && gcList.status !== "loading" && (
                                        <button type="button" onClick={() => recordWithoutOrder(i)} className="mt-2 text-xs underline">
                                            {GC_FURNISHED_COPY.requests.choice}
                                        </button>
                                    )}
                                    {gcPreviewBlock}
                                </div>
                            );
                        }

                        // #277 — AN ITEM RECORDED WITH NO ORDER, named as `/prs/new` names one:
                        // the catalog's four levels, then the size, maker and unit the packing
                        // list gives, then how much. Its sentence is the design's 2a, said once
                        // the item is named, and its first half only where no order on the job
                        // holds the item (`noOrderSentence`).
                        // #709 — and on a GC-furnished delivery, material nobody requested from the GC,
                        // named the same way and with no number: one the job did request after all fills
                        // its requests as a picked one would, so its preview is said too.
                        if (modeOf(row) === "noOrder") {
                            const { naming } = sentRows[i];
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
                                        {removeButton}
                                    </div>
                                    {/* #694 — not on a GC-furnished delivery: its item waits for no
                                        office and no order is expected to hold it. */}
                                    {naming.sentence && !gcFurnished && (
                                        <p className="mt-2 text-xs text-amber-700">{naming.sentence}</p>
                                    )}
                                    {gcPreviewBlock}
                                </div>
                            );
                        }

                        const option = optionByMaterial.get(row.materialRecordId) || null;
                        const planned = plansByMaterial.get(row.materialRecordId) || null;
                        const plan = planned?.plan ?? null;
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
                        const chosenPoId = planned?.asked
                            ? planned.asked.elsewhereOrders.find((o) => o.poRecordId === planned.choice)?.poId ?? null
                            : null;
                        const messages =
                            plan && isFirstOfMaterial
                                ? [
                                      ...describePlan(plan, {
                                          unit: option?.unit || "",
                                          poId: usingPo ? poId.trim() : null,
                                          chosenPoId,
                                      }),
                                      // #679 — an order shipping elsewhere, named on the packing
                                      // list or chosen below, in the words the delivery's page says.
                                      ...describeDeliveredElsewhere(plan.elsewhere, chosenAddressId, (id) => addressLabelById.get(id)),
                                  ]
                                : [];
                        // #679 — the question, in the words the action refuses with when it is
                        // sent unanswered.
                        const question =
                            planned?.asked && isFirstOfMaterial
                                ? describePlan(planned.asked, {
                                      label: option ? itemOptionLabel(option) : "",
                                      jobCode: selectedJob?.jobCode ?? "",
                                      addressLabel: addressLabelById.get(chosenAddressId) ?? "",
                                  })[0]
                                : null;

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

                                {/* The fourth state: ordered, but already fully delivered. Not
                                    while the row asks which order (#679): `None of these` is
                                    flagged as nothing. */}
                                {option && option.undelivered === 0 && !planned?.asked && (
                                    <p className="mt-2 text-xs text-amber-700">
                                        Everything ordered from this vendor for this item on this job
                                        is already delivered. Recording it will be flagged as
                                        over-delivered — check the packing list against the order.
                                    </p>
                                )}

                                {/* #679 — nothing to show until the address is picked, since
                                    with no PO named it decides which orders the item fills. */}
                                {planned?.awaitingAddress && isFirstOfMaterial && (
                                    <p className="mt-2 border-t border-zinc-100 pt-2 text-xs text-zinc-500">
                                        {ALLOCATION_COPY.preview.noAddress}
                                    </p>
                                )}

                                {/* #679 — NO ORDER SHIPS IT HERE, OR NONE HERE IS WAITING FOR IT:
                                    the recorder chooses which order shipping elsewhere it belongs
                                    to, each with what it still awaits and where it ships — the
                                    office link's note — or none, recorded as #277 records an item
                                    with no order. */}
                                {question && (
                                    <div className="mt-2 border-t border-zinc-100 pt-2 text-xs">
                                        <label htmlFor={`order-${i}`} className="block text-amber-700">
                                            {question.text}
                                        </label>
                                        <select
                                            id={`order-${i}`}
                                            value={planned.choice}
                                            onChange={(e) => updateRow(i, "orderChoice", e.target.value)}
                                            className={inputClass}
                                        >
                                            <option value="">{LINK_COPY.unchosen}</option>
                                            {planned.asked.elsewhereOrders.map((o) => (
                                                <option key={o.poRecordId} value={o.poRecordId}>
                                                    {o.poId}
                                                    {" — "}
                                                    {LINK_COPY.optionNote({
                                                        undelivered: o.undelivered,
                                                        unit: option?.unit || "",
                                                        addressLabel: addressLabelById.get(o.addressRecordId) ?? null,
                                                    })}
                                                </option>
                                            ))}
                                            <option value={NONE}>{ALLOCATION_COPY.preview.noneOfThese}</option>
                                        </select>
                                        {planned.choice === NONE && (
                                            <p className="mt-1 text-amber-700">{NO_ORDER_COPY.tail()}</p>
                                        )}
                                    </div>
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

                {gcFurnished && gcOptions.length > 0 && (
                    <p className="mt-2 text-xs text-zinc-500">{GC_FURNISHED_COPY.requests.caveat(gcName, selectedJob?.jobCode ?? "")}</p>
                )}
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
                {/* #679 — `and asks…`: where only an order shipping elsewhere could take an item,
                    the recorder chooses, and the sentence said the app always did. */}
                {/* #694 — a GC-furnished delivery's items belong to no order, so its first
                    sentence is not said there. */}
                <p className="mt-1 text-xs text-zinc-500">
                    {!gcFurnished &&
                        "The app decides which order each item belongs to, and asks when only an order shipping elsewhere could take it. "}
                    Correcting an item or a quantity later means deleting this delivery and entering
                    it again.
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
                {/* #700 — optional, said as `Notes` says it: a delivery is recorded with or
                    without one, and one can be attached later on its edit screen. */}
                <label htmlFor="photoInput" className="block text-sm font-medium">
                    Packing list photo <span className="font-normal text-zinc-500">(optional)</span>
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
