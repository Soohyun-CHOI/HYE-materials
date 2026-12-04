"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import { refuseOversizeUpload } from "@/lib/uploadLimit";
import { updateInvoiceAction } from "../actions";
import { ACCEPTANCE_COPY, ITEM_VARIANCE_KINDS, VARIANCE_COPY, checkTotalsDiffer } from "@/lib/variance";
import {
    INVOICE_SPREAD_COPY,
    NOT_ON_PO_KEY,
    shareLabel,
    splitSum,
    spreadInvoiceItems,
    spreadSignature,
    spreadWarnings,
} from "@/lib/invoiceSpread";
import InvoiceItemSplit from "../../InvoiceItemSplit";
// #673 — why the totals differ, asked under them while they do, as on the entry form.
import TotalsReason from "../../TotalsReason";
import { invoiceSum, refusesTotalsReason, storedReasonHolds } from "@/lib/invoiceTotals";
import { RETROACTIVE_COPY } from "@/lib/retroactiveRequest";
import { CANONICAL_UNITS } from "@/lib/units";

const inputClass =
    "rounded border border-zinc-300 px-2 py-1";
const fieldClass =
    "mt-1 w-full rounded border border-zinc-300 px-3 py-2 disabled:opacity-50";

// Issue #117 Tier 1 — edit an invoice's header fields and the VALUES of its
// existing items. Size/Maker/Unit are frozen copies from the linked PO Item
// (reference-only, shown disabled), and adding/removing items is out of scope here
// (delete + recreate for those).
//
// #660 — AN ITEM IS THE VENDOR'S AS IT WAS WRITTEN. The page hands down each item
// (`Invoice Items."Position"`) with the ordered items it may be on — its material at its
// ordered price, on the invoice's orders (`lib/invoiceSpread.js:positionCandidates`) — and its
// saved split over them. The name, the unit price and the remark are the item's, written on
// every share.
//
// #665 — ONE QUANTITY, AND ITS SPLIT BY PO FOLDED UNDER IT, as the entry form draws an item
// (`../../InvoiceItemSplit.js`). An item is in one of three states (`mode`): `saved`, its split
// as stored; `poured`, its quantity changed and spread again oldest order first, as the entry
// form spreads; `hand`, its split set in the open boxes, which has to add up to the quantity.
// The figures are the page's — the ordered items as other invoices left them — and only the
// reader's changes are state, so a save refused because the figures moved refreshes the page
// and keeps them. `updateInvoiceAction` spreads every item again over a fresh read and writes
// only what this form showed.
//
// #674 — AN ITEM NOT ON A PO (`notOnPO`) HAS NO SPLIT: its name, size, maker, unit and quantity
// are typed, as on the entry form, and saved as typed (`mode: "typed"`). An invoice charging no
// order also takes its Job here, from `jobs`, which the page hands down only for such an invoice.
//
// #672 — AND THE VENDOR'S CORRECTED INVOICE. A variance raised with the vendor ends when the
// vendor sends the invoice again and the office enters it over this one: the new file here, the
// new figures in the fields, saved together in one press (`updateInvoiceAction`), so the file
// and what was typed from it never stand apart. The upload is the entry form's — its size guard,
// its route, its words — and a save waits for it; a save with no new file keeps the one on file.
//
// #673 — AND THE TOTALS, ASKED AS THE ENTRY FORM ASKS THEM. The four figures of the sum are
// state, so the calculated total under the items follows them, and while it differs from the
// Invoice Total the reason is asked under it. The stored reason is shown while the difference it
// was given for stands; one the figures change is asked again, unless the reader has chosen.
const splitParts = (split) => Object.entries(split || {}).map(([orderedItemId, qty]) => ({ orderedItemId, qty }));

// The saved shares the split shows and changes: those on an ordered item the item may be on.
// Any other — only a hand edit in Airtable makes one — is drawn and kept as it is.
const savedOn = (p) => p.saved.filter((s) => s.orderedItemId && p.within.includes(s.orderedItemId));
const keptAsIs = (p) => p.saved.filter((s) => !s.orderedItemId || !p.within.includes(s.orderedItemId));
// An item's quantity: the saved split's total until the reader changes it. Read off the page and
// not kept, so a refusal that refreshes the page shows what is saved now.
const quantityOf = (p, it) =>
    it.mode === "saved" ? String(savedOn(p).reduce((sum, s) => sum + (s.qty || 0), 0)) : it.qty;
