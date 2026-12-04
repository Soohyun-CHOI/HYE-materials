# HYE USA Portal — Project Context

Read automatically by Claude Code at the start of every session.

---

## Before you edit — required reading by area

The reasoning behind each area lives under `docs/notes/`, not here. These are instructions rather than suggestions: read the named file before editing anything under the paths it governs, because the decisions in it are not recoverable from the code.

| Before editing | Read first |
|---|---|
| `app/deliveries/**`, `app/invoices/**`, `lib/delivery*.js`, `lib/retroactiveRequest*.js`, `lib/invoice*.js`, `lib/variance*.js` | `docs/notes/deliveries-and-invoices.md` |
| `app/pos/**`, `lib/po*.js` | `docs/notes/purchase-orders.md` |
| `app/prs/**`, `lib/prSigning.js`, `lib/prDraft.js`, `lib/prItemMerge.js`, `lib/prKind.js`, `lib/prWait.js`, `lib/editLogFields.js`, `lib/rollbackReport.js`, `lib/closedJob.js` | `docs/notes/purchase-requests.md` |
| `app/materials/**`, `app/prices/**`, `lib/material*.js`, `lib/gcRequest*.js`, `lib/gcMaterialCode*.js`, `lib/typedText.js` | `docs/notes/materials.md` |
| `lib/listFilters.js`, `app/components/ListFilterBar.js` | `docs/notes/deliveries-and-invoices.md` |
| `app/addresses/**`, `lib/address*.js`, `lib/jobAddresses.js` | `docs/notes/addresses.md` |
| `app/admin/jobs/**`, `lib/jobDivision*.js` | `docs/notes/jobs.md` |
| `app/(assets)/**`, `lib/asset*.js`, `lib/xlsxWorkbook.js` | `docs/notes/tools.md` |
| `app/designValues.css`, `app/globals.css`, `app/layout.js`, `app/faces/**`, `app/components/**`, `lib/avatar.js`, `lib/navigation.js` | `docs/notes/design-system.md` |
| `lib/airtable/**`, `lib/airtableBase.js`, `lib/deployment.js`, `lib/airtableFormula.js`, `lib/airtableOps.js`, `lib/airtableBatch.js`, `lib/airtablePace.js` | `docs/notes/airtable-access.md` **and** `docs/notes/naming.md` |
| `lib/airtable/**`, `scripts/import/**`, `scripts/demo/**`, `scripts/tests/verify-*.mjs`, `lib/units.js`, adding or changing a field or a table | `docs/notes/data-model.md` |
| `lib/idSequence*.js` | `docs/notes/id-generation.md` |
| `lib/auth*.js`, `lib/user*.js`, `lib/companyEmail.js`, `lib/crossOrigin.js`, `lib/cookieLifetime.js`, `lib/accountStatus.js`, `lib/loginDestination.js`, `lib/signInLimit.js`, `lib/prVisibility.js`, `lib/invoiceVisibility.js`, `lib/siteManager.js`, `app/login/**`, `app/api/**` | `docs/notes/authorization.md` |
| `lib/blobIngest.js`, `lib/prDraft.js`, `app/prs/new/**`, `lib/file*.js`, `app/components/File*.js`, `app/components/PdfPages.js`, `lib/uploadLimit.js`, `lib/quotationReuse.js` | `docs/notes/uploads-and-drafts.md` |
| `scripts/**`, `eslint.config.mjs` | `docs/notes/verification.md` |
| renaming a field, a screen word or an identifier | `docs/notes/naming.md` |
| what a screen carries, or adding or removing a page | `docs/briefs/README.md` |

`docs/notes/backlog.md` is the open-work list and is not tied to a path — read when picking up work, not when doing it.

**`lib/airtable/**` is governed by THREE files and all three are required reading before an edit there** — `airtable-access.md` for how the base is queried, `naming.md` for what a field may be called, `data-model.md` for which fields each table holds.

**Never reference these with `@path` syntax.** An `@` import loads at session start, which is the cost this split exists to remove.

## Where new writing goes

**This file states rules; `docs/notes/` holds the derivations.** #211 alone added 8,798 bytes here, and at that rate twenty-six issues undo this split entirely — so it survives only if new writing is routed rather than appended.

