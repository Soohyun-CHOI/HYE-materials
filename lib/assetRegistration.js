// Registering assets (#338) — the pure half of the assets track's first write
// dialog: how many assets one submission may create, whether the person in front of
// it may use it, what the dialog opens at and what it submits (#456), what a
// registration's landing carries (#449) and which of it is told first (#459), and every
// word a registration says. **The first line listed which jobs the person registering may
// file against, which went to lib/assetJob.js in #363** — the paragraph at the foot of this
// header says so and the list did not. **It also listed what makes two typed names one
// tool and which tools a typed name suggests, which went with the typed name in #507**: a
// registration picks a kind from the catalog, and lib/assetCategory.js is the walk it picks
// through.
//
// ASKED BY THE ACTION AND BY THE DIALOG. That is lib/prItemMerge.js's shape and it is the
// reason this module exists rather than the rule living in the action: what a submission
// may be is `readRegistration`, which refuses it in the dialog before anything is sent and
// in the action again, one function for both (#456). Until #507 the dialog also previewed
// whether a typed name was a tool the company had, on the same key the write found it by;
// nothing is typed now, so there is nothing to preview.
//
// PURE AND OFFLINE-SAFE. It imports `./assetJob.js` and, since #449, `./assetRoutes.js`, each
// with the extension spelled out, which is the lib/materialPriceView.js precedent (#19): the
// offline tier runs under plain `node` with no loader. It imported #18's naming rule, in
// `./typedText.js` since #184, for the typed name's key until #507. Nothing here reaches lib/airtable/, so the dialog and the
// offer a registration lands with can import it — an import is an execution, and a
// credentialed module in a "use client" file is a browser crash rather than a lint error.
//
// IT MAY NOT IMPORT `./assetListView.js`, AND THE REASON IS A CYCLE THAT WOULD FAIL IN
// ONE LOAD ORDER ONLY. That module imports `./assetLabelPage.js`, which reads
// `MAX_ASSETS_PER_REGISTRATION` from this one at its top level — so a bundle
// that loaded this module before the other two, as the dialog's does, would evaluate
// that line before the ceiling exists and throw, while every other order would pass.
// A tool's count, which the preview said under a typed name until #507, was handed in by
// the dialog for that reason (#456). The page a registration lands on was asked of that
// module's `pageHolding` by the action for the same reason, until #463 made it the
// first page.
//
// EVERY STRING A REGISTRATION RENDERS IS IN `ASSET_REGISTRATION_COPY` AND NONE IS IN
// JSX — in the dialog, and on the category's own page, where a registration lands since
// #449 and which opens the dialog since #451. A word written into a component is
// invisible to the vocabulary checks and to scripts/screen-strings.mjs, so a screen with
// copy in its markup cannot be swept. Putting them here also makes them Design's to
// reword in one place, which is the whole arrangement docs/briefs/_shared.md opens by
// describing.
//
// THE NAME WAS NARROWER THAN THE CONTENTS FROM #362 TO #363, AND IS NOT ANY
// MORE. `assignedJobsFor` and the two picker words were never about registering
// anything — they are the assets axis's rule for which job an actor may file an
// event against — so #362 recorded the divergence and wrote down the condition
// for moving them: a third caller. #363's retirement was the third, and they
// are `lib/assetJob.js` now. What stayed is `canRegisterAssets`, whose name
// and screen really are this one's: it is the three openers asking whether this
// person may use the dialog, and it reads the moved function to answer.
//
// THE SCREEN SAYS `add` AND THIS MODULE SAYS `register`, AND THAT IS A RECORDED
// DIVERGENCE RATHER THAN A SWEEP LEFT HALF DONE (#455, #485). Putting assets into stock
// is `add` on the screen since #485, where it was the design's `create` from #455; the
// identifiers keep `register`, the code's word for one act across its tables — three
// until #507 took the `Tools` row out of it, two since — which has not moved while the
// screen's word moved twice — and `create` is also the prefix every single-table writer in
// lib/airtable/ carries, two of which this act calls. `create` stays below only where it
// names something else: the creation date, the moment the log's `Created` row records.
// `Creates a new tool`, which said a typed name coined a `Tools` row, went with the typed
// name (#507). docs/notes/naming.md holds the row, and `offline/asset-screen-words.mjs`
// holds that no string an asset screen renders says `register` and names each one that
// still says `create`, which is what keeps either word from reaching a screen through
// the next string written beside it. The design's noun is the same kind of change: an
// `Assets` row is an `item` in these sentences since #519, a `tool` from #455, and never a
// `tool item`.
//
// THE TYPED NAME WENT IN #507, AND WITH IT THE KEY, THE SUGGESTIONS AND THE PREVIEW. A
// name typed on this dialog was the tool's identity from #338, found or created as the
// registration was written; the office keeps a catalog of kinds now (lib/assetCategory.js),
// so a registration picks a row of it and the write finds nothing and creates no kind.
// `toolNameKey`, `matchExistingTool` and `suggestTools` went with it, and what the search
// lists is the catalog's names (`searchCatalogNames`) — five under the field until #520,
// every one in the dialog's body since.

