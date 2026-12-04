// The reads and the two writes behind a job's requests to GC (#693); the judgment and the words are
// `lib/gcRequest.js`.
//
// WHAT IT COSTS TO READ. The job's own row carries its `GC Request Log` link, so its requests and
// their cancels are one query per 50 rows, beside the stock's reads — none for a job with none.
// Nothing here reads per job or per material. A cancel also reads what the job's GC-furnished
// deliveries hold (#694): its deliveries, and the items of those that are GC-furnished — one query
// each per 50, none for a job with no delivery, and no item read for one with no GC-furnished one.
//
// RECORDING TAKES NO LOCK OF ITS OWN, because it judges nothing the base holds but the job, its GCs
// and the material: a request adds to what is asked for and leaves nothing below zero. The material
// is one the GC's number stands for, picked where it stands for several (#725), or one found or made
// through the catalog for a number new to the GC or beside the ones it stands for, and the pair kept
// under the GC's lock — `lib/gcMaterialCode.server.js:materialsForGcCodes`,
// which a GC-furnished delivery ran too until #709 took the number off it — and nothing is written
// until it stands. A second press is held by the form, which is busy while its submission is in flight.
//
// AND A GC-FURNISHED DELIVERY'S SIDE (#709): what its form is handed of the job's requests to one GC,
// and the items it records, each picked from those requests or named through the catalog — read
// here, beside the requests they are judged against, so the delivery's action composes neither.
//
// TWO CANCELS OF ONE REQUEST ARE HELD APART AS #677's TWO SETTLING ROWS OF ONE SEND ARE.
//   1. A second press of one button: the form is busy while its submission is in flight.
//   2. Two requests in one server process: `withKeyLock` on the request serializes the read, the
//      write and the read after it, so the second reads the first's row and is refused before writing.
//   3. Two in two processes, which the lock cannot see: the writer reads the request again after its
//      write, and a cancel that leaves it canceled past what it had left is taken back and refused
//      without a figure (`raced`). The later of two writes is read after the earlier one exists, so
//      the two cannot both stand where together they take more than was left; both may be taken back,
//      each seeing the other, which cancels nothing twice. Two that fit beside each other both stand.
//   NOT HELD, none of it seen: a read that misses a row written a moment before, and a take-back that
//   fails, which is logged and leaves the request canceled past what it had — its `remaining` below
//   zero, which the page shows as it is.
//
// WHAT RECEIVED MEANS TO THE GUARD (#694). What a request has left is what it asks for less what it
// received, and what it received is capped at what it still asks for — so two cancels taking more
// than was left between them can leave `remaining` at zero, its received cut down to fit, rather than
// below it. The read after the write therefore asks two things of the request: nothing below zero,
// and nothing it had received taken back. It counts the deliveries as the read before the write did,
// one reading for both, because only the cancels are being held apart: a delivery deleted in between
// leaves a cancel that fitted fitting still, and a GC-furnished delivery recorded in between is never
// refused — material the GC sends is stock whatever the requests say — so units a cancel took that
// arrive in the same moment are stock beyond the requests rather than a refusal.

import { withKeyLock } from "./airtable/client";
import { getDeliveriesByRecordIds } from "./airtable/deliveries";
import { getDeliveryItemsByRecordIds } from "./airtable/deliveryItems";
import { createGcRequestLogEntry, getGcRequestLogEntriesByRecordIds, takeBackGcRequestLogEntry } from "./airtable/gcRequestLog";
import { getJobByRecordId } from "./airtable/jobs";
import { getMaterialsByRecordIds } from "./airtable/materials";
import { closedJobRefusal } from "./closedJob";
import { canAccessJobDeliveries } from "./deliveryAccess";
import {
    GC_REQUEST_EVENTS,
    chosenGc,
    countsAsRequested,
    gcCancelRefusal,
    gcCancelStands,
    gcFurnishedByMaterial,
    gcMaterialKey,
    gcRequestRefusal,
    gcRequestsOf,
    isGcFurnished,
    openGcRequestMaterials,
    requestedGcMaterialCode,
} from "./gcRequest";
import { materialFacts, materialsForGcCodes } from "./gcMaterialCode.server";
import { materialIdentityKey, materialNameOf } from "./materialIdentity";
import { materialsNamedInCatalog } from "./materialIdentity.server";
import { canAccessJobInventory } from "./materialStock";
import { normalizeItemText } from "./typedText";

