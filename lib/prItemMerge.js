// Two identical item rows are one PR Item (#170).
//
// A PR SHOULD NOT CARRY THE SAME ITEM TWICE. Rows agreeing on material, unit, unit price,
// remark and quotation are one item with a combined quantity, and the form merges them ON SAVE
// rather than letting the PO snapshot copy both. What is downstream of one duplicated row is a
// duplicated `PO Items` row, both linking one material, which is the state a delivery has to be
// attributed against.
//
// MERGING IS NOT FOLDING, and the three modules that fold are not reusable here.
// `lib/invoiceItemFold.js` (#241), `lib/invoiceDeliveryEntries.js` (#241) and
// `groupRowsByItemAndOrder` (#238) all leave the records alone and regroup them for
// one screen, because the split they read is REAL: a retroactive split and an
// over-delivery boundary are per-row judgments the data has to keep. Here there is
// no judgment on the row and nothing to preserve — two identical rows are one item
// typed twice, so the write is where it gets fixed and no screen has to fold
// anything afterwards.
//
// THE KEY IS SIX FIELDS:
//
//   - `Material`, the catalog's row the item is (#723), compared by record id. It is picked, so
//     two rows naming one material name it exactly and no normalization applies — which is what
//     the category's leaf code was from #355, and the size and the maker beside it, folded as
//     `getMaterialByKey` folded them, until a material came to be picked whole. **A ROW NAMING NO
//     MATERIAL MERGES WITH NOTHING**, the treatment an empty row gets: it is not yet an item, and
//     two such rows agreeing on a price may still become different items. A Draft is saved with no
//     per-item validation, so this state is reachable and ordinary.
//   - `Unit` is the material's, or the invoice item's on a retroactive request's row, and a
//     canonical single select either way; trimmed and lower-cased all the same.
//   - `Unit Price` compares as a NUMBER: `10` and `10.00` are one price. A blank or
//     unparseable price is one value rather than `NaN`, which never equals itself — a Draft save
//     runs no per-item validation, so two price-less rows are reachable and must merge.
//   - `Remark` is trimmed and its internal whitespace collapsed, and its CASE IS KEPT
//     SIGNIFICANT: a remark is prose the vendor reads, and merging `URGENT` into `urgent` would
//     silently drop one human's words.
//   - `Quotation` is part of what makes two rows the same row, since a merge across two
//     quotations would drop one of the links #67 put there. **An unset index is the first
//     quotation**, because that is what the save links it to
//     (`quotationByIndex[item.quotationIndex ?? 0]`) and what the form's dropdown shows.
//   - The invoice item a retroactive request's row covers (#674), for the same reason: each row
//     covers one, and a merge would drop the other's cover. A row of any other request carries
//     none, so nothing else keys apart on it.
//
// THE SURVIVING ROW IS THE FIRST ONE, and it keeps its own text. Two rows naming one material
// carry one name, so they cannot disagree about it.
//
// AN EMPTY ROW IS NOT MERGED INTO ANYTHING, and neither is one naming no material.
// `isEmptyItemRow` already drops the first at write time; both are passed through untouched and
// left for the write to skip or refuse.
//
// Pure and dependency-free except for #18's own normalizer, which is what lets both
// the Server Action and the form (a Client Component) read one rule —
// `scripts/tests/offline/pr-item-merge.mjs` pins it.

import { normalizeItemText } from "./typedText.js";

/**
 * A row the Requester never touched, which is not persisted as an item.
 *
 * MOVED HERE FROM `app/prs/new/actions.js` BY #170 rather than restated: the merge
 * needs the same test, the action still needs it at write time, and two copies of
 * "is this row empty" would be free to disagree — the first draft of this module had
 * one that forgot `unit`. Unchanged in behavior; a row with only a Unit picked is
 * still not empty, since picking one is touching the row.
 */
export function isEmptyItemRow(item) {
    return !(
        // A material picked is a touched row (#723), the same grade of fact as a
        // Unit being chosen below.
        item?.materialRecordId ||
        item?.unit ||
        (item?.qty !== "" && item?.qty != null) ||
        (item?.unitPrice !== "" && item?.unitPrice != null) ||
        (item?.remark && String(item.remark).trim())
    );
}