import { ASSET_JOB_COPY, assignedJobsFor } from "./assetJob.js";
import { CLOSED_JOB_COPY, closedJobRefusal, offeredJobs } from "./closedJob.js";
import { readAssetIds } from "./assetRoutes.js";

/**
 * The most assets one submission may create.
 *
 * DERIVED FROM ONE INVOCATION'S BUDGET, WHICH SINCE #470 NO LONGER BINDS IT. A
 * registration cost three Airtable operations per asset until then — the asset's
 * own create, plus the parent find and the create `createAssetLogEntry` made
 * for its `Created` row — and Airtable admits five requests a second, so a hundred
 * assets was on the order of a minute against a Vercel function's 300-second
 * ceiling (measured at 12, docs/notes/tools.md). Both writes go ten to a request
 * now, and a hundred is 24 operations. **What holds it at 100 is what says it**: the
 * dialog (`Up to 100`, `Max 100 at a time`) and `MAX_LABELS_PER_REQUEST`, which is
 * this number so the largest registration prints in one press. Moving it is a change
 * to both, and #470 changed no screen.
 *
 * IT IS A CEILING ON ONE SUBMISSION AND NOT ON A CATEGORY. Registering more than
 * this many of one kind is repeating the dialog, which lands the rest under the
 * same category — picking the same kind again is what makes that the ordinary case
 * rather than a workaround, as finding it by its typed name did until #507, and the
 * refusal's `at a time` says so.
 */
export const MAX_ASSETS_PER_REGISTRATION = 100;

/**
 * How many assets a submitted quantity asks for, or the refusal.
 *
 * ONE FUNCTION FOR BOTH, so no call site can read the count without having
 * consulted the refusal. The shape is `lib/uploadLimit.js:uploadLimitRefusal`'s
 * with the parsed value carried along, because the parse and the bound are the
 * same judgment: a value that will not parse has no count to check.
 *
 * TWO REFUSALS AND NOT THREE SINCE #456, WHICH ARE THE DESIGN'S. Nothing typed, a
 * value that is not a whole number and one under 1 are one refusal, naming the range;
 * a whole number past the ceiling is the other, naming only the ceiling, because that
 * reader counted right and asked for too many at once.
 *
 * The dialog's own field keeps digits and nothing else, and this exists because a
 * Server Action is directly callable — the control constrains a person, not a
 * caller.
 */
export function readQuantity(raw) {
    const text = String(raw ?? "").trim();
    if (!/^\d+$/.test(text) || Number(text) < 1) {
        return { count: null, refusal: ASSET_REGISTRATION_COPY.quantityInvalid(MAX_ASSETS_PER_REGISTRATION) };
    }
    const count = Number(text);
    if (count > MAX_ASSETS_PER_REGISTRATION) {
        return { count: null, refusal: ASSET_REGISTRATION_COPY.quantityTooMany(MAX_ASSETS_PER_REGISTRATION) };
    }
    return { count, refusal: null };
}

/**
 * Whether this site manager may register: they need a job to register onto. The three
 * openers — the list's, a category's page's and the offer's — are drawn under
 * `lib/assetListView.js:listRecording`'s `adds`, which asks this on all jobs and `recordsOn`
 * on one, whose job is then among their assignments: so a site manager it refuses is drawn
 * no opener anywhere, and no sentence says why (#610), where a category's page drew its two
 * disabled with the reason before them from #456 to #610 and the list drew none. The action
 * still refuses such a reader in `noJob`'s words, for a caller with no screen or a dialog left
 * open as their last job went. **Whether there
 * is an opener at all is asked first, of `isSiteManager` (#506)**: a reader who is not a site
 * manager is drawn none, whatever their jobs, so this never answers for them.
 */
