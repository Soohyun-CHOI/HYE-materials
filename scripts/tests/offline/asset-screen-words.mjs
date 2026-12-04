// The asset screens never say `register`, say `create` only where it is named (#455, #485),
// say `tool` only in the axis's own name and an opener's (#519, #737), and end a one-line notice
// without a period (#667).
//
// AND SINCE #667 THE PERIOD. The files of 2026-11-17 end a title, a label and a one-line notice
// bare and a sentence under them with a period, so a one-sentence string an asset screen renders
// with a period fails unless `STILL_PERIOD` names it with where the design writes it so, and an
// entry no screen renders any more fails too — `STILL_CREATE`'s shape. The constants the
// collector reaches only through a function, `This item is retired` among them, are held by
// value in their own checks.
//
// WHAT THIS HOLDS. Putting assets into stock is `add` on the screen since #485, where it was
// the design's `create` from #455. The code keeps `register` — `registerAssetsAction`,
// `lib/assetRegistration.js`, `canRegisterAssets` and the rest — on purpose: it is the
// code's word for one act across three tables, which has not moved while the screen's word
// moved twice, and `create` is the prefix of every single-table writer in lib/airtable/, two
// of which this act calls. docs/notes/naming.md holds that row. A divergence like that has
// one hazard, and it is the one #227 named: the identifier is what teaches the word to the
// next string written beside it. So the build fails the moment a string on an asset screen
// says `register`, in any form — which is what makes keeping the identifiers safe rather
// than merely cheaper.
//
// AND SINCE #485 EVERY STRING THAT STILL SAYS `create` IS NAMED, WITH WHY. The hazard has a
// second word: `createAssets`, `createAssetLogEntry` and the log's `Created` all carry it,
// and the value pins in `offline/asset-registration.mjs` hold the strings they name and cannot
// see the next one written. So a string an asset screen renders that says `create` in any form
// fails here unless `STILL_CREATE` names it, and an entry no screen renders any more fails
// too, so the list cannot outlive what it is about.
//
// SCOPE IS EVERY STRING THE ASSET SCREENS RENDER, through `scripts/screen-strings.mjs` —
// the one collector, which `offline/item-row-nouns.mjs` already reads the same way —
// over the routes `lib/assetRoutes.js:ASSET_ROUTES` declares. The route list is ALSO typed
// out here and compared, so a screen added to the axis is covered by being declared, and
// one dropped from the declaration is a failure rather than a screen nobody reads.
//
// WHAT IT CANNOT SEE. `docs/briefs/strings/unfindable.md`'s shapes, which that collector
// cannot see either; and a value the base supplies rather than the code — the Activity
// prints each row's stored `Event`, which `offline/asset-status.mjs` holds by value. It
// holds the two VERBS alone. The noun the design replaced, `tool item`, said its last word
// on a screen in the asset page's not-found heading until #463 made it `Tool not
// found`; each constant the sweep reached holds that noun itself. This said the heading
// still said it, and the design was rewriting it; corrected per #181 by #485.
//
// AND SINCE #519 THE NOUN. The screens say `item` for a row of the category list and for each
// labeled one, the design's word, where they said `tool` for both from #455; the code says
// `category` and `asset`, which say neither, and the base's `Level 1` value `Tool` is the type
// and arrives as data. The hazard is the same one a third time: the axis is `Equipment &
// Tools` on every screen and its files sit under `docs/notes/tools.md`, so the next string
// written beside them would say `tool` without anybody choosing it. So a string an asset screen
// renders that says `tool` or `tools` as a word fails, once the axis's own name is taken out
// of it — `Equipment & Tools` and `Go to Equipment & Tools`, the one place the site's word
// stands (#513).
//
// AND SINCE #737 THE OPENERS' WORDS. The button that opens the registration dialog, and its
// title, name what is added — `Add equipment & tools` on the list, `Add tools` or `Add equipment`
// on a kind by its type — so the site's word stands there too, said whole. Each is excused as
// `registrationHeading` answers it and only whole: the word beside one is caught, and the
// count's button and the empty lists' sentences still say `item`.
//
// AND SINCE #655 THE COLLECTOR READS A COPY KEY WHOSE VALUE IS ANOTHER CONSTANT'S KEY, which is
// how `/[...address]` came to list its way to the list: `ASSET_LIST_COPY.goToTools` is
// `ASSET_COPY.goToTools`, and that page names the first constant alone. This holds the reading
// on the axis's own screens, where most such keys stand: the words found where they are
// declared, that key alone and no other of its constant's, a key below the top level as far as
// the value names it, and a value that is itself such a key followed to the words.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import { stringsForRoute, stringsInFile } from "../../screen-strings.mjs";
import { ASSET_ROUTES } from "../../../lib/assetRoutes.js";
import { ASSET_REGISTRATION_COPY, registrationHeading } from "../../../lib/assetRegistration.js";
import { ASSET_LIST_COPY } from "../../../lib/assetListView.js";
import { ASSET_COPY } from "../../../lib/assetView.js";
import { ASSET_CATEGORY_COPY, ASSET_TYPE_VALUES } from "../../../lib/assetCategory.js";
import { ASSET_TRANSITION_COPY } from "../../../lib/assetTransition.js";
import { isMain, standalone } from "./_harness.mjs";

