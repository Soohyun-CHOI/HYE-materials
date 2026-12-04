"use client";

/**
 * EVERY `<select>` ON THIS FORM RESETS TO ITS PLACEHOLDER WHEN THE ACTION
 * RETURNS A REFUSAL, AND THE CAUSE IS WRITTEN DOWN HERE BECAUSE FINDING IT
 * TOOK PROBING THE DOM. React 19 resets a form once the action bound to it
 * settles; a controlled `<select>` has its selection set as a property and
 * carries no `selected` ATTRIBUTE, so `form.reset()` has nothing to fall back
 * to and lands on the first option. Measured rather than reasoned about — with a
 * `data-probe` attribute rendered beside `value`, React had rendered `value="01"`
 * on the first level of the category picker this form held from #367 to #723 while
 * the DOM read `""` and `selectedIndex` 0. **It is not this form's doing and was
 * not that picker's:** the `Unit` select it held until #723 did it too, and it
 * predates #367 by a year of issues, as do the Job and Vendor controls on
 * `app/prs/new/PRForm.js`, which binds its actions the same way. **Nothing is written wrongly, which is why it is
 * recorded rather than fixed:** the submission carries this component's state
 * through `itemsJson`, not the DOM's, so a second press of Save sends the values
 * the reader picked even while the controls look empty — what the refusal costs
 * is a screen emptier than the form it describes. `PRForm.js` was the exception
 * until #639: it sent two of its choices from their selects, so a second
 * press right after a refusal could send neither, and both go from state through
 * hidden inputs since. #367 made that path ordinary by
 * adding a refusal a signer could reach by half-picking a category; since #723 a
 * material is picked whole, in a dialog holding no `<select>`, and the quotation
 * is what is left here to reset. **If it is fixed, the fix belongs where the
 * action is bound to the form — here and in `PRForm.js`** — and not inside a
 * control that renders one row and can see neither the action nor the reset. **A form that keeps its fields through a
 * refusal exists since #449**: the asset registration — a dialog since #456,
 * `app/(assets)/asset-categories/RegistrationDialog.js` — submits through a handler of its own,
 * inside a transition, which React follows with no reset. What was read in react-dom
 * and measured for it is in `docs/notes/tools.md` (`Where a registration lands`), so a
 * fix here starts there rather than from another probe.
 */

import { useActionState, useState } from "react";
import { upload } from "@vercel/blob/client";
import { refuseOversizeUpload } from "@/lib/uploadLimit";
import { editAndContinueAction } from "./actions";
import MaterialPicker from "@/app/components/MaterialPicker";
import { itemLabel } from "@/lib/materialIdentity";

const inputClass = "rounded border border-zinc-300 px-2 py-1";
const EMPTY_NEW_QUOTATION = { file: { status: "idle" }, vendorQuotationCode: "" };

