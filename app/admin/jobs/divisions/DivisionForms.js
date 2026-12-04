"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { JOB_DIVISION_COPY as COPY } from "@/lib/jobDivision";
import { addDivisionAction, changeDivisionAction, saveDivisionLevelNamesAction } from "./actions";

// EVERY IMPORT HERE MUST BE CLIENT-SAFE: importing a module EXECUTES it, and anything reaching
// lib/airtable/client.js throws in the browser. `lib/jobDivision.js` is pure;
// scripts/tests/offline/client-import-safety.mjs fails the mistake.

/*
 * The office's divisions page's three forms (#730): a job's level names, a division added, and a
 * division renamed or deleted. Drawn with the elements the office's other undrawn forms use, since no
 * design has drawn this page: the job's page (#487) is where it goes once one does.
 *
 * SENT FROM `onSubmit` RATHER THAN AS THE FORM'S `action`: a form action resets the form once it
 * returns, and a refusal keeps what was typed — `AddressCorrectionForm`'s reason. Every answer redraws
 * the page from the base (`actions.js`), which is how a write says what it did.
 */

const INPUT = "w-full rounded border border-zinc-300 px-3 py-2";
const BUTTON = "rounded border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-50";
const PRIMARY = "rounded bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-50";

/** The sentence an action answered with, under the form that sent it. */
function Refusal({ state }) {
    return state?.error ? (
        <p role="alert" className="mt-1 text-sm text-red-700">
            {state.error}
        </p>
    ) : null;
}

/** `formAction` sent with the form's fields and the button pressed, once at a time. */
function useSubmit(formAction, pending) {
    return (event) => {
        event.preventDefault();
        if (pending) return; // a second press while the first is on its way
        const form = new FormData(event.currentTarget, event.nativeEvent.submitter ?? undefined);
        startTransition(() => formAction(form));
    };
}

/** The names the job gives its two levels: setting one adds the level, clearing it removes it. */
export function LevelNamesForm({ jobRecordId, levelNames }) {
    const [state, formAction, pending] = useActionState(saveDivisionLevelNamesAction, null);
    const submit = useSubmit(formAction, pending);
    return (
        <form onSubmit={submit} className="mt-3 space-y-3">
            <input type="hidden" name="jobRecordId" value={jobRecordId} />
            {[1, 2].map((level) => (
                <div key={level}>
                    <label htmlFor={`level${level}Name`} className="block text-sm font-medium">
                        {COPY.levelName(level)}
                    </label>
                    <input id={`level${level}Name`} name={`level${level}Name`} defaultValue={levelNames[level - 1] ?? ""} className={`mt-1 ${INPUT}`} />
                </div>
            ))}
            <p className="text-xs text-zinc-500">{COPY.levelsHint}</p>
            <Refusal state={state} />
            <button type="submit" disabled={pending} className={PRIMARY}>
                {COPY.saveLevels}
            </button>
        </form>
    );
}

/** One division: its name, saved as typed, and its deletion. */
export function DivisionRow({ jobRecordId, division }) {
    const [state, formAction, pending] = useActionState(changeDivisionAction, null);
    const submit = useSubmit(formAction, pending);
    return (
        <form onSubmit={submit}>
            <input type="hidden" name="jobRecordId" value={jobRecordId} />
            <input type="hidden" name="divisionId" value={division.id} />
            <div className="flex items-center gap-2">
                <input name="name" aria-label={COPY.divisionName} defaultValue={division.name} className={INPUT} />
                <button type="submit" name="intent" value="rename" disabled={pending} className={BUTTON}>
                    {COPY.save}
                </button>
                <button type="submit" name="intent" value="delete" disabled={pending} className={BUTTON}>
                    {COPY.delete}
                </button>
            </div>
            <Refusal state={state} />
        </form>
    );
}

/** A new division on level 1, or on level 2 under `parentId`; the field empties once it is added. */
export function AddDivisionForm({ jobRecordId, parentId = null, levelName }) {
    const [state, formAction, pending] = useActionState(addDivisionAction, null);
    const submit = useSubmit(formAction, pending);
    const formRef = useRef(null);
    // Keyed on the state object, a new one per answer, so two adds in a row each empty the field.
    useEffect(() => {
        if (state?.done) formRef.current?.reset();
    }, [state]);
    return (
        <form ref={formRef} onSubmit={submit}>
            <input type="hidden" name="jobRecordId" value={jobRecordId} />
            {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
            <div className="flex items-center gap-2">
                <input name="name" aria-label={COPY.newDivision(levelName)} placeholder={COPY.newDivision(levelName)} className={INPUT} />
                <button type="submit" disabled={pending} className={BUTTON}>
                    {COPY.add}
                </button>
            </div>
            <Refusal state={state} />
        </form>
    );
}
