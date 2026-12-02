// Every URL parameter is read by the screen it lands on, and none of them confirms (#321).
//
// WHAT THIS FILE IS FOR, IN THREE SENTENCES. Nineteen actions redirected to the
// document they had just written and appended `?done=<key>`, and five screens read
// that key back to draw a green line saying what the reader had just done. #321
// removed the line on the ground that the arrival already says it — a create lands on
// the document it made, an edit on the one it changed — and the parameter with it.
// What is left is a URL that carries only what a reader can act on, and two ways for
// that to rot silently.
//
//   THE SILENT MUTANT IS A HALF-REMOVAL. Take the line off a screen and leave the
//   action appending the parameter: the URL carries something nobody reads, no check
//   fails, no screen changes, and the next reader to see `?done=updated` in an address
//   bar concludes there is a feature behind it. Assertion 1 is that mutant, and it
//   compares CODE TO CODE rather than code to a list — every parameter a redirect
//   appends has to be read by the page it lands on.
//
//   THE REVERSE MUTANT IS THE OTHER HALF. Take the parameter off the action and leave
//   the screen reading it: the condition is false forever, the screen never changes,
//   and nothing says so. `offline/job-column.mjs` names the same shape one axis over —
//   "remove the render, leave the read, and the screen is right, the budget is
//   unchanged and nothing anywhere fails". Assertion 2 is that mutant, and it needs
//   the inventory below, because a parameter written by a `<Link>` or by a magic-link
//   mail has no redirect for assertion 1 to find.
//
//   AND ASSERTION 3 IS THE ISSUE ITSELF. `done` appears nowhere: not appended, not
//   read, not as a map of sentences keyed by what just happened.
//
// FOUR SCREENS KEEP A CONFIRMATION AND THAT IS WHY THIS IS A RULE RATHER THAN A BAN.
// The line goes where the arrival answers; it stays where the arrival answers nothing,
// and there are four such places. `/invoices/new` records a direct purchase and comes
// back to an empty form (#272) — the request it raised belongs to the site and cannot
// be entered here until it is approved and its order signed, so there is no document
// to land on. The three admin create forms have no detail screen at all: `Jobs`,
// `Vendors` and `Disciplines` are reached only through the records that link them, so
// the action returns to the same empty form. Assertion 4 holds all four, and it is
// also this file's whole-file anti-vacuity: a detector reporting zero everywhere would
// report zero for these too.
//
// WHAT A PASS DOES NOT PROVE. That a screen renders — this tier reads source and never
// draws a page, so a parameter removed from the code could still be reaching a browser
// through a cached build. It also does not prove that the arrival is legible, which is
// the whole premise: that a reader landing on a document can tell the write happened
// is a judgment made in a browser, once per action, and recorded in the pull request.
//
// EXIT CODES, per `docs/notes/verification.md`: 0 all clear, 1 something failed.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { listJsFiles, parseFile, parseSource, repoPath, toPosix, walk, REPO_ROOT } from "./_ast.mjs";
import { isPageFile, routeTemplate } from "./_entrypoints.mjs";
import { isMain, standalone } from "./_harness.mjs";
// #324 — the four list bars declare their parameters rather than spelling them, so
// the read side is read off the declaration. See `readParameters`.
import { axesFor } from "../../../lib/listFilters.js";
// #520 — the category list's band declares its parameters the same way.
import { ASSET_LIST_PARAMS } from "../../../lib/assetRoutes.js";

export const title = "Every URL parameter is read by the screen it lands on, and none confirms (#321)";

/**
 * Every parameter any screen in this app may carry, and what it is for.
 *
 * WHY AN INVENTORY AT ALL, given that assertion 1 compares code to code. Because the
 * reverse direction has no second piece of code to compare against: a page that reads
 * `sp.status` is right or wrong depending on whether anything still writes `status`,
 * and the writer may be a `<Link href>`, a client mirroring its filters with
 * `router.replace`, or a link inside an email — none of which a redirect scan sees. So
 * the read side is held to a list, and the list is what says which of those it is.
 *
 * THE FOUR GROUPS ARE FOUR DIFFERENT ANSWERS TO "what happens on a reload", which is
 * the question #321 was about. A FILTER re-renders the same rows, which is correct and
 * is why it is in the URL at all. A NAVIGATION re-opens the same form on the same
 * draft or token. A SLICE re-renders the same page of the same long list. A ONE-TIME
 * ACCOUNT repeats itself, which is the defect the
 * confirmation line was removed for — these are the places where saying nothing
 * would be worse, and each one's entry says why it is not a confirmation. **This said
 * "these four", and the group held entries on five routes before #449 added a sixth.**
 *
 * THE SIXTH GROUP IS A DESTINATION AND IT IS THE FIRST PARAMETER THAT IS NOT ABOUT
 * THE SCREEN CARRYING IT (#373). Every other entry here says something about the
 * page it lands on — which rows, which record, which slice, what just happened. A
 * destination says where the reader was going BEFORE the app interrupted them, so
 * the screen holding it renders the same with it and without it. Run it through the
 * reload test the four groups above are sorted by and it is idempotent: reopening
 * `/login?destination=…` offers the same sign-in for the same address. It is clear
 * of #321 on the same distinction a category's `id` is — `/tool-items/labels?id=` was, until
 * #457 — it says what the next act is FOR rather than that an act happened, so a copied
 * link is a good request to sign in and go there, never somebody else's confirmation.
 * And nothing on the screen says a word about it, which is why no sentence can outlive it.
 *
 * THE SLICE GROUP HAS ONE MEMBER AND IS THE APP'S FIRST PAGING (#339). It is its own
 * group rather than a filter because a filter narrows which rows a reader asked for
 * and a page divides rows nobody asked to lose — put another way, a filter is a
 * question and a page is an answer too long to hand over at once. #326 is what gives
 * the document lists one, and whether they share this size is that issue's to decide.
 *
 * `job` IS TWO PARAMETERS WITH ONE NAME AND THAT IS DELIBERATE ENOUGH TO RECORD. On
 * `/prs` it is a Job RECORD ID and repeats; on `/invoices/new` it is a Job CODE and
 * appears once. Nothing reads both, so nothing can confuse them — but a reader of this
 * table would, which is what these two rows are for.
 */
