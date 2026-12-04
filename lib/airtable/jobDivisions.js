import { base, TABLES, findChildRecords } from "./client";
import { JOB_DIVISION_FIELDS as FIELDS, namingRecordIds } from "../jobDivision";

/**
 * `Job Divisions` (#730): a job's divisions on both of its levels, a level-2 row naming its level-1
 * parent. What may change and why is `lib/jobDivision.js`'s; the lock and the read before every write
 * are `lib/jobDivision.server.js`'s, and nothing else calls the three writers here.
 *
 * A ROW IS READ WHOLE, WITH NO `fields`, because what names a division is every link on it but its own
 * three (`namingRecordIds`), so a field the app has never heard of is still counted.
 */
function recordToDivision(record) {
    const fields = record.fields ?? {};
    return {
        id: record.id,
        name: record.get(FIELDS.name) ?? "",
        jobId: (record.get(FIELDS.job) ?? [])[0] ?? null,
        parentId: (record.get(FIELDS.parent) ?? [])[0] ?? null,
        namedBy: namingRecordIds(fields),
    };
}

/** A job's divisions, from its `Jobs."Job Divisions"` ids — one query per 50. */
export async function getJobDivisions(divisionIds) {
    return (await findChildRecords(TABLES.JOB_DIVISIONS, divisionIds)).map(recordToDivision);
}

/** Makes a division on `jobId`, under `parentId` on level 2 or under none on level 1. */
export async function createJobDivision({ jobId, parentId = null, name }) {
    const [record] = await base(TABLES.JOB_DIVISIONS).create([
        { fields: { [FIELDS.name]: name, [FIELDS.job]: [jobId], ...(parentId ? { [FIELDS.parent]: [parentId] } : {}) } },
    ]);
    return recordToDivision(record);
}

/** Renames a division — its name alone; its job and parent are written once, when it is made. */
export async function renameJobDivision(divisionId, name) {
    await base(TABLES.JOB_DIVISIONS).update([{ id: divisionId, fields: { [FIELDS.name]: name } }]);
}

/** Deletes a division, the batch form so an id of another table is refused (#444). */
export async function deleteJobDivision(divisionId) {
    await base(TABLES.JOB_DIVISIONS).destroy([divisionId]);
}
