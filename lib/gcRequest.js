// A job's requests to GC (#693): what each asked for, what was canceled and received of it and what
// is left, what the job counts as ordered from them, who records and cancels — and every word. And
// the GC-furnished delivery that fills them (#694): whether a delivery is one, what it holds of each
// material, and every word it says.
//
// WHAT A REQUEST TO GC IS. Material the GC furnishes under the contract is not bought: the site asks
// the GC for it on the GC's own site. Nothing here sends anything — the app RECORDS a request already
// made elsewhere, which is why the act is `Record a request to GC` — so the material counts as ordered
// on the job beside what its orders hold. It touches no request, order, invoice or price; only the
// inventory reads it.
//
// ROWS OF `GC Request Log`, NEVER EDITED. A `Requested` row is the request — the material, how much,
// the day the GC was asked, the GC's own number for it and a note — and a `Canceled` row takes back
// what it has not yet received, naming it. `Qty` is each row's change to what is requested, so a
// request's own figure is its quantity less its cancels. A request recorded wrong is canceled and
// recorded again. Why a table of its own and not `Material Log` is `docs/notes/materials.md`'s.
//
// WHAT A REQUEST HAS RECEIVED IS COMPUTED, NEVER STORED, and it is the GC-furnished deliveries'
// (#694): delivery by delivery in the order they were received, each fills the job's requests for
// its material that the GC was asked for ON OR BEFORE THE DAY IT WAS RECEIVED (#709), oldest first —
// by the day the GC was asked, then by the order they were recorded — `fillOldestFirst`, the one
// rule a quantity is poured by (#640). Real days and not the instants the rows were recorded,
// Soo's rule: a delivery is often recorded days after it came, and a request recorded in between
// was not what it came for. What it has left over fills no request, then or later — stock beyond
// the requests or sent before the GC was asked — and a request recorded for material already
// delivered is canceled. What is left to receive is what is requested less what was canceled and
// received, and a cancel may take only that. A delivery deleted leaves the fill with it, so what
// its requests received falls again with no write.
//
// A GC-FURNISHED DELIVERY (#694) IS MATERIAL THE GC FURNISHES, DELIVERED: it names no vendor and no
// order, and every item on it is one with no order that nobody waits on — the office links none
// (`lib/deliveryLink.js`), no invoice charges it and no price comes of it. Its quantity is stock at
// its address as any delivery's is, and it fills the job's requests whether there are any or not: a
// material the job never requested, or more than it requested, is simply stock. `deliveryGc` and
// `isGcFurnished` are the one reading of the fact; no other module reads the field
// `lib/airtable/deliveries.js` maps it from, so its shape can change in those two places alone
// (`offline/gc-furnished.mjs`).
//
// A JOB WORKS UNDER ONE GC OR SEVERAL (#699), and a request and a GC-furnished delivery each name
// one. So what a delivery holds fills only the requests to ITS GC: the fill is keyed on the GC and
// the material together (`gcMaterialKey`), and a request's cancel limit — what it has not yet
// received — follows from that with nothing else changed. A request recorded before #699 names no
// GC, and no delivery fills it; on the test base every one was given `Test GC`
// (`scripts/import/ran/fill_test_gc_699.mjs`), and the live base held none.
//
// A REQUEST CANCELED WHOLE COUNTS FOR NOTHING, AS A WITHDRAWN ORDER DOES. What a job has requested of
// a material is the sum of what each request still asks for, and a request canceled down to 0 adds
// none — so a material whose every request was canceled is not on the job's list unless something
// else names it, exactly as one whose every order was withdrawn. Its rows stay where they were.
//
// WHO: `canAccessJobInventory` (#675) — an Admin on every job, a site manager on a job they are
// assigned to — for recording and for canceling alike. A CLOSED JOB TAKES NO NEW REQUEST AND STILL
// CANCELS ONE: recording brings new material to the job, which a closed job is offered nowhere for
// (`lib/closedJob.js`, as a purchase request and a delivery); a cancel takes back what will not come,
// which is what closing a job wants done, as #677's cancel of a send is.
//
// PURE AND OFFLINE-SAFE: every import spells its extension, nothing here reaches the base, and the
// forms, the pages and the offline tier import it alike.

import { CLOSED_JOB_COPY } from "./closedJob.js";
import { fillOldestFirst } from "./deliveryStatus.js";
import { GC_MATERIAL_CODE_COPY, gcMaterialCodeKey } from "./gcMaterialCode.js";
import { inventoryPath, qtyText } from "./materialStock.js";