/** A job's `GC Request Log` rows, off the ids its own row carries: one query per 50, none for none. */
export async function readJobGcRequestEntries(job) {
    return getGcRequestLogEntriesByRecordIds(job?.gcRequestLog ?? []);
}

/**
 * What a job's GC-furnished deliveries hold of each material (#694), read off the deliveries its own
 * row carries: `gcFurnishedByMaterial`'s map. The items are read only for the deliveries that are
 * GC-furnished, so a job with none pays the one read of its deliveries, and a job with no delivery
 * nothing. The inventory screens read every delivery's items anyway and fold this from them.
 */
async function readJobGcFurnished(job) {
    const deliveries = (await getDeliveriesByRecordIds(job?.deliveries ?? [])).filter(isGcFurnished);
    const deliveryItems = await getDeliveryItemsByRecordIds(deliveries.flatMap((delivery) => delivery.deliveryItems ?? []));
    return gcFurnishedByMaterial({ deliveries, deliveryItems });
}

/**
 * What a GC-furnished delivery's form is handed of one job's requests to one of its GCs (#709), for
 * `GET /api/deliveries/gc-requests`: `{ requests, delivered, materials }` — the GC's requests as
 * `gcRequestsOf` figures them, without their notes or who recorded them; what each material's
 * GC-furnished deliveries from the GC already hold, delivery by delivery, so the form's preview pours
 * a new one by the same fill (`gcDeliveryPreview`); and the materials with something not yet received,
 * the rows' options, each with its line, unit and the GC's number as its requests carry it. Or
 * `{ refusal: "not-found" }` for a job the reader may not record a delivery on — or none — and for a GC
 * that is not one of the job's, said alike so a stranger learns nothing of either.
 *
 * WHO: WHOEVER MAY RECORD A DELIVERY ON THE JOB (`canAccessJobDeliveries`), the one recording it — not
 * the inventory's narrower rule, as `docs/notes/authorization.md` has for #694. Asked before the job is
 * read. WHAT IT COSTS: the job, its `GC Request Log` rows, its deliveries, the GC-furnished ones' items
 * and the open materials — one query each per 50, none for what the job holds none of.
 */
export async function readGcRequestsForDelivery({ user, jobRecordId, gcRecordId }) {
    if (!canAccessJobDeliveries(user, jobRecordId)) return { refusal: "not-found" };
    const job = await getJobByRecordId(jobRecordId).catch(() => null);
    if (!job || !gcRecordId || !(job.gcs ?? []).includes(gcRecordId)) return { refusal: "not-found" };
    const [entries, held] = await Promise.all([readJobGcRequestEntries(job), readJobGcFurnished(job)]);
    const requests = gcRequestsOf(entries, held).filter((request) => request.gcRecordId === gcRecordId);
    const open = openGcRequestMaterials(requests, gcRecordId);
    const materialById = new Map((await getMaterialsByRecordIds(open.map((entry) => entry.materialRecordId))).map((m) => [m.id, m]));
    const requested = [...new Set(requests.map((request) => request.materialRecordId).filter(Boolean))];
    return {
        requests: requests.map(({ id, gcRequestLogId, gcRecordId: gc, materialRecordId, qty, canceled, received, remaining, requestedDate, gcRequestCode, gcMaterialCode }) => ({
            id,
            gcRequestLogId,
            gcRecordId: gc,
            materialRecordId,
            qty,
            canceled,
            received,
            remaining,
            requestedDate,
            gcRequestCode,
            gcMaterialCode,
        })),
        delivered: Object.fromEntries(requested.map((materialRecordId) => [materialRecordId, held.get(gcMaterialKey(gcRecordId, materialRecordId)) ?? []])),
        materials: open
            .filter((entry) => materialById.has(entry.materialRecordId))
            .map((entry) => ({ ...entry, label: materialNameOf(materialById.get(entry.materialRecordId)), unit: materialById.get(entry.materialRecordId).unit ?? "" })),
    };
}

