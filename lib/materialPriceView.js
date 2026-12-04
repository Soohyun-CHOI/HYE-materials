// The view rules for the material price screens (#19).
//
// Everything here is a judgment the two pages would otherwise each make their
// own way: how a typed query becomes match tokens, how vendor rows are ordered,
// which row carries the "lowest" mark and whether it is shown at all, and when
// the quantity caveat applies. `countsAsOrdered` lived here until #169 moved it
// to lib/poItemQty.js, which is where a per-item quantity judgment belongs;
// nothing in this file ever recorded that it would.
//
// Pure apart from three other pure modules, so
// scripts/tests/offline/material-price-view.mjs pins all of it without
// credentials.
//
// NOTE THE EXPLICIT `.js` ON EVERY INTRA-LIB IMPORT BELOW, which is deliberate:
// the offline tier runs under plain `node` with no module loader, and node cannot
// resolve the extensionless intra-lib imports the rest of the app relies on Next
// to resolve. **This paragraph said it was "the only place in lib/ that does it"
// until #325, which was false of its own file — the two imports under it already
// did — and is false of about twenty files under lib/ (#181).** What is true is
// the rule: an offline-pinned module either imports nothing or spells the
// extension, and inlining a dependency to stay import-free is the worse trade —
// a second implementation of somebody else's rule.

// Issue #281 — the signature axis's allowlist, spelled once.
import { isPOSigned } from "./poUnsigned.js";
// Issue #325 — the token rule itself, which this module owned until the document
// lists needed the same one. See that module for the semantic; what stays here are
// the two arguments that are this screen's and not the rule's.
import { searchTokens } from "./typedText.js";

/**
 * The most tokens one query may carry.
 *
 * IT WAS 6, AND A COMPOSED PATH BROKE IT (#357): `Material Label` carried the HQ tree's path
 * from #356 to #416 — up to 16 distinct words — and a path pasted back off an order's line kept
 * its outermost words and dropped the leaf, which was the only part that identified. 20 held the
 * longest path, a size and a unit.
 *
 * SINCE #723 THE LONGEST LABEL IS A CATALOG ROW'S `Material Name`, 14 distinct words at its
 * longest — `Coaxial 45 Elbow 1/4" x 1/2", SS316L EP VIM-VAR / SS304L CFOS, Valex (R2K-.25-A5)` —
 * so the figure still holds a name pasted back off an order whole. Measured once over the 3,955
 * rows the catalog loaded with (#722): the catalog is not in the repository, so no offline check
 * can re-derive it, and a load of longer names is what would move it.
 *
 * What the cap is FOR is the formula, which grows one `SEARCH()` clause per
 * token — 20 of them is under a kilobyte of query string against Airtable's
 * limit, so the bound is comfortable rather than tight.
 */
export const MAX_SEARCH_TOKENS = 20;

/**
 * This screen's argument to the app's one token rule (#325).
 *
 * THE RULE MOVED TO `lib/typedText.js` AND THIS KEPT ITS NAME. That module holds
 * the fold, the AND, the substring and the empty case — the whole semantic, shared
 * now with the four document lists' box. What is left here is the ceiling the
 * Airtable formula imposes, which does not apply to a box matching in the browser.
 * The HQ tree's path separator was dropped here too from #357 to #723, for a path
 * pasted back off an order; the tree went with #723.
 *
 * The normalization is still #18's (`textMatchKey`, one layer down): trim, collapse
 * internal whitespace, then fold case — case-folded at the LOOKUP rather than in
 * storage, because the stored string is printed on the vendor's PO and is the only
 * copy.
 *
 * Tokens are AND-ed by the caller against `Material Label`, which is a catalog row's
 * `Material Name` and an earlier material's `<item name>_Size_Maker_Unit` (#629, #722).
 * Consequences worth knowing:
 *   - Word order does not matter: `ball valve 2"` and `2" ball valve` both match
 *     `Ball Valve 2", CPVC, Asahi (1613020)`.
 *   - Each token is a SUBSTRING match, so `pip` finds `Pipe`. That is the point
 *     — someone half-remembering a name should get there. A word-boundary rule was
 *     measured and rejected in #357: it also zeroes `304l` and `40`, which appear
 *     only as the tail of `WP304L` and `SCH40`, and a false match is narrowed by
 *     typing another word where a missing one is recoverable by nothing.
 *   - A token can match the size, maker or part number, so `asahi` narrows to one
 *     maker's rows.
 *   - Duplicates are dropped, since AND-ing a token with itself narrows nothing.
 */
export function buildSearchTokens(query) {
    return searchTokens(query, { max: MAX_SEARCH_TOKENS });
}