/** `GC Request Log."Event"`'s choices, the base's words. */
export const GC_REQUEST_EVENTS = Object.freeze({
    REQUESTED: "Requested",
    CANCELED: "Canceled",
});

/** Every word a request to GC says, on the job's list, its own page and a material's page. */
export const GC_REQUEST_COPY = Object.freeze({
    /** The link on the job's list, and the page's heading — Soo's words: the app records, it sends nothing. */
    open: "Record a request to GC",
    lead: (jobCode) =>
        `Material the GC furnishes is requested on the GC's own site. Record the request here and it counts as ordered on ${jobCode}.`,
    fields: Object.freeze({
        size: "Size",
        maker: "Maker",
        unit: "Unit",
        unitPlaceholder: "Pick a unit",
        qty: "Quantity requested",
        date: "Date requested",
        code: "GC request #",
        notes: "Notes",
        optional: "(optional)",
    }),
    submit: "Record request",
    busy: "Recording…",
    /** The page, in place of the form, on a job closed since its list offered the link. */
    closedJob: (jobCode) => `${jobCode} is closed, so no request to GC can be recorded on it.`,
    /** The page, in place of the form, on a job the office has linked no GC to (#699). */
    noGc: (jobCode) => `${jobCode} has no GC linked yet, so no request to GC can be recorded on it. ${GC_COPY.askOffice}`,
    refusals: Object.freeze({
        "no-category": "Pick the material's category, all four levels.",
        "no-unit": "Pick the material's unit.",
        "not-a-quantity": "Enter how much was requested, as a whole number above 0.",
        "no-date": "Enter the date the GC was asked.",
        "future-date": "The date requested can't be later than today.",
        "no-code": "Enter the GC material #. Nothing was recorded.",
        "no-gc": (jobCode) => `${jobCode} has no GC linked yet. ${GC_COPY.askOffice} Nothing was recorded.`,
        "pick-gc": "Pick the GC the request is to.",
        /** #725 — a GC material # standing for several materials, and none of them picked. */
        "pick-material": "Pick the material this GC material # is for.",
        "not-the-jobs-gc": "That GC is not one of this job's. Nothing was recorded.",
        closed: (jobCode) => `${CLOSED_JOB_COPY.refusal(jobCode)} Nothing was recorded.`,
        "not-allowed": "You can't record requests to GC on this job. Nothing was recorded.",
        failed: "Something went wrong recording this request. Nothing was recorded — please try again.",
    }),
    /** A material's page: what is ordered, and how much of it is requested from GC. */
    ordered: (total, unit) => `Ordered ${qtyText(total, unit)}`,
    orderedSplit: (po, gc) => `PO ${po} + requested from GC ${gc}`,
    /** A material's page: the requests with something left to receive. */
    heading: "Requests to GC",
    /** A request's line: the day, the GC it is to and its number for the material (#699), the GC's number for the request, who. */
    requested: ({ requestedDate, gcName, gcMaterialCode, gcRequestCode }, recordedBy) =>
        [
            `Requested ${requestedDate}`,
            gcName || null,
            gcMaterialCode ? GC_MATERIAL_CODE_COPY.mark(gcMaterialCode) : null,
            gcRequestCode ? `GC request #${gcRequestCode}` : null,
            recordedBy,
        ]
            .filter(Boolean)
            .join(" · "),
    figures: ({ qty, canceled, received, remaining }, unit) =>
        [
            `${qtyText(qty, unit)} requested`,
            canceled > 0 ? `${qtyText(canceled, unit)} canceled` : null,
            `${qtyText(received, unit)} received`,
            `${qtyText(remaining, unit)} not yet received`,
        ]
            .filter(Boolean)
            .join(" · "),
    cancel: Object.freeze({
        qty: "Quantity to cancel",
        submit: "Cancel request",
        busy: "Canceling…",
        refusals: Object.freeze({
            "not-a-quantity": "Enter how much to cancel, as a whole number above 0.",
            "nothing-left": "Nothing of this request is left to cancel. Nothing was canceled.",
            "more-than-remaining": (remaining, unit) => `Only ${qtyText(remaining, unit)} of this request is not yet received. Nothing was canceled.`,
            "request-gone": "This request is no longer on record. Nothing was canceled.",
            raced: "Some of this request was canceled at the same moment. Nothing was canceled — what is left is shown above.",
            "not-allowed": "You can't cancel requests to GC on this job. Nothing was canceled.",
            failed: "Something went wrong canceling this request. Nothing was canceled — please try again.",
        }),
    }),
    /** A material's activity: the request's own row, and a cancel naming the day the GC was asked. */
    activity: Object.freeze({
        requested: (qty, unit, { gcName, gcMaterialCode, gcRequestCode } = {}) =>
            [
                `Recorded a request to GC for ${qtyText(qty, unit)}`,
                gcName || null,
                gcMaterialCode ? GC_MATERIAL_CODE_COPY.mark(gcMaterialCode) : null,
                gcRequestCode ? `GC request #${gcRequestCode}` : null,
            ]
                .filter(Boolean)
                .join(" · "),
        canceled: (qty, unit, requestedDate) => `Canceled ${qtyText(qty, unit)} of a request to GC${requestedDate ? `, requested ${requestedDate}` : ""}`,
    }),
});