const CARRIED = [
    // ── list filters, mirrored into the URL by the shared bar ───────────────
    // #324 SETTLED THESE ACROSS THE FOUR LISTS AND THEY ARE NO LONGER PER SCREEN. The
    // axes are `lib/listFilters.js:LIST_AXES`; every value is intersected with the
    // options the server computed, so a forged one never reaches the browser; absence
    // is the unfiltered state and nothing ever encodes "all".
    //
    // THE PO LIST CARRIED THREE AND THIS CHECK IS WHAT SAID SO. #321's own reading of
    // the code found one — a grep for `sp.` misses `sp?.job` and `sp?.mine`, which is
    // how the list came to be written down as narrower than it is. Assertion 2's second
    // direction reported both on the first run. It said the same about the seven #324
    // added, on ITS first run.
    // #325 — THE SEARCH TERM, ON ALL FOUR, AND IT IS THE FIRST FILTER PARAMETER WITH
    // NOTHING TO INTERSECT AGAINST. Every other entry in this group is checked against
    // the options the server computed; this one is free text, because a reader may type
    // a vendor's own invoice number, which no control in this app offers. It widens
    // nothing — the gated rows are the gated rows and the term never reaches Airtable —
    // and it passes the reload test this table's groups are sorted by: the same term
    // over the same rows renders the same list.
    //
    // `q` WAS THE RESERVATION `lib/listFilters.js` HELD FOR THIS ISSUE, and the note
    // beside it said these lines were deliberately absent because "an entry here must
    // be read by its screen, and nothing reads these yet". Four screens read it now.
    { route: "/prs", param: "q", note: "#325 — the search term; matched against the PR ID, the vendor's name and the job's code or name, tokenized by lib/typedText.js. A request carries no second name: `Purchase Requests` holds none, and a quotation's code is on the `Quotations` row rather than this one" },
    { route: "/pos", param: "q", note: "#325 — the search term; the PO ID, the vendor and the job. An order has no second name either — what the vendor receives is the PDF we send, with our own PO ID on it" },
    { route: "/deliveries", param: "q", note: "#325 — the search term; the Delivery ID, the vendor and the job. `Packing List PO` is deliberately not searched: it is a LINK, so what a delivery holds is another document's name rather than one of its own" },
    { route: "/invoices", param: "q", note: "#325, #649 — the search term; the Invoice ID, the PO IDs its items charge, the Delivery IDs on those ordered items, and the one second name any of the four carries, `Invoices.\"Vendor Invoice Code\"`. The vendor and the job are this list's pickers alone: the office finds an invoice by the order or the delivery it concerns" },
    { route: "/prs", param: "job", note: "job filter; repeatable; a Job record id, intersected with the jobs on rows this reader can see" },
    { route: "/prs", param: "vendor", note: "#324 — vendor filter; repeatable; a Vendor record id. All four lists head a `Vendor` column and none could narrow by it" },
    { route: "/prs", param: "requester", note: "#630 — requester filter; repeatable; a Users record id, intersected with the requesters of rows this reader can see, so a link naming someone whose requests are outside this reader's scope narrows by nobody" },
    { route: "/prs", param: "status", note: "status filter, one of the four submitted Purchase Requests values — a Draft never reaches this list" },
    { route: "/prs", param: "mine", note: "`1` narrows to the reader's own requests, read off `Purchase Requests.\"Requester\"`" },
    { route: "/prs", param: "kind", note: "#324 — `overage` or `direct-purchase`, the two marks this list renders. `ordinary` is not offered: the chip is deliberately silent for it and an option would coin the word" },
    { route: "/pos", param: "job", note: "job filter; repeatable; intersected with the job options this reader can see" },
    { route: "/pos", param: "vendor", note: "#324 — vendor filter; repeatable; a Vendor record id" },
    { route: "/pos", param: "status", note: "status filter, one of the four Purchase Orders values" },
    { route: "/pos", param: "mine", note: "`1` narrows to the orders behind the reader's own requests — the same field `/prs` reads, one document upstream" },
    { route: "/deliveries", param: "job", note: "#324 — job filter; repeatable. This list is Job-scoped already, so the picker narrows within a scope rather than defining one" },
    { route: "/deliveries", param: "vendor", note: "#324 — vendor filter; repeatable; a Vendor record id" },
    { route: "/deliveries", param: "mine", note: "#324 — `1` narrows to deliveries this reader recorded, off `Deliveries.\"Recorded By\"`. #382 gave `Invoices` the same field, so this parameter now means one thing on two lists" },
    { route: "/deliveries", param: "over", note: "`1` narrows to deliveries carrying an over-delivery — a stored checkbox on the delivery's own item rows (#181), which is why it survived #216" },
    { route: "/deliveries", param: "noorder", note: "#277 — `1` narrows to deliveries holding an item recorded with no order, an empty `PO Item` on the delivery's own item rows, which the office has still to link to an order" },
    { route: "/deliveries", param: "elsewhere", note: "#679 — `1` narrows to deliveries standing where an order they fill does not ship: the delivery's `Delivery Address` against `PO Items.\"PO Delivery Address\"` of its own rows' ordered items" },
    { route: "/deliveries", param: "gc", note: "#694 — `1` narrows to GC-furnished deliveries, `Deliveries.\"GC Furnished\"` as `lib/gcRequest.js:isGcFurnished` reads it" },
    { route: "/invoices", param: "job", note: "#324 — job filter; repeatable. The job is the walk's rather than a field: `lib/invoiceJob.js` resolves it and takes no reader" },
    { route: "/invoices", param: "vendor", note: "#324 — vendor filter; repeatable; a Vendor record id" },
    { route: "/invoices", param: "mine", note: "#382 — `1` narrows to invoices this reader entered, off `Invoices.\"Recorded By\"`. The last of the four lists to get this axis, because it was the last document to hold an author; an invoice entered before that field existed is nobody's" },
    { route: "/invoices", param: "status", note: "#324 — the payment word, `Paid` or `Not paid`. Named for the column it narrows; `Overdue` is a qualifier on the second rather than a third option" },
    { route: "/prices", param: "q", note: "the search term, tokenized by lib/materialPriceView.js; an empty one is the unsearched screen rather than a filter matching everything" },
    // #509 — THE ASSET LISTS' JOB, THE DOCUMENT LISTS' NAME AND VALUE FOR THE SAME NARROWING,
    // AND ONE OF THEM RATHER THAN SEVERAL. The server reads it, before any asset: the job is
    // what the page reads, so it divides the read as `page` does on a category's own list.
    // A list stands on one job since #520, so absence is the first of the reader's by its
    // code; it was the reader's whole scope from #509. **#548 gave the whole of them a value,
    // `all`**, which an absence could not be, and the band's `Job` chip rides beside it.
    {
        route: "/asset-categories",
        param: "job",
        note: "#509, #520, #548 — the job the category list stands on; one Job record id, taken only if it is among the jobs this reader may stand on (`lib/assetListView.js:assetListScope`) and answered with the first of them otherwise, as no job asked is — or `all` (`ALL_JOBS`), every one of them at once for a reader with more than one, wherever it stands among the values. Beside `all` the band's `Job` chip rides as more values, Job record ids read by the list in the browser and narrowing nothing they do not offer. Written by the head's choice, which carries what the band holds, and carried by the pager's steps, the band's own writes and each row's link, through `assetCategoriesPath` and `assetCategoryPath`; the rail's link carries none, and a row's link no chip",
    },
    {
        route: "/asset-categories/[categoryRecordId]",
        param: "job",
        note: "#509, #520, #548 — the same job, or `all`, on one category's list, read by the same judgment before the page is chosen. Written by the row's link from `/asset-categories` and by an item's breadcrumb, which leads back to the list it was opened from (#710), carried by every write the list makes — a box, a step — and by a registration's landing, which lands on the job it wrote to so what it wrote is drawn. The breadcrumb's own choice wrote it from #519 until #710",
    },
    // #710 — THE LIST AN ITEM WAS OPENED FROM. Narrows nothing on the item's page: it is the
    // address the breadcrumb's levels lead back to (Invoices 0m.14), so a reader who came from one
    // job's list, or from all of them, returns to it.
    {
        route: "/assets/[assetId]",
        param: "job",
        note: "#710 — the job, or `all`, of the list the item was opened from: written by a kind's row and by 1a's found line and its Enter, read by the server render (`lib/assetRoutes.js:readListJob`) and taken only where that list may stand on it (`lib/assetListView.js:listJobAsked`), the item's own job otherwise. Every form on the page posts it and each action's landing writes it back, so a press keeps the way back; a scan's address carries none",
    },
    // #520 — THE CATEGORY LIST'S BAND: its search and its three chips, each a filter of the
    // rows the page already holds. Written by the list itself through `history.replaceState`
    // on every change — so a change fetches nothing — and carried to another job by the
    // head's choice; read by the list off the address with `useSearchParams`, through
    // `readAssetListFilters`, and never by the server render. Absence is the unnarrowed list.
    {
        route: "/asset-categories",
        param: "q",
        note: "#520 — the text searched, `/prices`' and the document lists' name for it; matched against a row's name, category and type through `lib/typedText.js`. Free text with nothing to intersect against, as #325's is",
    },
    {
        route: "/asset-categories",
        param: "type",
        note: "#520 — the types chosen on the band's `Type` chip, repeatable, in the base's spelling. A value no row on the job holds narrows nothing, and the band's next write leaves it behind",
    },
    {
        route: "/asset-categories",
        param: "category",
        note: "#520 — the categories chosen on the `Category` chip, repeatable; one under no type chosen narrows nothing, as a value no row holds does",
    },
    // #527 — THE CATALOG'S BAND: the category list's search and two chips under the same names —
    // three until #552 took the class's away, and `class` with it on both routes —
    // read through the same `readAssetListFilters` and written through `assetCatalogPath` by
    // `history.replaceState`, so a change fetches nothing — and its toggle. No job: the catalog is
    // the company's, whatever job a list stands on.
    {
        route: "/asset-catalog",
        param: "q",
        note: "#527 — the text searched, the category list's; matched against a row's whole name, category and type through `lib/typedText.js`, the name typed in full ranked first",
    },
    {
        route: "/asset-catalog",
        param: "type",
        note: "#527 — the types chosen on the `Type` chip, repeatable; both types are offered whatever the rows hold",
    },
    {
        route: "/asset-catalog",
        param: "category",
        note: "#527 — the categories chosen on the `Category` chip, repeatable; every group's category is offered, one nothing is filed under at a count of none",
    },
    {
        route: "/asset-catalog",
        param: "discontinued",
        note: "#527 — `1` narrows to the discontinued rows, the document lists' shape for a toggle; absence is every row",
    },
    // #540 — THE ORDER EACH LIST STANDS IN. Narrows nothing: it orders what the rest leaves. Written
    // only for an order that is not the list's start (`lib/assetRoutes.js:LIST_SORTS`), so absence is
    // the start, and a list opened afresh — the rail, a row's way into a kind, a landing — starts there.
    {
        route: "/asset-categories",
        param: "sort",
        note: "#540 — `updated`, the kinds by the latest event among their items on what the list stands on (the `Job` chip's jobs when it takes any); absence is by name. Read with the band through `readAssetListFilters` and answered by `readSort`, written by the band's control through `assetCategoriesPath` and carried by every write of the band, the job's choice and `Clear all`",
    },
    {
        route: "/asset-catalog",
        param: "sort",
        note: "#540 — `updated`, the rows by when each was last edited (`Asset Categories.\"Edited At\"`); absence is by name. Read and written as the category list's is, through `assetCatalogPath`",
    },
    {
        route: "/asset-categories/[categoryRecordId]",
        param: "sort",
        note: "#540 — `id`, the kind's items by their printed id; absence is newest change first, where the page starts and a registration lands. Read by the server render, which cuts the page in that order; written by the head's control as a navigation to the first page, and carried by a box, a step and the breadcrumb's job choice through `assetCategoryPath`",
    },

    // ── navigation: which record the form opens on ──────────────────────────
    { route: "/prs/new", param: "draft", note: "the saved Draft to resume (#72/#74); written by a Link on the drafts list and by both actions that raise one" },
    { route: "/login/confirm", param: "token", note: "the magic-link token; written by lib/loginDestination.js:confirmPath, which builds both the mail's link and every refusal the verify route returns to" },
    {
        route: "/addresses/new",
        param: "job",
        note: "#384 — the Job CODE the address is being recorded for, which preselects the picker and lists the addresses that job already uses. A CODE and not a record id, because the code is the identifier every document list prints and a record id in a URL is the defect docs/notes/naming.md records against /asset-categories/[categoryRecordId]. Written by #385's request form, which is the screen that knows the job and finds the address missing. An unknown or absent code preselects nothing rather than refusing — the job is a convenience here and not the screen's subject",
    },
    {
        route: "/addresses/new",
        param: "from",
        note: "#385 — the PR ID of the request that sent the reader here, which puts a line and a way back on the screen. Written by the request form's `Save draft and add an address`, which saves the draft BEFORE navigating so the id names a record that exists. JUDGED BY NOTHING, and that is the point rather than an omission: it is an identifier and not an address, so the way back is /prs/new?draft=<it>, which this app builds — and that screen resolves the id against the READER'S OWN drafts, so a forged one matches nothing and the form opens empty. There is no destination here for lib/loginDestination.js's predicate to judge",
    },
    // `/tools/new?toolName=` and `?quantity=` stood here from #449 to #456, the tool and
    // the count the registration form opened on. The form is a dialog over the page that
    // opens it now, handed both by its opener, so neither is in any address.

    // ── a destination: where the reader was going before being asked to sign in ──
    {
        route: "/login",
        param: "destination",
        note: "#373 — the address a reader with no session had asked for, written by requireUser() through `signInPath` and by the confirmation's `Request a new sign-in link`. Judged by one predicate wherever it is accepted; a value that fails it is dropped, and the screen then reads exactly as it does for a reader who arrived with none",
    },
    {
        route: "/login/name",
        param: "destination",
        note: "#381 — the same address, one step further on. The name step is the last thing between a first sign-in and the page the reader asked for, so it carries the destination for the same reason the two screens before it do, and hands it to `setUserNameAction` as a hidden field. Judged by the same predicate on the page, in the builder and again in the action",
    },
    {
        route: "/login/jobs",
        param: "destination",
        note: "#554 — the same address, one step further again. A reader with no job is asked for their jobs after their name and before the page they asked for, so the job step carries the destination as the name step does and hands it to `chooseJobsAction` as a hidden field. Judged by the same predicate on the page, in `jobsPath` and again in the action",
    },
    {
        route: "/login/confirm",
        param: "destination",
        note: "#373 — the same address, carried across the mail round trip beside the token and handed to `POST /api/auth/verify` as a hidden field. This is the hop that leaves the app: it is in the recipient's mailbox, which `lib/loginDestination.js` records as the cost of the parameter being here rather than on the `Auth Tokens` row",
    },

    // ── a slice: which page of a list too long to render at once ────────────
    {
        route: "/asset-categories/[categoryRecordId]",
        param: "page",
        note: "#339 — which page of this category's assets, 1-based. Written by the two steps at the foot of the list and by `assetCategoryPath`; a value that is not a page resolves to one rather than rendering nothing",
    },
    {
        route: "/asset-categories",
        param: "page",
        note: "#463 — which page of the categories the band leaves, 1-based, `ASSET_PAGE_SIZE` to a page. Written by the two steps at the foot of the list through `assetCategoriesPath`, by `history.replaceState` since #520 since the rows are all in the browser, absent on the first page and dropped by every change to the band; a value that is not a page resolves to one rather than rendering nothing, by the clamp a category's own list uses (`pageOfAssetCategories`). Read by the list off the address, and it divides no read",
    },
    {
        route: "/asset-catalog",
        param: "page",
        note: "#527 — which page of the rows the catalog's band leaves, 1-based, `ASSET_PAGE_SIZE` to a page by the clamp the category list uses (`pageOfAssetCategories`). Written by the pager's two steps through `assetCatalogPath` by `history.replaceState`, absent on the first page and dropped by every change to the band; it divides no read",
    },
    // THE FOUR DOCUMENT LISTS TOOK THE SAME NAME IN #326, which is what the reservation
    // in `lib/listFilters.js` was holding it for. One note serves all four because the
    // rule is one: the parameter is resolved against the rows that survived the BAR, not
    // against anything the server counted, so it is the only parameter on these routes
    // that no page validates before handing it to the browser.
    ...["/prs", "/pos", "/deliveries", "/invoices"].map((route) => ({
        route,
        param: "page",
        note: "#326 — which page of the rows this reader's filters admit, 1-based. Written by the two steps at the foot of the list, through `useListFilters`'s own URL mirror; absent on the first page, which is #324's convention that absence is the unapplied state. A page past the end resolves to the last one AND the address is rewritten to the page actually shown",
    })),

    // ── a selection: which records the next act is for ────────────────────
    // A FIFTH GROUP (#353). It is not a filter, because it marks the rows it names
    // rather than narrowing them — the list renders the same rows with the selection or
    // without it; not a navigation, because that opens a form ON a record; not a slice,
    // because it is not a part of something longer; and not an account, because it says
    // what the next act is FOR rather than that an act happened. That last distinction
    // is what keeps it clear of #321: a copied link is a perfectly good request to print
    // those labels again, which is exactly what a confirmation must never be. **This
    // called it the first plural parameter the app carries, and it was not** — `/prs`'
    // `job` had been repeatable since #321; corrected by #443.
    //
    // IT HAS ONE MEMBER AGAIN SINCE #457, AND IT IS THE SECOND ONE. `/tool-items/labels`
    // founded the group with the same name and values — the run it printed — and #443
    // gave a tool's list the same parameter for what it has selected, so the print
    // control handed them over unchanged. The labels are a dialog over that list now,
    // opened on the selection as it stands, so the screen's own `id` went with the screen
    // and no parameter came with the dialog: opening it writes nothing to the address
    // (#456's shape), since a copied link already names the run.
    {
        route: "/asset-categories/[categoryRecordId]",
        param: "id",
        note: "#443 — which of this category's assets the list has selected for a label run; repeatable, a printed `Asset ID` each, the name and values `/tool-items/labels` took until #457, and the print control opens the labels' dialog on them unchanged. Written by `assetCategoryPath` on every press of a box, through `history.replaceState` so a press costs no render, and on both steps so a selection outlives a page turn — and by a registration's redirect, which lands with every asset it wrote selected (#449); read off the address by the list with `useSearchParams().getAll`, and never by the page's server render, which is what keeps the page at five operations — the dialog's read is a request of its own",
    },

    // ── a one-time account of something the screen does not otherwise say ───
    // #231's `paired` and `tied` on `/invoices/[invoiceId]` stood first here — which
    // delivery the app matched a new invoice to, and whether a tie-break did it — and
    // went with the pairing (#640). The shape survives in `unwritten` below.
    {
        route: "/asset-categories/[categoryRecordId]",
        param: "unwritten",
        note: "#449 — how many a registration was asked for and did not write, which offers to create the rest or stop. NOT a confirmation: what was written is the landing's own selection (`id`), and this is the one fact about the registration that list cannot show — the shape #231's `paired` had until #640, on the record a registration lands on. Written by `assetCategoryPath`'s fourth argument, which only the registration passes; a reload repeats it until `Not now` deletes it from the address, and every address the list itself writes carries the selection alone, so the reader's first press or step leaves it behind",
    },
    {
        route: "/asset-categories/[categoryRecordId]",
        param: "asked",
        note: "#455 — how many that registration was asked for, beside `unwritten` and only with it, because the fork's title, `3 of 5 tools added`, needs both halves and the page may not count the selection (`id`) to find the first. Read as one pair with it — `1 ≤ unwritten < asked ≤ the ceiling` or neither — so a hand-edited address cannot make the sentence false. Written, repeated and deleted exactly as `unwritten` is",
    },
    {
        route: "/asset-categories/[categoryRecordId]",
        param: "unlogged",
        note: "#449 — which assets a registration wrote without their `Created` row; repeatable, printed ids read through `readAssetIds`. Nothing is offered for them, because nothing repairs them; a reload repeats it until `Got it` deletes it from the address (#455), which takes the notice away and repairs nothing. Written and left behind exactly as `unwritten` is",
    },
    {
        route: "/invoices/new",
        param: "recorded",
        note: "#272 — the Direct Purchase ID just written. The arrival is an empty form, because the request this raises belongs to the site and the invoice cannot be entered until it is approved and its order signed",
    },
    { route: "/invoices/new", param: "job", note: "#272 — the Job CODE the direct purchase was filed against, named in the same sentence" },
    { route: "/admin/jobs/new", param: "created", note: "the Job Code just written. A Job has no detail screen, so the action returns to the same empty form" },
    { route: "/admin/vendors/new", param: "created", note: "the Vendor Name just written; same shape" },
    { route: "/admin/disciplines/new", param: "created", note: "the Discipline Label just written; same shape" },
];

