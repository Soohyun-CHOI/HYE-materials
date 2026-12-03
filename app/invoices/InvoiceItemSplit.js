// One invoice item's split by PO, as both invoice forms draw it under the item (#665).
//
// THE SAME ITEM LOOKED DIFFERENT ON THE TWO FORMS: the entry form took one quantity and showed no
// spread, and the edit form turned an item on two orders into a box per order. Both now show the
// item's one quantity in its own box and this under it — the split folded to one row of text, each
// order's part (`INVOICE_SPREAD_COPY.splitPart`), and where the item can be on more than one ordered
// item a control that opens it into a box per order. The entry form hands it the spread a save will
// make; the edit form the saved split, or the one a changed quantity pours. Neither form decides
// anything here: the figures are `lib/invoiceSpread.js`'s, and so are the words.
//
// NO LOOK OF ITS OWN. Every element is one the two forms already drew — the folded row is the entry
// form's Size, Maker and Unit row, the control its unit price `Edit`, and an open row the edit form's
// quantity per order — moved here so the two forms cannot come to draw a split two ways. The design
// pass for the invoice screens decides how it looks.
//
// `rows` are the item's candidates, in fill order: `{ id, label, qty, room }`. `parts` are what the
// folded row says, each `{ id, label, qty }` — the shares, which on the edit form can include one no
// candidate holds. `badges(id)` draws what the edit form shows of a saved share's variances.

import { INVOICE_SPREAD_COPY } from "@/lib/invoiceSpread";

const inputClass = "rounded border border-zinc-300 px-2 py-1 disabled:opacity-50";

export default function InvoiceItemSplit({ id, unit, parts, rows, open, onToggle, onChange, disabled, badges }) {
    const canSplit = (rows || []).length > 1;
    if ((parts || []).length === 0 && !canSplit) return null;
    return (
        <div className="mt-2">
            <div className="flex items-center gap-1">
                <p className="text-xs text-zinc-500">
                    {(parts || []).map((part, i) => (
                        <span key={part.id ?? i}>
                            {i > 0 && " · "}
                            {INVOICE_SPREAD_COPY.splitPart(part.label, part.qty, unit)}
                            {badges?.(part.id)}
                        </span>
                    ))}
                </p>
                {canSplit && (
                    <button
                        type="button"
                        onClick={onToggle}
                        disabled={disabled}
                        aria-expanded={open}
                        aria-controls={id}
                        className="shrink-0 text-xs text-zinc-500 underline disabled:opacity-50"
                    >
                        {open ? INVOICE_SPREAD_COPY.closeSplit : INVOICE_SPREAD_COPY.editSplit}
                    </button>
                )}
            </div>
            {canSplit && open && (
                <div id={id} className="mt-2 space-y-1">
                    {rows.map((row) => (
                        <div key={row.id} className="flex flex-wrap items-center gap-2 text-sm">
                            <label htmlFor={`${id}-${row.id}`} className="w-44 shrink-0 text-zinc-600">
                                {row.label}
                            </label>
                            <input
                                id={`${id}-${row.id}`}
                                type="number"
                                min="0"
                                value={row.qty}
                                disabled={disabled}
                                onChange={(e) => onChange(row.id, e.target.value)}
                                className={`${inputClass} w-24`}
                            />
                            <span className="text-xs text-zinc-500">{INVOICE_SPREAD_COPY.uninvoiced(row.room, unit)}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