/** Every word a GC-furnished delivery says (#694), on the delivery form, the delivery's own screens and the list. */
export const GC_FURNISHED_COPY = Object.freeze({
    /**
     * The form's choice and the list's filter. Where a vendor's name stands — the list's `Vendor` column and the
     * delivery's `Vendor` line — the GC's own name stands, gray, since #699.
     */
    mark: "GC-furnished",
    /** Under the form's choice. */
    hint: (jobCode) =>
        `Material a GC furnishes under the contract: no vendor and no order. It goes into stock where it was delivered and fills ${jobCode}'s requests to the same GC made by its received date, oldest first.`,
    /** Under the form's choice, held, on a job the office has linked no GC to (#699). */
    noGc: (jobCode) => `${jobCode} has no GC linked yet. ${GC_COPY.askOffice}`,
    /** A material's activity, after a GC-furnished delivery's words. */
    furnishedBy: (gcName) => (gcName ? `GC-furnished by ${gcName}` : "GC-furnished"),
    /**
     * The rows (#709): each picks a material requested from the GC and not yet received in full, or is
     * named through the catalog as material nobody requested. `A bare request is a purchase request's`
     * (`docs/notes/naming.md`), so every sentence here says `request to GC` or `requested from GC`.
     */
    requests: Object.freeze({
        loading: "Loading the requests to GC…",
        failed: "The requests to GC could not be read. Reload the page to try again.",
        /** Where nothing requested from the GC is waiting: every row is named through the catalog. */
        none: (gcName, jobCode) => `Nothing requested from ${gcName} on ${jobCode} is waiting to be received. Each item is recorded without a request to GC.`,
        placeholder: "Select a requested item…",
        /** The row's list, held, on a job with several GCs until one is picked. */
        pickGc: "Pick a GC first…",
        /** An option: the material, the GC's number for it as its requests carry it, and what they still wait for. */
        option: ({ label, gcMaterialCode, remaining, unit }) =>
            `${label}${gcMaterialCode ? ` · ${GC_MATERIAL_CODE_COPY.mark(gcMaterialCode)}` : ""} — ${qtyText(remaining, unit)} not yet received`,
        /** The control turning a row into one named through the catalog, as `Record without an order` does. */
        choice: "Record without a request to GC",
        /** Under the rows, how the list was built. */
        caveat: (gcName, jobCode) =>
            `This list holds what was requested from ${gcName} on ${jobCode} and is not yet received in full. Material nobody requested is recorded without a request to GC.`,
        /** A request the row fills, in the preview. */
        fills: ({ requestedDate, gcRequestCode }) => [`Requested ${requestedDate}`, gcRequestCode ? `GC request #${gcRequestCode}` : null].filter(Boolean).join(" · "),
        /** What the row leaves beyond the requests, in the preview. */
        beyondLabel: "Without a request to GC",
        beyond: (qty, unit) => `${qtyText(qty, unit)} is more than was requested from GC by the received date, so it goes into stock without a request to GC.`,
        /** Under `beyond`, where a request left open was made after the received date. */
        later: "A request to GC made after the received date is not filled by this delivery.",
    }),
    /** What `createDeliveryAction` refuses — the first two calls the form does not make. */
    refusals: Object.freeze({
        "vendor-or-order": "A GC-furnished delivery names no vendor and no PO. Nothing was recorded.",
        "not-requested": "An item picked from the requests to GC was not requested from this GC on this job. Nothing was recorded.",
        "no-gc": (jobCode) => `${jobCode} has no GC linked yet. ${GC_COPY.askOffice} Nothing was recorded.`,
        "pick-gc": "Pick the GC that furnished the delivery.",
        "not-the-jobs-gc": "That GC is not one of this job's. Nothing was recorded.",
    }),
});