export function canRegisterAssets(user, jobs) {
    return registrationJobs(user, jobs).length > 0;
}

/**
 * The jobs a registration may put new items on (#488): the reader's own assignments
 * (`assignedJobsFor`) that are open. A job whose work has ended takes no new item, since a closed
 * job is offered nowhere a job is newly chosen (`lib/closedJob.js`); its items stay on it and are
 * recorded as before. Every opener and the dialog are handed these, and `canRegisterAssets` asks
 * whether there are any.
 */
export function registrationJobs(user, jobs) {
    return assignedJobsFor(user, offeredJobs(jobs));
}

/**
 * The count the dialog opens at: the one its opener hands it, when the submit would take
 * that count, and 1 otherwise (#449, #451, #456).
 *
 * THE OFFER A REGISTRATION THAT FELL SHORT MAKES HANDS IT HOW MANY WERE NOT WRITTEN, and
 * every other opener hands it nothing — the list names no category, and a category's own page
 * knows nothing about how many were bought. It goes through `readQuantity`, so the dialog
 * never opens on a count its own submit would refuse; the offer's count is already
 * bounded by `readRegistrationAccount`, so what this guards is a caller, not a reader.
 * **It read an address until #456** — `readRegistrationPrefill`, off `/tools/new`'s
 * query — and the address went with the route: each opener hands the dialog what the
 * address carried, and nothing is written to the address at all.
 */
export function openingCount(quantity) {
    return readQuantity(quantity == null ? "" : String(quantity)).count ?? 1;
}

/**
 * What a registration submits, read or refused (#456) — in the dialog before anything is
 * sent, and in the action again, because a Server Action is directly callable.
 *
 * `assigned` are the reader's own assignments, `assignedJobsFor`'s answer, and the open ones among
 * them are what may be chosen (#488): none open refuses the whole registration, and otherwise the
 * submitted job has to be one of them. One of the reader's own that has closed since the dialog was
 * drawn is refused under the field with `lib/closedJob.js`'s sentence and `stale`, so the action
 * draws the page again (#378) and the choice no longer offers it — the dialog is handed the open
 * ones alone, so its own reading never meets one. `catalog` is the
 * rows a registration may pick (`lib/assetCategory.js:readCatalog`'s `offered`), and the
 * submitted category has to be one of them. Every refusal about one field is keyed by that
 * field's name, so the dialog says each under the field it is about (0l): a size, a count, a
 * job — all of them at once, as the design draws them, rather than the first that fails.
 *
 * THE JOB IS NEVER TAKEN FROM THE FORM'S WORD FOR IT. What arrives is a Job record id,
 * and it is admitted only if it is one of `jobs` — so a forged submission cannot file a
 * asset against a site the actor is not on. None chosen and one not theirs are two
 * refusals, because the first reader has not chosen yet and the second chose wrongly.
 *
 * NOR IS THE KIND, AND A KIND THE CATALOG NO LONGER OFFERS IS THE WHOLE REGISTRATION'S
 * REFUSAL (#507). What arrives is an `Asset Categories` record id, the row the dialog's two steps
 * narrowed to. None is a row not yet made — a choice of the second step still to make,
 * which the dialog says on that choice's line (`detailRefusals`) and never sends, so this
 * refusal, keyed by the field that carries the row and said under no field, answers a
 * caller with no dialog. One the catalog does not offer — a row the office has since
 * emptied, repeated or discontinued (#527), or an id no dialog sent — is said above the actions rather than
 * under a field, since no field the reader can see holds it, and `stale` tells the action
 * the page is out of date (#378).
 */