/**
 * The merge key for one row. Exported so a check can pin it directly rather than
 * inferring it from what did or did not merge.
 *
 * Returns null for a blank row, which is what takes it out of the merge.
 */
export function mergeKey(row) {
    if (!row || isEmptyItemRow(row)) return null;

    // The material, and nothing merges until one is picked — see the header.
    const material = row.materialRecordId ?? "";
    if (!material) return null;

    const unit = String(row.unit ?? "").trim().toLowerCase();
    const price = Number.parseFloat(row.unitPrice);
    // A missing price is a value, not a mismatch — see the header.
    const priceKey = Number.isFinite(price) ? String(price) : "";
    // Case is significant here and only here.
    const remark = normalizeItemText(row.remark);
    const quotation = row.quotationIndex ?? 0;
    const covers = row.invoiceItemRecordId || "";

    return [material, unit, priceKey, remark, quotation, covers].join("::");
}

/**
 * Merge the rows that agree on everything, summing their quantities.
 *
 * Returns a new array in FIRST APPEARANCE order — the order the requester listed
 * them, so a merge never moves a row somebody was looking at. Blank rows are
 * preserved in place and never merged.
 *
 * `qty` sums as a NUMBER when both sides parse; a row whose quantity is blank or
 * unparseable contributes nothing to the sum, and a group whose quantities all fail
 * to parse keeps the first row's raw value rather than inventing a 0. That matters
 * on a Draft, which is saved without per-item validation.
 *
 * APPLIED IN `app/prs/new/actions.js:parseFormState`, which is the one place a
 * submission becomes items, so both write paths through it merge; the form calls
 * `describeMerge` below to preview the same rule before anybody submits.
 */
export function mergeIdenticalItems(rows) {
    const out = [];
    const indexByKey = new Map();

    for (const row of rows || []) {
        const key = mergeKey(row);
        if (key === null) {
            out.push(row);
            continue;
        }

        const at = indexByKey.get(key);
        if (at === undefined) {
            indexByKey.set(key, out.length);
            out.push({ ...row });
            continue;
        }

        const kept = out[at];
        const a = Number.parseFloat(kept.qty);
        const b = Number.parseFloat(row.qty);
        if (Number.isFinite(a) || Number.isFinite(b)) {
            kept.qty = (Number.isFinite(a) ? a : 0) + (Number.isFinite(b) ? b : 0);
        }
    }

    return out;
}

/**
 * What the merge would do to these rows, for a form that has to say so before the
 * save rather than after it.
 *
 * `merging` counts the rows that will disappear into an earlier one, so 0 means
 * nothing will change and the form stays silent.
 */
export function describeMerge(rows) {
    const list = rows || [];
    const merged = mergeIdenticalItems(list);
    return { rows: list.length, merged: merged.length, merging: list.length - merged.length };
}

// ---------------------------------------------------------------------------
// Copy
//
// In a `*_COPY` constant rather than written into the form's JSX, so
// `offline/line-vocabulary.mjs` can read it — that check walks copy constants and
// cannot see text inside a component.

export const PR_ITEM_MERGE_COPY = {
    /**
     * SAID BEFORE THE SAVE, NOT AFTER IT, and that is forced rather than chosen:
     * `saveDraftAction` returns a confirmation and the form does not re-hydrate its
     * item rows from the saved records (only re-opening a Draft does), so a merge
     * announced afterwards would describe rows the person is still looking at
     * unmerged. Stated as what WILL happen, in the plainest count available.
     *
     * IT NAMES NO ROW NUMBERS. The rows that merge are adjacent in meaning rather
     * than on screen, and numbering them would go stale the moment somebody deletes
     * a row above — the form has no row numbers of its own anyway.
     *
     * THE COUNT IS THE ROWS THAT DISAPPEAR, which is the one figure that stays true
     * however the duplicates are grouped. `n + 1 items are identical` was written
     * first and is false for two separate pairs, where three rows do not agree with
     * each other.
     */
    willMerge: (n) => ({
        key: "will-merge",
        text:
            n === 1
                ? "Two items are identical — they will be saved as one item, with the quantities added."
                : `${n} items repeat an item above them — each will be saved into that item, with the quantities added.`,
    }),
};
