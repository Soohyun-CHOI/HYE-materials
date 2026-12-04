"use server";

import { refresh } from "next/cache";
import { withAdminAction } from "@/lib/authz";
import { withOpsLabel } from "@/lib/airtableOps";
import { JOB_DIVISION_COPY as COPY } from "@/lib/jobDivision";
import { addDivision, deleteDivision, renameDivision, saveDivisionLevelNames } from "@/lib/jobDivision.server";

/*
 * What the office's divisions page writes (#730): the names a job gives its levels, a division added,
 * renamed or deleted. The only writers of `Job Divisions` and of the two level names in the app.
 *
 * THE OFFICE'S, SO `withAdminAction`, as the page is. A refusal returns `{ error }`, since every call
 * site binds the return through `useActionState` (#185, `offline/action-refusal-shape.mjs`); the
 * refusal is written out in each export because that check reads it off the thunk.
 *
 * EVERY ANSWER REDRAWS THE PAGE (#378). A write lands on the page, which says what it did by showing
 * the job as it now stands (#321); a refusal may be about a page gone out of date — a division
 * deleted since, a level another press added — and the sentence stands beside the job as the base
 * holds it. The forms send from `onSubmit`, so a redraw keeps what was typed.
 *
 * WHAT A WRITE MAY BE IS ASKED OF THE BASE, NOT OF THE PAGE: `lib/jobDivision.server.js` reads the job
 * and its divisions under the job's lock and asks `lib/jobDivision.js`.
 */

/** A form's text field, or `""` for one absent or not text. */
function text(formData, name) {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
}

/** The page drawn again, and the answer the form shows: nothing, or the sentence. */
function answer(result) {
    refresh();
    if (result.missing) return { error: COPY.jobGone };
    if (result.refusal) return { error: result.refusal };
    return { done: true };
}

/** Runs a write, answering an Airtable failure with the one sentence for it. */
async function written(write) {
    try {
        return answer(await write());
    } catch (error) {
        console.error(`job divisions: ${error.message}`);
        return { error: COPY.notSaved };
    }
}

/** The names of a job's two levels, set, changed or cleared together. */
export const saveDivisionLevelNamesAction = withAdminAction(
    () => ({ error: COPY.notAuthorized }),
    async (prevState, formData) =>
        withOpsLabel("saveDivisionLevelNamesAction", () =>
            written(() => saveDivisionLevelNames(text(formData, "jobRecordId"), [text(formData, "level1Name"), text(formData, "level2Name")]))
        )
);

/** A division added on level 1, or on level 2 under `parentId`. */
export const addDivisionAction = withAdminAction(
    () => ({ error: COPY.notAuthorized }),
    async (prevState, formData) =>
        withOpsLabel("addDivisionAction", () =>
            written(() => addDivision(text(formData, "jobRecordId"), { parentId: text(formData, "parentId") || null, name: text(formData, "name") }))
        )
);

/** A division renamed, or deleted, by which of the row's two buttons was pressed. */
export const changeDivisionAction = withAdminAction(
    () => ({ error: COPY.notAuthorized }),
    async (prevState, formData) =>
        withOpsLabel("changeDivisionAction", () => {
            const jobRecordId = text(formData, "jobRecordId");
            const divisionId = text(formData, "divisionId");
            return written(() =>
                text(formData, "intent") === "delete"
                    ? deleteDivision(jobRecordId, { divisionId })
                    : renameDivision(jobRecordId, { divisionId, name: text(formData, "name") })
            );
        })
);