// #674 — the spread an item not on a PO takes: none, as on the entry form.
const NOT_ON_PO_ENTRY = { key: NOT_ON_PO_KEY, qty: 0 };

export default function EditInvoiceForm({ invoice, positions, orderedItems, vendors, jobs }) {
    const [state, formAction, pending] = useActionState(updateInvoiceAction, null);
    // #673 — the four figures the calculated total is summed from, as typed.
    const [invoiceTotal, setInvoiceTotal] = useState(String(invoice.invoiceTotal ?? ""));
    const [shippingFee, setShippingFee] = useState(String(invoice.shippingFee ?? 0));
    const [tariff, setTariff] = useState(String(invoice.tariff ?? ""));
    const [salesTax, setSalesTax] = useState(String(invoice.salesTax ?? ""));
    // The reason and what `Other` is, once the reader has touched them; null until then.
    const [pickedReason, setPickedReason] = useState(null);
    const [typedNotes, setTypedNotes] = useState(null);
    // #672 — the corrected invoice, as the entry form holds its file: idle, uploading, done, error.
    const [newFile, setNewFile] = useState({ status: "idle" });
    async function acceptFile(file) {
        if (!file) return;
        setNewFile({ status: "uploading", filename: file.name });
        try {
            refuseOversizeUpload(file);
            const blob = await upload(file.name, file, {
                access: "public",
                handleUploadUrl: "/api/invoices/upload",
            });
            setNewFile({ status: "done", url: blob.url, filename: file.name });
        } catch (err) {
            setNewFile({ status: "error", filename: file.name, error: err.message });
        }
    }
    const currentFileName = invoice.file?.[0]?.filename ?? null;
    // #665 — THE ACTION IS HANDED THE FORM RATHER THAN TAKING IT, so React's reset of a form
    // after its action has no form to reset. Taking it, a refusal put every header field back
    // on its `defaultValue` — the saved one — while the items, which are state, kept what was
    // typed: a save refused as out of date lost the reader's header changes. The entry form's
    // shape.
    function handleSubmit(event) {
        event.preventDefault();
        if (pending) return; // a second press while the first is on its way
        if (newFile.status === "uploading") return; // #672 — the corrected file is not on our store yet
        const form = new FormData(event.currentTarget);
        startTransition(() => formAction(form));
    }

    const [items, setItems] = useState(
        positions.map((p) => ({
            itemName: p.itemName ?? "",
            unitPrice: p.unitPrice ?? "",
            remark: p.remark ?? "",
            size: p.size ?? "",
            maker: p.maker ?? "",
            unit: p.unit ?? "",
            qty: p.notOnPO ? String(p.saved[0]?.qty ?? "") : "",
            mode: p.notOnPO ? "typed" : "saved",
            split: null,
            splitOpen: false,
        }))
    );

    // Each item's spread: the saved split, the quantity poured, or the hand split — every item
    // in the order written, each taking what the ones above it left, as on the entry form.
    const spread = spreadInvoiceItems({
        entries: positions.map((p, i) => {
            if (p.notOnPO) return NOT_ON_PO_ENTRY;
            const it = items[i];
            const split =
                it.mode === "saved"
                    ? savedOn(p).map((s) => ({ orderedItemId: s.orderedItemId, qty: s.qty }))
                    : it.mode === "hand"
                      ? splitParts(it.split)
                      : null;
            return { key: p.key, within: p.within, qty: parseFloat(quantityOf(p, it)) || 0, ...(split ? { split } : {}) };
        }),
        orderedItems,
    });

    function updateItem(index, field, value) {
        setItems((prev) =>
            prev.map((it, i) => {
                if (i !== index) return it;
                // A new quantity is poured again, oldest order first.
                return field === "qty" && it.mode !== "typed"
                    ? { ...it, qty: value, mode: "poured", split: null }
                    : { ...it, [field]: value };
            })
        );
    }

    // One order's box in an open split. The first change takes the split as shown and sets the
    // one box, so the other orders keep what the reader was looking at.
    function updateShare(index, orderedItemId, value) {
        const current =
            items[index].mode === "hand"
                ? items[index].split
                : Object.fromEntries((spread[index]?.candidates || []).map((c) => [c.orderedItem.id, String(c.qty)]));
        setItems((prev) =>
            prev.map((it, i) =>
                i === index
                    ? {
                          ...it,
                          qty: quantityOf(positions[i], it),
                          mode: "hand",
                          split: { ...current, [orderedItemId]: value },
                      }
                    : it
            )
        );
    }

    // #673 — and a share a hand edit left on no order the item may be on, which the save keeps
    // and Airtable's `Items Subtotal` counts, so the sum here is the one the action judges.
    const itemsSubtotal = items.reduce((sum, it, i) => {
        const p = positions[i];
        const kept = p.notOnPO ? 0 : keptAsIs(p).reduce((qty, s) => qty + (s.qty || 0), 0);
        return sum + ((parseFloat(quantityOf(p, it)) || 0) + kept) * (parseFloat(it.unitPrice) || 0);
    }, 0);
    // #673 — the entry form's comparison, over the same sum the action judges the save with.
    const calculatedTotal = invoiceSum({
        itemsSubtotal,
        shippingFee: parseFloat(shippingFee),
        tariff: parseFloat(tariff),
        salesTax: parseFloat(salesTax),
    });
    const totalsCompared = invoiceTotal !== "" && !Number.isNaN(parseFloat(invoiceTotal));
    const totalsMismatch = totalsCompared && checkTotalsDiffer(parseFloat(invoiceTotal), calculatedTotal);
    const reasonHolds = storedReasonHolds(invoice, parseFloat(invoiceTotal), calculatedTotal);
    const totalsReason = pickedReason ?? (reasonHolds ? invoice.totalsReason : "");
    const totalsReasonNotes = typedNotes ?? (reasonHolds ? invoice.totalsReasonNotes : "");

    return (
        <form onSubmit={handleSubmit} className="mt-6 space-y-8">
            {/* #673 — a refusal for want of a reason is drawn beside the reason instead. */}
            {state?.error && !refusesTotalsReason(state) && (
                <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {state.error}
                </p>
            )}

            <div className="space-y-4">
                <div>
                    <label htmlFor="vendorId" className="block text-sm font-medium">
                        Vendor
                    </label>
                    <select
                        id="vendorId"
                        name="vendorId"
                        defaultValue={invoice.vendor?.[0] || ""}
                        required
                        className={fieldClass}
                    >
                        <option value="" disabled>
                            Select a Vendor
                        </option>
                        {vendors.map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.vendorName}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label htmlFor="vendorInvoiceCode" className="block text-sm font-medium">
                        Vendor Invoice # (optional)
                    </label>
                    <input
                        id="vendorInvoiceCode"
                        name="vendorInvoiceCode"
                        defaultValue={invoice.vendorInvoiceCode || ""}
                        className={fieldClass}
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="issueDate" className="block text-sm font-medium">
                            Issue Date
                        </label>
                        <input
                            type="date"
                            id="issueDate"
                            name="issueDate"
                            defaultValue={invoice.issueDate || ""}
                            required
                            className={fieldClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="dueDate" className="block text-sm font-medium">
                            Due Date (optional)
                        </label>
                        <input
                            type="date"
                            id="dueDate"
                            name="dueDate"
                            defaultValue={invoice.dueDate || ""}
                            className={fieldClass}
                        />
                    </div>
                </div>

                <div>
                    <label htmlFor="invoiceTotal" className="block text-sm font-medium">
                        Invoice Total
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        id="invoiceTotal"
                        name="invoiceTotal"
                        value={invoiceTotal}
                        onChange={(e) => setInvoiceTotal(e.target.value)}
                        required
                        className={fieldClass}
                    />
                    <p className="mt-1 text-xs text-zinc-500">
                        The figure printed on the vendor&apos;s invoice. Editing it re-checks
                        it against our calculated total.
                    </p>
                </div>

                {/* #283 — Sales Tax joins the group Tariff is already in, and it
                    follows THIS screen's convention rather than the create form's:
                    an always-visible optional field with a placeholder saying what
                    blank means. The two screens differ on purpose — a correction
                    screen shows every correctable value, including the ones this
                    invoice does not have, while a create form asks only for what
                    the document in front of the reader actually states. Moving
                    either convention onto the other screen was considered and
                    declined. A third field in a two-column grid is a third column. */}
                <div className="grid grid-cols-3 gap-4">
                    <div>
                        <label htmlFor="shippingFee" className="block text-sm font-medium">
                            Shipping Fee
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            id="shippingFee"
                            name="shippingFee"
                            value={shippingFee}
                            onChange={(e) => setShippingFee(e.target.value)}
                            className={fieldClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="tariff" className="block text-sm font-medium">
                            Tariff (optional)
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            id="tariff"
                            name="tariff"
                            value={tariff}
                            onChange={(e) => setTariff(e.target.value)}
                            placeholder="Leave blank if none"
                            className={fieldClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="salesTax" className="block text-sm font-medium">
                            Sales Tax (optional)
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            id="salesTax"
                            name="salesTax"
                            value={salesTax}
                            onChange={(e) => setSalesTax(e.target.value)}
                            placeholder="Leave blank if none"
                            className={fieldClass}
                        />
                    </div>
                </div>
            </div>

            {/* #672 — the vendor's corrected invoice, replacing the file on save. */}
            <div>
                <h2 className="text-lg font-semibold">Invoice File</h2>
                <p className="text-sm text-zinc-600">
                    If the vendor sent a corrected invoice, attach it here and update the figures below.
                    It replaces the current file when you save.
                </p>
                <div className="mt-2 space-y-2">
                    {currentFileName && <p className="text-sm text-zinc-500">Current file: {currentFileName}</p>}
                    <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        onChange={(e) => acceptFile(e.target.files?.[0])}
                        className="block text-sm"
                    />
                    {newFile.status === "uploading" && (
                        <p className="text-sm text-zinc-500">Uploading {newFile.filename}...</p>
                    )}
                    {newFile.status === "done" && (
                        <p className="text-sm text-green-700">
                            Uploaded{" "}
                            <a href={newFile.url} target="_blank" rel="noreferrer" className="underline">
                                {newFile.filename}
                            </a>
                        </p>
                    )}
                    {newFile.status === "error" && (
                        <p className="text-sm text-red-600">
                            Upload failed: {newFile.error}. The current file is kept.
                        </p>
                    )}
                </div>
                {newFile.status === "done" && (
                    <>
                        <input type="hidden" name="invoiceFileUrl" value={newFile.url} />
                        <input type="hidden" name="invoiceFileFilename" value={newFile.filename} />
                    </>
                )}
            </div>

            {/* #674 — the Job of an invoice charging no order: the one it holds, or none, and the
                open jobs. */}
            {jobs && (
                <div>
                    <label htmlFor="jobId" className="block text-sm font-medium">
                        Job (optional)
                    </label>
                    <p className="text-xs text-zinc-500">{RETROACTIVE_COPY.entry.jobHint}</p>
                    <select id="jobId" name="jobId" defaultValue={invoice.job?.[0] || ""} className={fieldClass}>
                        <option value="">No job yet</option>
                        {jobs.map((job) => (
                            <option key={job.id} value={job.id}>
                                {job.jobCode} — {job.jobName}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            <div>
                <h2 className="text-lg font-semibold">Items</h2>
                <p className="text-sm text-zinc-600">{INVOICE_SPREAD_COPY.editIntro}</p>
                <div className="mt-2 space-y-3">
                    {positions.map((p, i) => {
                        const it = items[i];
                        const qty = quantityOf(p, it);
                        const total = parseFloat(qty) || 0;
                        const amount = total * (parseFloat(it.unitPrice) || 0);
                        const itemSpread = spread[i];
                        const handSum = it.mode === "hand" ? splitSum(splitParts(it.split)) : null;
                        // A part's id is its ordered item's, or for a share kept as it is, its own.
                        const badgesFor = (id) => (
                            <VarianceBadges share={p.saved.find((s) => s.orderedItemId === id || s.invoiceItemId === id)} />
                        );
                        if (p.notOnPO) {
                            return (
                                <div key={p.key} className="rounded border border-zinc-300 p-3">
                                    <span className="rounded bg-zinc-200 px-2 py-0.5 text-xs text-zinc-700">
                                        {RETROACTIVE_COPY.noPO}
                                    </span>
                                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                        <input
                                            aria-label={`Item name, item ${i + 1}`}
                                            placeholder="Item Name"
                                            required
                                            value={it.itemName}
                                            onChange={(e) => updateItem(i, "itemName", e.target.value)}
                                            className={inputClass}
                                        />
                                        <input
                                            aria-label={`Size, item ${i + 1}`}
                                            placeholder="Size"
                                            value={it.size}
                                            onChange={(e) => updateItem(i, "size", e.target.value)}
                                            className={inputClass}
                                        />
                                        <input
                                            aria-label={`Maker, item ${i + 1}`}
                                            placeholder="Maker"
                                            value={it.maker}
                                            onChange={(e) => updateItem(i, "maker", e.target.value)}
                                            className={inputClass}
                                        />
                                        <select
                                            aria-label={`Unit, item ${i + 1}`}
                                            required
                                            value={it.unit}
                                            onChange={(e) => updateItem(i, "unit", e.target.value)}
                                            className={inputClass}
                                        >
                                            <option value="">Unit</option>
                                            {CANONICAL_UNITS.map((u) => (
                                                <option key={u} value={u}>
                                                    {u}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="number"
                                            aria-label={`Qty, item ${i + 1}`}
                                            placeholder="Qty"
                                            required
                                            value={it.qty}
                                            onChange={(e) => updateItem(i, "qty", e.target.value)}
                                            className={inputClass}
                                        />
                                        <input
                                            type="number"
                                            step="0.01"
                                            aria-label={`Unit price, item ${i + 1}`}
                                            placeholder="Unit Price"
                                            required
                                            value={it.unitPrice}
                                            onChange={(e) => updateItem(i, "unitPrice", e.target.value)}
                                            className={inputClass}
                                        />
                                        <input
                                            placeholder="Remark"
                                            value={it.remark}
                                            onChange={(e) => updateItem(i, "remark", e.target.value)}
                                            className={inputClass}
                                        />
                                    </div>
                                    <div className="mt-2 flex items-center justify-between text-sm text-zinc-600">
                                        <span>Amount (preview): {amount.toFixed(2)}</span>
                                    </div>
                                </div>
                            );
                        }
                        return (
                            <div key={p.key} className="rounded border border-zinc-300 p-3">
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                    <input
                                        placeholder="Item Name"
                                        required
                                        value={it.itemName}
                                        onChange={(e) => updateItem(i, "itemName", e.target.value)}
                                        className={inputClass}
                                    />
                                    <input
                                        value={p.size ?? ""}
                                        disabled
                                        placeholder="Size"
                                        className={`${inputClass} opacity-60`}
                                    />
                                    <input
                                        value={p.maker ?? ""}
                                        disabled
                                        placeholder="Maker"
                                        className={`${inputClass} opacity-60`}
                                    />
                                    <input
                                        value={p.unit ?? ""}
                                        disabled
                                        placeholder="Unit"
                                        className={`${inputClass} opacity-60`}
                                    />
                                    <input
                                        type="number"
                                        placeholder="Qty"
                                        required
                                        value={qty}
                                        onChange={(e) => updateItem(i, "qty", e.target.value)}
                                        className={inputClass}
                                    />
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="Unit Price"
                                        required
                                        value={it.unitPrice}
                                        onChange={(e) => updateItem(i, "unitPrice", e.target.value)}
                                        className={inputClass}
                                    />
                                    <input
                                        placeholder="Remark"
                                        value={it.remark}
                                        onChange={(e) => updateItem(i, "remark", e.target.value)}
                                        className={inputClass}
                                    />
                                </div>
                                {/* #665 — THE SPLIT BY PO, folded under the quantity as the entry
                                    form draws it: each order's part with a saved share's badges,
                                    and where the item can be on more than one ordered item, a box
                                    per order once opened, with what is uninvoiced on it once the
                                    items above took theirs. An order at nothing is one this item
                                    will not charge once saved. What a change will make a quantity
                                    variance is said under it; a saved split's variances are its
                                    badges. */}
                                <InvoiceItemSplit
                                    id={`invoice-item-split-${i}`}
                                    unit={p.unit}
                                    parts={[
                                        ...itemSpread.shares.map((s) => ({
                                            id: s.orderedItem.id,
                                            label: shareLabel(s.orderedItem, itemSpread.candidates),
                                            qty: s.qty,
                                        })),
                                        // #674 — a share on no order is the part a retroactive request
                                        // did not take, and says so.
                                        ...keptAsIs(p).map((s) => ({
                                            id: s.invoiceItemId,
                                            label: s.poId || (s.onOrder ? "—" : RETROACTIVE_COPY.noPO),
                                            qty: s.qty,
                                        })),
                                    ]}
                                    rows={itemSpread.candidates.map((c) => ({
                                        id: c.orderedItem.id,
                                        label: shareLabel(c.orderedItem, itemSpread.candidates),
                                        qty: it.mode === "hand" ? (it.split?.[c.orderedItem.id] ?? String(c.qty)) : String(c.qty),
                                        room: c.room,
                                    }))}
                                    open={it.splitOpen}
                                    onToggle={() => updateItem(i, "splitOpen", !it.splitOpen)}
                                    onChange={(orderedItemId, value) => updateShare(i, orderedItemId, value)}
                                    badges={badgesFor}
                                />
                                {it.mode === "hand" && handSum !== total && (
                                    <p className="mt-2 text-xs text-amber-700">
                                        {INVOICE_SPREAD_COPY.splitMismatch({ sum: handSum, total, unit: p.unit })}
                                    </p>
                                )}
                                {it.mode !== "saved" &&
                                    spreadWarnings(itemSpread, p.unit).map((warning) => (
                                        <p key={warning} className="mt-2 text-xs text-amber-700">
                                            {warning}
                                        </p>
                                    ))}
                                <div className="mt-2 flex items-center justify-between text-sm text-zinc-600">
                                    <span>Amount (preview): {amount.toFixed(2)}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <p className="mt-2 text-sm font-medium">
                    Items Subtotal (preview): {itemsSubtotal.toFixed(2)}
                </p>
                {/* #673 — the entry form's three lines under its totals, in its words: the sum,
                    then Totals differ with the reason asked under it, or Totals agree. */}
                <p className="mt-2 text-xs text-zinc-500">Calculated total: {calculatedTotal.toFixed(2)}</p>
                {totalsMismatch ? (
                    <>
                        <p className="mt-1 text-xs text-amber-700">
                            {VARIANCE_COPY.totalsBeforeSaving(parseFloat(invoiceTotal).toFixed(2), calculatedTotal.toFixed(2))}
                        </p>
                        <TotalsReason
                            state={state}
                            reason={totalsReason}
                            onReason={setPickedReason}
                            notes={totalsReasonNotes}
                            onNotes={setTypedNotes}
                            fieldClass={fieldClass}
                        />
                    </>
                ) : (
                    totalsCompared && <p className="mt-1 text-xs text-zinc-500">{VARIANCE_COPY.totalsAgree}</p>
                )}
            </div>

            <input type="hidden" name="invoiceId" value={invoice.invoiceId} />
            <input
                type="hidden"
                name="itemsJson"
                value={JSON.stringify(
                    // #665 — each item's quantity, how its split stands (`mode`), the hand split
                    // where it has one, and the spread this form showed (`spreadSignature`),
                    // which the action compares with its own over a fresh read.
                    positions.map((p, i) => ({
                        key: p.key,
                        itemName: items[i].itemName,
                        unitPrice: items[i].unitPrice,
                        remark: items[i].remark,
                        size: p.notOnPO ? items[i].size : p.size,
                        maker: p.notOnPO ? items[i].maker : p.maker,
                        unit: p.notOnPO ? items[i].unit : p.unit,
                        qty: quantityOf(p, items[i]),
                        mode: items[i].mode,
                        split: items[i].mode === "hand" ? splitParts(items[i].split) : null,
                        shown: spreadSignature(spread[i]),
                    }))
                )}
            />

            <div className="flex flex-row-reverse items-center gap-3">
                <button
                    type="submit"
                    disabled={pending || newFile.status === "uploading"}
                    className="rounded bg-foreground px-3 py-2 text-sm text-background disabled:opacity-50"
                >
                    {pending ? "Saving..." : newFile.status === "uploading" ? "Uploading file..." : "Save changes"}
                </button>
                <Link href={`/invoices/${invoice.invoiceId}`} className="text-sm underline">
                    Cancel
                </Link>
            </div>
        </form>
    );
}

// #648 — an accepted variance reads as accepted here too, and says what a save will do to it:
// a changed quantity or unit price is a changed figure it was accepted on. #660 — one share's,
// and since #665 beside its order's part in the split under the item.
function VarianceBadges({ share }) {
    if (!share) return null;
    const kinds = ITEM_VARIANCE_KINDS.filter((kind) => share[`${kind}Variance`]);
    if (kinds.length === 0) return null;
    return (
        <>
            {kinds.map((kind) => {
                const accepted = share[`${kind}Variance`] === "accepted";
                return (
                    <span
                        key={kind}
                        className={`ml-2 rounded px-1 text-xs ${
                            accepted ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                        }`}
                    >
                        {accepted ? ACCEPTANCE_COPY.badge[kind] : VARIANCE_COPY[kind]}
                    </span>
                );
            })}
            {kinds.some((kind) => share[`${kind}Variance`] === "accepted") && (
                <span className="block text-xs text-zinc-500">{ACCEPTANCE_COPY.editNote}</span>
            )}
        </>
    );
}
