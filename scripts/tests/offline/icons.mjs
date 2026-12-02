// Every mark drawn from one source, as the design draws it (#502).
//
// FOUR CLAIMS, AND EACH IS ONE THE ISSUE'S BODY MAKES.
//   1. ONE SOURCE: every `<svg>` under `app/` and `lib/` — as JSX or in a
//      string — is drawn by `app/components/Icon.js` or by a file `NOT_MARKS` names with the
//      reason it is no mark, and an entry whose file draws none is stale. So the next icon
//      cannot be drawn path by path where it is needed, which is how every mark the design
//      first drew came to be copied out by hand.
//   2. THE FRAME: the design's 0a Icon box — Lucide's 24 grid, `currentColor`, round caps and
//      joins, every shape stroked non-scaling at `stroke-icon`, which reads the one line
//      `app/designValues.css` declares — and a mark hidden from assistive tech that takes a
//      shape, a crop and classes and nothing that could name it.
//   3. THE SHAPES, BY VALUE: each is typed below as Lucide 1.52.0 has it, the release the
//      design draws its marks from, but `ellipsis`, whose dots the design fills (#607). A
//      table read back from the module would pass for any
//      shape it held, so a shape changes in both files in one commit — `design-values.mjs`'
//      rule for the design's figures — and so does the release.
//   4. THE CALLS: each names a shape the module has, every shape is drawn somewhere, and each
//      call is given a size — a mark given none is an `<svg>` at the browser's 300 by 150.
//      Which file draws which marks is typed below too, so a mark that goes missing from a
//      screen fails here rather than on the screen.
//   5. THE INK IS THE KIND, DECIDED IN ONE PLACE (#614): the files of 2026-11-05 give the 0a Icon
//      box a rule for a mark beside words — one that names or qualifies what follows is Ink 3,
//      one that belongs to what the reader does or is told takes its words' ink, and one that
//      marks what is current or chosen is Accent. So every call names its `kind`, a literal of
//      the three or a choice between them, and no call's classes carry a color: the module alone
//      turns a kind into an ink, through the two names `app/designValues.css` declares for it,
//      and which kind each file's marks take is typed below, so a mark moved to another kind
//      fails here.
//
// WHAT IT CANNOT SEE: whether a mark renders at the size it is given, in the ink around it — a
// `words` mark's being whatever its words stand in, which a parent's class sets —
// and with the line its stroke resolves to — a class is Tailwind's to resolve and a page a
// browser's to draw, so those are measured in a browser and written into the pull request;
// whether the shape a call names is the one the design draws at that place; and a shape
// assembled at runtime under a name no literal spells.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import { ACTIVITY_MARK } from "../../../lib/assetView.js";
import { listJsFiles, parseFile, parseSource, repoPath, toPosix, walk, REPO_ROOT } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Every mark drawn from one source, as the design draws it (#502)";

const ICON_MODULE = "app/components/Icon.js";

/**
 * Each kind of mark and the class that inks it (0a Icon box, #614): a qualifier in
 * `--color-icon-subtle`, Ink 3; a current or chosen mark in `--color-icon-selected`, Accent; and a
 * mark that takes its words' ink in no class at all, the frame stroking in `currentColor`.
 */
const KIND_INK = { qualifier: "text-icon-subtle", current: "text-icon-selected", words: "" };

/**
 * The files that draw an `<svg>` that is not a mark, each with why. A file here that stops
 * drawing one is a stale entry and fails.
 */
const NOT_MARKS = {
    "app/(assets)/StatusMark.js": "a status dot, which the design's 0a says is not an icon",
    "app/(assets)/assets/LabelsDialog.js": "a printed label's face and the symbol on it, the label's own drawing",
    "lib/assetLabelQR.js": "the QR symbol a label carries, built as a string",
    "app/prs/[prId]/SignerProgressBar.js": "the arcs of a request's send-backs, a chart and no mark",
    "app/prs/new/PRForm.js": "a materials screen's own mark, until that screen's design draws it",
};

/**
 * Every shape, element by element and in Lucide's order, as lucide-react 1.52.0 holds it: the
 * release Design moved the design's marks to on 2026-10-07, after that morning's files drew
 * Lucide as it stood from 0.416.0 to 0.532.0. `search-x` is 1k-c's mark, which Design settled.
 * `book-open` is 1a's `Catalog` (#566), which the files of 2026-10-23 draw in an earlier
 * release's shape, as they draw the note's `message-square` (#533); this is 1.52.0's. `arrow-up-down`
 * leads the sort on 1a, 1d and 1l (#540), drawn as 1.52.0 holds it. `arrow-right` stands between a
 * loan's two jobs under its Activity entry on a phone (1j, #598), as the files of 2026-11-02 draw it.
 * `ellipsis` is `More actions`' at 16, 24 and 14, and the files of 2026-11-04's afternoon fill its
 * dots to the edge Lucide's ring reaches — 1 and half the line — so its circles take `currentColor`
 * inside the one line (#607). `arrow-right-left`, `ban`, `hammer`, `log-in`, `log-out` and `undo-2` are
 * the Activity's marks with `check` and `wrench` (Invoices 0o.56, #670), as the files of 2026-11-18
 * draw them at 1.52.0.
 */
const DESIGN_SHAPES = {
    "arrow-right": [
        ["path", { d: "M5 12h14" }],
        ["path", { d: "m12 5 7 7-7 7" }],
    ],
    "arrow-right-left": [
        ["path", { d: "m16 3 4 4-4 4" }],
        ["path", { d: "M20 7H4" }],
        ["path", { d: "m8 21-4-4 4-4" }],
        ["path", { d: "M4 17h16" }],
    ],
    "arrow-up-down": [
        ["path", { d: "m21 16-4 4-4-4" }],
        ["path", { d: "M17 20V4" }],
        ["path", { d: "m3 8 4-4 4 4" }],
        ["path", { d: "M7 4v16" }],
    ],
    ban: [
        ["circle", { cx: "12", cy: "12", r: "10" }],
        ["path", { d: "M4.929 4.929 19.07 19.071" }],
    ],
    // An item's serial number leads its line on a phone (0a Value line, 1j; #601), Lucide's five bars.
    barcode: [
        ["path", { d: "M3 5v14" }],
        ["path", { d: "M8 5v14" }],
        ["path", { d: "M12 5v14" }],
        ["path", { d: "M17 5v14" }],
        ["path", { d: "M21 5v14" }],
    ],
    "book-open": [
        ["path", { d: "M12 5v16" }],
        ["path", { d: "M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z" }],
    ],
    check: [["path", { d: "M20 6 9 17l-5-5" }]],
    "chevron-down": [["path", { d: "m6 9 6 6 6-6" }]],
    "chevron-left": [["path", { d: "m15 18-6-6 6-6" }]],
    "chevron-right": [["path", { d: "m9 18 6-6-6-6" }]],
    "chevron-up": [["path", { d: "m18 15-6-6-6 6" }]],
    "circle-alert": [
        ["circle", { cx: "12", cy: "12", r: "10" }],
        ["line", { x1: "12", x2: "12", y1: "8", y2: "12" }],
        ["line", { x1: "12", x2: "12.01", y1: "16", y2: "16" }],
    ],
    "clipboard-list": [
        ["rect", { width: "8", height: "4", x: "8", y: "2", rx: "1", ry: "1" }],
        ["path", { d: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" }],
        ["path", { d: "M12 11h4" }],
        ["path", { d: "M12 16h4" }],
        ["path", { d: "M8 11h.01" }],
        ["path", { d: "M8 16h.01" }],
    ],
    ellipsis: [
        ["circle", { cx: "12", cy: "12", r: "1", fill: "currentColor" }],
        ["circle", { cx: "19", cy: "12", r: "1", fill: "currentColor" }],
        ["circle", { cx: "5", cy: "12", r: "1", fill: "currentColor" }],
    ],
    "file-text": [
        ["path", { d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" }],
        ["path", { d: "M14 2v5a1 1 0 0 0 1 1h5" }],
        ["path", { d: "M10 9H8" }],
        ["path", { d: "M16 13H8" }],
        ["path", { d: "M16 17H8" }],
    ],
    hammer: [
        ["path", { d: "m15 12-9.373 9.373a1 1 0 0 1-3.001-3L12 9" }],
        ["path", { d: "m18 15 4-4" }],
        ["path", { d: "m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172v-.344a2 2 0 0 0-.586-1.414l-1.657-1.657A6 6 0 0 0 12.516 3H9l1.243 1.243A6 6 0 0 1 12 8.485V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5" }],
    ],
    info: [
        ["circle", { cx: "12", cy: "12", r: "10" }],
        ["path", { d: "M12 16v-4" }],
        ["path", { d: "M12 8h.01" }],
    ],
    "log-in": [
        ["path", { d: "m10 17 5-5-5-5" }],
        ["path", { d: "M15 12H3" }],
        ["path", { d: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" }],
    ],
    "log-out": [
        ["path", { d: "m16 17 5-5-5-5" }],
        ["path", { d: "M21 12H9" }],
        ["path", { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }],
    ],
    "map-pin": [
        ["path", { d: "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" }],
        ["circle", { cx: "12", cy: "10", r: "3" }],
    ],
    // An item's note's mark (0a Note, #533), as 1.52.0 holds it — not the shape the files of
    // 2026-10-16 draw, which is Lucide's before its redraw.
    "message-square": [
        ["path", { d: "M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" }],
    ],
    minus: [["path", { d: "M5 12h14" }]],
    "panel-left": [
        ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }],
        ["path", { d: "M9 3v18" }],
    ],
    plus: [
        ["path", { d: "M5 12h14" }],
        ["path", { d: "M12 5v14" }],
    ],
    receipt: [
        ["path", { d: "M12 17V7" }],
        ["path", { d: "M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8" }],
        ["path", { d: "M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z" }],
    ],
    // 1a and 1b: the search field leads with it (#520).
    search: [
        ["path", { d: "m21 21-4.34-4.34" }],
        ["circle", { cx: "11", cy: "11", r: "8" }],
    ],
    "search-x": [
        ["path", { d: "m13.5 8.5-5 5" }],
        ["path", { d: "m8.5 8.5 5 5" }],
        ["circle", { cx: "11", cy: "11", r: "8" }],
        ["path", { d: "m21 21-4.3-4.3" }],
    ],
    tag: [
        ["path", { d: "M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" }],
        ["circle", { cx: "7.5", cy: "7.5", r: ".5", fill: "currentColor" }],
    ],
    truck: [
        ["path", { d: "M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" }],
        ["path", { d: "M15 18H9" }],
        ["path", { d: "M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" }],
        ["circle", { cx: "17", cy: "18", r: "2" }],
        ["circle", { cx: "7", cy: "18", r: "2" }],
    ],
    "undo-2": [
        ["path", { d: "M9 14 4 9l5-5" }],
        ["path", { d: "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" }],
    ],
    user: [
        ["path", { d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" }],
        ["circle", { cx: "12", cy: "7", r: "4" }],
    ],
    wrench: [
        ["path", { d: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z" }],
    ],
    x: [
        ["path", { d: "M18 6 6 18" }],
        ["path", { d: "m6 6 12 12" }],
    ],
};

/**
 * A mark a shared part draws by the name its caller hands it, and the maps those names come from
 * (#670): the Activity's circle holds an item's event's mark, `ACTIVITY_MARK`'s, and an invoice's
 * map joins it here when its Activity comes to draw one. A call naming its mark by no literal is
 * read as taking every name of its file's maps, and fails as before where its file has none.
 */
const HANDED_ON = {
    "app/components/ActivityTrail.js": Object.values(ACTIVITY_MARK),
};

/** Which marks each file draws, so a mark gone from a screen is a failure here. */
const MARKS_BY_FILE = {
    // The way to the item a search found by its id ends on 0f's chevron (1a, #541).
    "app/(assets)/asset-categories/FoundItem.js": ["chevron-right"],
    // 1d's note, a mark in its row since the files of 2026-11-04's afternoon (0n, #607).
    "app/(assets)/asset-categories/[categoryRecordId]/AssetList.js": ["message-square"],
    // The office's way to the catalog is led by a book (1a, #566).
    "app/(assets)/asset-categories/page.js": ["book-open"],
    // An item's two details (#533, #601): the desk's `Add` and the phone's two marks.
    "app/(assets)/assets/[assetId]/ItemDetails.js": ["barcode", "message-square", "plus"],
    "app/(assets)/assets/[assetId]/MoreActions.js": ["ellipsis"],
    // The foot bar's job pill went with #597; a check-out's name keeps its mark.
    "app/(assets)/assets/[assetId]/TransitionBar.js": ["user"],
    // The pin before a loan's route under its Activity entry on a phone (#598); it stood before the item's
    // job in the title block from #597 until the files of 2026-11-04 put the job on the caption's line.
    "app/(assets)/assets/[assetId]/page.js": ["arrow-right", "map-pin", "search-x", "user"],
    // An Activity entry's mark at a desk, its event's (Invoices 0o.56, #670).
    "app/components/ActivityTrail.js": ["arrow-right-left", "ban", "check", "hammer", "log-in", "log-out", "undo-2", "wrench"],
    // An address this device has not signed in with draws a person mark and no letters (Invoices 0q.9, #690).
    "app/components/Avatar.js": ["user"],
    "app/components/Breadcrumb.js": ["chevron-left"],
    "app/components/Controls.js": ["arrow-up-down", "check", "chevron-down", "circle-alert", "info", "map-pin", "minus", "plus", "search", "x"],
    "app/components/DialogFrame.js": ["check", "search", "x"],
    "app/components/ListFrame.js": ["x"],
    "app/components/ListTable.js": ["chevron-left", "chevron-right"],
    "app/components/Menu.js": ["check", "ellipsis"],
    "app/components/Rail.js": ["book-open", "clipboard-list", "file-text", "panel-left", "receipt", "tag", "truck", "wrench"],
    "app/components/RailAccount.js": ["chevron-up"],
    // 0k's failure toast leads its line with the alert mark and dismisses on a × (#566).
    "app/components/Toast.js": ["circle-alert", "x"],
    "app/login/jobs/JobsForm.js": ["check", "circle-alert", "search"],
};

/**
 * Which kind each file's marks are, call by call — the shape (or shapes) and the kind (or kinds a
 * choice gives) — as the rule of 2026-11-05 sorts them. A qualifier: a status, the value a
 * control holds (the job's pin, the sort's arrows, a set chip's chevron), a field (a search's
 * mark, the foot bar's name field, a field's chevron), a value or note line, a detail in a log
 * line, and the account's chevron and 1k-c's mark, which the files draw in Ink 3. Its words': a
 * button, a rail or path item, a message, an error, and a mark in a control of its own — a
 * checkbox's check, a clear's ×. Current: a list's check on what is chosen, and the current
 * section's icon.
 */
const KINDS_BY_FILE = {
    "app/(assets)/asset-categories/FoundItem.js": ["chevron-right:words"],
    "app/(assets)/asset-categories/[categoryRecordId]/AssetList.js": ["message-square:qualifier"],
    "app/(assets)/asset-categories/page.js": ["book-open:words"],
    // The phone's two lines lead with a qualifier, Ink 3 since the files of 2026-11-05 where they
    // drew Ink 2; the desk's `Add` is a button's plus, in its Accent.
    "app/(assets)/assets/[assetId]/ItemDetails.js": ["barcode:qualifier", "message-square:qualifier", "plus:words"],
    "app/(assets)/assets/[assetId]/MoreActions.js": ["ellipsis:words", "ellipsis:words"],
    "app/(assets)/assets/[assetId]/TransitionBar.js": ["user:qualifier"],
    "app/(assets)/assets/[assetId]/page.js": ["arrow-right:qualifier", "map-pin:qualifier", "search-x:qualifier", "user:qualifier"],
    // A qualifier at Ink 3 for an event that stays grey, and current, in Accent, for one that settles
    // something left open (0o.36, 0o.37).
    "app/components/ActivityTrail.js": ["arrow-right-left/ban/check/hammer/log-in/log-out/undo-2/wrench:current|qualifier"],
    "app/components/Avatar.js": ["user:qualifier"],
    "app/components/Breadcrumb.js": ["chevron-left:words"],
    "app/components/Controls.js": [
        "arrow-up-down:qualifier",
        "check:words",
        "chevron-down:qualifier",
        "chevron-down:qualifier",
        // `Choice`'s, in its words' ink for the breadcrumb's level until #710.
        "chevron-down:qualifier",
        "chevron-down:qualifier|words",
        "circle-alert:words",
        "info:words",
        "map-pin:qualifier",
        "minus:words",
        "minus:words",
        "plus:words",
        "search:qualifier",
        "x:words",
        "x:words",
        "x:words",
        "x:words",
        "x:words",
        "x:words",
        "x:words",
        "x:words",
    ],
    "app/components/DialogFrame.js": ["check:current", "search:qualifier", "x:words"],
    "app/components/ListFrame.js": ["x:words"],
    "app/components/ListTable.js": ["chevron-left/chevron-right:words"],
    "app/components/Menu.js": ["check:current", "check:current", "check:words", "ellipsis:words"],
    "app/components/Rail.js": ["book-open/clipboard-list/file-text/receipt/tag/truck/wrench:current|words", "panel-left:words"],
    "app/components/RailAccount.js": ["chevron-up:qualifier"],
    "app/components/Toast.js": ["circle-alert:words", "x:words"],
    "app/login/jobs/JobsForm.js": ["check:words", "circle-alert:words", "search:qualifier"],
};

/** A call as `KINDS_BY_FILE` types it: its shapes, then its kinds. */
const callKey = (call) => `${[...call.names].sort().join("/")}:${[...call.kinds].sort().join("|")}`;

const repoRelative = (abs) => toPosix(abs).slice(toPosix(REPO_ROOT).length + 1);
const jsxNameOf = (element) => (element.openingElement.name.type === "JSXIdentifier" ? element.openingElement.name.name : null);
const attributesOf = (element) => element.openingElement.attributes;

/** Every `<svg>` a parsed file draws: JSX elements, and strings or templates that write one. */
export function svgsIn(ast) {
    let count = 0;
    walk(ast, (n) => {
        if (n.type === "JSXElement" && jsxNameOf(n) === "svg") count++;
        if (n.type === "Literal" && typeof n.value === "string" && n.value.includes("<svg")) count++;
        if (n.type === "TemplateElement" && (n.value.cooked ?? n.value.raw).includes("<svg")) count++;
    });
    return count;
}

/**
 * The judgment of claim 1, pure: `drawing` maps each file to how many `<svg>` it draws. Every
 * file drawing one is the module or an entry of `notMarks`, and every entry draws one.
 */
export function judgeOneSource({ drawing, notMarks, module }) {
    const failures = [];
    for (const [file, count] of drawing) {
        if (count > 0 && file !== module && !(file in notMarks)) failures.push(`${file} draws ${count} <svg> outside ${module}`);
    }
    for (const file of Object.keys(notMarks)) {
        if (!(drawing.get(file) > 0)) failures.push(`${file} is listed as drawing no mark and draws no <svg>`);
    }
    if (!(drawing.get(module) > 0)) failures.push(`${module} draws no <svg>`);
    return failures;
}

/** A literal-valued object expression as a plain object; anything else is null. */
function plainObject(node) {
    if (node?.type !== "ObjectExpression") return null;
    const out = {};
    for (const p of node.properties) {
        if (p.type !== "Property" || p.value.type !== "Literal") return null;
        out[p.key.type === "Identifier" ? p.key.name : p.key.value] = p.value.value;
    }
    return out;
}

/** The module's `SHAPES`, read off its AST into the form `DESIGN_SHAPES` is typed in. */
export function shapesIn(ast) {
    let shapes = null;
    walk(ast, (n) => {
        if (n.type !== "VariableDeclarator" || n.id?.name !== "SHAPES" || n.init?.type !== "ObjectExpression") return;
        shapes = {};
        for (const p of n.init.properties) {
            const key = p.key.type === "Identifier" ? p.key.name : p.key.value;
            shapes[key] = p.value.elements.map((pair) => [pair.elements[0].value, plainObject(pair.elements[1])]);
        }
    });
    return shapes;
}

/** A shape as one comparable string: its elements in order, each one's attributes sorted. */
const shapeKey = (elements) => JSON.stringify(elements.map(([tag, attrs]) => [tag, Object.entries(attrs ?? {}).sort(([a], [b]) => a.localeCompare(b))]));

/** The judgment of claim 3, pure: the same names, and each name the same shape. */
export function judgeShapes({ shapes, design }) {
    const failures = [];
    for (const name of Object.keys(design)) {
        if (!(name in shapes)) failures.push(`${name} is missing from the module`);
        else if (shapeKey(shapes[name]) !== shapeKey(design[name])) failures.push(`${name} is not the design's shape`);
    }
    for (const name of Object.keys(shapes)) if (!(name in design)) failures.push(`${name} is no shape the design draws`);
    return failures;
}

/** What the frame says, read off the module's default export. */
export function frameOf(ast, source) {
    let fn = null;
    walk(ast, (n) => {
        if (n.type === "ExportDefaultDeclaration" && n.declaration?.type === "FunctionDeclaration") fn = n.declaration;
    });
    if (!fn) return null;
    const param = fn.params[0];
    const props = param?.type === "ObjectPattern" ? param.properties.map((p) => (p.type === "RestElement" ? "...rest" : p.key.name)) : [];
    // The frame is its one `<svg>`, and a shape is the one element it draws besides.
    let svg = null;
    let shape = null;
    walk(fn.body, (n) => {
        if (n.type !== "JSXElement") return;
        if (jsxNameOf(n) === "svg") svg ??= n;
        else shape ??= n;
    });
    const attrs = (element) => {
        const out = {};
        for (const a of element ? attributesOf(element) : []) {
            if (a.type === "JSXSpreadAttribute") out["..."] = source.slice(a.argument.start, a.argument.end);
            else if (a.value?.type === "Literal") out[a.name.name] = a.value.value;
            else if (a.value?.type === "JSXExpressionContainer") out[a.name.name] = source.slice(a.value.expression.start, a.value.expression.end).replace(/\s+/g, " ");
        }
        return out;
    };
    return { props, svg: attrs(svg), shape: attrs(shape) };
}

/** The class tokens a call's `className` spells, through a parameter's default where it interpolates one. */
function classTokens(expression, fn) {
    const tokens = [];
    const add = (text) => tokens.push(...String(text).split(/\s+/).filter(Boolean));
    walk(expression, (n) => {
        if (n.type === "Literal" && typeof n.value === "string") add(n.value);
        if (n.type === "TemplateElement") add(n.value.cooked ?? n.value.raw);
        if (n.type === "Identifier" && fn) {
            for (const p of fn.params[0]?.type === "ObjectPattern" ? fn.params[0].properties : []) {
                if (p.type === "Property" && p.key.name === n.name && p.value.type === "AssignmentPattern" && p.value.right.type === "Literal") add(p.value.right.value);
            }
        }
    });
    return tokens;
}

/**
 * Every `<Icon>` a parsed file draws: the names it can take — a literal, the literals of an
 * expression, and the values of an object it reads by key — whether it is given a size, its
 * crop, and any attribute besides the three the frame takes.
 */
export function iconCallsIn(ast, source) {
    const objects = new Map();
    walk(ast, (n) => {
        if (n.type === "VariableDeclarator" && n.id?.type === "Identifier" && plainObject(n.init)) objects.set(n.id.name, plainObject(n.init));
    });
    const functions = [];
    walk(ast, (n) => {
        if (/Function/.test(n.type)) functions.push(n);
    });
    const enclosing = (node) => functions.filter((f) => f.start <= node.start && node.end <= f.end).sort((a, b) => b.start - a.start)[0];
    const calls = [];
    walk(ast, (n) => {
        if (n.type !== "JSXElement" || jsxNameOf(n) !== "Icon") return;
        const call = { names: [], kinds: [], kindOpaque: false, sized: false, crop: null, extra: [], classTokens: [] };
        for (const a of attributesOf(n)) {
            if (a.type === "JSXSpreadAttribute") {
                call.extra.push("...");
                continue;
            }
            const name = a.name.name;
            const value = a.value?.type === "JSXExpressionContainer" ? a.value.expression : a.value;
            if (name === "name") {
                walk(value, (v) => {
                    if (v.type === "Literal" && typeof v.value === "string") call.names.push(v.value);
                    if (v.type === "MemberExpression" && v.object.type === "Identifier" && objects.has(v.object.name)) call.names.push(...Object.values(objects.get(v.object.name)));
                });
            } else if (name === "className") {
                const tokens = classTokens(value, enclosing(n));
                call.sized = tokens.some((t) => /^size-/.test(t) || /^h-/.test(t));
                call.classTokens = tokens;
            } else if (name === "kind") {
                // A literal, or a choice whose every leaf is one: anything else is opaque.
                const leaves = (node) =>
                    node?.type === "ConditionalExpression"
                        ? [...leaves(node.consequent), ...leaves(node.alternate)]
                        : node?.type === "LogicalExpression"
                          ? [...leaves(node.left), ...leaves(node.right)]
                          : [node];
                for (const leaf of leaves(value)) {
                    if (leaf?.type === "Literal" && typeof leaf.value === "string") call.kinds.push(leaf.value);
                    else call.kindOpaque = true;
                }
            } else if (name === "crop") call.crop = source.slice(value.start, value.end);
            else call.extra.push(name);
        }
        if (call.crop !== null) call.sized = call.classTokens?.some((t) => /^h-/.test(t)) ?? false;
        calls.push(call);
    });
    return calls;
}

/** A class that colors: a text, fill or stroke color under any variant. */
const COLORING = /(?:^|:)(?:text|fill|stroke)-/;

/**
 * The judgment of claim 5, pure: every call names a kind the module knows, as literals, and
 * carries no class that colors it.
 */
export function judgeKinds({ callsByFile, kinds }) {
    const failures = [];
    for (const [file, calls] of callsByFile) {
        for (const call of calls) {
            const label = call.names.join("/");
            if (call.kinds.length === 0 && !call.kindOpaque) failures.push(`${file} draws ${label} with no kind`);
            if (call.kindOpaque) failures.push(`${file} draws ${label} with a kind no literal spells`);
            for (const kind of call.kinds) if (!kinds.includes(kind)) failures.push(`${file} draws ${label} as "${kind}", which is no kind`);
            for (const token of call.classTokens ?? []) if (COLORING.test(token)) failures.push(`${file} colors ${label} with ${token}`);
        }
    }
    return failures;
}

/** The module's `KIND_INK`, read off its AST. */
export function kindInkIn(ast) {
    let table = null;
    walk(ast, (n) => {
        if (n.type === "VariableDeclarator" && n.id?.name === "KIND_INK") table = plainObject(n.init);
    });
    return table;
}

/** The judgment of claim 4, pure: `callsByFile` maps a file to what `iconCallsIn` read off it. */
export function judgeCalls({ callsByFile, shapeNames }) {
    const failures = [];
    const used = new Set();
    for (const [file, calls] of callsByFile) {
        for (const call of calls) {
            if (call.names.length === 0) failures.push(`${file} draws a mark whose name no literal spells`);
            for (const name of call.names) {
                used.add(name);
                if (!shapeNames.includes(name)) failures.push(`${file} draws "${name}", which is no shape`);
            }
            if (!call.sized) failures.push(`${file} draws ${call.names.join("/")} with no size`);
            for (const extra of call.extra) failures.push(`${file} gives ${call.names.join("/")} ${extra === "..." ? "a spread" : `\`${extra}\``}, which a mark does not take`);
        }
    }
    for (const name of shapeNames) if (!used.has(name)) failures.push(`"${name}" is drawn nowhere`);
    return failures;
}

export function run({ check, assert, log }) {
    const files = ["app", "lib"].flatMap((d) => listJsFiles(repoPath(d))).map(repoRelative).sort();
    const drawing = new Map();
    const callsByFile = new Map();
    for (const rel of files) {
        const { ast, source } = parseFile(rel);
        drawing.set(rel, svgsIn(ast));
        if (rel !== ICON_MODULE) {
            const calls = iconCallsIn(ast, source);
            for (const call of calls) if (call.names.length === 0 && HANDED_ON[rel]) call.names.push(...HANDED_ON[rel]);
            if (calls.length > 0) callsByFile.set(rel, calls);
        }
    }

    // ── 1: one source ────────────────────────────────────────────────────────
    log("every <svg> in the tree is the module's or no mark:");
    check("  none drawn anywhere else, and no stale entry", judgeOneSource({ drawing, notMarks: NOT_MARKS, module: ICON_MODULE }).join(" | "), "");
    check(
        "  the files that draw one",
        [...drawing].filter(([, count]) => count > 0).map(([file]) => file).join(" | "),
        [ICON_MODULE, ...Object.keys(NOT_MARKS)].sort().join(" | ")
    );

    // ── 2: the frame ─────────────────────────────────────────────────────────
    const icon = parseFile(ICON_MODULE);
    const frame = frameOf(icon.ast, icon.source);
    log("");
    log("the frame every mark is drawn in (0a Icon box):");
    check("  it takes a shape, a kind, a crop and classes, and nothing else", frame?.props.join(" "), "name kind crop className");
    check("  on Lucide's 24 grid, a crop keeping its full height", frame?.svg.viewBox, 'crop ? `${crop[0]} 0 ${crop[1]} 24` : "0 0 24 24"');
    check(
        "  in the ink around it, with round caps and joins and no fill",
        [frame?.svg.stroke, frame?.svg.strokeLinecap, frame?.svg.strokeLinejoin, frame?.svg.fill].join(" "),
        "currentColor round round none"
    );
    check("  hidden from assistive tech", frame?.svg["aria-hidden"], "true");
    check(
        "  its line the one name, a cropped mark drawing past its box at its crop's width",
        [frame?.svg.className, frame?.svg.style].join(" | "),
        '`stroke-icon ${KIND_INK[kind]} ${crop ? "overflow-visible" : ""} ${className}` | crop ? { aspectRatio: `${crop[1]} / 24` } : undefined'
    );
    check("  and every shape stroked so the line does not scale", [frame?.shape.vectorEffect, frame?.shape["..."]].join(" "), "non-scaling-stroke attributes");

    // ── 3: the shapes ────────────────────────────────────────────────────────
    const shapes = shapesIn(icon.ast) ?? {};
    log("");
    log("each shape is the design's, by value:");
    check("  the module's shapes", Object.keys(shapes).join(" "), Object.keys(DESIGN_SHAPES).join(" "));
    check("  each the design's own", judgeShapes({ shapes, design: DESIGN_SHAPES }).join(" | "), "");

    // ── 4: the calls ─────────────────────────────────────────────────────────
    log("");
    log("every mark a screen draws names a shape and is given a size:");
    check("  each a shape, each sized, nothing more, and every shape drawn", judgeCalls({ callsByFile, shapeNames: Object.keys(shapes) }).join(" | "), "");
    check(
        "  the marks each file draws",
        [...callsByFile].map(([file, calls]) => `${file}: ${[...new Set(calls.flatMap((c) => c.names))].sort().join(" ")}`).join(" | "),
        Object.entries(MARKS_BY_FILE)
            .map(([file, names]) => `${file}: ${names.join(" ")}`)
            .join(" | ")
    );
    check(
        "  the one cropped mark is 1d's chevron, the grid's 8 to 16",
        [...callsByFile].flatMap(([file, calls]) => calls.filter((c) => c.crop !== null).map((c) => `${file}: ${c.names.join("/")} ${c.crop}`)).join(" | "),
        "app/components/Breadcrumb.js: chevron-left [8, 8]"
    );

    // ── 5: the ink is the kind ───────────────────────────────────────────────
    log("");
    log("every mark names its kind and no color, and the module alone inks a kind (0a Icon box, #614):");
    check("  the module's kinds and the class each draws in", JSON.stringify(kindInkIn(icon.ast)), JSON.stringify(KIND_INK));
    check("  every call names one of them as a literal, and none colors itself", judgeKinds({ callsByFile, kinds: Object.keys(KIND_INK) }).join(" | "), "");
    check(
        "  the kinds each file's marks take",
        [...callsByFile].map(([file, calls]) => `${file}: ${calls.map(callKey).sort().join(" ")}`).join(" | "),
        Object.entries(KINDS_BY_FILE)
            .map(([file, keys]) => `${file}: ${[...keys].sort().join(" ")}`)
            .join(" | ")
    );

    // ── anti-vacuity ─────────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — this check is seen to be able to fail:");
    log(`  the walk read ${files.length} files and ${[...callsByFile.values()].flat().length} marks`);
    assert("  more than two hundred files", files.length > 200);
    const planted = (source) => parseSource(source, "<planted-icons>");
    const plantedFile = "app/planted/Screen.js";
    check(
        "  an <svg> drawn outside the module is reported",
        judgeOneSource({ drawing: new Map([[ICON_MODULE, 1], [plantedFile, svgsIn(planted("export const A = () => <svg viewBox=\"0 0 16 16\" />;\n").ast)]]), notMarks: {}, module: ICON_MODULE }).join(" | "),
        `${plantedFile} draws 1 <svg> outside ${ICON_MODULE}`
    );
    check("  and one written into a string", svgsIn(planted("export const s = `<svg viewBox=\"0 0 9 9\"></svg>`;\n").ast), 1);
    check(
        "  an entry whose file draws none is stale",
        judgeOneSource({ drawing: new Map([[ICON_MODULE, 1], [plantedFile, 0]]), notMarks: { [plantedFile]: "planted" }, module: ICON_MODULE }).join(" | "),
        `${plantedFile} is listed as drawing no mark and draws no <svg>`
    );
    check(
        "  a shape that strays from the design's is reported",
        judgeShapes({ shapes: { ...DESIGN_SHAPES, x: [["path", { d: "M4 4l8 8M12 4l-8 8" }]] }, design: DESIGN_SHAPES }).join(" | "),
        "x is not the design's shape"
    );
    check(
        "  and one the design does not draw",
        judgeShapes({ shapes: { ...DESIGN_SHAPES, star: [["path", { d: "M12 2v20" }]] }, design: DESIGN_SHAPES }).join(" | "),
        "star is no shape the design draws"
    );
    const callsOf = (source) => {
        const { ast } = planted(source);
        return new Map([[plantedFile, iconCallsIn(ast, source)]]);
    };
    const names = Object.keys(DESIGN_SHAPES);
    const allDrawn = names.map((n) => `<Icon name="${n}" className="size-icon" />`).join("");
    check(
        "  a mark naming no shape is reported",
        judgeCalls({ callsByFile: callsOf(`export const A = () => <>${allDrawn}<Icon name="chevron-dwn" className="size-icon" /></>;\n`), shapeNames: names }).join(" | "),
        `${plantedFile} draws "chevron-dwn", which is no shape`
    );
    check(
        "  and one given no size",
        judgeCalls({ callsByFile: callsOf(`export const A = () => <>${allDrawn}<Icon name="x" className="shrink-0" /></>;\n`), shapeNames: names }).join(" | "),
        `${plantedFile} draws x with no size`
    );
    check(
        "  and one given a name of its own",
        judgeCalls({ callsByFile: callsOf(`export const A = () => <>${allDrawn}<Icon name="x" aria-label="Close" className="size-icon" /></>;\n`), shapeNames: names }).join(" | "),
        `${plantedFile} gives x \`aria-label\`, which a mark does not take`
    );
    check(
        "  and a shape drawn nowhere",
        judgeCalls({ callsByFile: callsOf(`export const A = () => <>${names.filter((n) => n !== "tag").map((n) => `<Icon name="${n}" className="size-icon" />`).join("")}</>;\n`), shapeNames: names }).join(" | "),
        '"tag" is drawn nowhere'
    );
    check(
        "  a name read off an object by key counts every value it holds",
        iconCallsIn(planted('const MARKS = { a: "x", b: "check" };\nexport const A = ({ k }) => <Icon name={MARKS[k]} className="size-icon" />;\n').ast, "")
            .flatMap((c) => c.names)
            .join(" "),
        "x check"
    );
    check(
        "  and a size given through a parameter's default counts",
        iconCallsIn(planted('export function M({ size = "size-icon" }) {\n    return <Icon name="info" className={`${size} shrink-0`} />;\n}\n').ast, "")[0]?.sized,
        true
    );
    check(
        "  but a cropped mark needs a height, which a size does not stand in for",
        iconCallsIn(planted('export const A = () => <Icon name="chevron-left" crop={[8, 8]} className="size-icon" />;\n').ast, 'export const A = () => <Icon name="chevron-left" crop={[8, 8]} className="size-icon" />;\n')[0]?.sized,
        false
    );
    const kindsOf = (source) => judgeKinds({ callsByFile: callsOf(source), kinds: Object.keys(KIND_INK) }).join(" | ");
    check(
        "  a mark with no kind, one with a kind the module has none of, and one whose kind no literal spells are reported (#614)",
        kindsOf('export const A = ({ k }) => <><Icon name="x" className="size-icon" /><Icon name="check" kind="accent" className="size-icon" /><Icon name="tag" kind={k} className="size-icon" /></>;\n'),
        `${plantedFile} draws x with no kind | ${plantedFile} draws check as "accent", which is no kind | ${plantedFile} draws tag with a kind no literal spells`
    );
    check(
        "  and a mark given its color by a class, under a variant too, beside a choice of kinds that is read whole (#614)",
        kindsOf('export const A = ({ on }) => <><Icon name="map-pin" kind="qualifier" className="size-icon text-foreground-subtle" /><Icon name="check" kind={on ? "current" : "words"} className="size-icon group-hover:text-primary-hover" /></>;\n'),
        `${plantedFile} colors map-pin with text-foreground-subtle | ${plantedFile} colors check with group-hover:text-primary-hover`
    );
    check(
        "  a mark moved to another kind is a different entry (#614)",
        callKey(iconCallsIn(planted('export const A = () => <Icon name="barcode" kind="words" className="size-icon" />;\n').ast, "")[0]),
        "barcode:words"
    );
    check(
        "  and a module inking a kind with its own color is read as it is (#614)",
        JSON.stringify(kindInkIn(planted('const KIND_INK = { qualifier: "text-foreground-muted", current: "text-icon-selected", words: "" };\n').ast)),
        '{"qualifier":"text-foreground-muted","current":"text-icon-selected","words":""}'
    );
}

if (isMain(import.meta.url)) standalone(title, run);
