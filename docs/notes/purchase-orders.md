# Purchase orders — the reasoning

Governs what CLAUDE.md's index binds to this file. **Read this before editing there** — CLAUDE.md carries only the rules that bind code outside this area; the derivation, the evidence and the alternatives weighed are here.

Its first sections were moved verbatim out of CLAUDE.md — the migration was audited line by line and the result is in the pull request that created this file — and later issues have added to them and corrected them since.

### Modules

Each module this area owns, with what it owns — moved here from CLAUDE.md's Service layer pattern, which keeps only the modules whose rule binds code outside their own area. Why each owns what it does is in the sections below.

- `lib/poItemQty.js` — what leaves an order open: `uninvoicedQty`, `hasUninvoicedQty`, `countsAsOrdered`, and `hasUninvoicedItems` per order.
- `lib/poListView.js` — the PO list's Status text, its empty states, and both strips above it (#176, #295), the second leaving out a retroactive request's order (#674).
- `lib/poDocuments.js` — an order's two document lists: the invoices charging it and the deliveries filling it, and `PO_DOCUMENTS_COPY`.
- `lib/poWithdraw.js` — the PO-withdrawal predicate, both voices of its copy, and the guarded write.
- `lib/poSend.js` — sending a signed order to the vendor (#281): `PO_SENT_STATUS`, the refusals — a retroactive request's order among them (#674) — and the screen and mail copy. `SIGNED_NOTICE_COPY` (#290) is the mail telling the requester to place it.
- `lib/poQuotations.js` — the quotations an order's document carries (#40): every one, in `Quotation ID` order, told apart by contents, each turned into pages, and the refusal naming one it cannot append.
- `lib/poDeliveryAddress.js` — the address an order freezes (#386): read from the request and never from the job.
- `lib/poUnsigned.js` — `isPOUnsigned` and the signal wherever an order is offered for an invoice (#198). `AWAITING_SIGNATURE_COPY` (#292) is the mail asking the President to sign.
- `lib/poPickerOptions.js` — which orders one slot's PO dropdown may offer (#242).

### Purchase order list (#168)

`/pos`. Before it, a PO was reachable only through the PR that generated it, and `/api/pos/search` is Admin-only. Delivery status is **not** here — that is #169, which needed this page first.

- **`getAllPOs()` MEANS "EVERY PO, NO STATUS FILTER", AND THE NAME WAS REBOUND TO SAY SO.** Until #168's first commit it meant "every PO except Awaiting Signature and Withdrawn"; that reader is now `getPOsExceptWithdrawn`, with a filter narrowed to one status. The rename measured the old name at **zero occurrences** across the repo before this one reused it, so the two meanings never coexisted in a single tree — that measurement lives only in the renaming commit's message, since this commit re-creates the name.
- **HAVING NO FILTER IS THE CONTRACT, and `offline/source-shape.mjs` asserts it** (`getAllPOs` builds no `filterByFormula`). The failure mode is the reason: a list shows what it shows, so a status condition added here would make rows stop appearing with nothing on screen to say any were withheld. Every status belongs — `Awaiting Signature` is the President's own worklist, and `Withdrawn` is kept on record (#138) exactly as the PR list keeps withdrawn PRs (#122).
- **Access is the PR list's, not the invoice list's.** Any active session reaches the page; each row is gated per record by `canViewPR` against the PO's parent PR — the same shared rule `/pos/[poId]` uses. A refused row is simply absent, and a PO with no parent PR is refused rather than shown. `/invoices` differs because invoicing is office work; a purchase order is not.
- **Columns: `PO ID · Vendor · Job · Total · Status`.** No requester column: a PO carries no requester of its own (#138) and the PR list already answers that question, so adding it would spend a column and a query on a fact belonging one document upstream. `Job` comes from the parent PR, since a PO has no such field — through the PR's own `Job` link, a lookup until #708. **The header read `Job / Line` until #280 and held the same two fields under #280's name until #314**, one cell from two fields separated by a middot, which was /prs's shape for the pair; #314 took the second field off every list. **The removal is measurable and was measured** — the second field's table was the page's seventh read and the page is six now, verified in the browser at 9 total against 10.
- **SORTED BY `PO ID` DESCENDING, SERVER-SIDE, AND THERE IS NO DATE COLUMN — the same shape as `/invoices`**, which sorts by `Invoice ID` and shows only dates that are other facts. A PO ID is `HYE-PO-YYMMDD-##`, fixed width and zero-padded, so a plain string sort gives chronological order and the within-day sequence; `InvoiceForm.js` already states that property of this exact format. A `Created` column was there first, on the argument that a list should show the field it sorts by — **`/prs` is the counter-example that retired it**: it sorts by `Created At` and has no date column at all, and `/deliveries` hides its `Created At` tie-break too. Showing the sort key is not this repo's rule. **Consequence on the demo base:** hand-made fixture IDs like `HYE-PO-TESTQA-01` have no date segment, so `T` sorts above any digit and they head the list. Unreachable in production — `mintDailyId` (#164) can only mint the dated format — and the ID prefix is the one thing nobody can backdate, which is why it is the safer key than `Created Date` (the demo seeds backdate that field after generation).
- **A withdrawn order dims the WHOLE ROW**, in #122's classes so the two lists read alike, and its PO ID link inherits the muted color and stays clickable. Terminal but on record (#138), so dimmed rather than hidden.
- **Status renders the field verbatim and carries NO DATE**, which makes the column a closed set of three a reader learns once — the property #166 identified as the difference between a list cell and a sentence. It showed `Signed 2026-07-27` and `Withdrawn 2026-07-27` first; both went, and neither fact is lost: when a PO was signed is on `/pos/[poId]`, and the list already carries `Created` for the date it is scanned by. **There is deliberately no separate Signed column** — it would be blank for every unsigned and withdrawn row and the declared widths already spend all 832px, so a seventh would take its width from Vendor, the one column with nothing to spare. **`Awaiting Signature` gets no warning and no emphasis** — an unsigned purchase order is an ordinary state of one. The combination worth flagging is "unsigned AND already invoiced", which belongs to the invoice screens and is its own Phase 3 issue. `offline/po-list-view.mjs` asserts the label carries no marker. #19's `statusTag` is deliberately NOT reused: that rule shows only exceptions and stays silent for Signed, which would leave most rows blank in a column headed Status.
- **Newest first** by `Created Date`, tie-broken by `PO ID` descending, undated last — the same chain and reasons as `sortHistoryRows` (#19) and `sortCandidates` (#162). A signature-first default was rejected on #166's precedent: the default list stays newest-first and a *filter* provides the worklist ordering.
- **Three empty states, because they are three different facts.** Nothing on the base ("No purchase orders yet…"), nothing visible to this viewer ("No purchase orders to show. You see a purchase order when you can see the request behind it."), and nothing matching the filters. **The word `yet` is what would make the first false for the second case**, so only one message carries it; the check asserts that. Order is load-bearing — `filtered` is tested last, or a viewer who can see nothing would be told to adjust filters that cannot help them.
- **THE JOB FILTER'S OPTIONS COME FROM THE VISIBLE ROWS, NOT THE VIEWER'S ASSIGNMENTS, which is a deliberate divergence from `/prs`.** There the options are assigned Jobs, so a PR visible only through `canViewPR` clause 5 or 6 — a signer, or a correction recipient, neither of which implies assignment — appears in the list and cannot be filtered to. CLAUDE.md already recorded that as a known inconsistency whose fix is a UI decision; this is that fix, made where the page is new rather than by changing `/prs`. It leaks nothing: every job named is already on a row the viewer can read.
- **SIX OPERATIONS, NONE PER ROW — but stepped, not constant.** `requireUser` (1 find) + `getAllPOs` + `getAllVendors` + `getAllJobs` + `getPRsByRecordIds` + `getApprovedPRs` (#176's, the sixth). **A seventh read went with the column in #314**, and it bought one thing: a second name for a column and for the two strips that copied its shape. Nothing on the screen reads that table now, so it is not fetched — the read went with the render rather than outliving it, which is what `offline/job-column.mjs` holds. Four of those are selects, which Airtable pages at 100 rows, and the batched PR read chunks at 50 ids — so the count rises one query per 50 or 100 records and never with the number of rows rendered. `getLinkedRecords` is used nowhere here: it re-finds the parent on every call, which is why `/prs/[prId]` reads one PR five times. `#190`'s counter measures selects per PAGE for exactly this reason.
- **Table widths are declared (#166's rule) but measured for the columns of the day.** The invoice table's 52rem came from its own seven and does not transfer. Measured at 14px/20px Arial plus the 8px `pr-2` when the table had five: Job (two values then) 184, PO ID 149, Vendor 124, Status 117, Total 79 — 653px of the 832px available. Three columns are bounded by construction and take what they need; **the remaining 27.5rem was split between the two nobody controlled**, Vendor and the Job cell, both human-entered — 192px and 248px, the larger share going to the cell that carried two values and a separator. **PO ID was first sized by counting characters against the invoice list's ID and 38 of 40 rows wrapped**, because a PO ID carried a four-digit year then (the one exception to the 2-digit convention) and rendered at 141px; **Vendor takes all the slack**, being the only column whose content nobody here controls. **#313 TOOK TWO CHARACTERS OFF THAT STRING AND THE COLUMN WAS NOT RE-CUT** — the 141px is what an 18-character id measured, the id is 16 characters now, and re-measuring to reclaim the difference is the design pass's re-cut rather than a migration's. The figure is left as measured and labeled as of its day, which is the same treatment the census dates in `id-generation.md` get.
  - **THAT PAIR IS DOWN TO ONE SINCE #314.** The column heads `Job` and carries a job code, which is a house format of about ten characters and bounded by construction like the PO ID beside it — so it narrowed 12.75rem to 5.75rem, the width `/deliveries` and `/invoices` also declare for the same value, and Vendor is now the only column here whose content nobody controls. **Nothing was redistributed**, which is #235's and #311's call applied in the other direction: a column carrying one value takes one value's width, and handing 7rem to a neighbor is the pixel judgment those two declined to make twice. The row is 58.25rem against the page's 52 and still scrolls inside its own container — measured in a browser at 932px, `Job` one line at 92px.

### Delivery status on purchase orders (#169)

How much of an ORDER has been delivered, on `/pos` and `/pos/[poId]`. A third axis in `lib/deliveryStatus.js` rather than a caller of #166's: `summarizeInvoiceStatus` judges on `invoicedNotDelivered === 0`, so its denominator is the invoice, and `orderedItemStatus` is built around invoiced quantity and the within/beyond split. Same question, different denominator, so `orderedItemDelivery` / `summarizePODeliveryStatus` are siblings.

- **IT READS THE `Delivered Qty` ROLLUP AND NEVER `Delivery Items` — the opposite of what #166 does one level up, and the difference is what each screen needs.** #166 reads rows because it reports within-order and beyond-order delivery as two facts and only a row carries `Over Delivered`; #169 asks one question, for which the sum is the whole answer. That costs one already-fetched field instead of a level of rows.
  - **The rollup is sufficient because of WHERE an over-delivery row attaches, which was verified in code rather than assumed.** `planDelivery` fills each candidate to capacity before moving on, so a surplus exists only once every candidate is full; both branches attach that row to an ordered item already at its `Qty` (the last ordered item filled, or the last ordered item in the order when nothing had room). #167's re-attachment preserves it on both sides — the original ordered item loses a row it did not need to be full, and the overage ordered item's `Qty` was the excess exactly (`lib/overage.server.js` created it with `qty: row.qty`). #674's attach step took its place and moves whole over-delivered rows only up to what it attached, so it leaves the retroactive order's ordered item no fuller than its `Qty` either.
- **The three chip words are the invoice axis's, verbatim, and the rule applied is one name per fact.** The predicate is identical — how much of what this document asked for has been delivered — and the denominator that differs is supplied by the row the reader is on. A fourth vocabulary would only make a reader ask what the difference is, which is #166's own argument for sweeping `arrived` to `delivered`. The two sets never share a screen. `STATUS_COPY.column.po` is a separate object all the same, because the dash is not the same fact on both axes.
- **THE DASH IS `nothing-ordered`, NAMED AFTER THE PREDICATE THAT PRODUCES IT.** `countsAsOrdered` empties the judged set for an order with no items AND for a withdrawn one, whose every ordered item has `Ordered Qty` 0. Naming it `no-ordered-items` — then the invoice axis's word, and since #278 nobody's — would have described the case that has never occurred here (**an order holding no items at all**) while silently covering the one that has (**a withdrawn order**). A withdrawn order has not lost its items; it was ordered and called off, and `Awaiting delivery` would have site staff waiting on material nobody will ship. The judgment is `countsAsOrdered`, never a status string.
- **It counts ordered items, not quantities**, under the same constraint that forces `summarizeInvoiceStatus` to: a PO's items carry different Units, so adding their quantities produces a number of nothing. `anyDelivered` is separate from the completed count for #166's measured reason — a one-item order of 13 with 10 delivered is `Partly delivered`, not `Awaiting delivery`.
### The payment column (#311)

`/pos` carried an order's status, vendor, job and total and nothing about what had been charged against it or paid. The order's own page already folded the invoices charging it and marked each one, so the fact existed a level down; this lifts it.

- **`paid` IS NOT A FACT AN ORDER HOLDS, WHICH IS THE WHOLE ISSUE AND NOT A CAVEAT ON IT.** An order is charged by several invoices and an invoice charges several orders — both are real on this base: `HYE-INV-260819-10` charges two orders, and `HYE-PO-260819-19` and `-22` are each charged by two invoices. So the column states something about the DOCUMENTS: every invoice charging this order is paid, or some are, or none is. What it may not state is that the order has been paid for.
- **#233's RULE BINDS HERE, AND WHAT IT FORBIDS IS A FIGURE RATHER THAN THE MARK.** `lib/poDocuments.js`'s header says no entry may hold a document's own total, because a money figure beside a purchase order invites addition against the order's total and one invoice can charge two orders. The mechanism is the ADDITION, and `Paid` is a per-document boolean with no partial-payment field behind it, so a paid invoice is paid in full and the aggregate is exact. What the rule does reach: **this axis carries no figure at all** — no amount, no count of invoices, no day count on the badge. The first is #233's outright; the second and third are its reasoning one step on, since a count belongs to a set the row does not show and a day count belongs to one invoice while the badge is about a set.
- **THE EMPTY SET IS THE TRAP AND IT SAYS NOTHING.** "Every invoice is paid" and "none is paid" are both vacuously true of no invoices, so an order nothing has charged would read as whichever the arithmetic reached first. It gets the dash. A withdrawn order lands there without a clause of its own — it cannot be invoiced, so nothing charges it.
- **A PARTLY-INVOICED ORDER CAN READ `Paid`, AND THE COLUMN BESIDE IT IS THE ONLY THING THAT MAKES THAT HONEST.** 40% billed and that invoice settled is `Partly invoiced` `Paid`, both true. Read alone the payment cell says the order is finished with. #235 put the two chips adjacent for its own reasons and this is what that adjacency is now load-bearing for; `docs/briefs/pos.md` records it as a thing a redesign may not separate.
- **LATENESS IS A SECOND AXIS, NOT A FIFTH VALUE, AND ONE CASE DECIDES IT.** An order charged by one paid invoice and one late one is `Partly paid` AND overdue; a closed set has to pick one and either pick throws away something the reader came for. So `⚠ Overdue` is a badge composing with the two unpaid chips — #166's own rule, that a second fact composes with a chip instead of enlarging its set. It reads as a word rather than as a `!`: #232 retired `QualifierMarker` from the invoice list because a reader met the normal word first and had to hover for the one that mattered, and that objection is to a tooltip, not to composition. A paid set cannot be late, which is what keeps the badge composable with two chips and not three.
- **`dueDate < today`, SO THE DUE DAY ITSELF IS NOT YET LATE** — `lib/authTokenState.js`'s `expiresAt < now` one field across. `today` is a PARAMETER, which is `daysWaiting`'s shape and its reason: the offline tier pins every boundary without a clock. Both pages take the server's day once, so no two rows are judged against different days.
- **`Due Date` HAD NO JUDGMENT READING IT BEFORE THIS, AND THAT IS WORTH KNOWING BEFORE TOUCHING THE FIELD.** Four places read it and all four print it: the invoice list's column, the invoice detail's line, and the two forms that write it. Nothing compared it to anything — not to today, not as a sort key. **#311 is its first reader as a fact.** It is also OPTIONAL on both write paths — neither form marks the input `required` and neither action refuses a blank, unlike `Issue Date`, which both do — so an invoice this axis cannot judge for lateness is an ordinary record. All 23 rows carry one today because the seed filled them; that is not a guarantee. A blank is not overdue, which is #263's call on a null wait carried across.
- **ONE JUDGMENT, TWO SCREENS, AND THE MUTANT IS QUIET BECAUSE BOTH HALVES KEEP WORKING.** If the list computed its cell one way and the order page marked its invoices another, a reader could meet `Paid` on a row, open it, and find an unpaid invoice underneath — two answers, each right on its own screen, nothing failing. So `summarizePOPaymentStatus` is the only rule and `/pos/[poId]` renders the same chip beside its `Invoices` heading, over the invoices it already read. `offline/po-payment-column.mjs` holds four properties: both screens call the two shared functions, neither names `dueDate`, both render both named slots, and the invoice level is gathered from the gated rows. **Mutation, measured:** writing an own rule into the list fails three checks — the two shared-function assertions plus `PAID_READERS`, because an own rule has to name `.paid` and that forces registration; widening the gather to `pos` fails one.
- **AN AIRTABLE ROLLUP WOULD HAVE MADE IT FREE AND WAS REJECTED FOR A REASON THAT IS NOT COST.** A `Invoice Items."Invoice Paid"` lookup plus a `PO Items` rollup gets the answer at zero operations, and ALL/ANY over invoice items equals ALL/ANY over the distinct invoices behind them because the value is a per-document boolean. What it cannot do is be shared: the order's own page must read the invoice records anyway, since it lists them with a badge each, so a list judging from a rollup would be the two screens computing one fact two ways — the divergence above, built in by construction rather than left as a hazard.
- **COST: `/pos` GOES 8 TO 10, AND NEITHER IS PER ROW.** Measured on this base (36 orders, 38 ordered items, 25 invoice items, 22 invoices): `Invoice Items` list 1 and `Invoices` list 1, each one query per 50 ids, so the page steps with the number of INVOICE ITEMS and INVOICES rather than with the rows it draws — the same step `PO Items` already had. Both return early on an empty id list, so a set of orders nothing has charged pays for neither. **`/pos/[poId]` measured 14 before and 14 after**: it already read both levels in exactly this shape (#235), which is also what lets the two screens fold one judgment. `getPOItemsByRecordIds` gained the `Invoice Items` link array, free — `findByRecordIds` passes no `fields`.
- **THE EIGHTH COLUMN DOES NOT RE-CUT THE BUDGET EITHER, WHICH IS #235's CALL APPLIED A SECOND TIME.** The declared widths now sum to 65.25rem (1044px) against the 832px the page has; the table is inside an `overflow-x-auto`, so what widens is the scroll in that container and nothing is truncated. Same 6.625rem as its two siblings, and the badge STACKS under the chip so the cell needs the wider of the two rather than their sum — measured at 1280px, chip 57px and badge 68px inside 106px, the stacked pair 38px against a 30px single-line row.
- **TWO FALSE LINES IN `lib/airtable/poItems.js` CORRECTED IN THE SAME COMMIT (#181).** `recordToPOItem` justified keeping the `Invoice Items` array out by "the same standard that keeps `Invoiced Qty` out of this mapper" — a standard #235 retired when it put `Invoiced Qty` in, so the appeal had nothing left to appeal to. And `getPOItemsForReconciliation` said `Paid` is President-or-Admin, which #309 reversed.

- **`/pos` GOES FROM SIX OPERATIONS TO EIGHT, and none of them is per row.** `getAllPOs` already returns each PO's `PO Items` reverse-link array (#19 put it on the mapper because core link data costs nothing to expose), so one `getPOItemsByRecordIds` fetches every ordered item of every VISIBLE order — ids gathered from the gated rows, so a refused row's ordered items never reach the wire either. **This is the opposite shape from the one #193 exists to remove**: that is `getLinkedRecords`' 1 + N, this is zero per row and one query per 50 ids. Measured 6 before and 8 after on 40 orders carrying 53 ordered items; what grows it is the number of ORDERED ITEMS.
- **`recordToPOItem` carries `deliveredQty` and `orderedQty` now**, and the comment saying they were absent "about this mapper's audience" was corrected in the same commit rather than left contradicting the code. Delivery-derived, so it is admissible on the employee-facing path for the same reason `material` already is, as #167's `formerDeliveryItems` was until #674. **No invoice figure is added anywhere** — `/pos/[poId]` already shows a privileged viewer the whole invoice picture and there was no gap there.
- **The list re-cuts its 52rem rather than appending a sixth column**, which is the other half of #166's rule. `Delivery` sits last so it needs no `pr-2`, which is what makes 6.375rem (the 102px `Awaiting delivery` measures at 12px/500 plus the chip's own padding) exactly enough. **The width it took came from Vendor, the then two-value Job cell and Total — and the content figures those cuts were judged against are DUMMY DATA**, 40 seeded rows on a base with no real orders, so the two-or-three-character margin left on the human-entered columns is a fact about seed strings rather than about supplier names. Recorded in `POListClient.js` too; if real data wraps those cells, Vendor is where to give width back first — and since #314 it is the only cell that can, the third column having become a bounded job code.
- **The detail table gains `Delivered` and `Undelivered` for every viewer**, taking the privileged column count from 9 to 11 — which meant three constants, not one: the header cells, the invoice-breakdown row's `colSpan`, and `ItemsSummaryRows`' `trailingColSpan`. A wrong `trailingColSpan` misaligns the footer silently and no offline check can see it, so both privilege levels are checked in a browser. **A negative `Undelivered` gets exactly what `Uninvoiced` gets** — red, with `(over)` — because the two perform the same subtraction against the same `Qty` and a negative means the same thing in both; signaling differently would imply a distinction neither column makes.
- **Not in this issue:** no invoice figure anywhere, no write, and no filter on the new column.

### Naming the documents on an order (#233)

The detail page counted what was delivered and what was invoiced without naming either. Two lists below the items table now do: the invoices charging this order and the deliveries filling it, **each document once**.

- **THE DEFECT WAS THE PLACEMENT, NOT THE DATA.** Every invoice item was rendered on a dotted row under the ordered item it charged, and that row mixed two kinds of fact. Quantity, unit price and `Invoice Items`' two variance flags belong to the (invoice, ordered item) PAIR; `Paid` and `Invoices."Totals Differ"` belong to the INVOICE. Per-row placement rendered the second kind once per row an invoice charged, so `HYE-INV-260716-03` — which invoiced two of `HYE-PO-260716-03`'s ordered items — printed its own `Not paid` twice. Verified in a browser before and after: two rows each with a badge, then one entry with one badge and its two items under it.
- **IT DOES NOT MAKE THE PAGE SHORTER, and expecting that would be the wrong reason.** Three ordered items invoiced by two invoices is six pair-facts either way. What drops is the repetition of the header facts, six to two. The pair facts moved rather than disappeared — they are inside the invoice's entry now instead of under the ordered item's row — which is also the answer to "where did the per-ordered-item figures go": nowhere, they changed parent.
  - **The alternative that was rejected was dropping them.** `⚠ Variance` on an item was `Invoice Items."Variance Flag"` (since #623 `Has Price Variance` and `Has Quantity Variance`), which the backend sets against THIS ordered item's agreed price and quantity, so it is a fact about the order being invoiced wrongly and belongs on the order's page. Dropping it would have meant opening each invoice in turn to find which item was flagged.
- **EACH ENTRY NAMES THE ORDERED ITEMS IT TOUCHED, AND #232's REASON FOR NOT DOING SO DOES NOT REACH HERE.** That issue keeps a delivery's orders off the INVOICE's page because the frame there is one invoice and a delivery can carry invoices that invoice has nothing to do with. The frame here is one ORDER, and only this order's ordered items are ever named, which is inside the frame by construction. **What DOES carry over is the other half:** a document may also have charged or filled orders elsewhere, so no entry holds the document's own total. That is why an invoice entry has no `Amount Due` — a money figure beside a purchase order invites addition against the order's total, and #167's `invoiceCaveat` exists because exactly that comparison misleads.
- **A SETTLED OVER-DELIVERY LEAVES THE DELIVERY LIST, and the list and the column agree about it.** #167's apply step re-pointed the row onto the corrective order's ordered item, leaving the original order only `Former Delivery Items`, and #674's attach step re-points one onto a retroactive request's order the same way; this walk reads the CURRENT `Delivery Items` link, so the delivery drops out. **Measured 2026-08-14, 53 of 53 ordered items: `PO Items."Delivered Qty"` equals the sum over the current link exactly, with no contribution from `Former`** — so the `Delivered` column drops by the same quantity in the same moment. A list that kept the delivery while the column forgot it would be two answers to one question. The page held `formerDeliveryItems` and could have used it; where the excess went was #167's banner's story, and that banner was already on this page. Both went with #674.
- **AN UNATTRIBUTABLE OVER-DELIVERY IS ON NO ORDER'S LIST AT ALL.** `Delivery Items."PO Item"` may be empty for an over-delivery allocation could not put on a single order, and this walk reaches rows through that link. Such a slice is also absent from every `Delivered Qty`, so the two agree again; the item axis still holds it through `Material`. Said out loud because the silence otherwise reads as a bug.
- **SORTED THE WAY EACH DOCUMENT'S OWN LIST SORTS IT** — invoices by `Invoice ID` descending (`getAllInvoices`' server-side order, and that ID is a date plus a zero-padded daily sequence so a string sort is chronological), deliveries by `Received Date` descending with `Delivery ID` as tie-break and an undated one LAST, which is `sortCandidates`' call. A reader crossing from `/invoices` or `/deliveries` should not meet the same documents in a new order.
  - **`lib/overage.js:sortInvoicesOldestFirst` COEXISTED WITH THIS AND WAS NOT A DUPLICATION TO MERGE** — it went with #674, and this is the record of why it stood apart. That one is `Issue Date` ascending and answers which invoice CARRIES an excess — the order the invoices were raised in, because the oldest has the first claim on a quantity. This one answers what a reader sees first. One is an attribution rule with a consequence in the data, the other a display order with none; merging them would give one of the two the wrong key.
- **BOTH SECTIONS RENDER EMPTY RATHER THAN VANISHING**, for a viewer entitled to them. This is the page someone comes to in order to reconcile, so an absent section cannot be told apart from one that looked and found nothing — #210's call on the delivery detail, where empty is a reading and the sentence says which. **The invoice section is the exception and is absent entirely for a non-privileged viewer**, because "nothing has invoiced this order" is itself invoice information.
- **THE GATE MOVED IN #235, AND THIS IS WHERE IT WAS RECORDED AS NOT HAVING.** Invoice-derived data on this page was `isPrivileged` while `lib/airtable/poItems.js` recorded that #211 had retired the President-or-Admin line on `getPOItemsForReconciliation` — what a vendor invoiced is readable by anyone who may read the order behind it — leaving `Paid` as the narrower replacement. The page withheld more than the rule required for four issues. #235 opened it: the `Invoiced` column, the invoices charging the order and the new invoicing chip are read by everyone who can see the order, one projection serves both audiences, and `Paid` is on its own flag. **The hazard #233 wrote into that page's header is what made the split cheap** — it named `Paid` as the one thing to separate before the gate ever widened, so widening it was a rename rather than an audit.
- **THE DELIVERY CHIP IS #169's OWN, AND CALLING IT MADE TWO COMMENTS TRUE.** `summarizePODeliveryStatus` said it was "shared by /pos and /pos/[poId] so the row a reader clicks and the page they land on cannot describe one order differently", and `/pos` said the same about the detail page beside its own call — but that page never imported the module, so both sentences were false from #169 to #233. Corrected by adding the call rather than narrowing the comments, since the property they state is the one worth having. Verified: `HYE-PO-260730-02` read `Partly delivered` on the list row and `Partly delivered` on the page.
  - **IT FOLDS THE TABLE ABOVE IT, NOT THE LIST BELOW IT**, which is the one thing the placement could be misread as. The summary counts ORDERED ITEMS whose delivered quantity reached what was ordered — the `Delivered` column — and knows nothing about how many documents brought them. It sits beside the `Deliveries` heading because the invoice detail puts its chip beside `Delivery`, so the two screens read with one grammar, and because "is it all here" is the question a reader arrives at just before the deliveries themselves.
  - **NO NEW READ, ON EITHER PATH.** `orderedItemDelivery` wants `orderedItemQty`, `deliveredQty` and `orderedQty`, and `recordToPOItem` carries all three, so both the privileged and the employee projection already held everything the chip needs. The cost was not re-measured for it, and that is the reason.
  - **No gate**, delivery-derived like the `Delivered` column beside it — verified that `scoped-fixture@` sees the chip. **No invoicing chip was added**, and not for want of symmetry: the PO axis has no invoicing summarizer, so one would have to be written, which needs its own decisions about whether `countsAsOrdered` drops a withdrawn order and what to call an order invoiced beyond what it asked for. `/pos` also has no privileged branch at all, so putting an invoice-derived chip there settles the gate question above first. It is #235.
- **ONE OF THE TWO VARIANCE WORDS CHANGED, AND THE OTHER WAS PUT BACK AFTER BEING CHANGED.** `Invoice Items."Variance Flag"` — one item against what the order agreed — read `⚠ Line Variance` and reads the bare `⚠ Variance` the invoice detail's items table already uses for that same field. That is not #179 arriving early: it is a word this repo bars being kept out of new screen text — for `Lines` at the time, and since #280 for #303's rule instead, and `offline/line-vocabulary.mjs` cannot see text written straight into JSX, which is how it got there. The copy is a `*_COPY` constant now, which is what brings it under that check.
  - **`Invoices."Variance Flag"` KEPT `⚠ Header Variance`, and briefly did not.** This issue renamed it `⚠ Total variance` and put it back on review. The invoice detail says `⚠ Header Variance`, so coining a better word here gave one flag two screen words — which is the drift #179 exists to remove, added by the change that was trying to be tidy. **Keeping the word is not an endorsement of it:** #179's body has already chosen the replacements, `Total mismatch` and `Over-billed`, and neither is what was coined. The two pages change together under that issue or not at all.
- **COST, MEASURED before and after on `HYE-PO-260716-03` (2 ordered items, 1 invoice, 0 deliveries).** Admin **16 → 13** operations, and the log's own repeat signal **8 → 5**: the invoice level went from `Invoice Items find ×2` plus `Invoices find ×1` to one `list` each, and `PO Items` from `find ×4` to `find ×2` because `getItemsByPOItem` re-found its parent on every call. The employee path measured **11 → 11** on that order, which is the honest figure and not a null result: it never had the invoice loops, and this order has no deliveries, so both new reads got empty id lists and `findByRecordIds` returns early. **The delivery level costs 2 operations flat** — measured on `HYE-PO-260804-04`, which carried two deliveries and two slices and still pays `Delivery Items` 1 + `Deliveries` 1. Nothing on this page grows with the number of ordered items or documents any more.
  - **This is one of the 1 + N shapes `airtable-access.md` measured and left for #193.** That file's `/pos/[poId]` row said 13 operations on a 1-item PO with "5 repeats [that] are `getLinkedRecords`' 1 + N"; two of the three sources of those repeats are gone.
- **THE TABLE CARRIES TWO FIGURES WHERE IT CARRIED FOUR.** `Undelivered` and `Uninvoiced` are gone: each was that row's own `Qty` minus the column beside it, so the reader subtracts and the table shows `Delivered` and `Invoiced`. **This entry said the opposite for one commit** — that no column was added or removed and the column set was outside this issue — which was true of the commit that first wrote it and false from the next one on.
  - **THE ONE PLACE INFORMATION COULD HAVE BEEN LOST IS THE OVER SIGNAL, and it moved rather than going with the columns.** The red `(over)` mark rode on those two cells going negative and is the only thing on a row that says more delivered, or more invoiced, than was ordered; it is on `Delivered` and `Invoiced` now. **The predicate did not move with it:** the mark still reads `undeliveredQty(...) < 0` and `uninvoicedQty < 0`, because those two functions own those figures and a column being removed is no reason for the page to acquire a second answer to either. #169's rule that the pair is signaled identically came across with them.
  - **SO THIS ISSUE TOUCHED ALL THREE OF #169's HAND-COUNTED CONSTANTS**, which that section names as three rather than one: the invoice-breakdown row's `colSpan={11}` retired with the per-row placement, the header cells lost two, and `ItemsSummaryRows`' `trailingColSpan` went 5/3 to 3/2 for a table of 9 columns and 8. A wrong `trailingColSpan` misaligns the footer silently and no offline check can see it, so both privilege levels were counted in a browser again.
- **MONEY GOES THROUGH `formatUSD`, AND THIS PAGE WAS THE EXCEPTION.** The items table printed `unitPrice` and `amount` raw, disagreeing with the `Total Amount` block directly above it and with the invoice detail's own items table, both of which already formatted. The charge line in `PO_DOCUMENTS_COPY` had the same raw figure after its `@`. `lib/format.js` is pure — one `Intl.NumberFormat` and no imports — so `lib/poDocuments.js` importing it keeps that module offline-safe. **A charge with no unit price prints no money at all rather than `$0.00`**, which would be a figure the invoice item does not carry.
- **Not in this issue:** the gate, the invoice detail page and `getInvoiceReconciliation` (both #232's), an invoicing chip on the PO axis (#235), and any schema change (both reverse-links already existed and were already read elsewhere).

### Purchase Orders

- **No `Sent to Vendor` status (#144)** — the one place that name still appears, kept as the record of the decision. The option existed on the Status field, but no code path ever wrote it and no PO record ever held it: the PO reaches the vendor by email, outside the app, so the value could only be set by hand in Airtable. It was removed rather than implemented. This does **not** mean canceling an order that has already gone to the vendor is unreal — it just has no in-app path: the expected handling is a conversation with the vendor plus a manual Airtable correction, and what comes back is a credit memo or a corrected invoice, which makes it invoice-side work. Silence beats promising a process that doesn't exist. **Reopening condition:** if sending the PO to the vendor ever moves into the app, the status returns as a *byproduct* of that action rather than a step someone sets by hand — and withdrawal then has to be excluded from it again, deliberately. Note the asymmetry that would greet it, because the two sides guard in opposite directions. Withdrawal is an **allowlist**: `PO_WITHDRAWABLE_STATUSES = ["Awaiting Signature", "Signed"]`, so an unlisted status is refused. The invoice-side queries are a **denylist**: `{Status} != "${PO_WITHDRAWN_STATUS}"` — one shared fragment, `PO_NOT_WITHDRAWN`, read by `getPOsExceptWithdrawn` and `searchPOs` and inherited by `getOpenPOs` — so anything not named is admitted. A status option added to the field later is therefore refused by withdrawal *and* reaches the invoice picker with no code change and no notice. Recorded here, not fixed — whether that denylist should become an allowlist is its own decision.
  - **#168 narrowed that denylist from two statuses to one, and the reason was a false comment rather than a preference.** `getPOsExceptWithdrawn` — which carried a broader name before #168 renamed it — also excluded `Awaiting Signature`, justified in its own doc by "a PO that hasn't even been signed/sent to the vendor yet can't have a real vendor invoice against it". **The old name is deliberately not spelled here, because #168's second commit rebinds it to a different reader (every PO, no status filter) and a back-reference using it would read as a claim about that one.** **The base disproved it: `HYE-PO-260805-02` was Awaiting Signature and carried an invoice**, and two ordinary paths produce that. Site staff order outside the app and the PR/PO follow as a record — the same fact #162 cites for not filtering delivery candidates on signature status, and why `Ordered Qty` counts an order still awaiting signature. And a corrective PO (#167) exists *because* material already delivered, so the excess invoice can precede it by construction. The exclusion was also never enforced anywhere but the picker query: `/api/invoices/detect-po` resolves by `getPOById` with no status filter, `InvoiceForm` deliberately appends a detected PO the picker's fetch missed, and `createInvoiceAction` checks only `Withdrawn`. So the same PO was unfindable by browsing and findable by uploading a PDF quoting its number. #133's Step 2, which asserted the exclusion, was a **rename guard** — it existed to catch a leftover `!= "Draft"` string — and #168 leaves no signature-status string for it to guard, so that step now asserts the new behavior instead.
  - **The gap #168 opened, deliberately and not fixed there:** an unsigned PO reached the invoice picker with **nothing marking it as unsigned**, so office staff could pick an order the President had not approved. #198 closed it with a signal rather than a filter — see its own section below.
- **Withdrawn (#138)** is the PO-side counterpart to PR Withdrawn: the requester decided not to order after all. Set by the **parent PR's Requester** (a PO carries no requester of its own, and needs none — nor an actor field on the withdrawal), confirmation modal, no reason capture, terminal (no revive). Eligibility is ONE shared predicate, `lib/poWithdraw.js:getPOWithdrawEligibility` — Status in {Awaiting Signature, Signed} AND not a retroactive request's order (#674, under "An order a retroactive request generates" below) AND no invoice charging the order (the order's own `Invoice Items` reverse-link, which since #492 is the only record of that pairing — see "Reading which orders an invoice charges off its invoice items" below). Status is tested first on purpose: a PO that fails the status test *and* has invoices must not be told to ask an Admin to unlink, since unlinking wouldn't make it withdrawable either. The two statuses are an allowlist, not an exclusion list — anything outside them is refused by default, including an option added to the field later without a matching code change. A linked invoice is evidence the order did go out, so the UI *explains* that an Admin has to unlink first rather than disabling the control. Modal copy (second person, to the actor) and page-banner copy (third person, to any viewer) sit as one pair in that same module and branch on the single condition `President Signed`. Terminal is enforced, not just labeled: `signPOAction` refuses a Withdrawn PO (without it, signing would write Status back to Signed and `syncPRStatusToPOSigned` would advance the PR), `regeneratePDFAction` refuses it — the PO PDF is the document sent to the vendor, so the line is "no new documents, existing document preserved": an already-generated PDF stays downloadable as audit trail — and `createInvoiceAction` refuses to link an invoice to one. A Withdrawn PO drops out of `getPOsExceptWithdrawn`/`searchPOs` (the invoice picker and /api/pos/search) and out of `/api/invoices/detect-po`'s candidates, where it is reported in its own `withdrawn` bucket instead: a vendor invoice quoting a withdrawn PO number means the vendor shipped anyway or the withdrawal was a mistake, which is the only place that contradiction surfaces, so it must never read as a failed detection. Partial closure of a partly invoiced PO is out of scope (there the order went out and was partly fulfilled — a different thing).

### What the address chain took off this axis (#384)

`docs/notes/addresses.md` owns that issue. Three things it did land here, and each
is a thing somebody editing this area will otherwise re-derive.

- **THE ORDER DOCUMENT HAS ONE DELIVERY ADDRESS BLOCK AND ITS TITLE LOST A
  QUALIFIER.** It read `*Deliver To (Heavy Load)` over `Jobs."Delivery Address"`
  and `*Alternate Delivery Address (Fedex, UPS etc..)` over the second slot when
  the job had one. That slot is gone, so `(Heavy Load)` — which only ever meant
  "not the parcel address" — names a distinction the document no longer draws, and
  the title is `*Deliver To`. **A vendor reads this line**, which is why it is
  recorded rather than folded in with the code change. The local is
  `deliveryAddress` and not `primaryAddress` for the same reason, on `naming.md`'s
  test: `primary` was named after the select value below and claims a contrast the
  base cannot express. One `getAddressByRecordId` fewer per generation.
  **Neither block has ever rendered an address on this base** — no job holds one,
  so `fmtAddress(null)` has printed `—` since #13.
- **`Delivery Address Used` IS READ BY NOTHING AND ITS 34 VALUES STAY.** All 34 are
  `Primary`, `lib/poGeneration.js` writes that literal and nothing updates it, and
  with no alternate the select names a choice the base cannot express. It is not
  deleted: the Metadata API has no field DELETE, and #386 converts it to a link
  copied off the request — starting from those values. `/pos/[poId]` stopped
  rendering it, because a screen must not state a distinction the data no longer
  has.
- **AND THAT TOOK THIS PAGE'S LAST READ-SIDE PRIVILEGE FLAG.** `isOffice` guarded
  that one line and nothing else once #309 deleted `seesPayment`, so it went with
  the line. **Every fact `/pos/[poId]` renders is now readable by every viewer who
  can see the order**, and the only gated things are the write controls, each on
  its own action's gate (#281). `offline/source-shape.mjs` chose between three flag
  names for those controls and chooses between two, with an assertion that
  `isOffice` stays gone — a re-appearance is either that line returning without its
  issue or a control being re-gated on the office. #386 puts an address back in the
  identity block **ungated**, on #211's and #309's reading: where an order was sent
  is not office-only information.

### Freezing the delivery address onto the order (#386)

The order document prints a ship-to and a vendor is emailed it, and until this
issue `lib/poPdf.js` read that address off the JOB every time it rendered — so
editing a job's default address silently changed what an already-sent document
said. `Purchase Orders` gains a `Delivery Address` link, copied off the request at
generation like every other value the order snapshots, and the document reads
that. Third of the four addresses chain; `docs/notes/addresses.md` owns the chain.

- **THE SELECT WAS NOT RETYPED, AND #356's ORDERING IS WHY RATHER THAN WHY NOT.**
  The obvious reading of this issue is to convert `Delivery Address Used` from a
  `singleSelect` to a link — the Metadata API refuses a type change (422), so a
  hand conversion in the UI, with the code taking both shapes across the window.
  **What made #356's window zero is that its committed code STOPPED WRITING the
  retyped field**, which `materials.md` states outright: the additive fields went
  first, the commit read them, the retype came last, and in between the code was
  already correct because it wrote nothing to the field being retyped. **This
  issue's code has to START writing.** Whichever half lands first, the other is
  putting the wrong shape into `createPO` — an address record id into a select, or
  `"Primary"` into a link — and both come back `Insufficient permissions to create
  new select option`, the refusal #334 and #181 already measured. The create fails,
  the rollback runs, and **PO generation is down for the length of one hand edit**.
  There is no ordering that avoids it, so the window is not zero and the procedure
  does not transfer.
  - **SO IT IS AN ADDITIVE CREATE PLUS A DEFERRED HAND DELETION, WHICH IS #363's
    SHAPE.** A `multipleRecordLinks` field creates cleanly through the Metadata
    API; old code ignores a field it does not name and new code writes it, so the
    window really is zero. The select is inert from this commit on, and
    `airtable-access.md` already records that as what makes a removal safe to
    defer: the Metadata API has no field DELETE (404, re-measured in #363), so it
    waits for the UI either way. **It is a `singleSelect` and not a link, so
    deleting it leaves nothing behind** — #384's named-but-typeless survivor is a
    property of link fields, and saying so is what stops somebody hunting for an
    orphan that cannot exist.
  - **AND THE NAME HAD TO CHANGE ANYWAY, WHICH IS WHAT MAKES THE NEW FIELD FREE.**
    `Delivery Address Used` names WHICH OF TWO was used; as a link it names a
    place, so the name would make a claim its contents contradict — `naming.md`'s
    test, the one #384 applied to `primaryAddress` one file over. The name is
    `Delivery Address`, matching `Jobs` and `Purchase Requests`: one concept, three
    tables, one word, which is the frozen-copy convention `Shipping Fee` and every
    `PO Items` value already follow. A retype would have needed a rename beside it.
- **THE 34 EXISTING ORDERS ARE LEFT EMPTY, AND A BACKFILL WAS AVAILABLE.** All 34
  hold `Delivery Address Used: Primary`, all 34 are on `26-DEMO-01`, and that job
  now has a default address — so `Primary` resolves and the write is one PATCH per
  row. **It was rejected on the timing.** Those orders were created 2026-09-11;
  `add_pr_delivery_address_385.mjs` gave the job its default on 2026-09-15, and the
  `Addresses` row it points at was created that same day. Writing it onto them
  would not restore what was true when they were generated — the address did not
  exist yet — it would apply today's value to past documents, **which is the exact
  thing a frozen copy exists to prevent**. Their attached PDFs print the em dash,
  so an empty link is also what the documents already say; a backfill would have
  put the data and the document into disagreement to make a demo look tidier.
  - **WHAT THE SCRIPT DOES INSTEAD IS EARN THE DELETION.** It asserts that every
    row holds that one value and fails hard on any that does not, which is the
    narrow claim that makes dropping the field lossless: one value, one meaning,
    nothing the new link would have to represent. That is what "starting from those
    values" is worth once the backfill is refused. It makes **no record write at
    all**, and its PAT scope list says so rather than the header alone.
- **AN ORDER FROM A REQUEST WITH NO ADDRESS FREEZES NOTHING AND THE ORDER'S PAGE
  SAYS SO.** #385 required the link at submit and backfilled nothing, so a request
  raised before it has none. Refusing generation was weighed: full approval is what
  generates the order, inside `approveAction` as the last signer signs, so a
  refusal would strand a fully approved request with no order and no way forward —
  an Admin retry refuses identically — which is a dead end built out of a field its
  requester was never asked for. CLAUDE.md's own reading, that a decision made
  before a request exists cannot be helped by a form inside one. A warning at
  generation has nobody to read it either: the screen at that moment is the
  request's. The page that names it is `/pos/[poId]`, because sending the order is
  done from there, so the reader who needs to know the document has no ship-to is
  the one about to email it.
  - **THE ISSUE'S OWN COMMENT SAYS SIX REQUESTS AND THE NUMBER WAS TWO.** Six are
    `Approved`; four of them (`HYE-PR-260911-09`, `-34`, `-37`, `-38`) already
    carried an order — two withdrawn, two awaiting signature — and both
    `generatePOForApprovedPR` and #176's `selectApprovedPRsWithoutPO` read the raw
    `purchaseOrders` link without a status clause, so those four cannot reach the
    create path at all. `-04` and `-05` could, and **this issue's browser walk
    spent `-04`**: `HYE-PO-260915-02` came from it, froze nothing, and is what
    the no-address rendering and the dash on the document were read off. `-05` is
    the one left, which is worth knowing because it is the only request on this
    base that can exercise that path again.
  - **AND "NOTHING REGRESSES" WAS TRUE OF THE BASE #384 MEASURED AND IS NOT TRUE
    NOW.** That claim rests on the job holding no address either, so the document
    prints the same dash whichever source it reads. `26-DEMO-01` has held one since
    2026-09-15, so those two requests' orders would print an address today and
    print a dash after this issue. It is a real regression on two demo requests and
    it is the right trade: reading the job live is precisely the behavior this
    issue exists to remove, and a request that said nothing has nothing to keep.
- **THE COST IS ONE OPERATION ON ONE SCREEN AND ZERO ANYWHERE ELSE.** Generation
  pays nothing: the address id is already on `pr.deliveryAddress`, which
  `recordToPR` has carried since #385, and `createPO` sends one more key in a
  create it was making anyway. The document pays nothing: `generateAndAttachPOPdf`
  resolved one delivery address before and resolves one now, and the check asserts
  the count so a second read has to declare itself. `/pos/[poId]` goes **12 to
  13** — a link arrives as a record id and the `Addresses` row still has to be read
  for its label, as the job's is, and an order with no address reads nothing at
  all.

### Sending the order to the vendor (#281)

The order document was generated, attached and offered for download, after which somebody opened their own mail client, looked up the vendor and attached it by hand. A control beside that download now sends it, with the PDF attached, to `Vendors."PIC Email"`. This is the **first mail this app sends outside the company** — the four sends in `lib/email.js` before it all go to staff.

- **#144's REOPENING CONDITION, ANSWERED, AND WHAT THAT ISSUE WAS PROTECTING IS KEPT.** It removed the `Sent to Vendor` option for two reasons and neither survives this issue. The first was that nothing wrote it, so the value could only be set by hand; #281 writes it. The second names its own scope: the state was not needed to say an invoice was expected, and **"Invoice entry also stays open to any signed PO rather than being narrowed to ordered ones, which was the main thing this status would have enabled"**. That is the decision to preserve, and it is preserved by the shape of the queries rather than by care — the invoice side is a denylist, `PO_NOT_WITHDRAWN`, so a sent order reaches the picker with no code change at all. **And it is pinned**: `offline/source-shape.mjs` already asserts that the excluded status is interpolated in exactly one place and that all three invoice-side readers use that fragment, so a later attempt to narrow the picker to sent orders fails a check rather than passing quietly. #144's body wrote the reopening condition itself; this is it.
- **THE OPTION IS A HAND EDIT, AND THAT IS MEASURED.** `PATCH`ing `Purchase Orders.Status`'s option list is refused — **422 `INVALID_REQUEST_UNKNOWN`, "Changing a field's type or number precision is not currently supported"** — which is `airtable-access.md`'s recorded limit holding. #138 added its own option by hand for the same reason. The consequence is worth stating because of where it lands: a write of a select option that does not exist fails at the Airtable call, and on this path that call happens **after** the mail has gone, so a missing option produces the one failure mode this issue works hardest to avoid. `PO_SENT_STATUS` is pinned by value in `offline/po-send.mjs` so the code's spelling cannot drift from the option's; that the option exists at all is proved only by a send.
- **FIVE READERS TREAT THE STATUS AS AN ALLOWLIST AND SIX AS A DENYLIST, and the split is the whole cost of reviving the option.** The denylist six need nothing: `PO Items."Ordered Qty"`, `PO_NOT_WITHDRAWN`'s three readers, `isPOWithdrawn`, `isPOUnsigned`, `POListClient`'s withdrawn row, `lib/overage.js`'s overage-order test (gone with #674), and `statusLabel`, which passes any status through. The allowlist five all had to move, and only one of them was obvious:
  - `PO Items."Signed Qty"` was `IF({PO Status} & "" = "Signed", {Qty}, 0)`, so a sent order's contribution **fell to zero** and took `Materials."Signed Qty"` with it. Widened to an `OR` of the two statuses. Nothing renders that field today — `lib/airtable/poItems.js` says it "still feeds only the Materials rollup" — which is exactly why it is the dangerous one: it is #20's order-book input, and a silent zero is what #18 verified the `& ""` coercion against in the first place.
  - `app/materials/page.js:hasUnsettledPrice` compared against a single `"Signed"`, so a sent order counted as **unsettled** and would have fired the caveat on the most settled price on the screen.
  - `lib/materialPriceView.js:statusTag` returns null for `"Signed"` and falls through to `PO: <status>` otherwise, so a sent order would have been **tagged**. That fallthrough is deliberate — a status nobody added should appear rather than vanish — which is why this one reads as the branch working correctly on a status it should have recognized.
  - `app/pos/page.js:STATUSES` is both the filter chips and the validator for `?status=`, so a sent order was **unfilterable and unlinkable** while still rendering in the unfiltered list. One line.
  - `PO_WITHDRAWABLE_STATUSES` is the fifth and has its own entry below.
  - **The first three now share one allowlist**, `lib/poUnsigned.js:PO_SIGNED_STATUSES` with `isPOSigned`, in the module that already owned the signature axis and whose `PO_UNSIGNED_STATUS` docstring had invited exactly this sweep. Three hand-written comparisons against one status string were three places to forget.
- **THE ROLLUP RESIDUAL, AND WHAT THE CLAIM ABOUT IT RESTS ON.** Every formula on the base was dumped with field ids resolved — 20 of them — and exactly two read a status string. **A rollup's filter condition is a different matter: the Metadata API does not expose it.** All nine rollups return the same five option keys (`isValid`, `recordLinkFieldId`, `fieldIdInLinkedTable`, `referencedFieldIds`, `result`) and none of them is a condition, so a status condition on a rollup traversing `PO Items` would be invisible to any file-only sweep. What the claim that none exists rests on is this file's own sentence, quoted rather than paraphrased: **"The rule sits in these two named fields rather than inside each Materials rollup's condition: a rollup condition is invisible in a schema dump, unreadable from code, and would have to be repeated per rollup."** That is a statement of intent about the Materials rollups, which are the ones that would traverse PO status, and the two named fields are the two the sweep found. It is evidence, not proof; proving it needs values written across the statuses and read back, which is what `verify-open-orders-244.mjs` Part B does for a different rollup's aggregation function. Recorded as a residual rather than closed.
- **WITHDRAWAL IS NOT CHANGED BY THIS BRANCH, AND THE INSTINCT THAT IT IS GETS THE DIRECTION BACKWARDS.** A sent order cannot be withdrawn in the app, and that is **#138's own decision**, in that issue's words: `Sent to Vendor` "stays out of reach, because by then cancelling involves the vendor", with "any in-app path for cancelling after `Sent to Vendor`" listed out of scope. The allowlist is how #138 expressed it — its docstring says so — and #144 then removed the option, so no order could reach the refusal and it never had a reader. Writing the status gives it one. **What #281 adds is the sentence, not the rule.**
  - **A DENYLIST WAS CONSIDERED AND IS THE ONE OPTION THAT WOULD OVERTURN #138.** Flipping `PO_WITHDRAWABLE_STATUSES` to exclude only `Withdrawn` looks like the move that leaves the judgment alone — a new status option stops breaking it, and it joins the D-shaped readers. It does the opposite: it makes a sent order withdrawable, which is precisely what #138 put out of reach. And it defeats what the allowlist is for, stated in its own docstring — "an option added to the Airtable field later cannot become withdrawable without a matching change here". The allowlist did not break here; it did its job.
  - **PUSHING THE DECISION OUT OF THE APP IS RIGHT BECAUSE THE ACT ALREADY LEFT.** #138 gave the control to the requester because deciding not to order is the site's call, and that is unchanged — what changed is that the call now needs the vendor's agreement, which this app can neither record nor verify. A terminal one-click withdrawal of an order somebody is already filling would be the app asserting something it cannot know. The third option, allowing withdrawal with a warning beside the control, is worse than either: it offers the irreversible act and then hopes the reader reads.
  - **SO THE REFUSAL IS A SENTENCE RATHER THAN SILENCE.** `wrong-status` renders nothing at all, on the reasoning that there is nothing the requester can do. After a send there is — the same thing `invoice-linked` says, one step further out — so `sent` is its own reason with its own text, and the page keys on the reason instead of assuming the only one it used to meet.
- **THREE FIELDS BESIDE THE STATUS, BECAUSE STATUS AND `At` ANSWER DIFFERENT QUESTIONS ON THIS TABLE ALREADY.** `Status: Signed` coexists with `President Signed At`: the status says which stage, the timestamp says when the thing happened. `Sent At`, `Sent By` and `Sent To` are the same shape. `Sent At` copies `President Signed At` and `Withdrawn At` exactly — `dateTime`, `timeZone: "utc"`, written `new Date().toISOString()` — and all four keys go in one `updatePO`, mirroring the withdrawal's status-plus-timestamp pair. The signature has no `By` or `To` because it is one person's act with no recipient; a send has both, and both are questions somebody asks later.
  - **`Sent To` IS A RECORD OF WHAT THE APP DID, NOT A FROZEN SNAPSHOT OF TERMS.** The distinction matters because the frozen-snapshot reading is available and wrong: `PO Items` freezes what the vendor agreed to sell at, which is a fact about the vendor's commitment. `Sent To` sits beside `Sent At` and `Sent By` as the third fact of one event — where it went, when, by whom. That `Vendors."PIC Email"` can change afterwards is why the field is needed rather than why it exists.
  - **`sent` RATHER THAN `ordered` OR `emailed`.** `ordered` is spent: an `ordered item` is a `PO Items` row, and `countsAsOrdered` counts an order as ordered whenever it is not withdrawn, so the word would carry two meanings on one screen. `emailed` puts the means in the name and goes wrong the day the route does. That `sent` says nothing about what happened at the vendor's end is honest rather than weak — the app cannot see a bounce, and a `.example` address accepts a send and then fails silently.
- **NO SECOND SEND ONCE ONE HAS SUCCEEDED, AND THE VENDOR IS WHY.** Two copies of one order read as two orders and material arrives twice, which is the document chain this app exists to keep straight breaking at the one point where it leaves the building. The arguments for a resend all describe a FAILED first send — a blank address, a wrong one, a bounce — and a failed send records nothing, so the button is still there and pressing it is a first send rather than a second. That is also what lets the screen name the send instead of the most recent one: `Sent At` is written once and never updated, so no wording has to hedge. If a genuine need to re-send a delivered order ever appears, it needs a history rather than a second write over the first.
- **THE SEND HAPPENS BEFORE THE RECORD, AND THAT ORDERING IS THE SAFETY PROPERTY.** `lib/email.js` wrote the trap into its own comment long before this issue: the Resend SDK "returns { data, error } instead of throwing on API errors … so this has to be checked explicitly or a failed send silently looks like a success to the caller." A record beside that makes the screen claim the vendor holds an order that never left. So the sender throws like its four siblings, the write happens only after it returns, and a failed send leaves the order exactly as it was.
  - **`lib/notifications.js`'s NEVER-THROW RULE DOES NOT REACH THIS, AND ITS OWN WORDS SAY WHY.** Every function there swallows a failure because "the Airtable state change this is notifying about is already durably committed by the time this runs". Here nothing is committed: the send IS the action. So it is not a `notify*` function, and the failure goes to the person who pressed the button.
  - **THE REVERSE FAILURE GETS ITS OWN MESSAGE.** Mail sent, write failed: the vendor has the order and the record does not say so. The one thing the reader must not do is assume it never went, so that message says it did and says not to send again. The two messages are asserted to differ, because swapping them makes a reader either send twice or never send.
- **EACH WRITE CONTROL ON `/pos/[poId]` NOW RENDERS ON EXACTLY ITS OWN ACTION'S GATE, AND FIXING THAT IS THIS BRANCH'S WORK RATHER THAN A FINDING IT FILED.** The page gated all three on `isOffice` (President-or-Admin) while signing and regeneration were both President-only actions, so an Admin who is not the President saw two buttons that could only throw — **five of the eleven users on this base**. Signing narrowed to the President on both sides. Regeneration widened to Admin, because the office is the side that handles the order document, which is the convention that puts invoicing behind Admin; **what that costs is a President who is not an Admin, who could regenerate before and cannot now**, and nobody on this base is one. Sending is Admin for the same reason, which is where it diverges from the regeneration control's other two gates. The unsigned refusal on regeneration is unchanged: the PDF is generated at signing and there is no reason to draft a document nobody has signed. **A page condition and an action wrapper live in different files, so nothing but a check pairs them** — `offline/source-shape.mjs` now asserts each control's flag, that no other flag guards it, and that its export carries the matching wrapper.
- **WHO MAY SEND IT WAS DECIDED TWICE, AND THE FIRST ANSWER RESTED ON TWO SENTENCES THAT WERE WRONG.** The control was Admin-only, on the ground that CLAUDE.md's workflow said "office staff send that PDF to the vendor" and that `lib/poUnsigned.js` said "Site can only order once the President has signed and the PO PDF has gone out" — which together read as: the office transmits a document, and the site orders afterwards. **Both sentences are corrected in this branch.** The first described who happened to do it by hand — its own clause said "also outside the app" — rather than who owns the act, and #281 is what moves it in. The second is **circular** once you see that emailing the PO with its document attached IS placing the order: it makes the act its own precondition. What the second was reaching for survives, and `poUnsigned.js` now says it without the circle — an unsigned order has not been placed through the app, which is why an invoice against one is worth a signal.
  - **SO THE GATE IS `canSendPOToVendor`: the requester of the purchase request, or the office.** The requester is on it because of #138's symmetry — that issue gave the withdrawal control to the requester on the ground that "site staff place the vendor order and are the ones who decide not to", and if the office places the order that reasoning collapses. The office is on it because **the two acts are not symmetric in consequence**: not withdrawing leaves everything as it was, while not sending stops the work, so a single requester on leave would stall a signed order with nobody able to move it.
  - **THE SHAPE IS `canAccessJobDeliveries`'s AND THAT IS NOT A COINCIDENCE.** Office short-circuit first, then the per-record comparison; a pure, import-free module so the offline tier can pin every clause; `requireUser()` plus the predicate in the action rather than a role wrapper, because no wrapper covers an axis where one party passes on identity and the other on being the office. `authz-structure.mjs` carries it as `PO_DOCUMENT_AXIS`, the third exemption of that mixed shape.
  - **TWO PEOPLE MAY PRESS, SO TWO CAN PRESS AT ONCE, AND THE SECOND ANSWER IS NOT AN ERROR.** The second presser's screen is a moment stale and their button still works; `Sent At` refuses them, which is the same judgment that refuses a resend, so nothing new decides it. But nothing went wrong — the vendor has the order, which is what they wanted — so `already-sent` is deliberately NOT in the refusal map: it has its own builder naming who sent it and when, and the form renders it away from the red box. Its absence from that map is asserted rather than assumed.
  - **`lib/poSend.js` STAYS PURE, WHICH IS WHERE IT DIVERGES FROM `lib/poWithdraw.js` ON PURPOSE.** That module holds its own identity check and its write, so a verification script can exercise the real guard instead of a copy — and it can, safely, because the worst a test call does is withdraw a fixture. Here the same shape would put the send path where a script can reach it, and **a test call would email a vendor**. So the identity check lives in the action and the module keeps only the judgment and the words. Keeping it pure is also the whole reason the mail's subject and body are constants here at all: `offline/line-vocabulary.mjs` reads `*_COPY` declarators, a credentialed module cannot be loaded by that tier — `screen-briefs.mjs` records exactly that for `WITHDRAW_COPY` and `DELETE_COPY` — and a vendor reading a wrong word would not recognize it the way a colleague would.
- **THE ORDER DOCUMENT IS A PARTIAL SNAPSHOT, AND THIS BRANCH CLOSED THE PATH THAT WOULD HAVE SHOWN IT RATHER THAN COMPLETING THE SNAPSHOT.** `generateAndAttachPOPdf` reads two kinds of thing. **Frozen:** the order and its `PO Items` — the item snapshot PO generation took, and `Total Amount` over it. **Live, re-read on every generation:** the vendor, the job, both addresses (the order's delivery address and the vendor's — this said three, with an alternate, until #384 removed the alternate), `Our PIC`, `Our Manager`, the President from `getPresidentUser()`, and every quotation appended from the request (one, the first, until #40). So a second generation does not reproduce the document — it produces a current one, and some of the differences **misstate history**: a changed President would put another name in the signature block of an order somebody else signed.
  - **WHICH IS WHY `regeneratePDFAction` NOW REFUSES AN ORDER THAT ALREADY HAS A DOCUMENT.** Its docstring promised the opposite — "always re-generates … there's no equivalent 'already succeeded, don't redo it' case here" — but `page.js` has only ever rendered that control inside the `!pdfFile` branch, so the overwrite was never reachable and the contract now matches the screen. Verified before narrowing it: the action has exactly one caller, and `generateAndAttachPOPdf`'s only other caller is `signPOAction`, which runs after its own `presidentSigned` refusal and therefore at most once per order, on a field PO generation never fills.
  - **THE SNAPSHOT IS NOT FIXED AND THIS IS THE PARAGRAPH TO READ BEFORE REOPENING REGENERATION.** Nothing here freezes a party or an address onto the order, so the divergence is still there — it simply has no path to the screen any more. Anyone who wants regeneration back has to decide what the document is a snapshot OF first: either the live fields get frozen onto `Purchase Orders` at signing the way the items were at generation, or regeneration has to be allowed to differ and say so. Choosing neither and reopening the control restores a document that quietly disagrees with the one the vendor holds.
  - **AND THE NAME NO LONGER DESCRIBES THE CONTROL**, recorded as an observation for #288 rather than changed here: `Regenerate PDF` names an overwrite the screen never offers and the action now refuses. What it does is produce the document the signature should have produced.
- **TWO THINGS DELIBERATELY NOT BUILT HERE, recorded so neither reads as an oversight.** A **strip above `/pos` for signed orders nobody has sent** was real work and was not here: that state now exists and is worth surfacing, in the shape #176 set for approved requests with no order. Counting it needs `Purchase Orders` filtered to `President Signed` with an empty `Sent At` — a `filterByFormula` on the same table the list already reads, so it costs one query rather than a walk, and the wait ordering is `sortLongestWaitingFirst`'s with `Sent At` absent and `President Signed At` as the key. **#295 built it, and it cost no query at all** — the list already reads every order, so the strip selects from rows the page holds rather than asking the base a second question; see its own section below. And a **manual control for marking an order sent outside the app** is not built and should not be: once the app can send, the reason to send outside it shrinks, and a manual mark would put rows in `Sent By` and `Sent To` that are somebody's claim rather than the app's record — two kinds of fact in one field, which is the defect #233 spent a whole issue separating on the invoice list.
- **COST: SIX OPERATIONS, AND THE DOCUMENT COSTS NONE OF THEM.** The authz gate, one re-read of the sender for `Reply-To`, `getPOById`, the PR, the vendor, and one write. **The PDF adds no Airtable read**: `recordToPO` already carries `poPdfFile`, whose url is a fresh attachment link on the record the action just read, and fetching the bytes from it is a plain `fetch()` — not an Airtable operation, and therefore invisible to the counter, which `airtable-access.md` records as a floor for exactly this reason. Airtable's attachment urls live about two hours, so the url is used immediately and never stored. **#145 does not collide with this**: it changes how the PDF gets INTO Airtable and promises the attachment and the download link stay as they are, and this reads the attachment. A `Vendor PIC Email` lookup on `Purchase Orders` would drop the PR and vendor reads for four operations total; it was rejected because the two-read walk is the one `notifyPOSigned` already makes and a lookup nobody else reads is the hazard the `PO Record ID` episode above records. The sender re-read is the `withAdminAction` contract discarding the user it loaded, reported to #193 as a measurement rather than fixed here.

### Pointing the PO-signed mail at the order (#290)

The mail a requester gets when the President signs their order linked to the purchase request and named the order only in its text. That was right while signing was the end of this app's part in an order; #281 made sending the order to the vendor the requester's own next step, and it happens on the order's own page.

- **A NOTICE AND AN INSTRUCTION ARE DIFFERENT MESSAGES, AND THE OLD ONE WAS A NOTICE ALL THE WAY THROUGH.** Subject `PO … signed — … is confirmed`, body `has been signed`, link `Open {prId}`: three elements, none of which asks for anything. What decides that it must now be the other kind is not tone but the gate — `canSendPOToVendor` admits the requester, and **this mail is their only path to knowing that**, since nothing else in the app tells them a signature happened. So the subject joins the `Action needed:` pair already in `lib/email.js`, and the body says that sending the order to the vendor is what places it. That last sentence carries #281's whole reasoning: a requester who does not know that sending IS ordering has no reason to think any of it is their work.
- **IT NAMES THE ACT AND NEVER THE CONTROL, AND THE CROSS-PIN THAT LOOKS OBVIOUS IS THE ONE TO AVOID.** Quoting `SEND_COPY.button` would mean a renamed button could not leave the mail naming a control that is not there — and it would be a lie on a branch that already exists. `signPOAction` calls `notifyPOSigned` BEFORE `generateAndAttachPOPdf`, and that step has its own try/catch precisely because it can fail, so **at the moment this mail is written nobody knows whether the page will offer `Send to vendor` or the control that makes the missing document.** Pointing at the page is true in both states, and #281 already wrote `documentMissing` for the reader who lands in the second one. The offline check asserts the label's ABSENCE, with that reason beside it.
- **THE REQUEST IS AN IDENTIFIER AND NOT A DESTINATION, which is what the issue's own test decides.** Once the reader has the order in front of them, everything they must do is there — items, total, vendor, the document, the send. The one thing the request is still needed for is recognition: **a requester knows their own `PR ID` and has never seen this `PO ID`**, which is generated, so a mail naming only the order names nothing they recognize. Hence the text keeps `HYE-PR-…` and the single href is the order's. **The cost is real and is recorded rather than absorbed:** `/pos/[poId]` prints `PR: {pr.prId}` as plain text, so removing the link removes this reader's only click-path to the request. That is a gap on the page rather than in the mail — a reader wanting the request is far more often on the screen than in a two-week-old email — and it is filed as its own issue.
- **THE RECIPIENT SET IS UNCHANGED, AND #281 HAD ALREADY ANSWERED THE OBJECTION.** One requester on leave means nobody knows, which argues for telling the office too. What the office needs, though, is every signed order nobody has sent — the strip above `/pos` this file records as not built — and not one mail per signature to each of the five Admins on this base. There is also no office ADDRESS to send to: `Is Admin` is a flag on users, so widening this is an alert policy and not a recipient. Recorded so the next reader sees a decision rather than an omission.
- **THE WORDS MOVED TO `lib/poSend.js` FOR A DIFFERENT REASON THAN #281's, and both reasons are worth keeping.** That issue moved the vendor mail's copy so `offline/line-vocabulary.mjs` could read it, because a vendor would not recognize a wrong word. This one is read by a colleague, so that argument does not reach it. What does: **`lib/email.js` throws at module load without `RESEND_API_KEY`, so the offline tier can never import it** — a body assembled inside that file can be read by a check but never CALLED, and the mutant this issue guards is a caller that forgets to pass the order's url. As a pure builder the body can be called with the url missing and seen to say `undefined`. The vocabulary coverage comes along free. The remaining three sends stay inline: their wording is their own issues' and this rewrote none of them.
- **THE MUTANT IS CAUGHT TWICE BECAUSE ONE ASSERTION CANNOT REACH BOTH HALVES.** A missing property is not an error anywhere on this path: the builder interpolates it, Resend accepts the mail, `notifyPOSigned` swallows nothing because nothing threw, and the reader gets a dead link to the one screen they now have work on. The behavioral half calls the builder without the url; the source half asserts `poUrl` by name at the call site, and its shape (`${baseUrl}/pos/`), since a property of the right name holding the request's path is the same defect one level in. **Both were run against the mutation rather than reasoned about**: dropping `poUrl:` from `lib/notifications.js` fails two assertions and takes `npm test` to exit 1, and re-pointing it at `/prs/` fails two others.
- **WHICH OF THE FIVE SENDS PUT MONEY THROUGH `formatUSD`, measured after this change**, since #233's rule was written about screens and the mail path was never audited against it. `sendMagicLinkEmail` and `sendSignerTurnEmail` carry no figure. `sendPOToVendorEmail` is formatted, at its call site in `sendPOToVendorAction` (#281). `sendPOSignedEmail` is formatted as of this issue — it printed `po.totalAmount` raw until now, so `HYE-PO-260819-27`, whose `Total Amount` is `220.00000000000003` on this base, would have gone out carrying every digit. **`sendPOAwaitingSignatureEmail` was still raw** at the end of this issue, from `notifyPOAwaitingSignature`, and it is the President who reads it — left for its own issue rather than fixed here, since this one rewrites a single mail's body and that one's wording belongs to whoever changes it. #292 is that issue, and it moved the formatting one layer down for all three: see its own section below.
- **Not in this issue:** the raw total in the awaiting-signature mail and the unlinked `PR:` line on `/pos/[poId]` (both filed separately), the strip for signed-but-unsent orders (recorded under #281), the other three inline mail bodies, and any change to who receives this.

### Listing the signed orders nobody has sent (#295)

#281 put the send in the app and gave it to the requester as well as the office; #290 tells the requester once, by mail, at the moment of signature. After that the only trace was a control on a page nobody has a reason to open, so an order whose owner read that mail on leave never reached the vendor and no screen said so. #281 recorded this strip as the work it was not doing; this is it, and the second strip on `/pos`.

- **IT COUNTS `Sent At` AND NEVER THE STATUS BESIDE IT, which is #281's rule applied rather than a new one.** The two are written in one operation, so they agree everywhere on this base — 30 rows either way, which is exactly what makes reading the wrong one invisible. They come apart in two places: a hand edit, and a send whose record write failed. **The second is the dangerous one**: the vendor HAS that order, and a status test would list it and tell somebody to send it again — the one thing a strip about sending must never say. #281's own words settle which field wins: "the timestamp is the fact while the status is the stage".
- **`"Withdrawn"` IS SPELLED IN THE SELECTOR, AND THAT IS THE COST OF THE TIER BOUNDARY.** `PO_WITHDRAWN_STATUS` lives in `lib/airtable/purchaseOrders.js`, which throws at module load without credentials, so no offline-safe module can import it — `lib/poSend.js:getPOSendEligibility` spells the same string for the same reason, and this joins the sweep #281 recorded rather than starting one. **Reading the status rather than `Withdrawn At` is deliberate:** `isPOWithdrawn` is the app's one implementation of that question and it reads the status, so keying on the timestamp would be a second answer to it. **The exclusion has a witness on the base**: `HYE-PO-260819-26` is withdrawn AND signed with no `Sent At`, so an unconditional list would carry it forever — a withdrawn order's `Sent At` is empty and will never be filled.
- **NO THRESHOLD, AND #263 SUPPLIES THE AXIS RATHER THAN THIS ISSUE ARGUING ONE.** That issue put a threshold on the invoice strip because "the vendor emails the invoice at shipment, so an invoice with no delivery matched to it is what an ordinary Tuesday looks like", and it recorded the other half of its own rule in the same breath: "material standing uninvoiced reads as waiting from the first day, so `AWAITING_INVOICE_COPY` carries no threshold and must not grow one". **What is waited for here is one click by a colleague who was emailed at the signature, not a vendor's shipment**, so this axis is the second kind. The only threshold that would fit it is "not today's", which buys nothing measurable and hides exactly the case #295 names — the requester who read the mail and was pulled away — for as long as it takes to matter. **If the office ever reports same-day orders as noise, the shape to copy is #263's**: a constant in `lib/poListView.js`, a sentence in the copy that names it, and a check pinning the two so a tuned number cannot leave the strip claiming the old one.
  - **THE 30 ROWS THIS SHOWS TODAY ARE A SEED ARTIFACT AND NOT EVIDENCE FOR A THRESHOLD.** 29 of them were signed before #281 existed, when no send path could have emptied them; the thirtieth is `HYE-PO-260819-27`, signed during #290's verification, and it is the only honest instance on the base. **Measured both ways rather than argued**: with 26 of the pre-#281 rows temporarily marked sent the strip read 4 rows at 5d, 2d, 2d and 1d, which is what the steady state looks like. A reader who meets the 30-row screen and concludes the strip needs a threshold is reading the seed.
- **ONE VOICE AND NO CONTROL, AND BOTH FOLLOW FROM ONE FACT.** #281 put the vendor's address above the send button and made that the reason there is no confirmation dialog — "the reader has already seen where it goes" — so a button in a strip row, with no address beside it, would owe that dialog back. The row links to the order instead, where the address, the control and the document all are. With nothing offered there is nothing for a second voice to split over, which is #263's own reasoning for the invoice strip carrying one line where #176's carries two. **The sentence names no control either**, because who may send is per record rather than per role (#281) and a missing document changes which control the order's page even offers (#290) — so it says why the state matters instead: sending IS placing the order.
- **EVERY READER WHO CAN SEE AN ORDER SEES IT IN THE STRIP, which is what makes this fix reach the requester at all.** The rows come from the same `visible` array the table is built from, so the strip inherits `canViewPR` rather than applying a second rule; the office sees all of them and a requester back from leave sees their own. **`isMine` was available for free and is not used** — the table already computes it for its own filter — because a mark saying "yours" would imply the unmarked rows are not this reader's business, and for the office they are all its business.
- **NOT ONE NEW READ, AND `Sent By` IS WHY THE OBVIOUS NEXT COLUMN WOULD BREAK THAT.** `getAllPOs` already returns every order and `recordToPO` already carries `Sent At` (#281), `President Signed`, `President Signed At` and the links; Job and Vendor come out of the maps the table built. Measured on the render: **5 awaited calls and the same seven readers before and after**. The send writes `Status`, `Sent At`, `Sent By` and `Sent To` in one `updatePO`, so a row with no `Sent At` has no sender either — **0 of the 30 rows carry one** — and naming the person who has not acted would cost a Users read per row to name nobody.
- **THE ORDERING IS THE SHARED ONE, and this is its fourth caller.** `sortLongestWaitingFirst` takes `waitingSince`/`createdKey` rows, so the page maps first and sorts second — `app/invoices/page.js`'s shape. `waitingSince` holds the INSTANT of `President Signed At` while the row RENDERS its calendar day, which is #256's both-names rule and buys something real: two orders signed seven seconds apart on one day order exactly instead of falling to the id tie-break.
- **Not in this issue:** a send control anywhere but the order's own page, a threshold, a cap on the row count, `isMine` as a mark, and any change to #176's strip or to the table.

### Formatting every money figure the app emails (#292)

#290 found the order-signed mail printing `220.00000000000003` and routed that one figure through `formatUSD`. Two issues later the same shape was still on the mail asking the President to sign. #233 settled that money reaches a reader through `formatUSD`; the mail path had simply never been audited against it.

- **THE FIVE SENDERS, COUNTED, so nobody counts again.** `sendMagicLinkEmail` carries a link and a TTL in minutes. `sendSignerTurnEmail` carries a request id and a link — its `context` is free text and its one caller passes a human's correction note, so nothing the app computes reaches it. The other three carry the order's total: to the President who decides whether to sign, to the vendor who checks the right document arrived, and to the requester who has to recognize the order they must place. That count is now `offline/mail-money.mjs`'s table rather than a sentence here, with the reason per entry.
- **THE FIX IS ONE LAYER DOWN FROM #290's, AND THAT IS THE WHOLE POINT.** The money arrived at every builder already formatted, so the step that can be forgotten sat at the call site — which is exactly where #290 found it forgotten. The builders take the NUMBER and render it, so a caller has nothing to remember and passing `po.totalAmount` is the correct thing to pass. **This reverses a paragraph #290 wrote** (`SIGNED_NOTICE_COPY`'s "the total is formatted by the caller"), and reverses it for the reason that issue existed.
- **THE THIRD BODY MOVED OUT OF `lib/email.js`, WORD FOR WORD, AND THE CRITERION IS NOT TIDINESS.** That module throws at load without `RESEND_API_KEY`, so the offline tier can never import it: a body assembled there can be read as source and never CALLED, so no check can ask what figure it prints. A mail carrying a figure therefore has to be a pure builder; a mail carrying none has nothing for a check to compute, so the two that carry none keep their wording where their own issues put it. **The side effect is that `offline/line-vocabulary.mjs` can now read the President's mail** — it walks `*_COPY` constants — and the words were moved unchanged, so that check gained a body without gaining a decision.
- **IT WENT TO `lib/poUnsigned.js` RATHER THAN BESIDE THE OTHER TWO.** `lib/poSend.js` holds them and was the obvious home; #181's file-name test refused it — does the name make a claim the contents contradict — because that module's subject is sending the order to the vendor and this mail is not about that act. `poUnsigned.js` owns the signature axis since #281: the status a signature has not reached, the two it has, and now the message that asks for it.
- **THE ALTERNATIVE THAT WOULD HAVE CLOSED BOTH MUTANTS STRUCTURALLY WAS WEIGHED AND REJECTED.** A builder taking the mapped order record (`html({ po, … })`) and reading `po.totalAmount` itself leaves no money parameter to get wrong: neither a sibling figure nor a pre-formatted string could be passed, because nothing is passed. What it costs is that the copy would then depend on the mapper's field names, and a rename there would render `$0.00` in silence — trading a call-site mistake for a rename-time one, in a module whose whole value is being pure and shape-free. `getPOSendEligibility` does take a record, so the shape is not foreign; the check carries this weight instead, and that is why its call-site assertion is by SHAPE (`po.totalAmount` as a member expression) rather than by presence.
- **WHAT IS STRUCTURAL AND WHAT IS ENUMERATED.** Structural: money reaches a mail only as a number handed to a builder, so no sender takes a money parameter. Enumerated: which senders carry money at all — the check's table, which fails on a sender it has never heard of. The first makes the fix permanent for the three that exist; only the second notices a fourth. **The residual is named in the check's header:** the no-money test is a list of money-ish parameter names, so a mail carrying a figure in a parameter called `figure` passes that clause. It still fails the inventory until a human classifies it, and the classification is where the honesty has to live.
- **WHO PROVES WHAT, since neither half could prove the other.** The float is unreachable on this base — the two approved requests with no order both hold whole-number prices — so `220.00000000000003 → $220.00` is proved by calling each of the three builders offline. The real send proves the currency symbol and the cents: generating `HYE-PO-260826-01` from `HYE-PR-260819-04` mailed `Total Amount: $260.00` where the same code would have mailed `260` the day before.
- **A TOTAL NOBODY COULD READ STILL PRINTS AS `$0.00`, AND THIS ISSUE DELIBERATELY LEAVES IT.** `formatUSD` does `Number(value) || 0`, so `null`, `undefined` and `NaN` all render as a confident zero — and the same two call sites already print `—` for a vendor name they could not read. **So the mail's one uncheckable fact is its most confident one, in front of the reader with a decision attached**: the President is being asked to sign, and a signature on a `$0.00` order is either right or badly wrong with nothing on the screen to say which. What kept it out of this issue is that the two decisions come apart — this one is about five mails using one formatter, that one is about what absence looks like, and merged they could not be reverted separately. What it would take is a mail-side rendering of absence, not a change to `formatUSD`, whose zero-for-blank is a deliberate cell convention every screen depends on.
  - **NEITHER READING IS UNREACHABLE, WHICH IS WHY THE AMBIGUITY IS REAL.** A zero total is reachable in the app: `app/prs/new/actions.js` refuses a falsy `unitPrice`, which — as #254 established — means a typed `0` is refused rather than that no zero-priced item can exist, and `editAndContinueAction` writes `parseFloat(submitted.unitPrice)` with no such test, so a signer can set a price to `0` mid-chain. An unreadable total is reachable too: `notifyPOAwaitingSignature` re-fetches the order precisely because `Total Amount` is a formula over a rollup that is not populated until the ordered items are attached. **Measured on this base: 0 of 35 orders hold a zero or blank `Total Amount`, every one is a finite number, and the three smallest are 120** — and on the run above the figure was settled by the time the mail was built. So the hazard is not observed today, and nothing about it is prevented.
- **Not in this issue:** `formatUSD` itself, the two mails that carry no money, the wording of any mail (#288's inventory), and any screen's money rendering.

### Linking an order to the request it came from (#293)

`/pos/[poId]` printed `PR: {prId}` as text, so a reader on an order had no way into the request behind it. #290 removed the request's link from the order-signed mail — a reader placing an order needs the order — and left that gap with nothing over it. The identifier is a link now.

- **THE GATE WAS ALREADY SPENT, AND FINDING THAT IS MOST OF THE ISSUE.** The page loads the parent PR at the top and refuses on `canViewPR` before rendering anything, so **every reader who sees this line has already passed the gate on this exact record**. Nothing was added: no second call, no per-element condition, and no new predicate. The issue was written expecting a refused reader to be shown something in place of the link, and there is no such reader on this page — a refusal here is the whole page reading `PO not found.`, and the body was corrected to say so.
- **A CONDITION ON THIS ONE LINE WOULD HAVE BEEN THE DEFECT, WHICH IS THE INVERSION WORTH RECORDING.** It reads as the safe choice. It would claim a reader who may open the page but not the request — a state `canViewPR` cannot produce, since it is the same predicate on the same record — and it would sit beside `Job`, `Vendor` and every figure in the items table, all equally PR-derived and none of them conditional. So the information it pretended to withhold would already be on the screen, which is the shape the quiet-mutant test was aimed at.
- **`/materials` GATES THE SAME IDENTIFIER PER ROW, AND THE DIFFERENCE IS THE UNIT AND NOT THE RULE.** `materials.md` records that PO ID, PR ID and Job there are shown only to a viewer who passes `canViewPR` on the source PO's parent PR — "the same gate `app/pos/[poId]` uses" — and that a refused row renders `—`. That page shows rows drawn from many requests and cannot refuse itself, so the rule has to be asked once per row; this page is one document and refuses itself, so it is asked once. One rule, two application units, and the `—` convention belongs to the page that has refused readers.
- **THE REVERSE LINK ALREADY EXISTED AND SETTLED THE SHAPE.** `/prs/[prId]` renders a `Purchase Order` section with the order's ID as an underlined identifier and its status beside it, gated by nothing but the page's own `canViewPR` — that page's #143 comment even cites this one's gate reading the parent PR. So the visible shape here is the same: an underlined identifier, no badge, no button.
- **AND THE PAIR IS ONE MECHANISM AS WELL AS ONE SHAPE, WHICH TOOK A SECOND ONE-LINE EDIT.** That side was a plain `<a>` holding the order's path — a full document load, and unencoded — while `Link` with `encodeURIComponent` is what the request list's own back-link two hundred lines above it uses, and what all three record links on the order page use. So `/prs/[prId]` takes `Link` too. **There was nothing to weigh:** the same file already had the other spelling, no reader can tell the two apart, and what changes is the way to one destination rather than anything somebody could decide. Leaving it would have made this branch's claim that the two screens point at each other the same way true only of what is visible.
  - **IT ALSO MAKES A BRIEF LINE TRUE THAT WAS NOT.** `prs-prId.md` has said "The purchase order this generated is a link both ways" since the briefs were written, and until this branch the order's side was text. The claim was about this pair and it was half false; nothing had to be corrected because the code caught up with it.
- **NO AIRTABLE OPERATION IS ADDED, and the reason is structural rather than measured.** `canViewPR` is pure and already called with the loaded `user` and `pr`; the rendered value is that record's primary field. The edit introduces no `await` and no import, so nothing in the render's read sequence moves.
- **Not in this issue:** the `PR:` label itself (#288's inventory), and any change to what `canViewPR` decides.

### PO Items

- **The item axis (#18).** `Material` (link -> Materials, single) is written in the create since #723, beside the copies taken off it (`Material Specification`, `Part Number`), so no field of an ordered item is written after creation. From #18 until then it was the **one** field that was, by `setPOItemMaterial` from `lib/materialsCache.js`, outside PO generation's rollback so a cache failure could not undo a PO. There is no general-purpose `updatePOItem`, on purpose.
- **Computed here, and this is where the which-POs-count rule lives:** `PO Status` (lookup via PO), `Invoiced Qty` (rollup = SUM of `Invoice Items.Qty` through the **PO Item** link, not through PO) and `Ordered Qty` (formula = `IF({PO Status} & "" = "Withdrawn", 0, {Qty})` — the ordered item's `Qty` on an order not withdrawn and 0 on a withdrawn one; `Committed Qty` until #685). `Signed Qty` stood beside it (formula = `IF(OR({PO Status} & "" = "Signed", {PO Status} & "" = "Sent to Vendor"), {Qty}, 0)`, widened by #281) until #675 counted a job's ordered quantity by `Ordered Qty` and took it off both bases by hand; this line still listed it, corrected by #685. The rule sits in this one named field rather than inside each Materials rollup's condition: a rollup condition is invisible in a schema dump, unreadable from code, and would have to be repeated per rollup. The `& ""` coerces the `PO Status` lookup — an array — to text; **verified with real values across all three statuses (#18)**, since a silent coercion to `""` would have folded withdrawn quantity into the order book.
- **Rollup chain:** `Invoice Items.Qty` -> `PO Items.Invoiced Qty` -> `Materials.Invoiced Qty`; and `PO Items.Ordered Qty` -> `Materials.Ordered Qty`. Two levels, both measured as already settled on the first read after the write that feeds them.
- **`Delivered Qty` (#162)** — rollup, SUM of `Delivery Items.Qty` through the **`PO Item`** link (not through PO). Rolled up to the ordered item rather than to any invoice item because material often arrives before an invoice exists. Read under the same condition as `Invoiced Qty` and measured the same way: allocation subtracts it from `Qty` to decide what an ordered item can still absorb, so a lagging value would over-allocate the NEXT delivery to an ordered item already full — measured already correct on the first read after `create()` returned (`reads === 1`), and re-measured on every run of `verify-deliveries-162.mjs`. That script is also the only place the rollup's AGGREGATION FUNCTION is proved, since Airtable's Metadata API does not expose it: 4 + 5 = 9 distinguishes SUM from a COUNT of 2, and nothing in a schema dump can. No status condition, matching `Invoiced Qty`: allocation only selects ordered items whose `Ordered Qty` is above zero, so a withdrawn PO's ordered items are never targets. **Deliberately NOT chained onto `Materials`** — #20 is Job-scoped and Materials' quantity rollups ignore Job. **#20 still reads `Delivery Items` directly, but for a different reason since #165.** The old one is gone: every row now names an ordered item, so nothing is missing from the rollup. The new one is that this field now SUMS TWO DIFFERENT FACTS. An attached over-delivery row pushes it above the ordered item's `Qty` — deliberately (see "Over-delivery is flagged") — so `Delivered Qty` alone cannot say how much was delivered *against* the order versus *beyond* it. Only `Delivery Items` carries `Over Delivered` per row, and separating those two is exactly what a discrepancy screen is for. **#166 is the first reader to act on that**, and it reads the rows for exactly this reason: it reports "arrived against the order" and "delivered beyond it" as separate facts, which the rollup cannot decompose. It still reads `Invoiced Qty` from the rollup, because there the ORDERED ITEM's total across every invoice is precisely what is wanted (see "Delivery status").
- **This table has NO `PO Record ID` lookup, and the reason it is worth saying is that it used to (#19, deleted since).** The field was misconfigured: despite the name it was a lookup, through the `PO` link, of `Purchase Orders."Invoice Items"`, so it returned the PO's *invoice-item link array* rather than its record id — measured, a filter on it matched 0 of 4 expected rows and the raw value on a real ordered item was two Invoice Item ids. It was the only one of the base's `* Record ID` lookups that was wrong; the rest resolve to a `_Record ID` RECORD_ID() formula and work. Nothing ever read it, so deleting it broke nothing, and **the standing instruction is unchanged: batch PO Items by `RECORD_ID()` via `findByRecordIds`.** The episode is kept because it is the cleanest example of the hazard the "Airtable side is outside CI" convention describes — a field that looked right from its name, was wrong in a way no file-only check could see, and sat there because nothing read it. That is also the argument against adding a lookup nobody reads: #162's two new tables need none, since every read reaches them through a reverse-link or the primary field.

### Approved requests with no purchase order (#176)

A strip above the table listing approved PRs whose generation failed, with the
Admin retry on each row. The first of three built to the same shape — #216 puts
deliveries with no invoice above `/invoices`, #217 puts over-deliveries with no
correction above `/prs`.

- **IT IS ON `/pos`, AND WHO CAN ACT IS WHY.** `generatePOAction` is
  `withAdminAction`, Admin is office staff, and the office works from that
  screen; a strip on the request list would offer an action most of its readers
  cannot take. The requester's path to knowing is unchanged and is that PR's own
  detail page, whose copy #176 also corrects. #217 putting a site-facing strip on
  `/prs` is the other half of the symmetry.
- **THAT A MISSING ORDER CANNOT APPEAR IN A LIST OF ORDERS IS WHY THIS IS A STRIP
  RATHER THAN A COLUMN.** A strip is what shows a list what the list structurally
  cannot: there is no row here to carry the fact, because the row is the thing
  that does not exist. The same sentence is why `/pos` needed something new at all
  rather than a seventh column, which the declared 52rem budget has no room for.
- **THE EMPTY STATE RENDERS NOTHING, AND THAT IS HOW THE SCREEN SAYS IT IS
  NORMAL.** A standing "all clear" line above every list is a thing people learn
  to skip, and then it is not a signal on the day it changes. #19's `statusTag` is
  the precedent already here — it reports exceptions and stays silent otherwise,
  which is the reason this file gives for not reusing it in a Status column. The
  counter-argument is real and was weighed: an invisible feature cannot be learned
  and "nothing to fix" looks like "the strip is broken". What answers it is the
  offline check plus having looked at both states in a browser, not a permanent
  banner. **This is meant to be the rule for all three strips.**
- **ROWS CARRY PR ID, Job, Vendor — and nothing the table below
  repeats,** because the table below holds no row for any of them. It uses the same
  values and separator as the list's own columns, so a reader locating work
  reads one shape in both places. **They carried a second field until #314**, and both
  strips lost it with the column for that reason: a strip row is a row a reader
  scans, so it follows the column's rule, and a strip disagreeing with the table
  above it would be #314's own finding reproduced on one screen.
- **ASCENDING BY `PR ID`, WHICH IS AN APPROXIMATION AND SAYS SO.**
  `Purchase Requests` records no approval instant — `Created At` and `Withdrawn At`
  and nothing between — so "longest stuck first" is not answerable and the raise
  date stands in for it. A PR raised long ago and approved today therefore floats
  too high rather than sinking too low, which is the direction to be wrong in: a
  non-urgent row near the top costs one glance, an urgent row at the bottom of a
  growing list costs the whole point of the strip. Descending was the first choice
  and is exactly that inversion.
- **`PO Signed` IS IN THE STATUS SET AND SHOULD NEVER MATCH.** That status fires
  when the President signs the generated order, so such a PR necessarily has one.
  It is included because `generatePOHandler` accepts both statuses and the PR
  detail page renders its PO section for both — a narrower set here would disagree
  with the two places that already decided this — and because an anomaly is better
  surfaced than filtered away.
- **TWO VOICES, one heading.** The fact is the same for everyone; the next step is
  not, since only an Admin can run the retry. Same split `lib/poWithdraw.js` makes
  between `modal` and `banner`. A strip that offers an action to someone who cannot
  take it reads as their fault.
- **NEITHER VOICE SAYS "yet", which is the half of #176 that is copy.** The PR
  detail page said "PO generation hasn't completed yet". Generation is synchronous
  inside the approving action and never retries itself, so a request showing that
  line had already failed and `yet` told the reader to wait for something that
  would not arrive. Both screens now read the same sentence out of
  `lib/poListView.js`.
- **OUTSIDE THE TABLE'S WIDTH BUDGET, INSIDE THE PAGE'S.** The table is
  `table-fixed` with a `colgroup` summing to exactly 52rem and no slack; a strip is
  not a column, so it re-cuts nothing. **THAT SUM WAS #166's SIX COLUMNS AND HAS
  BEEN NEITHER SINCE #235 (#183):** the colgroup declares eight now, 58.25rem, past
  the page and scrolling inside its own container — which strengthens this bullet
  rather than weakening it, since a strip that re-cut nothing when the table had no
  slack re-cuts nothing when it has less than none. The figure is in the #314
  bullet above. It does share the 832px, and it is a list of
  one-line rows rather than a second table — two stacked tables read as one dataset
  split in half, and #216 and #217 show different facts on the same shape, which a
  line of text carries and a `colgroup` does not. **Measured, not counted:** 832px
  strip, rows at 26px (Admin, with the button) and 20px (without), `scrollWidth`
  equal to `clientWidth` on every row, no horizontal scrollbar.
- **ONE SELECT, NEVER PER ROW.** `getApprovedPRs` filters on `Status`, which is a
  plain select and so legal in a formula; whether `Purchase Orders` is empty is
  asked of the mapped record instead, since a formula sees a link field as its
  primary-field text. Job and Vendor come from maps the table already built.
  Measured on this base: `/pos` went 8 to 9 operations, and the ninth is that
  select. **`scoped-fixture@` measured 8 rather than 9 on the same code**, which is
  not a second cost model: the only read that depends on the visible set is
  `getPOItemsByRecordIds`, chunked at 50 ids, and 34 visible orders carry few
  enough ordered items for one chunk where 40 need two.
- **THE STRIP IS GATED BY `canViewPR`, APPLIED TO THE REQUESTS.** There are no
  orders here to gate. A viewer who can see none of them gets no strip, which is
  the same answer the table gives and for the same reason: a refused row is absent
  rather than announced.
- **THE RETRY IS `generatePOAction` UNCHANGED**, not a second action for this
  screen — it is already `withAdminAction`-wrapped and is a no-op once an order
  exists. It redirects to the PR, so pressing it here leaves this page. That was
  left alone deliberately: the redirect is right for the caller that already
  existed, and changing a shared action's behavior on the evidence of one new
  screen is a decision worth having all three strips in hand for.

### Showing an unsigned order where an invoice can be attached (#198)

`#168` stopped hiding unsigned POs from the invoice-side queries and said so: an
invoice against one is exactly the thing that must not be lost. What it left is that
such a PO reaches the picker carrying nothing, so the office selects an order the
President never approved without learning that. This adds the signal and changes no
query — `lib/poUnsigned.js`.

- **A FLAG BESIDE `isOpen`, NOT A BUCKET LIKE `withdrawn`, AND THE DIFFERENCE IS
  SELECTABILITY.** `/api/invoices/detect-po` keeps a withdrawn PO out of `confirmed`
  entirely because nothing may be invoiced against it; an unsigned one must stay
  selectable, which is the whole point of #168's narrowing. So it rides on the
  candidate, in the same category as `isOpen`: a fact that changes what a reader knows
  and nothing about what the form does. Its tone is not raised either — `withdrawn`
  forces `level: "warning"` because that PO is unusable, while here invoicing is the
  normal path and a warning would make the office read ordinary work as a problem.
- **THE SEARCH ESCAPE HATCH WAS THE THIRD OFFERED SURFACE AND THE ISSUE'S TEXT DID NOT
  NAME IT AT FIRST.** `/api/pos/search` projected `{id, poId, vendorId, shippingFee}`
  and dropped `Status`, so the one surface that could not have shown this was the
  results list inside the same picker. #168 made both readers share one filter
  fragment and left their two response shapes alone, which is the same asymmetry it
  was diagnosing, one level out: a PO the dropdown marks and the search does not. The
  issue body was amended to name the hatch before this was implemented.
- **THE PROJECTION CARRIES `unsigned`, A BOOLEAN, RATHER THAN `Status`.** Widening it
  to the status string would have been shorter and would have put the judgment in the
  browser, giving `isPOUnsigned` a second implementation to drift from. The judgment
  runs on the server at each of the three surfaces — the form's page mapper, the search
  route, the detect route — and every PO shape the client holds carries the answer
  under one name, which is what lets one label helper serve all three.
  `offline/po-unsigned.mjs` asserts the form spells no status string and reads no PO's
  `status`; that assertion started as a blanket ban on `.status ===` and failed on the
  form's own upload and fetch state machines, so it is narrowed and says why.
- **IT READS `Status` AND NEVER `President Signed`, WHICH NO SCREEN COULD SHOW.** A PO
  withdrawn before it was ever signed has `presidentSigned: false` and is not awaiting
  a signature — that order ended. The checkbox is the plausible wrong field: it sits on
  the same record, reads as the same question, and agrees with the right answer on every
  PO an offered surface can hold, because a withdrawn PO reaches none of them. Pinned
  in the offline tier with that exact case and with a mutant keyed on the checkbox.
- **THE COPY SAYS WHAT IS OBSERVED AND STOPS.** The record cannot say which cause it is
  — the site ordering directly, or a corrective order that exists because material
  arrived — so the clause names the missing signature and the fact that the PO was
  still selected. It is the `withdrawn` note inverted in exactly one clause: that one
  says it was NOT selected. An earlier draft ended "an invoice against an unsigned
  order has to be recorded", which reads as an instruction about work the office is
  already doing right; it reads "an invoice can be recorded against an unsigned order"
  instead, and the offline check bars the modal verbs and the cause words from it.
- **THE BANNER SAYS IT ONLY WHERE THE APP SELECTED THE PO.** The two auto-fill branches
  carry the clause; the vendor-conflict branch and the "not auto-applied, a PO or items
  are already entered" branch do not, because "it was still selected" would be false
  there. Nothing is lost by the silence: both of those branches tell the reader to
  select manually, and the option they then open reads `— unsigned`. The alternative was
  a second voice for the unselected case, which is more copy for the rarer branch and
  two sentences to keep in step.
- **`statusTag` IS NOT REUSED, and `/pos` already refused it once for its own reason.**
  That rule (#19) is a three-status tag for the material screens, silent for `Signed`
  and worded `PO unsigned` because it renders beside a VENDOR name and has to name its
  subject. A picker option is the PO's own id, so naming the subject again repeats it.
  **The condition for merging is measurable:** the day this signal needs the withdrawn
  or unknown-status branches, one function covers both and this one goes.
- **NO NEW READ ANYWHERE.** `recordToPO` already returns `status`, so all three surfaces
  had the fact in hand; the flag is a pure computation on a record each of them already
  fetched. `/invoices/new` has carried a `withOpsLabel` since #231, so the before and
  after are measurable there; the two routes are unlabeled, as every Route Handler in
  this repo is, and #224 owns that sweep.
- **`createInvoiceAction` IS UNTOUCHED.** It still refuses only `Withdrawn`. A signal is
  not a gate, and an unsigned order's invoice is the one this whole line of issues
  exists to keep.

### Leaving the PO list where the search found it (#242)

A slot's dropdown drew from the same list #57's search hatch merges its results into,
and the toggle cleared the slot's query, results and status while leaving the list
itself widened. So a form on which somebody searched once offered every order the
search returned, closed ones among them, in a control whose default set is that
vendor's open orders. The rule is `lib/poPickerOptions.js`.

- **#198 MADE IT VISIBLE RATHER THAN CAUSING IT.** The unsigned marker on the results
  told the closed orders apart from the ones that belong there. Before it, the widened
  dropdown looked like a longer list of the same kind of thing.
- **A SEARCHED ORDER IS OFFERED WHILE A SLOT HOLDS IT, AND THE CLAIM IS THAT NARROW
  BECAUSE `handleSlotChange` MAKES IT SO.** Picking a result resets the slot to
  `EMPTY_SLOT` with the id set, which closes that slot's search and drops its results in
  the same write — so from the moment a searched order matters, a slot holds it. An
  earlier draft of the rule also kept whatever an OPEN search still listed; that would
  have re-created this defect one slot over, since a second slot's dropdown would widen
  because somebody searched in the first.
- **DERIVED AT RENDER, NOT PRUNED FROM THE STATE.** Pruning on the toggle would have to
  spare whatever another slot's open results still list, and would need the same hook
  again on slot removal and on a vendor change; each miss strands orders in the list for
  the rest of the session. Deriving is idempotent, so no sequence of toggles can leave
  the state disagreeing with the rule, and **nothing is ever removed** — which is what
  keeps a picked result renderable. The alternative fails exactly there: prune the
  record and a result picked a moment later selects a value with no matching option,
  the misleading screen `posList` exists to prevent.
- **`posList` MEANS "RECORDS THE BROWSER HOLDS" AND THE DROPDOWN DECIDES WHAT IT MAY
  SHOW.** That split is why four other consumers need no change: the per-item PO select
  and the three Shipping Fee facts (prefill, mismatch warning, reference line) all read
  `selectedPos`, which is what the slots hold, and a held order is never dropped. **The
  issue body gives one reason for that and there are four** — it names the `<option>`
  the slot renders; the other three would have gone silent while the slot still showed
  the order.
- **ORIGIN IS EXPLICIT BECAUSE THE TWO MERGES MUST BE TOLD APART.** #46's detection
  merges an order and, in its non-pristine branch, leaves it unselected while telling
  the reader to pick it manually — so a rule that kept only what a slot holds deletes
  the affordance #46 built and #198 marked. Distinguishing by shape was the alternative
  (only search results carry `shippingFee`) and that is an accident of two projections
  rather than a statement about provenance.
- **DETECTION ALSO CLAIMS AN ORDER THE SEARCH ALREADY PUT THERE, and the hole this
  closes was opened by the narrowing itself.** Search for a closed order, do not pick
  it, then upload a file quoting it: the entry is already in the list, so the merge
  skipped it, so it stayed tagged as merely searched — and the banner would have named
  an order the dropdown no longer offers. `claimDetected` re-tags it and hands back the
  same array when it changed nothing, so the merge keeps its state identity.
- **THE QUIET MUTANT IS THE ONE THE CHECK NAMES FIRST.** Remove the narrowing and the
  form returns to the behavior this issue is about, the screen looks ordinary, and no
  other check reads this list — the same standing as #237's `always agree`. Two more are
  pinned: dropping the self-allowance clause hides the order a slot is displaying, and
  narrowing by any origin drops what detection merged.
- **NO NEW READ, AND NONE LATER EITHER.** Deriving removes nothing, so an order picked
  after a search needs no second request, and `poItemsCache` is never evicted anyway.
  Measured on the labeled route: 85 ops on `/invoices/new` before and after.

### Asking the base which orders are still open (#244)

`getOpenPOs` is one query — not withdrawn, and at least one ordered item with
something left to invoice — where it used to fetch every non-withdrawn order and
then ask each one in turn. The picker's set is unchanged; who computes it is not.

- **THE COST HAD NO CEILING, AND THAT IS WHY THIS IS A DEPLOYABILITY ISSUE RATHER
  THAN A PERFORMANCE ONE.** `isPoOpen` re-read the order and walked its ordered
  items, so the screen cost 1 + 2N with N the orders the company has ever placed
  and not withdrawn. Measured on this base: **83 operations, of the 85
  `/invoices/new` cost**, the other two being the session and the vendor list.
  Every other screen is bounded by one document's items or by the office's
  headcount; this one was bounded by history. Airtable's five requests a second
  is a whole-base limit that no plan raises, so one person opening this form asked
  for a multiple of the entire base's budget — which makes it a limit on
  concurrent users rather than on latency.
- **THE OLD COMMENT'S DEFENSE WAS TRUE OF ONE ORDER AND FALSE OF A LIST OF THEM.**
  It argued that an order with an unfulfilled item early in its list is cheap to
  confirm, which is correct — and irrelevant to a caller that pays that
  confirmation once per order. The early return bounds the walk WITHIN one order
  and does nothing about the number of orders, and the comment did not draw the
  distinction. Its true half is now on `getOpenPOs`, where the reader is.
- **TWO FIELDS, BECAUSE A ROLLUP AGGREGATES ONE CHILD FIELD.** `Qty - Invoiced
  Qty` cannot be computed inside a rollup, and a rollup CONDITION cannot compare
  one field against another either. Even if it could, this base already decided
  against conditions: `Ordered Qty`'s own description records that a condition
  is invisible in a schema dump, unreadable from code, and would have to be
  repeated per rollup. So the judgment sits in a named child field, `PO Items."Has
  Uninvoiced Qty"`, and `Purchase Orders."Uninvoiced Items"` sums it — the shape
  `Ordered Qty` -> `Materials."Ordered Qty"` already uses.
- **IT COUNTS ITEMS AND NOT QUANTITY, AND SUMMING THE QUANTITY WOULD BE WRONG
  RATHER THAN MERELY DIFFERENT.** An order with one item over-invoiced by 5 and
  another under-invoiced by 5 has zero uninvoiced quantity and is open. Openness
  is the OR of a per-item predicate, so the only faithful aggregate is a count of
  the items that pass it.
- **`Qty`, NOT `Ordered Qty`, in the child formula.** Withdrawal is already the
  picker query's other half, through the shared `PO_NOT_WITHDRAWN` fragment.
  Reading it in the formula as well would put one rule in two places, and the two
  would answer differently the day the status list changes. `getOpenPOs` is the
  fragment's third reader for the same reason — its two halves belong in one
  formula rather than in a call to `getPOsExceptWithdrawn` plus a filter.
- **`isPoOpen` IS GONE, AND ITS OTHER CALLER GOT CHEAPER, NOT MORE EXPENSIVE.**
  `/api/invoices/detect-po` asks about one order rather than all of them, which is
  the case the walk suited — but it had already fetched that order through
  `getPOById`, so the walk was a second read of a record in hand. It reads
  `Uninvoiced Items` off that record now, in the same pass that sets `unsigned`,
  and pays nothing. Reading the same field the picker filters on is also what
  stops the banner naming an order the dropdown withholds, which is exactly the
  asymmetry #168 was diagnosing.
- **WHAT IS INHERITED IS A LAG, AND IT IS NAMED RATHER THAN ASSUMED AWAY.** The
  walk read the rollup off a `.find()`; the query reads it through Airtable's
  query index, which `client.js` records can briefly miss a just-written record.
  Measured in `verify-open-orders-244.mjs` Part E in both directions, with the
  figure written onto `PO Items."Invoiced Qty"` in the base beside #18's
  first-read measurement, which was about the other surface. Both directions were
  survivable before the measurement: a newly generated order is appended to the
  picker by detection (`InvoiceForm.js`'s `posList`), and one that has just closed
  still raises the over-invoicing warning.
- **THE SET WAS COMPARED, NOT ASSUMED.** Both answers were computed over the whole
  base before and after: the same set on both sides, no order on one side
  only. `verify-open-orders-244.mjs` Part D re-runs that comparison every time.
- **The picker's own copy is untouched.** #198's unsigned mark and #242's search
  retention read what the picker is given, not how it was found, so neither has a
  seat in this change — both were re-checked in a browser rather than reasoned
  about.
- **Not in this issue:** #193's one-at-a-time reads elsewhere on this page, which
  is a different shape — batching a walk that runs once per order still grows with
  the orders. Nor the denylist-versus-allowlist question `PO_NOT_WITHDRAWN` still
  carries, recorded above and unchanged.

### An order's invoicing status (#235)

A purchase order said how much of what it ordered had been delivered and never
whether it had been invoiced. `summarizePOInvoicingStatus` is the delivery summary's
pair — `Invoiced` / `Partly invoiced` / `Awaiting invoice` / a dash — shown beside
the delivery chip on `/pos` and beside the `Invoices` heading on `/pos/[poId]`.

- **THE PAIR IS LINE FOR LINE, AND THAT IS THE POINT RATHER THAN A CONVENIENCE.**
  Same fold (ordered items, never quantities, since a PO's items carry different
  Units), same reserved middle (`anyInvoiced` separate from the completed count, so
  10 invoiced against 13 is partly invoiced rather than nothing), same dash from the same
  `countsAsOrdered`, same tones. It reads `Invoiced Qty` where its twin reads
  `Delivered Qty`, for the twin's own reason: the question at this scope is whether
  the ordered quantity was reached, and the rollup is the whole answer. The offline
  check compares the two result SHAPES rather than restating either.
- **#210's REMOVAL OF THE MIDDLE STATE DOES NOT REACH THIS SCOPE.** `partly-delivered`
  left `summarizeInvoiceStatus` because one invoice is answered by one delivery, so a
  shortfall is an error rather than a stage. An order is invoiced by as many invoices as
  the vendor sends, so a half-invoiced order is an ordinary middle — which is why the
  delivery axis already keeps `partly-delivered` here. Asserted rather than assumed,
  since carrying that removal across is the plausible mistake.
- **INVOICED BEYOND THE ORDER COUNTS AS INVOICED**, mirroring an over-delivery counting as
  delivered. It is also `hasUninvoicedQty`'s own reading — #57 defines an open ordered
  item as one with a POSITIVE remainder — so reusing it keeps one answer to "is there
  anything left to charge". The excess is not lost: it is the `(over)` mark beside
  `Invoiced` and `Quantity variance` on the item (#179's `Order variance` until #623),
  which is #241's division
  between a chip that states the state and an item that points at the exception.
- **A WITHDRAWN ORDER IS A DASH AND HIDES NOTHING.** `countsAsOrdered` empties the
  judged set, exactly as on the delivery axis. `getPOWithdrawEligibility` refuses to
  withdraw an order any invoice item charges, so "withdrawn and invoiced" is
  unreachable through the app; where hand-entered data reaches it the two axes at
  least say the same thing rather than disagreeing.
- **THE GATE OPENED AND `Paid` DID NOT, WHICH IS THE FIX #233 ASKED FOR IN ADVANCE.**
  `isPrivileged` gated four unrelated things on `/pos/[poId]`: the projection choice,
  the `Invoiced` column, the invoices section, the internal `Delivery Address Used`
  field, and the sign/regenerate controls. The first three are invoice-derived and
  open — #211 settled that what a vendor invoiced is readable by anyone who may read the
  order behind it. The rest stay, under `isOffice`; the payment badge stays under
  `seesPayment`. **Two flags with the same value today and separate names**, which is
  what stops the next widening from carrying payment along silently. The projection
  branch went with it: one `getInvoicingStatusByPO` for both audiences, so the page
  cannot judge its chip from two field sets.
  - **THE NEXT WIDENING ARRIVED AND THE SEPARATE NAME DID ITS JOB (#309).** Payment is
    readable by anyone who reaches the invoice, so `seesPayment` is deleted and the
    badge is ungated; `isOffice` keeps the internal address line, which is not an
    invoice fact and did not move. Because the two were named apart, that was a
    deletion rather than a judgment about which half of one flag was meant — the pair
    is worth reaching for again rather than being read in hindsight as clutter that
    resolved itself. **Why the badge needs no gate of its own, structurally:** every
    invoice in that section charges THIS order, and a reader is here only because
    `canViewPR` admitted the request behind it, which is the clause
    `getVisibleInvoiceIds` reaches for an invoice. The badge also lost its date in the
    same issue and `PO_DOCUMENTS_COPY.badge.paid` is a plain string now — see
    `naming.md`. One more line on this page went stale unnoticed: the `Delivered`
    column's comment said it sits before `Invoiced` so a non-privileged viewer's
    columns stay contiguous, which #235 emptied by leaving one column set for every
    reader; corrected per #181 in the same branch.
- **`Invoiced Qty` JOINED TWO MAPPERS, and that is a policy change rather than a cost
  one.** `recordToPOItem` and `getPOItemsByRecordIds` both excluded it under #132's
  line; both pass no `fields`, so the record was already in hand and the field is
  free. `offline/source-shape.mjs` asserted its ABSENCE as its anti-vacuity probe and
  now asserts its presence, with the probe moved to `invoiceItems` — a field that
  belongs to the reconciliation mapper and must not spread, since a chip needs the
  total rather than the rows.
- **A SEVENTH COLUMN ON `/pos`, AND THE BUDGET IS DELIBERATELY NOT RE-CUT.** The six
  existing columns declared exactly 52rem, the width the page has, so the new one takes
  the row past it and a narrow window wraps or scrolls. **#314 TOOK 7rem OUT OF ONE OF
  THE SIX AND LEFT IT WHERE IT FELL (#183)**, so that sentence reads as a claim about
  today and is not one: the six are 45rem, the seven 51.625rem — back under the page —
  and the eight 58.25rem. The decision this bullet records is unaffected, since it is
  about not re-cutting rather than about which side of 52rem a given count lands on.
  That is left standing: those
  hand-declared rem widths are what the design pass will remove, so re-cutting them
  now — or stacking two chips in one cell, which is what #179 chose on `/invoices` —
  would be a pixel judgment made twice, once here and again after the design. What
  belongs on the screen is this issue's decision; how wide it sits is that work's
  input. Nothing is truncated.
- **MEASURED ON BOTH PATHS, BEFORE AND AFTER.** `/pos` 9 → 9 for the office and 8 → 8
  for an employee: the chip's field rides on a record the list already fetched.
  `/pos/[poId]` 14 → 14 for the office and **12 → 14 for an employee**, which is the
  price of opening the gate rather than a regression — the two batched reads that walk
  `Invoice Items` and then `Invoices` were the office's alone and are everyone's now.
  An order nothing has invoiced still pays for neither level, since `findByRecordIds`
  returns early on an empty id list.
- **ONE STEM ACROSS THE SET, WHICH IS #166's OWN TEST APPLIED AGAIN.** The words
  shipped as `Billed` / `Partly billed` / `Awaiting invoice`, which split the stem
  inside one closed set while the delivery axis reads `Delivered` / `Partly
  delivered` / `Awaiting delivery` on one. #166 dropped `arrival` for `delivery`
  because the table is `Deliveries`; the table here is `Invoices` and the rollup is
  `Invoiced Qty`, so the set is `Invoiced` / `Partly invoiced` / `Awaiting invoice`
  and the keys follow the words. The first draft's argument for `Billed` — that a
  chip states what the VENDOR did while `Invoiced` is the figure this app computes —
  is a real distinction and not worth two stems in four words; `Uninvoiced Items` and
  `Invoiced Qty` already put this repository on the other side of it. **`partly`,
  never `partially`**, for the same reason: the delivery axis says `Partly
  delivered`. The three words are now the deliveries list's exact ones, which is one
  question — has this been invoiced — asked at two scopes.
- **TWO WORD COLLISIONS, BOTH OF THEM THE DELIVERY AXIS'S ALREADY.** `/pos/[poId]`
  now carries an `Invoiced` chip beside an `Invoiced` column head, exactly as it has
  carried a `Delivered` chip beside a `Delivered` column head since #233: a chip is
  one of a closed set of three and a column head sits over a quantity, so the shapes
  keep them apart and neither needs renaming. And the LIST's head is `Invoice` while
  the detail's is `Invoiced` — the first names the axis whose chip fills the cells,
  the second names a quantity, which is the same pair as `Delivery` on the list
  against `Delivered` on the detail. Recorded because both read as inconsistencies
  to anyone who meets them without the pairing.
- **ALL FOUR CHIP VALUES ARE ON THE BASE, so none had to be seeded**: the orders an
  Admin sees carry `Invoiced`, `Awaiting invoice`, `Partly invoiced` and the dash
  between them, and an employee's narrower set carries the same four. The employee
  path was read as `scoped-fixture@`, whose `Invoices` section renders the chip and the
  charges and contains neither `Paid` nor `Not paid` — checked against the section's
  own DOM rather than the page's, since that is the only evidence `seesPayment` is
  doing anything. **That last clause is #235's measurement and is no longer the
  expected reading**: since #309 the same section rendered for `scoped-fixture@`
  carries `✓ Paid` or `Not paid` on every invoice, which is what the browser pass on
  that branch checked instead. The measurement stands as what was true under
  `seesPayment`.

### The one time a document names its zone (#374)

Every screen in the app draws a stored instant in the reader's own zone and
therefore names no zone at all. The order document is the one surface with no
reader to resolve against, so it is the one that names one — and it is also the
only vendor-facing thing this issue changes.

- **IT WAS ALREADY WRONG, WHICH IS WHY A DOCUMENT CHANGE IS IN SCOPE AT ALL.**
  `Signed {President Signed At}` went through a bare `toLocaleString()`, so the
  hour came out in whatever zone the renderer happened to be in — UTC on Vercel —
  with nothing on the paper saying so. A vendor comparing that line against the
  hour the President pressed the button saw a document five or six hours out, and
  had no way to tell whether the difference was a zone or an error.
- **THE COMPANY'S ZONE RATHER THAN UTC, AND THE BUYER'S ADDRESS IS THE
  ARGUMENT.** `HYE_BUYER_ADDRESS` puts the buyer in Cedar Park, Texas, and the
  vendors are US suppliers, so `3:51 PM CDT` is a time the reader converts
  nothing to read. `UTC` would have been correct and unambiguous and still
  arithmetic somebody has to do — which is the same objection the screens' own
  change is about, moved onto paper.
- **A ZONE NAME AND NEVER AN OFFSET, WHICH IS WHAT DAYLIGHT SAVING DECIDES.**
  `America/Chicago` is `CDT` for part of the year and `CST` for the rest, so a
  stored `-05:00` would be right for half of it and wrong in the half nobody
  checks. Measured: the same instant renders `9/14/2026, 3:51 PM CDT` in
  September and `1/14/2026, 2:51 PM CST` in January, from the one constant.
  `offline/instant-rendering.mjs` holds the shape of the value rather than the
  constant's name, so an offset typed into it is a failing check.
- **A CONSTANT AND NOT AN ENVIRONMENT VARIABLE.** A zone is not a secret and not
  a per-deployment fact, and the three variables this app reads are all one or
  the other. What settles it is the failure mode: a variable missing on one
  deployment changes what a vendor's document says, silently, and no check in
  this repository can read an environment. It sits beside `HYE_BUYER_NAME` for
  the reason that constant sits there — the company's own facts, as a vendor
  reads them on the order.
- **AND THE LOCALE IS PINNED IN THE SAME LINE, WHICH WAS A SECOND SILENT
  DEPENDENCE ON THE RENDERER.** The call passed no locale, so the day and month
  came out in whatever order the runtime preferred. `formatUSD` already fixes
  `en-US` because a vendor reads the figure; the same reasoning reaches the date,
  and the two now travel together at one call site.
- **WHAT IS NOT PROVED HERE, and it is the half that needs a base write.**
  Nothing generated a PDF: doing so writes a Blob object and an Airtable
  attachment. What was measured is the formatter's output for both halves of the
  year, at the node level, from the constants the document uses. The line in the
  document is that string inside a `<Text>`, and nothing else stands between the
  two.

### What the order list filters by (#324)

Four axes, from a bar `/pos` shares with the other three document lists. The rule that decides which closed sets become filters is `lib/listFilters.js`, and its derivation is in `docs/notes/deliveries-and-invoices.md`; this is what it settled here.

- **THE VENDOR PICKER IS THE AXIS EVERY ONE OF THESE LISTS WAS MISSING.** All four head a `Vendor` column and none could narrow by it, so a reader chasing one vendor had nothing. It is the same control as the job picker — searchable, several at once — rather than a single select, because one control with one parameter shape is the point of the issue and the stated need (one vendor) is served by picking one. A vendor is never blank on a row here: `Purchase Orders."Vendor"` is a lookup through the request, and `createPRAction` refuses a submit without one.
- **THE JOB PICKER'S OPTIONS ARE UNCHANGED AND `/prs` MOVED TO THEM.** The note above under #168 recorded this list's rule as "a deliberate divergence from `/prs`" and said the fix was a UI decision made where the page was new. That is closed: both lists take their options from the visible rows now, and the reason is the one written there — an assignment with no order on it is an option that empties the table, and an order reachable through `canViewPR` clause 5 or 6 was a row no filter could reach.
- **THE TOGGLE'S WORD DID NOT MOVE AND THE BRIEF'S DID.** `Requested by me` is true of both request-side rows; `Raised by me` is false of an order, since an order is generated when a request is fully approved and #138 records that it carries no requester of its own. `docs/briefs/pos.md` had been quoting `Raised by me` since it was written, which made it false about this screen — corrected here rather than filed (#181). `docs/notes/purchase-requests.md` carries the tie-break.
- **THE THREE CHIPS GET NO CONTROLS.** `Awaiting X` -> `Partly X` -> `X` is a wait with degrees on all three axes, so each is a strip's subject rather than a filter's — and two of the three already have their strip, on the screen where the outcome is recorded. The `Status` column is a stage the order is IN rather than a wait, which is why it filters: `Withdrawn` is terminal and is not "behind" `Signed`. The one genuine wait inside that set already got carved out into a strip by #295, which is the pattern rather than a counterexample.
- **`EMPTY_COPY` AND `emptyStateKind` LEFT `lib/poListView.js` FOR `lib/listFilters.js`.** Neither the sentences nor the ordering changed; what changed is that three more lists became callers, and a judgment four screens make cannot live in one list's own view module. This was the only list obeying the three-way rule it stated — `/prs` folded two of the three together and `/deliveries` was saying `yet` to a reader whose scope was simply empty. `offline/po-list-view.mjs` gave its empty-state block to `offline/list-filters.mjs` for the same reason, and keeps everything about the Status text and both strips.
- **NEITHER STRIP IS NARROWED BY THE BAR.** `AwaitingPOStrip` selects approved requests with no order and `AwaitingSendStrip` selects signed orders with no send; each heading carries a count of what is waiting, so a filtered count under an unfiltered sentence would be the heading lying. The table's filters narrow the table.

### What the order list searches (#325)

A box above the bar, on `/pos` as on the other three. The rule that decides what a list searches is `lib/listFilters.js` and its derivation is in `docs/notes/deliveries-and-invoices.md`; this is what it settled here.

- **AN ORDER HAS NO SECOND NAME, AND THE LIVE SCHEMA IS WHERE THAT WAS CHECKED RATHER THAN ASSUMED.** `Purchase Orders` holds `PO ID` and no vendor-side code of any kind — `Sent To` is the email address the PDF went to (#281), which is an address and not a name. So the box takes three names where `/invoices` takes four, and the reason is the strongest one available: **what the vendor receives IS the document this app generates**, with our own id printed on it, so there is no second name for the order to have. A vendor ringing about an order quotes ours.
- **THE PARENT REQUEST'S `PR ID` IS NOT SEARCHED, AND IT IS THE ONE EXCLUSION SPECIFIC TO THIS LIST.** An order is strictly 1:1 with a request and this page already holds `prById`, so it would have cost nothing — which is exactly why it is worth writing down that cost is not the test. A `PR ID` names the REQUEST; searching it here would make one typed string mean two different things on two lists with neither screen saying so, and it is the first step of the chain the rule exists to stop. `/prs` is where a request is found, and the order is one click along.
- **THE THREE CHIPS AND THE `Status` COLUMN ARE UNTOUCHED.** The box matches names, not states; what a reader narrows a state by is the select #324 gave this list.
- **NEITHER STRIP IS NARROWED BY THE BOX**, for the reason neither is narrowed by the bar: each heading carries a count of what is waiting, and a filtered count under an unfiltered sentence is the heading lying.

### The freeze refuses a figure the order cannot carry (#308)

The request half of this issue is in `docs/notes/purchase-requests.md`. What belongs here is the last door: `createPOItem` and `createPO`, and what the retry says when one of them shuts.

- **THE FREEZE IS WHERE OUR OWN CODE MULTIPLIES THESE TWO, WHICH IS WHY IT GUARDS RATHER THAN TRUSTING THE REQUEST.** `createPOItem` writes `Amount: qty * unitPrice` as a STATIC currency value — unlike an invoice item's, which is a live Airtable formula — and that figure rolls into `Purchase Orders."Items Subtotal"` and `Total Amount`, which is the TOTAL line on the PDF the office emails the vendor (#281). A fraction reaching here is not a mark on a record; it is a wrong number on a document that has left the building.
- **IT IS UNREACHABLE THROUGH THIS APP, AND THAT IS THE ARGUMENT FOR IT RATHER THAN AGAINST.** With `createItem` and `updateItem` guarded, every path into `PR Items` is refused upstream. The one path that still arrives is a hand edit in the Airtable UI, which `docs/notes/deliveries-and-invoices.md` records under #254 as the case nothing in this repository catches. A guard whose only trigger is that case is the definition of a last line, not dead code.
- **TWO CALL SITES BECAUSE THERE ARE TWO TABLES AND TWO FIELDS.** `createPOItem` asks both halves of the rule; `createPO` asks only `assertWholeCentPrice`, on the `Shipping Fee` it freezes off the request. One judgment, two doors — and the fee goes through a door of its own because it is written by a different function on a different table, not because it is a different rule.
- **THE FAILURE IS LOUD, RECOVERABLE AND ALREADY HAS A SCREEN.** A throw rolls `generatePOForApprovedPR` back and leaves the request Approved with no order. `approveAction` already swallows a generation failure as non-fatal by design (#10), and `selectPRsAwaitingPO` already selects exactly that state — status Approved, no `Purchase Orders` link — so `/pos`'s #176 strip lists the row and offers the Admin retry. Nothing new was needed to make the state visible.
- **WHAT WAS NEEDED IS THE REASON, AND THE RETRY HAD NONE.** `generatePOHandler` answered every failure with `Something went wrong generating the PO. Please try again.`, which for this one is uninformative AND false: the retry fails identically until the row is repaired, so the sentence invites a loop. The guard's throw carries `PRECISION_BLOCKED` and the handler matches on it, returning `PRECISION_BLOCKED_COPY`. **A code rather than the message**, because the message names a field, a value and two issue numbers, and matching on prose is a rule that breaks when somebody improves a sentence.
  - **THE SENTENCE NAMES AIRTABLE BECAUSE THE APP HAS NO OTHER ANSWER.** `editAndContinueAction` requires `In Review`, so an Approved request's items are past editing here. `/deliveries` already names Airtable in its own out-of-scope sentence, so this is the app's existing grammar rather than a new admission.
  - **IT DOES NOT NAME THE ROW, and that is a size judgment.** The request's own page lists every item with its quantity and unit price, so the odd one is one click away; carrying a row id out through a service-layer throw would put the identifier in the error and the sentence in two pieces.
  - **THE AUTO PATH STAYS SILENT, which is #176's design and not an oversight.** The approving signer's approval succeeded; the strip is the surface for "approved, no order", and the retry is where somebody who can act meets the reason.

### Every quotation on the order document (#40)

The order document appended the request's FIRST quotation in link order, and only when it was a PDF: an image quotation was skipped, a second quotation never went out, and nothing anywhere said either had happened. `lib/poQuotations.js` appends every quotation behind the order's own pages, in the order its `Quotation ID` gives, or makes no document and names the ones it could not append. The send refuses, before the press, a document larger than an email to the vendor can carry — a failure this issue is what made reachable.

- **ALL OR NOTHING, AND #281 IS WHY THERE IS NO THIRD OPTION.** Appending the readable quotations and skipping the rest looks kinder and is the one choice that cannot be undone: `regeneratePDFAction` refuses an order that already has a document, so a document missing a quotation would stay missing and go to the vendor as it was. Refusing leaves the order signed with no document, which is recoverable — replace the file, press again — and which the app already has a whole screen for: `SEND_COPY.documentMissing`, the control beside it, and #295's strip listing the order as not sent.
- **THE STATE IS "SIGNED, NO DOCUMENT", NOT #176's "APPROVED, NO ORDER", AND THE STAGE DECIDES IT.** The document is made when the President signs, long after full approval generated the order, so no failure of the document can leave a request without an order. Moving the check forward into generation would need every quotation fetched and parsed at approval as well as at signature — a transient failure at signature still needs the later path — so one failure would have two places to happen. The retry is where the reason is met, and the automatic path stays silent, both exactly #308's shape one screen over: a code on the throw (`QUOTATION_UNREADABLE`), matched in `regeneratePDFAction`, returning `PO_QUOTATIONS_COPY.unreadable`.
  - **IT NAMES EVERY QUOTATION IT CANNOT APPEND, NOT THE FIRST.** Each is tried, so one repair and one press is enough rather than a round per file. Each is named as the request's page shows it — its file's name, which is the link there — with its `Quotation ID`, which is what Airtable shows; one with no file on record by the id alone. The four reasons are no file, not a PDF, JPEG or PNG, a file that cannot be read, and a protected PDF.
  - **THE REMEDY NAMES AIRTABLE AND NEVER SAYS TRY AGAIN.** The request is approved by then and `editAndContinueAction` takes only one in review, so the file is past changing in the app — `PRECISION_BLOCKED_COPY`'s position. A fetch that fails is the one case another press can clear, so it throws an ordinary error and keeps the generic `Please try again.`, which is true of it.
  - **THE PROTECTED CASE DOES NOT SAY PASSWORD.** The app's viewer opens a PDF locked only against editing without asking for anything, so "protected by a password" would be false to a reader who had just looked at the file. pdf-lib cannot decrypt, and copying from an encrypted file carries streams still encrypted into pages that draw as noise, so it is refused. **It is detected by opening with `ignoreEncryption` and asking `isEncrypted`, not by catching the error**: pdf-lib's error subclasses are compiled to ES5 and fail `instanceof`, so the refusal `load` throws is a plain `Error` whose only distinguishing mark is its message.
  - **THE BASE HOLDS ONE ORDER THIS WILL STOP, AND IT IS LEFT AS IT IS.** `HYE-PO-260915-03` is awaiting signature, and its request `HYE-PR-260915-02` carries one quotation, `quote-387.pdf` — 48 bytes, a PDF header and a comment, from #387's walkthrough. Signing that order makes no document and the retry names that quotation, which is the behavior this issue asks for rather than a fault in the record. Under the code this replaced, the same signature also made no document — reading the file's pages threw on its missing catalog — and the retry said `Please try again.` for every press.
- **THE FORMAT IS READ OFF THE FILE'S CONTENTS, AND THAT HOLDS WHEREVER THE FILE CAME FROM.** Two facts made the declared type worthless as evidence, both read in this issue. The upload routes' `allowedContentTypes` is checked against a type derived from the file's NAME: no form passes `contentType`, the client SDK sends `x-content-type` only when one is given, and Blob falls back to the pathname's extension, so a HEIC or WebP file called `.jpg` is accepted and stored as `image/jpeg` — read from the SDK and Blob's documented default, not measured with an upload. And `createPRAction`/`saveDraftAction`, `editAndContinueAction` and `createInvoiceAction` hand Airtable a caller-supplied URL without asking whose it is, so a file of any kind can become a quotation or an invoice that a retroactive request then copies into one, as an overage request did until #674. Restricting those three is its own issue; reading the bytes makes this module right before and after it lands. **PDF's header is searched in the first 1024 bytes**, which is how far PDF.js looks, so a file this reads as a PDF is one the app's viewer opens as one.
- **AN IMAGE'S PAGE IS THE PICTURE'S SHAPE AT THE ORDER'S OWN SCALE.** Its proportions are the picture's once turned, so the body's "sized to the image" holds with no margin drawn; its size is the largest that fits `ORDER_PAGE_SIZE` turned the same way — A4, which `lib/poPdf.js` now renders the order's own pages at from the same constant. A 4032 by 3024 photograph lands at 793.71 by 595.28 points, a 1170 by 2532 screenshot at 389.03 by 841.89.
  - **PIXELS AS POINTS WAS THE ALTERNATIVE, AND THE READER IS WHY NOT.** That photograph would be a page 56 inches wide. The app's own viewer fits every page to its column (#433), so the screen would never show it; a vendor's viewer set to actual size prints one corner of it. Held to the order's page, every page of the document prints on the paper the order does.
  - **THE PICTURE'S DENSITY FIELD WAS THE OTHER, AND IT DOES NOT CARRY INFORMATION WHERE IT MATTERS.** A phone writes 72 or nothing, which gives the same 56 inches. Where density is real — a scanner — the fitted page lands within a few percent of the sheet anyway: a Letter page at 300 dpi comes out 595.28 by 770.36 against 612 by 792, an A4 one at 595.18 by 841.89. One rule, and no field trusted.
  - **A FULL A4 PAGE WITH THE PICTURE LETTERBOXED ON IT** would make every page one size and was rejected on the body's own words: the page would be the order's, not the image's, and a landscape photograph would sit in a white band across a portrait sheet.
- **IT IS DRAWN THE WAY UP THE APP ALREADY SHOWED IT, AND THAT IS A MEASUREMENT OF CHROMIUM RATHER THAN A READING OF THE EXIF SPECIFICATION.** pdf-lib reads a JPEG's frame header and a PNG's pixels and nothing else, so a phone photograph stored on its side and tagged to stand up printed on its side, while the app's viewer — an `<img>` in Chromium, which applies the tag — showed it upright. Measured in Chromium 152 on a 60 by 40 picture whose four edges were four colors: a JPEG's Exif segment and a PNG's `eXIf` chunk are both applied, all eight values, in either byte order, and the three encodings agree on every row. At the edges: an Exif segment behind an XMP one, or behind the frame header, still counts; an `eXIf` chunk behind the image data does not; an Orientation entry typed LONG, carrying two values, or holding 0 or 9 is ignored. The parser follows exactly that, and each orientation is drawn through its own matrix.
  - **THE CHECK HOLDS THE DRAWING, NOT THE MATRICES.** `offline/po-quotations.mjs` renders a page per orientation with PDF.js and reads the color at each edge against that table, typed in. A matrix and an expectation derived from the same idea would agree whatever it was; a table measured in a browser cannot. Rendering in Node needs a canvas, which is why `@napi-rs/canvas` is a devDependency — see `verification.md`.
  - **pdf-lib READS A JPEG'S HEADER THROUGH `bytes.buffer` FROM OFFSET 0**, so a view into a larger buffer — which a Node Buffer often is — is read from the wrong place and refused as `SOI not found in JPEG`. The module copies the bytes first; the check shows the direct call failing and the module succeeding on the same view.
- **ORDERED BY THE NUMBER IN THE ID, NOT THE STRING AND NOT THE LINKS.** `{PR ID}-Q{seq}` is padded to two digits and `padStart` does not truncate, so the hundredth is `-Q100` and a string sort puts it ahead of `-Q11` — the order list can sort `PO ID` as a string because its date segment is fixed width (#168), and this sequence's number has no such guarantee. `lib/idSequence.js:sequenceOf` is the one reading of that number and `nextSequence` now calls it too, so what counts as a sibling cannot differ between minting and ordering. The link order is not used because it is whatever the base returns, which is creation order until somebody drags the links in Airtable, and it is the order the old appendix's "first" came from. An id that is not the request's own sequence goes after every one that is.
- **THE SEND'S CEILING IS 27 MiB, DERIVED AND NOT CHOSEN.** Resend refuses a mail over 40MB with its attachments base64-encoded. On the strictest reading, 40,000,000 bytes, and with a MIME part writing 78 bytes for every 57 of document, a document may be 29,230,769 bytes less the body; 27 MiB is the largest whole MiB under that. **Before this issue no document could come near it** — one quotation under the 20 MiB upload ceiling behind two order pages encodes to about 28 MB — and after it two large quotations, or a paper quotation photographed a page at a time, pass it. Past it the send answered `try again`, recorded nothing, and failed the same way on every press: #308's loop on the send button.
  - **JUDGED FROM THE ATTACHMENT'S OWN `size`**, which the order record already carries, so the refusal costs no read; a size Airtable has not filled in yet refuses nothing. It comes before the missing-address refusal, so nobody adds an address only to be told the order can never be mailed from here. The figure is not measured: Resend documents no error for an oversized mail, and measuring one takes a real send, which this issue never makes. What the SDK does with a refusal was read instead: it never throws, and a non-JSON body becomes `application_error`, so the old path ended at `SEND_COPY.sendFailed` whatever Resend said.
  - **WHAT IT CANNOT DO IS RECORD A SEND IT DID NOT MAKE.** The refusal says to download the document and send it another way, and that the order will still show as not sent — true, since #281 declined a manual mark and #295's strip counts `Sent At`. Nothing here closes that; it is written down so the strip listing such an order reads as a known state.
  - **THE FILE ROUTE'S COST COMMENT SAID 20 MB OUT AND STOPPED BEING TRUE HERE.** The order document is the one file that route serves which nobody uploaded, and it can now reach the upload ceiling once per quotation; corrected in the same commit (#181).
- **BOTH PATHS MAKE THE SAME DOCUMENT.** `signPOAction` and `regeneratePDFAction` each call `generateAndAttachPOPdf(po.id)` and nothing else to make it, so the credentialed run wrote the three keys a signature writes and drove the retry, which sends no mail; a signature would additionally have mailed the requester through `notifyPOSigned`. What differs is around the call — the retry's gates, the order of the request's status sync — and none of it is read by the document.
- **THE BASE HAD NO ORDER TO REPAIR, MEASURED 2026-09-24.** Of 37 orders, 2 carried a document: `HYE-PO-260915-01` with its request's one PDF quotation as its third page, and `HYE-PO-260915-02`, whose request has none. `Quotations` held 2 rows, both PDFs, each alone on its request, so no stored document was missing an image or a second quotation; none was regenerated, which #281 refuses in any case.
- **ONE READ FEWER PER DOCUMENT.** The request's link array is already in hand, so the quotations are one query and the request is not found a second time (#193's `rowIds`); a request with no quotation costs nothing where it cost two.
- **Not in this issue:** restricting the three actions to our Blob store (its own issue); the request page's quotation list, which still shows link order; a JPEG whose header parses and whose picture data is broken, which pdf-lib appends as whatever survives; rasterizing a protected PDF, which would need a renderer on the server.

### Reading which orders an invoice charges off its invoice items (#492)

`Invoice-PO Link` held one row per (invoice, order) pair, written beside the invoice items that already named the same orders, and one judgment read it: whether an order can be withdrawn. Nothing in the repository writes or reads it now. Which orders an invoice charges is each invoice item's own `PO` link, and the order's side of that is `Purchase Orders."Invoice Items"`, the link's reverse.

- **THE TWO COPIES AGREED EXACTLY, MEASURED READ-ONLY BEFORE ANYTHING CHANGED.** 23 join rows held 23 distinct pairs. Every one is also a pair the invoice items' `PO` links make, and every pair those links make has its join row, so the difference was 0 in both directions; no join row had an empty side. All 24 invoice items carry an invoice, a `PO` and a `PO Item`, and on none does the `PO` differ from the order of its `PO Item`. Taken order by order, the withdrawal answer — join rows or invoice items before, invoice items alone after — differed on 0 of 37 orders. No rollup, lookup or formula on the base reads the join table's fields or the two reverse links it made; the Metadata API shows no view filter, automation or interface, so those were not covered.
- **THE PAIR IS READ OFF `PO` AND NOT OFF `PO Item`, AND THE WITHDRAWAL RULE IS WHAT DECIDES IT.** An invoice item names its order twice: directly, and through the ordered item it reconciles against. Through `PO Item`, "does any invoice charge this order" becomes a question about the order's ordered items — a level `getPOWithdrawEligibility` does not hold, being a pure function of one order record — where `recordToPO` carries the direct link's reverse at no cost. Every other reader asking which orders an invoice charges already reads the direct link: the invoice detail and its edit page, `lib/invoiceVisibility.js`'s walk to `canViewPR`, `lib/invoiceJob.js` and `lib/invoiceOrderBreakdown.js`. So the refusal now answers from the field the visibility gate reads, and the join rows had been written from that same value, `item.poRecordId`. Neither field was deleted; whether one should go is a question this issue did not take.
  - **THE OTHER SIDE IS READ ON THIS AXIS AND STAYS.** `/pos/[poId]`'s invoice list and `/pos`'s payment column reach invoice items through the order's ordered items, which is the `PO Item` side. Every writer sets an invoice item's two links from one row and moves them together — #167's re-point says why it must — so both name one order; a hand edit splitting them would leave an order whose page lists no invoice and whose withdrawal is still refused. `lib/poWithdraw.js` carries that as a state nobody has observed.
- **WHAT HOLDS IT.** `offline/source-shape.mjs` pins that the predicate reads exactly `invoiceItems` and `status` off the order and that `recordToPO` fills `invoiceItems` from the order's own `Invoice Items` field. `offline/table-field-names.mjs` bars the table's name wherever a string reaches Airtable under `app/` and `lib/`, which covers the two reverse links too, since they carry the same name. What the predicate decides with its inputs is held only by `verify-po-withdraw-138.mjs`, whose case 4 now builds an invoice item on the order rather than a join row — `lib/poWithdraw.js` reaches `lib/airtable/`, and `backlog.md` records why that module is not split for the offline tier.
- **THE TABLE IS DELETED BY HAND AFTER THIS MERGES, AND IT LEAVES TWO FIELDS BEHIND.** No endpoint deletes a table, and deleting one leaves the reverse links it created on other tables standing as empty text fields under their old names (#335, measured on this base — `airtable-access.md`). So the hand steps are three: the table, then `Purchase Orders."Invoice-PO Link"` and `Invoices."Invoice-PO Link"`. The code is right before, between and after them, because nothing reads any of the three from this commit on — the safe direction `deliveries-and-invoices.md` records for #318's `Paid`.
- **AN INVOICE DELETED BEFORE THE TABLE GOES LEAVES ITS JOIN ROWS BEHIND**, with the invoice side emptied, since `deleteInvoiceAction` stopped reading them in the same commit. Nothing reads them, and they go with the table.
- **WHAT A BROWSER AND TWO RUNS SHOWED, ON ONE ORDER.** As `scoped-fixture@`, `HYE-PO-260915-01` — signed, nothing charging it — carried `Withdraw this PO`. One invoice entered against its ordered item through the real `createInvoiceAction` turned that slot into the `invoice-linked` sentence, and deleting the invoice through the app's own delete brought the button back. The action wrote no join row (23 before and after, the new pair the one pair without one) and the delete read none: `createInvoiceAction` measured 16 operations with two creates, `deleteInvoiceAction` 5 with two deletes. `verify-po-withdraw-138.mjs` passed with case 4 refused on an invoice item, in 148 operations, its 27 fixtures deleted.

### A maker column on the order document (#629)

A request item names its maker now, and the order the vendor receives prints it in a `MAKER` column directly after `SIZE`, blank for an item naming none. `PO Items."Maker"` is frozen at generation with the rest of the snapshot, so the document and `/pos/[poId]`'s items table — `Item, Size, Maker, Unit, …`, ten columns — read the same copy. `docs/notes/materials.md` has why the maker is part of what an item is.

- **THE 10% CAME FROM THE COLUMNS WITH SLACK, AND A GENERATED DOCUMENT IS WHAT SAID SO.** The widths were `NO 5 · ITEM 27 · SIZE 10 · UNIT 8 · Q'ty 10 · PRICE 13 · AMOUNT 13 · REMARK 14` and are `5 · 25 · 9 · 10 · 7 · 7 · 12 · 13 · 12` with `MAKER` the fourth. Read off `HYE-PO-261112-01` on the test base, A4 and 531pt of content width: every head sits on one line — `AMOUNT (USD)` 67pt in a 69pt column, as it was, `PRICE (USD)` 55pt in 64, `MAKER` 33pt in 53 — and `Kitz` and `NIBCO Inc` print at x=239, between `2"` at 191 and `EA` at 292.
- **IT ALSO SHOWED TWO CELLS RUNNING TOGETHER, AND ONE OF THEM WAS NOT NEW.** A wrapped item name fills its cell to the edge, and no cell had any inner space, so on that document the name ended at x=189 and the size began at 191 — `#150 2"` read as one string — and a right-aligned `AMOUNT (USD)` met a left-aligned `REMARK` at the same x on every document before #629, at 488 then and 500 now. `ITEM`, `SIZE` and `MAKER` keep 6pt clear on their right and `REMARK` 6pt on its left; react-pdf counts padding inside a width, so no column moved. A render of the table with the module's own column styles put the name's end at 185 against the size at 191 and `REMARK` at 506 against 500, and wrapped `Victaulic Company of America` onto three lines inside `MAKER` while `M16 x 1m`, `Lengths` and `4915080.00` each held one. **The two documents the walk signed predate the padding** — `HYE-PO-261112-01` has none and `HYE-PO-261112-02` an earlier 4pt — and a signed order is not regenerated over its document, so neither shows the final spacing.

### An order a retroactive request generates (#674)

A retroactive request records a purchase a vendor has already invoiced (`deliveries-and-invoices.md`). Its order is generated when the request is approved and signed by the President like any other, and its generation then attaches the invoice's items to it. What differs is that it orders nothing.

- **IT IS NEVER SENT.** `getPOSendEligibility` refuses it as `retroactive`, second after a withdrawal because nothing a reader could do makes it sendable, and `/pos/[poId]` says why where the send control would be (`RETROACTIVE_COPY.send`): mailing the vendor an order for material it has shipped and invoiced would ask it to ship again. The refusal reads the order's request, which every caller of `canSendPOToVendor` holds.
- **ITS DOCUMENT SAYS SO ON ITS FACE.** `lib/poPdf.js` prints `RETROACTIVE_COPY.pdf` under the title of a retroactive request's order, for the copy that leaves the app some other way.
- **THE STRIP OF SIGNED ORDERS NOBODY HAS SENT LEAVES IT OUT** (`selectPOsAwaitingSend(pos, prById)`, #295's strip): it is never sent, so it never waits for a send. The page passes the requests it read for the table.
- **NOR IS IT WITHDRAWN.** `getPOWithdrawEligibility` refuses it as `retroactive` after the status tests and before the invoice test, with `RETROACTIVE_COPY.withdraw` where the control would be. Its generation attached invoice items to it, so the invoice test refuses it anyway — but in the linked invoice's words, which tell the requester to ask an Admin to unlink, and no screen unlinks what the generation attached. Both callers pass the kind they read off the request: `/pos/[poId]` and `withdrawPOAsRequester`.
- **ITS SIGNATURE MAILS NOBODY.** `notifyPOSigned` returns once it reads the request's kind: the mail exists to tell the requester to send the order (#281), and the page it links refuses that send. The requester's `Users` read and the vendor's read that the mail makes go with it.
- **ITS MARK IS ITS REQUEST'S KIND.** `/pos` and `/pos/[poId]` show `Retroactive` beside the order's id, read off the request through `lib/prKind.js`, where #167's banner stood — on the overage order and on the original one — before it went with the overage request. What such an order records is said by that mark, by the send control's refusal and on its document.
### The order document prints a catalog material's parts apart (#723)

Every request item names a row of the materials catalog since #723 (`docs/notes/materials.md`), and `/prs/[prId]` and `/pos/[poId]` show that row's `Material Name` in one column. The document the vendor receives does not: it prints `ITEM`, `SIZE`, `MAKER` and `PART NO.` apart, because a vendor matches an order line against its own catalog by those parts and a 43-character name (the catalog's median; 114 at the longest) would be one column's wrapped paragraph.

- **THE ORDERED ITEM COPIES THE PARTS AT GENERATION.** `createPOItem` takes the material's description, size, specification, maker and part number off the row it links (`lib/materialIdentity.js:orderedItemCopy`), `Material Specification` and `Part Number` being new on `PO Items` for it, so the document drawn when the President signs reads the order as it was made. An ordered item made before prints its `Item Name` in `ITEM` as it did, its part number blank — the copies it holds are what it is drawn from.
- **`ITEM` IS THE NAME LESS WHAT HAS ITS OWN COLUMN**: the description and the specification, `Ball Valve, SS316` and `Pipe, A312 TP304L` on the walk's document.
- **THE WIDTHS ARE `NO 4 · ITEM 20 · SIZE 9 · MAKER 9 · PART NO. 10 · UNIT 7 · Q'ty 7 · PRICE 12 · AMOUNT 13 · REMARK 9`**, from #629's `5 · 25 · 9 · 10 · 7 · 7 · 12 · 13 · 12`. `PART NO.` took `ITEM`'s room, the item's line being shorter by the size and the maker, and `NO`'s, `REMARK`'s and one of `MAKER`'s; the figures' columns did not move. Read off `HYE-PO-261204-01` on the test base (A4, items on page 2 of 3), the heads stand at x `NO` 32, `ITEM` 53.3, `SIZE` 159.5, `MAKER` 207.3, `PART NO.` 255.1, `UNIT` 308.3, `Q'ty` 365.5, `PRICE` 391.4, `AMOUNT` 448.5 and `REMARK` 521.5, each on one line — `PART NO.` 41.6pt wide in a 53pt column.
- **A LONG SIZE OR PART NUMBER WRAPS IN ITS CELL**, as a long name always has: on that document `12" SCH10S` takes two lines in `SIZE`, and `4STP12P` and `4-STP12P-FS` two in `PART NO.`. The row grows and nothing runs into its neighbor, #629's 6pt holding on `SIZE`, `MAKER` and `PART NO.`.