/**
 * What a material's section and its own screen are headed with (#723): `{ heading, facts }`, the
 * line naming it and the small line under it. A row of the materials catalog is headed by its
 * `Material Name`, which carries its size, specification, maker and part number, so only its unit is
 * left to say under it; a material made before the catalog is headed by its `Item Name` with its
 * size, maker and unit under it, as every material was until #723. `facts` is empty where there are
 * none, and the screen says so in its own words.
 */
export function materialHeading(material) {
    if (material?.materialName) return { heading: material.materialName, facts: [material.unit].filter(Boolean) };
    return { heading: material?.itemName ?? "", facts: [material?.size, material?.maker, material?.unit].filter(Boolean) };
}

/**
 * Vendor comparison rows, newest first.
 *
 * NEWEST first rather than cheapest first, deliberately: a three-year-old price
 * that happens to be the lowest would otherwise take the most prominent row on
 * the screen and read as the answer. Recency is the more useful default, and the
 * lowest price is surfaced as a mark instead of as an ordering.
 *
 * A row with no date sorts last — it cannot claim to be recent.
 */
export function sortVendorRows(rows) {
    return [...rows].sort((a, b) => {
        const da = a.latestDate || "";
        const db = b.latestDate || "";
        if (da !== db) return db.localeCompare(da);
        return (a.vendorName || "").localeCompare(b.vendorName || "");
    });
}

/**
 * Which rows hold the lowest unit price — a statement of fact, not a
 * recommendation, which is why ties mark every tied row rather than picking one.
 *
 * Returns an EMPTY set when there is only one vendor row: "lowest of one" tells
 * the reader nothing and would dress a single data point as a comparison. Also
 * empty when no row carries a comparable number.
 *
 * Note what this deliberately does NOT do: it does not normalize for quantity.
 * A lower unit price at a different quantity is not necessarily the better buy,
 * and qtyDiffersAcross below exists so the screen can say so instead of this
 * function pretending to resolve it.
 */
export function lowestPriceRowIds(rows) {
    if (!Array.isArray(rows) || rows.length < 2) return new Set();
    const priced = rows.filter((r) => Number.isFinite(r.unitPrice));
    if (priced.length === 0) return new Set();
    const min = Math.min(...priced.map((r) => r.unitPrice));
    return new Set(priced.filter((r) => r.unitPrice === min).map((r) => r.id));
}

/**
 * Whether these rows were priced at different quantities, in which case their
 * unit prices are not directly comparable and the screen says so. Rows without
 * a quantity are ignored rather than treated as 0 — an unknown quantity is not
 * evidence of a difference.
 */
export function qtyDiffersAcross(rows) {
    if (!Array.isArray(rows) || rows.length < 2) return false;
    const qtys = rows.map((r) => r.qty).filter((q) => Number.isFinite(q));
    if (qtys.length < 2) return false;
    return new Set(qtys).size > 1;
}

/**
 * History rows, newest first.
 *
 * The date is the source PO's `Created Date` — see lib/materialPriceView.server.js for
 * why that field. It is calendar-only, so several POs on one day are
 * indistinguishable by date; the tie-break is PO ID descending, which is
 * monotonic within a day by construction (HYE-PO-YYMMDD-##).
 */
export function sortHistoryRows(rows) {
    return [...rows].sort((a, b) => {
        const da = a.date || "";
        const db = b.date || "";
        if (da !== db) return db.localeCompare(da);
        return (b.poId || "").localeCompare(a.poId || "");
    });
}

/**
 * The tag for a source PO's status, or null when it needs none.
 *
 * `Signed` is the overwhelming majority of rows, so labeling it says nothing
 * and costs a column's worth of noise on every line. Only the two states a
 * reader has to account for get a tag: an order nobody has signed yet, and one
 * that was withdrawn. Silence therefore means "signed", which is the useful
 * default rather than an omission.
 *
 * EVERY LABEL NAMES ITS SUBJECT ("PO ..."), and that is not decoration. Both
 * screens render this tag beside the VENDOR rather than beside the PO ID it
 * describes — the Order column had no room for both (see
 * docs/notes/materials.md) — so a bare "Withdrawn" sitting after a vendor name
 * reads as a fact about the VENDOR, i.e. a supplier we no longer buy from.
 * Naming the subject is what the move costs, and it costs ~18px of tag width.
 *
 * `Awaiting Signature` becomes `PO unsigned` rather than being used verbatim:
 * the label has to stay short enough that a long vendor name plus a tag still
 * fits one line.
 *
 * An unrecognized status is shown as `PO: <status>` rather than swallowed — a new
 * option added to the Airtable field should appear on the screen instead of
 * vanishing, which is the failure #144 recorded for a denylist that admitted
 * whatever it did not name. The colon form is used because an arbitrary option
 * name cannot be relied on to read grammatically after a bare "PO".
 */