export default function EditAndContinueForm({
    prId,
    items,
    quotations,
    shippingFee,
    onCancel,
}) {
    const [state, formAction, pending] = useActionState(editAndContinueAction, null);
    // Issue #67 — quotationChoice encodes either an existing Quotation
    // ("existing:<recordId>") or one being added in this same session
    // ("new:<index>", resolved server-side once it has a real id), or ""
    // for none. Pre-filled from the item's actual current link — a PR
    // that started with exactly one Quotation already had every item
    // auto-linked to it at creation time (issue #67's first-quotation
    // path), so this reflects real state, not a UI-invented default;
    // going from 1 Quotation to 2 here must never silently change it.
    // #723 — a stored item names its material by its link and its line by its
    // frozen `Item Name`, which is the material's name, so a row opens picked with
    // no read. A row from before the catalog links none and opens on the line it
    // was raised with, so the item is still stated (#318); left unpicked, the
    // action leaves it as it is.
    const [rows, setRows] = useState(() =>
        items.map((it) => ({
            id: it.id,
            materialRecordId: it.material?.[0] || "",
            materialName: itemLabel(it),
            // A retroactive request's row (#674) keeps the unit its invoice item
            // charged in, whatever material it is given.
            keepsUnit: Boolean(it.invoiceItem?.[0]),
            unit: it.unit || "",
            qty: it.qty ?? "",
            unitPrice: it.unitPrice ?? "",
            remark: it.remark || "",
            quotationChoice: it.quotation?.[0] ? `existing:${it.quotation[0]}` : "",
        }))
    );
    // New Quotations being added in this edit session — same shape/upload
    // flow as the creation form's list (see app/prs/new/PRForm.js).
    const [newQuotations, setNewQuotations] = useState([]);
    // Issue #69 — the one PR-header-level field editable here, alongside
    // items; pre-filled from the PR's actual current value.
    const [shippingFeeValue, setShippingFeeValue] = useState(
        shippingFee != null ? String(shippingFee) : ""
    );

    function updateRow(index, field, value) {
        setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
    }

    // #723 — what the row shows once a material is picked. The action reads the
    // material again by id and takes neither the name nor the unit from here.
    function pickMaterial(index, material) {
        setRows((prev) =>
            prev.map((r, i) =>
                i === index
                    ? { ...r, materialRecordId: material.id, materialName: material.materialName, unit: r.keepsUnit ? r.unit : material.unit }
                    : r
            )
        );
    }

    function addQuotation() {
        setNewQuotations((prev) => [...prev, { ...EMPTY_NEW_QUOTATION }]);
    }

    function removeQuotation(index) {
        setNewQuotations((prev) => prev.filter((_, i) => i !== index));
        // Same reasoning as PRForm.js: a removed entry's index shifts
        // every later "new:" one down by one, and rows pointing at it no
        // longer have a valid target.
        const removedValue = `new:${index}`;
        setRows((prev) =>
            prev.map((r) => {
                if (r.quotationChoice === removedValue) return { ...r, quotationChoice: "" };
                if (r.quotationChoice.startsWith("new:")) {
                    const i = Number(r.quotationChoice.slice(4));
                    if (i > index) return { ...r, quotationChoice: `new:${i - 1}` };
                }
                return r;
            })
        );
    }

    function updateQuotationCode(index, value) {
        setNewQuotations((prev) =>
            prev.map((q, i) => (i === index ? { ...q, vendorQuotationCode: value } : q))
        );
    }

    async function handleQuotationFileChange(index, e) {
        const file = e.target.files?.[0];
        if (!file) return;

        setNewQuotations((prev) =>
            prev.map((q, i) => (i === index ? { ...q, file: { status: "uploading", filename: file.name } } : q))
        );
        try {
            refuseOversizeUpload(file);
            const blob = await upload(file.name, file, {
                access: "public",
                handleUploadUrl: "/api/quotations/upload",
            });
            setNewQuotations((prev) =>
                prev.map((q, i) =>
                    i === index ? { ...q, file: { status: "done", url: blob.url, filename: file.name } } : q
                )
            );
        } catch (err) {
            setNewQuotations((prev) =>
                prev.map((q, i) =>
                    i === index ? { ...q, file: { status: "error", filename: file.name, error: err.message } } : q
                )
            );
        }
    }

    // Same fallback labeling as PRForm.js/page.js: the Vendor Quotation
    // Code once entered, else a positional placeholder covering both
    // already-existing and newly-added entries in one continuous count.
    const quotationOptions = [
        ...quotations.map((q, i) => ({
            value: `existing:${q.id}`,
            label: q.vendorQuotationCode || `Quotation ${i + 1}`,
        })),
        ...newQuotations.map((q, i) => ({
            value: `new:${i}`,
            label: q.vendorQuotationCode || `Quotation ${quotations.length + i + 1}`,
        })),
    ];
    const showQuotationColumn = quotationOptions.length >= 2;
    const quotationsIncomplete = newQuotations.some((q) => q.file.status !== "done");

    return (
        <form
            action={formAction}
            className="space-y-3 rounded border border-zinc-300 p-4"
        >
            {state?.error && (
                <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {state.error}
                </p>
            )}
            <input type="hidden" name="prId" value={prId} />

            <div className="space-y-2">
                {rows.map((row, i) => {
                    return (
                    <div key={row.id} className="space-y-2 border-b border-zinc-200 pb-2">
                        {/*
                          * #723 — WHAT IS BEING BOUGHT IS A SIGNER'S TO CHANGE, as #367
                          * gave it back, and through the control the requester used:
                          * the catalog's material, picked whole, its name and unit
                          * following it rather than typed beside it, so the line the
                          * order prints cannot disagree with the material it links.
                          *
                          * A READ STATE IS NEVER REPLACED BY THE CONTROL THAT EDITS IT
                          * (#318): the material's name stands beside the opener whether
                          * or not the signer opens it.
                          */}
                        <MaterialPicker
                            value={row.materialName ? { id: row.materialRecordId, materialName: row.materialName } : null}
                            onChange={(material) => pickMaterial(i, material)}
                            label={`item ${i + 1}`}
                        />
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {/* The unit is the material's, or the invoice item's on a
                                retroactive request's row, and no row types one. */}
                            <input value={row.unit} placeholder="Unit" readOnly disabled className={`${inputClass} disabled:opacity-50`} />
                            <input
                                type="number"
                                value={row.qty}
                                onChange={(e) => updateRow(i, "qty", e.target.value)}
                                placeholder="Qty"
                                className={inputClass}
                            />
                            <input
                                type="number"
                                step="0.01"
                                value={row.unitPrice}
                                onChange={(e) => updateRow(i, "unitPrice", e.target.value)}
                                placeholder="Unit Price"
                                className={inputClass}
                            />
                            <input
                                value={row.remark}
                                onChange={(e) => updateRow(i, "remark", e.target.value)}
                                placeholder="Remark"
                                className={inputClass}
                            />
                        </div>
                        {showQuotationColumn && (
                            <div>
                                <label className="block text-xs text-zinc-500">Quotation</label>
                                <select
                                    value={row.quotationChoice}
                                    onChange={(e) => updateRow(i, "quotationChoice", e.target.value)}
                                    className={inputClass}
                                >
                                    <option value="">—</option>
                                    {quotationOptions.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                    );
                })}
            </div>

            <div>
                <h3 className="text-sm font-semibold">Quotations</h3>
                <p className="text-sm text-zinc-600">
                    Add a Quotation this PR didn&apos;t have yet — existing ones aren&apos;t editable here.
                </p>
                <div className="mt-2 space-y-3">
                    {newQuotations.map((q, i) => (
                        <div key={i} className="rounded border border-zinc-300 p-3">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-medium">
                                    {q.vendorQuotationCode || `Quotation ${quotations.length + i + 1}`}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => removeQuotation(i)}
                                    className="text-sm text-red-600"
                                >
                                    Remove
                                </button>
                            </div>
                            <div className="mt-2 space-y-2">
                                <input
                                    type="file"
                                    accept="application/pdf,image/jpeg,image/png"
                                    onChange={(e) => handleQuotationFileChange(i, e)}
                                    className="block text-sm"
                                />
                                {q.file.status === "uploading" && (
                                    <p className="text-sm text-zinc-500">Uploading {q.file.filename}...</p>
                                )}
                                {q.file.status === "done" && (
                                    <p className="text-sm text-green-700">
                                        Uploaded{" "}
                                        <a href={q.file.url} target="_blank" rel="noreferrer" className="underline">
                                            {q.file.filename}
                                        </a>
                                    </p>
                                )}
                                {q.file.status === "error" && (
                                    <p className="text-sm text-red-600">
                                        Upload failed: {q.file.error}. Try a different file, or remove this entry.
                                    </p>
                                )}
                                {q.file.status !== "done" && (
                                    <p className="text-sm text-zinc-500">
                                        A file is required for each quotation — attach one or remove this entry.
                                    </p>
                                )}
                                <input
                                    placeholder="Vendor Quotation Code (optional)"
                                    value={q.vendorQuotationCode}
                                    onChange={(e) => updateQuotationCode(i, e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                        </div>
                    ))}
                    <button
                        type="button"
                        onClick={addQuotation}
                        className="rounded border border-zinc-300 px-3 py-1 text-sm"
                    >
                        + Add another quotation
                    </button>
                </div>
            </div>

            <div>
                <label htmlFor="editShippingFee" className="block text-sm font-medium">
                    Shipping Fee (optional)
                </label>
                <input
                    type="number"
                    step="0.01"
                    id="editShippingFee"
                    name="shippingFee"
                    value={shippingFeeValue}
                    onChange={(e) => setShippingFeeValue(e.target.value)}
                    className="mt-1 w-full rounded border border-zinc-300 px-3 py-2"
                />
            </div>

            <div>
                <label htmlFor="editNotes" className="block text-sm font-medium">
                    Notes (optional)
                </label>
                <p className="text-xs text-zinc-500">
                    If you changed the Shipping Fee, explain why — this is saved to the edit history.
                </p>
                <textarea
                    id="editNotes"
                    name="notes"
                    rows={2}
                    className="mt-1 w-full rounded border border-zinc-300 px-3 py-2"
                />
            </div>

            <input type="hidden" name="itemsJson" value={JSON.stringify(rows)} />
            <input
                type="hidden"
                name="newQuotationsJson"
                value={JSON.stringify(
                    newQuotations.map((q) => ({
                        url: q.file.url,
                        filename: q.file.filename,
                        vendorQuotationCode: q.vendorQuotationCode,
                    }))
                )}
            />

            <div className="flex gap-2">
                <button
                    type="submit"
                    disabled={pending || quotationsIncomplete}
                    className="rounded bg-foreground px-4 py-2 text-background disabled:opacity-50"
                >
                    {pending
                        ? "Saving..."
                        : quotationsIncomplete
                          ? "Attach a file to every quotation..."
                          : "Save and continue"}
                </button>
                <button
                    type="button"
                    onClick={onCancel}
                    className="rounded border border-zinc-300 px-4 py-2"
                >
                    Cancel
                </button>
            </div>
        </form>
    );
}