/** The four screens that keep a line, and the text each still renders. */
const KEEPS_A_LINE = [
    // The sentence itself is DIRECT_PURCHASE_COPY.recorded's and is built, so what is
    // asserted here is that the page still calls the builder — the words are that
    // module's and `offline/pr-kind.mjs` is where they are pinned.
    { page: "app/invoices/new/page.js", renders: "DIRECT_PURCHASE_COPY" },
    { page: "app/admin/jobs/new/page.js", renders: "Created job " },
    { page: "app/admin/vendors/new/page.js", renders: "Created vendor " },
    { page: "app/admin/disciplines/new/page.js", renders: "Created discipline " },
];

/** The parameter this issue retired. Barred by name, everywhere. */
const RETIRED = "done";

const SCANNED_DIRS = ["app", "lib"];

// ---------------------------------------------------------------------------
// reading the source
// ---------------------------------------------------------------------------

/** Every `.js` under app/ and lib/, repo-relative and posix-separated. */
function scannedFiles() {
    const out = [];
    for (const dir of SCANNED_DIRS) listJsFiles(repoPath(dir), out);
    return out.map((abs) => toPosix(abs).slice(toPosix(REPO_ROOT).length + 1));
}

/** Every route template the app serves as a PAGE. Route Handlers carry no reader. */
function pageRoutes() {
    return scannedFiles().filter(isPageFile).map(routeTemplate);
}

