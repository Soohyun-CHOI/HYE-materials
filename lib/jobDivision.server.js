// A job's divisions, read and written (#730): every write the office's divisions page makes, each one
// judged by `lib/jobDivision.js` against the job and its divisions as the base holds them now.
//
// READ, JUDGED, WRITTEN, UNDER THE JOB'S LOCK. Each write takes `job-divisions::{job id}` and reads the
// job and all of its divisions inside it, so two presses in one process take turns and the second is
// judged with the first's result: a name taken a moment ago, a division just deleted, a level just
// added. A page's own copy is never trusted, since it went stale when it arrived. Two processes may
// still each find a name free and each make a row — two divisions of one name beside each other,
// which the office deletes one of. Not observed; the office keeps a job's divisions from one page.
//
// THE JOB IS FOUND BY THE RECORD ID ITS FORM SENDS, THROUGH A SELECT SCOPED TO `Jobs`
// (`getJobForDivisions`), and a division by being among that job's own divisions — so an id from
// another job or another table is a division that is not there, and nothing is written.
//
// NO SENTENCE IS BUILT HERE BUT THE RULE MODULE'S: each function hands back `{ refusal }`, the
// module's words, or `{ done: true }`. A job that is not one is `{ refusal: null, missing: true }`,
// which the page answers as it answers any job it does not hold.

import { withKeyLock } from "./airtable/client";
import { getJobForDivisions, setJobDivisionLevelNames } from "./airtable/jobs";
import { createJobDivision, deleteJobDivision, getJobDivisions, renameJobDivision } from "./airtable/jobDivisions";
import {
    DIVISION_LEVEL_NAME_FIELDS,
    addDivisionRefusal,
    deleteDivisionRefusal,
    divisionNameOf,
    levelNamesRefusal,
    renameDivisionRefusal,
} from "./jobDivision";

/** The divisions of a job a page already holds, read once. */
export async function readJobDivisions(job) {
    return getJobDivisions(job?.jobDivisions ?? []);
}

/** Runs `write` on the job and its divisions as they stand, under the job's lock. */
function underJob(jobRecordId, write) {
    const id = typeof jobRecordId === "string" ? jobRecordId : "";
    return withKeyLock(`job-divisions::${id}`, async () => {
        const job = id ? await getJobForDivisions(id) : null;
        if (!job) return { refusal: null, missing: true };
        const divisions = await getJobDivisions(job.jobDivisions);
        return write(job, divisions);
    });
}

/** Sets, renames or clears the names of a job's two levels. */
export async function saveDivisionLevelNames(jobRecordId, names) {
    return underJob(jobRecordId, async (job, divisions) => {
        const refusal = levelNamesRefusal(job, divisions, names);
        if (refusal) return { refusal };
        const [first, second] = [divisionNameOf(names?.[0]), divisionNameOf(names?.[1])];
        await setJobDivisionLevelNames(job.id, { [DIVISION_LEVEL_NAME_FIELDS[0]]: first, [DIVISION_LEVEL_NAME_FIELDS[1]]: second });
        return { done: true };
    });
}

/** Adds a division on level 1, or on level 2 under `parentId`. */
export async function addDivision(jobRecordId, { parentId = null, name }) {
    return underJob(jobRecordId, async (job, divisions) => {
        const refusal = addDivisionRefusal(job, divisions, { parentId, name });
        if (refusal) return { refusal };
        await createJobDivision({ jobId: job.id, parentId, name: divisionNameOf(name) });
        return { done: true };
    });
}

/** Renames one of the job's divisions. */
export async function renameDivision(jobRecordId, { divisionId, name }) {
    return underJob(jobRecordId, async (job, divisions) => {
        const refusal = renameDivisionRefusal(job, divisions, { divisionId, name });
        if (refusal) return { refusal };
        await renameJobDivision(divisionId, divisionNameOf(name));
        return { done: true };
    });
}

/** Deletes one of the job's divisions. */
export async function deleteDivision(jobRecordId, { divisionId }) {
    return underJob(jobRecordId, async (job, divisions) => {
        const refusal = deleteDivisionRefusal(job, divisions, { divisionId });
        if (refusal) return { refusal };
        await deleteJobDivision(divisionId);
        return { done: true };
    });
}