export function readRegistration({ categoryRecordId, quantity, jobId } = {}, assigned = [], catalog = []) {
    const jobs = offeredJobs(assigned);
    if (jobs.length === 0) return { error: ASSET_REGISTRATION_COPY.noJob };

    const picked = typeof categoryRecordId === "string" ? categoryRecordId : "";
    const category = catalog.find((candidate) => candidate.id === picked) ?? null;
    if (picked && !category) return { error: ASSET_REGISTRATION_COPY.itemGone, stale: true };

    const fields = {};
    if (!picked) fields.categoryRecordId = ASSET_REGISTRATION_COPY.levelNoneChosen.level3;

    const { count, refusal } = readQuantity(quantity);
    if (refusal) fields.quantity = refusal;

    const chosen = typeof jobId === "string" ? jobId : "";
    const job = jobs.find((candidate) => candidate.id === chosen) ?? null;
    const closed = job || !chosen ? null : closedJobRefusal(assigned.find((candidate) => candidate.id === chosen), [], CLOSED_JOB_COPY.assetRefusal);
    if (!chosen) fields.jobId = ASSET_REGISTRATION_COPY.jobNoneChosen;
    else if (closed) fields.jobId = closed;
    else if (!job) fields.jobId = ASSET_REGISTRATION_COPY.jobNotYours;

    if (Object.keys(fields).length > 0) return closed ? { fields, stale: true } : { fields };
    return { registration: { category, count, job } };
}

/**
 * The second step's refusals (#514, #520): each choice it draws that holds no value yet, keyed by
 * the choice and said at the end of its label's line — `Choose a size` — all of them at once,
 * as every field's refusal is (0l). `levels` is `lib/assetCategory.js:walkDetails`' answer. A
 * choice of one option holds it from the start and is never refused; one offering `None` or
 * `Not specified` beside others starts with nothing and is refused like any other until the
 * reader picks (#517). The model is not drawn until the size is settled, so a press with no size
 * says the size's refusal alone, as 1b does.
 */
export function detailRefusals(levels = []) {
    return Object.fromEntries(
        levels.filter(({ asked, value }) => asked && value === null).map(({ level }) => [level, ASSET_REGISTRATION_COPY.levelNoneChosen[level]])
    );
}

/**
 * What a name the first step lists leads to, at the end of its row (1b, #520): `18 sizes` where
 * the second step will ask among more than one size, or else `3 models` where it will ask among
 * more than one maker and part number, and nothing where it asks neither — 1b's rule, the
 * sizes first since the second step asks the size first. `sizes` and `models` are
 * `lib/assetCategory.js:searchCatalogNames`' counts.
 */
export function nameOffers({ sizes = 0, models = 0 } = {}) {
    if (sizes > 1) return ASSET_REGISTRATION_COPY.sizesOffered(sizes);
    if (models > 1) return ASSET_REGISTRATION_COPY.modelsOffered(models);
    return "";
}

/**
 * Where the first step's search looked, as its sentence says it when nothing it lists holds what
 * is typed (1b, #520): the category chosen, or else the type chosen in lower case — `in tool` —
 * or else any category. Each is handed as its filter says it.
 */
export function searchedIn({ level1 = "", level2 = "" } = {}) {
    return level2 || (level1 ? level1.toLowerCase() : ASSET_REGISTRATION_COPY.anyCategory);
}

/**
 * A registration's account, off the address of the category's page it landed on (#449).
 *
 * WHAT THE LANDING CANNOT SHOW, AND NONE OF IT IS A CONFIRMATION. The selection it
 * arrives with is what was written, and that arrival is the whole confirmation (#321).
 * These are the things it cannot show: `unwritten`, how many were asked for and not
 * written; `asked`, how many were asked for at all, which the fork's first sentence
 * needs beside it (#455); and `unlogged`, which of the assets it wrote have no
 * first log row. `/invoices/[invoiceId]?paired=` is the same shape one axis over — an
 * account of how a record came to be that the record does not hold.
 *
 * `asked` RIDES WITH `unwritten` AND IS NOT READ FROM THE SELECTION, although the
 * landing's selection is exactly what was written. The page never reads `id` — the
 * list rewrites it without a render (`AssetList.js`), and a page reading it would
 * describe an address the reader has since changed — so the figure the fork's sentence,
 * `The other 3 were added…`, needs arrives as a fact of the registration, which is what it
 * is: how many were asked for does not move when a box is pressed.
 *
 * A VALUE, NEVER A SENTENCE, AND ONE IT CANNOT HAVE SAYS NOTHING. A shortfall is
 * `1 ≤ unwritten < asked ≤ the ceiling`: at least one was not written, at least one was
 * — a registration that wrote none never lands, because the dialog refuses instead — and
 * no submission asks for more than one may write. Anything else — a pair that breaks
 * that, a fraction, a word, a repeated key, either one missing — reads as no shortfall,
 * and the offer is absent. `unlogged` is read the way the selection is, canonical and
 * each once. **None of it is checked against the base**, so a hand-edited address can
 * name an asset that does have a history; that is `paired`'s standing property too,
 * and no address this app writes does it.
 */