/**
 * The route a file belongs to: its own if it is a page, else the nearest ancestor
 * directory that holds one.
 *
 * THIS IS WHAT ATTRIBUTES A CLIENT COMPONENT'S `URLSearchParams` TO A SCREEN. The four
 * list clients each sit beside the `page.js` they are the body of, so the directory
 * walk is exact rather than a guess — and a component that moved away from its page
 * would resolve to the wrong route loudly (a parameter attributed to a screen that
 * does not read it) rather than quietly.
 */
function routeOfFile(rel) {
    let dir = dirname(rel);
    while (dir && dir !== "." && dir !== "app") {
        if (existsSync(repoPath(join(dir, "page.js")))) return routeTemplate(`${dir}/page.js`);
        dir = dirname(dir);
    }
    return existsSync(repoPath("app/page.js")) && dir === "app" ? "/" : null;
}

/**
 * Module-level `const NAME = "...";` string values, for a path assembled from one.
 *
 * AN EXPORTED ONE COUNTS, AND IT DID NOT UNTIL #348. This walked `ast.body` for a
 * bare `VariableDeclaration`, so `export const ASSET_CATEGORIES_PATH = "/asset-categories"` was invisible
 * and every path built from it starred out to `*` — which made the key beside it
 * unattributable and reported as read by no screen. The shape only appeared when
 * the assets axis put its addresses in a module of their own; a path constant is
 * exported precisely because more than one screen builds on it, so this is the
 * shape to expect rather than the exception.
 */