export const title = "The asset screens never say `register`, say `create` only where it is named, say `tool` only in the axis's name and an opener's, and end a one-line notice bare (#455, #485, #519, #667, #737)";

/** The verb the design replaced, in every form a sentence takes it. */
const REGISTER = /regist/i;

/** The verb #485 replaced for putting assets into stock, in every form a sentence takes it. */
const CREATE = /creat/i;

/**
 * Every string an asset screen renders that says `create`, as the collector reads it — a
 * builder's pieces rather than its sentence — with why each still does. Two kinds, and the
 * difference is what keeps the list short: a string about something other than adding assets,
 * which stays, and one about adding assets that #485 did not reach, which is left for the
 * design and should leave this list when it is reworded. The one of the second kind, a tool's
 * empty list, left it in #495, when the design's final files said `adding` there; and
 * `Creates a new tool`, the preview's second voice under a typed name, left it in #507 with the
 * typed name, since a registration picks a tool of the catalog and coins none.
 */
const STILL_CREATE = new Map([
    ["1 item has no creation date", "the creation date, the moment the log's first row, `Created`, records"],
    ["items have no creation date", "the creation date, in the notice's title for several"],
    [
        "Only the creation date wasn't saved for this one, and it can't be added later.",
        "the creation date, in the notice's sentence for one",
    ],
    ["Only the creation date wasn't saved for these", "the creation date, in the notice's sentence for several"],
    // 1l's word for a category added alone, which adds no asset (#527): the commitment, what it
    // says while it works, and the refusal of a press that wrote nothing.
    ["Create category", "1l's commitment for a category added alone, which puts no asset into stock"],
    ["Creating…", "that commitment while it works"],
    ["Couldn't create the category. Try again.", "that commitment's press when it wrote nothing"],
    // The Activity's first entry was named by its event in a job change left half done from #583 to
    // #612, `The Created entry is on …`; Soo's words since name no entry.
]);

/**
 * A string that is one sentence ending in a period (#667). The design's rule since the files of
 * 2026-11-17: a title, a heading, a label and a one-line notice end without a period, and a
 * sentence under them with one — so a one-sentence string an asset screen renders with a period
 * is one the design writes so, and `STILL_PERIOD` names it. Two sentences are not this; nor is a
 * working word's ellipsis.
 */
const oneSentenceWithPeriod = (text) => /\.$/.test(text) && !/\.\s+\S/.test(text.slice(0, -1)) && !text.includes("…");

/**
 * Every one-sentence string an asset screen renders with a period, as the collector reads it — a
 * builder's pieces rather than its sentence — with why the design writes it so. Each is a sentence
 * under a title, a field, a question or a step, or a piece of one of two sentences.
 */