export function readRegistrationAccount({ asked, unwritten, unlogged } = {}) {
    const whole = (raw) => {
        const text = typeof raw === "string" ? raw.trim() : "";
        return /^\d+$/.test(text) ? Number(text) : 0;
    };
    const askedCount = whole(asked);
    const unwrittenCount = whole(unwritten);
    const shortfall =
        unwrittenCount >= 1 && unwrittenCount < askedCount && askedCount <= MAX_ASSETS_PER_REGISTRATION;
    return {
        asked: shortfall ? askedCount : 0,
        unwritten: shortfall ? unwrittenCount : 0,
        unlogged: readAssetIds(unlogged),
    };
}

/**
 * Which part of a landing's account is told now — `"unlogged"`, `"shortfall"` or null
 * (#459). Each part is a dialog over the category's page, and a dialog is one at a time.
 *
 * THE NOTICE FIRST, AND THE REASON IS WHERE THE FORK'S ANSWER CAN GO. The design draws
 * each part as a dialog and never the two together. `Add 2 more` can end on another
 * landing, and a landing carries its own registration's account and no other, so a notice
 * waiting behind the fork would be dropped unseen; the notice's one answer stays on this
 * page. So the part that cannot leave is told before the one that can.
 *
 * WHAT THERE IS COMES FROM THE PAGE'S READING, AND WHAT IS STILL UNANSWERED FROM THE
 * ADDRESS AS IT STANDS. `account` is `readRegistrationAccount`'s, off the address the page
 * rendered for; `address` is the address now, which each answer edits by deleting its own
 * keys and no others. So a part is told while the page found it and its key is still
 * there: `Got it` takes `unlogged` out and the fork follows, `Not now` takes `unwritten`
 * with `asked`, and a reload between them opens whichever is left. The two readings can
 * differ by an answer and by nothing else, since nothing but an answer edits the address
 * while a modal dialog leaves the page behind it inert.
 */
export function accountToTell({ unwritten, unlogged }, address) {
    if (unlogged.length > 0 && address.has("unlogged")) return "unlogged";
    if (unwritten > 0 && address.has("unwritten")) return "shortfall";
    return null;
}

/**
 * The key a dialog's send leaves in the tab's own storage, which a landing takes once (#617).
 */
export const REGISTRATION_SENT_KEY = "hye:items-sent";

/** How long a send waits for its landing before the landing no longer counts as its own. */
const REGISTRATION_SENT_FRESH_MS = 60_000;

/**
 * Whether a landing says what a registration added, and how many: the count when everything
 * asked for was written and given a history, a send from this tab is waiting and fresh, and the
 * landing selects what it wrote; `0` otherwise (#617).
 *
 * A TOAST THAT GOES BY ITSELF, AND NEVER OFF THE ADDRESS. Tools 57 draws 1c's `All written` as
 * `5 items added` for a moment over the selection bar, with no action. #321 keeps a confirmation
 * off the address, since a parameter outlives the sentence and shows a stranger an act they did
 * not take; so the landing's address stays the plain selection #449 made it, and what says a send
 * came first is a mark the dialog leaves in the tab's own storage as it sends, which the landing
 * takes away as it reads it. A reload, a copied link and another tab find none. A landing that
 * fell short tells its account in a dialog instead (`accountToTell`), and takes the mark too.
 */
export function addedToTell({ sentAt, now, selected, unwritten, unlogged }) {
    const fresh = Number.isFinite(sentAt) && now - sentAt >= 0 && now - sentAt <= REGISTRATION_SENT_FRESH_MS;
    return fresh && unwritten === 0 && unlogged.length === 0 && selected > 0 ? selected : 0;
}

/**
 * What a registration is called where it is opened (#737): the words on the control that opens
 * it and the dialog's title, one answer for both, from the kind it is opened on — `null` from the
 * list, which opens it on none. The type is the kind's `Level 1`, `Equipment` or `Tool`, read off
 * the row the page already read, so it costs nothing.
 *
 * ONE ANSWER BECAUSE ONE COMPONENT ASKS IT FOR BOTH. `RegistrationDialog` draws its opener and
 * `RegistrationForm` its title, each from the `category` its page hands it — the shortfall's form
 * among them — so no page hands either the words, and the two cannot name different things.
 *
 * A KIND WITH NO TYPE THE CATALOG OFFERS IS SAID AS THE LIST SAYS IT. No page draws an opener on
 * one (`lib/assetListView.js:listRecording` asks `readCatalog`), so this is the answer nothing
 * meets, and it names both types rather than throwing in a page a reader is on. Asked with
 * `Object.hasOwn`, so a value that names an object's own property — `constructor` — is no type.
 *
 * THE TYPE STAYS INFORMATION (`lib/assetCategory.js`): it changes the words, and nothing a
 * registration or an asset does.
 */