/**
 * The items of a GC-furnished delivery, each found as the delivery will record it (#709):
 * `{ items: [{ materialRecordId, itemName, size, maker, unit, gcMaterialCode, qty }] }` in the order
 * the rows were entered, one per material — or `{ refusal }`, `not-requested` for a row picking a
 * material the job never requested from the GC (a call the form does not make) or `no-category` for
 * one naming a category the catalog does not hold. `rows` are `{ requested: true, materialRecordId,
 * qty }` for a row picked from the requests to GC and `{ categoryCode, size, maker, unit, qty }` for
 * one named through the catalog — material nobody requested, found or made as #277's item with no
 * order is (`materialsNamedInCatalog`). Rows of one material are one item, whichever way each was
 * picked: the requests a delivery fills are read off its material (`lib/gcRequest.js`), never off
 * how its row was chosen.
 *
 * THE GC'S NUMBER IS COPIED, NEVER ASKED: the one the job's requests to the GC carry for the material
 * (`requestedGcMaterialCode`), and none where no request names it — a delivery keeps no number for a
 * GC, since a number is typed where the request is recorded (#709). A row picked from the requests is
 * judged against every request the job made to the GC, received in full or canceled or not: one
 * received in full by now has its material's excess go into stock, which never refuses a delivery.
 * Refused before the catalog's naming, which may write a material.
 *
 * WHAT IT COSTS: the job's `GC Request Log` rows and the picked materials, read together — one query
 * each per 50, none for none — and the catalog's naming for rows named through it.
 */
export async function gcFurnishedItems({ job, gcRecordId, rows }) {
    const pickedIds = [...new Set(rows.filter((row) => row.requested).map((row) => row.materialRecordId))];
    const [entries, picked] = await Promise.all([readJobGcRequestEntries(job), getMaterialsByRecordIds(pickedIds)]);
    // Which materials were requested and with what number; no delivery is handed over, so no figure of
    // what was received is read off these.
    const requests = gcRequestsOf(entries).filter((request) => request.gcRecordId === gcRecordId);
    const requested = new Set(requests.map((request) => request.materialRecordId));
    const pickedById = new Map(picked.map((material) => [material.id, material]));
    if (pickedIds.some((id) => !requested.has(id) || !pickedById.has(id))) return { refusal: "not-requested" };

    const named = rows.filter((row) => !row.requested);
    let namedByKey = new Map();
    if (named.length > 0) {
        const result = await materialsNamedInCatalog(named.map(({ categoryCode, size, maker, unit }) => ({ categoryCode, size, maker, unit })));
        if (result.missing !== undefined) return { refusal: "no-category" };
        namedByKey = result.materials;
    }

    const items = new Map();
    for (const row of rows) {
        const facts = row.requested ? materialFacts(pickedById.get(row.materialRecordId)) : namedByKey.get(materialIdentityKey(row));
        const item = items.get(facts.materialRecordId) ?? { ...facts, gcMaterialCode: requestedGcMaterialCode(requests, gcRecordId, facts.materialRecordId), qty: 0 };
        item.qty += Number(row.qty);
        items.set(facts.materialRecordId, item);
    }
    return { items: [...items.values()] };
}

/**
 * Record a request to GC on a job: `{ ok: true, entry, materialRecordId, job }`, or `{ refusal, job, error }`
 * where `refusal` is a key of `GC_REQUEST_COPY.refusals` or, for a GC's number refused (#699), of
 * `GC_MATERIAL_CODE_COPY.refusals` with its sentence in `error`. Who may is asked here as well as by the
 * action, so a script reaches the same guard; the job is read fresh, since the page that offered the
 * form may be older than its closing or its GCs.
 *
 * THE GC IS ONE OF THE JOB'S, AND THE MATERIAL IS ONE ITS NUMBER STANDS FOR (#699, #725). A job linked
 * to one GC names it without asking (`chosenGc`). A number the GC has stands for one material or several,
 * and `materialRecordId` picks among them — the one alone needs no pick — and the four levels, size,
 * maker and unit are not read; a number it has none for, or a material it is to stand for beside them,
 * is named through the catalog as before (#277, #694), and the pair is kept for the GC
 * (`lib/gcMaterialCode.server.js`). The row keeps the number it was recorded with.
 */
