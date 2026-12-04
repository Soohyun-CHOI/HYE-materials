"use client";

import { startTransition, useActionState, useState } from "react";
import CategoryPicker from "@/app/components/CategoryPicker";
import { GC_COPY, GC_REQUEST_COPY } from "@/lib/gcRequest";
import { GC_MATERIAL_CODE_COPY } from "@/lib/gcMaterialCode";
import { useGcMaterialCodeLookups } from "@/lib/gcMaterialCodeLookup";
import { CANONICAL_UNITS } from "@/lib/units";
import { useReaderTimeZone, useReaderToday } from "../[materialId]/readerDay";
import { recordGcRequestAction } from "./actions";

const FIELDS = GC_REQUEST_COPY.fields;
const LOOKUP = GC_MATERIAL_CODE_COPY.lookup;
const inputClass = "mt-1 w-full rounded border border-zinc-300 px-3 py-2";
/** The material list's last option: a material the number does not stand for yet (#725). */
const ANOTHER = "another";

/**
 * Record a request to GC (#693): the material through the catalog's four levels, then its size, maker
 * and unit — the identity `upsertMaterial` finds or makes, as a delivery recorded with no order names
 * one (#277) — then how much, the day the GC was asked, its number for the request and a note. The
 * leaf code is the fourth level's, set only once the three above it are, and the server looks it up.
 *
 * #699 — TO ONE OF THE JOB'S GCs, NAMED WHERE THE JOB HAS ONE AND ASKED WHERE IT HAS SEVERAL, AND
 * STARTING AT THE GC'S NUMBER FOR THE MATERIAL. The number is looked up as it is typed
 * (`lib/gcMaterialCodeLookup.js`): one the GC has names its material here and the four levels, size,
 * maker and unit are not asked; one it has none for is named through them, and the pair is kept for
 * the GC when the request is recorded. The server reads the number again either way.
 *
 * #725 — A NUMBER THE GC HAS OFFERS EVERY MATERIAL IT STANDS FOR, AND ONE MORE. A GC numbers one
 * product alike from several makers, so the materials come as a list, each told apart by its maker,
 * part number and unit: the one alone starts picked, several start on `Select a material…`, and the
 * last option names another material through the catalog, for which the number is kept beside them.
 * The pick is sent as `materialRecordId`, and the catalog's naming only where it is the last option.
 *
 * EVERY FIELD IS HELD HERE AND THE FORM IS SENT FROM `onSubmit`, `IssueForm`'s shape: a form action
 * resets the form when it returns, and a refusal must keep what was picked and typed. A request that
 * stood arrives on the material's page (#321), so the form says nothing of its own.
 */
export default function RequestToGcForm({ jobRecordId, gcs, categories }) {
    const [state, formAction, pending] = useActionState(recordGcRequestAction, null);
    const [gcPick, setGcPick] = useState("");
    const [gcMaterialCode, setGcMaterialCode] = useState("");
    const [materialPick, setMaterialPick] = useState("");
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

    const gcRecordId = gcs.length === 1 ? gcs[0].id : gcs.some((gc) => gc.id === gcPick) ? gcPick : "";
    const gcName = gcs.find((gc) => gc.id === gcRecordId)?.gcName ?? "";
    const answer = useGcMaterialCodeLookups({ gcRecordId, codes: [gcMaterialCode] })(gcMaterialCode);
    const known = answer.status === "known";
    const offered = known ? answer.materials : [];
    // What the list shows picked: the reader's pick while this number offers it, else the one material
    // a number standing for one alone stands for, else none.
    const pick =
        materialPick === ANOTHER || offered.some((m) => m.materialRecordId === materialPick)
            ? materialPick
            : offered.length === 1
              ? offered[0].materialRecordId
              : "";
    const picked = offered.find((m) => m.materialRecordId === pick) ?? null;
    const viaCatalog = ["unknown", "failed"].includes(answer.status) || (known && pick === ANOTHER);
    const qtyUnit = picked ? picked.unit : viaCatalog ? unit : "";

    function handleSubmit(event) {
        event.preventDefault();
        if (pending) return; // a second press while the first is on its way
        const form = new FormData(event.currentTarget);
        startTransition(() => formAction(form));
    }

    return (
        <form onSubmit={handleSubmit} className="mt-6 max-w-2xl space-y-4 rounded border border-zinc-200 p-4">
            <input type="hidden" name="jobRecordId" value={jobRecordId} />
            <input type="hidden" name="gcRecordId" value={gcRecordId} />
            {/* The material picked from the ones the number stands for (#725), or the catalog's naming — never both. */}
            <input type="hidden" name="materialRecordId" value={picked?.materialRecordId ?? ""} />
            <input type="hidden" name="categoryCode" value={viaCatalog ? codes[3] ?? "" : ""} />
            <input type="hidden" name="timeZone" value={timeZone} />
            {state?.error ? (
                <p role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {state.error}
                </p>
            ) : null}
            {gcs.length === 1 ? (
                <p className="text-sm">
                    {GC_COPY.label}: <span className="font-medium">{gcs[0].gcName}</span>
                </p>
            ) : (
                <div>
                    <label htmlFor="gc-gc" className="block text-sm font-medium">
                        {GC_COPY.label}
                    </label>
                    <select id="gc-gc" value={gcPick} onChange={(e) => setGcPick(e.target.value)} className={inputClass}>
                        <option value="">{GC_COPY.placeholder}</option>
                        {gcs.map((gc) => (
                            <option key={gc.id} value={gc.id}>
                                {gc.gcName}
                            </option>
                        ))}
                    </select>
                </div>
            )}
            <div>
                <label htmlFor="gc-material-code" className="block text-sm font-medium">
                    {GC_MATERIAL_CODE_COPY.field}
                </label>
                <input
                    id="gc-material-code"
                    name="gcMaterialCode"
                    autoComplete="off"
                    value={gcMaterialCode}
                    onChange={(e) => setGcMaterialCode(e.target.value)}
                    className={inputClass}
                />
                {answer.status === "looking" && <p className="mt-1 text-xs text-zinc-500">{LOOKUP.looking}</p>}
                {known && (
                    <div className="mt-1">
                        <label htmlFor="gc-material" className="block text-sm text-zinc-500">
                            {LOOKUP.known(gcName)}
                        </label>
                        <select id="gc-material" value={pick} onChange={(e) => setMaterialPick(e.target.value)} className={inputClass}>
                            {offered.length > 1 && <option value="">{LOOKUP.pick}</option>}
                            {offered.map((material) => (
                                <option key={material.materialRecordId} value={material.materialRecordId}>
                                    {LOOKUP.option(material)}
                                </option>
                            ))}
                            <option value={ANOTHER}>{LOOKUP.another}</option>
                        </select>
                        {pick === ANOTHER && <p className="mt-1 text-xs text-zinc-500">{LOOKUP.anotherHint(gcName)}</p>}
                    </div>
                )}
                {answer.status === "unknown" && <p className="mt-1 text-xs text-zinc-500">{LOOKUP.unknown(gcName)}</p>}
                {answer.status === "failed" && <p className="mt-1 text-xs text-amber-700">{LOOKUP.failed}</p>}
            </div>
            {viaCatalog && (
                <>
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
                </>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                    <label htmlFor="gc-qty" className="block text-sm font-medium">
                        {FIELDS.qty}
                        {qtyUnit ? ` (${qtyUnit})` : ""}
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