- A **rule that binds code outside its own area** → here, as a bullet in the section that already owns that kind of rule. **Never a new `###` section for an issue**: that is the shape that produced the fourteen sections this split removed.
- **Derivation, evidence, measurements, alternatives weighed, what an earlier pass got wrong** → the `docs/notes/` file for the area. No size limit there.
- **Why one module exists, and the constraints on editing it** → that module's own file header.
- A new **field** → the Data model list in `docs/notes/data-model.md`: name, type, link topology. Its rationale goes to the area notes file.
- A new **module** → one line, `path — what it owns`, in the `Modules` list of its area's notes file, whose index row takes the path when no glob there reaches it. A module whose rule binds code outside its own area takes its line in Service layer pattern instead.
- **What a screen carries, the distinctions it must show, and a word locked on it** → `docs/briefs/`, one file per page (#260), and a page that became a dialog keeps its own (#456). A page added, removed or given new content updates its brief in the SAME COMMIT; `offline/screen-briefs.mjs` fails on a page with no brief and on a tone the shared brief does not list. **A screen a design file draws keeps in its brief only what the drawing does not, naming a sentence by its constant's key and a frame by its id (#620).**
- **Every string a screen can render** → nowhere. `scripts/screen-strings.mjs` produces the list on demand (#288), and `docs/briefs/strings/` records only what it CANNOT produce and what no reader can reach.
- **No phase, milestone or branch status, ever.** What has merged is in the git history and in the tracker, and a document that restates it goes stale without anyone noticing.
- **A path this file names in backticks is a present one** — `offline/claude-md-paths.mjs` fails one that does not resolve (#575) — so a record naming a path that has gone belongs in the notes.
- If no area file fits, add one and an index row above it, in the same commit.
- **The audience test decides ties.** A rule whose readers are wider than any one glob stays here; a rule only its own area's editor needs goes to that area's file. That is why "records in this base are not removed as tidying-up" is here rather than in `verification.md`.

**A budget, not a guideline.** An issue's whole delta to this file should sit under roughly 400 bytes — #211's would have been 410 under these rules, against the 8,798 it actually took. `offline/notes-index.mjs` fails the build when this file passes **55,000 bytes**. When that fires, move a section out; do not raise the ceiling.

## What this project is

Replacing an email-and-Excel-based Purchase Request -> Purchase Order -> Invoice workflow (Hanyang ENG, a construction company) with a web app owning the full lifecycle. The core problem isn't any single step but that the three were never connected: the same order lived in a spreadsheet, an email thread, and a vendor's invoice with nothing tying them together, so reconciling what was ordered against what was invoiced was manual and after the fact.

## How the work flows

Site staff talk to a vendor first and get a quotation — that happens outside the app, and it is why a PR arrives with the vendor and the prices already settled. The requester raises the PR with that quotation attached and names an ordered chain of signers. Each signer approves, edits and continues, or returns it for correction to anyone earlier. Full approval generates the PO as a frozen snapshot of the items, the President signs it, and **the order is placed by emailing that PDF to the vendor from inside the app (#281)** — sending it IS placing it, which is why the requester who raised the request may do it as well as the office. The vendor's invoice comes back to office staff, who enter it and reconcile it line by line against the PO.

Three kinds of people, and the distinction is organizational rather than a privilege ladder. **Site staff** are non-Admin Employees: they raise PRs, sign, and withdraw their own. **Office staff** all run with `Is Admin: true`, so gating something to Admin scopes it to the office — invoicing is Admin because invoicing is office work, not because Admin is more trusted. The **President** signs POs; nothing else is role-specific to them. On the assets axis, recording what happens to an asset is a **site manager**'s, marked `Is Site Manager` and not `Is Admin` (#506). Vendors have no account and never touch the app.

What that boundary implies keeps coming up: a decision made before a PR exists cannot be helped by a form inside one (#19), and a status describing something that happens outside the app has nobody to set it (#144).


## Architecture

- Next.js (App Router, JavaScript, Tailwind), deployed on Vercel.
- Airtable as data store only (base: "Material Purchases"). All business logic lives in the backend. Airtable formulas only for pure data transforms, never workflow logic.
- Auth: a magic link, or the code the same email carries (#471), restricted to company email domain, verified.
- **A schema change ships in the SAME COMMIT as the code that reads it**, and how a field is renamed, retyped or made is `docs/notes/data-model.md`'s, which the index sends every schema change to.

## Service layer pattern

One module per rule, and **one rule, one implementation** — see below. The lines here are the modules whose rule binds code outside their own area. **Every other module is a line in the `Modules` list that opens the notes file the index binds its path to** — the path and what it owns, with why further down that file — so a judgment's owner is looked for there before a second is written.

- `lib/mailRedirect.js` — where a mail goes outside production (#633): all but a sign-in to `EMAIL_REDIRECT_TO`, or nowhere. **`lib/email.js:deliver` is the one send and asks it first.**
- `lib/userName.js` — the name a screen prints for a user (#381). **A name field is read nowhere else.**
- `lib/maker.js` — a material's and an asset catalog row's maker, a link to `Makers` read through its lookup (#714). **`Maker Name` is read nowhere else, and a writer names a maker through `lib/airtable/makers.js:findOrMakeMaker` before its own lock.**
- `lib/openScreens.js` — whether the materials screens are open: on every build but production's (#542, #631), the one switch `next.config.mjs` sets at build and the rail reads. **No page, link or action asks it.**
- `lib/variance.js` — variance checks and their acceptance, `VARIANCE_COPY` (#179, #648) and the cent rule (#254, #308, #405); `lib/variance.server.js`, its reads and writes. **Nothing writes a quantity or a currency figure into an item, a document total, or either side of the totals comparison without asking them.**
- `lib/addressChoice.js` — how a form asks where material goes, on both screens that ask (#385, #387). **A request stores an ADDRESS and not a choice.**
- `lib/jobDivision.js` — a job's divisions (#730): its levels, each named by the job, and what may change. **Whether a job has divisions is `hasDivisions`, and which one a record may name `isOnLastLevel`; nothing else reads a level's name.**
- `lib/listFilters.js` — what the four document lists filter by (#324), search by (#325) and page by (#326), and every word the bar and the foot say. **`LIST_PAGE_SIZE` is the one place a page size lives and no screen reads it** — the cut is after the gate and after the bar, so the read stays whole. **A closed set a list renders is a filter when the document or its item rows hold it, and a strip's subject when it lies along a wait.** **A box searches a row's id, second name, vendor and job; `/invoices` trades the last two for its orders' and deliveries' ids (#649).**
- `lib/deliveryAddress.js` — where a delivery arrived (#387): the default, a recorded one's correction (#680) and whether an order ships elsewhere (#679); `lib/deliveryAddress.server.js`, its reads and writes. **A job's address defaults `/prs/new` and nothing else, and a delivery's moves only by that correction, refused below zero.**
- `lib/deliveryStatus.js` — delivered against invoiced against ordered: the judgment, `STATUS_COPY`, the list filters, the worklist order. All three order-scope summaries live here (#311), and `AWAITING_DELIVERY_DAYS` (#263). **Invoices and deliveries meet only through the ordered items both name (#640)**: one side's total fills the other's rows oldest first in entry order (`fillOldestFirst`). **A screen showing an invoice never compares `Due Date` to today (#316)** — `invoicePayment` hands back the verdict and its day count. `lib/deliveryStatus.server.js` holds the two batched walks through `PO Items`.
- `lib/prRequester.js` — who raised a request, and whether a write may take it as the reader's own draft (#440). **Nothing else reads `Requester` off a request.**
- `lib/invoiceVisibility.js` — `seesEveryInvoice` and `getVisibleInvoiceIds`, the walk that reaches `canViewPR` from an invoice. Credentialed. **`seesEveryInvoice` answers only whether the walk can be skipped (#309): payment carries no gate.**
- `app/designValues.css` — the design's values under conventional names, in rem (#462). **A screen taking its look from the design reads a name, never the value — Tailwind's own for the weights, the breakpoints, the blur and the full radius.**
- `app/components/Icon.js` — every mark the design draws from Lucide, its shapes at the release the design draws from and the one frame and line they share (#502). **The one module that draws an icon; a status dot is not one.** **A call names its mark's kind, which is its ink, and colors nothing (#614).**
- `app/components/modalStyles.js` — `MODAL_BACKDROP` / `MODAL_CARD`, the styling of every modal not on `DialogFrame.js`, all on screens the design has not drawn (#258). **Anything that opens over the page — modal or not — opens from the keyboard, closes on `Escape` as well as by its opener, and hands focus back to that opener, or to the page's heading when nothing opened it (#459) or the opener went with it (#458) or is hidden; one its page stops drawing closes (#495). A press on the opener closes it in Safari too, focus left where the press puts it (`useOpenerPress`, #607). A menu draws the focus it moves on opening as `focus-visible` under a mouse, and under a finger only once a key opened or walked it, a row shaded there while held (#501, #578).**
- `app/components/DialogFrame.js` — the frame a dialog on the assets axis opens in (#456), and below the phone's edge Tools 0a's sheet for one marked so (#458), and the search a dialog is built around, at 480 (#520); `lib/dialogFrame.js`, its word and when focus fell. **A submission in flight is the frame's `busy`, handed to all it holds (#469): its submit works, the rest lock, nothing is disabled, and focus never falls out of a dialog left open.**
- `app/components/Controls.js`, `Menu.js` — 0a's controls, the list a field opens (#456), the menu a button opens (#478), and 0n's filter chip, a list's search and 0l's chips (#520), and 1l's toggle chip and segmented row (#527); `lib/controls.js`, their keys and words, which list a typed value shows (#555), where a list opens (#706), and what a button is under a busy form (#469). **A control that acts takes the hand from `app/globals.css`'s one rule, on every screen, and one that does not says so with `disabled` or `aria-disabled` (#501).** **A list shades an option only once a key moves to it, and a refused press takes focus to the first field it refuses (`useRefusalFocus`, #522).** **A field a press can type into takes 16 under `pointer: coarse` (#568).** **A field's × is `FieldClear`, and a press on what a sheet offers takes `keepFocus` (#605) — on a phone every typed field's, at a desk a search's alone (#607).**
- `app/components/UndrawnPage.js` — the box a screen the design has not drawn stands in: the measure its page held, and the mark keeping #519 off it (#258). **No page spells a width.**
- `app/components/TopBar.js`, `BottomBar.js`, `Tooltip.js`, `Toast.js`, `Space.js`, `Dot.js`, `ActivityTrail.js` — a phone's top and foot bars (#463, #473) — **the one thing setting the root's overscroll, only while drawn (#568)** — 0k's tooltip and toast, a space held at a design width, 0e's dot, 0o's Activity marks.
- `app/components/sheetHold.js` — what holds an open phone sheet and the page behind it still (#579). **A sheet reads its height and foot once the page is held, then only as the width changes or the keyboard comes or goes; while one is open the page's scroll is `pageScroll`'s, the document having none.**
- `app/components/ListFrame.js`, `ListTable.js`, `scrollLane.js` — a list's frame and parts (#463), a list on Fill's (#538), and the bar every lane draws. **A row is its own stacking context, so nothing in it rises over the column head (#501).** **Whatever scrolls at a desk on the design's axes draws that bar, since no DOM reading shows a scrollbar (#555).**
- `app/components/listTableWidth.js` — `LIST_TABLE_CLASS`, the width the list tables are held to (#183). **A table on a different page shell declares its own and is not a stale copy.**
- `app/components/FileFrame.js` — how an uploaded file is drawn, and what is said when it cannot be (#331, #422, #433). **A screen showing a file calls it; a second frame or `<img>` for one is a duplication.**
- `app/components/PdfPages.js` — a PDF's pages, drawn by the app (#433). **The one module that draws a page, and the only one that loads PDF.js.**
- `app/components/Instant.js` — a stored instant, drawn in the reader's own zone (#374) in the design's notation (#463). **A time renders in the reader's zone and names none; the one surface with no reader — the order document — names the zone it used.** No Server Component may format one.
- `AIRTABLE_API_KEY` is server-side only and never in the client bundle.

A service-layer function with no caller is verified by nothing — `upsertMaterial` sat unused from Phase 0 to #18 carrying three defects. **An export nothing outside its own file imports now fails a check (#182).**

### One rule, one implementation

Two implementations of one judgment diverge, and catching the divergence then needs a third thing. A duplication is not closed by "leave it as two for now": if there is a real reason to keep two, that reason has to be a **measurable condition**, and the path to merging when it lifts has to be written down.

## Data model

Read `docs/notes/data-model.md` before touching `lib/airtable/**` or a field or a table — it holds every table's fields, their link topology and the Unit list.

### Screen words and the fields behind them

**A screen word is not a field name**, and a code identifier may diverge from the field it reads on purpose. Before naming a field, a screen word or an identifier, read `docs/notes/naming.md` — it holds the word-to-field table, the conventions (`X ID` / `X Label` / `X Date` / `X At`, a checkbox takes a participle, a subtraction is named for what it subtracts, plain `Qty` for a row's own quantity, a second link between two tables names its role `(as …)`) and the divergences that are deliberate.

- **A CONCEPT WITH A TABLE BEHIND IT TAKES THAT TABLE'S NAME, AND NOTHING ELSE MAY BORROW THE WORD.** `Deliveries` → a delivery, never a shipment or an arrival; `Invoices` → an invoice, never a bill; `PR Edit Requests` → an edit request, and `correction` is owned by no table since #333 — what bars it for material bought before its order is now the screen's own word for a send-back (**retroactive request**, #674). Where no table owns the word, `naming.md` records the one that wins — which is why it is `ordered item` and not `PO item` — and a deliberate divergence is a row in the same table with its reason. Where the participle will not carry a transitive sentence the verb is `charges` — `No invoice charges this order yet.` — never `invoices`, and `charges` is a verb ONLY: an `Invoice Items` row is an **invoice item**, never a charge (#303). **Identifiers are bound and were swept in #227**, and `offline/line-vocabulary.mjs` inventories the ones that legitimately keep a barred stem, with a reason each. What no check can hold is prose, which is why the rule is here.
- **A CHILD TABLE TAKES ITS PARENT'S NAME, AND AN APPEND-ONLY EVENT TABLE ITS SUBJECT AND `Log` (#333)**; the `TABLES` key is that name in SCREAMING_SNAKE (`offline/table-field-names.mjs`). A screen word the schema term may not follow back is an entry in `docs/briefs/design-copy-findings.md`.
- **EVERY DOCUMENT LIST HEADS ONE COLUMN `Job` AND CARRIES THE JOB ALONE IN IT (#314).** Held by `offline/job-column.mjs`.
- **A WORD THE DESIGN CHANGES IS SWEPT IN THE SAME COMMIT.** Screens are implemented one at a time, so the string left on another screen leaves the app half in the old word, and a check under `scripts/tests/offline/` holding it by value guards a word the app no longer says while passing. `scripts/screen-strings.mjs` finds the screens; a grep of that directory finds the checks.
- **EACH ITEM TABLE'S ROW TAKES ITS OWN TABLE'S NAME IN THE SINGULAR (#303)**; the modifier drops where no second kind of item row is in the string, and **a sentence naming two carries both**. A label takes its screen's subject, so every items table stays headed `Items`. Held by `offline/item-row-nouns.mjs`.
- **AN ACTION SAYS WHAT IT DID BY ARRIVING, AND NO SCREEN READS A CONFIRMATION OFF THE URL (#321)** — a parameter saying so outlives the sentence and shows a stranger a confirmation for an act they did not take. Two screens keep a line because their action lands on no document. `offline/url-parameters.mjs` inventories every parameter and holds both directions. A registration that wrote everything also says so in a passing toast, read off a tab-storage mark and never the URL (#617).

## ID generation (lib/idSequence*.js)

`docs/notes/id-generation.md` holds the counter rule, the daily families and the child relations.

- **A mint reads its table again after its write and moves a colliding row before it returns (#684), so a `createFn` creates its rows and answers with them, and no ID becomes a link, an address, a sentence or a label before the mint has returned.**

## Querying parent/child data

`filterByFormula` cannot match a link field against a record ID. Read the parent's reverse-link field via `.find(parentRecordId)` (`getLinkedRecords()`), never filter the child table directly. **The children themselves are read in one query per 50 ids, never one `find()` per child (#193)** — `findChildRecords`, which keeps the link array's order and throws on an id that does not resolve. Exception: `materialPrices.js:getMaterialPrice` uses the `Material Record ID` / `Vendor Record ID` lookups, because a price row is keyed by two links and has no parent whose reverse-link would do.

**Client bundle safety — an import is an execution.** No `"use client"` file may import anything that reaches `lib/airtable/`, `lib/airtableOps.js` or a module that throws at load, at any depth. **A rule split across this line is a pair (#184): `x.js` holds its judgment and words, `x.server.js` every read and write it makes, a write's fresh re-read too.** Nothing tree-shakes away a dependency whose evaluation has side effects, so a pure helper in a credentialed module has to MOVE rather than be imported selectively. `next build` catches it only for `lib/email.js`, which imports `server-only`. A `"use server"` file is a boundary, not a dependency. Enforced by `offline/client-import-safety.mjs`.

**Formula injection — every interpolation escapes.** The one escape is `lib/airtableFormula.js:formulaString`, and every interpolation in `lib/` and `app/` goes through it or through a whole-formula builder from that module. Enforced by `offline/formula-escaping.mjs`, which fails closed.

**Every write by record id goes through the BATCH form of `update`/`destroy` (#444)** — the single-record forms perform on the id's own row whatever table is addressed (`destroy` unconditionally), the batch forms refuse a foreign-table id, so a single-record `base(...).update`/`destroy` fails `offline/write-by-id-table.mjs`.

**Every Airtable operation is counted** (`lib/airtableOps.js`); only one inside a `withOpsLabel` scope is attributed. An unlabeled screen has no before and after.

**EVERY ENTRY POINT OPENS A SCOPE, and a new page, Server Action export or Route Handler method that opens none is a failing check** (#224). The label is derived from the ROUTE and the export name rather than chosen — `withOpsLabel`'s own doc has the four forms — and `offline/airtable-ops.mjs` fails a mismatch, so a typo cannot become a bucket. The unit is the EXPORT, never the file.

Read `docs/notes/airtable-access.md` before changing any of the three.

## Concurrency: withKeyLock()

`withKeyLock()` serializes a read-then-write within one process or invocation ONLY, so a double-submit still needs a frontend disable-on-click guard. **Two locks are never nested** — a writer needing a second one takes them in sequence, as `lib/materialsCache.js` does. Which call sites take it, and why the two material locks use different keys, are in `airtable-access.md`.

## File uploads (Vercel Blob -> Airtable)

Every user file is written to Vercel Blob first and then handed to Airtable as an attachment URL, which Airtable fetches to keep its own copy. **Airtable's copy is the copy of record.** `lib/blobIngest.js:confirmIngestThenDelete` owns the sequence.

- **Airtable's own attachment URLs die at a wall-clock instant, so nothing durable may store one and NO SCREEN RENDERS ONE (#331)** — a file is served by `/api/files`, which re-reads per request. **Re-submitting one as an attachment is data loss.**
- **One size ceiling for every user upload, minted into the token and never compared after the bytes land** (#146) — a refusal that measures late leaves an object to clean up, and a multipart request is refused outright because the signed ceiling does not bind one.
- **Every attachment url is on our own Blob store (#438).** An action handed a caller's url refuses any other before its first write; the writer throws as the backstop. Held by `offline/file-source.mjs`.

Read `docs/notes/uploads-and-drafts.md` before changing an upload path or `persistPRFromForm` — it holds the ingest sequence, the confirmation signal, the poll figures and the writer counts.

## Auth (lib/auth.js, lib/session.js, lib/email.js, lib/authz.js)

- How a sign-in works — the link and the code, the session, the cross-origin refusal and the environment variables — is `docs/notes/authorization.md`'s, under `Auth`.
- New signups always land as plain Employee (`Is Admin: false`) and **with no name** — `requireUser()` sends a nameless reader to `/login/name` (#381), then one with no job who is neither Admin nor President to `/login/jobs` (#554); promotion is a manual Airtable edit.
- **There is no user-creation screen.** A Users record appears as a side effect of a first sign-in, by link or by code, and in no other way. `Assigned Jobs` has two writers, `lib/airtable/users.js`'s additive `addAssignedJob` and `assignFirstJobs`, which writes only a row holding none (#554).
- The product is named in one place, `lib/productName.js` — not the company's legal name, which is `lib/poPdf.js:HYE_BUYER_NAME`. `offline/product-name.mjs` fails on any superseded name under `app/` or `lib/`, and on `PRODUCT_NAME`'s value appearing as a literal outside its own module.

## Route protection (lib/authz.js)

**Operating convention:** office staff run with `Is Admin: true`; a non-Admin Employee is site staff. Gating an endpoint to Admin scopes it to the office, not to a higher trust tier.

- `requireUser()` / `requireAdmin()` are for Server Components and Actions; both redirect to `/login` with no session, and `requireAdmin` returns `{ authorized: false }` for the caller to render. **`requireRole` and `requirePresident` are internal to `lib/authz.js` (#182)** — a President gate is `withPresidentAction`. Route Handlers cannot use these — they call `getActiveUser()` or `requireAdminApi()`, which return the user or a 401/403 `Response`.
- **A SIGNED-OUT READER RETURNS TO WHERE THEY WERE (#373).** `requireUser()` carries the address into `/login`, and the sign-in flow hands it back. `proxy.js` stamps that address and **gates nothing** — authorization stays in the page.
- **A LAYOUT GATES NOTHING AND STARTS NO USER READ (#478).** Next keeps a layout across the navigations under it, so its gate would guard the first page only; one that draws who is reading takes the page's own read through `takePageUser()`. Held by `offline/authz-structure.mjs`.
- **Gate a new endpoint with a wrapper**, not a bare call: `withAdminApi`, `withAdminAction`, `withPresidentAction`, `withSiteManagerAction`. A wrapped export cannot run its body unauthorized, because the body is an argument the wrapper decides whether to call.
- **A `withAdminAction` refusal follows the call site (#185):** an action whose every call site BINDS the return returns `{ error }`, and one any call site invokes without binding throws — `useActionState` and an awaited call observe a return, a bare `<form action>` discards it. It is a conjunction, so a non-binding caller is the thing to change. Held by `offline/action-refusal-shape.mjs`.
- **A REFUSAL ABOUT THE PAGE BEING OUT OF DATE REFRESHES AS IT REFUSES (#378).** An action that only returns re-renders nothing, so the sentence is the one true line on a screen contradicting it; `refresh()` carries it and a fresh render together, where `redirect()` would drop it. Not where a re-render would cost the reader typed input.
- **A READ STATE IS NEVER REPLACED BY THE CONTROL THAT EDITS IT (#318).** A control may be absent for a reader who may not act, or closed for one who may; the fact it edits is stated either way and never twice.
- **Caller obligation for the flag helpers:** `requireAdmin()` only *reports* the decision. A caller that does not act on `{ authorized }` protects nothing.
- **Re-authorization rule:** every directly-callable endpoint re-authorizes to the level of the strictest page that renders its UI. A page being the only caller is not a substitute — Route Handlers and Server Actions are reachable directly.
- Any route or action that fetches a caller-supplied URL, or hands one to Airtable, restricts it to our own Blob store, independent of auth.
- **Role-scoped:** `app/admin/**` and the invoice write paths (both forms and every invoice action) are Admin-only; the assets axis's eight actions are a site manager's (#506, #533, #598, #601), and `/asset-catalog` and its four actions the office's (#527, #552), as is an asset's job change (#583).
- **Row-scoped, not role-scoped:** `/prs`, `/prs/[prId]`, `/pos`, `/pos/[poId]`, `/invoices`, `/invoices/[invoiceId]`. All need only an active session to reach, then decide per record through `canViewPR` — for the invoice routes via `lib/invoiceVisibility.js`, which owns the walk and no predicate of its own. **A refusal renders the ordinary not-found text**, a write's too: never confirm that a record exists outside someone's scope.
- **Enforced by `offline/authz-structure.mjs`**, which enumerates every `app/api/**/route.js` and every `"use server"` export and requires each to be wrapped or listed as an exemption with a reason. A stale exemption fails. An exemption's per-record comparison is held by `offline/owner-before-write.mjs` wherever a request is read by id (#440).

- **A NEW SURFACE THAT SHOWS A PR, A PO OR AN INVOICE GATES PER RECORD, NOT PER ROLE**, and it does so by calling `canViewPR` — never by writing its own comparison. This is the rule most easily missed, because adding a route touches no file under `lib/authz*.js` and nothing fails when it is skipped: the page simply shows everyone everything.

Read `docs/notes/authorization.md` before adding an endpoint, an exemption or a visibility clause.

## Utility scripts (scripts/)

- `npm test` runs the whole offline tier and CI runs it on every pull request and every push to `main`; `npx eslint .` is a second CI job and stays clean, a rule this repo deliberately breaks taking a scoped disable with its reason rather than a tolerated error (#187). **It resolves names under `scripts/` since #426**, against Node's globals alone. **An unread binding may still be load-bearing**, so read one before deleting it.
- **Every run reaches the test base unless it names the live one (#534)**: `AIRTABLE_BASE=live` per command, or the production deployment; a preview may not name it (#681). A schema change goes to the test base first and to the live one once Soo approves.
- **Do not run a `verify-*.mjs` casually** — one run costs hundreds of Airtable operations.
- **Dummy records on the test base are deliberate, not leftovers; the live base holds none since #537**, and every `scripts/demo/` script that writes refuses it. Nothing in either base is to be removed as tidying-up.
- **`Assets` and `Asset Log` on the live base are the site's real records (#531)**: no script, check or browser walk writes or deletes a row of either, and a script that could asks `scripts/protectedTables.mjs` and stops first. One script is excepted, each request judged as it leaves: `scripts/import/ran/import_site_assets_544.mjs` (#544), creates shaped as a registration's and deletes of its own ledger's rows.
- **What a green CI run does NOT mean:** that authorization is enforced, or that anything rendered. Source shape is not execution — a gate inside `if (false)` satisfies a structural check — and this tier never opens a page, so a column that does not appear, a width that wraps and a field that reaches the browser are all invisible to it. Those are checked in a browser with the two fixture accounts and the finding written into the PR. Green means nothing cheap regressed.

Read `docs/notes/verification.md` before adding a check, a script or a seed — it holds the directory map, the tier boundary and where a new check goes, the exit codes, the fixture-cleanup contract and its run tag, the two permanent fixture accounts, the anti-vacuity rule, and why an Airtable formula or rollup is outside CI entirely.

## Git workflow rules

- Never commit to main, nor to `test-deployment`, which a workflow keeps at main (#681). One branch per issue: {issue#}-{short-desc}.
- Commit format: `{type}: {description} (#{issue#})` — feat / fix / chore / refactor / docs (project markdown/CLAUDE.md changes) / test (changes under scripts/tests/).
- PR description must include `Closes #{issue#}`. Squash merge — PR description becomes the final commit body.
- PR title is the representative commit's subject. Body opens on `Closes #{issue#}` — no issue summary before it — then four sections: **What this delivers** (a list of what changed), **Key design decisions** (a paragraph per decision, bold lead-in, five paragraphs at most), **Testing** (a table of check and result), **Not in this issue** (what a reader would look for and not find, and where it went).
- **A decision earns a paragraph only if somebody who does not know it could undo it.** A reason that strengthens a conclusion rather than holds it up is cut, and a measurement recorded in a docstring or the area notes is cited rather than repeated.
- `Testing` carries only what was actually verified, and carries no methodology and no sentence that would read the same on every branch — how a session was minted, how an empty state was reached, that new copy was re-read against the ban lists. What was not verified is left out rather than disclaimed. Nothing is described as finished, complete, done or deployed — `implemented and merged` is a fact about the branch.
- A doc-only PR with no issue omits the `Closes` line and says so in its first line. The body itself goes in pr-body.md at repo root, gitignored alongside commit-msg.txt.
- Issue title is a plain noun or verb phrase — no closing period, no commit-type prefix. Issue body is one or two paragraphs of prose: no subheadings, no bullets, no line breaks inside a paragraph, and it says WHAT changes rather than how.
- **The body is what the issue IS, stated without a tense, so it has to be true now** — a changed scope or decision, or an implementation that diverges from it, is fixed IN the body. A comment is what the issue is NOT: a finding from another issue's work, a measurement, a record of what was observed at the time. The test is whether the sentence still reads as true and useful with no date attached to it. When a comment makes the body stale, the body is edited and the comment stays.
- Line-wrap commit bodies + PR descriptions at 72 chars, table rows and fenced blocks included, and NEVER inside a backtick span — wrap around it. A span too wide even without its backticks moves to a fenced block — a COMMIT-MESSAGE escape only, since a PR body is copied whole into a web form where a fence breaks, so a PR body splits the span or rephrases instead. `scripts/wrap-72.mjs` is that rule executable (`--check` reports without rewriting), and its output is read rather than trusted: it passes table rows through untouched, since wrapping one breaks the table, so keep cells short and move long explanation to prose under the table; and it reflows list items, which has altered a marker before now. Prompts/comments don't need wrapping.
- Wrap literal `<tag>`-looking text in backticks in PR descriptions; write an issue reference as bare #num so GitHub autolinks it.
- If an issue is already covered by other work, comment explaining why, then close — never silently close via Closes #.
- Milestones = Phases (0-6) or standalone cross-cutting milestones. Stay scoped to the current issue's Milestone unless told otherwise.
- **A comment or doc line that is FALSE about the current code or base is corrected on sight (#181)**, in whatever commit found it, rather than filed as a follow-up. It changes no behavior, and deferring costs more than fixing: an entry someone has to read, triage and schedule. **The boundary is falsity against improvement** — correcting a lie is maintenance, making a comment better is scope. Anything that changes behavior, moves code, or needs a judgment about what the right answer is stays out of scope as before.
- Don't open a PR unless asked. Never commit yourself — write commit-msg.txt at repo root (gitignored), user commits manually.
- Neither commit-msg.txt nor pr-body.md carries a `Co-Authored-By` line or a line naming the tool that generated it.
- All GitHub content, project markdown, and web-app-facing text is English regardless of conversation language.
- **That English is US English** — prose as well as identifiers, and in code comments as much as in user-facing copy. `behavior`, `judgment`, `canceled`, `labeled`, `catalog`, `gray`, `normalize`, `license`, `while` (not `whilst`). The one thing it does NOT reach is a value that belongs to something outside this repo — an Airtable select option, a dependency's package name (`@img/colour` in `package-lock.json`), a third-party field or CSS keyword — where the external spelling is the correct one and changing it breaks a lookup rather than fixing a style. Enforced under `app/` and `lib/` by `offline/us-english.mjs` (#215), which is scoped there so that documentation — this line included — can cite a form without being excused for it.
- **Every text this repo puts on GitHub uses the repository's vocabulary** — issue titles, bodies and comments, PR titles and bodies, commit messages. Same words as the code and the docs, for the same reason: one thing named twice is two things to whoever reads only one of them.
