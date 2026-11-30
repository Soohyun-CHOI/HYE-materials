"use client";

import { startTransition, useActionState, useState } from "react";
import CategoryPicker from "@/app/components/CategoryPicker";
import { GC_REQUEST_COPY } from "@/lib/gcRequest";
import { CANONICAL_UNITS } from "@/lib/units";
import { useReaderTimeZone, useReaderToday } from "../[materialId]/readerDay";
import { recordGcRequestAction } from "./actions";

const FIELDS = GC_REQUEST_COPY.fields;
const inputClass = "mt-1 w-full rounded border border-zinc-300 px-3 py-2";

/**
 * Record a request to GC (#693): the material through the catalog's four levels, then its size, maker
 * and unit — the identity `upsertMaterial` finds or makes, as a delivery recorded with no order names
 * one (#277) — then how much, the day the GC was asked, its number for the request and a note. The
 * leaf code is the fourth level's, set only once the three above it are, and the server looks it up.
 *
 * EVERY FIELD IS HELD HERE AND THE FORM IS SENT FROM `onSubmit`, `IssueForm`'s shape: a form action
 * resets the form when it returns, and a refusal must keep what was picked and typed. A request that
 * stood arrives on the material's page (#321), so the form says nothing of its own.
 */
export default function RequestToGcForm({ jobRecordId, categories }) {
    const [state, formAction, pending] = useActionState(recordGcRequestAction, null);
    const [codes, setCodes] = useState(["", "", "", ""]);
    const [size, setSize] = useState("");
    const [maker, setMaker] = useState("");
    const [unit, setUnit] = useState("");
    const [qty, setQty] = useState("");
    const [typedDate, setTypedDate] = useState(null);
    const [gcRequestCode, setGcRequestCode] = useState("");
    const [notes, setNotes] = useState("");
    const today = useReaderToday();
    const timeZone = useReaderTimeZone();
    const requestedDate = typedDate ?? today;

    function handleSubmit(event) {
        event.preventDefault();
        if (pending) return; // a second press while the first is on its way
        const form = new FormData(event.currentTarget);
        startTransition(() => formAction(form));
    }

    return (
        <form onSubmit={handleSubmit} className="mt-6 max-w-2xl space-y-4 rounded border border-zinc-200 p-4">
            <input type="hidden" name="jobRecordId" value={jobRecordId} />
            <input type="hidden" name="categoryCode" value={codes[3] ?? ""} />
            <input type="hidden" name="timeZone" value={timeZone} />
            {state?.error ? (
                <p role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {state.error}
                </p>
            ) : null}
            <CategoryPicker categories={categories} codes={codes} onChange={setCodes} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                    <label htmlFor="gc-size" className="block text-sm font-medium">
                        {FIELDS.size}
                    </label>
                    <input id="gc-size" name="size" autoComplete="off" value={size} onChange={(e) => setSize(e.target.value)} className={inputClass} />
                </div>
                <div>
                    <label htmlFor="gc-maker" className="block text-sm font-medium">
                        {FIELDS.maker}
                    </label>
                    <input id="gc-maker" name="maker" autoComplete="off" value={maker} onChange={(e) => setMaker(e.target.value)} className={inputClass} />
                </div>
                <div>
                    <label htmlFor="gc-unit" className="block text-sm font-medium">
                        {FIELDS.unit}
                    </label>
                    <select id="gc-unit" name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={inputClass}>
                        <option value="">{FIELDS.unitPlaceholder}</option>
                        {CANONICAL_UNITS.map((u) => (
                            <option key={u} value={u}>
                                {u}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                    <label htmlFor="gc-qty" className="block text-sm font-medium">
                        {FIELDS.qty}
                        {unit ? ` (${unit})` : ""}
                    </label>
                    <input id="gc-qty" name="qty" inputMode="numeric" autoComplete="off" value={qty} onChange={(e) => setQty(e.target.value)} className={inputClass} />
                </div>
                <div>
                    <label htmlFor="gc-date" className="block text-sm font-medium">
                        {FIELDS.date}
                    </label>
                    <input
                        id="gc-date"
                        name="requestedDate"
                        type="date"
                        max={today || undefined}
                        value={requestedDate}
                        onChange={(e) => setTypedDate(e.target.value)}
                        className={inputClass}
                    />
                </div>
                <div>
                    <label htmlFor="gc-code" className="block text-sm font-medium">
                        {FIELDS.code} <span className="font-normal text-zinc-500">{FIELDS.optional}</span>
                    </label>
                    <input
                        id="gc-code"
                        name="gcRequestCode"
                        autoComplete="off"
                        value={gcRequestCode}
                        onChange={(e) => setGcRequestCode(e.target.value)}
                        className={inputClass}
                    />
                </div>
            </div>
            <div>
                <label htmlFor="gc-notes" className="block text-sm font-medium">
                    {FIELDS.notes} <span className="font-normal text-zinc-500">{FIELDS.optional}</span>
                </label>
                <textarea id="gc-notes" name="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
            </div>
            <button type="submit" disabled={pending} className="rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-60">
                {pending ? GC_REQUEST_COPY.busy : GC_REQUEST_COPY.submit}
            </button>
        </form>
    );
}