/** What a form says of a job's GCs (#699): the picker, and where a job has none. */
export const GC_COPY = Object.freeze({
    label: "GC",
    placeholder: "Pick a GC",
    /** Who links a job's GCs: the office, in Airtable, until the job's page does it. */
    askOffice: "Ask the office to link the job's GC.",
});

/**
 * Which of a job's GCs a recording names (#699): `{ gcRecordId }`, or `{ refusal }` — `no-gc` for a job
 * linked to none, `pick-gc` for one linked to several with none chosen, `not-the-jobs-gc` for a GC not
 * among the job's. A job linked to one names it without asking. `jobGcIds` is the job's `GCs`, read
 * fresh by the writer.
 */
export function chosenGc({ jobGcIds, gcRecordId }) {
    const ids = jobGcIds ?? [];
    if (ids.length === 0) return { refusal: "no-gc" };
    if (!gcRecordId) return ids.length === 1 ? { gcRecordId: ids[0] } : { refusal: "pick-gc" };
    return ids.includes(gcRecordId) ? { gcRecordId } : { refusal: "not-the-jobs-gc" };
}

/** A job's GCs as a form offers them, `{ id, gcName }` sorted by name, out of the GC rows read for it. */
export function jobGcs(job, gcs) {
    const ids = new Set(job?.gcs ?? []);
    return (gcs ?? [])
        .filter((gc) => ids.has(gc.id))
        .map((gc) => ({ id: gc.id, gcName: gc.gcName }))
        .sort((a, b) => a.gcName.localeCompare(b.gcName, "en"));
}

/**
 * The GC that furnished a delivery (#699), its record id, or null for a vendor's delivery — THE ONE
 * READING OF `Deliveries."GC"`, with `isGcFurnished` over it. `lib/airtable/deliveries.js` maps the
 * field, and every other module asks these, so how the base holds the fact is known in those places.
 */
export function deliveryGc(delivery) {
    return (delivery?.gc ?? [])[0] ?? null;
}

/** Whether a delivery is GC-furnished (#694): it names the GC that furnished it (#699). */
export function isGcFurnished(delivery) {
    return deliveryGc(delivery) !== null;
}

/** What a GC's deliveries fill and its requests ask for are matched on: the GC and the material together. */
export function gcMaterialKey(gcRecordId, materialRecordId) {
    return `${gcRecordId ?? ""}|${materialRecordId ?? ""}`;
}

/**
 * What a job's GC-furnished deliveries hold of each material from each GC, delivery by delivery —
 * `Map(gcMaterialKey → [{ id, deliveryId, receivedDate, qty }])`, one entry per delivery, its items of
 * the material summed — out of the job's deliveries and their items, any others among them left out.
 * `gcRequestsOf` pours each over the job's requests to the same GC that it can fill (#709).
 */
export function gcFurnishedByMaterial({ deliveries = [], deliveryItems = [] }) {
    const byId = new Map(deliveries.filter(isGcFurnished).map((delivery) => [delivery.id, delivery]));
    const held = new Map();
    for (const item of deliveryItems) {
        const delivery = byId.get((item.delivery ?? [])[0]);
        if (!delivery) continue;
        const materialRecordId = (item.material ?? [])[0];
        if (!materialRecordId) continue;
        const key = gcMaterialKey(deliveryGc(delivery), materialRecordId);
        if (!held.has(key)) held.set(key, new Map());
        const ofDelivery = held.get(key);
        const entry = ofDelivery.get(delivery.id) ?? { id: delivery.id, deliveryId: delivery.deliveryId ?? "", receivedDate: delivery.receivedDate ?? "", qty: 0 };
        entry.qty += Number(item.qty) || 0;
        ofDelivery.set(delivery.id, entry);
    }
    return new Map([...held].map(([key, ofDelivery]) => [key, [...ofDelivery.values()]]));
}