const STILL_PERIOD = new Map([
    ["Each item shows here with how many are in stock, out, in repair and retired.", "1a's empty state, the sentence under its title"],
    ["Items show here once a site manager adds them.", "1d's empty state for a reader who adds none, under its title"],
    ["Items show here once you add them.", "1d's empty state for one who adds, under its title"],
    ["to see items on other jobs.", "1d's empty state on one job, the sentence under its title"],
    ["The other 1 was added and is selected on this page.", "1c's shortfall, the sentence under its title, for one"],
    ["were added and are selected on this page.", "1c's shortfall, the sentence under its title, for several"],
    ["Only the creation date wasn't saved for this one, and it can't be added later.", "1c's notice, the sentence under its title, for one"],
    [", and it can't be added later.", "1c's notice, the sentence under its title, for several"],
    ["Choose your label printer.", "1e's first print step, a sentence under the steps' heading"],
    ["Keep scale at 100%.", "1e's second print step"],
    ["first.", "the first of two sentences, `Someone else updated this item first. Nothing was saved.`"],
    ["wasn't saved.", "the second of two sentences, `Your check-out wasn't saved.`"],
    ["keeps owning it until it's returned.", "the lending's line under its field"],
    ["can no longer record it.", "the return's sentence under its question"],
    ["New category.", "the first of 1l's two sentences under a new category, `New category. It is added with this entry.`"],
]);

/** The one-sentence strings with a period that `STILL_PERIOD` does not name. */
const unnamedPeriod = (strings) => strings.filter((s) => oneSentenceWithPeriod(String(s.text)) && !STILL_PERIOD.has(s.text));

/** The noun #519 replaced, as a word in either number. */
const TOOL = /\btools?\b/i;

/** The words opening the registration dialog (#737): the list's, and each type's on a kind's page. */
const OPENER_WORDS = new Set([registrationHeading(null), ...ASSET_TYPE_VALUES.map((level1) => registrationHeading({ level1 }))]);

/**
 * Whether a string says `tool` anywhere but in the axis's own name, which is taken out first,
 * and in an opener's words, said whole.
 */
const saysTool = (text) => !OPENER_WORDS.has(String(text)) && TOOL.test(String(text).split(ASSET_LIST_COPY.heading).join(""));

/** The strings saying `create` that `STILL_CREATE` does not name. */
const unnamedCreate = (strings) => strings.filter((s) => CREATE.test(s.text) && !STILL_CREATE.has(s.text));

/** The entries of `STILL_CREATE` that no rendered string says. */
const staleEntries = (rendered) => [...STILL_CREATE.keys()].filter((text) => !rendered.has(text));

/**
 * The assets axis's screens, typed out — what this file covers, pinned by value. The labels'
 * screen left the list in #457; its words are the dialog's, which the two pages that open
 * it render, so they are covered through those. The address a label prints left it in
 * #478; it draws nothing, so it says nothing. The catalog joined it in #527.
 */
const ROUTES = [
    "/asset-categories",
    "/asset-categories/[categoryRecordId]",
    "/assets/[assetId]",
    "/asset-catalog",
];