export function registrationHeading(category = null) {
    const type = category?.level1;
    const byType = ASSET_REGISTRATION_COPY.typeHeading;
    return typeof type === "string" && Object.hasOwn(byType, type) ? byType[type] : ASSET_REGISTRATION_COPY.heading;
}

/**
 * Every word a registration says — in the dialog, and on the category's page it lands on.
 *
 * WHAT IT WROTE IS SAID BY WHERE IT LANDS, AND NOT HERE (#449). The form used to state
 * an account naming every minted id, because nowhere else held those ids together; a
 * registration lands on its category's page with them selected now, which names each one,
 * survives a reload and is one press from their labels. So the words below say only
 * what that landing cannot: that fewer were written than asked for, which of what was
 * written has no history, and — in the dialog — that nothing was. They live here rather
 * than in `ASSET_LIST_COPY` because they are about a registration wherever they are
 * drawn, the way that page's print control says the labels' dialog's word — which is
 * also why the controls on that page that open the dialog say words from here.
 *
 * THE DESIGN'S WORDS SINCE #455, THE DIALOG'S OWN SINCE #456, AND `add` FOR THE ACT
 * SINCE #485. #455 took `create` for the act and `tool` for what one makes, so a string
 * that said `tool items` and `register` said `tools` and `create`; and a sentence that met
 * the tool and its tools at once was restructured so one word never names both in it.
 * #456 drew the form as the design's dialog (1j) and took what the dialog says with it —
 * the line under its title, the field's label, placeholder and help, the preview, each
 * field's refusal and the one about the whole dialog. #485 made the act `add` in every
 * string here that names it — the openers and the title, the commitment and its working
 * word, the refusal when nothing was written, and the fork's title, sentence and answer —
 * and left the two that name something else (the header has them). The keys still say
 * `register`, which is the header's divergence.
 *
 * #507 TOOK THE TYPED NAME'S WORDS AND GAVE THE DIALOG TWO STEPS. The name's label,
 * placeholder, help, preview and refusal went with the field; the catalog's own words — the
 * levels, and since #520 the search's clear and the filters', which the category
 * list's band says too — are `ASSET_CATEGORY_COPY`'s, since the two lists and the two pages that
 * head a kind say them too; and what is the dialog's alone is here: the refusals a pick can
 * earn, the way back to the first step, the search's label since #547, what the search says of
 * a name and of nothing found, and the one about a kind the catalog no longer offers. #514 made
 * the levels six, and the refusals one per level the dialog asks, keyed by the level; #520 made
 * the second step's two choices, the size and the model.
 */