function moduleStrings(ast) {
    const out = new Map();
    for (const top of ast.body) {
        const node = top.type === "ExportNamedDeclaration" ? top.declaration : top;
        if (node?.type !== "VariableDeclaration") continue;
        for (const d of node.declarations) {
            if (d.id.type === "Identifier" && d.init?.type === "Literal" && typeof d.init.value === "string")
                out.set(d.id.name, d.init.value);
        }
    }
    return out;
}

/**
 * The static text of a string or template, with each interpolation replaced by `*`.
 *
 * A module const standing where a path should be is RESOLVED rather than starred —
 * `lib/loginDestination.js` builds the mail's link and every refusal the verify
 * route returns to as `` `${CONFIRM_PATH}?token=…` ``, so starring it would lose
 * the only route those writers name. **That const moved out of
 * `app/api/auth/verify/route.js` in #373**, which is where this sentence used to
 * point: the two sign-in paths are built in one module now, because the
 * destination parameter must be spelled in exactly one place.
 */
function staticText(node, consts) {
    if (node?.type === "Literal" && typeof node.value === "string") return node.value;
    if (node?.type !== "TemplateLiteral") return null;
    let out = "";
    node.quasis.forEach((q, i) => {
        out += q.value.cooked ?? "";
        if (i < node.expressions.length) {
            const e = node.expressions[i];
            const resolved = e.type === "Identifier" ? consts.get(e.name) : null;
            out += resolved ?? "*";
        }
    });
    return out;
}

/** Every `key` in a `?key=` or `&key=` occurrence of one static text. */
function queryKeysIn(text) {
    return [...String(text).matchAll(/[?&]([A-Za-z][A-Za-z0-9_-]*)=/g)].map((m) => m[1]);
}

/**
 * Which known route a path-shaped static text names, or null.
 *
 * SUFFIX RATHER THAN EQUALITY, because a path is not always written from the root:
 * `lib/auth.js` builds the magic link as `` `${baseUrl}/login/confirm?token=…` ``, so
 * the text starts with a starred segment. `/` is matched exactly and never as a
 * suffix, since every path ends with it.
 */
function routeOfPath(text, routes) {
    const path = String(text).split("?")[0];
    if (!path.startsWith("/") && !path.includes("/")) return null;
    const segs = path.split("/").filter(Boolean);
    // A catch-all (`/[...address]`, #617) answers only what no other route takes, as Next
    // resolves it, so it is tried last; first it took `/invoices/*?paired` (#231's,
    // gone since #640).
    const catchAll = (route) => route.includes("[...");
    for (const route of [...routes.filter((r) => !catchAll(r)), ...routes.filter(catchAll)]) {
        if (route === "/") {
            if (path === "/") return route;
            continue;
        }
        const want = route.split("/").filter(Boolean);
        if (want.length > segs.length) continue;
        const tail = segs.slice(segs.length - want.length);
        const fits = want.every(
            (w, i) => w === tail[i] || (w.startsWith("[") && (tail[i] === "*" || tail[i].includes("*")))
        );
        if (fits) return route;
    }
    return null;
}

const isFunction = (n) =>
    n?.type === "FunctionDeclaration" ||
    n?.type === "FunctionExpression" ||
    n?.type === "ArrowFunctionExpression";

/** Walk one scope's own nodes, stopping at every nested function boundary. */
function walkOwnScope(root, visit) {
    (function step(n, isRoot) {
        if (!n || typeof n !== "object") return;
        if (Array.isArray(n)) return n.forEach((c) => step(c, false));
        if (typeof n.type !== "string") return;
        if (!isRoot && isFunction(n)) return;
        visit(n);
        for (const key of Object.keys(n)) {
            if (key === "loc" || key === "range" || key === "parent") continue;
            step(n[key], false);
        }
    })(root, true);
}