export async function recordGcRequest({
    user,
    jobRecordId,
    gcRecordId,
    gcMaterialCode,
    materialRecordId,
    categoryCode,
    size,
    maker,
    unit,
    qty,
    requestedDate,
    today,
    gcRequestCode,
    notes,
}) {
    if (!canAccessJobInventory(user, jobRecordId)) return { refusal: "not-allowed", job: null };
    const early = gcRequestRefusal({ gcMaterialCode, qty, requestedDate, today });
    if (early) return { refusal: early, job: null };

    const job = await getJobByRecordId(jobRecordId);
    const closed = closedJobRefusal(job);
    if (closed) return { refusal: "closed", job };
    const gc = chosenGc({ jobGcIds: job.gcs, gcRecordId: gcRecordId || null });
    if (gc.refusal) return { refusal: gc.refusal, job };

    const found = await materialsForGcCodes({
        gcRecordId: gc.gcRecordId,
        items: [{ gcMaterialCode, materialRecordId: materialRecordId || "", categoryCode, size, maker, unit }],
    });
    if (found.refusal) return { refusal: found.refusal, job, error: found.error };
    // One item, one material: what it found is the first and only, never looked up by the number (#725).
    const [material] = found.materials;

    const entry = await createGcRequestLogEntry({
        jobRecordId,
        materialRecordId: material.materialRecordId,
        event: GC_REQUEST_EVENTS.REQUESTED,
        qty,
        eventDate: requestedDate,
        gcRecordId: gc.gcRecordId,
        gcMaterialCode: material.gcMaterialCode,
        gcRequestCode: normalizeItemText(gcRequestCode),
        notes,
        recordedByUserId: user.id,
    });
    return { ok: true, entry, materialRecordId: material.materialRecordId, job };
}

/**
 * One request on a job as it stands now, read fresh off the job's row — `request` null when the job
 * holds no such request — with the job, whether any request for its material still counts, and what
 * the job's GC-furnished deliveries hold (`received`, #694). A caller holding that from a read just
 * before hands it over and the deliveries are not read again (the module header has why).
 */
async function readRequest(jobRecordId, requestRecordId, held = null) {
    const job = await getJobByRecordId(jobRecordId);
    const [entries, received] = await Promise.all([readJobGcRequestEntries(job), held ?? readJobGcFurnished(job)]);
    const requests = gcRequestsOf(entries, received);
    const request = requests.find((candidate) => candidate.id === requestRecordId) ?? null;
    const stillRequested = Boolean(request) && requests.some((other) => other.materialRecordId === request.materialRecordId && countsAsRequested(other));
    return { job, request, stillRequested, received };
}

const requestLockKey = (requestRecordId) => `gc-request::${requestRecordId}`;

/**
 * Cancel what a request has not yet received, or some of it: `{ ok: true, entry, request, job,
 * stillRequested }` — the last false once no request for the material on the job counts, which takes
 * it off the job's list unless something else names it — or `{ refusal, request }` where `refusal` is
 * a key of `GC_REQUEST_COPY.cancel.refusals`. The request is
 * found among the job's own rows, so one on another job reads as gone. A closed job cancels as an open
 * one does (`lib/gcRequest.js`). Its day is the reader's today. The module header has how two cancels
 * are held apart.
 */
export async function recordGcRequestCancel({ user, jobRecordId, requestRecordId, qty, today }) {
    if (!canAccessJobInventory(user, jobRecordId)) return { refusal: "not-allowed", request: null };
    const early = gcCancelRefusal({ qty, remaining: Number.POSITIVE_INFINITY });
    if (early) return { refusal: early, request: null };

    return withKeyLock(requestLockKey(requestRecordId), async () => {
        const { request, received } = await readRequest(jobRecordId, requestRecordId);
        if (!request) return { refusal: "request-gone", request: null };
        const refusal = gcCancelRefusal({ qty, remaining: request.remaining });
        if (refusal) return { refusal, request };

        const entry = await createGcRequestLogEntry({
            jobRecordId,
            materialRecordId: request.materialRecordId,
            event: GC_REQUEST_EVENTS.CANCELED,
            qty: -qty,
            eventDate: today,
            requestRecordId: request.id,
            recordedByUserId: user.id,
        });

        const { job, request: after, stillRequested } = await readRequest(jobRecordId, requestRecordId, received);
        if (after && gcCancelStands(request, after)) return { ok: true, entry, request: after, job, stillRequested };
        try {
            await takeBackGcRequestLogEntry(entry.id);
        } catch (error) {
            console.error(`recordGcRequestCancel: ${entry.gcRequestLogId} left its request at ${after?.remaining} and could not be taken back`, error);
            return { ok: true, entry, request: after, job, stillRequested };
        }
        // Another cancel landed beside this one and may be standing down too, so no figure read now is
        // what is left: the page is drawn again instead (#677's `raced`).
        return { refusal: after ? "raced" : "request-gone", request: after };
    });
}
