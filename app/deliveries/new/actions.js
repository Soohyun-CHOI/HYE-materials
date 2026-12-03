"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireUser } from "@/lib/authz";
import { withOpsLabel } from "@/lib/airtableOps";
import { base, TABLES } from "@/lib/airtable/client";
import { createDelivery } from "@/lib/airtable/deliveries";
import { createDeliveryItem } from "@/lib/airtable/deliveryItems";
import { getPOById } from "@/lib/airtable/purchaseOrders";
import { getPRByRecordId } from "@/lib/airtable/purchaseRequests";
import { confirmIngestThenDelete } from "@/lib/blobIngest";
import { isOurBlobUrl } from "@/lib/fileSource";
import { getDeliveryCandidates } from "@/lib/deliveryAllocation.server";
import { getAllAddresses } from "@/lib/airtable/addresses";
import { ADDRESS_CHOICE_COPY } from "@/lib/addressChoice";
import { DELIVERY_ADDRESS_COPY } from "@/lib/deliveryAddress";
import { isAddressOnJob } from "@/lib/jobAddresses";
import { getJobByRecordId } from "@/lib/airtable/jobs";
import { describePlan, itemOptionLabel, planDelivery } from "@/lib/deliveryAllocation";
import { canAccessJobDeliveries } from "@/lib/deliveryAccess";
import { closedJobRefusal } from "@/lib/closedJob";
import { NO_ORDER_COPY, linkRefusalText, noOrderItemLack } from "@/lib/deliveryLink";
import { GC_FURNISHED_COPY, chosenGc } from "@/lib/gcRequest";
import { gcFurnishedItems } from "@/lib/gcRequest.server";
import { CATEGORY_PICKER_COPY } from "@/lib/materialCategory";
import { materialIdentityKey } from "@/lib/materialIdentity";
import { materialsNamedInCatalog } from "@/lib/materialIdentity.server";

/** What a quantity that is not a positive number is told, for either kind of item. */
const QTY_MISSING = "Every item needs how much was delivered.";

/** #679 — a row's `orderChoice` for `None of these`: recorded with no order, as the form sends it. */
const NONE = "none";

/**
 * #679 — one material on two rows that answer which order differently. The form keeps a material
 * off two rows, so only a direct call reaches it, and summing them would plan one quantity two ways.
 */
const CHOICE_CONFLICT = "One item is on two rows with different orders chosen. Put it on one row.";

/**
 * The item's printed name, for a refusal that has to say which item it means.
 * Any ordered item for the material will do — they all carry the same frozen copies —
 * and a material with no ordered item at all is named only by its record id, which is
 * no use in a message, so it falls back to the generic wording (#165).
 */
function itemLabelFor(orderedItems, materialRecordId) {
    const match = (orderedItems || []).find((item) => item.materialRecordId === materialRecordId);
    return match ? itemOptionLabel(match) : "";
}

/**
 * Record one delivery: a Delivery header plus one Delivery Item per allocated PO
 * ordered item, and one more for any quantity no order could absorb — and since #277
 * one per material recorded with no order, which names no ordered item at all.
 *
 * A GC-FURNISHED DELIVERY (#694) is the last kind alone: no vendor, no PO, nothing planned —
 * so the job's orders are not read. It names one of the job's GCs (#699), and since #709 each
 * item is a material requested from that GC on the job or one named through the catalog as
 * material nobody requested; the GC's number is copied off the requests, never typed
 * (`lib/gcRequest.server.js:gcFurnishedItems`). Its quantity is stock at the address as any
 * delivery's is, and it fills the job's requests to the same GC made by the day it was
 * received, which are read off the deliveries rather than written here (`lib/gcRequest.js`).
 *
 * THE PHOTO IS OPTIONAL SINCE #700. A url, when one comes, is still held to our own Blob
 * store before anything is written.
 *
 * THE ALLOCATION IS RE-RUN HERE FROM A FRESH READ. The form draws a preview with
 * the same planDelivery, but a Server Action is directly callable and a PO can be
 * withdrawn, or another delivery recorded against the same ordered item, while the form
 * sits open. The client's plan is display only and is never trusted — the same
 * posture as the invoice form's PO detection, which advises while
 * createInvoiceAction re-checks.
 *
 * requireUser() settles only "is this an active session"; the real authorization
 * is the per-record Job comparison below, through the one shared predicate in
 * lib/deliveryAccess.js. No lib/authz.js role helper fits that axis — same shape
 * as withdrawPOAction (#138) — which is why this export is listed as a
 * requireUser exemption in scripts/tests/offline/authz-structure.mjs.
 */