export function run({ check, assert, log }) {
    // ── 0: a key holding another constant's key (#655) ──────────────────────
    // First, so a collector that throws on the reading fails these labels rather than hiding them.
    log("the collector reads the key a copy key's value names, where its words stand, and no other (#655):");
    const where = (route, text) => {
        const s = stringsForRoute(route).strings.find((each) => each.text === text);
        return s ? `${s.file} [${s.shape}]` : "none";
    };
    check(
        "  an address naming nothing lists its way to the list, at the line that says it",
        where("/[...address]", ASSET_COPY.goToTools),
        "lib/assetView.js [ASSET_LIST_COPY, a key holding ASSET_COPY.goToTools]"
    );
    check("  and none of the item page's words that no key of its constant holds", where("/[...address]", ASSET_COPY.notFoundHeading), "none");
    check(
        "  a key below the top level is read as far as the value names it",
        `${where("/[...address]", ASSET_CATEGORY_COPY.levelLabel.level1)} | ${where("/[...address]", ASSET_CATEGORY_COPY.levelLabel.size)}`,
        "lib/assetCategory.js [ASSET_LIST_COPY, a key holding ASSET_CATEGORY_COPY.levelLabel.level1] | none"
    );
    const chained = stringsInFile("lib/assetSerial.js", new Set(["ASSET_SERIAL_COPY"]), new Map([["ASSET_SERIAL_COPY", new Set(["cancel"])]]));
    check(
        "  a value that is itself such a key is followed to the words",
        chained.strings.map((s) => `${s.text} ${s.file}`).join(" | "),
        `${ASSET_TRANSITION_COPY.cancel} lib/assetTransition.js`
    );
    log("");

    // ── 1: the screens it covers ────────────────────────────────────────────
    log("the routes this covers are the axis's, declared and typed out:");
    check("the declared routes", [...ASSET_ROUTES].sort().join(", "), [...ROUTES].sort().join(", "));

    // ── 2: the verbs ────────────────────────────────────────────────────────
    log("");
    log("no string an asset screen renders says register, and every one saying create is named:");
    let total = 0;
    const rendered = new Set();
    for (const route of ROUTES) {
        const { strings, errors } = stringsForRoute(route);
        check(`  ${route} parses`, errors.length, 0);
        assert(`  ${route} renders strings (${strings.length})`, strings.length > 0);
        total += strings.length;
        strings.forEach((s) => rendered.add(s.text));
        const said = strings.filter((s) => REGISTER.test(s.text));
        const where = said.map((s) => `${s.file}:${s.line} ${JSON.stringify(s.text)}`).join("; ");
        check(`  ${route} says it nowhere${said.length ? ` (${where})` : ""}`, said.length, 0);
        // What it says unnamed is the value, so a failure names the string and the label stays one.
        check(
            `  ${route} says create only where the list names it`,
            unnamedCreate(strings)
                .map((s) => `${s.file}:${s.line} ${JSON.stringify(s.text)}`)
                .join("; "),
            ""
        );
    }
    check("  and every string the list names is one an asset screen still renders", staleEntries(rendered).join(" | "), "");

    // ── 2b: a one-line notice ends without a period (#667) ──────────────────
    log("");
    log("every one-sentence string an asset screen renders with a period is one the design writes so (#667):");
    for (const route of ROUTES) {
        check(
            `  ${route} ends a one-line notice bare`,
            unnamedPeriod(stringsForRoute(route).strings)
                .map((s) => `${s.file}:${s.line} ${JSON.stringify(s.text)}`)
                .join("; "),
            ""
        );
    }
    check("  and every sentence the list names is one an asset screen still renders", [...STILL_PERIOD.keys()].filter((text) => !rendered.has(text)).join(" | "), "");

    // ── 3: the noun ─────────────────────────────────────────────────────────
    log("");
    log("no string an asset screen renders says tool, the axis's own name and an opener's aside (#519, #737):");
    for (const route of ROUTES) {
        const said = stringsForRoute(route).strings.filter((s) => saysTool(s.text));
        check(
            `  ${route} says it nowhere`,
            said.map((s) => `${s.file}:${s.line} ${JSON.stringify(s.text)}`).join("; "),
            ""
        );
    }
    assert(
        "  and the axis's name, which every screen renders, is what was taken out",
        [...rendered].some((text) => TOOL.test(text)) && [...rendered].every((text) => !saysTool(text))
    );

    // ── anti-vacuity ───────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — this check is seen to be able to fail:");
    // The matcher, on the strings the screens said until this issue and on the design's.
    for (const planted of [
        "Register tool items",
        "Registering again writes them under the same tool.",
        "These were written, but their registration was not recorded",
        "is a tool nobody has registered yet.",
    ])
        assert(`  the matcher catches ${JSON.stringify(planted)}`, REGISTER.test(planted));
    for (const passed of ["Add items", "Add 5 items", "Adding…", "Add 2 more", "Created"])
        assert(`  and passes ${JSON.stringify(passed)}`, !REGISTER.test(passed));
    // The second matcher and the list, on what the screens said for the act until #485 — each
    // caught and named nowhere, so each would fail above — and on its words now. The working
    // word carries the act's noun since #527, which names a category's bare `Creating…`.
    for (const planted of ["Create tools", "Creating tools…", "tools created", "couldn't be created.", "Create the rest"])
        assert(`  the create matcher catches ${JSON.stringify(planted)}, which the list does not name`, CREATE.test(planted) && !STILL_CREATE.has(planted));
    for (const passed of ["Add items", "Add 1 item", "Adding…", "tools added", "couldn't be added.", "Add 2 more"])
        assert(`  and the create matcher passes ${JSON.stringify(passed)}`, !CREATE.test(passed));
    // The two readers above, on a planted screen and a planted rendering: a string the list
    // does not name is reported and one it names is not, and an entry nothing renders is.
    check(
        "  a planted screen's unnamed create is reported, and a named one is not",
        unnamedCreate([{ text: "Create tools" }, { text: "1 item has no creation date" }])
            .map((s) => s.text)
            .join(" | "),
        "Create tools"
    );
    check(
        "  and every entry but the one a planted rendering says is reported stale",
        staleEntries(new Set(["1 item has no creation date"])).length,
        STILL_CREATE.size - 1
    );
    // The one-sentence reader (#667), on the notices this issue made bare and on the shapes it passes.
    check(
        "  a one-line notice with its period is reported, and a named sentence, two, bare or working is not",
        unnamedPeriod(["This item is retired.", "Choose a job.", "Keep scale at 100%.", "Couldn't load the labels. Try again.", "This item is retired", "Exporting…"].map((text) => ({ text })))
            .map((s) => s.text)
            .join(" | "),
        "This item is retired. | Choose a job."
    );
    // The collector reaches the constant that says the verb most: "nothing says it" is
    // also what a collector reading nothing reports. The registration has no route of
    // its own since #456, so its words are the list's, reached through the dialog the
    // list imports. The submit is a builder since #469, naming its count, and the collector
    // reads the words it is built of: the act alone, and the act with one. The way back from
    // the dialog's second step is a word only the dialog says on that route — `Change` from #507,
    // `Back` since #520 — which is what shows the collector reached the dialog and not only the
    // opener's word.
    const list = stringsForRoute("/asset-categories").strings.map((s) => s.text);
    assert(
        "  the collector reaches the registration dialog's own words from the list",
        list.includes(ASSET_REGISTRATION_COPY.heading) &&
            list.includes(ASSET_REGISTRATION_COPY.submit(null)) &&
            list.includes(ASSET_REGISTRATION_COPY.submit(1)) &&
            list.includes(ASSET_REGISTRATION_COPY.working) &&
            list.includes(ASSET_REGISTRATION_COPY.back)
    );
    // The noun's matcher, on what the screens said until #519 and on what they say now — the
    // axis's name, in a sentence and alone, and an opener's words, passing.
    for (const planted of ["Add 1 tool", "Add 3 tools", "Tool ID", "Retire this tool", "No tools yet", "Tool not found", "QR label for this tool"])
        assert(`  the noun matcher catches ${JSON.stringify(planted)}`, saysTool(planted));
    for (const passed of ["Add 1 item", "Item ID", "Retire this item", ASSET_LIST_COPY.heading, ASSET_COPY.goToTools, "Toolbox", "Add equipment & tools", "Add tools"])
        assert(`  and passes ${JSON.stringify(passed)}`, !saysTool(passed));
    assert("  but catches the word beside the axis's name", saysTool(`${ASSET_LIST_COPY.heading} tools`));
    assert("  and beside an opener's words, which pass only whole (#737)", saysTool(`${registrationHeading(null)} here`) && saysTool(`${registrationHeading({ level1: "Tool" })} now`));
    const landing = stringsForRoute("/asset-categories/[categoryRecordId]").strings.map((s) => s.text);
    assert("  and the pieces of a builder on the page a registration lands on", landing.some((t) => t.includes("couldn't be added")));
    assert("  and every opener's words on a kind's page, so each word excused is one a screen says (#737)", [...OPENER_WORDS].every((words) => landing.includes(words)));
    assert(`  ${total} strings read across ${ROUTES.length} screens`, total > 100);
}

if (isMain(import.meta.url)) standalone(title, run);
