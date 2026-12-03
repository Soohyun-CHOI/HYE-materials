// The listed/offered split, and the chip between them (#272, #674).
//
// THE SILENT MUTANT THIS EXISTS FOR: a wait that always answers the same way.
// Collapse listing and offering back into one test and every screen still renders —
// every row simply has a button, or every row simply vanishes the moment somebody
// drafts a request, which is the state #167 shipped and nobody noticed until an
// abandoned draft took an excess off the only list that showed it. Nothing else can
// see that: the strip looks perfectly ordinary with one of the two answers missing,
// because the row that would prove otherwise is the row that is not there.
//
// SO THE FIRST ASSERTION IS THAT THE TWO ANSWERS DIVERGE. Everything after it is
// per-stage detail, and none of it is worth anything if the split has quietly
// become a synonym.
//
// THE STAGE IS `lib/prWait.js`'s AND THE SPLIT `lib/retroactiveRequest.js:coverState`'s,
// which folds the stages of every request covering one invoice item into the two
// answers: listed while no submitted request covers it, offered while nothing does.
// #272's two strips each composed the stage with a rule of their own; #674 made them
// one, so this pins the one composition left.

import { WAIT_COPY, WAIT_STAGE, waitStage } from "../../../lib/prWait.js";
import { coverOf, coverState, waitingItems } from "../../../lib/retroactiveRequest.js";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A record waiting for a request — listed, offered, or let go (#272, #674)";

/** One request covering an invoice item, as the coverage carries it. */
const cover = (status, prRecordId = "recPR1", requester = "recKim") =>
    coverOf({ id: prRecordId, prId: `HYE-PR-${prRecordId}`, requester: [requester], status });

const listed = (covers) => !coverState(covers).taken;
const offered = (covers) => coverState(covers).offered;

export function run({ check, assert, log }) {
    // ── the mutant, first ───────────────────────────────────────────────────
    log("listed and offered are two answers, and something separates them:");
    const inputs = [[], [cover("Draft")], [cover("In Review")], [cover("Withdrawn")]];
    const listing = inputs.map(listed);
    const offering = inputs.map(offered);
    assert(
        "the two disagree on at least one input — a wait with one answer is the defect",
        listing.some((value, i) => value !== offering[i])
    );
    check("and they disagree on exactly the draft", listing.map((v, i) => v !== offering[i]).join(","), "false,true,false,false");
    check("a draft is listed", listed([cover("Draft")]), true);
    check("  and not offered", offered([cover("Draft")]), false);
    check("  and names who holds it", coverState([cover("Draft")]).heldBy?.requesterId, "recKim");

    // ── the three stages ────────────────────────────────────────────────────
    log("");
    log("how far the request a waiting record produced has got:");
    check("nothing covers it", waitStage(null), WAIT_STAGE.none);
    check("a draft covers it", waitStage({ status: "Draft" }), WAIT_STAGE.draft);
    check("in review", waitStage({ status: "In Review" }), WAIT_STAGE.raised);
    check("approved", waitStage({ status: "Approved" }), WAIT_STAGE.raised);
    check("its order signed", waitStage({ status: "PO Signed" }), WAIT_STAGE.raised);
    // #167's rule, unchanged and load-bearing: withdrawal reopens the record, which is
    // why nothing stores a boolean for "covered".
    check("withdrawn reopens it", waitStage({ status: "Withdrawn" }), WAIT_STAGE.none);
    check("  so it is offered again", offered([cover("Withdrawn")]), true);
    // An unknown status is a request somebody can still find on /prs, so the list
    // lets it go.
    check("an unknown status reads as raised", waitStage({ status: "Rejected?" }), WAIT_STAGE.raised);
    check("  so the strip lets it go", listed([cover("Rejected?")]), false);
    check("undefined does not throw", waitStage(undefined), WAIT_STAGE.none);

    // ── several requests on one item ─────────────────────────────────────────
    log("");
    log("several requests on one invoice item, and the one a save leaves out:");
    check(
        "a withdrawn request beside a draft is the draft",
        coverState([cover("Withdrawn", "recOld"), cover("Draft", "recNew")]).heldBy?.prRecordId,
        "recNew"
    );
    check(
        "a submitted one beside a draft has taken it",
        coverState([cover("Draft", "recA"), cover("In Review", "recB")]).taken?.prRecordId,
        "recB"
    );
    check(
        "  and names no holder",
        coverState([cover("Draft", "recA"), cover("In Review", "recB")]).heldBy,
        null
    );
    check(
        "the request a save writes does not count against itself",
        coverState([cover("Draft", "recSelf")], { exceptRecordId: "recSelf" }).offered,
        true
    );
    check("nullish covers are nothing", coverState(undefined).offered, true);

    // ── what waits ──────────────────────────────────────────────────────────
    log("");
    log("what waits on an invoice: something beyond its order, and no submitted request:");
    const coverage = new Map([
        ["recBeyond", { id: "recBeyond", beyond: 3, covers: [] }],
        ["recWithin", { id: "recWithin", beyond: 0, covers: [] }],
        ["recHeld", { id: "recHeld", beyond: 2, covers: [cover("Draft")] }],
        ["recTaken", { id: "recTaken", beyond: 4, covers: [cover("Approved")] }],
    ]);
    const waiting = waitingItems(coverage);
    check("the waiting items", waiting.map((w) => w.id).join(" "), "recBeyond recHeld");
    check("  each saying whether it is offered", waiting.map((w) => w.offered).join(" "), "true false");
    check("no coverage, nothing waiting", waitingItems(undefined).length, 0);

    // ── the chip ────────────────────────────────────────────────────────────
    log("");
    log("the chip a listed-but-unoffered row carries:");
    check("names the person", WAIT_COPY.draftChip("chkim"), "draft with chkim");
    check("and says the state without one", WAIT_COPY.draftChip(null), "draft, not submitted");
    assert("the two voices differ", WAIT_COPY.draftChip("chkim") !== WAIT_COPY.draftChip(null));
    // A chip, not a sentence: the strip gives a row one line (#217's density rule).
    assert("it is chip-sized", WAIT_COPY.draftChip("chkim").length < 30);

    // ── anti-vacuity ────────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — the corpus reaches every stage, and the rule discriminates:");
    const corpus = ["Draft", "In Review", "Approved", "PO Signed", "Withdrawn"].map((s) => [cover(s)]);
    corpus.unshift([]);
    const reached = new Set(corpus.map((c) => (c[0] ? c[0].stage : waitStage(null))));
    check("all three stages are reachable from it", reached.size, 3);
    // Three of six: nothing, a draft, and a withdrawal. A rule that answered the
    // same for every input would show up here as 0 or 6.
    check("and the corpus splits rather than agreeing", corpus.filter(listed).length, 3);
}

if (isMain(import.meta.url)) standalone(title, run);
