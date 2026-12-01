// The sequence rule for a generated ID — daily families and child IDs (#164).
//
// #164 was one wrong field name inside one query: `generateNextInvoiceId` built
// `HYE-INV-{today}-{seq}` while counting `IS_SAME({Issue Date}, TODAY(), 'day')`,
// the VENDOR's date off their document — so the count was almost always 0 and
// every invoice entered on one day got `-01`. Nothing in the repo could see that,
// because the rule was four inline formulas inside a module the offline tier
// cannot import (lib/idSequence.server.js reaches lib/airtable/client.js, which throws at module
// load). The rule now lives in lib/idSequence.js, which imports nothing, and this
// is what pins it.
//
// CHILD IDS JOINED IT AFTERWARDS, and the sentence that brought them was #164's
// own: a count is the next free number only while nothing has been deleted.
// generateChildId counted the parent's link array, so one Draft re-save — which
// creates the new generation before destroying the old, deliberately — left the
// low numbers free and the next child re-issued a live one. That is not
// hypothetical on this base: `HYE-PR-260722-09` holds exactly one PR Item, `-002`,
// and exactly one Quotation, `-Q02`.
//
// Three parts. 1 and 2 are the arrangement formula-escaping.mjs uses:
//   1. BEHAVIOR of the pure rule — prefixes, the population membership test, the
//      max-not-count sequence for both shapes, and the predicate prefixMatch
//      builds.
//   2. SOURCE SHAPE of lib/idSequence.server.js — that no daily counter reads a date field any
//      more, that generateChildId reads its siblings' IDs rather than the
//      array's length — off the child table by the parent's own ID since #684 —
//      that every mint reads again after its write before it returns (#684), and,
//      since #470, that generateFirstChildIds reads nothing and takes no lock.
//      Parsed, not text-matched.
//   3. EVERY generateChildId CALL SITE under lib/, enumerated rather than listed,
//      so a new child table cannot ship with an unregistered ID shape or still
//      passing a shape of its own (which would now be silently ignored) — and
//      every generateFirstChildIds call site with them (#470).
//
// Parts 2 and 3 are here rather than in source-shape.mjs, which
// docs/notes/verification.md names as the home for source-shape checks, and the
// reason is scope: that file is about one KIND of claim (a guard runs before the
// side effect it protects, cleanup sits outside a rollback) and shares one helper
// table for it. These assert things about
// one rule's implementation, and they belong next to that rule's behavior so a
// reader sees both halves of what "the sequence is the highest one taken" means.
//
// WHAT A PASS DOES NOT PROVE. Parts 2 and 3 are source shape, so they prove
// lib/idSequence.server.js does not NAME a date field in a formula and does not TEXTUALLY count
// an array length — not that the query Airtable ran counted the right rows.
// Whether FIND(...) = 1 selects the day's siblings, and whether a parent's link
// array is populated in time to be counted, are Airtable's properties: both are
// measured in scripts/tests/verify-invoice-ids-164.mjs, which also creates two
// invoices in one run, and three children with the middle one deleted. And the
// read after the write is safe only if a read started after another process's
// write was answered holds that write (#684) — measured, with two processes
// racing in four families, in scripts/tests/verify-cross-process-ids-684.mjs.

import {
    CHILD_KINDS,
    formatSequentialIds,
    ID_KINDS,
    SEQ_PAD_LENGTH,
    childKeyFor,
    childKind,
    dailyIdPrefix,
    dailyStamp,
    formatSequentialId,
    nextChildId,
    nextSequence,
    readBackAfterWrite,
    sequenceOf,
} from "../../../lib/idSequence.js";
import { prefixMatch } from "../../../lib/airtableFormula.js";
import { isMain, standalone } from "./_harness.mjs";
import { REPO_ROOT, callsTo, listJsFiles, parseFile, parseSource, repoPath, toPosix, walk } from "./_ast.mjs";

export const title = "ID sequences — the counted population, for daily and child IDs (#164)";

/**
 * A local noon date, built from components so the assertions hold in any
 * timezone. dailyStamp reads LOCAL getters (unchanged from the helpers it
 * replaced, because the Vercel process clock is UTC and production must not
 * move), so a `new Date("2026-08-03T...Z")` literal would drift west of GMT.
 */
const AUG_3 = new Date(2026, 7, 3, 12, 0, 0);
const JAN_9 = new Date(2026, 0, 9, 12, 0, 0);

/** Every date field that has ever been counted, plus the ones nearby. */
const DATE_FIELD_NAMES = [
    "Issue Date",
    "Created At",
    "Created Date",
    "Received Date",
    "Due Date",
    "Paid Date",
    "President Signed At",
    "Withdrawn At",
];