/** The module body plus every function body, each as its OWN scope. */
function scopes(ast) {
    const out = [ast];
    walk(ast, (n) => {
        if (isFunction(n)) out.push(n);
    });
    return out;
}

/**
 * Every (route, param) this file WRITES into a URL.
 *
 * A KEY IS PLACED BY ITS OWN TEXT WHERE IT CAN BE, AND BY ITS SCOPE OTHERWISE, and the
 * split is what makes the attribution exact rather than plausible. `?token=` sits in
 * the same template as `/login/confirm` and needs no scope at all; a `.set(key, …)` on
 * a query built apart from its path (#231's `paired`, until #640) and the `&job=`
 * fragment carry no path, so they take the single route their own
 * function redirects to. Only when that fails does the file's own route stand in,
 * which is what puts a list client's mirrored filters on the list.
 *
 * NESTED FUNCTIONS ARE THEIR OWN SCOPES, WHICH IS NOT A DETAIL. A list client's row
 * `<Link>` names the DETAIL route, and the `useEffect` that mirrors the filter names no
 * route at all — walking the component whole would put `over` on
 * `/deliveries/[deliveryId]`. The first version did exactly that.
 *
 * AN `/api/` PATH IS NOT A SCREEN AND ITS KEYS ARE DROPPED. `InvoiceForm` fetches
 * `/api/pos/search?q=…`, which is a Route Handler's own parameter and has no reader
 * this file's second assertion could ever be about.
 */