/**
 * The order a GC's deliveries of one material fill its requests in (#709): the day each was received,
 * then the Delivery ID for an order that does not move. Within one day the second changes no figure —
 * every delivery of the day finds the same requests made by it, and pouring two over them one after the
 * other leaves what pouring their sum does — so the form's preview, which has no ID yet, needs none.
 */
function byReceipt(a, b) {
    const da = a.receivedDate ?? "";
    const db = b.receivedDate ?? "";
    if (da !== db) return da < db ? -1 : 1;
    return String(a.deliveryId ?? "").localeCompare(String(b.deliveryId ?? ""), "en", { numeric: true });
}

/**
 * A GC's deliveries of one material poured over its requests for that material (#694, #709):
 * `Map(requestId → received)`. Delivery by delivery in the order they were received (`byReceipt`), each
 * fills only the requests the GC was asked for ON OR BEFORE THE DAY IT WAS RECEIVED, oldest first —
 * `fillOldestFirst`, the one rule a quantity is poured by (#640) — each up to what it still asks for
 * once canceled and earlier deliveries are counted. What a delivery has left over fills no request:
 * material the GC sent beyond its requests, or before it was asked, is stock without a request to GC,
 * and a request recorded for material already delivered is canceled rather than filled.
 *
 * `requests` are `{ id, entryKey, requestedDate, asked }` — `asked` what the request still asks for
 * after its cancels; `delivered` is `gcFurnishedByMaterial`'s list for the material.
 */
function fillGcRequests(requests, delivered) {
    const left = new Map((requests ?? []).map((request) => [request.id, Math.max(0, Number(request.asked) || 0)]));
    const received = new Map((requests ?? []).map((request) => [request.id, 0]));
    for (const delivery of [...(delivered ?? [])].sort(byReceipt)) {
        const day = delivery.receivedDate ?? "";
        const open = (requests ?? [])
            .filter((request) => (request.requestedDate ?? "") <= day && left.get(request.id) > 0)
            .map((request) => ({ id: request.id, entryKey: request.entryKey, qty: left.get(request.id) }));
        for (const [id, qty] of fillOldestFirst(delivery.qty, open)) {
            left.set(id, left.get(id) - qty);
            received.set(id, received.get(id) + qty);
        }
    }
    return received;
}

/** Where a job's request to GC is recorded: `/materials/{jobCode}/request-to-gc`. */
export function gcRequestPath(jobCode) {
    return `${inventoryPath(jobCode)}/request-to-gc`;
}

const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""));

/**
 * One job's requests to GC, out of its `GC Request Log` rows, oldest first: `{ id, gcRequestLogId,
 * gcRecordId, materialRecordId, gcMaterialCode, qty, canceled, received, remaining, requestedDate,
 * gcRequestCode, notes, recordedBy, recordedAt }` — `qty` what was requested, `canceled` what its
 * cancels took back, `received` what the GC-furnished deliveries filled of it, and `remaining` what is
 * left to receive.
 *
 * `deliveredByGcMaterial` is what the job's GC-furnished deliveries hold of each material from each
 * GC, delivery by delivery (`gcFurnishedByMaterial`, #694, #699); each fills the requests to that GC
 * for that material that were made on or before the day it was received, oldest first, each up to
 * what it still asks for (`fillGcRequests`, #709), and with none handed over nothing is received — so
 * a delivery from one GC never fills a request to another. A cancel whose request is not among the
 * rows counts for nothing, as a settling row whose send is gone does (#677).
 */
export function gcRequestsOf(entries, deliveredByGcMaterial = new Map()) {
    const requests = (entries ?? [])
        .filter((entry) => entry.event === GC_REQUEST_EVENTS.REQUESTED)
        .map((entry) => ({
            id: entry.id,
            gcRequestLogId: entry.gcRequestLogId ?? "",
            gcRecordId: (entry.gc ?? [])[0] ?? null,
            materialRecordId: (entry.material ?? [])[0] ?? null,
            gcMaterialCode: entry.gcMaterialCode ?? "",
            qty: Number(entry.qty) || 0,
            canceled: 0,
            received: 0,
            remaining: 0,
            requestedDate: entry.eventDate ?? "",
            gcRequestCode: entry.gcRequestCode ?? "",
            notes: entry.notes ?? "",
            recordedBy: (entry.recordedBy ?? [])[0] ?? null,
            recordedAt: entry.recordedAt ?? "",
        }));
    const byId = new Map(requests.map((request) => [request.id, request]));
    for (const entry of entries ?? []) {
        if (entry.event !== GC_REQUEST_EVENTS.CANCELED) continue;
        const request = byId.get((entry.request ?? [])[0]);
        if (request) request.canceled += -(Number(entry.qty) || 0);
    }
    const byGcMaterial = new Map();
    for (const request of requests) {
        const key = gcMaterialKey(request.gcRecordId, request.materialRecordId);
        if (!byGcMaterial.has(key)) byGcMaterial.set(key, []);
        byGcMaterial.get(key).push(request);
    }
    for (const [key, ofMaterial] of byGcMaterial) {
        // A request naming no GC — one recorded before #699 — keys on no GC, which no delivery
        // does, so nothing fills it.
        const filled = fillGcRequests(ofMaterial.map(fillInput), deliveredByGcMaterial.get(key) ?? []);
        for (const request of ofMaterial) {
            request.received = filled.get(request.id) ?? 0;
            request.remaining = request.qty - request.canceled - request.received;
        }
    }
    return oldestFirst(requests);
}