export async function createDeliveryAction(prevState, formData) {
    // #231 — LABELED HERE, BECAUSE THAT ISSUE'S COMPUTED PAIRING ADDED A READ to a
    // write path that used to read only what it was about to record. #640 took the
    // pairing and its read away; the label stays, because an unlabeled action has no
    // before and after — which is what #217 found by labeling the signing chain and
    // discovering that 14 of its operations were not data.
    return withOpsLabel("createDeliveryAction", async () => {
        const user = await requireUser();

        const jobRecordId = formData.get("jobRecordId");
        const gcFurnished = formData.get("gcFurnished") === "1";
        // #699 — which of the job's GCs; none sent where the job has one, which `chosenGc` names.
        const gcRecordIdSent = String(formData.get("gcRecordId") ?? "");
        const vendorRecordId = formData.get("vendorRecordId");
        // One packing list usually lists several items, so the form submits an array
        // the way the invoice form does — [{ materialRecordId, qty }], and since #277
        // [{ noOrder: true, categoryCode, size, maker, unit, qty }] for an item recorded
        // with no order, named through the catalog as `/prs/new` names one.
        const submittedItems = JSON.parse(formData.get("itemsJson") || "[]");
        const receivedDate = formData.get("receivedDate");
        const notes = formData.get("notes") || "";
        const poIdTyped = (formData.get("poId") || "").trim();
        const deliveryAddressId = formData.get("deliveryAddressId") || "";
        const fileUrl = formData.get("packingListUrl");
        const fileName = formData.get("packingListFilename");

        if (!jobRecordId) return { error: "Select a job." };
        // Before anything else that could reveal what exists on a job the caller has
        // no business seeing.
        if (!canAccessJobDeliveries(user, jobRecordId)) {
            return { error: "You can only record deliveries on a job you are assigned to." };
        }
        // #694 — material the GC furnishes comes from no vendor of ours and on no order. The form
        // sends neither on such a delivery, so either here is a call it did not make.
        if (gcFurnished) {
            if (vendorRecordId || poIdTyped) return { error: GC_FURNISHED_COPY.refusals["vendor-or-order"] };
        } else if (!vendorRecordId) {
            return { error: "Select the vendor who delivered." };
        }
        if (!receivedDate) return { error: "Received Date is required." };
        // #387 — REQUIRED, AND THIS ACTION RE-DERIVES NOTHING. What arrives is an
        // address id; what is owed is a refusal when it is missing and a check that
        // it names a real row — `createPRAction`'s posture (#385), and for the same
        // reason: re-computing the default here would record where the ORDERS say
        // the material should have gone rather than where the recorder said it
        // arrived, which is the distinction this field exists to draw. The two
        // refusals are `ADDRESS_CHOICE_COPY`'s own, because one fact gets one
        // sentence however many forms ask the question.
        if (!deliveryAddressId) return { error: ADDRESS_CHOICE_COPY.required };
        if (submittedItems.length === 0) return { error: "Add at least one item." };

        for (const row of submittedItems) {
            if (gcFurnished) {
                // #709 — a row picks a material requested from the GC, or names one through the
                // catalog below as material nobody requested; no row on an order, and no number.
                if (row.requested) {
                    if (!row.materialRecordId) return { error: "Every item needs to be picked from the list." };
                    const q = Number(row.qty);
                    if (!Number.isFinite(q) || q <= 0) return { error: QTY_MISSING };
                    continue;
                }
                if (!row.noOrder) return { error: GC_FURNISHED_COPY.refusals["not-requested"] };
            }
            if (row.noOrder) {
                const lack = noOrderItemLack(row);
                if (lack === "category") return { error: CATEGORY_PICKER_COPY.incomplete.text };
                if (lack === "unit") return { error: NO_ORDER_COPY.unitRequired };
                if (lack === "qty") return { error: QTY_MISSING };
                continue;
            }
            if (!row.materialRecordId) return { error: "Every item needs to be picked from the list." };
            const q = Number(row.qty);
            if (!Number.isFinite(q) || q <= 0) return { error: QTY_MISSING };
        }

        // TWO ROWS OF ONE MATERIAL ARE SUMMED, not planned twice. Allocation runs
        // against a single snapshot of the candidate ordered items, so planning the same
        // material twice would let both plans claim the same undelivered quantity and
        // double-allocate. Summing first is also what the recorder meant: two pallets
        // of the same item on one packing list is one delivery of their total.
        //
        // #277 — TWO ITEMS RECORDED WITH NO ORDER ARE SUMMED ON THEIR IDENTITY, for the
        // same reason a material is one row, and an item recorded with no order stays
        // apart from one recorded against an order even where the material is the same:
        // the recorder chose which each was. `entryOrder` keeps the order the recorder
        // listed them in across both kinds, so `Delivery Item ID` order is entry order.
        //
        // #679 — A ROW'S CHOICE OF ORDER TRAVELS WITH ITS MATERIAL: an order's record id where the
        // recorder chose one shipping elsewhere, `none` for `None of these`, "" otherwise. Two rows
        // of one material choosing differently are refused rather than summed one way.
        //
        // #709 — A GC-FURNISHED DELIVERY'S ROWS ARE SUMMED BY `gcFurnishedItems`, per material once
        // each is found, so none of them is grouped here.
        const wantedByMaterial = new Map();
        const noOrderByKey = new Map();
        const entryOrder = [];
        for (const row of gcFurnished ? [] : submittedItems) {
            if (row.noOrder) {
                const key = materialIdentityKey(row);
                if (!noOrderByKey.has(key)) {
                    noOrderByKey.set(key, { row, qty: 0 });
                    entryOrder.push({ noOrderKey: key });
                }
                noOrderByKey.get(key).qty += Number(row.qty);
                continue;
            }
            const orderChoice = typeof row.orderChoice === "string" ? row.orderChoice : "";
            const prev = wantedByMaterial.get(row.materialRecordId);
            if (!prev) entryOrder.push({ materialRecordId: row.materialRecordId });
            else if (prev.orderChoice !== orderChoice) return { error: CHOICE_CONFLICT };
            wantedByMaterial.set(row.materialRecordId, { qty: (prev?.qty || 0) + Number(row.qty), orderChoice });
        }

        // #700 — OPTIONAL. It was required, like the invoice file, as the evidence a delivery
        // happened; material can come with no packing list, or before anyone can photograph it,
        // and a delivery is recorded either way — one can be attached later on its edit screen.
        // Issue #438 — a url that does come is the photo this form uploaded, a url on our Blob
        // store, and nothing else: Airtable fetches and keeps whatever an attachment url points
        // at. Before the PO read and the create, so a call turned away writes nothing; the reader
        // is told what they can act on, in the sentence a missing photo got until #700, and the
        // real reason is logged — createDirectPurchaseAction's shape.
        if (fileUrl && !isOurBlobUrl(fileUrl)) {
            console.error("createDeliveryAction refused a packing list url that is not on our Blob store");
            return { error: "Attach a photo of the packing list." };
        }

        // A typed PO ID has to resolve, has to belong to this job, and has to be that
        // vendor's. A wrong one is a mistyped or mistaken reference, and guessing
        // would be worse than refusing. The refusal never confirms that a PO exists
        // outside the caller's scope — same posture as the PR/PO detail pages.
        let po = null;
        if (poIdTyped) {
            po = await getPOById(poIdTyped);
            const pr = po?.pr?.[0] ? await getPRByRecordId(po.pr[0]) : null;
            const poJobRecordId = pr?.job?.[0] ?? null;
            if (!po || poJobRecordId !== jobRecordId || po.vendor?.[0] !== vendorRecordId) {
                return {
                    error: `No purchase order ${poIdTyped} on this job for this vendor. Check the number on the packing list.`,
                };
            }
        }

        // Re-read this ONE job's ordered items. The form was handed every accessible
        // job's ordered items at once; the action needs only the submitted one, and
        // reading it fresh is the point — a PO can be withdrawn, or another delivery
        // recorded against the same ordered item, while the form sits open.
        const job = await getJobByRecordId(jobRecordId).catch(() => null);
        if (!job) return { error: "That job no longer exists." };
        // #488 — a closed job takes no new delivery, by the rule the page offered its
        // jobs by: the job may have closed while the form sat open. Read off the row this
        // action reads anyway, so it costs nothing.
        const closed = closedJobRefusal(job);
        if (closed) return { error: closed };
        // #699 — one of the job's GCs, read off the row this action reads anyway: a job linked to one
        // names it, one linked to none takes no GC-furnished delivery.
        let gcRecordId = null;
        if (gcFurnished) {
            const gc = chosenGc({ jobGcIds: job.gcs, gcRecordId: gcRecordIdSent || null });
            if (gc.refusal) {
                const refusal = GC_FURNISHED_COPY.refusals[gc.refusal];
                return { error: typeof refusal === "function" ? refusal(job.jobCode) : refusal };
            }
            gcRecordId = gc.gcRecordId;
        }
        // #694 — a GC-furnished delivery plans nothing, so it reads no order and no vendor.
        const candidates = gcFurnished ? null : await getDeliveryCandidates([job]);
        // #277 — the vendor is any vendor now, picked from the whole table rather than from
        // the job's orders, so it has to name one: the same read hands every vendor's name.
        if (candidates && !candidates.vendorNameById.has(vendorRecordId)) return { error: "Select the vendor who delivered." };

        // #387 — the id has to name a row, checked against the same whole-table read
        // the form's picker was built from. #680 — and the row has to be one of the
        // job's addresses, since the job's stock is counted where a delivery stands;
        // the same read answers it, so it costs nothing. Both are unreachable from the
        // screen, and a Server Action is directly callable, which is the whole of why
        // they are here.
        const addresses = await getAllAddresses();
        if (!addresses.some((a) => a.id === deliveryAddressId)) {
            return { error: ADDRESS_CHOICE_COPY.unknown };
        }
        if (!isAddressOnJob(job, addresses, deliveryAddressId)) {
            return { error: DELIVERY_ADDRESS_COPY.offJob };
        }

        // ONE PLAN PER MATERIAL, each against the same snapshot. Different materials
        // never compete for the same ordered item, so planning them independently is
        // correct; the same material appearing twice was already summed above, which
        // is what makes that true.
        //
        // #679 — AND AT THE ADDRESS THE RECORDER GAVE, the form's own plan: with no order named,
        // only the orders shipping there or recording no address are filled. A row answering
        // `None of these` is recorded with no order and not planned; one naming an order is
        // planned against that order alone, as the packing list's PO is. WITH A PACKING LIST PO
        // THE DOCUMENT DECIDES and a choice is not read — the form asks none then.
        const plans = new Map();
        const noneByMaterial = new Map();
        for (const [material, { qty, orderChoice }] of wantedByMaterial) {
            const label = itemLabelFor(candidates.orderedItems, material);
            if (!po && orderChoice === NONE) {
                // Its frozen copies are any ordered item's of the material, as a planned row's are;
                // a material no order on the job holds was never offered.
                const orderedItem = candidates.orderedItems.find((item) => item.materialRecordId === material);
                if (!orderedItem) return { error: "Every item needs to be picked from the list." };
                noneByMaterial.set(material, { orderedItem, qty });
                continue;
            }
            const chosenPoRecordId = !po && orderChoice ? orderChoice : null;
            const plan = planDelivery({
                orderedItems: candidates.orderedItems,
                vendorRecordId,
                materialRecordId: material,
                // Still `poRecordId` here, and deliberately (#181): planDelivery's
                // parameter is "narrow the candidates to this order", not a copy of
                // `Deliveries."Packing List PO"`. The value comes from the packing list,
                // or since #679 from the order a recorder chose for this item.
                poRecordId: po?.id ?? chosenPoRecordId,
                addressRecordId: deliveryAddressId,
                qty,
            });
            // Issue #165 — a blocked plan has no ordered item to attach anything to,
            // and every row must name one, so nothing is recorded and the reason is
            // shown. The reachable case is a packing list naming a PO that does not
            // carry the item picked: the dropdown is narrowed by vendor, not by the
            // typed PO. Overriding the document would be worse than asking for a
            // correction.
            //
            // #679 — an order the recorder chose that no longer holds the item is refused in the
            // office link's words for the same fact (#277); an item sent with no answer where its
            // orders ship elsewhere is refused with the question the form asks.
            if (plan.blocked) {
                if (chosenPoRecordId) {
                    const chosen = candidates.orderedItems.find((item) => item.poRecordId === chosenPoRecordId);
                    return { error: linkRefusalText("not-on-order", { poId: chosen?.poId ?? null, label }) };
                }
                const addressLabel = addresses.find((a) => a.id === deliveryAddressId)?.addressLabel ?? "";
                return {
                    error: describePlan(plan, { poId: poIdTyped || null, label, jobCode: job.jobCode, addressLabel })[0].text,
                };
            }
            if (plan.rows.length === 0) {
                // planDelivery only returns no rows for a non-positive quantity, which
                // is already refused above. Guarding anyway rather than creating a
                // header with no delivery items, which nothing downstream expects.
                return { error: "Nothing to record — check the quantities." };
            }
            plans.set(material, plan);
        }

        // #277 — EACH ITEM RECORDED WITH NO ORDER IS RESOLVED TO A MATERIAL BEFORE ANYTHING IS
        // CREATED: its category off the catalog by leaf code, one query for every code, and the
        // material found or made by its identity with `upsertMaterial`, which is what a
        // generated order does with the same item — so a later order for it names the same
        // material, and the office's link finds it (`lib/deliveryLink.js`). Made before the
        // delivery, so a refusal here writes no delivery; a material made for a delivery that
        // then fails stays, as an identity row does (`lib/materialsCache.js`). The frozen
        // copies are the category's item name and the size, maker and unit as the material
        // stores them. #694 — the sequence is `lib/materialIdentity.server.js`'s, the one a
        // request to GC names its material by too.
        //
        // #709 — A GC-FURNISHED DELIVERY'S ITEMS ARE FOUND BY `gcFurnishedItems`: a row picked from
        // the requests to GC by the material it names, refused unless the job requested it from the
        // GC; one named through the catalog by the same sequence as above; and each carrying the
        // GC's number its requests carry, or none. In the order entered, one per material.
        const noOrderEntries = new Map();
        let gcItems = [];
        if (gcFurnished) {
            const found = await gcFurnishedItems({
                job,
                gcRecordId,
                rows: submittedItems.map((row) =>
                    row.requested
                        ? { requested: true, materialRecordId: row.materialRecordId, qty: row.qty }
                        : { categoryCode: row.categoryCode, size: row.size, maker: row.maker, unit: row.unit, qty: row.qty }
                ),
            });
            if (found.refusal === "no-category") return { error: CATEGORY_PICKER_COPY.incomplete.text };
            if (found.refusal) return { error: GC_FURNISHED_COPY.refusals[found.refusal] };
            gcItems = found.items;
        } else if (noOrderByKey.size > 0) {
            const named = await materialsNamedInCatalog([...noOrderByKey.values()].map(({ row }) => row));
            if (named.missing !== undefined) return { error: CATEGORY_PICKER_COPY.incomplete.text };
            for (const [key, { qty }] of noOrderByKey) noOrderEntries.set(key, { ...named.materials.get(key), qty });
        }

        let delivery;
        const createdItemIds = [];

        try {
            delivery = await createDelivery({
                jobRecordId,
                vendorRecordId,
                // The PO the packing list named, recorded even when allocation could
                // attribute nothing to it: it is a fact about the document.
                packingListPORecordId: po?.id ?? null,
                // #387 — where it actually arrived, as the recorder left it. The
                // form defaulted this from the orders the plan attaches to; what is
                // stored is what they submitted.
                deliveryAddressRecordId: deliveryAddressId,
                receivedDate,
                recordedByUserId: user.id,
                notes,
                // #700 — none when none was attached.
                file: fileUrl ? [{ url: fileUrl, filename: fileName || undefined }] : [],
                gcRecordId,
            });

            // #709 — a GC-furnished delivery's items, one per material in the order entered: no
            // ordered item, nothing allocated and nothing over-delivered — the requests they fill
            // are read off the deliveries.
            for (const gcItem of gcItems) {
                const created = await createDeliveryItem({
                    deliveryRecordId: delivery.id,
                    deliveryId: delivery.deliveryId,
                    poItemRecordId: null,
                    ...gcItem,
                    overDelivered: false,
                });
                createdItemIds.push(created.id);
            }

            // Items in the order they were entered, and each item's slices in
            // allocation order, so `Delivery Item ID` order is the order a reader
            // expects — which is what lets groupRowsByItem present them by entry.
            for (const entry of entryOrder) {
                if (entry.noOrderKey) {
                    // #277 — no ordered item, so nothing is allocated and nothing is
                    // over-delivered: the office links it to an order later.
                    const noOrder = noOrderEntries.get(entry.noOrderKey);
                    const created = await createDeliveryItem({
                        deliveryRecordId: delivery.id,
                        deliveryId: delivery.deliveryId,
                        poItemRecordId: null,
                        ...noOrder,
                        overDelivered: false,
                    });
                    createdItemIds.push(created.id);
                    continue;
                }
                const materialRecordId = entry.materialRecordId;
                // #679 — `None of these`: #277's item with no order, its material the one picked.
                const none = noneByMaterial.get(materialRecordId);
                if (none) {
                    const created = await createDeliveryItem({
                        deliveryRecordId: delivery.id,
                        deliveryId: delivery.deliveryId,
                        poItemRecordId: null,
                        materialRecordId,
                        itemName: none.orderedItem.itemName ?? "",
                        size: none.orderedItem.size ?? "",
                        maker: none.orderedItem.maker ?? "",
                        unit: none.orderedItem.unit ?? "",
                        qty: none.qty,
                        overDelivered: false,
                    });
                    createdItemIds.push(created.id);
                    continue;
                }
                const plan = plans.get(materialRecordId);
                for (const row of plan.rows) {
                    // Issue #165 — every row names an ordered item, including the
                    // over-delivery one, so the frozen reference copies always come
                    // from the ordered item itself. The old
                    // fallback-to-any-narrowed-item is gone with the unattached row it
                    // existed for; a plan that could not attach is blocked above
                    // rather than written with a null link.
                    const created = await createDeliveryItem({
                        deliveryRecordId: delivery.id,
                        deliveryId: delivery.deliveryId,
                        poItemRecordId: row.orderedItem.id,
                        materialRecordId,
                        itemName: row.orderedItem.itemName ?? "",
                        size: row.orderedItem.size ?? "",
                        maker: row.orderedItem.maker ?? "",
                        unit: row.orderedItem.unit ?? "",
                        qty: row.qty,
                        overDelivered: row.over,
                    });
                    createdItemIds.push(created.id);
                }
            }

            // #210 WROTE THE PAIRING HERE, LAST AND INSIDE THE ROLLBACK, and #231 made it
            // every invoice this delivery's ordered items placed on it. Both went with the
            // link (#640): a delivery meets an invoice only through the ordered items both
            // name, so recording one writes nothing on any invoice.
        } catch (err) {
            // Same create-then-delete rollback as the invoice path: Airtable has no
            // cross-table transactions, so a failure partway would otherwise leave a
            // half-recorded delivery. Reverse creation order.
            if (delivery) {
                await Promise.allSettled(
                    createdItemIds.map((id) => base(TABLES.DELIVERY_ITEMS).destroy([id]))
                );
                await base(TABLES.DELIVERIES).destroy([delivery.id]).catch(() => {});
            }
            console.error("createDeliveryAction failed, rolled back", err);
            return { error: "Something went wrong recording this delivery. Please try again." };
        }

        // Issue #140 — every write succeeded, so the uploaded object has served its
        // purpose: Airtable holds the photo now. Deliberately OUTSIDE the try above,
        // because a rollback must leave the object alive for the retry to re-submit
        // the same url from the still-open form. Scheduled with after() rather than
        // awaited so the recorder is not held for ~1s of polling, and so the cleanup
        // does not depend on sitting above the redirect() below.
        // #700 — and only when a photo came: a delivery recorded without one uploaded nothing.
        if (fileUrl) {
            after(() =>
                confirmIngestThenDelete([
                    {
                        table: TABLES.DELIVERIES,
                        recordId: delivery.id,
                        field: "Packing List File",
                        blobUrl: fileUrl,
                        attachmentId: delivery.packingListFile?.[0]?.id,
                        label: `packing list ${delivery.deliveryId}`,
                    },
                ])
            );
        }

        redirect(`/deliveries/${encodeURIComponent(delivery.deliveryId)}`);
    });
}