function writtenParameters(rel, ast, routes) {
    const consts = moduleStrings(ast);
    const found = [];
    // A FORM BODY IS NOT A QUERY (#531). `set` and `append` on a `FormData` fill what a
    // Server Action is handed — the asset page's `Send for repair` builds one — and reach no
    // address, so a local made by `new FormData()` writes no parameter.
    const formBodies = new Set();
    walk(ast, (n) => {
        if (n.type === "VariableDeclarator" && n.id?.type === "Identifier" && n.init?.type === "NewExpression" && n.init.callee?.name === "FormData")
            formBodies.add(n.id.name);
    });
    const isFormBody = (call) => call.callee?.object?.type === "Identifier" && formBodies.has(call.callee.object.name);
    for (const scope of scopes(ast)) {
        const targets = new Set();
        const deferred = new Set();
        const placed = [];
        walkOwnScope(scope, (n) => {
            const text = staticText(n, consts);
            if (typeof text === "string") {
                const path = text.split("?")[0];
                const route = path.includes("/") ? routeOfPath(text, routes) : null;
                if (route) targets.add(route);
                const keys = queryKeysIn(text);
                if (keys.length && !/(^|[^a-z])\/api\//.test(path)) {
                    if (route) placed.push(...keys.map((param) => ({ param, route })));
                    else keys.forEach((k) => deferred.add(k));
                }
            }
            // `append` since #443: a repeated key is written that way, and a category's
            // selection is the first write to need it.
            if (
                n.type === "CallExpression" &&
                n.callee?.type === "MemberExpression" &&
                (n.callee.property?.name === "set" || n.callee.property?.name === "append") &&
                n.arguments[0]?.type === "Literal" &&
                typeof n.arguments[0].value === "string" &&
                !isFormBody(n)
            )
                deferred.add(n.arguments[0].value);
            // #520 — the category list's band writes its keys through the names
            // `lib/assetRoutes.js:ASSET_LIST_PARAMS` declares, one member each.
            if (
                n.type === "CallExpression" &&
                n.callee?.type === "MemberExpression" &&
                (n.callee.property?.name === "set" || n.callee.property?.name === "append") &&
                declaredListParam(n.arguments[0])
            )
                deferred.add(declaredListParam(n.arguments[0]));
        });
        for (const { param, route } of placed) found.push({ rel, param, route });
        if (!deferred.size) continue;
        const scoped = targets.size === 1 ? [...targets][0] : null;
        for (const param of deferred)
            found.push({
                rel,
                param,
                route: scoped ?? routeOfFile(rel),
                unplaceable: !scoped && targets.size > 1,
            });
    }
    const seen = new Set();
    return found.filter((f) => {
        const k = `${f.route}|${f.param}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
}

/**
 * Every parameter a file READS off the URL, by name.
 *
 * FOUR SHAPES, ALL OF WHICH ARE IN USE. A destructured `await searchParams` names its
 * keys directly; a whole `sp` is read a property at a time; `useSearchParams()` on the
 * client reads through `.get()`, which is `/prices`'s search box — or `.getAll()`
 * for a repeated key, which is a category's selection since #443; and a whole `sp` is
 * HANDED to `parseFilters(route, sp, options)`, which is what the four document lists
 * do since #324.
 *
 * THE FOURTH IS THE SHAPE THIS FILE'S OWN HEADER PREDICTED WOULD BE INVISIBLE. It is
 * also the one that needs no inference: the parameters are not read off member access
 * but DECLARED, in `lib/listFilters.js:LIST_AXES`, so what a list reads comes from the
 * declaration rather than from how its page happens to be written. A fifth shape would
 * be invisible again, which is why assertion 2 still runs in both directions — an entry
 * nothing reads fails as loudly as a read of nothing.
 */
function readParameters(ast) {
    const params = new Set();
    const wholeLocals = new Set();
    const getLocals = new Set();

    const isSearchParams = (init) => {
        let e = init;
        if (e?.type === "LogicalExpression") e = e.left;
        if (e?.type === "AwaitExpression") e = e.argument;
        return e?.type === "Identifier" && e.name === "searchParams";
    };

    // The fourth shape: `parseFilters("/prs", sp, options)` reads exactly the axes that
    // route declares. A route this app does not filter contributes nothing, so a typo
    // in the literal reports as a read of nothing rather than passing quietly.
    walk(ast, (n) => {
        if (
            n.type === "CallExpression" &&
            n.callee?.name === "parseFilters" &&
            n.arguments[0]?.type === "Literal" &&
            typeof n.arguments[0].value === "string"
        )
            for (const axis of axesFor(n.arguments[0].value)) params.add(axis.param);
    });

    walk(ast, (n) => {
        if (n.type !== "VariableDeclarator") return;
        if (isSearchParams(n.init)) {
            if (n.id.type === "ObjectPattern") {
                for (const p of n.id.properties)
                    if (p.type === "Property" && p.key.type === "Identifier") params.add(p.key.name);
            } else if (n.id.type === "Identifier") wholeLocals.add(n.id.name);
        }
        if (
            n.id.type === "Identifier" &&
            n.init?.type === "CallExpression" &&
            n.init.callee?.name === "useSearchParams"
        )
            getLocals.add(n.id.name);
    });

    walk(ast, (n) => {
        if (
            n.type === "MemberExpression" &&
            n.object?.type === "Identifier" &&
            wholeLocals.has(n.object.name) &&
            !n.computed &&
            n.property?.type === "Identifier"
        )
            params.add(n.property.name);
        if (
            n.type === "CallExpression" &&
            n.callee?.type === "MemberExpression" &&
            n.callee.object?.type === "Identifier" &&
            getLocals.has(n.callee.object.name) &&
            (n.callee.property?.name === "get" || n.callee.property?.name === "getAll") &&
            n.arguments[0]?.type === "Literal"
        )
            params.add(n.arguments[0].value);
        // #520 — the fifth shape: the category list's band reads its parameters through one
        // reader, `lib/assetListView.js:readAssetListFilters`, which takes exactly the names
        // `ASSET_LIST_PARAMS` declares — the same move as `parseFilters` above.
        if (n.type === "CallExpression" && n.callee?.name === "readAssetListFilters")
            for (const name of Object.values(ASSET_LIST_PARAMS)) params.add(name);
    });

    return [...params];
}

/** The parameter a `ASSET_LIST_PARAMS.<facet>` member names, or null for anything else (#520). */
function declaredListParam(node) {
    if (node?.type !== "MemberExpression" || node.computed || node.object?.type !== "Identifier") return null;
    if (node.object.name !== "ASSET_LIST_PARAMS") return null;
    return ASSET_LIST_PARAMS[node.property?.name] ?? null;
}

/** Every string literal, template quasi and JSX text in a file. */
function allText(ast) {
    const out = [];
    walk(ast, (n) => {
        if (n.type === "Literal" && typeof n.value === "string") out.push(n.value);
        if (n.type === "TemplateElement") out.push(n.value.cooked ?? "");
        if (n.type === "JSXText") out.push(n.value);
    });
    return out;
}

export function run({ check, assert, log }) {
    const routes = pageRoutes();
    assert(`the app serves ${routes.length} pages`, routes.length > 0);

    const files = scannedFiles();
    const parsed = files.map((rel) => ({ rel, ...parseFile(rel) }));

    const written = parsed.flatMap(({ rel, ast }) => writtenParameters(rel, ast, routes));
    const readBy = new Map();
    for (const { rel, ast } of parsed) {
        const got = readParameters(ast);
        if (got.length) readBy.set(rel, got);
    }
    // A route's readers are its page plus anything under its directory — the client
    // that mirrors the filters reads none of them itself, but `/prices`'s search box
    // does, so the read side is a union per route rather than a page-only lookup.
    const readByRoute = new Map();
    for (const [rel, got] of readBy) {
        const route = isPageFile(rel) ? routeTemplate(rel) : routeOfFile(rel);
        if (!route) continue;
        readByRoute.set(route, new Set([...(readByRoute.get(route) || []), ...got]));
    }

    // ── 1: nothing is appended that the arrival does not read ───────────────
    log("every parameter this app writes into a URL is read by the screen it lands on:");
    assert(
        `${written.length} written parameters found`,
        written.length > 0
    );
    // A key with no path of its own, in a scope that redirects to two different routes,
    // would be attributed by a coin toss. There are none; if one appears, the fix is to
    // give it a path rather than to widen this.
    const unplaceable = written.filter((w) => w.unplaceable);
    check(
        `every key is placed by a path or by one target${unplaceable.length ? ` (${unplaceable.map((a) => `${a.rel}:${a.param}`).join(", ")})` : ""}`,
        unplaceable.length,
        0
    );
    const unread = written.filter((w) => !readByRoute.get(w.route)?.has(w.param));
    check(
        `every one is read${unread.length ? ` (${unread.map((w) => `${w.route}?${w.param} from ${w.rel}`).join("; ")})` : ""}`,
        unread.length,
        0
    );

    // ANTI-VACUITY AND THE MUTATION IN ONE: the retired redirect, restored. Written out
    // here rather than committed to a file, which is `parseSource`'s stated purpose —
    // the detector has to be seen finding `done` on the route it used to land on, and
    // seen calling it unread.
    const restored = parseSource(
        "export async function signPOAction(poId) {\n" +
            "  const po = await getPOById(poId);\n" +
            "  redirect(`/pos/${po.poId}?done=signed`);\n" +
            "}\n",
        "<restored-confirmation>"
    );
    const restoredWrites = writtenParameters("app/pos/[poId]/actions.js", restored.ast, routes);
    assert(
        "the retired redirect is seen, on the route it landed on",
        restoredWrites.some((w) => w.route === "/pos/[poId]" && w.param === "done")
    );
    assert(
        "  and it is reported unread, because no screen reads `done` any more",
        restoredWrites
            .filter((w) => w.param === "done")
            .every((w) => !readByRoute.get(w.route)?.has(w.param))
    );
    // The detector's other three shapes, each seen working, so a zero above is a fact
    // about the repository rather than about the walk.
    const shapes = parseSource(
        'const p = new URLSearchParams();\n' +
            'p.set("over", "1");\n' +
            'router.replace(`${pathname}?${p.toString()}`);\n' +
            'const link = `${baseUrl}/login/confirm?token=${t}`;\n' +
            'redirect("/invoices/new?recorded=" + id);\n',
        "<shapes>"
    );
    const shapeWrites = writtenParameters("app/deliveries/DeliveriesListClient.js", shapes.ast, routes);
    for (const [param, why] of [
        ["over", "a URLSearchParams key"],
        ["token", "a key on a path built from a base url"],
        ["recorded", "a key in a plain string"],
    ])
        assert(`  the detector reads ${why}`, shapeWrites.some((w) => w.param === param));
    // A FORM BODY IS NOT A QUERY (#531): a `FormData`'s keys reach a Server Action and no
    // address, while a `URLSearchParams` beside it still writes its own.
    const formBody = parseSource(
        "const formData = new FormData();\n" +
            'formData.set("event", "Sent for repair");\n' +
            'formData.append("assetId", id);\n' +
            "const query = new URLSearchParams();\n" +
            'query.set("over", "1");\n' +
            'router.replace(`${pathname}?${query}`);\n',
        "<form-body>"
    );
    const formBodyWrites = writtenParameters("app/deliveries/DeliveriesListClient.js", formBody.ast, routes).map((w) => w.param);
    check("  and reads no FormData key as a parameter, beside a query it does", formBodyWrites.join(","), "over");
    // The fourth shape, and the one #348 added: a path assembled from an EXPORTED
    // module constant. Starred out, the key beside it has no route and reads as
    // written by nothing — which is a failure that names the wrong thing.
    const viaExportedConst = parseSource(
        'export const ASSET_CATEGORIES_PATH = "/asset-categories";\n' +
            "export function assetCategoryPath(id, page) {\n" +
            "  const base = `${ASSET_CATEGORIES_PATH}/${encodeURIComponent(id)}`;\n" +
            "  return page > 1 ? `${base}?page=${page}` : base;\n" +
            "}\n",
        "<exported-const>"
    );
    assert(
        "  and resolves an exported path constant, so its key lands on a route",
        writtenParameters("lib/assetRoutes.js", viaExportedConst.ast, routes).some(
            (w) => w.param === "page" && w.route === "/asset-categories/[categoryRecordId]"
        )
    );
    // The fifth, and #443's: a REPEATED key, which `URLSearchParams` writes with
    // `append`. Without this shape a category's selection would be read by its list and
    // written by nothing this file can see, so assertion 1 would hold it to nothing.
    const viaAppend = parseSource(
        'export const ASSET_CATEGORIES_PATH = "/asset-categories";\n' +
            "export function assetCategoryPath(id, selected) {\n" +
            "  const query = new URLSearchParams();\n" +
            '  for (const assetId of selected) query.append("id", assetId);\n' +
            "  return `${ASSET_CATEGORIES_PATH}/${encodeURIComponent(id)}?${query}`;\n" +
            "}\n",
        "<appended-key>"
    );
    assert(
        "  and reads a key written with append, on the route it is written for",
        writtenParameters("lib/assetRoutes.js", viaAppend.ast, routes).some(
            (w) => w.param === "id" && w.route === "/asset-categories/[categoryRecordId]"
        )
    );
    // The sixth, and #520's: a key named through `ASSET_LIST_PARAMS`, which is how the
    // category list's band writes its three, four until #552. Without it the band would be read and written by
    // nothing this file can see.
    const viaDeclared = parseSource(
        'export const ASSET_CATEGORIES_PATH = "/asset-categories";\n' +
            "export function assetCategoriesPath(filters) {\n" +
            "  const query = new URLSearchParams();\n" +
            "  query.set(ASSET_LIST_PARAMS.q, filters.q);\n" +
            "  for (const value of filters.level2) query.append(ASSET_LIST_PARAMS.level2, value);\n" +
            "  return `${ASSET_CATEGORIES_PATH}?${query}`;\n" +
            "}\n",
        "<declared-key>"
    );
    check(
        "  and reads a key the band names through its declaration, on the list",
        writtenParameters("lib/assetRoutes.js", viaDeclared.ast, routes)
            .map((w) => `${w.route}?${w.param}`)
            .sort()
            .join(" "),
        "/asset-categories?category /asset-categories?q"
    );

    // ── 2: nothing is read that nothing writes ──────────────────────────────
    log("");
    log("and the inventory and the screens agree in both directions:");
    const carried = new Set(CARRIED.map((c) => `${c.route}|${c.param}`));
    const readPairs = [...readByRoute].flatMap(([route, ps]) => [...ps].map((p) => `${route}|${p}`));
    const undeclared = readPairs.filter((k) => !carried.has(k));
    check(
        `every parameter a screen reads is in the inventory${undeclared.length ? ` (${undeclared.join(", ")})` : ""}`,
        undeclared.length,
        0
    );
    const unreadEntries = CARRIED.filter((c) => !readByRoute.get(c.route)?.has(c.param));
    check(
        `and every entry is read by its screen${unreadEntries.length ? ` (${unreadEntries.map((c) => `${c.route}?${c.param}`).join(", ")})` : ""}`,
        unreadEntries.length,
        0
    );
    check("the inventory has no duplicate rows", carried.size, CARRIED.length);
    assert("and every entry says what it is for", CARRIED.every((c) => c.note.length > 20));

    // ANTI-VACUITY: the reverse mutant, which is a READ with nothing behind it. A page
    // going on reading a parameter no action sends is the failure `offline/
    // job-column.mjs` names for a column — the screen is right, the budget is
    // unchanged, and the condition is false forever.
    const stillReading = parseSource(
        "async function renderPODetailPage({ params, searchParams }) {\n" +
            "  const { done } = await searchParams;\n" +
            "  return <div>{done}</div>;\n" +
            "}\n",
        "<still-reading>"
    );
    assert("a screen still reading `done` is reported", readParameters(stillReading.ast).includes("done"));
    const wholeObject = parseSource(
        "async function page({ searchParams }) {\n" +
            "  const sp = (await searchParams) ?? {};\n" +
            "  return <div>{sp.over}{sp?.done}</div>;\n" +
            "}\n",
        "<whole-object>"
    );
    const wholeRead = readParameters(wholeObject.ast);
    assert(
        "  and so is one reading it a property at a time",
        wholeRead.includes("done") && wholeRead.includes("over")
    );
    // And the read #443 added: a repeated key off `useSearchParams()`, which `.get()`
    // would answer with only the first value. The inventory row for a category's selection
    // rests on this shape being seen.
    const repeatedRead = parseSource(
        "function AssetList() {\n" +
            "  const params = useSearchParams();\n" +
            '  const selection = params.getAll("id");\n' +
            "  return <div>{selection.length}</div>;\n" +
            "}\n",
        "<repeated-read>"
    );
    assert("  and so is one reading every value of a repeated key", readParameters(repeatedRead.ast).includes("id"));

    // ── 3: `done` is gone ───────────────────────────────────────────────────
    log("");
    log("`done` is not written, not read, and not a map of sentences (#321):");
    check(
        "no scope writes it",
        written.filter((w) => w.param === RETIRED).length,
        0
    );
    check(
        "no screen reads it",
        [...readBy.values()].flat().filter((p) => p === RETIRED).length,
        0
    );
    // The third place it lived. Five screens carried a `?done=` fragment or a
    // `DONE_MESSAGES` map, and either would survive the two assertions above if the
    // other half were removed first — a map with no reader, or a fragment in a comment
    // describing a redirect that no longer exists.
    const residue = [];
    for (const { rel, ast } of parsed) {
        if (readFileSync(repoPath(rel), "utf8").includes("DONE_MESSAGES")) residue.push(`${rel}: DONE_MESSAGES`);
        for (const t of allText(ast)) if (/[?&]done=/.test(t)) residue.push(`${rel}: ${t.trim().slice(0, 40)}`);
    }
    check(
        `no residue under app/ or lib/${residue.length ? ` (${residue.join("; ")})` : ""}`,
        residue.length,
        0
    );
    assert(
        "  and the residue detector sees a planted one",
        /[?&]done=/.test(allText(parseSource("const u = `/prs/${id}?done=edited`;", "<planted>").ast).join(" "))
    );

    // ── 4: the four screens the arrival does not answer for ─────────────────
    log("");
    log("the four screens whose action lands on no document still say what it wrote:");
    for (const { page, renders } of KEEPS_A_LINE) {
        const source = readFileSync(repoPath(page), "utf8");
        assert(`${page} still renders \`${renders}\``, source.includes(renders));
        const read = readParameters(parseFile(page).ast);
        const route = routeTemplate(page);
        const owned = CARRIED.filter((c) => c.route === route).map((c) => c.param);
        assert(
            `  and reads ${owned.join(" + ")} to do it`,
            owned.length > 0 && owned.every((p) => read.includes(p))
        );
    }
}

if (isMain(import.meta.url)) standalone(title, run);
