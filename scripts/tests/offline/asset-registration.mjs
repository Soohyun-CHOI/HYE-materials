// Registering assets — the pure half (#338).
//
// WHAT THIS FILE IS FOR. `lib/assetRegistration.js` holds judgments two readers reach
// independently, and what a submission may be is the one this file pins: the dialog
// refuses it before sending anything and the action refuses it again, both through
// `readRegistration`, which is pinned here by value (#456). Until #507 it pinned a
// second, the key a typed name was one tool under, which the dialog previewed and the
// write found by; the typed name went with #507, and what a registration picks from is
// `offline/asset-category.mjs`'s now, which holds the catalog's walk by value.
//
// THE JOB RULE IT USED TO PIN IS `offline/asset-job.mjs`'s SINCE #363, and so is
// the deliberate disagreement with `lib/deliveryAccess.js:accessibleJobs`.
// `assignedJobsFor` left `lib/assetRegistration.js` when the retirement made it
// three write paths' rule rather than this screen's. What section 4 keeps is
// `canRegisterAssets`, which really is this dialog's own question.
//
// WHAT IT CANNOT SEE. Whether the catalog the action reads is the one the dialog was
// handed, which is a fact about the base and its timing — the action reads it again, and
// refuses a row the catalog no longer offers, and that it does both is read off the
// source here. It also cannot see rendering, which is this tier's standing limit: that the
// dialog's two steps reach a browser at all is checked with a real session and recorded in
// the pull request.
//
// AND SINCE #449 IT HOLDS WHERE A REGISTRATION LANDS, in the same two halves. What
// the dialog opens at and what a landing's account reads as are pure, held by value
// at their edges. Where the action sends the person — which record, which page,
// which assets selected and what account beside them — is in a module this tier
// cannot load (the action reaches lib/airtable/), and naming the calls would be
// satisfied by every wrong version of them, so the redirect's ARGUMENTS and the
// dialog's submission are read off the AST, each beside a planted file doing it
// wrong. **This said the two failures themselves could never be run here, and #470
// made that false**: a batch that stops short and a log pass that stops are still
// unreachable without breaking the base, but what decides their account is
// `lib/airtableBatch.js` now, which imports nothing — so section 9 runs a
// registration's two passes against a fake base and reads the landing they produce,
// and section 8 holds that the action and the two writers are wired the way section 9
// assumes.
//
// AND SINCE #459 WHICH PART OF A LANDING'S ACCOUNT IS TOLD, by value: each part is a
// dialog, one at a time and the notice first, while the page found it and its key is
// still on the address. What each dialog does with the answer is read off the source in
// `offline/asset-list-view.mjs`, beside the rest of the page.
//
// AND SINCE #455 THE WORDS ARE THE DESIGN'S, pinned by value — `tool` for what the act
// makes, and the act `add` since #485 where #455 made it `create` — and since #456 the
// dialog's own words with them. The scanner that failed a bare `item` here went with the
// rule it held: that rule was the tools area's stricter reading of #303, and the design
// reversed it. What replaces it is the sweep's own claim, that no string in the constant
// says `tool item`. `offline/asset-screen-words.mjs` holds the verb across every asset
// screen.
//
// AND SINCE #469 WHAT THE COMMITMENT SAYS: the count it will add, by value through the
// reading the press makes, and `Adding…` while it sends — read off the dialog as the
// expressions that decide them, with no button disabled for the sending. What the frame
// does with its busy state is `offline/dialog-frame.mjs`'s.
//
// AND SINCE #485 HOW MANY THE FORK'S ANSWER OFFERS: the count not written, which is also
// the count the dialog it opens starts at — by value here, through `openingCount`, and in
// what a failed batch leaves on its landing (section 9). That the fork hands the one value
// to both is `offline/asset-list-view.mjs`'s, off the source.
//
// AND SINCE #507 THE DIALOG'S TWO STEPS: the first picks a name of the catalog and the
// second the levels its rows hold — its size, maker and part number since #514, each still to
// choose refused under itself (`detailRefusals`) — and a submission names the `Asset Categories`
// row the two made, admitted only if the catalog offers it. `readRegistration` is held by value on that row; the action
// reading the catalog afresh, refusing what it no longer offers and drawing the page again
// with the refusal, and the dialog's steps, are read off the source beside planted files.
//
// AND SINCE #565 THE JOB THE DIALOG OPENS ON: the one its list stands on, when it is among the
// reader's own jobs — the scope and the choice's start composed by value in section 0, the
// start read off the dialog in section 8, and what each page hands it off the pages in
// `offline/asset-list-view.mjs`.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import {
    MAX_ASSETS_PER_REGISTRATION,
    ASSET_REGISTRATION_COPY,
    accountToTell,
    addedToTell,
    canRegisterAssets,
    detailRefusals,
    nameOffers,
    openingCount,
    readQuantity,
    readRegistration,
    readRegistrationAccount,
    REGISTRATION_SENT_KEY,
    registrationHeading,
    registrationJobs,
    searchedIn,
} from "../../../lib/assetRegistration.js";
import { ASSET_JOB_COPY, assignedJobsFor, chosenJobId } from "../../../lib/assetJob.js";
import { ASSET_TYPE_VALUES, walkDetails } from "../../../lib/assetCategory.js";
import { assetListScope } from "../../../lib/assetListView.js";
import { ALL_JOBS, assetCategoryPath } from "../../../lib/assetRoutes.js";
import { createInBatches } from "../../../lib/airtableBatch.js";
import { childKind, formatSequentialIds, nextChildId } from "../../../lib/idSequence.js";
import { callsTo, insideTry, parseFile, parseSource, resolveFunction, walk } from "./_ast.mjs";
import { fakeBase } from "./_fakeBase.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title =
    "Registering assets — the pure half, where a registration lands, and what a failed batch makes of it (#338, #449, #455, #456, #459, #469, #470, #485, #507, #514, #520, #547, #565)";

/** The action whose redirect section 8 reads, and the dialog whose submission it reads. */
const ACTION = "app/(assets)/asset-categories/actions.js";
const DIALOG = "app/(assets)/asset-categories/RegistrationDialog.js";
/** The two writers a registration calls, whose wiring section 8 reads (#470). */
const ASSETS_MODULE = "lib/airtable/assets.js";
const ASSET_LOG = "lib/airtable/assetLog.js";

/** Every string the copy constant can produce, builders called with real input. */
function copyStrings() {
    const out = [];
    for (const value of Object.values(ASSET_REGISTRATION_COPY)) {
        if (typeof value === "string") out.push(value);
    }
    out.push(...Object.values(ASSET_REGISTRATION_COPY.levelNoneChosen));
    out.push(ASSET_REGISTRATION_COPY.quantityHelp(100));
    out.push(ASSET_REGISTRATION_COPY.quantityInvalid(100), ASSET_REGISTRATION_COPY.quantityTooMany(100));
    out.push(ASSET_REGISTRATION_COPY.submit(null), ASSET_REGISTRATION_COPY.submit(1), ASSET_REGISTRATION_COPY.submit(5));
    out.push(ASSET_REGISTRATION_COPY.sizesOffered(4), ASSET_REGISTRATION_COPY.modelsOffered(4));
    out.push(ASSET_REGISTRATION_COPY.noneMatches("drill", "any category").map((part) => (typeof part === "string" ? part : part.typed)).join(""));
    for (const n of [1, 4]) {
        out.push(ASSET_REGISTRATION_COPY.shortfallHeading(n));
        out.push(ASSET_REGISTRATION_COPY.shortfall(n), ASSET_REGISTRATION_COPY.registerOthers(n));
        out.push(ASSET_REGISTRATION_COPY.unloggedHeading(n), ASSET_REGISTRATION_COPY.unlogged(n));
    }
    return out;
}

/** `tool.id` for a member read, the bare name for an identifier, else the node's type. */
function nameOf(node) {
    if (node?.type === "Identifier") return node.name;
    if (node?.type === "MemberExpression" && !node.computed) return `${nameOf(node.object)}.${node.property.name}`;
    return node?.type ?? "none";
}

/**
 * The noun the design replaced (#455), in any number and case.
 *
 * WHAT IT REPLACED IS THE OPPOSITE RULE. This file failed a bare `item` until #455, as
 * the tools area's reading of #303; the design put `item` on a tool's own page and
 * `tool` in every sentence about one, so what a string here may no longer say is the
 * noun it used to require.
 */
const TOOL_ITEM_NOUN = /\btool items?\b/i;