// ---------------------------------------------------------------------------
// What the search box and its two empty results say (#357)
//
// In a constant rather than in the page's and the form's JSX, because the
// offline tier's vocabulary and brief checks walk copy constants and cannot see
// text inside a component — the gap `docs/briefs/strings/README.md` measures and
// the reason #355 put `CATEGORY_PICKER_COPY` beside the rule it belongs to.
// This module is already imported by a Client Component's page and reaches
// nothing under `lib/airtable/`, so the form can import it too.
// ---------------------------------------------------------------------------

export const MATERIAL_SEARCH_COPY = {
    /**
     * The box's own label, for a screen reader.
     *
     * It said `item name` until #357, which stopped being true when `Item Name`
     * became a lookup of the category's composed path: nobody types the words this
     * box matched, so naming a name told a reader to search for one.
     *
     * **#416 GAVE THE WORD BACK BY REMOVING THE REASON IT WENT.** A category's item
     * name is a readable name again — `Tube, SUS 304, AP` — so a name is once more
     * a thing a person types, and the lookup behind the label is that field rather
     * than the path.
     *
     * `category` STOOD IN IT FROM #416 TO #723, because the box also searched the HQ
     * tree's path, which no screen renders, and a query for a branch returned rows
     * carrying none of the typed words; the label was where that was said. The tree
     * went with #723 and a catalog row's `Material Name` is what the box searches, so
     * every word it finds is on the row's heading, and the label names what that
     * name carries: the size, the maker and the part number, beside the name.
     *
     * `maker` JOINED IN #629 because the label carries it, and `unit` left in #723,
     * which a catalog row's name does not carry.
     */
    boxLabel: "Search by name, size, maker or part #",

    /**
     * The example in the empty box, and the pair in the note below it.
     *
     * BOTH CAME OUT OF THE CATALOG RATHER THAN OFF THE OLD SCREEN. The examples
     * were `pipe 2"` and `2" pipe`, which matched 0 of the 34 rows on the base
     * the moment the label became a path — an example that finds nothing teaches
     * the reader that the box is broken. Re-read against the materials catalog in
     * #723: 20 of its rows carry `Ball Valve` and `2"` in their `Material Name`.
     */
    placeholder: `e.g. ball valve 2"`,
    orderNote: {
        lead: "Every word must appear. Order does not matter —",
        examples: [`ball valve 2"`, `2" ball valve`],
        tail: "find the same item.",
    },

    /**
     * More matches than the page shows.
     *
     * LOAD-BEARING SINCE #357, which is why it is here rather than in JSX. A
     * substring token matches broadly — `tee` reaches every `Tee`, `Reducing Tee`
     * and `Tee Cover` the catalog holds, and reached every row under an HQ branch
     * while the label was a path (#356 to #416) — and the argument for keeping
     * substring matching is that another word always narrows. This sentence is
     * where the reader is told so.
     */
    truncated: (shown) => `Showing the first ${shown} matches. Add another word to narrow the search.`,

    /**
     * Nothing matched, and WHY — two answers, because the catalog made them
     * different questions (#357).
     *
     * Before #356 the label held the words a requester typed, so a miss had one
     * meaning and no way to say it: the screen could not tell "we do not call it
     * that" from "we have never bought one". The catalog can be asked, so it is
     * — one query, `maxRecords: 1`, only on a miss.
     *
     * The two must not read alike, and neither may read like the empty-index
     * box, which is about a base with nothing on it at all.
     */
    noMatch: (query) => `No item matches “${query}”.`,
    /**
     * #723 — THE CATALOG IS ASKED FOR A MATERIAL, WHERE IT WAS ASKED FOR A CATEGORY. A row of
     * the materials catalog carries its size and its maker in its name, so a size or a maker
     * finds it, and the sentence that said a size is never part of a category went with the
     * HQ tree. The question is still the one #357 asked: whether nothing is called that, or
     * nothing called that has been bought.
     */
    inCatalog: "The catalog has a material matching those words, but no purchase order has bought it yet.",
    notInCatalog: "No material in the catalog matches all of those words. Try fewer words.",
};

export function statusTag(poStatus) {
    // Issue #281 — `isPOSigned` rather than `=== "Signed"`. A sent order is signed and
    // then some, so it must be as silent here as a signed one; the fallthrough below
    // would otherwise have tagged it `PO: Sent to Vendor`, which is the "unrecognized
    // status appears rather than vanishing" branch doing its job on a status this
    // function does recognize.
    if (!poStatus || isPOSigned(poStatus)) return null;
    if (poStatus === "Awaiting Signature") return "PO unsigned";
    if (poStatus === "Withdrawn") return "PO withdrawn";
    return `PO: ${poStatus}`;
}