export function run({ check, log, assert }) {
    // --- Part 1: the rule itself ----------------------------------------
    log("the daily stamp (local getters, date passed in so this is pinnable):");
    check("2-digit year", dailyStamp(AUG_3), "260803");
    check("month and day are zero-padded", dailyStamp(JAN_9), "260109");
    // #313 — IT TAKES NO WIDTH ANY MORE, and the assertion is that it cannot be
    // given one. A second argument was the four-digit branch PO used, so passing
    // anything now must change nothing — or the branch is back, and one family
    // can drift from the other five again.
    check("a second argument changes nothing", dailyStamp(AUG_3, 4), "260803");

    log("");
    log("one prefix per family:");
    check("PR", dailyIdPrefix(ID_KINDS.PR, AUG_3), "HYE-PR-260803");
    check("PO, on the settled form since #313", dailyIdPrefix(ID_KINDS.PO, AUG_3), "HYE-PO-260803");
    check("Invoice", dailyIdPrefix(ID_KINDS.INVOICE, AUG_3), "HYE-INV-260803");
    check("Delivery", dailyIdPrefix(ID_KINDS.DELIVERY, AUG_3), "HYE-DL-260803");
    check("Direct purchase", dailyIdPrefix(ID_KINDS.DIRECT_PURCHASE, AUG_3), "HYE-DP-260803");
    check("Material log", dailyIdPrefix(ID_KINDS.MATERIAL_LOG, AUG_3), "HYE-ML-260803");
    check("GC request log", dailyIdPrefix(ID_KINDS.GC_REQUEST_LOG, AUG_3), "HYE-GCR-260803");

    // The lengths the issue and CLAUDE.md both wrote down wrong. Recorded as
    // measurements rather than as a constant anything reads: `LEFT({Invoice ID},
    // 13)` matched 0 rows on the live base because the prefix is 14 characters,
    // and four families would need four such numbers. Nothing hard-codes a length
    // now, and these are here so the claim stays checkable.
    log("");
    log("prefix lengths — the reason no length is hard-coded anywhere:");
    check("Invoice prefix is 14 chars, not the 13 #164 was filed with", dailyIdPrefix(ID_KINDS.INVOICE, AUG_3).length, 14);
    check("PR is 13", dailyIdPrefix(ID_KINDS.PR, AUG_3).length, 13);
    check("PO is 13 since #313, and was 15", dailyIdPrefix(ID_KINDS.PO, AUG_3).length, 13);
    check("Delivery is 13", dailyIdPrefix(ID_KINDS.DELIVERY, AUG_3).length, 13);
    check("Direct purchase is 13", dailyIdPrefix(ID_KINDS.DIRECT_PURCHASE, AUG_3).length, 13);
    check("Asset is 14", dailyIdPrefix(ID_KINDS.ASSET, AUG_3).length, 14);
    check("Material log is 13", dailyIdPrefix(ID_KINDS.MATERIAL_LOG, AUG_3).length, 13);
    check("GC request log is 14", dailyIdPrefix(ID_KINDS.GC_REQUEST_LOG, AUG_3).length, 14);

    log("");
    log("the ID field each family counts — never a date field:");
    check("PR", ID_KINDS.PR.idField, "PR ID");
    check("PO", ID_KINDS.PO.idField, "PO ID");
    check("Invoice", ID_KINDS.INVOICE.idField, "Invoice ID");
    check("Delivery", ID_KINDS.DELIVERY.idField, "Delivery ID");
    // #272 — the fifth family, and the one with the most tempting date field on its
    // own record: `Issue Date` is copied off the vendor's document and is routinely
    // months old, so counting it would be #164 with a worse input.
    check("Direct purchase", ID_KINDS.DIRECT_PURCHASE.idField, "Direct Purchase ID");
    // #335 — the sixth family, and the only one whose ID is PRINTED and stuck to a
    // physical object. Two rows sharing it is two labels on two assets.
    check("Asset", ID_KINDS.ASSET.idField, "Asset ID");
    // #675 — the seventh, a log with no document above it; its rows carry `Event Date`,
    // the day a site says the material moved, which can be days before the row.
    check("Material log", ID_KINDS.MATERIAL_LOG.idField, "Material Log ID");
    // #693 — the eighth, Material Log's shape again: a request's `Event Date` is the day the GC was
    // asked, which can be days before the row is recorded.
    check("GC request log", ID_KINDS.GC_REQUEST_LOG.idField, "GC Request Log ID");
    // The defect as a property rather than as four equalities: whatever a kind
    // names, it must not be one of the fields a date lives in.
    const kinds = Object.entries(ID_KINDS);
    assert(
        "no kind names a date field (the #164 defect, as a property)",
        kinds.every(([, kind]) => !DATE_FIELD_NAMES.includes(kind.idField))
    );
    assert("every family is registered", kinds.length === 8);
    // Every prefix distinct, as a property rather than six equalities: two families
    // sharing a token would share a daily namespace and mint colliding sequences.
    const tokens = kinds.map(([, kind]) => kind.token);
    check("no two families share a token", new Set(tokens).size, tokens.length);
    check("the asset token", ID_KINDS.ASSET.token, "HYE-AST");
    // #313 CLOSED THE ONE EXCEPTION, AND THIS IS THE STRONGER PIN THAT REPLACED IT.
    // While PO carried a four-digit year this counted families on each width, five
    // against one, which kept the split visible but left `yearDigits` sitting there
    // to be turned. The registry carries no width at all now, so what is asserted is
    // that no family declares one AND that every prefix is the same shape: token,
    // dash, six digits. A family re-declaring a width fails the first; one reaching
    // a longer stamp some other way fails the second.
    check("no family declares a year width",
        kinds.filter(([, k]) => "yearDigits" in k).map(([name]) => name).join(",") || "none",
        "none");
    for (const [name, kind] of kinds) {
        assert(
            `  ${name} stamps six digits`,
            new RegExp(`^${kind.token}-\\d{6}$`).test(dailyIdPrefix(kind, AUG_3))
        );
    }

    log("");
    log("assembling an ID:");
    check("padded to two digits", formatSequentialId("HYE-INV-260803", 2), "HYE-INV-260803-02");
    check("and the pad width is the shared constant", SEQ_PAD_LENGTH, 2);

    // ── the width is per family, and only one family declares one (#335) ────
    // The mechanism this rests on: `formatSequentialId` reads `padLength` through a
    // DEFAULT, so a family that declares none is untouched by the option existing.
    // That is what let the asset sequence widen without a line changing for the
    // other five, and it is worth a check because the failure would be silent —
    // every document ID in the system quietly gaining a digit.
    log("");
    log("the sequence width is per family, and five families do not have one:");
    check("only one family declares a padLength",
        kinds.filter(([, k]) => k.padLength !== undefined).length, 1);
    check("and it is the asset", ID_KINDS.ASSET.padLength, 3);
    for (const [name, kind] of kinds) {
        if (kind.padLength !== undefined) continue;
        check(`  ${name} still pads to two`,
            formatSequentialId(dailyIdPrefix(kind, AUG_3), 7, { padLength: kind.padLength })
                .slice(-3), "-07");
    }
    check("the asset pads to three",
        formatSequentialId(dailyIdPrefix(ID_KINDS.ASSET, AUG_3), 7,
            { padLength: ID_KINDS.ASSET.padLength }), "HYE-AST-260803-007");
    check("and widens rather than wrapping past its pad",
        formatSequentialId("HYE-AST-260803", 1000, { padLength: 3 }), "HYE-AST-260803-1000");

    // ── a batch of consecutive ids (#335) ───────────────────────────────────
    // One registration creates many assets, so the ids have to run from the
    // sequence the query found without a gap and without overlapping the next
    // batch. The off-by-one is the whole content of formatSequentialIds and this is
    // where it is pinned.
    log("");
    log("a batch is contiguous from the sequence the query found:");
    const batch = formatSequentialIds("HYE-AST-260803", 4, 3, { padLength: 3 });
    check("three ids", batch.join(" "), "HYE-AST-260803-004 HYE-AST-260803-005 HYE-AST-260803-006");
    check("a batch of one is the singular shape",
        formatSequentialIds("HYE-AST-260803", 1, 1, { padLength: 3 }).join(""), "HYE-AST-260803-001");
    // THE ROUND TRIP IS THE PROPERTY, not the literals above: what a batch writes,
    // the next batch's nextSequence must read back as the number after it. That is
    // "no gap and no overlap" stated once rather than as two separate claims.
    const nextAfterBatch = nextSequence(batch, "HYE-AST-260803");
    check("and the next batch starts after it", nextAfterBatch, 7);
    const second = formatSequentialIds("HYE-AST-260803", nextAfterBatch, 2, { padLength: 3 });
    check("which does not overlap the first",
        batch.filter((id) => second.includes(id)).length, 0);
    check("nor leave a gap", second[0], "HYE-AST-260803-007");
    // A count of zero is a quantity computed wrong, and returning [] would let a
    // registration report success having created nothing.
    let batchThrew = false;
    try {
        formatSequentialIds("HYE-AST-260803", 1, 0, { padLength: 3 });
    } catch {
        batchThrew = true;
    }
    assert("a count of zero is refused rather than returning nothing", batchThrew);
    // Widening rather than wrapping or colliding. padStart does not truncate.
    check("past 99 the sequence widens, it does not wrap", formatSequentialId("HYE-INV-260803", 100), "HYE-INV-260803-100");

    log("");
    log("the sequence is MAX + 1, not count + 1:");
    check("an empty table starts at 1", nextSequence([], "HYE-INV-260803"), 1);
    check("nullish is an empty table", nextSequence(null, "HYE-INV-260803"), 1);
    check("no sibling starts at 1", nextSequence(["HYE-INV-260802-07"], "HYE-INV-260803"), 1);
    check(
        "consecutive siblings continue",
        nextSequence(["HYE-INV-260803-01", "HYE-INV-260803-02"], "HYE-INV-260803"),
        3
    );
    // The live gaps #164 measured: HYE-INV-260716 holds [02, 03] and
    // HYE-INV-260727 holds [03, 04], so count + 1 is a number that already exists
    // in both. This is the case that makes max load-bearing rather than tidy.
    check(
        "a gap from a deleted row is stepped over, not reused",
        nextSequence(["HYE-INV-260716-02", "HYE-INV-260716-03"], "HYE-INV-260716"),
        4
    );
    check(
        "the other measured gap",
        nextSequence(["HYE-INV-260727-03", "HYE-INV-260727-04"], "HYE-INV-260727"),
        5
    );
    check("order does not matter", nextSequence(["HYE-INV-260803-05", "HYE-INV-260803-01"], "HYE-INV-260803"), 6);
    check("a hand-typed 99 pushes the next one to 100", nextSequence(["HYE-PO-260715-99"], "HYE-PO-260715"), 100);

    log("");
    log("membership: the formula narrows, this function decides:");
    // A row the server-side FIND admits but that is not a sibling. Over-matching
    // must cost rows, never corrupt a number.
    check(
        "a longer date segment is not a sibling",
        nextSequence(["HYE-INV-260803X-09"], "HYE-INV-260803"),
        1
    );
    // A child ID is not a sibling: the parent alone decides the answer, and the
    // child adds nothing on top of it. (It would take a cross-table query to see
    // one here at all — this pins the rule, not a reachable case.)
    check(
        "a child ID under a sibling contributes nothing",
        nextSequence(["HYE-INV-260803-01", "HYE-INV-260803-01-001"], "HYE-INV-260803"),
        2
    );
    check(
        "and a child ID on its own is ignored entirely",
        nextSequence(["HYE-INV-260803-01-001"], "HYE-INV-260803"),
        1
    );
    check("a non-numeric tail is ignored", nextSequence(["HYE-INV-260803-QA"], "HYE-INV-260803"), 1);
    check("the bare prefix with no sequence is ignored", nextSequence(["HYE-INV-260803"], "HYE-INV-260803"), 1);
    check("a blank ID is ignored", nextSequence(["", null, undefined], "HYE-INV-260803"), 1);
    check("a non-string is ignored", nextSequence([42, {}], "HYE-INV-260803"), 1);
    // The hand-made fixtures on this base. `HYE-PR-TESTQA-99` is inert against
    // every generated prefix because a generated date segment is digits.
    check(
        "the TESTQA fixtures cannot be siblings of a generated prefix",
        nextSequence(["HYE-PR-TESTQA-01", "HYE-PR-TESTQA-99"], "HYE-PR-260803"),
        1
    );

    log("");
    log("the predicate (prefixMatch, in lib/airtableFormula.js):");
    check(
        "an anchored FIND, not a LEFT with a magic length",
        prefixMatch("Invoice ID", "HYE-INV-260803"),
        'FIND("HYE-INV-260803", {Invoice ID}) = 1'
    );
    check(
        "the prefix is escaped like any other interpolated value",
        prefixMatch("Invoice ID", 'HYE-INV-2608"03'),
        'FIND("HYE-INV-2608\\"03", {Invoice ID}) = 1'
    );
    const refuses = (fn) => {
        try {
            fn();
            return "accepted";
        } catch {
            return "refused";
        }
    };
    // FIND("", x) is 1 for every row, i.e. the whole table — the answer the OR
    // builders' FALSE() exists to avoid. Refuse rather than emit it.
    check("an empty prefix is refused, not matched against everything", refuses(() => prefixMatch("Invoice ID", "")), "refused");
    check("a nullish prefix is refused", refuses(() => prefixMatch("Invoice ID", null)), "refused");
    check("a braced field name is refused, as everywhere else", refuses(() => prefixMatch("F}{", "HYE")), "refused");

    // --- Part 1b: child IDs, the same rule with a seqPrefix ---------------
    log("");
    log("child IDs — one nextSequence for both shapes:");
    // The plain child sequence. Same function, same max rule.
    check(
        "a dense child sequence continues",
        nextSequence(["HYE-PR-260710-07-001", "HYE-PR-260710-07-002"], "HYE-PR-260710-07"),
        3
    );
    // THE LIVE CASE. HYE-PR-260722-09 holds exactly one PR Item, -002, because a
    // Draft re-save created the new generation before deleting the old one. Under
    // count + 1 the next item was -002 again.
    check(
        "the measured live gap: one item at -002, next is -003 not -002",
        nextSequence(["HYE-PR-260722-09-002"], "HYE-PR-260722-09"),
        3
    );
    check(
        "and its Quotation counterpart, one at -Q02",
        nextSequence(["HYE-PR-260722-09-Q02"], "HYE-PR-260722-09", { seqPrefix: "Q" }),
        3
    );

    // Two independent sequences under one parent. Neither may see the other, or a
    // PR with 2 items and 1 quotation would number the next quotation Q03.
    const bothShapes = ["HYE-PR-260722-09-001", "HYE-PR-260722-09-002", "HYE-PR-260722-09-Q01"];
    check("Q rows are invisible to the plain sequence", nextSequence(bothShapes, "HYE-PR-260722-09"), 3);
    check(
        "and plain rows are invisible to the Q sequence",
        nextSequence(bothShapes, "HYE-PR-260722-09", { seqPrefix: "Q" }),
        2
    );
    check("no siblings starts at 1", nextSequence([], "HYE-PR-260710-07", { seqPrefix: "Q" }), 1);
    // A wrong idField reads undefined off every sibling; generateChildId throws on
    // that rather than letting it look like a childless parent, but the pure
    // function still has to treat it as "no siblings" rather than crashing.
    check("undefined ids are ignored, not crashed on", nextSequence([undefined, undefined], "HYE-PR-260710-07"), 1);

    // #40 — THE READING ITSELF, which `lib/poQuotations.js` orders a request's
    // quotations by. It is the membership test `nextSequence` runs, so the two cannot
    // disagree about what a sibling is.
    log("");
    log("the sequence an id carries, which quotations are ordered by (#40):");
    const Q = { seqPrefix: "Q" };
    check("a quotation's number", sequenceOf("HYE-PR-260710-07-Q03", "HYE-PR-260710-07", Q), 3);
    check("  past its padding", sequenceOf("HYE-PR-260710-07-Q100", "HYE-PR-260710-07", Q), 100);
    check("  a plain child is not a quotation", sequenceOf("HYE-PR-260710-07-001", "HYE-PR-260710-07", Q), null);
    check("  and a quotation is not a plain child", sequenceOf("HYE-PR-260710-07-Q01", "HYE-PR-260710-07"), null);
    check("  another request's is not this one's", sequenceOf("HYE-PR-260710-08-Q01", "HYE-PR-260710-07", Q), null);
    check("  a hand-typed suffix is not a number", sequenceOf("HYE-PR-260710-07-Q01a", "HYE-PR-260710-07", Q), null);
    check("  nor is a non-string", sequenceOf(undefined, "HYE-PR-260710-07", Q), null);
    // THE CASE THE READING EXISTS FOR: the string order and the number order part at
    // the padding's width, and only the number is the sequence.
    const pastPadding = ["HYE-PR-260710-07-Q11", "HYE-PR-260710-07-Q100"];
    check("  the string sort puts the hundredth first", [...pastPadding].sort().join(" "), "HYE-PR-260710-07-Q100 HYE-PR-260710-07-Q11");
    check(
        "  the numbers do not",
        pastPadding.map((id) => sequenceOf(id, "HYE-PR-260710-07", Q)).join(" "),
        "11 100"
    );
    check("  and nextSequence reads the same numbers", nextSequence(pastPadding, "HYE-PR-260710-07", Q), 101);

    log("");
    log("assembling a child ID:");
    check(
        "3 digits, no label",
        formatSequentialId("HYE-PR-260710-07", 1, { padLength: 3 }),
        "HYE-PR-260710-07-001"
    );
    check(
        "2 digits and a Q label",
        formatSequentialId("HYE-PR-260710-07", 1, { padLength: 2, seqPrefix: "Q" }),
        "HYE-PR-260710-07-Q01"
    );
    // Round-trip: what formatSequentialId writes, nextSequence must read back.
    // This is the property that makes one module cover both shapes; a mismatch
    // between the writer and the reader is exactly how a duplicate is minted.
    log("");
    log("round trip — every registered shape writes what nextSequence reads:");
    for (const [link, kind] of Object.entries(CHILD_KINDS)) {
        const opts = { padLength: kind.padLength, seqPrefix: kind.seqPrefix };
        const first = formatSequentialId("PARENT-01", 1, opts);
        const second = formatSequentialId("PARENT-01", 2, opts);
        const back = nextSequence([first, second], "PARENT-01", { seqPrefix: kind.seqPrefix });
        check(`${link} (${first})`, back, 3);
    }

    // #470: THE NEXT CHILD ID IS ONE COMPOSITION, asked with the siblings
    // `generateChildId` read and with none by `generateFirstChildIds`, so a new asset's
    // unread first row and every later event share one sequence. Literals,
    // because an assertion written in terms of the composition holds for any wrong one.
    log("");
    log("the next child ID — one composition, for a parent read and for one just made (#470):");
    const ASSET_LOG = childKind("Assets", "Asset Log");
    const QUOTATIONS = childKind("Purchase Requests", "Quotations");
    check("an asset with no history takes -001", nextChildId(ASSET_LOG, "HYE-AST-261001-005", []), "HYE-AST-261001-005-001");
    check(
        "  and after two events, -003",
        nextChildId(ASSET_LOG, "HYE-AST-261001-005", ["HYE-AST-261001-005-001", "HYE-AST-261001-005-002"]),
        "HYE-AST-261001-005-003"
    );
    check(
        "  another asset's rows are not its siblings",
        nextChildId(ASSET_LOG, "HYE-AST-261001-005", ["HYE-AST-261001-004-007"]),
        "HYE-AST-261001-005-001"
    );
    check("a quotation keeps its label", nextChildId(QUOTATIONS, "HYE-PR-260710-07", ["HYE-PR-260710-07-Q01"]), "HYE-PR-260710-07-Q02");
    check(
        "  and a plain child does not count toward it",
        nextChildId(QUOTATIONS, "HYE-PR-260710-07", ["HYE-PR-260710-07-003"]),
        "HYE-PR-260710-07-Q01"
    );
    for (const [link, kind] of Object.entries(CHILD_KINDS)) {
        const first = nextChildId(kind, "PARENT-01", []);
        const second = nextChildId(kind, "PARENT-01", [first]);
        check(`  ${link}: a second child follows the first, and both read back`, nextSequence([first, second], "PARENT-01", { seqPrefix: kind.seqPrefix }), 3);
    }

    log("");
    log("the child registry:");
    check("all eleven child relations are registered", Object.keys(CHILD_KINDS).length, 11);
    check("Quotations is the only labeled sequence",
        Object.values(CHILD_KINDS).filter((k) => k.seqPrefix).length, 1);
    check("and the only one padded to 2", Object.values(CHILD_KINDS).filter((k) => k.padLength === 2).length, 1);
    assert(
        "every entry names an ID field, never a date or a link field",
        Object.values(CHILD_KINDS).every((k) => /^[\w /]+ ID$/.test(k.idField))
    );

    // The key is `Parent Table::Link Field`, because 7 of the 8 link-field names
    // are carried by more than one table on this base (measured 2026-08-03).
    assert(
        "every key is a parent::field pair, not a bare field name",
        Object.keys(CHILD_KINDS).every((key) => key.split("::").length === 2 && key.split("::").every(Boolean))
    );
    check("childKeyFor builds the same key the registry uses",
        childKeyFor("Purchase Requests", "PR Items"), "Purchase Requests::PR Items");
    assert("and that key resolves", Boolean(childKind("Purchase Requests", "PR Items")));
    // The shared names, as the reason the pair exists. Each of these is a real
    // link field on a second table; registering it would have collided under the
    // old key.
    check(
        "Quotations.\"PR Items\" is a different relation from Purchase Requests'",
        refuses(() => childKind("Quotations", "PR Items")),
        "refused"
    );
    check(
        "PO Items.\"Delivery Items\" likewise",
        refuses(() => childKind("PO Items", "Delivery Items")),
        "refused"
    );
    check(
        "Materials.\"PO Items\" likewise",
        refuses(() => childKind("Materials", "PO Items")),
        "refused"
    );
    check("an unregistered pair throws rather than defaulting",
        refuses(() => childKind("Purchase Requests", "Notes")), "refused");
    check("a missing link field throws", refuses(() => childKind("Purchase Requests", undefined)), "refused");
    check("so does a missing parent table", refuses(() => childKind(undefined, "PR Items")), "refused");

    // DUPLICATE KEYS CANNOT BE SEEN FROM THE IMPORTED OBJECT. Two identical keys
    // in an object literal are not an error: the later wins at parse time and the
    // earlier is gone, so Object.keys reports one entry and every check that reads
    // the imported object agrees with it. The only place the duplicate still
    // exists is the source, so it has to be counted there.
    log("");
    log("duplicate registry keys — counted on the AST, since the object cannot show them:");
    const seq = parseFile("lib/idSequence.js");
    let registryProps = null;
    walk(seq.ast, (node) => {
        if (node.type !== "VariableDeclarator") return;
        if (node.id?.name !== "CHILD_KINDS" || node.init?.type !== "ObjectExpression") return;
        registryProps = node.init.properties
            .filter((p) => p.type === "Property")
            .map((p) => (p.key.type === "Literal" ? p.key.value : p.key.name));
    });
    assert("found the CHILD_KINDS object literal in the source", Array.isArray(registryProps));
    check("the source lists as many entries as the object exposes",
        registryProps?.length, Object.keys(CHILD_KINDS).length);
    const dupes = (registryProps ?? []).filter((k, i, all) => all.indexOf(k) !== i);
    assert(
        dupes.length === 0
            ? "no key is written twice (a repeat would be silently discarded)"
            : `written twice, and the later silently wins: ${[...new Set(dupes)].join(", ")}`,
        dupes.length === 0
    );

    // #684 — THE READ AFTER THE WRITE. Who keeps an ID and who moves is a judgment over
    // record ids and IDs alone, so it is pinned here by value; that the read is made, and
    // made before anything is returned, is Part 2's.
    log("");
    log("the read after the write — who keeps an ID and who moves first, by value (#684):");
    const row = (recordId, id) => ({ recordId, id });
    const alone = readBackAfterWrite(["recM"], [row("recA", "HYE-ML-261201-01"), row("recM", "HYE-ML-261201-02")]);
    check("a row no other row shares its ID with keeps it", `${alone.clash} ${alone.movesFirst}`, "false false");
    // Two writers, each reading the same rows in its own order — a read hands rows back
    // in no order this rule may lean on.
    const race = [row("recQ", "HYE-ML-261201-02"), row("recB", "HYE-ML-261201-02"), row("recZ", "HYE-ML-261201-01")];
    const raceQ = readBackAfterWrite(["recQ"], race);
    const raceB = readBackAfterWrite(["recB"], [...race].reverse());
    check("two rows on one ID both read the clash", `${raceQ.clash} ${raceB.clash}`, "true true");
    check("  and exactly one moves first, the lower record id, whichever order each read came in", `${raceQ.movesFirst} ${raceB.movesFirst}`, "false true");
    // A batch is decided at the ID it shares, by the rows holding THAT ID — not by the
    // batch's lowest record id, which here is below the other writer's and would say
    // the opposite.
    const batchRead = [row("recA1", "HYE-AST-261201-001"), row("recX2", "HYE-AST-261201-002"), row("recC9", "HYE-AST-261201-002")];
    const batchA = readBackAfterWrite(["recA1", "recX2"], batchRead);
    const batchC = readBackAfterWrite(["recC9"], batchRead);
    check("a batch sharing one of its IDs reads the clash", batchA.clash, true);
    check("  decided by the rows holding the shared ID: recC9 is below recX2", `${batchA.movesFirst} ${batchC.movesFirst}`, "false true");
    // Sequence order, not string order: `-100` sorts before `-99` as text.
    const wide = readBackAfterWrite(["recM100", "recM99"], [row("recM100", "HYE-ML-261201-100"), row("recM99", "HYE-ML-261201-99")]);
    check("a writer's rows come back in sequence order, -99 before -100", wide.mine.map((r) => r.id).join(" "), "HYE-ML-261201-99 HYE-ML-261201-100");
    const wideRace = readBackAfterWrite(
        ["recM99", "recM100"],
        [row("recM99", "HYE-ML-261201-99"), row("recM100", "HYE-ML-261201-100"), row("recA", "HYE-ML-261201-100"), row("recZ", "HYE-ML-261201-99")]
    );
    check("  and the lowest shared ID is -99, where recM99 is below recZ", wideRace.movesFirst, true);
    let missing = "";
    try {
        readBackAfterWrite(["recGone"], [row("recA", "HYE-ML-261201-01")]);
    } catch (error) {
        missing = error.message;
    }
    assert("a row of the writer's that the read does not hold throws, naming it", missing.includes("recGone"));

    // --- Part 2: lib/idSequence.server.js's shape --------------------------------------
    log("");
    log("lib/idSequence.server.js — no daily counter reads a date field (parsed, fail-closed):");

    const ids = parseFile("lib/idSequence.server.js");

    // Every filterByFormula in the file, and every string literal in it. A
    // reintroduced `IS_SAME({Issue Date}, TODAY(), 'day')` is caught by both.
    const formulas = [];
    const literals = [];
    walk(ids.ast, (node) => {
        if (node.type === "Property") {
            const name = node.key?.type === "Identifier" ? node.key.name : node.key?.value;
            if (name === "filterByFormula") formulas.push(ids.source.slice(node.value.start, node.value.end));
        }
        if (node.type === "Literal" && typeof node.value === "string") literals.push(node.value);
        if (node.type === "TemplateElement") literals.push(node.value.cooked ?? "");
    });

    assert("it still builds a filterByFormula at all (else this check is inert)", formulas.length > 0);
    check("exactly one, shared by every family", formulas.length, 1);
    check("and it is a bare prefixMatch() call", formulas[0], "prefixMatch(kind.idField, prefix)");

    const named = DATE_FIELD_NAMES.filter((field) => literals.some((text) => text.includes(`{${field}}`)));
    assert(
        named.length === 0
            ? "no date field is referenced in any formula string"
            : `a date field is back in a formula: ${named.join(", ")}`,
        named.length === 0
    );
    assert(
        "TODAY() is gone — Airtable is no longer asked what day it is",
        !literals.some((text) => text.includes("TODAY()"))
    );
    assert("IS_SAME is gone with it", !literals.some((text) => text.includes("IS_SAME")));

    // Every generator must go through the shared helper, or "one rule" is a
    // comment rather than a fact. Each body is one return of mintDailyId(...).
    // #335 ADDED A PLURAL HELPER AND THE SINGULAR NOW DELEGATES TO IT, so this
    // accepts either — but only either. `mintDailyIds` owns the lock and the one
    // query; `mintDailyId` is `mintDailyIds(..., 1, ...)`. A generator reaching past
    // both to build its own is what this is here to catch.
    //
    // THE GENERATORS ARE READ OFF THE FILE SINCE #684, every exported `generateNext…`.
    // This was a list of six, and `Material Log` (#675) and `GC Request Log` (#693)
    // shipped beside it unchecked. A family is one generator, so the count is held to
    // `ID_KINDS`', which is a second path to it.
    const GENERATORS = [];
    walk(ids.ast, (node) => {
        const fn = node.type === "ExportNamedDeclaration" ? node.declaration : null;
        if (fn?.type === "FunctionDeclaration" && /^generateNext/.test(fn.id?.name ?? "")) GENERATORS.push(fn.id.name);
    });
    check("one generator per family in ID_KINDS", GENERATORS.length, Object.keys(ID_KINDS).length);
    const delegating = [];
    walk(ids.ast, (node) => {
        if (node.type !== "FunctionDeclaration" || !GENERATORS.includes(node.id?.name)) return;
        const body = ids.source.slice(node.body.start, node.body.end);
        if (/\breturn mintDailyIds?\(/.test(body)) delegating.push(node.id.name);
    });
    check("every generator delegates to the one helper", delegating.length, GENERATORS.length);
    for (const name of GENERATORS) {
        assert(`${name} delegates`, delegating.includes(name));
    }

    // The pure rule must not be re-implemented here — that is the duplication the
    // split exists to prevent, and it would be invisible to Part 1.
    let importsSequence = false;
    walk(ids.ast, (node) => {
        if (node.type === "ImportDeclaration" && /idSequence/.test(node.source.value)) importsSequence = true;
    });
    assert("and take the rule from lib/idSequence.js rather than restating it", importsSequence);

    // generateChildId must read the siblings' own ID field, not the array length.
    const childBody = (() => {
        let src = null;
        walk(ids.ast, (node) => {
            if (node.type === "FunctionDeclaration" && node.id?.name === "generateChildId") {
                src = ids.source.slice(node.body.start, node.body.end);
            }
        });
        return src;
    })();
    assert("generateChildId exists", Boolean(childBody));
    // #684: off the child table, by the parent's own ID, through the one reader — the
    // parent is not found, so a sibling its link array does not name is read too.
    assert("it reads the siblings off the child table by the parent's ID, through the one reader", /readIds\(childTableName, kind, prefix\)/.test(childBody ?? ""));
    assert("  and finds no parent", !/\.find\(|findByRecordIds\(/.test(childBody ?? ""));
    // #470 moved the composition into lib/idSequence.js, where the first child of a new
    // parent asks it too — so the claim is that this asks it and builds none of its own.
    assert("and takes its ID from nextChildId, the composition the first child shares", /nextChildId\(/.test(childBody ?? ""));
    assert("  building no sequence or shape of its own", !/nextSequence\(|formatSequentialId\(/.test(childBody ?? ""));
    // The defect, as a shape: counting the link array's length is what produced a
    // duplicate, so `.length + 1` must not come back.
    assert(
        "it does not count the link array's length",
        !/\.length\s*\)?\s*\+\s*1/.test(childBody ?? "")
    );
    assert(
        "it asks CHILD_KINDS for the shape rather than defaulting one",
        /childKind\(/.test(childBody ?? "")
    );

    // #684: EVERY MINT READS AGAIN AFTER ITS WRITE BEFORE IT RETURNS. The rows `createFn`
    // made go through `confirmIds` — the one place that reads them back and moves a row
    // another row's ID collides with — and the mint never returns `createFn`'s answer
    // itself, which is the shape it had until #684 and the one a row leaves unconfirmed by.
    log("");
    log("every mint reads again after its write before it returns (#684):");
    const readBackFacts = ({ ast }, name) => {
        let fn = null;
        walk(ast, (node) => {
            if (node.type === "FunctionDeclaration" && node.id?.name === name) fn = node;
        });
        if (!fn) return "missing";
        const created = callsTo(fn, "createFn");
        const confirms = callsTo(fn, "confirmIds");
        let returnsCreate = false;
        walk(fn, (node) => {
            const value = node.type === "ReturnStatement" ? node.argument : node.type === "ArrowFunctionExpression" && node.expression ? node.body : null;
            const inner = value?.type === "AwaitExpression" ? value.argument : value;
            if (inner && created.includes(inner)) returnsCreate = true;
        });
        const after = created.length === 1 && confirms.length === 1 && created[0].start < confirms[0].end;
        return `creates ${created.length}, confirms ${confirms.length}, after ${after}, returns its answer ${returnsCreate}`;
    };
    for (const name of ["mintDailyIds", "generateChildId"]) {
        check(`  ${name}`, readBackFacts(ids, name), "creates 1, confirms 1, after true, returns its answer false");
    }
    let confirmReads = 0;
    walk(ids.ast, (node) => {
        if (node.type === "FunctionDeclaration" && node.id?.name === "confirmIds") confirmReads = callsTo(node, "readIds").length;
    });
    check("  confirmIds reads back through the one reader the mint counted with", confirmReads, 1);
    const plantedReadBack = parseSource(
        "async function mintDailyIds(tableName, kind, count, createFn) {\n" +
            "  return withKeyLock(k, async () => { await readIds(tableName, kind, prefix); return createFn(ids); });\n" +
            "}\n" +
            "async function generateChildId(c, createFn) {\n" +
            "  return withKeyLock(k, async () => { await confirmIds({}, nextIds); return createFn(id); });\n" +
            "}\n",
        "<planted-read-back>"
    );
    check("  a mint returning its createFn's answer unread is seen", readBackFacts(plantedReadBack, "mintDailyIds"), "creates 1, confirms 0, after false, returns its answer true");
    check("  and one reading before its write is seen", readBackFacts(plantedReadBack, "generateChildId"), "creates 1, confirms 1, after false, returns its answer true");

    // #470: THE FIRST CHILD OF A PARENT JUST MADE. No lock and no read are the point of
    // it — a registration's `Created` rows go ten to a request because nothing is read
    // first — and so are the two things that make that safe: the ID is `nextChildId`
    // over NO siblings, and a parent whose link array is not empty is refused. Each is
    // read as the expression that decides it, beside a planted copy doing all of it
    // wrong, since naming the calls would be satisfied by every wrong version of them.
    log("");
    log("generateFirstChildIds — nextChildId over no siblings, with no lock and no read (#470):");
    const firstChildFacts = ({ ast, source }) => {
        let fn = null;
        walk(ast, (node) => {
            if (node.type === "FunctionDeclaration" && node.id?.name === "generateFirstChildIds") fn = node;
        });
        if (!fn) return { found: false };
        const body = source.slice(fn.body.start, fn.body.end);
        const text = (node) => (node ? source.slice(node.start, node.end) : "none");
        let refuses = false;
        walk(fn, (node) => {
            if (node.type !== "IfStatement" || !/childRecordIds/.test(text(node.test)) || !/\.length/.test(text(node.test))) return;
            walk(node.consequent, (inner) => {
                if (inner.type === "ThrowStatement") refuses = true;
            });
        });
        return {
            found: true,
            siblings: callsTo(fn, "nextChildId").map((call) => text(call.arguments[2])).join(", ") || "none",
            kind: callsTo(fn, "childKind").length,
            locks: /withKeyLock\(/.test(body),
            reads: /\bbase\(|\.find\(|\.select\(|findByRecordIds\(|findChildRecords\(|getLinkedRecords\(/.test(body),
            builds: /nextSequence\(|formatSequentialIds?\(|padStart\(|-0+1\b/.test(body),
            refuses,
            // What the create is handed, so one call per ID inside a loop reads as that.
            creates: callsTo(fn, "createFn").map((call) => text(call.arguments[0])).join(", ") || "none",
        };
    };
    const first = firstChildFacts(ids);
    assert("lib/idSequence.server.js declares generateFirstChildIds", first.found);
    check("  it mints with nextChildId over an empty sibling list", first.siblings, "[]");
    check("  asking CHILD_KINDS for the shape", first.kind, 1);
    check("  takes no lock", first.locks, false);
    check("  reads nothing", first.reads, false);
    check("  builds no ID of its own", first.builds, false);
    check("  refuses a parent whose link array is not empty", first.refuses, true);
    check("  and hands every ID to the create at once", first.creates, "childIds");
    const plantedFirst = firstChildFacts(
        parseSource(
            "export async function generateFirstChildIds({ parentTableName, parents }, createFn) {\n" +
                "  return withKeyLock('k', async () => {\n" +
                "    await base(parentTableName).find(parents[0].recordId);\n" +
                "    return createFn(parents.map(({ prefix }) => `${prefix}-001`));\n" +
                "  });\n" +
                "}\n",
            "<planted-first-child>"
        )
    );
    check("  a hand-written first ID is seen", `${plantedFirst.siblings} ${plantedFirst.builds}`, "none true");
    check("  a lock and a read are seen", `${plantedFirst.locks} ${plantedFirst.reads}`, "true true");
    check("  a parent with children let through is seen", plantedFirst.refuses, false);
    check("  and a create handed anything but the minted list is seen", plantedFirst.creates, "parents.map(({ prefix }) => `${prefix}-001`)");

    // --- Part 3: every child call site, enumerated ------------------------
    // Fail-closed in authz-structure.mjs's shape: a new child table added later
    // is covered without anyone remembering to register it here. It cannot be a
    // hard-coded list, or the next one would be invisible.
    log("");
    log("every generateChildId call site under lib/ (enumerated, fail-closed):");

    // A call site names its parent as `TABLES.PURCHASE_REQUESTS`, so the composite
    // key cannot be read straight off the AST. lib/airtable/client.js cannot be
    // imported here — it throws without AIRTABLE_TEST_API_KEY, which is the whole
    // reason this tier exists — so TABLES is read from its own object literal
    // instead. That gives the check a second property for free: a call site whose
    // TABLES.X does not exist is caught rather than silently resolving to
    // undefined.
    const client = parseFile("lib/airtable/client.js");
    const TABLE_NAMES = new Map();
    walk(client.ast, (node) => {
        if (node.type !== "VariableDeclarator") return;
        if (node.id?.name !== "TABLES" || node.init?.type !== "ObjectExpression") return;
        for (const prop of node.init.properties) {
            if (prop.type !== "Property" || prop.value.type !== "Literal") continue;
            TABLE_NAMES.set(prop.key.type === "Identifier" ? prop.key.name : prop.key.value, prop.value.value);
        }
    });
    check("resolved TABLES from client.js's own literal", TABLE_NAMES.size > 0, true);

    /** `TABLES.PR_ITEMS` -> "PR Items", or null if it is not that shape. */
    const resolveTable = (node) => {
        if (node?.type !== "MemberExpression") return null;
        if (node.object?.type !== "Identifier" || node.object.name !== "TABLES") return null;
        const member = node.property?.type === "Identifier" ? node.property.name : null;
        return member && TABLE_NAMES.has(member) ? TABLE_NAMES.get(member) : null;
    };

    const callSites = [];
    // #470: the first child of a parent just made is minted by `generateFirstChildIds`,
    // which reads the same registry and is enumerated the same way — what it does not
    // need is a child table, since it reads no siblings.
    const firstCallSites = [];
    const problems = [];
    for (const rel of listJsFiles(repoPath("lib")).map((f) => toPosix(f.slice(REPO_ROOT.length + 1)))) {
        if (rel === "lib/idSequence.server.js") continue;
        let parsed;
        try {
            parsed = parseFile(rel);
        } catch (err) {
            problems.push(`${rel}: did not parse — ${err.message}`);
            continue;
        }
        walk(parsed.ast, (node) => {
            if (node.type !== "CallExpression") return;
            if (node.callee?.type !== "Identifier") return;
            const minter = node.callee.name;
            if (minter !== "generateChildId" && minter !== "generateFirstChildIds") return;
            const config = node.arguments[0];
            if (config?.type !== "ObjectExpression") {
                problems.push(`${rel}: ${minter}'s first argument is not an object literal`);
                return;
            }
            const props = new Map();
            for (const prop of config.properties) {
                if (prop.type !== "Property") continue;
                const key = prop.key?.type === "Identifier" ? prop.key.name : prop.key?.value;
                props.set(key, prop.value);
            }
            const linkNode = props.get("parentLinkFieldName");
            const link = linkNode?.type === "Literal" ? linkNode.value : null;
            const parent = resolveTable(props.get("parentTableName"));
            const key = parent && link ? childKeyFor(parent, link) : null;
            (minter === "generateChildId" ? callSites : firstCallSites).push({ rel, key, link });

            if (link === null) {
                problems.push(`${rel}: parentLinkFieldName is not a string literal, so it cannot be checked`);
            }
            if (parent === null) {
                problems.push(`${rel}: parentTableName is not a TABLES.X this check can resolve`);
            }
            if (key !== null && !Object.prototype.hasOwnProperty.call(CHILD_KINDS, key)) {
                problems.push(`${rel}: "${key}" is not registered in CHILD_KINDS (lib/idSequence.js)`);
            }
            if (minter === "generateChildId" && !props.has("childTableName")) {
                problems.push(`${rel}: no childTableName — the siblings' IDs cannot be fetched`);
            }
            // The shape moved into the registry. A call site still passing one
            // would be silently ignored, which is worse than failing.
            for (const stale of ["padLength", "seqPrefix"]) {
                if (props.has(stale)) {
                    problems.push(`${rel}: still passes ${stale} — that now comes from CHILD_KINDS and is ignored here`);
                }
            }
        });
    }

    log(`found ${callSites.length} call site(s):`);
    for (const site of callSites) log(`    ${site.key ?? `UNRESOLVED (${site.rel})`}`);
    // A check that finds nothing has stopped checking.
    assert("the walk found call sites at all (else this check is inert)", callSites.length > 0);
    check("one per registered child relation", callSites.length, Object.keys(CHILD_KINDS).length);
    assert(
        problems.length === 0 ? "every call site is registered and complete" : `${problems.length} problem(s):`,
        problems.length === 0
    );
    for (const p of problems) log(`    ${p}`);

    // A registry entry no call site uses is a shape nothing creates — either a
    // dead entry or a caller that stopped going through generateChildId.
    const used = new Set(callSites.map((c) => c.key));
    for (const key of Object.keys(CHILD_KINDS)) {
        assert(`"${key}" is still created through generateChildId`, used.has(key));
    }

    // #470: the first children's minter, enumerated by the walk above and held to the
    // same registry. Its relations are a subset of `generateChildId`'s — a first child
    // has later siblings — so a relation minted ONLY the unread way would be one whose
    // second child nothing can write.
    log(`found ${firstCallSites.length} generateFirstChildIds call site(s):`);
    for (const site of firstCallSites) log(`    ${site.key ?? `UNRESOLVED (${site.rel})`}`);
    assert("the walk found the first children's minter at all (else this part is inert)", firstCallSites.length > 0);
    check(
        "every relation it mints is one generateChildId mints the rest of",
        firstCallSites.filter((site) => !used.has(site.key)).length,
        0
    );
}

if (isMain(import.meta.url)) standalone(title, run);
