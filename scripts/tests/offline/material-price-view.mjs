// The material price screens' view rules (#19).
//
// Pinned here because three of them are decisions that a later "tidy-up" would
// plausibly reverse, each for a reason that sounds good and is wrong:
//   - sorting NEWEST first rather than cheapest first,
//   - showing no "Lowest" mark when there is a single vendor,
//   - marking every tied row rather than picking one.
// Each has a case below so reversing it has to break a named test.
//
// lib/materialPriceView.js imports lib/poUnsigned.js and lib/typedText.js, both
// pure, which is what lets this be offline.

import {
    buildSearchTokens,
    lowestPriceRowIds,
    qtyDiffersAcross,
    sortHistoryRows,
    sortVendorRows,
    statusTag,
    MATERIAL_SEARCH_COPY,
    MAX_SEARCH_TOKENS,
} from "../../../lib/materialPriceView.js";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Material price view rules (#19)";

const ids = (set) => [...set].sort().join(",");

/** The distinct words a query carries before the cap, folded as the box folds them. */
function searchTokensUncapped(text) {
    return new Set(text.trim().split(/\s+/).map((word) => word.toLowerCase())).size;
}

export function run({ check, log, assert }) {
    log("buildSearchTokens — the typed query becomes match tokens:");
    check("a single word", buildSearchTokens("pipe").join("|"), "pipe");
    check("case is folded for matching", buildSearchTokens("PIPE").join("|"), "pipe");
    // The same normalization that decided how the name was STORED (#18), so a
    // user's spacing cannot miss a stored value and vice versa.
    check("internal whitespace collapses", buildSearchTokens("SCH   40").join("|"), "sch|40");
    check("ends are trimmed", buildSearchTokens("  pipe  ").join("|"), "pipe");
    check("a quote survives — sizes are written 2\"", buildSearchTokens('2" pipe').join("|"), '2"|pipe');
    check("duplicates are dropped (AND-ing a token twice narrows nothing)", buildSearchTokens("pipe pipe").join("|"), "pipe");
    check("empty query yields no tokens", buildSearchTokens("").length, 0);
    check("whitespace-only yields no tokens", buildSearchTokens("   ").length, 0);
    check("nullish yields no tokens", buildSearchTokens(undefined).length, 0);
    check(
        `capped at ${MAX_SEARCH_TOKENS} tokens`,
        buildSearchTokens(Array.from({ length: MAX_SEARCH_TOKENS + 3 }, (_, i) => `w${i}`).join(" ")).length,
        MAX_SEARCH_TOKENS
    );
    // THE CAP HOLDS THE LONGEST NAME THE CATALOG LOADED WITH (#357, #723). At 6 it
    // kept a pasted HQ path's outermost words and dropped the leaf, the only part
    // that identified; since #723 a label is a catalog row's `Material Name`, and a
    // name pasted back off an order has to keep every word. The catalog is not in
    // the repository, so the name is the one `lib/materialPriceView.js` records as
    // the longest of #722's 3,955, measured there once, and a load of longer names
    // is what would move it.
    const longestName = 'Coaxial 45 Elbow 1/4" x 1/2", SS316L EP VIM-VAR / SS304L CFOS, Valex (R2K-.25-A5)';
    const longestNameWords = searchTokensUncapped(longestName);
    check("the longest catalog name is 14 distinct words", longestNameWords, 14);
    assert(
        `the cap holds it whole (${longestNameWords} <= ${MAX_SEARCH_TOKENS})`,
        buildSearchTokens(longestName).length === longestNameWords
    );

    log("");
    log("MATERIAL_SEARCH_COPY — the examples (#357):");
    // WHETHER AN EXAMPLE FINDS A CATALOG ROW IS A FACT ABOUT THE BASE, and since
    // #723 the catalog is not in the repository to read: until then the HQ tree's
    // CSV was, and this asked that every word but the size was one the tree used.
    // `lib/materialPriceView.js` records the measure #723 took instead — 20 of the
    // catalog's rows carry `Ball Valve` and `2"` — and the browser walk is where
    // a later reload is seen. What stays offline is that the box shows the pair.
    check(
        "the box's example is the note's first",
        MATERIAL_SEARCH_COPY.placeholder.replace(/^e\.g\. /, ""),
        MATERIAL_SEARCH_COPY.orderNote.examples[0]
    );
    // The pair exists to show that order does not matter, so they must be each
    // other's words. Two examples agreeing by accident would demonstrate nothing.
    const [first, second] = MATERIAL_SEARCH_COPY.orderNote.examples;
    check(
        "the two examples are the same words in a different order",
        buildSearchTokens(first).slice().sort().join("|") ===
            buildSearchTokens(second).slice().sort().join("|"),
        true
    );
    check("the examples are not in the same order", first === second, false);

    log("");
    log("MATERIAL_SEARCH_COPY — a miss says which of two things is true (#357):");
    // The two sentences are the whole point of the extra query, so they must not
    // read alike; a reader who cannot tell them apart is back to the one sentence
    // that said nothing.
    check(
        "the in-catalog and no-material sentences differ",
        MATERIAL_SEARCH_COPY.inCatalog === MATERIAL_SEARCH_COPY.notInCatalog,
        false
    );
    // The in-catalog branch is the one that has to carry WHY there is no price:
    // the list is built by purchase orders, which is the fact the empty-index box
    // carries for a base with nothing on it at all.
    assert(
        "the in-catalog sentence names what builds the list",
        MATERIAL_SEARCH_COPY.inCatalog.includes("purchase order")
    );
    assert(
        "the no-material sentence is about the catalog rather than about buying",
        MATERIAL_SEARCH_COPY.notInCatalog.includes("catalog") &&
            !MATERIAL_SEARCH_COPY.notInCatalog.includes("purchase order")
    );
    // #723 — A SIZE NO LONGER REACHES THAT SENTENCE BY ITSELF: a catalog row's name
    // carries its size, where the tree named no dimension, so the sentence that told
    // the reader to drop the size went with the tree. What is left to say is that
    // fewer words find more.
    assert(
        "so the no-material sentence tells the reader to try fewer words",
        MATERIAL_SEARCH_COPY.notInCatalog.includes("fewer words")
    );
    check("the query is quoted back to the reader", MATERIAL_SEARCH_COPY.noMatch("pipe"), "No item matches “pipe”.");
    // The truncation line is load-bearing since #357: the argument for keeping a
    // substring rule against a path is that another word always narrows, and this
    // is where the reader is told so.
    assert(
        "the truncation line says another word narrows",
        MATERIAL_SEARCH_COPY.truncated(25).includes("another word")
    );
    check("and it carries the figure it was given", MATERIAL_SEARCH_COPY.truncated(25).includes("25"), true);
    log("");
    log("sortVendorRows — NEWEST first, deliberately not cheapest first:");
    const vendorRows = [
        { id: "old-cheap", vendorName: "A", unitPrice: 5, latestDate: "2023-01-01", qty: 10 },
        { id: "new-dear", vendorName: "B", unitPrice: 50, latestDate: "2026-07-01", qty: 10 },
        { id: "mid", vendorName: "C", unitPrice: 20, latestDate: "2025-01-01", qty: 10 },
    ];
    check(
        "the newest row is first even though it is the most expensive",
        sortVendorRows(vendorRows).map((r) => r.id).join(","),
        "new-dear,mid,old-cheap"
    );
    check(
        "same date falls back to vendor name",
        sortVendorRows([
            { id: "z", vendorName: "Zeta", latestDate: "2026-01-01" },
            { id: "a", vendorName: "Alpha", latestDate: "2026-01-01" },
        ])
            .map((r) => r.id)
            .join(","),
        "a,z"
    );
    check(
        "a row with no date sorts last — it cannot claim recency",
        sortVendorRows([
            { id: "undated", vendorName: "A" },
            { id: "dated", vendorName: "B", latestDate: "2020-01-01" },
        ])
            .map((r) => r.id)
            .join(","),
        "dated,undated"
    );
    check("sorting does not mutate the input", vendorRows[0].id, "old-cheap");

    log("");
    log("lowestPriceRowIds — a fact, not a recommendation:");
    check(
        "the cheapest row is marked wherever it sorted",
        ids(lowestPriceRowIds(vendorRows)),
        "old-cheap"
    );
    // "Lowest of one" tells the reader nothing and dresses a single data point
    // as a comparison.
    check("a single vendor row is NOT marked", lowestPriceRowIds([{ id: "only", unitPrice: 7 }]).size, 0);
    check("an empty set of rows is not marked", lowestPriceRowIds([]).size, 0);
    // A tie is still the fact "this is the lowest price", for both rows.
    check(
        "a tie marks every tied row rather than picking one",
        ids(lowestPriceRowIds([
            { id: "a", unitPrice: 10 },
            { id: "b", unitPrice: 10 },
            { id: "c", unitPrice: 12 },
        ])),
        "a,b"
    );
    check(
        "rows without a numeric price are ignored, not treated as 0",
        ids(lowestPriceRowIds([
            { id: "priced", unitPrice: 9 },
            { id: "blank", unitPrice: undefined },
        ])),
        "priced"
    );
    check(
        "no comparable price means no mark",
        lowestPriceRowIds([{ id: "a" }, { id: "b" }]).size,
        0
    );
    check("zero is a real price, not a missing one", ids(lowestPriceRowIds([
        { id: "free", unitPrice: 0 },
        { id: "paid", unitPrice: 3 },
    ])), "free");

    log("");
    log("qtyDiffersAcross — the limit on comparing unit prices:");
    check("same quantity, no caveat", qtyDiffersAcross([{ qty: 10 }, { qty: 10 }]), false);
    check("different quantities, caveat", qtyDiffersAcross([{ qty: 10 }, { qty: 500 }]), true);
    check("one row cannot differ from itself", qtyDiffersAcross([{ qty: 10 }]), false);
    // An unknown quantity is not evidence of a difference.
    check("a missing quantity is ignored", qtyDiffersAcross([{ qty: 10 }, {}]), false);
    check("two missing quantities", qtyDiffersAcross([{}, {}]), false);

    log("");
    log("sortHistoryRows — newest first, PO ID breaks a same-day tie:");
    check(
        "dates order descending",
        sortHistoryRows([
            { id: "a", date: "2025-01-01", poId: "HYE-PO-250101-01" },
            { id: "b", date: "2026-01-01", poId: "HYE-PO-260101-01" },
        ])
            .map((r) => r.id)
            .join(","),
        "b,a"
    );
    // Created Date is calendar-only, so this tie is the common case, not an edge
    // one: every PO raised on the same day lands here.
    check(
        "same day falls back to the PO ID's own sequence, descending",
        sortHistoryRows([
            { id: "first", date: "2026-07-29", poId: "HYE-PO-260729-01" },
            { id: "third", date: "2026-07-29", poId: "HYE-PO-260729-03" },
            { id: "second", date: "2026-07-29", poId: "HYE-PO-260729-02" },
        ])
            .map((r) => r.id)
            .join(","),
        "third,second,first"
    );
    check(
        "an undated row sorts last",
        sortHistoryRows([{ id: "undated" }, { id: "dated", date: "2020-01-01" }])
            .map((r) => r.id)
            .join(","),
        "dated,undated"
    );

    log("");
    log("statusTag — silence means Signed:");
    // Signed is nearly every row, so labeling it is noise on every line.
    check("Signed gets no tag", statusTag("Signed"), null);
    check("a blank status gets no tag", statusTag(""), null);
    check("undefined gets no tag", statusTag(undefined), null);
    // Every label names its subject, because the tag renders beside the VENDOR
    // rather than beside the PO ID it describes. A bare "Withdrawn" after a
    // vendor name reads as a fact about the vendor.
    check("Awaiting Signature names the PO and stays short", statusTag("Awaiting Signature"), "PO unsigned");
    check("Withdrawn names the PO too", statusTag("Withdrawn"), "PO withdrawn");
    assert(
        "no label is ambiguous about what it describes",
        ["Awaiting Signature", "Withdrawn", "Late Delivery"].every((s) => statusTag(s).startsWith("PO"))
    );
    // A status option added to the Airtable field later must SHOW rather than
    // vanish — the failure mode #144 recorded for a denylist. Colon form, because
    // an arbitrary option name will not read grammatically after a bare "PO".
    //
    // THIS CASE USED `Sent to Vendor` AS ITS UNKNOWN STATUS AND #281 MADE IT KNOWN,
    // which is the fixture going stale under the code — loudly here, since the
    // function returns null for it now and `null.startsWith` throws. The example is a
    // status this base does not have, so it cannot be overtaken the same way; what it
    // is testing is the fallthrough, not any particular option.
    check("an unknown status shows itself rather than disappearing", statusTag("Late Delivery"), "PO: Late Delivery");
    // #281 — and the two statuses past the signature are both silent, for the same
    // reason `Signed` always was: the tag exists to say a price came from an order
    // that is NOT settled, and a sent order is the most settled there is.
    check("Sent to Vendor gets no tag either", statusTag("Sent to Vendor"), null);
}

if (isMain(import.meta.url)) standalone(title, run);