/** Which request is older: the day the GC was asked, then the order recorded — the daily id. */
function requestEntryKey(request) {
    return `${request.requestedDate}|${request.gcRequestLogId}`;
}

/** What `fillGcRequests` is handed of one of `gcRequestsOf`'s requests. */
function fillInput(request) {
    return { id: request.id, entryKey: requestEntryKey(request), requestedDate: request.requestedDate, asked: request.qty - request.canceled };
}

/** Requests oldest first, `gcRequestsOf`'s order. */
function oldestFirst(requests) {
    return [...(requests ?? [])].sort((a, b) => requestEntryKey(a).localeCompare(requestEntryKey(b), "en", { numeric: true }));
}

/**
 * The GC's number for a material as the job's requests to that GC carry it (#709): the newest request's
 * that carries one, or "" where none does. A GC-furnished delivery's item copies it and the delivery form
 * shows it beside the material — a delivery names no number of its own, since a GC's number is typed
 * where the request to GC is recorded and nowhere else.
 */
export function requestedGcMaterialCode(requests, gcRecordId, materialRecordId) {
    const carrying = oldestFirst(requests).filter(
        (request) => request.gcRecordId === gcRecordId && request.materialRecordId === materialRecordId && request.gcMaterialCode
    );
    return carrying.at(-1)?.gcMaterialCode ?? "";
}

/**
 * What a GC-furnished delivery's rows pick from (#709): the materials whose requests to the GC have
 * something not yet received — `[{ materialRecordId, remaining, gcMaterialCode }]`, one per material, in
 * the order of its oldest such request. `requests` are `gcRequestsOf`'s.
 */
export function openGcRequestMaterials(requests, gcRecordId) {
    const open = new Map();
    for (const request of oldestFirst(requests)) {
        if (request.gcRecordId !== gcRecordId || !request.materialRecordId || !(request.remaining > 0)) continue;
        const entry = open.get(request.materialRecordId) ?? {
            materialRecordId: request.materialRecordId,
            remaining: 0,
            gcMaterialCode: requestedGcMaterialCode(requests, gcRecordId, request.materialRecordId),
        };
        entry.remaining += request.remaining;
        open.set(request.materialRecordId, entry);
    }
    return [...open.values()];
}

/**
 * What recording a GC-furnished delivery of `qty` of one material, received on `receivedDate`, does to
 * the GC's requests for it (#709) — the delivery form's preview, by the same fill the screens read once
 * it is recorded: `{ fills: [{ request, qty }], beyond, later }`, each request whose received figure it
 * raises and by how much, oldest first; what it leaves beyond them, which goes into stock without a
 * request to GC; and whether a request it leaves open was made after `receivedDate`, which is why it
 * did not fill it. The new delivery takes its place by its received date among those recorded, so the
 * figures are what recording it changes: where it is received before a delivery already recorded, the
 * request it takes over from that one leaves the later delivery's quantity to a later request, and the
 * request listed is the one whose figure rises. `requests` are `gcRequestsOf`'s for the GC; `delivered`
 * is what the GC's deliveries hold of the material (`gcFurnishedByMaterial`).
 */
