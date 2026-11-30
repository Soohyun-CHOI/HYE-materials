// The reads and the two writes behind a job's requests to GC (#693); the judgment and the words are
// `lib/gcRequest.js`.
//
// WHAT IT COSTS TO READ. The job's own row carries its `GC Request Log` link, so its requests and
// their cancels are one query per 50 rows, beside the stock's reads — none for a job with none.
// Nothing here reads per job or per material.
//
// RECORDING TAKES NO LOCK, because it judges nothing the base holds but the job and the category: a
// request adds to what is asked for and leaves nothing below zero. The material is found or made by
// `upsertMaterial` on the identity a generated order and a delivery recorded with no order use
// (#277), under its own lock, and nothing is written until it stands. A second press is held by the
// form, which is busy while its submission is in flight.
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
// WHAT #694 ADDS TO THE SAME GUARD. A GC-furnished delivery fills requests, so a cancel and a delivery
// landing together can take the same units; the read after a cancel's write counts the deliveries
// once there are any (`gcRequestsOf`'s `receivedByMaterial`), and a delivery's own guard is that
// issue's.

import { withKeyLock } from "./airtable/client";
import { createGcRequestLogEntry, getGcRequestLogEntriesByRecordIds, takeBackGcRequestLogEntry } from "./airtable/gcRequestLog";
import { getJobByRecordId } from "./airtable/jobs";
import { getCategoriesByLeafCode } from "./airtable/materialCategories";
import { upsertMaterial } from "./airtable/materials";
import { closedJobRefusal } from "./closedJob";
import { GC_REQUEST_EVENTS, countsAsRequested, gcCancelRefusal, gcRequestRefusal, gcRequestsOf } from "./gcRequest";
import { categoryItemFields } from "./materialCategory";
import { materialIdentityParts } from "./materialIdentity";
import { canAccessJobInventory } from "./materialStock";
import { normalizeItemText } from "./typedText";

/** A job's `GC Request Log` rows, off the ids its own row carries: one query per 50, none for none. */
export async function readJobGcRequestEntries(job) {
    return getGcRequestLogEntriesByRecordIds(job?.gcRequestLog ?? []);
}

/**
 * Record a request to GC on a job: `{ ok: true, entry, materialRecordId, job }`, or `{ refusal, job }` where
 * `refusal` is a key of `GC_REQUEST_COPY.refusals`. Who may is asked here as well as by the action, so a
 * script reaches the same guard; the job is read fresh, since the page that offered the form may be
 * older than its closing.
 */
export async function recordGcRequest({ user, jobRecordId, categoryCode, size, maker, unit, qty, requestedDate, today, gcRequestCode, notes }) {
    if (!canAccessJobInventory(user, jobRecordId)) return { refusal: "not-allowed", job: null };
    const early = gcRequestRefusal({ categoryCode, unit, qty, requestedDate, today });
    if (early) return { refusal: early, job: null };

    const job = await getJobByRecordId(jobRecordId);
    const closed = closedJobRefusal(job);
    if (closed) return { refusal: "closed", job };

    const category = (await getCategoriesByLeafCode([categoryCode])).get(categoryCode);
    if (!category) return { refusal: "no-category", job };
    const parts = materialIdentityParts({ categoryCode, size, maker, unit });
    // The pair a category writes onto an item (#367); a material needs only its record id.
    const { categoryRecordId } = categoryItemFields(category);
    const material = await upsertMaterial({ categoryRecordId, ...parts });

    const entry = await createGcRequestLogEntry({
        jobRecordId,
        materialRecordId: material.id,
        event: GC_REQUEST_EVENTS.REQUESTED,
        qty,
        eventDate: requestedDate,
        gcRequestCode: normalizeItemText(gcRequestCode),
        notes,
        recordedByUserId: user.id,
    });
    return { ok: true, entry, materialRecordId: material.id, job };
}

/**
 * One request on a job as it stands now, read fresh off the job's row — `request` null when the job
 * holds no such request — with the job and whether any request for its material still counts.
 */
async function readRequest(jobRecordId, requestRecordId) {
    const job = await getJobByRecordId(jobRecordId);
    const requests = gcRequestsOf(await readJobGcRequestEntries(job));
    const request = requests.find((candidate) => candidate.id === requestRecordId) ?? null;
    const stillRequested = Boolean(request) && requests.some((other) => other.materialRecordId === request.materialRecordId && countsAsRequested(other));
    return { job, request, stillRequested };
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
        const { request } = await readRequest(jobRecordId, requestRecordId);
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

        const { job, request: after, stillRequested } = await readRequest(jobRecordId, requestRecordId);
        if (after && after.remaining >= 0) return { ok: true, entry, request: after, job, stillRequested };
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
