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
// (#694): their total for a material on the job fills the job's requests for it oldest first —
// by the day the GC was asked, then by the order they were recorded — `fillOldestFirst`, the one
// rule a cumulative total is poured by (#640). What is left to receive is what is requested less
// what was canceled and received, and a cancel may take only that. A delivery deleted takes its
// quantity out of the total with it, so what its requests received falls again with no write.
//
// A GC-FURNISHED DELIVERY (#694) IS MATERIAL THE GC FURNISHES, DELIVERED: it names no vendor and no
// order, and every item on it is one with no order that nobody waits on — the office links none
// (`lib/deliveryLink.js`), no invoice charges it and no price comes of it. Its quantity is stock at
// its address as any delivery's is, and it fills the job's requests whether there are any or not: a
// material the job never requested, or more than it requested, is simply stock. `isGcFurnished` is
// the one reading of the fact; no other module reads the field `lib/airtable/deliveries.js` maps it
// from, so its shape can change in those two places alone (`offline/gc-furnished.mjs`).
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
import { inventoryPath, qtyText } from "./materialStock.js";
import { CANONICAL_UNITS } from "./units.js";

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
    refusals: Object.freeze({
        "no-category": "Pick the material's category, all four levels.",
        "no-unit": "Pick the material's unit.",
        "not-a-quantity": "Enter how much was requested, as a whole number above 0.",
        "no-date": "Enter the date the GC was asked.",
        "future-date": "The date requested can't be later than today.",
        closed: (jobCode) => `${CLOSED_JOB_COPY.refusal(jobCode)} Nothing was recorded.`,
        "not-allowed": "You can't record requests to GC on this job. Nothing was recorded.",
        failed: "Something went wrong recording this request. Nothing was recorded — please try again.",
    }),
    /** A material's page: what is ordered, and how much of it is requested from GC. */
    ordered: (total, unit) => `Ordered ${qtyText(total, unit)}`,
    orderedSplit: (po, gc) => `PO ${po} + requested from GC ${gc}`,
    /** A material's page: the requests with something left to receive. */
    heading: "Requests to GC",
    requested: (requestedDate, gcRequestCode, recordedBy) =>
        [`Requested ${requestedDate}`, gcRequestCode ? `GC request #${gcRequestCode}` : null, recordedBy].filter(Boolean).join(" · "),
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
        requested: (qty, unit, gcRequestCode) => `Recorded a request to GC for ${qtyText(qty, unit)}${gcRequestCode ? ` · GC request #${gcRequestCode}` : ""}`,
        canceled: (qty, unit, requestedDate) => `Canceled ${qtyText(qty, unit)} of a request to GC${requestedDate ? `, requested ${requestedDate}` : ""}`,
    }),
});

/** Every word a GC-furnished delivery says (#694), on the delivery form, the delivery's own screens and the list. */
export const GC_FURNISHED_COPY = Object.freeze({
    /**
     * The form's choice, and the word that stands where a vendor's name does — the list's `Vendor` column and
     * the delivery's `Vendor` line — the list's filter and a material's activity: the GC is who furnished it.
     */
    mark: "GC-furnished",
    /** Under the form's choice. */
    hint: (jobCode) =>
        `Material the GC furnishes under the contract: no vendor and no order. It goes into stock where it was delivered and fills ${jobCode}'s requests to GC, oldest first.`,
    /** What `createDeliveryAction` refuses, a call the form does not make. */
    refusals: Object.freeze({
        "vendor-or-order": "A GC-furnished delivery names no vendor and no PO. Nothing was recorded.",
        "not-from-catalog": "Every item on a GC-furnished delivery is named from the catalog. Nothing was recorded.",
    }),
});

/**
 * Whether a delivery is GC-furnished (#694) — THE ONE READING OF IT. `lib/airtable/deliveries.js` maps the
 * field, and every other module asks this, so how the base holds the fact is known in those two places.
 */
export function isGcFurnished(delivery) {
    return delivery?.gcFurnished === true;
}

