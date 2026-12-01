import { TABLES, findByRecordIds } from "./client";

/**
 * `GCs` (#699): the general contractors this company works under. A job works under the ones its
 * `GCs` link names; a request to GC and a GC-furnished delivery each name one. Added and linked to a
 * job by the office in Airtable — the app writes no row here, so this module reads and nothing more.
 */
function recordToGc(record) {
    return {
        id: record.id,
        gcName: record.get("GC Name") ?? "",
        jobs: record.get("Jobs") || [],
    };
}

/** The GCs named by these ids — a job's, or the ones a page's rows name: one query per 50 ids, none for none. */
export async function getGcsByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.GCS, recordIds, { fields: ["GC Name", "Jobs"] })).map(recordToGc);
}
