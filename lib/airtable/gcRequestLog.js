import { base, TABLES, findByRecordIds } from "./client";
import { generateNextGcRequestLogId } from "../idSequence.server";
import { GC_REQUEST_EVENTS } from "../gcRequest";

/**
 * `GC Request Log` (#693): the requests to GC recorded on a job, and the cancels of them,
 * append-only. A `Requested` row is one request — made on the GC's own site, recorded here so the
 * material counts as ordered on the job — and a `Canceled` row takes back what a request has not
 * yet received, naming it in `Request`. `Qty` is the CHANGE to what is requested of `Material` on
 * `Job`, so a `Canceled` row is negative. No address, and nothing about what was received, which
 * `lib/gcRequest.js` computes.
 *
 * A REQUEST IS NEVER EDITED: one recorded wrong is canceled and recorded again, so this module has
 * no update, and its one delete is a cancel's own row taken back by the request that wrote it.
 *
 * THE LINKS ARE SINGLE BY THE APP AND BY THE HAND TOGGLE — the Metadata API refuses
 * `prefersSingleRecordLink` (`scripts/import/ran/add_gc_request_log_693.mjs`) — so each is read as
 * the raw array of record ids every link here is, and written as a one-element one.
 */
function recordToGcRequestLogEntry(record) {
    return {
        id: record.id,
        gcRequestLogId: record.get("GC Request Log ID"),
        job: record.get("Job") || [],
        material: record.get("Material") || [],
        event: record.get("Event") ?? null,
        qty: record.get("Qty") ?? 0,
        eventDate: record.get("Event Date") ?? "",
        gcRequestCode: record.get("GC Request Code") ?? "",
        // #699 — on a Requested row, the GC the request is to and the GC's number for the material
        // as the request was recorded with it: a copy, which a number corrected later leaves as it was.
        gc: record.get("GC") || [],
        gcMaterialCode: record.get("GC Material Code") ?? "",
        notes: record.get("Notes") ?? "",
        recordedBy: record.get("Recorded By") || [],
        recordedAt: record.get("Recorded At") ?? "",
        // On a Canceled row, the Requested row it cancels part of.
        request: record.get("Request") || [],
    };
}

/** A job's rows, from the ids its `GC Request Log` reverse link carries: one query per 50 ids, none for none. */
export async function getGcRequestLogEntriesByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.GC_REQUEST_LOG, recordIds)).map(recordToGcRequestLogEntry);
}

/**
 * Record one row. `event` is a `GC_REQUEST_EVENTS` value and nothing else — a word the select does
 * not hold would be refused by Airtable, or, under `typecast`, become a new choice, so it is refused
 * here first. `qty` is the signed change, a whole number: positive on a `Requested` row, negative on
 * a `Canceled` one. A `Canceled` row names the request it cancels part of and carries no GC request
 * code or notes; a `Requested` row names no request. Since #699 a `Requested` row names its GC and
 * carries the GC's number for the material, and a `Canceled` row neither — its request names them.
 * The callers decide which; this refuses a row that does not fit, before the base is asked.
 */
export async function createGcRequestLogEntry({
    jobRecordId,
    materialRecordId,
    event,
    qty,
    eventDate,
    recordedByUserId,
    gcRecordId = null,
    gcMaterialCode = "",
    gcRequestCode = "",
    notes = "",
    requestRecordId = null,
}) {
    if (!Object.values(GC_REQUEST_EVENTS).includes(event)) throw new Error(`createGcRequestLogEntry: no event ${JSON.stringify(event)}`);
    const requested = event === GC_REQUEST_EVENTS.REQUESTED;
    if (!Number.isInteger(qty) || qty === 0 || Math.sign(qty) !== (requested ? 1 : -1)) {
        throw new Error(`createGcRequestLogEntry: a ${event} row's qty is not ${JSON.stringify(qty)}`);
    }
    for (const [what, id] of Object.entries({ jobRecordId, materialRecordId, recordedByUserId })) {
        if (!id) throw new Error(`createGcRequestLogEntry: no ${what}`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(eventDate ?? ""))) throw new Error(`createGcRequestLogEntry: no day ${JSON.stringify(eventDate)}`);
    const code = String(gcRequestCode ?? "").trim();
    const note = String(notes ?? "").trim();
    if (requested === Boolean(requestRecordId)) {
        throw new Error(`createGcRequestLogEntry: a ${event} row ${requested ? "names no" : "names the"} request`);
    }
    if (!requested && (code !== "" || note !== "")) throw new Error(`createGcRequestLogEntry: a ${event} row carries no GC request code or notes`);
    const materialCode = String(gcMaterialCode ?? "").trim();
    if (requested !== Boolean(gcRecordId) || requested !== (materialCode !== "")) {
        throw new Error(`createGcRequestLogEntry: a ${event} row ${requested ? "names its GC and the GC's number" : "names no GC and no number"} (#699)`);
    }
    const record = await generateNextGcRequestLogId((gcRequestLogId) =>
        base(TABLES.GC_REQUEST_LOG).create({
            "GC Request Log ID": gcRequestLogId,
            Job: [jobRecordId],
            Material: [materialRecordId],
            Event: event,
            Qty: qty,
            "Event Date": eventDate,
            "Recorded By": [recordedByUserId],
            "Recorded At": new Date().toISOString(),
            ...(gcRecordId ? { GC: [gcRecordId], "GC Material Code": materialCode } : {}),
            ...(code ? { "GC Request Code": code } : {}),
            ...(note ? { Notes: note } : {}),
            ...(requestRecordId ? { Request: [requestRecordId] } : {}),
        })
    );
    return recordToGcRequestLogEntry(record);
}

/**
 * Take back a cancel its own request wrote moments before, when the read after the write found the
 * request canceled past what it had left (`lib/gcRequest.server.js`). The one delete on this table:
 * a row that stood is never removed.
 */
export async function takeBackGcRequestLogEntry(recordId) {
    await base(TABLES.GC_REQUEST_LOG).destroy([recordId]);
}