export const ASSET_REGISTRATION_COPY = {
    // THE WORDS FOR OPENING THE DIALOG NAME WHAT IT ADDS (#737), on every opener that begins a
    // registration and as the dialog's title, so an opener and what it opens cannot drift apart
    // (#338) — `registrationHeading` picks between them. Opened on no kind, from the list (1a, 1a2,
    // 1a3) and in its dialog (1b), both types; opened on a kind (1c, 1d, 1d2, 1e), the kind's type,
    // keyed by `Level 1`'s value. `Add items` from #519 until #737, which said nothing of what a
    // row of the list is; `Add tools` from #485, and the design's `New tools` from #455. The
    // commitment's count and the empty lists' sentences still say `item` (`submit`, below).
    heading: "Add equipment & tools",
    typeHeading: { Equipment: "Add equipment", Tool: "Add tools" },
    // THE FIRST STEP HAS NO LINE UNDER THE TITLE (1b, #520), where `Each one gets its own ID
    // and label.` stood from #507. On the second step the line is the name the first picked,
    // and opened on a kind — from its page, or from the offer after a registration that fell
    // short — the kind's name, with nothing picked.

    // THE WAY BACK FROM THE SECOND STEP TO THE FIRST (1b, #520): a ghost at the left of the
    // actions. From #507 it was `Change`, the sign-in steps' word, on the line under the title.
    back: "Back",
    // THE FIRST STEP'S SEARCH NAMES WHAT A SITE KNOWS AN ITEM BY (#547), its label and its
    // placeholder: the search finds a name by its type, its category and its size as well
    // (`lib/assetCategory.js:searchCatalogNames`), and the chips beside it name the first two.
    // Without `Search by`, which left it 207 wide in a field `Equipment` chosen narrows to 181,
    // cut before `part #`. `Search items` from #520, the category list's band's words.
    searchLabel: "Name, maker or part #",
    // THE SEARCH'S SENTENCE WHEN NOTHING IT LISTS HOLDS WHAT IS TYPED (1b, #520): the words
    // typed, set in Ink inside a sentence at Ink 3, then where it looked (`searchedIn`).
    noneMatches: (typed, place) => ["No item matches ", { typed }, ` in ${place}.`],
    anyCategory: "any category",
    // WHAT A NAME THE SEARCH LISTS LEADS TO (1b, #520), at the end of its row, each said only
    // past one (`nameOffers`).
    sizesOffered: (n) => `${n} sizes`,
    modelsOffered: (n) => `${n} models`,
    quantityLabel: "Quantity",
    quantityHelp: (limit) => `Up to ${limit}`,
    jobLabel: "Job",
    // The picker's own words, read from lib/assetJob.js since #363 rather than spelled
    // here. The keys are unchanged, so the dialog reads them as the form did.
    jobUnchosen: ASSET_JOB_COPY.unchosen,
    // THE COMMITMENT NAMES WHAT IT WILL ADD BY ITS COUNT (#469, 1b): `Add 1 item`,
    // `Add 5 items` — `Create` until #485, and `tool` until #519. It is handed `readQuantity`'s
    // count for what the field holds — the verdict the press itself will reach — so while the
    // field holds nothing, 0 or more than one submission may write, it says the act alone, `Add items`,
    // as 1b draws it under `Max 100 at a time`, and it never names a count the press would
    // refuse. It said the act alone whatever the count until #469.
    submit: (count) => (count === null ? "Add items" : count === 1 ? "Add 1 item" : `Add ${count} items`),
    // What it says while the registration is on its way (0f Working): the act's verb in its
    // `-ing` form with an ellipsis and no count, `Adding…` since #485.
    working: "Adding…",
    cancel: "Cancel",

    // Each refusal about one field, said under that field in red (0l) — the design's
    // (1b). `Enter 1 to 100` answers nothing typed, a word and a zero alike; `Max 100 at
    // a time.` answers a count past the ceiling, and `at a time` is what says the rest
    // can follow in another registration under the same category. Those a pick earns are
    // `Choose a job`'s shape (#507), keyed by what they refuse: the size or the model still to
    // choose, at the end of its label's line in red (1b, #520) — `Choose a maker.` and
    // `Choose a part #.` went with the levels they named — and `level3`'s for a submission naming
    // no row, which no dialog sends. The search's Enter refused a name naming no one row with it
    // until #520, when Enter came to take the first result the search lists.
    levelNoneChosen: { level3: "Choose a name", size: "Choose a size", model: "Choose a model" },
    quantityInvalid: (limit) => `Enter 1 to ${limit}`,
    quantityTooMany: (limit) => `Max ${limit} at a time`,
    jobNoneChosen: ASSET_JOB_COPY.noneChosen,
    jobNotYours: ASSET_JOB_COPY.notYours,

    // THE ACTION'S REFUSAL OF A PERSON WITH NO ASSIGNMENT, since a Server Action is
    // reachable without a screen, and said in the dialog over its actions as any refusal of
    // the whole registration is — which since #610 only a dialog left open while the reader's
    // last job was taken off reaches: such a site manager is drawn no opener
    // (`canRegisterAssets`), and sign-in asks a reader with no job for one (#554) — all but the
    // office and the President, who are the only such site managers left. From #456 to #610 a
    // category's page said it before its openers, drawn disabled (0f).
    // It says what to do rather than what went wrong: there is no self-service path to a job
    // assignment, and the design's words name who assigns one. #455 sent back the design's
    // `Join a job to create tools` for naming an act nobody here can perform; this is the
    // design's answer.
    noJob: "Ask the office to assign you to a job",

    // A KIND THE CATALOG NO LONGER OFFERS (#507): the office emptied or repeated its row
    // between the page's read and the press, or no dialog sent it. Said above the actions,
    // since no field the reader sees holds it, and with the page drawn again (#378), so the
    // two steps offer what the catalog holds now. `item` since #519, the screens' word for a
    // row of the list as for each labeled one.
    itemGone: "That item isn't available any more",

    // NOTHING WAS WRITTEN, SO THE DIALOG STAYS (#449). A registration that writes no asset
    // has nothing to land on — its category's page would show no selection and nothing
    // to print — so this is the refusal about the whole dialog, above its actions, with
    // everything typed still there. The design's words (1b, `Create failed`), with the act's
    // verb since #485 and the noun since #519. The kind it picked is the catalog's either way,
    // standing with none under it as most of the catalog does (#507).
    noneWritten: "Couldn't add the items. Try again.",
    // What a landing says for a moment when everything asked for was written (1c's `All written`,
    // Tools 57, #617): the count in its figures and the item row's noun, `1 item added` alone. No
    // period since #667: the design's rule for a one-line notice, which Soo applied before the
    // files of 2026-11-17 drew it bare.
    added: (count) => (count === 1 ? "1 item added" : `${count} items added`),

    // WHAT A REGISTRATION THAT FELL SHORT SAYS WHERE IT LANDS (#449), AND IT IS A FORK
    // RATHER THAN A NOTICE: the two controls after it are its two answers. A dialog of its
    // own since #459, the design's 1c, in the act's verb since #485.
    //
    // 1c's FINAL COMPOSITION SINCE #495: how many were not added is the title, and its one
    // sentence says the rest were added and are the selection on this page. Until then the
    // title was how many of how many were added and the sentence how many were not, and the
    // half saying where the added ones are was left out, as a line repeating the selection
    // off the address (#321); it came back by decision, since the fork is the account of a
    // shortfall rather than a confirmation (#449), and the address carries both counts it
    // needs — `asked` beside `unwritten` (`readRegistrationAccount`). What was added is the
    // one less the other, at least one, so both read in the singular at one. `item` since #519.
    shortfallHeading: (unwritten) => (unwritten === 1 ? "1 item couldn't be added" : `${unwritten} items couldn't be added`),
    shortfall: (added) =>
        added === 1
            ? "The other 1 was added and is selected on this page."
            : `The other ${added} were added and are selected on this page.`,
    // THE ANSWER THAT GOES ON NAMES HOW MANY ARE LEFT (#485). It puts the fork away and
    // opens the registration dialog on the category (#459), handed the count that was not
    // written — the one the fork opens that dialog at, so the words and the dialog name one
    // number. `Add 1 more` at one, since `more` takes no plural. It said `Create the rest`
    // from #455 to #485, with no count, where `Register the other N` had carried one.
    registerOthers: (unwritten) => `Add ${unwritten} more`,
    // The answer that stops, and what the fork's close and Escape answer too (#459). It
    // ends the question the fork asks and nothing else, so the notice keeps its own answer.
    doneRegistering: "Not now",

    // The one state where an asset exists and its history does not, named where a
    // registration lands (#449). `Assets` carries no `Created At`, so the log's first
    // row is the only place the moment lives, and a row without one cannot be repaired
    // by writing a late one: its `Event At` would state a time that is not when the asset
    // was created. THE DESIGN GAVE IT A CONTROL IN #455, `Got it`, which takes the
    // notice away and repairs nothing — the difference from the fork is that nothing
    // here is a choice, not that nothing here can be dismissed. A dialog of its own since
    // #459, told before the fork's: its title, its one sentence and then `unlogged`'s ids
    // in the dialog's summary, the way the list names every asset. The sentence ends on
    // this paragraph's reason said to the reader, 1c's words; 1c opens it with how many
    // were added, which a landing with no shortfall does not carry — it has `unlogged` and
    // the selection, and the page never counts the selection (#443) — so that half is not
    // here, where the fork's came back (#495). `item` since #519.
    unloggedHeading: (n) => (n === 1 ? "1 item has no creation date" : `${n} items have no creation date`),
    unlogged: (n) =>
        n === 1
            ? "Only the creation date wasn't saved for this one, and it can't be added later."
            : `Only the creation date wasn't saved for these ${n}, and it can't be added later.`,
    gotIt: "Got it",
};