/**
 * What a job's GC-furnished deliveries hold of each material — `Map(materialRecordId → qty)`, out of the
 * job's deliveries and their items, any others among them left out. `gcRequestsOf` pours it over the
 * job's requests.
 */
export function gcFurnishedByMaterial({ deliveries = [], deliveryItems = [] }) {
    const furnished = new Set(deliveries.filter(isGcFurnished).map((delivery) => delivery.id));
    const held = new Map();
    for (const item of deliveryItems) {
        if (!furnished.has((item.delivery ?? [])[0])) continue;
        const materialRecordId = (item.material ?? [])[0];
        if (!materialRecordId) continue;
        held.set(materialRecordId, (held.get(materialRecordId) ?? 0) + (Number(item.qty) || 0));
    }
    return held;
}

/** Where a job's request to GC is recorded: `/materials/{jobCode}/request-to-gc`. */
export function gcRequestPath(jobCode) {
    return `${inventoryPath(jobCode)}/request-to-gc`;
}

const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""));

/**
 * One job's requests to GC, out of its `GC Request Log` rows, oldest first: `{ id, gcRequestLogId,
 * materialRecordId, qty, canceled, received, remaining, requestedDate, gcRequestCode, notes,
 * recordedBy, recordedAt }` — `qty` what was requested, `canceled` what its cancels took back,
 * `received` what the GC-furnished deliveries filled of it, and `remaining` what is left to receive.
 *
 * `receivedByMaterial` is what the job's GC-furnished deliveries hold of each material
 * (`gcFurnishedByMaterial`, #694); it fills the material's requests oldest first, each up to what it
 * still asks for, and with none handed over nothing is received. A cancel whose request is not among
 * the rows counts for nothing, as a settling row whose send is gone does (#677).
 */
export function gcRequestsOf(entries, receivedByMaterial = new Map()) {
    const requests = (entries ?? [])
        .filter((entry) => entry.event === GC_REQUEST_EVENTS.REQUESTED)
        .map((entry) => ({
            id: entry.id,
            gcRequestLogId: entry.gcRequestLogId ?? "",
            materialRecordId: (entry.material ?? [])[0] ?? null,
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
    const byMaterial = new Map();
    for (const request of requests) {
        if (!byMaterial.has(request.materialRecordId)) byMaterial.set(request.materialRecordId, []);
        byMaterial.get(request.materialRecordId).push(request);
    }
    for (const [materialRecordId, ofMaterial] of byMaterial) {
        const filled = fillOldestFirst(
            receivedByMaterial.get(materialRecordId) ?? 0,
            ofMaterial.map((request) => ({ id: request.id, entryKey: requestEntryKey(request), qty: Math.max(0, request.qty - request.canceled) }))
        );
        for (const request of ofMaterial) {
            request.received = filled.get(request.id) ?? 0;
            request.remaining = request.qty - request.canceled - request.received;
        }
    }
    return requests.sort((a, b) => requestEntryKey(a).localeCompare(requestEntryKey(b), "en", { numeric: true }));
}

/** Which request is older: the day the GC was asked, then the order recorded — the daily id. */
function requestEntryKey(request) {
    return `${request.requestedDate}|${request.gcRequestLogId}`;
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
 * null: no category's leaf code, a unit the list does not hold, a quantity that is not a whole number
 * above zero, no date, or a date later than the reader's today. That the category exists and the job
 * is open are asked of the base by the writer.
 */
export function gcRequestRefusal({ categoryCode, unit, qty, requestedDate, today }) {
    if (!categoryCode) return "no-category";
    if (!CANONICAL_UNITS.includes(unit)) return "no-unit";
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
 * rows): the request, with the GC's number for it, or a cancel, with the day its request was made.
 */
export function gcRequestActivityWords(row, unit, requestById) {
    if (row.kind === GC_REQUEST_EVENTS.REQUESTED) return GC_REQUEST_COPY.activity.requested(row.qty, unit, row.gcRequestCode);
    return GC_REQUEST_COPY.activity.canceled(row.qty, unit, requestById.get(row.requestRecordId)?.requestedDate ?? "");
}