export function gcDeliveryPreview({ requests, delivered, materialRecordId, receivedDate, qty }) {
    const ofMaterial = oldestFirst(requests).filter((request) => request.materialRecordId === materialRecordId);
    const inputs = ofMaterial.map(fillInput);
    const before = fillGcRequests(inputs, delivered ?? []);
    const after = fillGcRequests(inputs, [...(delivered ?? []), { id: "", deliveryId: "", receivedDate: receivedDate ?? "", qty }]);
    const fills = ofMaterial
        .map((request) => ({ request, qty: after.get(request.id) - before.get(request.id) }))
        .filter((fill) => fill.qty > 0);
    const beyond = Math.max(0, (Number(qty) || 0) - fills.reduce((sum, fill) => sum + fill.qty, 0));
    const later =
        beyond > 0 &&
        ofMaterial.some((request) => request.requestedDate > (receivedDate ?? "") && request.qty - request.canceled - after.get(request.id) > 0);
    return { fills, beyond, later };
}

/**
 * Whether a request counts as ordered: something of it is not canceled. One canceled whole counts
 * for nothing, as a withdrawn order does (`countsAsOrdered`); one received whole still counts, as a
 * delivered order does.
 */
export function countsAsRequested(request) {
    return request.qty - request.canceled > 0;
}

/**
 * What a job has requested of each material from GC, less what was canceled — `Map(materialRecordId →
 * qty)` over the requests that count. `lib/materialStock.js:foldJobInventory` adds it to `Ordered`.
 */
export function requestedByMaterial(requests) {
    const requested = new Map();
    for (const request of requests ?? []) {
        if (!request.materialRecordId || !countsAsRequested(request)) continue;
        requested.set(request.materialRecordId, (requested.get(request.materialRecordId) ?? 0) + request.qty - request.canceled);
    }
    return requested;
}

/**
 * Why a request to GC is refused before anything is read, as a key of `GC_REQUEST_COPY.refusals`, or
 * null: no GC material # (#699), a quantity that is not a whole number above zero, no date, or a date
 * later than the reader's today. The material's category and unit are asked only of a number the GC
 * has none for, so by the writer once it has read the number (`lib/gcMaterialCode.server.js`), and
 * the GC, the category and the job's being open are asked of the base.
 */
export function gcRequestRefusal({ gcMaterialCode, qty, requestedDate, today }) {
    if (!gcMaterialCodeKey(gcMaterialCode)) return "no-code";
    if (!Number.isInteger(qty) || qty <= 0) return "not-a-quantity";
    if (!isDay(requestedDate)) return "no-date";
    if (isDay(today) && requestedDate > today) return "future-date";
    return null;
}

/**
 * Why a cancel is refused, as a key of `GC_REQUEST_COPY.cancel.refusals`, or null: a quantity that is
 * not a whole number above zero, nothing left to receive, or more than is left. The quantity is all
 * that is left unless fewer are typed (`CancelGcRequestForm`).
 */
export function gcCancelRefusal({ qty, remaining }) {
    if (!Number.isInteger(qty) || qty <= 0) return "not-a-quantity";
    if (!(remaining > 0)) return "nothing-left";
    if (qty > remaining) return "more-than-remaining";
    return null;
}

/**
 * Whether a cancel stands, judged from its request read before its write and again after it, both
 * against the same GC-furnished deliveries (#694): nothing of the request left below zero, and
 * nothing it had received taken back. What a request receives is capped at what it still asks for,
 * so two cancels taking more than was left between them cut what it received down to fit rather than
 * leave `remaining` below zero; the second clause is what sees them. `lib/gcRequest.server.js`'s
 * header has why the deliveries are read once.
 */
export function gcCancelStands(before, after) {
    return after.remaining >= 0 && after.received >= before.received;
}

/**
 * What one of a material's activity rows from `GC Request Log` says (`materialActivity`'s `gc`
 * rows): the request, with the GC it is to and the GC's two numbers, or a cancel, with the day its
 * request was made. `gcNameById` names the GCs the page read (#699).
 */
export function gcRequestActivityWords(row, unit, requestById, gcNameById = new Map()) {
    if (row.kind === GC_REQUEST_EVENTS.REQUESTED) {
        return GC_REQUEST_COPY.activity.requested(row.qty, unit, {
            gcName: gcNameById.get(row.gcRecordId) ?? "",
            gcMaterialCode: row.gcMaterialCode,
            gcRequestCode: row.gcRequestCode,
        });
    }
    return GC_REQUEST_COPY.activity.canceled(row.qty, unit, requestById.get(row.requestRecordId)?.requestedDate ?? "");
}