export async function run({ check, assert, log }) {
    // ── 0: the job the dialog opens on (#565) ───────────────────────────────
    // FIRST IN THE FILE, so no older assertion that throws can keep it from printing. Every
    // opener hands the dialog the job its list stands on — the scope's answer, `scope.job?.id
    // ?? null`, which `offline/asset-list-view.mjs` reads off both pages — and the dialog's
    // choice starts on `chosenJobId` of the reader's own jobs and that one, which section 8
    // reads off the dialog. This is the two composed, by value: the list's job when it is one
    // of the reader's, and otherwise where a choice started before — the one job a reader
    // holds, or none of several.
    log("the dialog's job starts on the one its list stands on, when that is the reader's:");
    const sites = [
        { id: "recUsa09", jobCode: "23-USA-09" },
        { id: "recUsa13", jobCode: "25-USA-13" },
        { id: "recDemo01", jobCode: "26-DEMO-01" },
    ];
    const opensOn = (user, asked) => chosenJobId(assignedJobsFor(user, sites), assetListScope(user, sites, asked).job?.id ?? null);
    const office = { assignedJobs: ["recUsa13", "recUsa09"], isAdmin: true, role: "Employee" };
    const officeOnOne = { assignedJobs: ["recUsa09"], isAdmin: true, role: "Employee" };
    const site = { assignedJobs: ["recUsa09", "recUsa13"], isAdmin: false, role: "Employee" };
    check("a list on one of the reader's jobs opens the dialog on it", opensOn(office, "recUsa13"), "recUsa13");
    check("  and so does the first job a site reader's list starts on with no job asked", opensOn(site, undefined), "recUsa09");
    // THE OFFICE'S LIST STARTS ON ALL JOBS (#656), so there is no job to hand: its dialog starts on
    // none of several, or on the one it holds.
    check("  the office's starts on all jobs, so none of several or its one", `${opensOn(office, undefined) || "none"} ${opensOn(officeOnOne, undefined)}`, "none recUsa09");
    check("  for a site reader on one of theirs as for the office", opensOn(site, "recUsa13"), "recUsa13");
    // A JOB THE OFFICE VIEWS AND IS NOT ASSIGNED TO: the list stands on it — which is what makes
    // this the case and not a job the scope answered with another — and the choice starts on
    // none of the office's two.
    check("  the office's list stands on a job it is not assigned to", assetListScope(office, sites, "recDemo01").job?.id, "recDemo01");
    check("  and the dialog opened there starts on none", opensOn(office, "recDemo01"), "");
    check("  unless the reader holds one job, which it still starts on", opensOn(officeOnOne, "recDemo01"), "recUsa09");
    // ALL OF A READER'S JOBS: no one job to hand, so it starts as it did.
    check("on all of the reader's jobs the list stands on none", String(assetListScope(office, sites, ALL_JOBS).job), "null");
    check("  and the dialog starts on none of several", opensOn(office, ALL_JOBS), "");
    check("  for a site reader on all of theirs as for the office", opensOn(site, ALL_JOBS), "");
    // A JOB NOT THE READER'S, which the list stands on for every reader since #593 — where a site
    // reader's address naming one was answered by the scope with their first until then. So the
    // choice is the one guard: it starts on none of the reader's two, or on the one they hold, and
    // never on the job the list stands on.
    const siteOnOne = { assignedJobs: ["recUsa13"], isAdmin: false, role: "Employee" };
    check("a site reader's address naming a job not theirs stands the list on it", assetListScope(site, sites, "recDemo01").job?.id, "recDemo01");
    check("  and the dialog opened there starts on none of theirs", opensOn(site, "recDemo01"), "");
    check("  or on the one a site reader holds", opensOn(siteOnOne, "recDemo01"), "recUsa13");
    // THE GUARD, ALONE: handed that job outright — a page handing the address's `job` rather than
    // the scope's — the choice still starts on none of the reader's two.
    check("  and the choice handed that job outright starts on none of theirs", chosenJobId(assignedJobsFor(site, sites), "recDemo01"), "");
    // THE OPENER ON A PAGE HANDS IT THROUGH, as it hands the jobs: the default export draws the
    // form, and a job it was handed and did not pass on would start every opening as before.
    const formHanded = ({ ast, source }) => {
        const handed = [];
        walk(ast, (n) => {
            if (n.type !== "ExportDefaultDeclaration") return;
            walk(n, (inner) => {
                if (inner.type !== "JSXOpeningElement" || inner.name?.name !== "RegistrationForm") return;
                for (const name of ["jobs", "listJobId"]) {
                    const attribute = inner.attributes.find((each) => each.name?.name === name);
                    handed.push(`${name}: ${attribute?.value ? source.slice(attribute.value.expression.start, attribute.value.expression.end) : "none"}`);
                }
            });
        });
        return handed.join(", ") || "no form";
    };
    check("the page's opener hands the form the job its list stands on, beside the jobs", formHanded(parseFile(DIALOG)), "jobs: jobs, listJobId: listJobId");
    check(
        "  and an opener handing the jobs alone is seen (anti-vacuity)",
        formHanded(
            parseSource("export default function RegistrationDialog({ jobs, listJobId }) {\n  return <RegistrationForm jobs={jobs} />;\n}\n", "<planted-opener>")
        ),
        "jobs: jobs, listJobId: none"
    );

    // ── 1, 2 and 2b went in #507 ────────────────────────────────────────────
    // They held the key a typed name was one tool under, the preview that found by it and
    // the suggestions a partly typed name made. A registration picks a row of the catalog
    // now, and the walk it picks through — the types and categories, the names a search lists
    // (five until #520), and the second step's levels since #514 — is `offline/asset-category.mjs`'s.

    // ── 3: how many one submission may write ───────────────────────────────
    log("");
    log("the quantity, and the ceiling one invocation can carry:");
    check("a plain 1", readQuantity("1").count, 1);
    check("  and the ceiling itself", readQuantity(String(MAX_ASSETS_PER_REGISTRATION)).count, MAX_ASSETS_PER_REGISTRATION);
    for (const [what, raw] of [
        ["nothing", ""],
        ["only spaces", "   "],
        ["zero", "0"],
        ["a negative", "-4"],
        ["a fraction", "1.5"],
        ["a word", "six"],
    ])
        check(`  ${what} is refused with the range`, `${readQuantity(raw).count} ${readQuantity(raw).refusal}`, "null Enter 1 to 100");
    check(
        "  and one over the ceiling with the ceiling alone",
        `${readQuantity(String(MAX_ASSETS_PER_REGISTRATION + 1)).count} ${readQuantity(String(MAX_ASSETS_PER_REGISTRATION + 1)).refusal}`,
        "null Max 100 at a time"
    );
    // THE WAY OUT IS IN THE WORDS: the ceiling is on one submission, so the refusal says
    // `at a time`, and picking the same category again lands the rest under it (#507).
    assert("the ceiling refusal says the rest can follow", ASSET_REGISTRATION_COPY.quantityTooMany(100).includes("at a time"));

    // ── 4: who may use this dialog at all ──────────────────────────────────
    // THE JOB RULE ITSELF MOVED TO `offline/asset-job.mjs` IN #363, with the
    // function it is about: three write paths read it now, so a check named for
    // this screen was asserting about a module the other two would not think to
    // look in. What stays here is this dialog's own question — whether the person
    // in front of it may use it — which is `canRegisterAssets` and nothing
    // else, and which every opener asks (#456).
    log("");
    log("whether this person may use the dialog:");
    const jobs = [
        { id: "job1", jobCode: "26-DEMO-01" },
        { id: "job2", jobCode: "26-DEMO-02" },
    ];
    const onOne = { assignedJobs: ["job2"], isAdmin: false, role: "Employee" };
    const adminOnNone = { assignedJobs: [], isAdmin: true, role: "Employee" };
    const presidentOnNone = { assignedJobs: [], isAdmin: false, role: "President" };

    check("an Admin on no job may not register", canRegisterAssets(adminOnNone, jobs), false);
    check("a President on no job may not either", canRegisterAssets(presidentOnNone, jobs), false);
    check("an Employee on one job may", canRegisterAssets(onOne, jobs), true);
    check("and neither may somebody with no user at all", canRegisterAssets(undefined, jobs), false);
    // #488 — A CLOSED JOB TAKES NO NEW ITEM: the jobs a registration may put items on are the
    // reader's own open ones, so a reader whose every job has closed may not register at all.
    const shutJobs = [{ ...jobs[0], closedDate: "2026-11-02" }, jobs[1]];
    const onBoth = { assignedJobs: ["job1", "job2"], isAdmin: false, role: "Employee" };
    check("a registration may go on the reader's own open jobs alone (#488)", registrationJobs(onBoth, shutJobs).map((j) => j.jobCode).join(), "26-DEMO-02");
    check("  so one whose every job has closed may not register", canRegisterAssets({ assignedJobs: ["job1"] }, shutJobs), false);
    check("  and one with an open job beside it may", canRegisterAssets(onBoth, shutJobs), true);

    // ── 5: the copy ────────────────────────────────────────────────────────
    log("");
    log("every word a registration can say:");
    const strings = copyStrings();
    assert(`the constant yielded ${strings.length} strings`, strings.length > 20);
    check("none is empty", strings.filter((s) => !s || !s.trim()).length, 0);
    check(
        "none renders `undefined` or `NaN` from a builder",
        strings.filter((s) => /undefined|NaN/.test(s)).length,
        0
    );
    // THE SWEEP'S CLAIM (#455): the design's noun is `tool`, so nothing here says the
    // one it replaced. The whole constant, builders called, rather than a list of keys —
    // a key added later is held without anybody remembering to name it.
    const oldNoun = strings.filter((s) => TOOL_ITEM_NOUN.test(s));
    check(
        `no string says \`tool item\`${oldNoun.length ? ` (${JSON.stringify(oldNoun[0])})` : ""}`,
        oldNoun.length,
        0
    );
    // THE FORM'S OWN ACCOUNT IS GONE (#449), AND THE ADDRESS'S OPENER WITH IT (#456): a
    // registration lands on its category's page, whose selection names every id it wrote, and
    // a category's own page opens the dialog in its title rather than in words of its own.
    check(
        "no word is left for the form's own account or the address's own opener",
        ["registered", "ids", "shortCount", "registerMore", "quantityMissing", "quantityNotWhole"]
            .filter((key) => key in ASSET_REGISTRATION_COPY)
            .join(", "),
        ""
    );
    // NOR FOR THE TYPED NAME (#507): its label, placeholder and help, the preview's two voices
    // and its refusal went with the field, since a registration picks a row of the catalog.
    check(
        "  nor for the typed name, the preview or its refusal (#507)",
        ["nameLabel", "namePlaceholder", "nameHelp", "matchesExisting", "newTool", "nameMissing"]
            .filter((key) => key in ASSET_REGISTRATION_COPY)
            .join(", "),
        ""
    );
    // THE DESIGN'S WORDS, BY VALUE (#455, #456), AND THE ACT'S VERB `add` (#485). The title
    // is also the opener of the page that opens it, so the two are one string; the submit
    // names what it adds.
    //
    // AND SINCE #737 WHAT IT ADDS: both types on no kind — the list's opener and its dialog
    // (1a, 1b) — and a kind's own type on its page (1d `Add tools`, 1d2 `Add equipment`), one
    // judgment for both, `registrationHeading`. `Add items` on every page from #519 until then.
    check("the title and the opener on no kind, the list's, say both types", registrationHeading(null), "Add equipment & tools");
    check("  and the same with nothing handed", registrationHeading(), "Add equipment & tools");
    check("  on a kind whose type is Tool", registrationHeading({ id: "rec1", itemName: "Drill", level1: "Tool" }), "Add tools");
    check("  on a kind whose type is Equipment", registrationHeading({ id: "rec2", itemName: "Generator", level1: "Equipment" }), "Add equipment");
    // A kind with no type the catalog offers takes no registration (`listRecording`), so its
    // answer is one no page draws: the list's, and never a throw or `undefined`.
    check(
        "  and on a kind whose type the catalog does not offer, the list's: none, empty, another, another case, an object's own key, not a string",
        [{}, { level1: "" }, { level1: "Vehicle" }, { level1: "tool" }, { level1: "constructor" }, { level1: ["Tool"] }].map((kind) => registrationHeading(kind)).join(" | "),
        Array(6).fill("Add equipment & tools").join(" | ")
    );
    // EVERY TYPE THE CATALOG OFFERS HAS WORDS OF ITS OWN, AND NO OTHER WORD IS KEYED: the keys
    // against `Level 1`'s own list, so a type added to the base is a failing check here rather
    // than a kind's page saying both types.
    check(
        "  every type the catalog offers has words of its own, and nothing else does",
        Object.keys(ASSET_REGISTRATION_COPY.typeHeading).sort().join(", "),
        [...ASSET_TYPE_VALUES].sort().join(", ")
    );
    // THE FIRST STEP HAS NO LINE UNDER THE TITLE (1b, #520), and the way back from the second is
    // 1b's `Back` — `Change`, the sign-in steps' word on that line, from #507.
    check("  no line under it while the dialog picks, and no `Change`", ["intro", "changeName"].filter((key) => key in ASSET_REGISTRATION_COPY).join(", "), "");
    check("  the way back to the first step", ASSET_REGISTRATION_COPY.back, "Back");
    // THE FIRST STEP'S SEARCH NAMES WHAT A SITE KNOWS AN ITEM BY (#547), one string for its label
    // and its placeholder, where it said the category list's `Search items` from #520.
    check("  the search's label, naming what it finds an item by", ASSET_REGISTRATION_COPY.searchLabel, "Name, maker or part #");
    // WHAT THE SEARCH SAYS (1b, #520): what a name leads to, past one of each, the sizes first
    // since the second step asks the size first; and where it looked when nothing matched — the
    // category chosen, else the type in lower case, else any category — the words typed in Ink.
    check("  what a name leads to: its sizes", nameOffers({ sizes: 18, models: 3 }), "18 sizes");
    check("  else its models", nameOffers({ sizes: 1, models: 3 }), "3 models");
    check("  and nothing for one of each, or none", [nameOffers({ sizes: 1, models: 1 }), nameOffers({ sizes: 0, models: 0 }), nameOffers()].join("|"), "||");
    check("  where the search looked: the category chosen", searchedIn({ level1: "Tool", level2: "Power Tool" }), "Power Tool");
    check("  else the type, in lower case", searchedIn({ level1: "Equipment" }), "equipment");
    check("  else any category", searchedIn(), "any category");
    check(
        "  and the sentence, the words typed apart",
        ASSET_REGISTRATION_COPY.noneMatches("saw", "tool")
            .map((part) => (typeof part === "string" ? part : `<${part.typed}>`))
            .join(""),
        "No item matches <saw> in tool."
    );
    check("  the count's label", ASSET_REGISTRATION_COPY.quantityLabel, "Quantity");
    check("  and its help", ASSET_REGISTRATION_COPY.quantityHelp(100), "Up to 100");
    check("  the job's label", ASSET_REGISTRATION_COPY.jobLabel, "Job");
    check("  and its choice left empty, the picker's own word", ASSET_REGISTRATION_COPY.jobUnchosen, ASSET_JOB_COPY.unchosen);
    // THE SUBMIT NAMES WHAT IT MAKES BY ITS COUNT (#469, 1b) — and only a count the press
    // takes: the dialog hands it `readQuantity`'s count for what the field holds, so the
    // words over a count the press would refuse say the act alone, as 1b's Refused does.
    check("  the submit, for one", ASSET_REGISTRATION_COPY.submit(1), "Add 1 item");
    check("  for several", ASSET_REGISTRATION_COPY.submit(5), "Add 5 items");
    check("  at the ceiling", ASSET_REGISTRATION_COPY.submit(100), "Add 100 items");
    check("  and over a count the press would refuse", ASSET_REGISTRATION_COPY.submit(null), "Add items");
    for (const [raw, expected, why] of [
        ["1", "Add 1 item", "  the field's 1, read as the press reads it"],
        [" 12 ", "Add 12 items", "  a dozen, its spaces trimmed as the press trims them"],
        ["100", "Add 100 items", "  the ceiling, typed"],
        ["", "Add items", "  nothing typed"],
        ["0", "Add items", "  zero"],
        ["101", "Add items", "  one past the ceiling"],
        ["140", "Add items", "  1b's refused 140"],
    ])
        check(why, ASSET_REGISTRATION_COPY.submit(readQuantity(raw).count), expected);
    check("  and while it is on its way, 0f's -ing word with no count", ASSET_REGISTRATION_COPY.working, "Adding…");
    check("  and the way out", ASSET_REGISTRATION_COPY.cancel, "Cancel");
    // EACH FIELD'S REFUSAL, AND THE ONE ABOUT THE WHOLE DIALOG (#456). Those a pick earns
    // are `Choose a job`'s shape (#507), keyed by what they refuse — the second step's size and
    // model since #520, 1b's words, where #514 refused a maker and a part number apart — and a
    // category the catalog no longer offers is the whole registration's.
    check(
        "a submission naming no row, which no dialog sends, and the second step's size and model not chosen",
        Object.entries(ASSET_REGISTRATION_COPY.levelNoneChosen)
            .map(([level, word]) => `${level}=${word}`)
            .join(" | "),
        "level3=Choose a name | size=Choose a size | model=Choose a model"
    );
    check("  and no word is left for the tool #507 searched", ["toolNoneChosen", "sizeNoneChosen", "changeTool"].filter((key) => key in ASSET_REGISTRATION_COPY).join(", "), "");
    check("  a category the catalog no longer offers", ASSET_REGISTRATION_COPY.itemGone, "That item isn't available any more");
    check("  a count out of range", ASSET_REGISTRATION_COPY.quantityInvalid(100), "Enter 1 to 100");
    check("  a count past the ceiling", ASSET_REGISTRATION_COPY.quantityTooMany(100), "Max 100 at a time");
    check("  a job not chosen, the picker's own word", ASSET_REGISTRATION_COPY.jobNoneChosen, ASSET_JOB_COPY.noneChosen);
    check("  a job not the reader's, the picker's own word", ASSET_REGISTRATION_COPY.jobNotYours, ASSET_JOB_COPY.notYours);
    check("nothing written", ASSET_REGISTRATION_COPY.noneWritten, "Couldn't add the items. Try again.");
    check("why an opener cannot act, for a reader on no job", ASSET_REGISTRATION_COPY.noJob, "Ask the office to assign you to a job");
    // WHAT A REGISTRATION SAYS WHERE IT LANDS, pinned by value. The fork's title, its one
    // sentence and its two answers, one going on and one stopping — and the notice, whose
    // one control dismisses it and repairs nothing, because nothing repairs what it names.
    // Each is a dialog since #459. The fork is 1c's final composition since #495 — how many
    // were not added is its title, and its sentence says the others were added and are the
    // selection on this page, which #459 had left out as a confirmation off the address and
    // which came back by decision. The answer that goes on names how many are left since
    // #485, and says `more` at one as at two.
    check("the fork's title, how many were not added", ASSET_REGISTRATION_COPY.shortfallHeading(2), "2 items couldn't be added");
    check("  at one", ASSET_REGISTRATION_COPY.shortfallHeading(1), "1 item couldn't be added");
    check("  its sentence, where the others are", ASSET_REGISTRATION_COPY.shortfall(3), "The other 3 were added and are selected on this page.");
    check("  and with one other", ASSET_REGISTRATION_COPY.shortfall(1), "The other 1 was added and is selected on this page.");
    check("  the answer that goes on, naming how many are left", ASSET_REGISTRATION_COPY.registerOthers(2), "Add 2 more");
    check("  and that answer at one", ASSET_REGISTRATION_COPY.registerOthers(1), "Add 1 more");
    check("  and the one that stops", ASSET_REGISTRATION_COPY.doneRegistering, "Not now");
    check("the notice's title", ASSET_REGISTRATION_COPY.unloggedHeading(2), "2 items have no creation date");
    check("  at one", ASSET_REGISTRATION_COPY.unloggedHeading(1), "1 item has no creation date");
    check(
        "  its sentence, which says that nothing repairs it",
        ASSET_REGISTRATION_COPY.unlogged(2),
        "Only the creation date wasn't saved for these 2, and it can't be added later."
    );
    check(
        "  at one",
        ASSET_REGISTRATION_COPY.unlogged(1),
        "Only the creation date wasn't saved for this one, and it can't be added later."
    );
    check("  and the control that takes it away", ASSET_REGISTRATION_COPY.gotIt, "Got it");
    // THE NOTICE'S CONFIRMATION IS NOT TAKEN, and a sweep that took the design's words whole
    // would bring it in: that all were added, a count a landing with no shortfall does not
    // carry (#459). The fork's half came back in #495, by decision, and is pinned above.
    check(
        "  no sentence says that all were added",
        copyStrings().filter((s) => /work as usual/.test(s)).join(" | "),
        ""
    );

    // ── 6: what the dialog opens at, and what a submission is (#449, #456) ────
    log("");
    log("the dialog opens on a count its submit would take, and one reading refuses a submission:");
    // THE CEILING IS PINNED FIRST, because the edge below is its: 100 opens as itself and
    // 101 at one only while one submission may write a hundred.
    check("one submission writes at most", MAX_ASSETS_PER_REGISTRATION, 100);
    check("the offer's count opens as itself", openingCount(4), 4);
    check("  and the ceiling does", openingCount(100), 100);
    for (const [raw, why] of [
        [undefined, "nothing handed over — the list's and a tool's page's"],
        [101, "one over the ceiling"],
        [0, "zero"],
        [2.5, "a fraction"],
        ["four", "a word"],
    ])
        check(`  ${why} opens at one`, openingCount(raw), 1);
    // THE FORK'S ANSWER NAMES THE COUNT ITS DIALOG OPENS AT (#485). The fork hands both the
    // count not written — `offline/asset-list-view.mjs` reads that off the source — so over
    // every count a shortfall can carry, from one to one short of the ceiling, the words, the
    // count the dialog starts at and the commitment it then shows name one number.
    for (const [unwritten, expected, why] of [
        [1, "Add 1 more → Add 1 item", "the fork's answer names the count its dialog opens at, at the smallest shortfall"],
        [2, "Add 2 more → Add 2 items", "  at 1c's two"],
        [99, "Add 99 more → Add 99 items", "  and at the largest a shortfall can carry"],
    ])
        check(
            why,
            `${ASSET_REGISTRATION_COPY.registerOthers(unwritten)} → ${ASSET_REGISTRATION_COPY.submit(readQuantity(String(openingCount(unwritten))).count)}`,
            expected
        );

    // THE CATEGORY IS THE ROW THE TWO STEPS NARROWED TO (#507), admitted only if the catalog the
    // reading is handed offers it — the page's catalog in the dialog, the base's as it is now
    // in the action. Two rows here, so a submission naming either is seen to be told apart.
    const catalog = [
        { id: "recGrinder", itemName: "Angle Grinder 4-1/2\"", assetClass: "A" },
        { id: "recDriver", itemName: "Impact Driver 1/4\" Hex", assetClass: "B" },
    ];
    const reading = (submitted, offered = jobs, picks = catalog) => JSON.stringify(readRegistration(submitted, offered, picks));
    const good = { categoryRecordId: "recDriver", quantity: "5", jobId: "job2" };
    check(
        "a submission it takes is the row picked, the count and the job",
        reading(good),
        JSON.stringify({ registration: { category: catalog[1], count: 5, job: jobs[1] } })
    );
    check("a reader on no job is refused the whole registration", reading(good, []), JSON.stringify({ error: ASSET_REGISTRATION_COPY.noJob }));
    // NO ROW IS A ROW NOT YET MADE: the dialog says each level still to choose under that level
    // and never sends, so this answers a caller with no dialog, under the field that carries the
    // row, in the words of nothing picked (#514).
    check("  no row picked, under the field that carries it", reading({ ...good, categoryRecordId: "" }), JSON.stringify({ fields: { categoryRecordId: "Choose a name" } }));
    check(
        "  a row the catalog does not offer the whole registration's, and the page is out of date",
        reading({ ...good, categoryRecordId: "recGone" }),
        JSON.stringify({ error: "That item isn't available any more", stale: true })
    );
    check(
        "  and so is a row an empty catalog cannot offer",
        reading(good, jobs, []),
        JSON.stringify({ error: "That item isn't available any more", stale: true })
    );
    check("  a count past the ceiling under the count", reading({ ...good, quantity: "140" }), JSON.stringify({ fields: { quantity: "Max 100 at a time" } }));
    check("  no job chosen under the job", reading({ ...good, jobId: "" }), JSON.stringify({ fields: { jobId: ASSET_JOB_COPY.noneChosen } }));
    check("  a job not the reader's under the job", reading({ ...good, jobId: "job9" }), JSON.stringify({ fields: { jobId: ASSET_JOB_COPY.notYours } }));
    // #488 — ONE OF THE READER'S OWN THAT HAS CLOSED SINCE THE DIALOG WAS DRAWN is refused under
    // the job by name, and the page is out of date, so the action draws it again (#378); with
    // every one closed the whole registration is the reader's on no job's.
    const shut = [{ ...jobs[0], closedDate: "2026-11-02" }, jobs[1]];
    check("  a closed job of the reader's own under the job, by name, the page out of date (#488)", reading({ ...good, jobId: "job1" }, shut), JSON.stringify({ fields: { jobId: "26-DEMO-01 is closed" }, stale: true }));
    check("    while the open one beside it is taken", JSON.parse(reading(good, shut)).registration?.job?.id, "job2");
    check("    and with every one closed the whole registration is refused", reading(good, shut.map((job) => ({ ...job, closedDate: "2026-11-02" }))), JSON.stringify({ error: ASSET_REGISTRATION_COPY.noJob }));
    check(
        "  and every field at once, as the design draws them",
        Object.keys(JSON.parse(reading({ categoryRecordId: "", quantity: "", jobId: "" })).fields).join(", "),
        "categoryRecordId, quantity, jobId"
    );
    // WHAT A FORM HANDS OVER IS `FormData.get`'s: a missing key is null, never a crash.
    check(
        "  a field the form never sent reads as missing",
        Object.keys(JSON.parse(reading({ categoryRecordId: null, quantity: null, jobId: null })).fields).join(", "),
        "categoryRecordId, quantity, jobId"
    );

    // THE SECOND STEP'S REFUSALS (#514, #520): each choice it draws that nobody has made, keyed by
    // the choice, all at once — the empty option beside others among them since #517, which the
    // reader chooses — and none for a choice of one option, nor for one not drawn: the model is
    // not drawn until the size is settled, so a press with no size refuses the size alone (1b).
    const welder = [
        { id: "weldLi", level3: "Welding Machine", size: "", maker: "Lincoln", partNumber: "POWER MIG 256" },
        { id: "weldMi", level3: "Welding Machine", size: "", maker: "Miller", partNumber: "Millermatic 255" },
    ];
    const grinder = [
        { id: "g45", level3: "Angle Grinder", size: '4-1/2"', maker: "", partNumber: "" },
        { id: "g45mk", level3: "Angle Grinder", size: '4-1/2"', maker: "Makita", partNumber: "GA4530" },
        { id: "g5", level3: "Angle Grinder", size: '5"', maker: "", partNumber: "" },
    ];
    const refusedOf = (rows, chosen) => JSON.stringify(detailRefusals(walkDetails(rows, chosen).levels));
    check("a model still to choose is refused on its own line", refusedOf(welder, {}), JSON.stringify({ model: "Choose a model" }));
    check("  a size still to choose is, and the model waiting on it is not", refusedOf(grinder, {}), JSON.stringify({ size: "Choose a size" }));
    check("  a size chosen leaves its model to refuse, `Not specified` among its options", refusedOf(grinder, { size: '4-1/2"' }), JSON.stringify({ model: "Choose a model" }));
    check("  a size whose rows name no model refuses nothing", refusedOf(grinder, { size: '5"' }), "{}");
    check("  and `Not specified` chosen is a choice", refusedOf(grinder, { size: '4-1/2"', model: "\n" }), "{}");
    check("  a model chosen is not refused", refusedOf(welder, { model: "miller\nmillermatic 255" }), "{}");
    check("  and nothing walked refuses nothing", JSON.stringify(detailRefusals()), "{}");

    // ── 7: what a landing's account reads as (#449) ─────────────────────────
    log("");
    log("a registration's landing carries what it could not show, and nothing it cannot have:");
    // A SHORTFALL IS A PAIR SINCE #455: how many were asked for, and how many of those
    // were not written. `1 ≤ unwritten < asked ≤ the ceiling`, read as one value, since
    // `3 of 5 tools added` is false the moment either half is.
    const accountOf = (asked, unwritten) => {
        const account = readRegistrationAccount({ asked, unwritten });
        return `${account.asked}/${account.unwritten}`;
    };
    check("five asked, two not written", accountOf("5", "2"), "5/2");
    check("  the smallest shortfall there is, one of two", accountOf("2", "1"), "2/1");
    check("  and the largest, one written of the most one submission asks for", accountOf("100", "99"), "100/99");
    for (const [asked, unwritten, why] of [
        ["5", "5", "none written, which stays in the dialog rather than landing,"],
        ["5", "0", "none unwritten, which is no shortfall,"],
        ["5", "6", "more unwritten than asked for"],
        ["101", "100", "more asked for than one submission may write"],
        ["1", "1", "one asked for and not written"],
        [undefined, "2", "a count with nothing asked beside it"],
        ["5", undefined, "an asked with no count"],
        ["5", "1.5", "a fraction"],
        ["five", "2", "a word"],
        [["5"], "2", "a repeated key"],
        ["5", ["2"], "  and a repeated count"],
    ])
        check(`  ${why} offers nothing`, accountOf(asked, unwritten), "0/0");
    check(
        "the unlogged ids read as the selection does, canonical and each once",
        readRegistrationAccount({
            unlogged: ["hye-ast-260928-014", "HYE-AST-260928-014 ", "HYE-AST-260928-015"],
        }).unlogged.join(),
        "HYE-AST-260928-014,HYE-AST-260928-015"
    );
    check("  one as a string", readRegistrationAccount({ unlogged: "HYE-AST-260928-014" }).unlogged.join(), "HYE-AST-260928-014");
    check("  and none as none", readRegistrationAccount({}).unlogged.length, 0);
    // THE WRITE AND THE READ AGREE: what `assetCategoryPath` puts on a landing is what this takes
    // off it, and the selection beside it comes through untouched.
    const landed = new URLSearchParams(
        assetCategoryPath("recAbc", 2, ["HYE-AST-260928-014", "HYE-AST-260928-015"], {
            asked: 5,
            unwritten: 3,
            unlogged: ["HYE-AST-260928-015"],
        }).split("?")[1]
    );
    const readBack = readRegistrationAccount({
        asked: landed.get("asked"),
        unwritten: landed.get("unwritten"),
        unlogged: landed.getAll("unlogged"),
    });
    check(
        "  a landing assetCategoryPath writes reads back as the same account",
        `${readBack.asked} ${readBack.unwritten} ${readBack.unlogged.join()}`,
        "5 3 HYE-AST-260928-015"
    );
    check("  beside the same selection", landed.getAll("id").join(), "HYE-AST-260928-014,HYE-AST-260928-015");

    // ── 7b: which part of it is told, one at a time (#459) ───────────────────
    log("");
    log("a landing's account is told a part at a time, the notice first, while its key stands:");
    // THE ACCOUNT IS WHAT THE PAGE READ AND THE ADDRESS IS AS IT STANDS NOW. Both parts
    // are asked of each: a part is told only while the page found it and its key is still
    // on the address, which each answer edits by deleting its own keys and no others.
    const both = { asked: 5, unwritten: 2, unlogged: ["HYE-AST-260928-015"] };
    const shortfallOnly = { ...both, unlogged: [] };
    const unloggedOnly = { ...both, asked: 0, unwritten: 0 };
    const nothing = { asked: 0, unwritten: 0, unlogged: [] };
    const addressOf = (query) => new URLSearchParams(query);
    const full = "id=HYE-AST-260928-014&asked=5&unwritten=2&unlogged=HYE-AST-260928-015";
    check("both on a landing: the notice first", accountToTell(both, addressOf(full)), "unlogged");
    check(
        "  and once `Got it` takes `unlogged` out, the fork",
        accountToTell(both, addressOf("id=HYE-AST-260928-014&asked=5&unwritten=2")),
        "shortfall"
    );
    check(
        "  and once `Not now` takes the fork's two out as well, nothing",
        accountToTell(both, addressOf("id=HYE-AST-260928-014")),
        null
    );
    // Each answer is independent: taking the fork's keys out first leaves the notice.
    check(
        "  the fork's keys gone and the notice's standing still tells the notice",
        accountToTell(both, addressOf("id=HYE-AST-260928-014&unlogged=HYE-AST-260928-015")),
        "unlogged"
    );
    check("a shortfall alone is the fork", accountToTell(shortfallOnly, addressOf(full)), "shortfall");
    check("unlogged assets alone are the notice", accountToTell(unloggedOnly, addressOf(full)), "unlogged");
    check("an account with nothing in it tells nothing, whatever the address says", accountToTell(nothing, addressOf(full)), null);
    check(
        "  and a key the page did not find, a forged count, is not a part either",
        accountToTell(readRegistrationAccount({ asked: "5", unwritten: "5" }), addressOf("asked=5&unwritten=5")),
        null
    );
    // ANTI-VACUITY: the order is seen to be a choice rather than an accident of the input —
    // with the notice's part empty the same address tells the fork, so "unlogged" above
    // is the notice winning over a fork that was there to be told.
    assert(
        "  the fork is told on the same address once the notice's part is empty",
        accountToTell(both, addressOf(full)) !== accountToTell(shortfallOnly, addressOf(full))
    );

    // ── 8: where the action sends the person, and how the dialog submits (#449, #456) ─
    log("");
    log("a registration that wrote anything lands on its category, and one that did not stays in the dialog:");
    // An expression as the source states it, a call's arguments elided — `readCatalog(…).offered`.
    const said = (node) => {
        if (!node) return "none";
        if (node.type === "Identifier") return node.name;
        if (node.type === "MemberExpression" && !node.computed) return `${said(node.object)}.${node.property.name}`;
        if (node.type === "CallExpression") return `${said(node.callee)}(…)`;
        if (node.type === "AwaitExpression") return said(node.argument);
        return node.type;
    };
    const landingFacts = (ast) => {
        const facts = { found: false, redirects: 0, returns: [], categoryFrom: null, unloggedFrom: null, readFrom: null };
        const action = resolveFunction(ast, "registerAssetsAction");
        if (!action) return facts;
        facts.found = true;
        walk(action, (n) => {
            // `const { tool, … } = reading.registration` — where the record id comes from: the
            // row the reading admitted (#507), where `upsertTool` found or made one until then.
            if (n.type === "VariableDeclarator" && n.id?.type === "ObjectPattern") {
                if (n.id.properties.some((p) => p.key?.name === "category")) facts.categoryFrom = said(n.init);
            }
            // `const reading = readRegistration({ … }, jobs, catalog)` — what the submission is
            // read by, the list its job is admitted from and the catalog its category is (#507).
            if (n.type === "VariableDeclarator" && n.id?.name === "reading" && n.init?.type === "CallExpression")
                facts.readFrom = `${said(n.init.callee)}(…, ${said(n.init.arguments[1])}, ${said(n.init.arguments[2])})`;
        });
        // THE CATALOG IS READ AGAIN HERE (#507), and nothing writes an `Asset Categories` row.
        facts.catalogReads = callsTo(action, "getAllAssetCategories").length;
        facts.categoryWrites = callsTo(action, "upsertTool").length;
        // EACH `refresh()` AND THE CONDITION IT STANDS UNDER (#507, #378): a category the catalog no
        // longer offers is the page out of date, and every other refusal is the reader's.
        facts.refreshUnder = callsTo(action, "refresh")
            .map((call) => {
                let under = "nothing";
                walk(action, (n) => {
                    if (n.type === "IfStatement" && n.consequent.start <= call.start && call.end <= n.consequent.end) under = said(n.test);
                });
                return under;
            })
            .join(", ");
        walk(action, (n) => {
            if (n.type === "ReturnStatement" && n.argument?.type === "ObjectExpression")
                facts.returns.push(n.argument.properties.map((p) => p.key?.name).join("+"));
            if (n.type === "ReturnStatement" && n.argument?.type === "Identifier") facts.returns.push(n.argument.name);
            // #470: `const { unlogged } = await createFirstAssetLogEntries(…)` — whose answer
            // the landing's unlogged names are. Until then it was a list a catch pushed into.
            if (n.type === "VariableDeclarator" && n.id?.type === "ObjectPattern" && n.id.properties.some((p) => p.key?.name === "unlogged")) {
                const init = n.init?.type === "AwaitExpression" ? n.init.argument : n.init;
                facts.unloggedFrom = nameOf(init?.callee ?? {});
            }
        });
        // #470: WHAT THE LOG PASS IS HANDED — the assets `createAssets` answered with,
        // the chosen job and the reader — read off the one call, and where it stands. The
        // event it writes is the writer's own since #470, read in the writers' block below.
        const logCall = callsTo(action, "createFirstAssetLogEntries")[0];
        const logArgument = (name) => nameOf(logCall?.arguments[0]?.properties?.find((p) => p.key?.name === name)?.value ?? {});
        facts.logged = `${logArgument("assets")} ${logArgument("jobRecordId")} ${logArgument("recordedByUserId")}`;
        const redirects = callsTo(action, "redirect");
        facts.redirects = redirects.length;
        const call = redirects[0];
        if (!call) return facts;
        facts.inTry = insideTry(action, call);
        const path = call.arguments[0];
        facts.target = nameOf(path?.callee ?? {});
        const [record, page, selected, account] = path?.arguments ?? [];
        facts.record = nameOf(record ?? {});
        // A number is read as its value, since a landing names its page with one (#463).
        facts.page =
            page?.type === "Literal"
                ? String(page.value)
                : page?.type === "CallExpression"
                  ? `${nameOf(page.callee)}(${nameOf(page.arguments[0] ?? {})})`
                  : nameOf(page ?? {});
        facts.selected =
            selected?.type === "CallExpression" && selected.callee?.property?.name === "map"
                ? `${nameOf(selected.callee.object)} → ${nameOf(selected.arguments[0]?.body ?? {})}`
                : nameOf(selected ?? {});
        const propertyOf = (name) => account?.properties?.find((p) => p.key?.name === name)?.value;
        facts.asked = nameOf(propertyOf("asked") ?? {});
        const unwritten = propertyOf("unwritten");
        facts.unwritten =
            unwritten?.type === "BinaryExpression"
                ? `${nameOf(unwritten.left)} ${unwritten.operator} ${nameOf(unwritten.right)}`
                : nameOf(unwritten ?? {});
        facts.unlogged = nameOf(propertyOf("unlogged") ?? {});
        // #520: the job the list stands on, which is the job the registration wrote to.
        facts.job = nameOf(propertyOf("job") ?? {});
        // THE REFUSAL FOR A BATCH THAT WROTE NOTHING, and that it stands before the
        // redirect in the source — which is not execution order, and is what this tier has.
        facts.guardBefore = false;
        let guardAt = -1;
        walk(action, (n) => {
            if (n.type !== "IfStatement" || n.start > call.start) return;
            const test = n.test;
            const empty =
                test?.type === "BinaryExpression" &&
                nameOf(test.left) === "created.length" &&
                test.operator === "===" &&
                test.right?.value === 0;
            const refuses =
                n.consequent?.type === "ReturnStatement" &&
                n.consequent.argument?.properties?.map((p) => p.key?.name).join() === "error";
            if (empty && refuses) {
                facts.guardBefore = true;
                guardAt = n.start;
            }
        });
        // #470: the log pass after that refusal — a batch that wrote nothing has nothing to
        // log — and before the redirect, which carries its answer.
        facts.logBetween = Boolean(logCall) && guardAt >= 0 && logCall.start > guardAt && logCall.start < call.start;
        return facts;
    };
    const land = landingFacts(parseFile(ACTION).ast);
    assert(`${ACTION} declares registerAssetsAction`, land.found);
    check(
        "it reads the submission through the dialog's own reading, against the reader's own jobs and the catalog's offer (#507)",
        land.readFrom,
        "readRegistration(…, assignedJobsFor(…), readCatalog(…).offered)"
    );
    check("  the catalog read here, as the base holds it now", land.catalogReads, 1);
    check("  writing no `Asset Categories` row", land.categoryWrites, 0);
    check("  and drawing the page again only for a category the catalog no longer offers (#378)", land.refreshUnder, "reading.stale");
    check("its log pass is handed what it created, the chosen job and the reader (#470)", land.logged, "created job.id user.id");
    check("  after the refusal of an empty batch and before the redirect", land.logBetween, true);
    check("it redirects once", land.redirects, 1);
    check("  to a category's page", land.target, "assetCategoryPath");
    check("  the category the reading admitted", `${land.record} from ${land.categoryFrom}`, "category.id from reading.registration");
    check("  on the list's first page, where what it wrote begins (#463)", land.page, "1");
    check("  standing on the job it wrote to, where what it wrote is drawn (#520)", land.job, "job.id");
    check("  selecting every asset it created, by printed id", land.selected, "created → asset.assetId");
    check("  carrying as asked what the submission asked for (#455)", land.asked, "count");
    check("  counting as unwritten what was asked for less what was created", land.unwritten, "count - created.length");
    check("  and naming as unlogged what the log pass answers (#470)", `${land.unlogged} from ${land.unloggedFrom}`, "unlogged from createFirstAssetLogEntries");
    check("the redirect is outside every try", land.inTry, false);
    check("  a batch that wrote nothing refuses before it", land.guardBefore, true);
    // WHAT IT RETURNS IS A REFUSAL AND NOTHING ELSE: the reading's own answer when it took
    // nothing, and the one about the whole dialog when the batch wrote nothing.
    check("  and every value the action returns is a refusal", [...new Set(land.returns)].join(", "), "reading, error");
    // ANTI-VACUITY: a planted action doing each of those wrong is seen doing it — the
    // record from another reader and another binding, a page past the first, a
    // selection of another list, a shortfall of the whole count, an unlogged list read
    // off something other than the log pass, a log pass handed another list, job and
    // reader and run after the redirect, the redirect inside a try, the refusal after
    // it, the old account returned, and a submission read by a check of its own against
    // every job on the base and no catalog — with no catalog read, an `Asset Categories` row written
    // and the page drawn again whatever the refusal (#507).
    const plantedLanding = landingFacts(
        parseSource(
            "export async function registerAssetsAction(prevState, formData) {\n" +
                "  return withOpsLabel('registerAssetsAction', async () => {\n" +
                "    const jobs = await getAllJobs();\n" +
                "    refresh();\n" +
                "    const reading = readQuantity(formData.get('quantity'), allJobs);\n" +
                "    const { category } = await upsertTool(itemName);\n" +
                "    const { created } = await createAssets({ categoryRecordId: category.id, jobRecordId: job.id, count });\n" +
                "    const logged = [];\n" +
                "    const { unlogged } = await readUnlogged(created);\n" +
                "    try {\n" +
                "      redirect(assetCategoryPath(job.id, 2, logged, { asked: created.length, unwritten: count, unlogged: created }));\n" +
                "    } catch { logged.push(1); }\n" +
                "    await createFirstAssetLogEntries({ assets: logged, jobRecordId: category.id, recordedByUserId: job.id });\n" +
                "    if (created.length === 0) return { error: 'x' };\n" +
                "    return { assetIds: created };\n" +
                "  });\n" +
                "}\n",
            "<planted-landing>"
        ).ast
    );
    check("  a submission read by another check, against another list and no catalog, is seen", plantedLanding.readFrom, "readQuantity(…, allJobs, none)");
    check("  a catalog not read is seen", plantedLanding.catalogReads, 0);
    check("  an `Asset Categories` row written is seen", plantedLanding.categoryWrites, 1);
    check("  a page drawn again whatever the refusal is seen", plantedLanding.refreshUnder, "nothing");
    check("  a log pass handed another list, job and reader is seen", plantedLanding.logged, "logged category.id job.id");
    check("  a log pass after the redirect is seen", plantedLanding.logBetween, false);
    check("  a redirect to another record is seen", `${plantedLanding.record} from ${plantedLanding.categoryFrom}`, "job.id from upsertTool(…)");
    check("  a page from another figure is seen", plantedLanding.page, "2");
    check("  and a landing on no job is seen", plantedLanding.job, "none");
    check("  a selection of anything but what was created is seen", plantedLanding.selected, "logged");
    check("  an asked figure that is what was created is seen", plantedLanding.asked, "created.length");
    check("  a shortfall of the whole count is seen", plantedLanding.unwritten, "count");
    check(
        "  an unlogged list read off anything but the log pass's answer is seen",
        `${plantedLanding.unlogged} from ${plantedLanding.unloggedFrom}`,
        "created from readUnlogged"
    );
    check("  a redirect inside a try is seen", plantedLanding.inTry, true);
    check("  a refusal after the redirect is seen", plantedLanding.guardBefore, false);
    check("  and the old account returned is seen", [...new Set(plantedLanding.returns)].join(", "), "error, assetIds");

    // #470: THE TWO WRITERS A REGISTRATION CALLS, read off their own sources, since both
    // reach lib/airtable/client.js. What section 9 runs is `lib/airtableBatch.js` and the
    // ID rule; what makes that the registration is that these hand them their rows —
    // the assets inside the day-prefix lock, the run handed back to the mint to await and
    // read back before it returns (#684), and the first log rows minted with no read and
    // named back as unlogged.
    log("");
    log("the two writers hand the batch writer their rows (#470):");
    const writerFacts = ({ ast, source }) => {
        const text = (node) => (node ? source.slice(node.start, node.end).replace(/\s+/g, " ") : "none");
        const facts = {};
        const items = resolveFunction(ast, "createAssets");
        if (items) {
            const [mint] = callsTo(items, "generateNextAssetIds");
            const callback = mint?.arguments[1];
            const [write] = callback ? callsTo(callback, "createRecords") : [];
            facts.itemsWrite = write ? `${text(write.arguments[0])}, ${text(write.arguments[1])}, ${text(write.arguments[2])}` : "none";
            // #684: the callback ANSWERS with the write — its arrow body, or a return of it,
            // awaited or not — so the mint awaits the whole run inside its lock and reads the
            // rows back before anything is made of them.
            const answers = (node) => node === write || (node?.type === "AwaitExpression" && node.argument === write);
            let answered = Boolean(callback?.expression && answers(callback.body));
            walk(callback ?? {}, (n) => {
                if (n.type === "ReturnStatement" && answers(n.argument)) answered = true;
            });
            facts.itemsAnswered = answered;
            let created = "none";
            let createdInMint = false;
            walk(items, (n) => {
                if (n.type !== "Property" || n.key?.name !== "created") return;
                created = text(n.value);
                walk(callback ?? {}, (inner) => {
                    if (inner === n) createdInMint = true;
                });
            });
            facts.created = created;
            facts.createdInMint = createdInMint;
        }
        const first = resolveFunction(ast, "createFirstAssetLogEntries");
        if (first) {
            const [mint] = callsTo(first, "generateFirstChildIds");
            const config = (name) => text(mint?.arguments[0]?.properties?.find((p) => p.key?.name === name)?.value);
            facts.firstMint = `${config("parentTableName")} ${config("parentLinkFieldName")} ${config("parents")}`;
            const callback = mint?.arguments[1];
            const [write] = callback ? callsTo(callback, "createRecords") : [];
            facts.logWrite = write ? `${text(write.arguments[0])}, ${text(write.arguments[1])}` : "none";
            let unlogged = "none";
            walk(callback ?? {}, (n) => {
                if (n.type === "Property" && n.key?.name === "unlogged") unlogged = text(n.value);
            });
            facts.unlogged = unlogged;
            const [fields] = callsTo(first, "entryFields");
            facts.event = text(fields?.arguments[0]?.properties?.find((p) => p.key?.name === "event")?.value);
            facts.perRow = callsTo(first, "generateChildId").length + callsTo(first, "createAssetLogEntry").length;
        }
        return facts;
    };
    const itemsWriter = writerFacts(parseFile(ASSETS_MODULE));
    check(
        "createAssets writes its assets through createRecords",
        itemsWriter.itemsWrite,
        'TABLES.ASSETS, "Asset ID", assetIds'
    );
    check("  the run is what the mint's callback answers with, so the mint awaits it inside its lock", itemsWriter.itemsAnswered, true);
    check("  answering as created exactly what was written", itemsWriter.created, "written.map(({ record }) => recordToAsset(record))");
    check("  made into assets only once the mint has read the rows back (#684)", itemsWriter.createdInMint, false);
    const logWriter = writerFacts(parseFile(ASSET_LOG));
    check(
        "createFirstAssetLogEntries mints each first row with no read",
        logWriter.firstMint,
        'TABLES.ASSETS "Asset Log" assets.map((asset) => ({ prefix: asset.assetId, childRecordIds: asset.assetLog }))'
    );
    check("  writes the rows through createRecords", logWriter.logWrite, 'TABLES.ASSET_LOG, "Asset Log ID"');
    check("  names as unlogged what did not land", logWriter.unlogged, "unwritten.map(({ asset }) => asset.assetId)");
    check("  writes the vocabulary's first event (#455)", logWriter.event, "ASSET_EVENT.CREATED");
    check("  and mints nothing one row at a time", logWriter.perRow, 0);
    const plantedWriters = writerFacts(
        parseSource(
            "export async function createAssets({ count }) {\n" +
                "  return generateNextAssetIds(count, (assetIds) => {\n" +
                "    createRecords(TABLES.ASSET_LOG, 'Asset ID', assetIds, rowOf);\n" +
                "    return { created: assetIds };\n" +
                "  });\n" +
                "}\n" +
                "export async function createFirstAssetLogEntries({ assets }) {\n" +
                "  entryFields({ event: 'Created' });\n" +
                "  for (const asset of assets) await createAssetLogEntry({ asset });\n" +
                "  return generateFirstChildIds({ parentTableName: TABLES.ASSET_LOG, parentLinkFieldName: 'Asset Log', parents: [] }, async (ids) => {\n" +
                "    const { written } = await createRecords(TABLES.ASSETS, 'Asset Log ID', ids, rowOf);\n" +
                "    return { unlogged: written.map(({ item }) => item) };\n" +
                "  });\n" +
                "}\n",
            "<planted-writers>"
        )
    );
    check("  a write to another table is seen", plantedWriters.itemsWrite, "TABLES.ASSET_LOG, 'Asset ID', assetIds");
    check("  a write the mint's callback does not answer with is seen", plantedWriters.itemsAnswered, false);
    check("  created answered as what was minted is seen", plantedWriters.created, "assetIds");
    check("  and assets made inside the mint's callback are seen", plantedWriters.createdInMint, true);
    check("  a first row minted under another parent is seen", plantedWriters.firstMint, "TABLES.ASSET_LOG 'Asset Log' []");
    check("  unlogged read off what was written is seen", plantedWriters.unlogged, "written.map(({ item }) => item)");
    check("  an event spelled as a string is seen", plantedWriters.event, "'Created'");
    check("  and a row minted one at a time is seen", plantedWriters.perRow, 1);

    // THE DIALOG'S HALF (#456). It submits through its own handler, which prevents the
    // default, asks `readRegistration` before anything is sent and returns on a refusal,
    // and only then hands the fields to the action inside a transition — the path React
    // 19 does not reset — with no `action` prop anywhere, since a dialog is never open
    // before hydration. What it says is read off what the reading and the action answered,
    // as `fields` and `error`; its fields start from what the opener handed over. Opened on
    // a category, the category is the line under the title and its row goes as it stands; its
    // opener opens it, drawn disabled for nobody since #610; and it is open
    // only while the address is the one it was opened at. Since #507 it has two steps: the
    // first's search lists the catalog's names and picks through `pick`, and only the second
    // step commits. Since #514 the first narrows by a type and a category, the category one the
    // type holds, and the second is `walkDetails`' answer drawn — the levels it asks, each a
    // choice under its own refusal, and the row they make the one submitted — with each level
    // still to choose refused under itself beside the reading's refusals. Since #520 the first is
    // 1b's — chips at the search's row's end, a search submitting nothing, no line under the
    // title — in a frame 480 wide, and the way back is `Back` at the actions' left.
    // Each is read as the expression that decides it, since naming the call or the prop
    // would be satisfied by every wrong version of it.
    const dialogFacts = ({ ast, source }) => {
        const text = (node) => (node ? source.slice(node.start, node.end).replace(/\s+/g, " ") : "");
        const facts = {
            saidReads: new Set(),
            starts: {},
            guardedFirst: null,
            submitsThrough: null,
            subtitle: null,
            actionProps: 0,
            openWhile: null,
            address: null,
            gate: null,
            opener: null,
            openerSays: null,
            titleSays: "none",
            formUnder: "nothing",
            nameField: [],
            commitment: null,
            commitmentUnder: "nothing",
            disabledBySending: 0,
            search: "none",
            pickRule: "none",
            firstStep: "none",
            firstStepFields: "none",
            back: "none",
            backDrawn: "none",
            body: "none",
            classSaid: false,
            frame: "none",
            levels: "none",
            secondStepRefusal: "none",
        };
        // A variable's own expression, for an attribute that names one.
        const declared = (name) => {
            let init = null;
            walk(ast, (n) => {
                if (!init && n.type === "VariableDeclarator" && n.id?.name === name) init = n.init;
            });
            return init;
        };
        // What the line under the title says in each state (#507): the condition, and in a
        // drawn branch the values it shows and the button it carries, by what the button does.
        const summarize = (node) => {
            if (!node) return "none";
            if (node.type === "ConditionalExpression") return `${text(node.test)} ? ${summarize(node.consequent)} : ${summarize(node.alternate)}`;
            if (node.type === "JSXFragment" || node.type === "JSXElement") {
                const valued = new Set();
                walk(node, (inner) => {
                    if (inner.type === "JSXAttribute" && inner.value?.type === "JSXExpressionContainer") valued.add(inner.value);
                });
                const parts = [];
                walk(node, (inner) => {
                    if (inner.type === "JSXOpeningElement" && inner.name?.name === "button")
                        parts.push(`button ${text(inner.attributes.find((a) => a.name?.name === "onClick")?.value?.expression)}`);
                    if (inner.type === "JSXExpressionContainer" && !valued.has(inner) && inner.expression.type !== "JSXEmptyExpression")
                        parts.push(text(inner.expression));
                });
                return `[${parts.join(", ")}]`;
            }
            return text(node);
        };
        // An element's attributes, each as its name and the expression it holds.
        const attributesOf = (element) =>
            element.attributes.map((a) => (a.value ? `${a.name?.name}: ${text(a.value.expression ?? a.value)}` : a.name?.name)).join(", ");
        walk(ast, (n) => {
            if (n.type === "JSXAttribute" && n.name?.name === "action") facts.actionProps++;
            // The commitment (#469): what it says, and the word it gives way to while the frame
            // is busy — and any button made to wait by being disabled while the dialog sends.
            if (n.type === "JSXElement" && n.openingElement.name?.name === "Button") {
                const attribute = (name) => n.openingElement.attributes.find((a) => a.name?.name === name);
                if (attribute("type")?.value?.value === "submit") {
                    const said = n.children.find((child) => child.type === "JSXExpressionContainer")?.expression;
                    facts.commitment = `${text(said) || "nothing"} · ${text(attribute("busyLabel")?.value?.expression) || "no working word"}`;
                }
                if (/\bpending\b/.test(text(attribute("disabled")?.value?.expression))) facts.disabledBySending++;
            }
            // The commitment stands on the second step alone (#507): the first goes on by a pick.
            // Read as the side of a condition the submit stands on — since #520 the second step's
            // side of the one that draws either step, its actions with it.
            if (n.type === "LogicalExpression" && n.operator === "&&") {
                let submits = false;
                walk(n.right, (inner) => {
                    if (inner.type === "JSXOpeningElement" && inner.name?.name === "Button")
                        submits ||= inner.attributes.some((a) => a.name?.name === "type" && a.value?.value === "submit");
                });
                if (submits) facts.commitmentUnder = text(n.left);
            }
            if (n.type === "ConditionalExpression") {
                const submitsIn = (branch) => {
                    let submits = false;
                    walk(branch, (inner) => {
                        if (inner.type === "JSXOpeningElement" && inner.name?.name === "Button")
                            submits ||= inner.attributes.some((a) => a.name?.name === "type" && a.value?.value === "submit");
                    });
                    return submits;
                };
                const [inThen, inElse] = [submitsIn(n.consequent), submitsIn(n.alternate)];
                if (inThen !== inElse) facts.commitmentUnder = `${text(n.test)} ${inThen ? "then" : "else"}`;
            }
            if (n.type === "JSXOpeningElement" && n.name?.name === "DialogFrame") {
                const attribute = (name) => n.attributes.find((a) => a.name?.name === name)?.value?.expression;
                facts.submitsThrough = nameOf(attribute("onSubmit") ?? {});
                // The title (#737): the expression it says, which the opener's words must be too.
                facts.titleSays = text(attribute("title")) || "none";
                const subtitle = attribute("subtitle");
                facts.subtitle = summarize(subtitle?.type === "Identifier" ? declared(subtitle.name) : subtitle);
                // The frame's build (#520): 0l's 480 for a dialog that searches, held at 1b's 490
                // while it picks — and not opened on a kind, which picks nothing.
                facts.frame = ["wide", "fixed"]
                    .map((name) => {
                        const held = n.attributes.find((a) => a.name?.name === name);
                        return !held ? `no ${name}` : held.value ? `${name}: ${text(held.value.expression)}` : name;
                    })
                    .join(", ");
            }
            // The first step's search (#507, #520): its label (#547), what a pick does, what it
            // lists, and what each result is — the catalog's name itself, so a pick hands `pick` the
            // levels, the place the second step says and what the words chose. A suggestion of the
            // label alone left that line saying ` · ` on #507's first walk.
            if (n.type === "JSXOpeningElement" && n.name?.name === "DialogSearch") {
                const attribute = (name) => n.attributes.find((a) => a.name?.name === name)?.value?.expression;
                const listed = attribute("results");
                const mapped = listed?.type === "CallExpression" && listed.callee?.property?.name === "map";
                const source = mapped ? listed.callee.object : listed;
                const body = mapped ? listed.arguments[0]?.body : null;
                const each =
                    body?.type === "ObjectExpression"
                        ? body.properties.map((p) => (p.type === "SpreadElement" ? `...${text(p.argument)}` : `${p.key?.name}: ${text(p.value)}`)).join(", ")
                        : "nothing";
                facts.search = `labeled ${text(attribute("label")) || "nothing"} · picks through ${text(attribute("onPick")) || "nothing"} · lists ${
                    text(source) || "nothing"
                } · each { ${each} }`;
            }
            // The first step's filters (#514, #520): each chip's word, whether it takes one value,
            // whether its list stands against its right end (0a.32, #706), whether it scrolls in a
            // lane (0a.43, #696) and any other side it is handed, what it
            // holds and what a choice does.
            if (n.type === "ConditionalExpression" && text(n.test) === 'step === "name"') {
                const chips = [];
                walk(n.consequent, (inner) => {
                    if (inner.type !== "JSXOpeningElement" || !["Field", "FilterChip"].includes(inner.name?.name)) return;
                    const held = (name) => inner.attributes.find((a) => a.name?.name === name);
                    const marks = [held("single") ? "single" : "several", held("end") && "end", held("lane") && "lane", held("fit") && `fit ${held("fit").value?.value}`].filter(Boolean).join(", ");
                    chips.push(
                        `${inner.name.name} ${text(held("label")?.value?.expression)} (${marks}) values ${
                            text(held("values")?.value?.expression) || "none"
                        } → ${text(held("onChange")?.value?.expression) || "nothing"}`
                    );
                });
                facts.firstStepFields = chips.join(" | ");
            }
            // The way back where it is drawn (#520): the actions' left, and on no dialog opened on
            // a kind, which has no first step.
            if (n.type === "JSXOpeningElement" && n.name?.name === "DialogActions") {
                const leading = n.attributes.find((a) => a.name?.name === "leading")?.value?.expression;
                if (leading) {
                    let button = null;
                    walk(leading, (inner) => {
                        if (!button && inner.type === "JSXElement" && inner.openingElement.name?.name === "Button") button = inner;
                    });
                    const gate = leading.type === "LogicalExpression" ? `${text(leading.left)} && ` : "";
                    facts.backDrawn = button
                        ? `${gate}Button { ${attributesOf(button.openingElement)} } ${text(button.children.find((child) => child.type === "JSXExpressionContainer")?.expression)}`
                        : text(leading);
                }
            }
            // The second step's levels (#514, #520): which of `walkDetails`' levels are drawn, and
            // what each draws — since #520 0l's chips, their label, options, value, change and
            // refusal; until then a field and its choice.
            if (n.type === "CallExpression" && n.callee?.property?.name === "map" && n.callee.object?.type === "CallExpression") {
                const filtered = n.callee.object;
                if (filtered.callee?.property?.name === "filter" && text(filtered.callee.object) === "details.levels") {
                    const drawn = [];
                    walk(n.arguments[0] ?? {}, (inner) => {
                        if (inner.type === "JSXOpeningElement" && ["Field", "Choice", "ChipChoice"].includes(inner.name?.name)) drawn.push(`${inner.name.name} { ${attributesOf(inner)} }`);
                    });
                    // A chain broken across lines reads as one, as the source says it.
                    facts.levels = `${text(filtered).replace(/ \./g, ".")} · ${drawn.join(" · ")}`;
                }
            }
            // The second step's body (#520): what scrolls in 0i's lane and what sits on the actions
            // while the dialog picks, and what it holds opened on a kind.
            if (n.type === "JSXElement" && n.openingElement.name?.name === "DialogBody") {
                const inside = n.children.find((child) => child.type === "JSXExpressionContainer")?.expression;
                const holds = inside?.type === "ConditionalExpression" ? `${text(inside.test)} ? ${text(inside.consequent)} : …` : text(inside) || "children";
                facts.body = `${attributesOf(n.openingElement) || "no attributes"} · holds ${holds}`;
            }
            // The class the kind carries, said on the second step until #520 and by 1b nowhere.
            if (n.type === "MemberExpression" && !n.computed && ["classLabel", "assetClass"].includes(n.property?.name)) facts.classSaid = true;
            // The way back (#507): what `Change` runs, which keeps the name picked.
            if (n.type === "VariableDeclarator" && n.id?.name === "back" && /Function/.test(n.init?.type ?? "")) {
                const calls = [];
                walk(n.init, (inner) => {
                    if (inner.type === "CallExpression") calls.push(text(inner));
                });
                facts.back = calls.join(" · ");
            }
            // A name picked, and what it does to the second step's choices (#507, #514): since #547
            // what it hands `setChosen`, an `if` around a reset until then.
            if (n.type === "VariableDeclarator" && n.id?.name === "pick" && /Function/.test(n.init?.type ?? "")) {
                walk(n.init, (inner) => {
                    if (facts.pickRule === "none" && inner.type === "CallExpression" && inner.callee?.name === "setChosen") facts.pickRule = text(inner.arguments[0]);
                });
            }
            if (n.type === "MemberExpression" && !n.computed && n.object?.type === "Identifier" && n.object.name === "said")
                facts.saidReads.add(n.property.name);
            if (n.type === "ChainExpression" && n.expression?.type === "MemberExpression") {
                const member = n.expression;
                if (member.object?.type === "Identifier" && member.object.name === "said") facts.saidReads.add(member.property.name);
            }
            // What each of the fields starts from, by the state it is bound to: the filters and
            // the second step's choices (#514), the count and the job.
            if (
                n.type === "VariableDeclarator" &&
                n.id?.type === "ArrayPattern" &&
                n.init?.type === "CallExpression" &&
                n.init.callee?.name === "useState"
            ) {
                const field = n.id.elements[0]?.name;
                if (["filters", "chosen", "count", "jobId"].includes(field)) {
                    const first = n.init.arguments[0];
                    facts.starts[field] = text(first?.type === "ArrowFunctionExpression" ? first.body : first);
                }
            }
            // Whether it is open, and the address compared with the one it was opened at.
            if (n.type === "VariableDeclarator" && n.id?.name === "open") facts.openWhile = text(n.init);
            if (n.type === "VariableDeclarator" && n.id?.name === "address") facts.address = text(n.init);
            // The refusal at the opener: what it asks, and the control it draws instead.
            if (n.type === "IfStatement") {
                let button = null;
                walk(n.consequent, (inner) => {
                    if (!button && inner.type === "JSXOpeningElement" && inner.name?.name === "Button") button = inner;
                });
                if (button) facts.gate = `${text(n.test)} → Button ${attributesOf(button)}`;
            }
            // The opener the default export draws, and what its form stands under (#610): the
            // first `Button` it draws, and the left of a `&&` whose right is the form.
            if (n.type === "FunctionDeclaration" && n.id?.name === "RegistrationDialog")
                walk(n, (inner) => {
                    if (!facts.opener && inner.type === "JSXOpeningElement" && inner.name?.name === "Button") facts.opener = `Button ${attributesOf(inner)}`;
                    // What that opener says (#737), the expression its words are.
                    if (!facts.openerSays && inner.type === "JSXElement" && inner.openingElement.name?.name === "Button")
                        facts.openerSays = text(inner.children.find((child) => child.type === "JSXExpressionContainer")?.expression) || "none";
                    if (inner.type === "LogicalExpression" && inner.right?.type === "JSXElement" && inner.right.openingElement.name?.name === "RegistrationForm")
                        facts.formUnder = text(inner.left);
                });
            // Where the row is submitted from, and what it holds (#507, #514): a hidden field on
            // the second step, holding the row the steps made — or the one a page opened it on.
            if (n.type === "ConditionalExpression")
                for (const [side, branch] of [
                    ["then", n.consequent],
                    ["else", n.alternate],
                ])
                    walk(branch, (inner) => {
                        if (inner.type !== "JSXOpeningElement") return;
                        const attribute = (name) => inner.attributes.find((a) => a.name?.name === name)?.value;
                        if (attribute("name")?.value === "categoryRecordId")
                            facts.nameField.push(
                                `${text(n.test)} ${side}: ${inner.name?.name}${attribute("type")?.value ? ` ${attribute("type").value}` : ""} = ${text(attribute("value")?.expression) || "nothing"}`
                            );
                    });
        });
        // The submit handler: its first call after the default is prevented is the reading,
        // and the transition that sends the fields comes after a return on a refusal. It is
        // a function inside the component, so it is found by its binding.
        let submit = null;
        walk(ast, (n) => {
            if (n.type === "VariableDeclarator" && n.id?.name === "submit" && /Function/.test(n.init?.type ?? "")) submit = n.init;
        });
        if (submit) {
            const calls = [];
            walk(submit, (n) => {
                if (n.type === "CallExpression") calls.push(nameOf(n.callee));
            });
            const read = calls.indexOf("readRegistration");
            const sent = calls.indexOf("startTransition");
            let refusesBeforeSending = false;
            walk(submit, (n) => {
                if (n.type !== "IfStatement" || nameOf(n.test?.argument ?? {}) !== "reading.registration") return;
                refusesBeforeSending = true;
                // What the refusal says (#514): the reading's, with each level still to choose
                // beside its fields.
                walk(n.consequent, (inner) => {
                    if (inner.type === "CallExpression" && inner.callee?.name === "setGuarded") facts.secondStepRefusal = text(inner.arguments[0]);
                });
            });
            let dispatched = false;
            for (const transition of callsTo(submit, "startTransition"))
                walk(transition.arguments[0] ?? {}, (inner) => {
                    if (inner.type === "CallExpression" && inner.callee?.name === "formAction") dispatched = true;
                });
            facts.guardedFirst = `${calls.includes("event.preventDefault") ? "prevents the default" : "lets the default run"} · ${
                read >= 0 && (sent < 0 || read < sent) && refusesBeforeSending ? "reads before sending" : "sends unread"
            } · ${dispatched ? "dispatches in a transition" : "dispatches nothing itself"}`;
            // The first step submits nothing (#520): its search takes Enter, and a result picked
            // is how it goes on. From #507 its Enter took the one name typed in full here, or refused.
            walk(submit, (n) => {
                if (n.type !== "IfStatement" || text(n.test) !== 'step === "name"') return;
                facts.firstStep = text(n.consequent);
            });
        }
        return {
            ...facts,
            saidReads: [...facts.saidReads].sort().join(", "),
            nameField: facts.nameField.sort().join(" | "),
            typeChoice: text(declared("chooseType")) || "none",
            categories: text(declared("categories")) || "none",
            details: text(declared("details")) || "none",
            made: text(declared("made")) || "none",
        };
    };
    const dialog = dialogFacts(parseFile(DIALOG));
    check("the dialog submits through its own handler, handed to the frame", dialog.submitsThrough, "submit");
    check(
        "  which prevents the default, reads before sending and dispatches in a transition",
        dialog.guardedFirst,
        "prevents the default · reads before sending · dispatches in a transition"
    );
    check("  with no action prop anywhere", dialog.actionProps, 0);
    check("  and says only what the reading or the action refused", dialog.saidReads, "error, fields");
    // The job starts on the one the list stands on when it is among the reader's own, and
    // otherwise on the one job there is, or none — `chosenJobId` since #565, whose start is
    // `onlyJob`, the one spelling of "one assignment" the transition's dialog starts from too
    // (#458, `offline/asset-job.mjs`); section 0 holds the two composed by value. The
    // filters start on nothing and the second step's choices on none made (#514), so each
    // level starts where `walkDetails` starts it.
    check(
        "its fields start from what the opener handed over: no filter, no level chosen, the count, and the list's job among the reader's",
        `${dialog.starts.filters} | ${dialog.starts.chosen} | ${dialog.starts.count} | ${dialog.starts.jobId}`,
        '{ level1: "", level2: "" } | {} | String(openingCount(quantity)) | chosenJobId(jobs, listJobId)'
    );
    // AND THE CHOICE HOLDS THE JOB ASKED AGAIN OF EACH DRAW'S JOBS (#488): a refusal draws the page
    // again with fewer jobs when one has closed, and the field shows and sends `chosenJobId`'s
    // answer for them rather than the job chosen before.
    const jobDialogSource = parseFile(DIALOG).source;
    check(
        "  and the job it shows and sends is asked again of the jobs each draw hands it (#488)",
        `${/const heldJobId = chosenJobId\(jobs, jobId\);/.test(jobDialogSource)} ${/name="jobId"[\s\S]{0,200}?value=\{heldJobId\}/.test(jobDialogSource)}`,
        "true true"
    );
    // THE LINE UNDER THE TITLE IN EACH STATE (#507, #520): the category a page opened it on; the
    // name the first step picked, with where it stands for a name the catalog holds in two places;
    // and nothing while it picks (1b). Until #520 a picked name carried its whole place and the
    // way back, and the first step said what the dialog is for.
    check(
        "opened on a category, it is the line under the title, a picked name is, with its place where it has two, and picking says nothing",
        dialog.subtitle,
        'category ? category.itemName : step === "details" ? [picked.level3, picked.place.length > 0 && <span className="ml-gap text-foreground-subtle">{placeOf(picked.place)}</span>, placeOf(picked.place)] : undefined'
    );
    // A NAME IN TWO PLACES SAYS WHERE AT ITS NAME'S SIZE, 8 AFTER IT IN INK 3 (#520, #614): the files
    // of 2026-11-05 are the first to draw the case — `Band Saw  Cutting` and `Chop Saw  Tool · Cutting`
    // in 1b's list at 14, and `Band Saw  Power Tool` under the title at 13 — and a word that
    // qualifies an option keeps its place in the field once chosen (0a Menu). Until then the list
    // set it at 13 and the line under the title behind a dot.
    const frameSource = parseFile("app/components/DialogFrame.js").source;
    const dialogSource = parseFile(DIALOG).source;
    check(
        "  a result's place is 8 after its name in Ink 3 at the name's 14, and the line under the title says it 8 after the name with no dot (#614)",
        [
            /<span className="flex min-w-0 flex-1 items-baseline gap-gap whitespace-nowrap">\s*<span className="min-w-0 truncate text-body text-foreground-default">/.test(frameSource),
            /\{result\.place && <span className="min-w-0 shrink-\[1000\] truncate text-body text-foreground-subtle">\{result\.place\}<\/span>\}/.test(frameSource),
            /<Dot \/>\s*\{placeOf\(picked\.place\)\}/.test(dialogSource),
        ].join(" "),
        "true true false"
    );
    // THE FRAME (#520): 0l's 480, since the dialog searches a list and picks from it, held at 1b's
    // 490 while it picks — and at its content's height opened on a kind, which picks nothing.
    check("  the dialog is 480 wide, its height held unless it was opened on a kind", dialog.frame, "wide, fixed: !category");
    // THE WAY BACK KEEPS THE NAME PICKED (#507), so picking it again keeps its choices — the
    // rule `pick` reads below. It cleared the name on #507's first walk, and the same name came
    // back with its size gone. Since #520 it is 1b's `Back`, a ghost at the actions' left, which
    // a dialog opened on a kind does not draw, having no first step; the frame's busy state locks
    // it with every other control (#469).
    check("  and the way back goes to the first step and keeps the name picked", dialog.back, "setChoosing(true) · setGuarded(null)");
    check("  drawn as a ghost at the actions' left, on no dialog opened on a kind", dialog.backDrawn, '!category && Button { variant: "ghost", size: "md", onClick: back } COPY.back');
    // THE ROW SUBMITTED IS THE ONE THE STEPS MADE, OR THE PAGE'S (#514): a page's row from the
    // start, and otherwise the row `walkDetails` makes of the name's rows and the choices —
    // over the page's row alone when opened on one, so its levels start already chosen.
    check("the row goes as a hidden field on the second step alone, holding the row made", dialog.nameField, 'step === "name" else: input hidden = made?.id ?? ""');
    check("  the row made is the page's, or the steps'", dialog.made, "category ?? details.category");
    check(
        "  and the steps walk the page's row, or the picked name's rows, by the choices",
        dialog.details,
        "walkDetails(category ? catalog : picked ? catalogRowsOf(catalog, picked.key) : [], chosen)"
    );
    // THE FIRST STEP (#507, #514, #520): 1b's search with the type and the category at its row's
    // end, each a chip taking one value with its list standing against the chip's right end, as a
    // button gathered at its row's end does (Invoices 0a.32, #706; from #696 on whichever side it
    // fitted in the dialog), the category's in a lane (0a.43); the categories the
    // type holds, and a type chosen taking away a category it does not hold, so clearing the type
    // brings none back; every name the search lists under them, each the name itself with the
    // words its name holds marked, what it says beside the name — its place and what found it
    // (#547) — and what it leads to, picked through the one function that goes on to the second
    // step; that function starts another name's choices where the search's words chose them and
    // keeps the name already held's under those; and nothing submits, the search taking Enter for
    // itself. Its label names what a site knows an item by (#547), where it said the band's
    // `Search items` from #520.
    check(
        "the first step's type and category are chips taking one value at the search's row's end",
        dialog.firstStepFields,
        "FilterChip CATALOG.levelLabel.level1 (single, end) values filters.level1 ? [filters.level1] : [] → chooseType | " +
            'FilterChip CATALOG.levelLabel.level2 (single, end, lane) values filters.level2 ? [filters.level2] : [] → ([key = ""]) => setFilters((was) => ({ ...was, level2: key }))'
    );
    check("  the categories offered the type's", dialog.categories, 'catalogLevelValues(catalog, "level2", { level1: filters.level1 })');
    check(
        "  and a type chosen takes away a category it does not hold",
        dialog.typeChoice,
        '([key = ""]) => setFilters((was) => ({ level1: key, level2: catalogLevelValues(catalog, "level2", { level1: key }).some((each) => each.key === was.level2) ? was.level2 : "", }))'
    );
    check(
        "the first step's search lists the catalog's names under the filters, each the name itself, and picks through `pick`",
        dialog.search,
        "labeled COPY.searchLabel · picks through (result) => pick(result.name) · lists searchCatalogNames(catalog, { filters, typed }) · each { key: name.key, name: name, label: name.level3, match: matchedPart(name.level3, name.named), place: placeOf(name.beside), detail: nameOffers(name) }"
    );
    check(
        "  a pick starts another name's choices where the words chose them, and keeps the name already held's under those",
        dialog.pickRule,
        "(was) => (name.key === picked?.key ? { ...was, ...name.chosen } : name.chosen)"
    );
    check("  and the first step submits nothing", dialog.firstStep, "return;");
    // THE SECOND STEP (#514, #520): each choice the walk draws — the size, the model — as 0l's chips
    // under its own word and with its own refusal, offering what the walk offers and holding what
    // it holds, a change being that choice and the field's own edit; and a press with one still to
    // choose says so on its line — while it holds nothing, since a size chosen can leave the model
    // one option without the reader touching it — beside whatever else the reading refused. The
    // chips scroll in 0i's lane over the count and the job, which sit on the actions, and a dialog
    // opened on a kind holds the count and the job alone. The class is said nowhere (1b).
    check(
        "the second step draws each choice the walk asks, as chips holding what the walk holds",
        dialog.levels,
        'details.levels.filter(({ asked }) => asked) · ChipChoice { key: level, label: level === "model" ? CATALOG.modelLabel : CATALOG.levelLabel[level], options: options, value: value, onChange: edit(level, (key) => setChosen((was) => ({ ...was, [level]: key }))), refusal: value === null ? refusalFor(level) : undefined }'
    );
    check("  in a lane over the count and the job, which a kind's dialog holds alone", dialog.body, "lane: !category, foot: category ? undefined : fields · holds category ? fields : …");
    check("  and the class is said nowhere", dialog.classSaid, false);
    check(
        "  and a press with one still to choose says so under it, beside the reading's refusals",
        dialog.secondStepRefusal,
        "{ ...reading, fields: { ...reading.fields, ...detailRefusals(details.levels) } }"
    );
    check("  only the second step commits", dialog.commitmentUnder, 'step === "name" else');
    // NO OPENER IS EVER DRAWN DISABLED (#610): a page draws one only where the reader may add
    // (`listRecording`), so the opener opens and its form stands under nothing. Until #610 a
    // reader who may not register met it disabled with `noJob` before it.
    check(
        "the opener opens the dialog, with no gate drawing it disabled and nothing over its form (#610)",
        `${dialog.opener} | ${dialog.gate ?? "no gate"} | ${dialog.formUnder}`,
        // In the look its opener asks for (#463): an empty list's second opener is secondary.
        "Button variant: variant, onClick: registration.start | no gate | nothing"
    );
    // THE OPENER AND THE TITLE SAY ONE ANSWER, ASKED OF THE KIND THE DIALOG OPENS ON (#737): both
    // `registrationHeading(category)`, so no page hands an opener words and the two cannot part.
    // Until #737 the opener said the `opener` its page handed and the title `COPY.heading`.
    check(
        "  its opener and its title say what is added, both asked of the kind it opens on (#737)",
        `${dialog.openerSays} | ${dialog.titleSays}`,
        "registrationHeading(category) | registrationHeading(category)"
    );
    check(
        "and it is open only while the address is the one it was opened at",
        `${dialog.openWhile} where address = ${dialog.address}`,
        "openedAt !== null && openedAt === address where address = useSearchParams().toString()"
    );
    // ITS COMMITMENT NAMES ITS COUNT AS THE PRESS WILL READ IT, AND SAYS IT IS SENDING (#469):
    // the words through `readQuantity`, the one reading of a count, and its working word —
    // `Adding…` since #485 — handed over for the frame's busy state, with no button disabled
    // while the dialog sends: a disabled one gives focus up to the document, which the
    // frame's state exists to stop.
    check(
        "its commitment names the count the press would take, and gives way to its working word",
        dialog.commitment,
        "COPY.submit(readQuantity(count).count) · COPY.working"
    );
    check("  and no button of it is disabled while it sends", dialog.disabledBySending, 0);
    // ANTI-VACUITY: a planted dialog bound through `action`, sending before it reads,
    // reading the action's old account, starting its fields from literals, naming no category,
    // submitting a row whatever it was opened on, gating on something else and staying open
    // over a moved address is seen doing each — and since #507 a search that picks nothing and
    // lists labels alone, a pick that keeps another name's choices, a way back that drops the
    // name, a first step that submits, and a commitment on both steps — and since #514 a
    // category kept whatever the type, the steps walking every row, every level drawn, asked or
    // not, under no refusal, and a press that drops the levels' refusals — and since #520 a type
    // chip taking several from its left with no category beside it, a way back drawn bordered on
    // every dialog in the old word, and a dialog at 420 with no height held.
    const plantedDialog = dialogFacts(
        parseSource(
            "function RegistrationDialog({ canRegister }) {\n" +
                "  const address = useSearchParams().toString();\n" +
                "  const open = openedAt !== null;\n" +
                "  if (canRegister === false) return <Button disabled>{opener}</Button>;\n" +
                "  return <>{canRegister && <RegistrationForm />}</>;\n" +
                "}\n" +
                "function RegistrationForm({ quantity }) {\n" +
                "  const [state, formAction] = useActionState(registerAssetsAction, null);\n" +
                '  const [filters] = useState({ level1: "tool", level2: "" });\n' +
                '  const [chosen] = useState({ maker: "" });\n' +
                '  const [count] = useState("1");\n' +
                '  const [jobId] = useState("");\n' +
                "  const said = state;\n" +
                '  const categories = catalogLevelValues(catalog, "level2");\n' +
                "  const details = walkDetails(catalog, chosen);\n" +
                "  const made = details.category;\n" +
                "  const pick = (name) => { setPicked(name); };\n" +
                "  const back = () => { setPicked(null); };\n" +
                "  const submit = (event) => { startTransition(() => formAction(new FormData(event.currentTarget))); const reading = readRegistration({}, []);" +
                ' if (step === "name") { const found = findCatalogName(catalog, { typed }); setPicked(found); }' +
                " if (!reading.registration) { setGuarded(reading); return; } };\n" +
                "  return <DialogFrame onSubmit={submit} title={COPY.heading} subtitle={COPY.intro}><form action={formAction}>{said?.error}{said?.assetIds}" +
                '{step === "name" ? <><DialogSearch results={tools.map((x) => ({ label: x.itemName }))} /><FilterChip label={CATALOG.levelLabel.level1} onChange={setFilters} /></> : null}' +
                '{false ? <input type="hidden" name="categoryRecordId" value={category.id} /> : <Choice name="categoryRecordId" />}' +
                "{details.levels.filter(() => true).map(({ level }) => <Field label={level}><Choice options={[]} /></Field>)}" +
                "<DialogBody><Stated label={CATALOG.classLabel}>{made.assetClass}</Stated></DialogBody>" +
                '<DialogActions leading={<Button onClick={setPicked}>{COPY.changeName}</Button>}><Button type="submit" disabled={pending}>{COPY.submit(Number(count))}</Button></DialogActions>' +
                "</form></DialogFrame>;\n" +
                "}\n",
            "<planted-dialog>"
        )
    );
    check("  an action prop is seen", plantedDialog.actionProps, 1);
    check("  a handler sending before it reads is seen", plantedDialog.guardedFirst, "lets the default run · sends unread · dispatches in a transition");
    check("  an old account read is seen", plantedDialog.saidReads, "assetIds, error");
    check(
        "  fields started from literals are seen",
        `${plantedDialog.starts.filters} | ${plantedDialog.starts.chosen} | ${plantedDialog.starts.count} | ${plantedDialog.starts.jobId}`,
        '{ level1: "tool", level2: "" } | { maker: "" } | "1" | ""'
    );
    check("  a line under the title that names no category, and no way back, is seen", plantedDialog.subtitle, "COPY.intro");
    check("  a row submitted whatever the dialog was opened on is seen", plantedDialog.nameField, "false else: Choice = nothing | false then: input hidden = category.id");
    check("  a row made by the steps alone is seen", plantedDialog.made, "details.category");
    check("  steps walking every row, picked or not, are seen", plantedDialog.details, "walkDetails(catalog, chosen)");
    check("  a search that picks nothing, over every row, each its label alone, is seen", plantedDialog.search, "labeled nothing · picks through nothing · lists tools · each { label: x.itemName }");
    check("  a way back that drops the name picked is seen", plantedDialog.back, "setPicked(null)");
    check("  and one drawn as a bordered button on every dialog, saying `Change`, is seen", plantedDialog.backDrawn, "Button { onClick: setPicked } COPY.changeName");
    check("  a type taking several on no side, and no category with its lane, is seen", plantedDialog.firstStepFields, "FilterChip CATALOG.levelLabel.level1 (several) values none → setFilters");
    check("  categories offered whatever the type are seen", plantedDialog.categories, 'catalogLevelValues(catalog, "level2")');
    check("  and a category kept whatever the type", plantedDialog.typeChoice, "none");
    check("  a pick that keeps another name's choices is seen", plantedDialog.pickRule, "none");
    check("  a first step that submits a lookup is seen", plantedDialog.firstStep, "{ const found = findCatalogName(catalog, { typed }); setPicked(found); }");
    check("  a dialog at 420 with no height held is seen", plantedDialog.frame, "no wide, no fixed");
    check("  every level drawn, asked or not, under no refusal, is seen", plantedDialog.levels, "details.levels.filter(() => true) · Field { label: level } · Choice { options: [] }");
    check("  a body with no lane and nothing on the actions is seen", plantedDialog.body, "no attributes · holds children");
    check("  and the class said under the choices", plantedDialog.classSaid, true);
    check("  a press that drops the levels' refusals is seen", plantedDialog.secondStepRefusal, "reading");
    check("  a commitment on both steps is seen", plantedDialog.commitmentUnder, "nothing");
    check(
        "  an opener drawn disabled behind a gate, and a form drawn under it, are seen (#610)",
        `${plantedDialog.opener} | ${plantedDialog.gate} | ${plantedDialog.formUnder}`,
        "Button disabled | canRegister === false → Button disabled | canRegister"
    );
    check(
        "  an opener saying the words its page handed, and a title saying one key whatever the kind, are seen (#737)",
        `${plantedDialog.openerSays} | ${plantedDialog.titleSays}`,
        "opener | COPY.heading"
    );
    check(
        "  and a dialog that stays open over a moved address is seen",
        `${plantedDialog.openWhile} where address = ${plantedDialog.address}`,
        "openedAt !== null where address = useSearchParams().toString()"
    );
    check("  a commitment naming a count the press never read, with no working word, is seen", plantedDialog.commitment, "COPY.submit(Number(count)) · no working word");
    check("  and one disabled while the dialog sends is seen", plantedDialog.disabledBySending, 1);

    // ── 9: a registration's failures, run against a fake base (#470) ─────────
    // What a landing says after a batch fails is decided by `lib/airtableBatch.js`, which
    // imports nothing, so a registration's two passes run here as section 8 reads them
    // wired: its assets minted as one contiguous run and written ten to a request,
    // then a first log row for each that landed — its id `nextChildId` over no siblings —
    // written the same way. The account they leave goes onto a landing through `assetCategoryPath`
    // and is read back the way the category's page reads it, so each assertion is about what
    // the reader is told. The fake is `airtable-batch.mjs`' own (`_fakeBase.mjs`). **The fork
    // is said whole since #485** — its title, its sentence and the answer that goes on, each
    // built from the account as `RegistrationShortfall.js` builds it, which
    // `offline/asset-list-view.mjs` reads off that file — because a browser can draw that
    // dialog only from an address typed by hand, and this is where a failed batch is the one
    // that wrote it.
    log("");
    log("a registration whose batch fails says how many were written, and which have no first row (#470):");
    const FIRST_ROW = childKind("Assets", "Asset Log");
    const printed = (from, to) =>
        Array.from({ length: to - from + 1 }, (_, i) => `HYE-AST-261001-${String(from + i).padStart(3, "0")}`).join(" ");
    const register = async (count, { assetAnswer, logAnswer } = {}) => {
        const assetBase = fakeBase({ idField: "Asset ID", answer: assetAnswer });
        const assets = await createInBatches(formatSequentialIds("HYE-AST-261001", 1, count, { padLength: 3 }), {
            idField: "Asset ID",
            rowOf: (assetId) => ({ "Asset ID": assetId }),
            create: assetBase.create,
            readBack: assetBase.readBack,
        });
        const created = assets.written.map(({ item }) => item);
        const logBase = fakeBase({ idField: "Asset Log ID", answer: logAnswer });
        const logs = await createInBatches(created, {
            idField: "Asset Log ID",
            rowOf: (assetId) => ({ "Asset Log ID": nextChildId(FIRST_ROW, assetId, []) }),
            create: logBase.create,
            readBack: logBase.readBack,
        });
        const address = new URLSearchParams(
            assetCategoryPath("recTool", 1, created, { asked: count, unwritten: count - created.length, unlogged: logs.unwritten }).split("?")[1]
        );
        const account = readRegistrationAccount({
            asked: address.get("asked"),
            unwritten: address.get("unwritten"),
            unlogged: address.getAll("unlogged"),
        });
        const told = (query = address) => accountToTell(account, query);
        const said =
            account.unwritten > 0
                ? `${ASSET_REGISTRATION_COPY.shortfallHeading(account.unwritten)} — ${ASSET_REGISTRATION_COPY.shortfall(account.asked - account.unwritten)} — ${ASSET_REGISTRATION_COPY.registerOthers(account.unwritten)}`
                : "";
        return { created, account, address, told, said, rows: [...logBase.held.keys()] };
    };
    const without = (address, key) => {
        const next = new URLSearchParams(address);
        next.delete(key);
        if (key === "unwritten") next.delete("asked");
        return next;
    };
    {
        const refused = await register(25, { assetAnswer: (n) => (n === 1 ? { land: 0 } : null) });
        check("an assets request refused whole: what landed before it is selected", refused.address.getAll("id").join(" "), printed(1, 10));
        check("  and the fork says the rest, and offers it", refused.said, "15 items couldn't be added — The other 10 were added and are selected on this page. — Add 15 more");
        check("  with nothing unlogged, since every one written has its first row", `${refused.told()} ${refused.account.unlogged.length}`, "shortfall 0");
    }
    {
        const lost = await register(25, { assetAnswer: (n, rows) => (n === 1 ? { land: rows.length } : null) });
        check("its answer lost after the rows landed: the read-back selects twenty", lost.address.getAll("id").join(" "), printed(1, 20));
        check("  and the fork says five, and offers them", lost.said, "5 items couldn't be added — The other 20 were added and are selected on this page. — Add 5 more");
        check("  each of the twenty with its first row, minted with no read", `${lost.rows.length} ${lost.rows[0]} ${lost.rows[19]}`, "20 HYE-AST-261001-001-001 HYE-AST-261001-020-001");
    }
    {
        const unlogged = await register(12, { logAnswer: (n) => (n === 1 ? { land: 0 } : null) });
        check("a first rows request refused whole: every asset selected", unlogged.address.getAll("id").join(" "), printed(1, 12));
        check("  no shortfall to offer", `${unlogged.account.asked}/${unlogged.account.unwritten}`, "0/0");
        check("  and the notice names exactly the two without a row", unlogged.account.unlogged.join(" "), printed(11, 12));
        check("  told as the notice", `${unlogged.told()} — ${ASSET_REGISTRATION_COPY.unloggedHeading(unlogged.account.unlogged.length)}`, "unlogged — 2 items have no creation date");
        check("  and after `Got it`, nothing", unlogged.told(without(unlogged.address, "unlogged")), null);
    }
    {
        const logLost = await register(12, { logAnswer: (n, rows) => (n === 1 ? { land: rows.length } : null) });
        check("its answer lost after the rows landed: no asset is named, and nothing told", `${logLost.account.unlogged.length} ${logLost.told()}`, "0 null");
    }
    {
        const both = await register(25, {
            assetAnswer: (n) => (n === 2 ? { land: 0 } : null),
            logAnswer: (n) => (n === 1 ? { land: 0 } : null),
        });
        check("both passes failing: the notice first, naming the second ten", `${both.told()} ${both.account.unlogged.join(" ")}`, `unlogged ${printed(11, 20)}`);
        check(
            "  then the fork, for the five never written",
            `${both.told(without(both.address, "unlogged"))} — ${both.said}`,
            "shortfall — 5 items couldn't be added — The other 20 were added and are selected on this page. — Add 5 more"
        );
    }

    // ── anti-vacuity ───────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — this check is seen to be able to fail:");
    // The refusal detector is seen to refuse and to admit, since "every bad value
    // is refused" is also what a function returning a refusal always would give.
    assert("a good quantity is NOT refused", readQuantity("7").refusal === null);
    assert("  and a good submission is taken", Boolean(readRegistration(good, jobs, catalog).registration));
    // The row taken is the one named, since a reading that took the catalog's first row
    // would satisfy the submission above, which names its second.
    assert(
        "  each row of the catalog taken as itself",
        catalog.every((row) => readRegistration({ ...good, categoryRecordId: row.id }, jobs, catalog).registration?.category === row)
    );
    // The noun matcher is seen finding the replaced noun in either number and any case,
    // and passing the design's, since zero is also what a broken regex reports.
    assert("the noun matcher finds `tool items`", TOOL_ITEM_NOUN.test("Say how many tool items to register."));
    assert("  and `Tool item`", TOOL_ITEM_NOUN.test("Tool item not found"));
    assert(
        "  and passes the design's `tools` and `items`",
        !TOOL_ITEM_NOUN.test("Say how many tools to create.") && !TOOL_ITEM_NOUN.test("13 items")
    );
    assert("the ceiling is a positive whole number", Number.isInteger(MAX_ASSETS_PER_REGISTRATION) && MAX_ASSETS_PER_REGISTRATION > 0);

    // ── #617: a landing that added everything says so for a moment ─────────
    log("");
    log("a registration that wrote everything says so on landing, once (#617):");
    const now = Date.UTC(2026, 10, 9, 15);
    const told = (over) => addedToTell({ sentAt: now - 2000, now, selected: 5, unwritten: 0, unlogged: [], ...over });
    check("a fresh send whose landing wrote everything is told, by how many it selects", told({}), 5);
    check(
        "  and not one that fell short, left one unlogged, selects nothing, waited past its minute, or has no mark",
        [told({ unwritten: 2 }), told({ unlogged: ["HYE-AST-261109-001"] }), told({ selected: 0 }), told({ sentAt: now - 61_000 }), told({ sentAt: Number.NaN }), told({ sentAt: now + 1000 })].join(" "),
        "0 0 0 0 0 0"
    );
    check("  its words, Tools 57's with no period since #667", `${ASSET_REGISTRATION_COPY.added(5)} | ${ASSET_REGISTRATION_COPY.added(1)}`, "5 items added | 1 item added");
    check("  and the mark's key, in the tab's own storage and on no address", REGISTRATION_SENT_KEY, "hye:items-sent");
    const sendingSource = parseFile("app/(assets)/asset-categories/RegistrationDialog.js").source;
    check(
        "the dialog leaves the mark as it sends, and takes it away when it answers instead",
        [
            /window\.sessionStorage\.setItem\(REGISTRATION_SENT_KEY, String\(Date\.now\(\)\)\);/.test(sendingSource),
            /markSent\(\);\s*startTransition\(\(\) => formAction\(formData\)\);/.test(sendingSource),
            /if \(!state\?\.error\) return;\s*try \{\s*window\.sessionStorage\.removeItem\(REGISTRATION_SENT_KEY\);/.test(sendingSource),
        ].join(" "),
        "true true true"
    );
    const addedSource = parseFile("app/(assets)/asset-categories/[categoryRecordId]/RegistrationAdded.js").source;
    const takesMark = (source) =>
        [
            /useEffect\(\(\) => \{[\s\S]*?window\.sessionStorage\.getItem\(REGISTRATION_SENT_KEY\)[\s\S]*?window\.sessionStorage\.removeItem\(REGISTRATION_SENT_KEY\)[\s\S]*?addedToTell\(/.test(source),
            /\}, \[selection\]\);/.test(source),
            /<PassingToast key=\{selection\} line=\{COPY\.added\(told\.count\)\} className="absolute bottom-full left-1\/2 mb-added-toast-offset -translate-x-1\/2" \/>/.test(source),
        ].join(" ");
    check("the landing takes the mark once per selection and draws the toast 12 over the bar", takesMark(addedSource), "true true true");
    check("  one reading the mark and leaving it is seen", takesMark(addedSource.replace("window.sessionStorage.removeItem(REGISTRATION_SENT_KEY);", "")), "false true true");
    const listSource = parseFile("app/(assets)/asset-categories/[categoryRecordId]/AssetList.js").source;
    const kindSource = parseFile("app/(assets)/asset-categories/[categoryRecordId]/page.js").source;
    check(
        "  over the selection bar, for whoever adds",
        [
            /\{landing && <RegistrationAdded selected=\{selection\} unwritten=\{landing\.unwritten\} unlogged=\{landing\.unlogged\} \/>\}\s*<SelectionBar/.test(listSource),
            /landing=\{recording\.adds \? \{ unwritten: account\.unwritten, unlogged: account\.unlogged \} : null\}/.test(kindSource),
        ].join(" "),
        "true true"
    );
}

if (isMain(import.meta.url)) await standalone(title, run);
