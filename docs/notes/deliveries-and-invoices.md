# Deliveries and invoices — the reasoning

Governs what CLAUDE.md's index binds to this file. **Read this before editing there** — CLAUDE.md carries only the rules that bind code outside this area; the derivation, the evidence and the alternatives weighed are here.

Its first sections were moved verbatim out of CLAUDE.md — the migration was audited line by line and the result is in the pull request that created this file — and later issues have added to them and corrected them since.

## Modules

Each module this area owns, with what it owns — moved here from CLAUDE.md's Service layer pattern, which keeps only the modules whose rule binds code outside their own area. Why each owns what it does is in the sections below.

- `lib/deliveryAllocation.js` — the allocation rule (`planDelivery`), narrowed by the address unless an order is named (#679), its replay (`recomputeOverDelivery`), `ALLOCATION_COPY`, and the dropdown helpers the form imports; `lib/deliveryAllocation.server.js`, the walk that finds ordered items.
- `lib/deliveryLog.js` — a delivery's activity (#680): `Delivery Log`'s events and its page's words.
- `lib/deliveryLink.js` — an item a delivery records with no order and its link to one (#277), and every word; `.server.js`, the link's reads and writes.
- `lib/deliveryAccess.js` — `canAccessJobDeliveries`, the one Job-scope rule for deliveries.
- `lib/deliveryDelete.js` — the delete predicate, the three voices of the confirmation, and the guarded write.
- `lib/retroactiveRequest.js` — a retroactive request (#674): what an invoice item charges beyond an order (`beyondOrder`), which invoice items wait for one and which are offered (`coverState`, `waitingItems`), what its request items may ask for (`retroactiveItemsRefusal`), and `RETROACTIVE_COPY`; `lib/retroactiveRequest.server.js`, its reads and writes: the coverage, the invoices waiting above `/prs`, the draft raised from an invoice, the refusal a save asks, and the attach step at its order's generation.
- `lib/varianceWait.js` — what an invoice's variance waits on (#672): whether the office's ask of the site stands (`siteAsk`), whether an ordered item's excess waits for a request at all (`asksForRequest`), the vendor mark (`vendorMark`), the page's chips, lines and controls (`varianceWaits`) and `VARIANCE_WAIT_COPY`. Its writes are `lib/variance.server.js`'s — `writeSiteAsk`, the one writer of a `Site asked` row's cache, and `raiseWithVendor` — and the ask and the decline, which read the coverage, `lib/retroactiveRequest.server.js`'s.
- `lib/invoiceJob.js` — the job an invoice charges for (#314): one judgment, walked from the orders it charges, or the invoice's own `Job` while it charges none (#674), **taking no reader** so two readers cannot see two values on one row.
- `lib/invoiceItemFold.js` — `foldInvoiceItems`: a split invoice item reads as one row again.
- `lib/invoiceTotals.js` — a totals difference settled as the invoice is entered (#673): the reasons (`TOTALS_REASONS`), the sum both forms show and both actions judge with (`invoiceSum`), when a save is refused (`totalsReasonRefusal`), what it writes (`totalsReasonWrite`, `storedReasonHolds`) and the detail's line (`totalsExplanation`).
- `app/invoices/TotalsReason.js` — the reason both invoice forms ask for while the totals differ, and where its refusal puts focus (#673).
- `lib/invoiceItemsMissing.js` — an invoice holding no item rows (#330): the predicate and the one sentence its screen and `updateInvoiceAction` share. **The create path's refusal is a DIFFERENT fact and keeps its own words.**
- `lib/invoiceSpread.js` — an item as the vendor wrote it, spread over its orders by `fillOrderedItems` and read back (#660), or its split by PO taken as given, each share judged by `checkQuantityVariance`, and what a form showed as one string (#665); `lib/invoiceSpread.server.js`, its read.
- `app/invoices/InvoiceItemSplit.js` — an invoice item's split by PO as both invoice forms draw it, folded and opened (#665).
- `lib/invoiceDeliveryEntries.js` — the invoice detail's delivery table (#241, #640), one row per folded item.

## Invoices and deliveries meet through the ordered item (#640)

**An invoice and a delivery never name each other. Both name ordered items, and what is
compared is the ordered item's totals: everything invoiced against it against everything
delivered against it.** That is the three-way match — order, receipt, invoice — and it is
what lets material shipped in two deliveries and invoiced once, or shipped once and
invoiced on two invoices, reconcile at all.

**WHICH DOCUMENT A TOTAL ANSWERS IS ONE RULE, AND IT LIVES IN ONE FUNCTION:
`lib/deliveryStatus.js:fillOldestFirst`.** On one ordered item, `Delivered Qty` fills its
invoice items oldest first, and `Invoiced Qty` fills its delivery items oldest first.
"Oldest" is ENTRY order (`byEntryOrder`): a child ID is its parent's ID and a number, and
a parent's is the day it was entered and that day's count (#164), so an `Invoice Item ID`
orders invoices by entry and then their own items. That costs no read of the parent,
nobody can backdate it, and it is the order allocation already fills ordered items in
(#162: "order of entry decides, not order of delivery").

- **The invoice axis is two values.** `Matched` once every item is filled in full,
  `Awaiting delivery` until then — and beside the second, `Nd`, the days since the
  invoice's `Issue Date` (`describeInvoiceWait`). One short item is enough; an invoice
  with no items reads `Awaiting delivery`, never vacuously `Matched` (#330). More
  delivered than invoiced is no state of the invoice at all — it is the delivery axis's.
- **The delivery axis keeps its three keys**, filled the same way from the other side:
  `Invoiced` when the fill reaches everything a delivery brought, `Partly invoiced`,
  `Awaiting invoice`.
- **The wait counts from `Issue Date`** — the document's own date, as #256 chose for the
  strip, and the same figure on the list row, the detail and the strip. `Created At`
  (the day the office entered it) was weighed and lost on the same ground #256 gave:
  an invoice's age is its document's, and the two strips' `Nd` stay the same kind of
  figure. The FILL is entry order and the WAIT is the document's date; the two answer
  different questions and are not one ordering.
- **The detail shows every item**, each with the ordered item's three totals —
  `Ordered`, `Delivered to date`, `Invoiced to date` — and `This invoice`: `150 of 200 EA
  delivered`. `to date` is the words keeping #232's scope confusion away (the ordered
  item's `Billed` once sat under a heading that read as the invoice's own), and amber on
  a row is `waiting`, not an error. The deliveries named above the table are every
  delivery that filled one of these ordered items; a delivery belongs to no one invoice.

**WHY THE PREMISE WENT.** Until #640 this file opened on "the one-delivery premise": the
material one invoice charges arrives on the one delivery that invoice matches, or not at
all. #210 made it the SHAPE of `Invoices."Delivery"` (single on the invoice side), #231
enforced it on write (`fitRefusal`'s `notContained`), and #232 drew the detail from it.
The premise's own entry here said what breaking it would cost: "IF THE PREMISE BREAKS IN
REALITY, THE INVOICE AXIS HAS NO EXIT" — an invoice shipped in two deliveries could name
one of them and read `Mismatch` forever, with nothing wrong in the data and no correction
path. The office decided to work the way the industry does instead, and the fix was the
one that entry warned was a premise change rather than a field change: the field, the
rule built on it and the screens drawn from it all went together.

**#210 CALLED OLDEST-FIRST FILLING WRONG, AND THE OBJECTION DOES NOT CARRY OVER.** #166
filled invoices oldest-first with whatever had been delivered, and #210 measured it
putting a delivery's quantity on an invoice the delivery was not "for" — on #166's
scenario D, the 15 that arrived was the NEWER invoice's delivery, and the fill credited
the older. That is a defect only if a delivery is FOR one invoice, which is the premise
being retired. Cumulatively there is no such thing, and the older invoice is the one the
material answers first. What #166 got wrong that does carry over was its order, `Issue
Date` — human-entered and backdatable (#164) — which is why the fill pours in entry order.

**WHERE IT LIVES AND WHY NO SCREEN READS MORE.** `lib/deliveryStatus.server.js` reads
`PO Items` for the ordered items a screen's documents charge, and fills over the rows it
already holds. **The fill needs an ordered item's OTHER rows only when its total covers
some of them and not all** (`fillNeedsOrder`) — with nothing on the other side, or at
least everything, every row's answer is known from the rollup, in any order and from any
subset; #166 found the same boundary for its estimate. The lists already hold every row
the fill could ask for: `/invoices` reads every invoice's items for its row gate, and a
delivery fills only ordered items on its own job, all of whose deliveries `/invoices` and
`/deliveries` read. So the extra read is the invoice detail's alone, in one shape — an
ordered item partly delivered and charged by another invoice too — and the detail paid
for it twice over: its invoice's items are read from the ids the invoice already carries
(the find of the invoice a second time is gone, #193's shape), and the deliveries it
names come off the `Delivery Items` rows it reads anyway, a `Delivery Item ID` carrying
its delivery's ID (`lib/idSequence.js:parentIdOf`), so `Deliveries` is not read. **What
that bought, measured** on the test base with soo@'s office view, main against the
branch on the same server and the same rows: see the pull request's table; no screen
reads more and the lists read fewer.

**WHAT WENT, AND WHERE EACH DECISION THAT STOOD ON THE PREMISE ENDS UP.**

- `Invoices."Delivery"` and its reverse `Deliveries."Invoices"` — deleted from both bases
  by hand, two steps each, because the Metadata API deletes no field and deleting one
  side of a link leaves the other standing as text (#384, `airtable-access.md`).
  `lib/deliveryInvoicePairing.js` and `.server.js`, the attach and detach actions, the
  entry forms' pairing preview, the delivery detail's `Invoices` line, and #231's
  `?paired` / `?tied` arrival box went with them.
- **#210, "The invoice-to-delivery pairing"** and **#231, "Computing the pairing"** below
  are records of a mechanism that no longer exists.
- **#232, "Scoping the box to its invoice"** — the scope argument survives as the `to
  date` heads; the box, the verdict sentences and the `Against the ordered item:` aside
  are gone, because the table states the ordered item's totals outright.
- **#241, "Reading one material as one entry"** — the fold survives; "a silent entry has
  no place" is reversed. Every item has a row now, because each row carries figures
  the reconciliation is made of rather than a repeat of the chip.
- **#256's two row words** — `nothing delivered yet` stays; `delivered, not matched`
  became `partly delivered`, read off the fill and exact about this invoice, where the old
  flag could be true of a different invoice entirely (#263 measured one).
- **#263's threshold** is unchanged, and its one-rule-for-both-kinds now has the simpler
  reason: a partly delivered invoice waits on the vendor exactly as an undelivered one.
- **#265's overage request**, which #674 retired — the judgment was already the ordered item's totals and is
  unchanged. The quotation's invoice was preferred by the pairing; it is preferred now by
  the fill — the invoice whose charge runs past the ordered quantity, walking the
  invoices oldest first — then by entry order, and the preference is still not a filter,
  because after #217's apply step splits the excess off nothing on the original ordered
  item is past the order and the banner still has to name an invoice.
- **#314's "one invoice charges orders on one job"** was this premise's corollary. It
  stands without a derivation now: nothing makes it true, and `lib/invoiceJob.js`
  already names no job where it finds two.
- **#623's `Delivery variance`** — word, key, chip tone (`variance`) and detail sentence.
  `offline/variance-copy.mjs` bars the word and the key from `app/` and `lib/`.

**THE TEST BASE, RECOMPUTED BEFORE ITS LINKS WERE DELETED.** 22 invoices, 6 of them
paired. Under the fill, 16 read as they did and 6 changed: `HYE-INV-260911-04` and `-18`
(unpaired, every unit delivered) and `-19` (unpaired, first of two invoices of 13 on an
ordered item delivered 13) became `Matched`; `-20`, the second of that pair, stayed
`Awaiting delivery`; and `-13` (paired, 150 of 200) went from `Delivery variance` to
`Awaiting delivery`, `partly delivered` on the strip. On the delivery axis
`HYE-DL-260911-02`, `-09` and `-10` became `Invoiced` — their ordered items were
invoiced by invoices nobody had paired — and the other twelve were unchanged.

**HOW THE LIVE BASE WAS TAKEN.** Its invoice, invoice item, delivery and delivery item
tables held no rows, so nothing was lost; the two fields were deleted before the merge,
#623's order, because the old code reads them by name only on screens production
closes (#631). The one open route that maps an invoice or a delivery record,
`/api/files`, reads the record whole and never the field, and a deleted field reads as
absent. Two field descriptions named the link — `Assets.Category` and `Direct
Purchases.Vendor`, "the same limit `Invoices."Delivery"` and …" — and were corrected on
both bases with it, by `scripts/import/ran/remove_invoice_delivery_link_640.mjs`, which
checks the two fields gone by id and writes the descriptions only once they are; the
test base went first, then the live one, each run re-read `CLEAN`.

### Recording deliveries (#162)

`/deliveries` (list), `/deliveries/new` (entry), `/deliveries/[deliveryId]` (one delivery, with in-place edit and delete). Site staff record what was delivered; **the app decides which order it belongs to** and there is no allocation-editing UI, so the only correction is to delete and re-enter.

- **The entry form is ONE page: a header that narrows, then a repeating list of items**, the same shape as the invoice form — not a job list you navigate through first, and not one item per delivery. A packing list normally names several items from one vendor on one day, so the ITEM ROWS repeat while the header (job, vendor, optional PO number, date, photo) does not, because those are properties of the delivery rather than of a delivery item. Job → vendor → items, each narrowing the next. The single page is possible only because `getDeliveryCandidates` batches across jobs: the page hands the form every accessible job's ordered items in one read and the form filters client-side. Per-job fetching would have been ~6 queries each, over 200 for an Admin on 36 jobs, which is what forced the first version to navigate. Jobs offered are the viewer's `Assigned Jobs`, or all of them for President/Admin, narrowed through `accessibleJobs` so the dropdown cannot offer one `createDeliveryAction` would refuse. A single accessible job is preselected. Changing the job or the vendor resets the item rows, since each was narrowed by the old one.
- **An item already on one entry row is not offered on another** (`availableItemOptions`), the same rule as the invoice form's per-item PO Item dropdown (#91) and for the same reason: an item already on the delivery is not a second thing to add. The row's OWN selection is always kept, or the `<select>` would hold a value matching no option, render blank, and silently drop what was picked. `+ Add item` disables once every option is claimed rather than adding a row that cannot be filled. The rule is a pure function rather than inline JSX so the offline tier can pin it — what a control may offer is still a rule.
- **Two rows of ONE material would be summed, not planned twice**, and that path stays even though the dropdowns now prevent it. Allocation runs against a single snapshot of the candidate ordered items, so planning one material twice would let both plans claim the same undelivered quantity and double-allocate. The form is an affordance, not a guarantee — a Server Action is callable regardless of what the page rendered — so the action groups by material before planning. Different materials never compete for the same ordered item, so they are planned independently.
- **Reading a delivery back collapses its rows to items, and that rule is one function** (`groupRowsByItem`), because the rows are two things at once — several items, and several order-slices per item. Keyed on `materialRecordId` when present and on the frozen name/size/unit otherwise, so a row with no `PO Item` still groups with its own item — a state #165 stopped producing but that the reading side still has to survive. In first-appearance order, which is `Delivery Item ID` order, which is the order the recorder listed them. An item is flagged when ANY of its slices is: the question a reader asks is "was more of this delivered than we ordered", not "which slice carried the excess".
- **The list summarizes as first item + a count** (`summarizeDelivery`): `Rebar D13 200 EA` then `+2` as its own chip, never appended to the label — read as text after the name, `+2` looks like a size or a grade on the item itself. It is a count rather than more names because a list row has one line and the useful thing there is "there is more here than you can see"; the detail page is where the rest belongs. The `Over-delivered` tag appears on the list too, from the same summary, so a reader does not have to open a delivery to find out. The detail page's headline uses the same function, so the row clicked and the page landed on cannot describe one delivery differently.
- **`ALLOCATION_COPY` was SWEPT BY #166 for one word per fact, and another issue reaching into this module is the point rather than an accident.** That issue put the same facts on the invoice screens; leaving them would have meant one fact called `arrived` here and `delivered` there, on a base whose table is `Deliveries` and whose rollup is `Delivered Qty` — a second name makes a reader ask what the difference is, and there is none. So: `arrived` → `delivered` throughout the banner and preview voices, and the list tag `over-delivery` → `Over-delivered`. `offline/delivery-status.mjs` fails on `arriv`, `recorded as` or the word `line` appearing in any #166 message, which is what keeps the vocabulary from drifting back.
- **#166 stopped at the repo boundary and #181 crossed it, which retires the carve-out this entry used to record.** #166 left the Airtable field named `Over Delivery` on the grounds that renaming it "breaks a lookup rather than fixing a word", by analogy with the US-English rule's exemption for values belonging outside this repo. That analogy was wrong and #167 measured why: a field's NAME is a rendering and its id is the storage, so a rename carries every formula, rollup, lookup and view filter with it and the only thing that can break is a string literal here — which is enumerable. The field is `Over Delivered` now. The US-English carve-out itself still stands, because it is about a value whose spelling another system owns (a select option, a package name), not about a field name we chose.
- **#181 also retired `outstanding` from this module.** It was one of two words for the invoice subtraction on `Materials` and this module was using it for the delivery one, so the same fact-per-word argument applied a second time: `undelivered` here, `uninvoiced` there. The copy builder `overNothingOutstanding` became `overFullyDelivered` (key `over-fully-delivered`) in the same pass, since its own message says "already delivered" and that is the better name for the branch anyway.
- **The banner names the item only when a delivery holds more than one.** With a single item the name is already the headline and repeating it is noise; with several, "3 EA delivered beyond what was ordered" does not say beyond what. One message per over-delivered ITEM rather than per flagged row, and it claims an order only when every flagged slice of that item names the same one.

- **THE ALLOCATION RULE, in `lib/deliveryAllocation.js:planDelivery`.** Candidates are that Job's ordered items for that vendor and that material, `countsAsOrdered`, with undelivered quantity left, narrowed to a supplied PO if the packing list named one — and, with none named, since #679 to the orders shipping where the delivery stands or recording no address (below). Filled **oldest order first** — PO `Created Date` asc, tie-broken by `PO ID` then `PO Item ID`, the same chain and the same reason as `sortHistoryRows` (Created Date is calendar-only). An undated ordered item sorts LAST, since a data gap must not take priority in a FIFO queue.
- **Matched on #18's `Material` link, never on `Item Name` text.** The vendor wrote the packing list and we wrote the PO, so the strings do not agree — which is why the item comes from a dropdown rather than a text box, and why an ordered item with no `Material` link is invisible to this feature. Pre-#18 ordered items were never backfilled, so that is the honest cause of the form's "item is not in the dropdown" message.
- **Signature status does not filter candidates**; withdrawal does. Site sometimes orders first and the PR/PO follow as a record, so an Awaiting Signature ordered item must still receive its delivery. A withdrawn PO's ordered item is excluded by reading #18's `Ordered Qty` — the which-POs-count rule stays in that one named field, never re-derived from a status string, exactly as #19 reads it.
- **The dropdown is deliberately WIDER than the candidate set**: it lists every material the vendor supplied to this Job, including ones already fully delivered, showing `fully delivered` (`none outstanding` before #181). Narrowing to undelivered-only would make such an item VANISH, and the recorder would then land on the "not in the dropdown" message — which says it may never have been ordered here. That would be false, so the screen shows the item and says the true thing instead, then flags the entry as over-delivery.
- **Over-delivery is flagged, never refused**, and becomes its own row. **That row always NAMES an ordered item (#165)**, and it attaches to the END OF THE FILL ORDER: the last ordered item the delivery filled, or — when it filled nothing, because every order for the material is already complete — the last ordered item in the same ordering, i.e. the most recent PO's.
  - **#162 left it unattached whenever the narrowed set held more than one ordered item**, reasoning that no single order had been over-delivered and that a guess written into `Delivered Qty` would have #20 report it as fact. The cost of not attaching turned out to be the larger error: an unlinked row is in no ordered item's `Delivered Qty`, so it is **invisible on the invoice axis**, and a delivery delivered in full reads as less delivered than was invoiced — which points at withholding payment. Attaching is imprecise about *which* order absorbed the surplus; not attaching was wrong about *whether* the material was delivered.
  - **The tail comes from `sortCandidates`, not a second comparator.** Both branches are positions in the one order allocation already fills in, so "most recent" is `sortCandidates(...).at(-1)` — one comparator, and the two branches read as one sentence. Consequence worth naming: that function sorts an **undated** ordered item last so a data gap cannot take FIFO priority, so the tail picks such an ordered item as "most recent". Coherent under the same reading — last to be filled, last to be blamed — and unreachable while every PO carries a `Created Date`, which docs/notes/backlog.md records with the date it was measured.
  - **No longer depends on a PO holding at most one ordered item per material.** `sortCandidates` is a total order, so both branches are defined whether a PO carries one ordered item of a material or five — which is why #162's `narrowed.length === 1` test is *gone* rather than widened, and why this does not wait on #170. The sub-case #162 could only record at PO level (PO unambiguous, ordered item ambiguous) now resolves to an ordered item by fill order, so `Deliveries.PO` no longer carries that fact alone — it stays as the packing list's own reference, which is all it ever claimed to be.
  - **A supplied PO ID still hard-restricts**, unchanged: both branches draw only from the narrowed set, which is already filtered to that PO, so excess never spills onto another order.
  - **The invariant: a plan is either BLOCKED or every row it produces names an ordered item.** There is exactly one way to have nothing to attach to — an empty narrowed set — and #162 wrote a row with no link and blank frozen name/size/unit for it. It is now refused with the reason (`lib/deliveryAllocation.js:BLOCKED`).
  - **Where `blocked` is reachable, because the first answer to this was wrong.** **Not from the entry form.** With a PO in use the form builds its item options from *that PO's own ordered items*, and both the PO checkbox and the PO input reset the item rows — so a recorder cannot hold a selection the typed PO does not carry, not even transiently. With no PO the options come from ordered items already filtered by vendor and `countsAsOrdered`, so every offered material has a candidate. The form refuses these combinations by never offering them, which is why it has **no blocked branch of its own**: an unreachable red message would imply a state the form can produce. It is reachable at **submit**, which is where the refusal lives: `createDeliveryAction` re-runs allocation from a fresh read, and a PO can be withdrawn while the form sits open, so `countsAsOrdered` drops its ordered items under a selection that was valid when it was made. A direct call on the Server Action is the other way in. The copy therefore belongs to the action, not to the preview, and `ALLOCATION_COPY.preview.blocked` says so.
- **A supplied PO ID is a hard restriction, not a preference.** Excess never spills onto another order, because the packing list names this one; the screen says so rather than leaving the recorder to wonder why a later order was not used.
- **Allocation is greedy at entry time and never re-runs.** So entering a backdated delivery after a newer one allocates it against whatever is still open — **order of entry decides, not order of delivery.** Accepted rather than solved: re-allocation would mean mutating existing rows, which the no-editing decision rules out. **No lock serializes two entries**: this said `withKeyLock` on `job::vendor::material` did so in-process, and `createDeliveryAction` has never called `withKeyLock` since #162 (read in #675). Two concurrent entries of one material can each plan against the same undelivered quantity, and the failure mode is an over-delivery flag, which is a state the system already models. **#206 gave that sentence one exception, and the paragraph had not seen it:** it reasons about BACKDATED ENTRY, where the plan is imprecise about which order carries a surplus but no stored flag is false. DELETION is the other half of the same delete-and-re-enter it recommends, and there a flag does become false — so the delete path now mutates existing rows. The exception is narrow: it redraws the within/over boundary inside ONE ordered item and never revisits which ordered item a delivery attached to, so the FIFO attribution this paragraph is about is still computed once and never revised.
- **The photo has TWO writers, and that is the one deliberate departure from #142's one-writer rule** — the photo is editable in place, unlike a Quotation's file. `createDelivery` writes it at creation; `replaceDeliveryPhoto` is the narrow second writer, in `setPOItemMaterial`'s shape, and **refuses any url that is not a fresh Vercel Blob upload**. That precondition is what makes #142's failure mode — re-submitting an url Airtable issued, which succeeds and silently empties the field — unreachable by construction rather than by care. `updateDelivery` has no `file` parameter and must not grow one. Enforced by `offline/source-shape.mjs`: exactly two writes, one in each function, none in `updateDelivery`. **Since #438 both writers hold the precondition**, `createDelivery` having never asked, and "a Blob upload" means one on this app's own store rather than any Vercel customer's — `assertOurBlobFiles`, which `offline/file-source.mjs` requires of every attachment writer, with `createDeliveryAction` refusing such a url first in the sentence a missing photo gets. `uploads-and-drafts.md` carries the rest.
- **Deletion is a real delete with no tombstone, following invoices rather than PRs and POs.** A withdrawn PR or PO keeps history worth preserving; a wrong delivery is a mistake with no history in it. Author plus Admin. `PO Items."Delivered Qty"` simply recomputes; **nothing on any Invoice record is touched**, so what was invoiced and whether it was paid are unchanged. The photo goes with the record and there is no second copy — #140 deleted the Blob object after ingest — which is why all three voices of `DELETE_COPY` say so. The three voices branch on whether the affected ordered items are invoiced and whether their invoice is paid, escalating lazily so an ordinary delivery pays only for the cheap question.
- **Authorization is per-record on two axes.** Job membership (or the office) for viewing, entry and in-place edits, via `lib/deliveryAccess.js`; authorship-or-Admin for deletion, inside `lib/deliveryDelete.js`. President/Admin are admitted to entry deliberately, one step beyond the issue's "anyone assigned to the Job": every other row-level rule admits them, and Admin can already delete. No role wrapper fits either axis, so every Server Action on this axis is a `requireUser()` exemption in the endpoint inventory, with its axis named — #162's four and #680's address correction, the last asking the job open as well, and since #674 the retroactive request raised from an invoice, on the invoice's job — where #167's overage request stood until #674 retired it.
- **No per-row identifier gate, unlike #19's screens**, because the page gate subsumes it: allocation only picks ordered items from POs on this delivery's Job, and `canViewPR` clause 4 admits anyone assigned to a PR's Job. A second gate would re-derive the same answer and could drift from it.
- **Not in this issue:** nothing is written to any Invoice record and there is no `Invoices.Delivery` link (**#210 added that link and one write to it** — see "The invoice-to-delivery pairing" below; the rest of this clause stands); the discrepancy screen is #20; material never ordered on the Job, and consumption, are out of scope. `Materials.Uninvoiced Qty` (`Outstanding Qty` when #162 was written) is deliberately unchanged AS ARITHMETIC — its own description says packing lists will be the real delivery signal and that it is the one place to change, but what a delivery-based figure should mean is a reporting decision belonging to #20 with the screen that shows it. #181 renamed the field to the subtraction it performs, which does not settle that: it frees the word `outstanding` for #20 rather than spending it.

### Where a delivery actually arrived (#387)

A delivery linked a job and recorded no address, so where material arrived was read through the job — editing a job's address moved where every past delivery appeared to have gone, and a delivery that turned up somewhere other than the ordered address had no way to say so. `Deliveries` gains a `Delivery Address` link, chosen at entry and defaulted from the orders the delivery attaches to. Last of the four address issues; `docs/notes/addresses.md` owns the chain.

- **#386's PROBLEM DOES NOT ARISE HERE, AND CHECKING THAT WAS THE FIRST THING.** That issue refused to retype `Purchase Orders."Delivery Address Used"` because the Metadata API rejects a type change and its own code had to WRITE the field, so no ordering left the committed half correct. **The premise there was an EXISTING field of the wrong type.** `Deliveries` had no address field of any kind, so this is a plain additive create and the window is zero for the ordinary reason: code that does not know a field ignores it, and code that does writes it. One hand step (the single-record toggle), no deletion, no type change.
- **THE DEFAULT IS WHAT THE ORDERS AGREE ON, AND A DELIVERY REACHES SEVERAL BY CONSTRUCTION.** `planDelivery` fills oldest-order-first across every candidate ordered item for a (job, vendor, material), and two MATERIALS on one packing list are planned independently and land wherever their own orders are. So `lib/deliveryAddress.js` reports one address, several, or none, and never picks between rivals — which is `lib/deliveryInvoicePairing.js`'s posture on a tie, already rendered in amber on this same form. **#679 took the default off the plan**, which narrows by the address now and so cannot also say what it should be: the orders still awaiting each material are asked instead (below).
  - **MEASURED: 0 of the 12 deliveries on this base touch two orders**, and that is a fact about the seed rather than about the design. Eleven are one order (either two of its ordered items, or one ordered item split into a within row and an over row) and the twelfth carries a row with no ordered item at all — the `UNATTRIB` fixture. **So the disagreement branch could not be seen on the base as it stood**, and the browser walk BUILT the case through the app's own path rather than asserting it from the offline tier alone: a second request with a different address, approved into a second order, then one delivery carrying a material from each.
  - **AN ORDER WITH NO ADDRESS NEITHER AGREES NOR DISAGREES.** 34 of the 35 orders record none, because #386 deliberately backfilled nothing, so counting silence as a rival would make every ordinary mixed delivery read as a conflict. It is excluded from the rival test and reported as `partly` instead, which is the one shape where the app says what its answer is standing on.
- **IT DOES NOT FALL BACK TO THE JOB'S DEFAULT ADDRESS, and the fallback is one token away.** The form holds the job — `addressOptions` needs it for the picker's first group — so `|| selectedJob?.deliveryAddress?.[0]` costs no read and reads as a kindness. Three things against it. A delivery address is a claim about where material PHYSICALLY ARRIVED and a job's default is a habit rather than evidence. **Inventory is counted per address from the next issue on**, so a prefilled guess a busy recorder accepts puts stock in the wrong place with nothing on screen to say so. And reading a job's address live is exactly what #384, #385 and #386 spent three issues removing. What replaces the convenience is the grouping: the job's own addresses are first in the list, one click away, without the app asserting one — and since #680 they are the whole list, `addressesOnJob` in place of `addressOptions`, so the form still holds the job and the fallback is still one token away. Held on the AST, because a comment cannot stop a one-token edit.
- **REQUIRED AT SUBMIT, AND THERE IS NO SAVE TO BE OPTIONAL AT.** #385's rule is "required at submit, not at save" and its second half has no subject here: `/deliveries/new` has one write path and no draft. The argument for requiring it is #385's one table across — an optional link would hand INVENTORY a nullable location, which is the state this chain exists to end. The 12 existing deliveries keep none and are not backfilled: 11 attach to orders that record no address either, and the twelfth would be a guess about where a pallet went. "No delivery carries an address" is a property of this base rather than of the design.
- **THE DELETE PATH NEITHER RESTORES NOR COPIES IT, AND THE REASON IS STRUCTURAL.** The address is on the HEADER, which `deleteDeliveryAsUser` destroys — there is nothing to restore. What that path does CREATE is `Delivery Items` rows, when `recomputeFlagsForOrderedItems` splits a straddling row, and those carry no address. **Adding it to that copy list would be the defect rather than the fix:** a split row is created on its source row's own delivery (`deliveryRecordId: from.delivery?.[0]`), so it INHERITS the header's address, and copying it would put one value in two places. The check asserts the inheritance rather than the absence, since the absence is what a future edit would remove.
- **ONE WRITER, AND NOT FOR ALLOCATION'S REASON.** `updateDelivery` does not take the field and must not grow it. The three editable things — `Received Date`, `Notes`, `Packing List File` — are editable because nothing re-plans when they move, and the address passes that test: nothing is re-allocated by changing it. What fails is a different test. From the next issue on the address is what a quantity on hand is counted by, so **moving a recorded delivery to another address is a stock movement rather than a correction**, and a stock movement with no record of itself is a behavior nobody has designed. Leaving the field write-once keeps that question open instead of settling it by omission; the issue body was edited to say so rather than being read narrowly. **#680 settled it the other way and this bullet's conclusion is gone**: a wrong address is a mistake in the record, corrected in place with a record of itself and a refusal below zero, while material that really moved is #677's sending and receiving. `updateDelivery` still takes no address — the correction has a writer of its own (below).
- **THE WORDS ARE `/prs/new`'s WHEREVER THE QUESTION IS THE SAME.** The label, the placeholder and both refusals come from `ADDRESS_CHOICE_COPY` — the two group headings too, until #680 left the list one group; `DELIVERY_ADDRESS_COPY` held only the four sentences about where the DEFAULT came from, which is a question that does not arise on a form whose default is the job's, and holds #680's four beside them. The check asserts the borrowed six are ABSENT from the new constant, so re-coining one shows up as a new key rather than as a silent second wording.
  - **`arrived` IS BARRED IN THE COPY AND KEPT IN THE PROSE, which is not a gap.** `offline/line-vocabulary.mjs` says so in its own header — the word is legitimate for something outside this base, so "prose keeps it and only a screen may not" — and #166 chose `delivered` for this act. The first draft of the copy said `pick where it arrived` and failed that check; it says `pick where the material was delivered`. This file's own sentences keep the word, deliberately.
- **`lib/addressChoice.js` GAINS ITS SECOND SCREEN AND ITS MOVE CONDITION DOES NOT FIRE.** That condition is on `addressesOnJob` and asks for a THIRD direct caller, or one wanting the job's addresses without the create screen's framing; this screen calls `addressOptions`, which is that function's second caller and stays its second. What did change is the module's header, which said it was #385's and now serves two forms — corrected in this commit rather than left to read as one screen's. **#680 fired the condition**: both delivery screens take the job's addresses as their whole list, so `addressesOnJob` is `lib/jobAddresses.js`'s.

### Delivery status (#166)

**#640 replaced this section's invoice axis** — the chip, the verdicts, the box and the reads — with the three-way match at the head of this file; the delivery axis, the filters, the worklist and the vocabulary rules below still hold, and the rest is #166's and #210's record.

Whether what a vendor invoiced for was delivered, and what was delivered with no invoice behind it. **No new screen** — each fact goes where its own record lives, because a delivery with no invoice has no invoice row to sit on: the invoice list gains a column, the invoice detail a section, the deliveries list a column and two filters. `lib/deliveryStatus.js` judges; `lib/deliveryStatus.server.js` fetches.

- **ONE WORD PER FACT, and the sweep reached #162's module to keep it that way.** `delivered`, never `arrived` — the table is `Deliveries` and the rollup is `Delivered Qty`, so a second name for one fact only makes a reader ask what the difference is. `ordered item`, never `line` — a `Line` on this base was then a child of a Job, a table #280 renamed and the app stopped reading in #708, and an item row takes its own table's name since #303. And nothing is `recorded as` anything, since this app does not write `Recorded as paid` either. `ALLOCATION_COPY` was swept in the same pass (see "Recording deliveries" above); the Airtable field then still called `Over Delivery` was not, on the ground that it was outside this repo — **#181 crossed that boundary and it is `Over Delivered` now**, because #167 had measured that a field rename carries every formula, rollup, lookup and view filter with it and breaks nothing but a string literal here. `offline/delivery-status.mjs` fails on `arriv`, `recorded as` or the word `line` in any message here, so the vocabulary cannot drift back.
- **The join was computed, never stored — and #210 STORED IT.** #166's reasoning: there is no `Invoices.Delivery` link and deliberately none, whether to add one being left until this screen had been used. The one path that existed was `Invoice Items` → `PO Item` ← `Delivery Items`, so the ordered item was where the judgment was made, being the only thing both axes touch. The ordered item is still where QUANTITIES are compared, for the same reason; what changed is that which delivery answers which invoice is read rather than estimated. Every clause below that rests on the estimate is annotated where it stands, and the derivation is in "The invoice-to-delivery pairing" at the foot.
- **Two independent comparisons, not a list of cases:** delivered against invoiced, then each side against ordered. Every combination falls out of those two, including ones nobody enumerated, which is why the module returns figures plus a key rather than a hand-written case per screen.
- **Comparison 1 uses TOTAL delivered**, within-order plus beyond. "Did the invoiced material arrive" asks about delivery, not about whether the order covered it: 12 delivered against an order of 10 answers an invoice for 12 in full, and using the within-order figure alone would report 2 as undelivered while it stands in the warehouse.
- **Comparison 2 is realized as two NAMED facts**, not as `max(delivered, invoiced) > ordered`. That form is true of both cases and distinguishes neither, and #162's `Over Delivered` flag already gives the delivery side exactly.

- **A LIST CELL IS A CHIP, NOT A SENTENCE, and that is what the density axis actually means.** `column` is a closed set of values a reader learns once and then recognizes — the way an Airtable single select reads — while `detail` is sentences with figures. The first version had short sentences and fractions in the column, which breaks the metaphor twice: a fraction changes per row so the set stops being closed, and saying WHAT it counts costs words a one-line cell does not have (`1 of 2 lines arrived` had to name a unit it could not use). So the count decides which chip it is and stays behind; the figures live on the detail. `offline/delivery-status.mjs` asserts that **no chip contains a digit**.
  - Invoice axis: `Delivered` / `Partly delivered` / `Awaiting delivery`, and `—` when every invoice item is free text. **#210 left TWO of those four** — the chip comes from the stored pairing now, so `Partly delivered` went with the inference that produced it and the dash became unreachable.
  - Delivery axis: `Invoiced` / `Partly invoiced` / `Awaiting invoice`, and `—` likewise. Unchanged: a delivery really can be part-invoiced, because it may carry material nobody has invoiced yet.
  - `Partly`, not `Partially`, on both. The two sets share one tone vocabulary (complete / partial / none) in `app/components/DeliveryStatusMarks.js`, so a reader crossing between the lists recognizes the shape. **`—` is deliberately not a chip:** "we did not measure" is the absence of a value, not a fourth one.
- **THE INFERRED QUALIFIER IS A MARKER, NOT A CHIP** — a small `!` in a circle beside the chip. It is not another value of the closed set: it composes with any of the three and as a chip it would double them. **`title` alone would be the whole affordance on a mouse and nothing anywhere else**, since a tooltip opens on neither touch nor a keyboard, so the same sentence is also the `aria-label` and therefore the accessible name. The full explanation is an ordinary line of text on the invoice detail, which is the reading nobody has to discover. One sentence, two punctuations (`Inferred: …` for the marker, `Inferred — …` for the line), asserted equal offline so the two cannot come to give different reasons.
  - **THE SHAPE OUTLIVED THE QUALIFIER IT WAS BUILT FOR (#210).** The inferred marker is gone from these screens with the estimate; a MISMATCH marker took its place on the invoice axis, and the argument for it being a marker rather than a chip is #166's, inherited rather than re-derived. What did not carry over is the two punctuations: the detail already states the shortfall with its figures through the verdict, so there is one sentence and no twin to hold in step. #167's own `!` kept meaning `inferred`, which is why the component was named for its shape (`QualifierMarker`) rather than for one of its two meanings; #674 retired #167's request, and the component went with its last caller.
- **Facts, never verdicts.** At any one moment "the vendor over-billed" and "the rest has not been delivered yet" are the SAME measurement, so the copy says `more invoiced than delivered` and the reverse direction gets the same treatment. `offline/delivery-status.mjs` asserts that no message anywhere contains "over-billed", "short-shipped" or "missing". Deciding which it is belongs to a person; correcting it is #167.
- **THE ANSWER IS ATTRIBUTED TO ONE INVOICE, and the load-bearing rule WAS where computation ends and inference begins** (`allocateLineToInvoices`). Refusing to attribute leaves the invoice axis unable to answer "may this be paid", which is the question it exists for — the same call #165 made one level down when it stopped declining to attach an over-delivery row. **#210 KEPT THE ATTRIBUTION AND DELETED THE BOUNDARY**: the answer is still attributed to one invoice, and it is now read off `Invoices."Delivery"` instead of estimated, so the whole function and its `determinate` flag are gone. The four sub-clauses below are #166's record of a rule that no longer exists; they are kept because the pairing was justified by measuring exactly where they went wrong.
  - **Most of the time nothing is inferred.** Three shapes are order-independent and are computed outright: ONE invoice on the ordered item (its delivered-against-invoiced *is* that invoice's answer — the common case), the delivery covering EVERY invoice (all satisfied whatever the order), and NOTHING delivered (none satisfied).
  - **Inference is needed in exactly one shape:** two or more invoices on the ordered item AND a delivered quantity covering some but not all of them. Then it is filled **oldest invoice first** — `Issue Date` ascending, tie-broken by `Invoice ID` — because that is the order the invoices were raised in. `Issue Date` is human-entered and backdatable, the property #164 learned the hard way; tolerable here because the consequence is a coin-flip landing the other way on a cell already marked, not a corrupted record. An undated invoice sorts LAST, the same call `sortCandidates` makes.
  - **THE CONTAINMENT PREMISE WAS A STATEMENT ABOUT PRACTICE, NOT A MEASURED FACT (`CONTAINMENT_PREMISE`) — AND #210 MADE IT A FIELD.** #166: one invoice is contained entirely within one delivery, a vendor does not charge for half a delivery, and **nothing in the data enforces it** — no delivery-to-invoice link, no field recording the pairing, no write path checking it. What it bought was that 80 invoiced across two invoices with 40 delivered satisfies ONE of them completely rather than half of each, which made "this one has not been delivered" a one-in-two chance of naming the right invoice rather than a middle value in the data nowhere. If it broke, the inference did not degrade into "roughly right": it became wrong in a different way, handing a whole invoice a coverage that belonged to part of two. **The premise is now the SHAPE of `Invoices."Delivery"`** — single on the invoice side, plural on the delivery's — so it is stated where the data can hold it, checked on write, and the constant is gone rather than kept as a comment in a string.
  - One uncertain invoice item makes the invoice's answer uncertain — it does not average out across invoice items. **The shape survived its cause:** one SHORT invoice item now makes the whole invoice carry the mismatch marker, for the same reason — the reader has to open the invoice either way.
- **THE INVOICE'S VERDICT HAS FOUR OUTCOMES, AND TWO WERE DELETED RATHER THAN DOCUMENTED.** A share's delivered quantity is CLAMPED at what its own invoice invoiced, so `delivered > invoiced` cannot occur at invoice scope: `arrived-more` had no reader on the invoice path at all, and `nothing-invoiced` collapsed into "nothing delivered" for the same reason. This repo has been burned repeatedly by things with no caller — `upsertMaterial` carried three defects from Phase 0 to #18 — so an unreachable state is removed, not left standing with a comment. What `arrived-more` used to say is now said **on the order's own terms** (delivered > ordered) by the `Against the order:` line, which gives one fact one reader. The four were `All invoiced material delivered` / `N EA more invoiced than delivered` / `Nothing delivered yet` / `Not compared — no ordered item`; **#278 applied this bullet's own test to the fourth** and removed it with the invoice item it described, so the judgment has three.
- **An invoice summarizes by INVOICE ITEM COUNT, not by quantity**, and that is forced rather than chosen: its invoice items carry different Units, so adding their quantities produces a number of nothing. The count no longer reaches the screen — it decides the chip — but it is still what the chip is decided by. **#210: the count decides nothing at all now.** The chip comes from the link; the count is reported for the detail and the constraint that forced it still holds for anything that would add quantities across invoice items.
- **"No invoice item complete" and "nothing delivered" are different claims, and the chip kept them apart.** `awaiting-delivery` was reserved for no quantity having been delivered at all; an incomplete invoice item was `Partly delivered`. The first version keyed that on the completed-line count alone, so a one-line invoice invoicing 13 with 10 delivered read as nothing delivered. **Caught by reading seeded demo data rather than by a check**, which is why the seed exists and why `summarizeInvoiceStatus` carried `anyArrived`. **#210 dissolved the distinction rather than fixing it again:** both claims were about how much of an invoice had been delivered, and neither is what the chip answers now — `awaiting-delivery` means no delivery is NAMED, and every quantity question is the marker's or the detail's. `anyArrived` is gone with `Partly delivered`.
- **WHAT #278 TOOK WITH IT, counted here rather than in the Data model (`data-model.md`).** #96's hidden free-text option is gone, and so are the twenty-six branches that described what it would produce. The rule that replaced it stays on the `Invoice Items` entry there, because `PO Item` being required by this app rather than by the schema is a fact anyone writing such a row needs; its two enforcers, which that entry named until #407, are `createInvoiceAction`, which refuses one, and `createInvoiceItem`, which throws. The count of what was deleted is this file's. Moved in the routing pass after #263.
- **An invoice item with no `PO Item` was excluded from the judgment, and #278 removed the state instead.** The rule was right and its premise expired. A vendor's freight arrives on `Invoices."Shipping Fee"`, a header field, and item rows are for material only — so the app created no such row, the option being hidden behind `SHOW_OTHER_ITEM_OPTION` (#96); what kept the rule alive was that #96 left the backend path open, making the flag the whole of re-exposing it. #278 decided the option is not a feature and closed the path: the action refuses an item with no ordered item, `createInvoiceItem` throws on one, and `countsTowardStatus`, `excludedCount`, the `not-compared` verdict and the `unjudged` tone are gone with it. **The flag was not the only door**, which is the finding that made the issue bigger than it looked — see the sub-bullet below.
  - **A SECOND PATH REACHED THE SAME STATE WITH THE FLAG UNTOUCHED.** #91 keeps one ordered item to one row of one invoice, so a second row pointed at a PO whose every ordered item a sibling row had already claimed had nothing left to pick: `defaultedItem` returned it with an empty `poItemRecordId`, the select rendered zero options, and the free-text Item Name box beside it — the same box #99's comment says it removed, for a different cause it did fix — accepted a typed name that the action then saved with a null link. Removing the flag would have left that open. It is closed by a refusal in `createInvoiceAction` and by the row saying why it has nothing to offer, in that order: this repo names what a reader cannot do where they would try it (#232) rather than accepting input and rejecting it on submit.
  - **What a hand-emptied `Invoice Items."PO Item"` does now.** The reconciliation walk drops the row instead of giving it a row of its own, so the delivery section is silent about an invoice item the items table above still shows — the same silence `lib/poDocuments.js` keeps on the other axis, and the same split #165's bullet above now carries: survive it, do not describe it.
- **`invoicedQty` comes from the `Invoiced Qty` rollup — the ordered item's total across every invoice — and never from summing the invoice in hand.** An ordered item can carry two invoices; summing only one would report material as uninvoiced when it is invoiced twice over. `verify-delivery-status-166.mjs` Part D creates exactly that case: 16 invoiced on the ordered item, 6 on the invoice being read, 10 delivered.
- **The delivered side reads `Delivery Items`, not the rollup**, because `Delivered Qty` sums within-order and beyond-order into one number and only the rows carry `Over Delivered`. This is the reader that made that distinction load-bearing rather than theoretical.
- **The query budget was 5 operations on the invoice axis and 3 on the delivery axis, measured, and never grew with row count.** Two of the five existed because the answer is attributed: deciding whether THIS invoice was covered meant reading every OTHER invoice on the same ordered item and its `Issue Date`, which the caller never asked about. Refusing to attribute cost 3 and could not answer the question — `verify-delivery-status-166.mjs` Part E counts them with the same `_selectRecords` / `_findRecordById` instrument `verify-material-price-19.mjs` Part E uses, comparing one row against several (measured 5 for one invoice against 4 for three). The invoice detail was 5 too, adding the Deliveries themselves for their dates. **These are CEILINGS rather than fixed numbers:** an empty level costs no query at all, since `findByRecordIds` returns early on an empty id list. So the property to assert is "never more", not "exactly equal", and the two measurements have to be shape-matched. Recorded because the first version of the check read both asymmetries as per-row growth.
  - **#210 TOOK IT TO 3 / 3 / 3, and the two levels it removed are exactly the two attribution needed.** Measured on the live base, read-only, with the same instrument: invoice axis 3 for one paired invoice and 3 for all 15; the detail 3; delivery axis 3 for one delivery an invoice names and 3 for all 15. The ceiling property holds harder than before — an invoice naming no delivery measures **1**, and so does a delivery nothing names, because both levels below the link are then empty. **The list axis stopped reading `PO Items` altogether**: what an invoice charges against what its delivery brought needs neither, and what was ORDERED is a third document's figure that only the detail shows. The two axes now cost the SAME, which they did not before — so an assertion that the invoice axis costs more would be asserting the defect.
- **The invoicing column and the `uninvoiced` filter were President-or-Admin, WITHHELD ON THE SERVER — and #211 RELEASED THEM.** #166's reasoning: the deliveries list is Job-scoped, so site staff reach it, and whether a vendor has invoiced for a delivery is office information; gating in JSX would leave the data in the page payload, so `getDeliveryInvoicing` was **not called at all** for a non-privileged viewer. The mechanism was right and is worth keeping in mind — withholding means not fetching, the same decision as `/pos/[poId]` filtering invoice-derived fields out on the server (#132). **What did not survive is the line it drew.** #211 opened the invoice routes to any viewer who can see the order behind an invoice item, and every row on this list is a delivery on a job the viewer is assigned to, which is exactly that condition — so the column was hiding a fact readable one screen away. A rule that hides a figure on one screen and shows it on another is not a rule. `getDeliveryInvoicing` is called for every viewer now, and both filters exist for every viewer.
  - **`resolveDeliveryFilters` is GONE with it**, and the deletion is the point rather than a tidy-up. It existed so `?unbilled=1` would be treated as ABSENT for a viewer whose rows carried no invoicing key — a filter over a column that was never fetched would silently empty the list — and once every viewer gets the column there is no such viewer. What was left was `{ uninvoiced: Boolean(a), over: Boolean(b) }`: a named rule with no rule in it, and two callers that could no longer disagree because nothing was left to agree about. Removed rather than left standing with a comment, the same call `lib/deliveryStatus.js` made on `arrived-more` and `nothing-invoiced`. `offline/delivery-status.mjs` asserts the export is gone, so a re-added gate fails CI.
  - **`/deliveries` went from two column budgets to one** for the same reason, and the surviving six-column row is the one every measurement in that comment was taken against.
  - **Payment never appeared on these screens and still does not** — see "Payment is President-or-Admin" above for the line that replaced this one.

- **THE INVOICE DETAIL IS ONE BOX PER INVOICE ITEM, in the items table's own order**, with at most six lines inside it: the item, `Ordered · Invoiced · Delivered`, `This bill:`, the verdict, `Against the order:`, the inferred sentence, and the deliveries. **#210 took the inferred sentence out**, so it is five, and gave the deliveries line one more thing to say — see below. **#232 TOOK IT TO ONE, AND USUALLY TO NONE** — a box that agrees is its item name and nothing else. The deliveries moved out, `This invoice:` went, the figures line went, and the verdict and `Against the ordered item:` appear only on a box with something to report. Everything from that point in this section down is #166's and #210's record; what the box is NOW is under "Scoping the box to its invoice (#232)" below.
  - **The section heading carries the SAME CHIP the list showed, from the same function**, so the row a reader clicked and the page they land on cannot describe the invoice differently — #162's `summarizeDelivery` is shared between its list and its detail for exactly this reason.
  - **All three figures are the ORDERED ITEM's totals, including `Billed`**, which is every invoice on it rather than this one. That is what makes them comparable with each other and with the deliveries listed under them. Usually this invoice IS the only invoice on it, so `Billed` is also this invoice's figure.
  - **`This bill: 5 of 13` appeared on EXACTLY the condition the inferred marker did**, and that identity was the point rather than a coincidence: the share line explained why the answer had to be inferred, so one without the other would either raise a question it does not answer or answer one nobody asked. It was NARROWER than "the ordered item carries more than one invoice" — two invoices whose material all arrived needed no inference, so neither line appeared. Asserted as an equality in `offline/delivery-status.mjs` over every input shape. **#210 KEPT THE LINE AND CHANGED WHAT PUTS IT THERE** (`sharesOrderedItem`): with no guess to explain, what is left is the plain fact that the ordered item carries another invoice, which is exactly the condition once thought too WIDE. It is needed for a different reason — `Billed` on the figures line is the ordered item's total, so without this a reader takes it for this invoice's own — and it is now arithmetic on two figures the box already holds rather than a flag threaded down from the allocator.
  - **COLOR ON THE VERDICT LINE ONLY.** `Against the order:` is a fact about the ORDER rather than about this invoice, and the inferred sentence was a qualifier; with all three amber, as the first version had them, the color distinguished nothing. `describeInvoiceLine` returns **named slots** rather than a list, so which one is colored is beyond a call site's reach. **Two slots since #210** (`verdict` / `againstOrder`) — the property the shape exists for is unchanged by losing the third.
  - **`Against the order:` is ONE line even when both sides exceed the order** — `3 EA more invoiced, 2 EA more delivered` — because it is one comparison with two terms, not two problems. The invoiced side comes first, being the side this screen is about.
  - **The deliveries sit INSIDE the box, labeled just `Deliveries ·`.** A box is scoped to one ordered item, so listing them there is exactly the claim the data supports; the foot-of-page section they used to live in needed the heading "recorded against the same order lines" to avoid over-claiming, and inside the box that qualification is structural. What #166 could still not claim: WHICH delivery brought the quantity attributed to this invoice — the quantity was attributed, the delivery was not. **#210 CLAIMS IT.** The delivery this invoice names is marked and sorted first; the others stay listed, because they are what explains a `Delivered` total larger than this invoice's share. **THE WHOLE FRAME OF THIS BOX PREDATES #210 AND IS NOW AN OPEN QUESTION, raised as its own issue by #231**, which changed two words here and nothing else. What it found while editing this screen for the pairing banner: the three figures are ALL the ordered item's, `Billed` included, and the deliveries listed are every delivery that touched the ordered item — so on an invoice that names no delivery, the box still shows another invoice's delivery under figures that are not this document's. `HYE-INV-260804-04` was that case: `Billed 30 EA` while it invoiced 15, `HYE-DL-260804-06` listed although that was `HYE-INV-260804-05`'s delivery, and `Nothing delivered yet` as the verdict. That frame was the honest one when #166 built it, because nothing recorded which delivery answered which invoice and the ordered item's context was all that could be claimed; #210 stored the pairing and hung the marker on the frame without revisiting it. Two consequences worth carrying into that issue: `This invoice:` exists only because `Billed` is the ordered item's, and this box's delivery line was **the only place in the app that named which deliveries filled an ordered item** — the PO detail carried `Delivered` and `Undelivered` quantities but no delivery identity (#169), the delivery detail goes the other way, and the materials screens never mention deliveries. **That sentence was true when #231 wrote it and #233 made it false the next day**, in three of its clauses at once: `/pos/[poId]` now lists the deliveries filling an order and names each one, it dropped the `Undelivered` column (each cell was its row's own `Qty` less the column beside it), and naming those deliveries IS the delivery identity it says the page has none of. Corrected here per #181, in the branch that found it. The order of the two issues was chosen for exactly this: #233 built the place that answers the question before #232 stopped this box from answering it. **The mark reads `— attached to this invoice` since #231**, which found `— this invoice` sitting directly after a delivery id and reading as a name for it; that is true whatever the box becomes, and the two words go with the marker if the marker goes. Measured 2026-08-14: all 9 boxes then on the base that listed any delivery listed exactly one, the two ordered items filled by two deliveries being invoiced by nobody, so the marker has never distinguished anything — which is part of why its wording read as a label. No offline check pinned the phrase and no copy constant held it: it is written straight into JSX, which is the reach #227's sweep does not have.
- **`/invoices` CARRIES THE STATUS CHIP AND NOTHING ELSE — both exception tags left that screen, for different reasons.** `beyond order` (invoiced > ordered) is already on the same page as the `⚠ Variance` badge in the items table, which `Invoice Items.Variance Flag` drives: one fact rendered twice on one screen. `over-delivery` (delivered > ordered) is not a fact about the invoice at all but about the ordered item, and inside a column headed `Delivery` it reads as "more delivered than this invoice covers" — a different and wrong claim. Both facts are on the detail, under the ordered item they belong to. **`/deliveries` KEEPS its `Over-delivered` tag**, and the difference is whose fact it is: an over-delivery is a fact about that delivery, so it sits on the delivery's own row without changing frame.
- **The filter follows the PR list's pattern (#119)**: the server sends rows it has already computed, a Client Component narrows them instantly with no Apply button, and the active filter is mirrored into the URL with `router.replace` — no history entry and no remount — so refresh, a shared link and the back button all restore the view. **That sentence said "no navigation, no server round trip" until #325 and both halves were false**: the mirror is a soft navigation, and on a page that reads `searchParams` that fetches the page’s payload again — measured in a browser, one request per write. It is debounced now; the figures are in this file’s #325 section. It is `Over-delivered` (`?over=1`); the name does not say "only", because a filter is a toggle and the word is implied. **There were two until #216**, which moved `Not fully invoiced · oldest first` (`?unbilled=1`) to a strip above `/invoices` — see that issue's section below.
- **`Not fully invoiced` TAKES BOTH INCOMPLETE STATES, not just the empty one** (`isNotFullyInvoiced`). A delivery carrying two materials where only one has been invoiced is exactly "it is here and there is no invoice for it" — the thing the month-end email to every vendor stands in for — and filtering on `awaiting-invoice` alone dropped it. Verified on the seed: widening added a row to the worklist, and the row it added is that two-material delivery.
- **"Oldest first" is a property of that filter, not a separate sort control.** That list is the vendor-chasing worklist replacing the month-end email, so the longest-waiting delivery belongs at the top while the default list stays newest-first. `Received Date` ASCENDING, because the wait starts when the material was delivered rather than when someone typed it in; it is human-entered and backdatable, which #164 learned the hard way when an ID counter read such a field, and the consequence here is milder — a mistyped date sits at the top of a worklist — but it is the same property. `Created At` DESCENDING as the tie-break, matching the default list's direction exactly, so only the primary key flips between the two orderings and the tie-break carries no meaning of its own. An undated delivery sorts LAST, the same call `sortCandidates` makes.
- **BOTH LIST TABLES ARE `table-fixed` WITH A DECLARED `colgroup` SUMMING TO EXACTLY 52rem**, which is what a `max-w-4xl` page minus `p-8` has (832px). A column is never appended; the budget is re-cut. Measured against each base's widest real cells, with every row one line, no wrap and no horizontal scrollbar.
  - `/deliveries` (6 columns): `8.5 + 8 + 5.5 + 17.5 + 6.75 + 5.75`. The chip is far narrower than the sentence it replaced, so **Invoiced gave room back to Delivered** — the column that needed it and the only one that was wrapping, since it carries an item label, a `+N` count and an `Over-delivered` tag on one line (measured 270px for `165-DEMO Elbow 3" 3 PCS` beside the tag). **That measurement has since stopped covering the base's widest cell:** #167's seed added `167-DEMO Coupling 2"`, and #210 measured 1 of 15 rows wrapping to 63px on it. Neither the column set nor its widths changed in #210, so this is the #166 budget going stale as demo data grew rather than a regression — reported as a finding rather than fixed there, since re-cutting a 52rem budget is that comment's own work.
  - `/invoices` (7 columns) got a `colgroup` it never had: an auto-layout table sized the Delivery column from the longest phrase in it, so every other column moved when one invoice's status changed. **This table has almost no slack — seven columns need 832px against 832px.** Six of the seven are bounded by construction and cannot grow: an Invoice ID is a fixed format (128px), a date is ten characters (80px), the Delivery column is a closed set plus a marker (120px — **unchanged by #210**, which took the set from three chips to two: the one that left was not the widest, `Awaiting delivery` still is, and re-measured at 832px with rows at 28.5–29px and no horizontal scrollbar), `Amount Due` is bound by its own header (78px), and Status by `Paid 2026-07-27` beside a `⚠ Variance` badge (176px — which is why **the last column drops its right padding**, there being nothing to its right to separate it from). So **Vendor is where the slack isn't**: 8rem holds this base's longest name at 16 characters with nothing to spare, and it is also the column where wrapping would be least harmful if a longer supplier is ever added. The worst case was verified by injecting it into a rendered row, the way #19 injected a full-length PO ID. **#211 gave this table a SECOND budget rather than a seventh column**, the way `/pos/[poId]` carries two column counts: for a non-privileged viewer the last column holds the variance badge alone and needs 5rem instead of 11rem, and **the 6rem that frees goes to Vendor** — the column this paragraph records as having none, which then clears the longest name by 6rem instead of by nothing. Both rows still sum to exactly 52rem; measured at 832px with every row 29px and no horizontal scrollbar on both.
  - **BACK TO ONE BUDGET IN #309**, and Vendor back to 8rem — the width every measurement in that paragraph was taken against. Payment is readable by anyone who reaches the row, so the last column exists for every reader, and #179's badge came back inside it, so there is no second column count left to cut a second budget for. **Neither redistribution survived its own reason:** #211 gave Vendor 6rem because the column held the badge alone, #179 gave it 11rem because the column left entirely, and both were spending room a reader-dependent column freed. `/pos/[poId]`, the precedent both cited, stopped carrying two column counts in #235 — so **no table in this app now drops a column by reader**, which is worth knowing before the next one is drawn that way. What #309 also did is take the DATE off the payment word, so the widest thing in that 176px column is `⚠ Check the total` at 102px rather than `Paid 2026-07-27` at 104px: the column has slack it did not have, the stack under the word is kept, and re-cutting is the design work's rather than a visibility change's.
  - **AND AN EIGHTH COLUMN IN #314, WHICH IS THE ONE CORRECTION THAT DID NOT COME BACK HERE (#183).** Every re-cut above was appended to the sub-bullet it corrected — #210 to `/deliveries`, #211 inside `/invoices`, #309 as the bullet before this one — and #314 wrote its own in a section two thousand lines down instead. So the sub-bullet above still reads `(7 columns)`, `seven columns need 832px against 832px`, `Six of the seven are bounded by construction` and `Status by ... (176px)`, and all four are about a table that has carried **eight columns** since `Job` was added, with Status re-cut to 106px to help pay for it. **The parent bullet is untouched and is why this is a correction rather than a finding:** this table re-cuts rather than appending, so the eight still declare exactly 52rem and the budget never moved. The per-column figures are in that issue's own section; what is fixed here is the count a reader of THIS bullet would act on. The chain matters more than any one number — a living bullet that stops being appended to is indistinguishable from a frozen record, and nothing says which one a reader is holding.
- **Not in this issue:** nothing is written anywhere, no `Invoices.Delivery` link, no new screen, and no correction of an overage — that is #167. The existing invoice visibility rules are unchanged: the invoice list and detail stay President-or-Admin, editing stays Admin, deliveries stay Job-scoped. **Two of those have since been done rather than reconsidered:** #210 added the link and the writes that fill it, and #211 made the invoice list and detail row-scoped instead of President-or-Admin.

### Overage corrections (#167)

**Retired by #674**, with `lib/overage.js`, `lib/overage.server.js`, the delivery detail's request and the banner: a delivery raises no request now, and what an invoice charges beyond an order is raised as a retroactive request from the invoice ("A retroactive request raised from the invoice (#674)", at the end of this file). What carries over is the settlement's shape — an invoice item re-pointed when all of it was asked for and split when it charges more, the over-delivered delivery items moved with `Former PO Item` naming where they were, the variances judged again, all outside PO generation's rollback — now `lib/retroactiveRequest.server.js:attachRetroactiveItems`. The rest of this section is #167's record.

More arrived than was ordered, the vendor invoiced for it, and the record has to be squared with the money: a corrective PR and PO for the difference, after which the excess lives on its own ordered item. `lib/overage.js` judges, `lib/overage.server.js` reads and writes, `lib/invoiceItemFold.js` puts the invoice's items table back together.

- **THE EXCESS NEEDS NO ARITHMETIC, and that is #162's decision paying off.** An over-delivery is its own `Delivery Items` row whose `Qty` IS the excess, so nothing here subtracts ordered from delivered. Every figure the correction carries comes from a record rather than a calculation: quantity from the row, unit price and vendor code from the invoice item, Job and Vendor from the order the excess was attached to, the chain from that order's PR.
- **A REAL DRAFT RECORD, not a prefilled `/prs/new`.** The quotation is the vendor's invoice, which means fetching Airtable's copy of the file server-side and writing a FRESH Blob object for Airtable to ingest — handing the form an Airtable attachment url to re-submit is exactly the silent data loss #142 measured. Creating the record also gives `Delivery Items."Overage PR"` something to point at immediately, which is what makes the row read as pending from the moment the button is used. The redirect goes to `/prs/new?draft=<prId>`, the existing #72 resume path, and `loadPRDraft` hydrates the signer chain — which is what makes the inactive-signer decision below possible at all.
- **JOB-SCOPED, NOT OFFICE-GATED, AND THAT NARROWS #166 ON PURPOSE.** Raising the request is site work, per the issue. But the affordance reveals that the over-delivered ordered item is invoiced, by which invoice, and at what unit price — and #166, one issue earlier, withheld exactly "whether a vendor has invoiced" from site staff on the deliveries LIST. That column stayed withheld and unfetched for anyone else; this was a deliberate exception on the DETAIL, because none of those three facts can be hidden from someone raising a request quoted from the invoice (the vendor's invoice code lands on the Quotation they then edit). Recorded as a reversal rather than left as a contradiction between two comments. **#211 THEN RELEASED THE COLUMN TO EVERY VIEWER, so this is an exception to nothing now** — the reasoning stands as what the disclosure here rests on, but the contrast it was drawn against is gone, and `getPOItemsForReconciliation`'s own doc comment records the same retirement.
- **WHICH INVOICE CARRIES THE EXCESS IS #166'S AMBIGUITY, SO IT IS #166'S ORDERING** — `sortInvoicesOldestFirst`, imported rather than restated, and `offline/overage.mjs` asserts on the AST that `lib/overage.js` imports it and sorts nothing by `Issue Date` itself. The premise sentence is shared too (`INFERRED_PREMISE`, exported from `lib/deliveryStatus.js` for this), so the two `!` markers cannot come to explain themselves differently. **#210 LEFT ONE MARKER STANDING, WHICH IS THIS ONE.** The invoice axis's inference is gone with the stored pairing, so `sortInvoicesOldestFirst` and `INFERRED_PREMISE` are now exported for this module alone and read nowhere in the one that holds them — pinned offline, because a tidy-up looking for dead exports would find exactly them. The premise was NARROWED in the same pass: it said "and the deliveries cannot be told apart", which the link made false, and it now states only the condition `selectOverageInvoice` actually tests. Reading which invoice carries an excess off the pairing is #210's stated non-goal, because `spansInvoices` needs rethinking alongside it. **#219 DID THAT RETHINK AND EVERY SENTENCE ABOVE IS NOW HISTORY** — the candidates come from the pairing, both exports moved into `lib/overage.js` (the ordering PRIVATE there, so #182 carries no exception), one premise became two, and the AST assertions are inverted. See "Reading which invoice carries an excess" at the foot.
  - **What is NOT reused is `allocateLineToInvoices`'s `determinate` flag**, and the reason is that it answers a different question. There, determinacy means the outcome does not depend on the order the invoices are taken in — so a delivery covering EVERY invoice is determinate. Here the question is which invoice's INVOICE ITEM the excess quantity sits in, and full coverage leaves that wide open. **Two invoices on the ordered item is the whole condition** — **two invoices on this DELIVERY since #219**. The visible consequence: two invoices whose material all arrived show no marker on the invoice screens and still mark the overage attribution as inferred. Those are different claims, not an inconsistency.
- **AN EXCESS SPANNING TWO INVOICES IS OUT OF SCOPE, and the reason is the quotation rather than the arithmetic:** two invoices means two files and a PR takes one. Under oldest-first that condition is exactly "the oldest invoice's invoice item is smaller than the excess", so it falls out of the ordering rather than needing a rule of its own — and a LATER invoice large enough to absorb it does not rescue the case, because picking it would be a second answer to #166's ambiguity. The button is hidden and says why. **#219 SPLIT THE CONDITION IN TWO, because the one message was false for half the cases it covered:** with a single candidate invoice nothing spans anything, so that case says the excess is larger than what this delivery's invoice charges instead. The refusal itself stands — one request still takes one quotation.
- **GENERATING THE PO SETTLES IT, and the apply step sits OUTSIDE PO generation's rollback**, in `lib/materialsCache.js`'s position and after it (it matches the overage row to an ordered item of the new PO on #18's `Material` link, which the cache is what writes). Outside for #165's reason: a derived artifact must not undo the approval that produced it, and this one touches an invoice that may already be paid.
  - **So a failure leaves an ASYMMETRY, and it has to be visible with no email available.** Two signals, covering different halves. Re-attach failed → nothing moved, and the ONLY signal is the banner reading `not-applied`, because the row still points at an ordered item that IS invoiced so #166's worklist cannot see it. Split failed → the row moved, so the overage ordered item has a delivery and no invoice, which puts the delivery in `Not fully invoiced` as well. **Re-attach therefore runs FIRST**: the reachable middle state is the one two things notice rather than one.
  - **Idempotent, because there is no retry UI.** A row whose flag is already clear is skipped. `applied` is judged from `Former PO Item` since #206, and was judged from the flag before it. Either reads the same `update()` — `reattachDeliveryItemToPOItem` writes attachment, provenance and flag together and Airtable applies one record write atomically — but only provenance is beyond a recomputation's reach, which is what #206 needed.
- **THE INVOICE HEADER DOES NOT MOVE.** The two sides of the split sum to what the invoice item summed to, so `Items Subtotal`, `Calculated Total`, `Amount Due` and `Paid` are all untouched and only the attribution shifts. **That is what makes splitting an ALREADY PAID invoice safe, which is the common case rather than an edge one** — the invoice usually arrives and is settled before anyone corrects the record. `verify-overage-167.mjs` Part C runs the whole flow on a paid invoice for exactly that reason.
  - **An invoice whose WHOLE invoice item is the excess is re-pointed rather than split**, or it would be left at qty 0. `updateInvoiceItem` gained a `poRecordId` parameter for it: both links have to move together, or the invoice item would name a `PO Item` belonging to a different PO.
  - **Variance is RECOMPUTED with `checkUnitPriceVariance` and `getInvoicedQtyForPOItem`**, the two functions `createInvoiceAction` uses, rather than assumed to have cleared. The split is exactly the event that resolves a qty variance on the original invoice item, and asserting that without measuring it would be a second implementation of the rule.
  - **THE INVOICE ITEM ON THE OVERAGE PO IS WHAT KEEPS IT FROM BEING WITHDRAWN.** Split or re-pointed, it names the overage order through its own `PO` link, and that order's `Invoice Items` reverse-link is what #138 reads — so the order is charged, and cannot be withdrawn with the excess on it, from the moment the write lands. A join row was written beside it until #492 on the reading that without one the order looked invoice-free; the withdrawal rule read the invoice items as well throughout, so the row never carried that alone (`purchase-orders.md`).
- **THE ITEMS TABLE FOLDS THE SPLIT BACK INTO ONE ROW, keyed on `Material` + unit price** (`lib/invoiceItemFold.js`, the invoice counterpart of `groupRowsByItem`). `Material` is what makes two rows the same item without matching `Item Name` text; the unit price is what keeps a vendor's two genuinely different prices for one material apart, since a split cannot change the price. **A row with no `Material` is never folded** and is its own group keyed on its record id — not a fallback to name matching: a split can only produce rows carrying the link, so a row without one cannot be half of one.
- **THE PO COLUMN LEFT THE ITEMS TABLE IN THE SAME COMMIT that put the order into the delivery section's boxes, and the pairing is not optional.** A folded row spans two orders, so that cell has no single value — unrepresentable rather than merely inconvenient. But removing the column alone would take "which item belongs to which order" off the page entirely, so the order moved to where it is exactly one: a box is scoped to ONE ordered item, and a split shows as two boxes each naming its own. This edits the section #166 built.
- **THE BANNER IS DERIVED FROM LINKS, on all three documents, and it outlives signature.** An overage order read on its own looks like a duplicate with no quotation of its own; worse, the invoice attached to it also charges the original order, so a payment against that invoice matches neither order's total alone. Whoever reconciles it needs telling, exactly once, there.
  - Three sites — the corrective PR (its own reverse-link), the corrective PO (one hop through its `PR`), and the ORIGINAL PO (its own ordered items' provenance reverse-link). Three states — `pending`, `applied`, `not-applied` — appended as shared entries rather than multiplied, so three × three stays 3 + 3.
  - **The caveat belongs to `applied` only.** While pending the invoice charges one order, so claiming it spans two would be false.
  - **The original PO's banner names the DELIVERY rather than claiming that order was over-delivered.** One delivery can fill two orders of the same material and #165 attaches the excess to the last one filled, so the banner is reachable from an order that was not itself exceeded — but the provenance reverse-link means only the order the excess actually came from renders it, which is what made that walk unnecessary.
- **THE INACTIVE SIGNER IS LEFT OUT, and the preview says how many.** A chain that reaches a departed signer STOPS and nothing in the app can unstick it — the turn belongs to a user who cannot log in. Arriving one signer short and saying so is better; the Draft is editable, and `createPRAction` already refuses an empty chain in its own words.
- **KNOWN GAP, recorded rather than fixed: a withdrawn overage PO.** `PO Items."Ordered Qty"` is `IF({PO Status} = "Withdrawn", 0, {Qty})` but `Delivered Qty` has no status condition, so withdrawing an overage PO would drop the excess out of the order book while leaving it in the delivered figure — the excess disappears quietly. **The reachable half is handled:** `overagePRState` reads the overage PO's status one hop further and returns `none` for a withdrawn one, so a `not-applied` row reopens rather than being locked out forever by a correction that no longer exists. **The unreachable half is the gap:** an APPLIED overage carries an invoice item, and #138 refuses to withdraw a PO that has one, so today it cannot happen. If that ever changes, the fix is a status condition on `Delivered Qty` or a check in `withdrawPOAction`.
- **Not in this issue:** an excess spanning two invoices (no single quotation), any change to the invoice header, and #20. Nothing about a correction is stored as state — `Former PO Item` is provenance, not state, and every "is one pending" answer is read from the linked PR's Status.

### Recomputing over-delivery flags (#206)

`Over Delivered` records a judgment made when its row was written, and deleting a delivery can make it false: the row claims material was delivered beyond what an order asked for while the ordered item it sits on is no longer over-delivered. Order 10, one delivery brings 10 and fills the ordered item, a second brings 10 more recorded entirely as surplus against that same full ordered item, delete the first — the ordered item holds 10 against an order of 10 and the surviving row still claims 10 beyond it. **Deletion is the only way to correct an item or a quantity** (`lib/deliveryDelete.js` says so itself), so that is the ordinary correction path rather than an odd ordering.

**#674 retired the overage request**, so every bullet below about `isOverageApplied`, the `Overage PR` link, `isNoLongerOverDelivered` and the banner is the record of what the recomputation had to keep true for it. The recomputation itself, `recomputeOverDelivery`, stands.

- **THE FLAG COULD NOT SIMPLY BE RECOMPUTED, because it did two jobs.** It states an arithmetic fact about one row, and it was the signal `isOverageApplied` read to decide whether a correction's excess had moved. Recomputing would have forged `applied` on a correction that never applied — erasing the one signal that reports a real failure, since `not-applied` is the only place PO generation's asymmetry surfaces. **So `isOverageApplied` moved onto `Former PO Item` FIRST, in the same pass**, and the recomputation follows it rather than the other way round.
  - **The equivalence, and why it holds.** `Former PO Item` is written by exactly one thing, `reattachDeliveryItemToPOItem`, in the same `update()` that clears the flag; `createDeliveryItem` never writes it. So provenance set means the apply step ran, and provenance empty on a row carrying an `Overage PR` link means it did not. It rests on a row moving at most once, which is the premise already on that field's description.
  - **MEASURED, NOT ARGUED, because this base carries no overage order at all** (0, measured in #206's design pass). A temporary credentialed script created one throwaway row, ran the production re-attachment on it, and read it back: one `update()` produced BOTH halves. Old rule and new rule agreed on an unmoved row and on a moved one, and **disagreed on exactly the state #206 introduces** — a flag cleared with no move, which the old rule called `applied`. It was deleted after the run, so nothing standing re-measures this; #206's commit message is the record.
  - **That function's comment said "THE FLAG IS THE SIGNAL … That is the only signal there is", and it was already false** when #206 found it: the same write has set provenance since #167. Corrected in the same pass, along with `reattachDeliveryItemToPOItem`'s own docstring and a line in `lib/overage.server.js`'s header claiming a failed split shows `not-applied` — re-attachment runs first, so it shows `applied`, and that line was wrong under the old flag rule too.

- **IT REPRODUCES #162'S CONTRACT, NOT `planDelivery`'S ALLOCATION, and that distinction is the whole design.** The contract is two statements about QUANTITY: an ordered item's unflagged rows sum to what was ordered, and its flagged rows sum to the excess. Allocation is larger — it also decides WHICH ordered item a delivery attaches to, by FIFO across candidate ordered items. `recomputeOverDelivery` works inside one ordered item and moves only the boundary. **Holding it to "the rows a fresh allocation would produce" was tried and rejected**: that standard is already not applied to ordered item attribution, so applying it to row boundaries is inconsistent, and the rows differ for exactly that reason — an earlier delivery's freed room is not handed back to a later delivery's row, because that would BE re-allocating. Nothing in the codebase or the commit message may say the replay reproduces the allocation.
- **NOTHING IS EVER MERGED, and the reason is that merging adds no correctness.** Two adjacent unflagged rows are redundant, not false; the contract counts quantities and says nothing about how few rows carry them. `groupRowsByItem`'s `rowCount` is the only thing that can see the difference, and it is read by no screen — measured across `lib/` and `app/`.
- **THE STRADDLING ROW IS SPLIT, NOT ROUNDED**, and that is what keeps #162's contract true rather than trading one falsehood for another. A row beginning inside the order and ending beyond it cannot be stated by a flag: unflagged claims the whole quantity delivered within the order, flagged whole claims it was all excess. **At most one per ordered item**, because every stored row has a positive `Qty` — both of `planDelivery`'s push sites guarantee it — so the running total is strictly increasing and crosses once.
- **WHICH PIECE KEEPS THE RECORD IS LOAD-BEARING, and the first choice was wrong.** The existing row is resized to the WITHIN piece and the excess becomes the new row. A new row is minted by `generateChildId` and therefore sorts LAST, so putting the within piece there leaves an ordered item reading `within, over, within` — measured, and a second run then moves the flag onto a different record, which would silently take it off a row carrying an `Overage PR` link. With the excess as the new row the result is stable under a second run. **That ordering is also why the link never moves**: the resized record keeps whatever it held and simply stops being flagged.
- **THE `Overage PR` LINK IS NEVER CLEARED.** Delete-then-reenter is the correction path, so a link destroyed mid-edit could not be restored when the excess reappears seconds later. Withdrawal needs no trigger either: `overagePRState` already returns `none` for a withdrawn overage order.
- **What replaces the clearing is a QUALIFIER, not a fourth state** — #166's shape, where `inferred` is a marker beside a chip rather than a value inside it, so three states plus a qualifier stays 3 + 1. `isNoLongerOverDelivered` fires when a row holds the link, has no provenance, and is no longer flagged. **Two voices, not three:** a pending request has been approved by nobody and an unapplied overage order carries no invoice, so #138 admits withdrawing both; an applied one cannot be withdrawn, and naming an unavailable action would be worse than silence. **The applied voice is absent rather than written, because that combination cannot arise** — an applied row sits alone on the overage order's ordered item, whose `Qty` is the excess exactly, so a recomputation there always finds it within.
  - **The other shape of mismatch — a linked row still flagged but carrying a different quantity from the one its correction covers — is NOT a clause here, because a delete cannot produce it.** The only row a delete resizes is the one that stops being flagged; every other flagged row keeps its quantity. It is reachable by editing a draft correction's quantity, which is outside #206 and would cost a read of the overage order's own items on every banner render.
- **DELETING A DELIVERY NOW CREATES ROWS, and never removes them.** Two batched reads at 50 ids per query, then one `update()` per row whose quantity or flag changes and one `create()` per straddling ordered item. An ordinary one-line delete pays two reads and no writes. No row is deleted and no row is merged, so the only records touched are the ones resized and the ones added.
- **RESIZE BEFORE CREATE, and the order is the failure mode rather than style.** A create that fails after the resize loses the excess from the ordered item's recorded total — material that was delivered reads as undelivered, and the next recomputation finds no straddle and changes nothing further. The other order fails the other way: a created excess with the straddler still at full size leaves the ordered item reading as MORE delivered than delivered, which #169 records as the worse direction, since nobody goes looking for material the record already claims. Both are bounded and neither compounds; this is the one that does not fabricate delivery. The whole step is best-effort in `lib/materialsCache.js`'s shape — the delivery is already gone, so a failure here is logged rather than reported as a failed delete.
- **A PRECONDITION CAME WITH IT.** `deleteDeliveryAsUser` discarded its `Promise.allSettled` results — the exact defect `offline/fixture-cleanup.mjs` bans in verification scripts, sitting in production. A row that failed to delete was silently absent and the parent went anyway. #206 makes that a correctness matter: a surviving row missing from the recomputation's input would have the boundary drawn against an ordered item that is not what is stored. The destroys are sequential now and a failed child throws before the parent goes.
- **The offline check asserts the CONTRACT and its own reachability.** Per ordered item: unflagged rows sum to the ordered quantity, flagged rows sum to the excess, the total is unchanged, and those two quantities match a fresh allocation of the surviving deliveries — quantities only, never rows. Its anti-vacuity is that the corpus must CONTAIN a straddle and the straddle must have produced a split; dropping the three straddling scenarios leaves all twelve contract assertions passing and fails exactly those two, which is the hole they exist to fill.
- **THE BANNER REACHES TWO DETAIL PAGES AND NO LIST, so a correction that has come adrift is only seen by someone who opens it.** `/prs/[prId]` and `/pos/[poId]` render it; `/prs`, `/pos` and `/deliveries` do not. That is survivable for `In Review` and `Awaiting Signature`, where a signer has to open the page to act and the banner sits above `SigningPanel` — but a `Draft` or an `Approved`/`PO Signed` correction is a page nobody has a reason to reopen, so the mismatch reaches no one. Same family as #198 (a state that exists only on a detail page and has no list to surface it), and raised there rather than as its own issue.
- **Not in this issue:** backdated entry, which misattributes which delivery carries a surplus without making any flag false.

### The invoice-to-delivery pairing (#210)

**Retired by #640, with the field.** `Invoices."Delivery"` is deleted from both bases and nothing pairs an invoice with a delivery; this section is the record of why it existed. See "Invoices and deliveries meet through the ordered item" above.

`Invoices."Delivery"` names the delivery an invoice describes. It is the office rule #166 could only state in prose written down where the data can hold it, and it replaces an estimate rather than adding a figure beside one. `lib/deliveryInvoicePairing.js` is the rule and its copy; `lib/deliveryInvoicePairing.server.js` is the gated read and the guarded write.

- **THE ESTIMATE WAS WRONG IN THE CASE THE FEATURE EXISTS FOR, and that is why this is a correction rather than a refinement.** `allocateLineToInvoices` filled an ordered item's invoices oldest-first with whatever had been delivered on it. A delivery can carry material nobody has invoiced yet, so the fill ran past the invoice it should have satisfied and spilled the remainder onto the next one — and an invoice whose own delivery had not delivered at all then read `Partly delivered`. Under the containment premise that state cannot mean a stage: an invoice is either delivered or awaiting delivery, and anything between is a vendor shipping less than it invoiced. **The inference manufactured it out of the very condition the `Awaiting invoice` worklist exists to surface.** On the delivery side the same shape: `summarizeDeliveryInvoicing` asked whether each ordered item a delivery filled carried ANY `Invoice Items` at all, so a delivery with nothing invoiced dropped off the chasing worklist as soon as some earlier invoice had touched the same order.
- **MEASURED ON THE SEEDED SCENARIO IT WAS BUILT FROM.** #166's scenario D is two invoices of 15 on one ordered item of 30 with 15 delivered. Under the fill, `166-DEMO D older invoice` read `Delivered` and `166-DEMO D newer invoice` read `Awaiting delivery`, both marked inferred. The 15 that arrived is the newer invoice's delivery: pairing it moves `Delivered` onto the newer invoice and leaves the older `Awaiting delivery`, which is the answer the old code had exactly backwards on a coin-flip it announced as a coin-flip. Both readings were produced in a browser against the live base.
- **n:1, AND THE ASYMMETRY IS THE RULE.** Single on the invoice, plural on the delivery: a delivery can be invoiced in more than one document while an invoice is not split across deliveries. So a refusal is always about an invoice and never about a delivery, and `taken-by-another` is the only one that names another record.
- **SINGLE-RECORD IS APP-ENFORCED, WHICH IS A PRECEDENT RATHER THAN A COMPROMISE.** The Metadata API refuses `prefersSingleRecordLink` on field CREATE and field UPDATE alike (422, re-measured when this field was created — `prefersSingleRecordLink: false` came back on both halves). `Invoice Items."PO Item"` and `Delivery Items."Overage PR"` already live with it. So the read side flattens through one function (`linkedDelivery`) and no reader iterates: a second link could only arrive by hand, and treating it as meaningful would turn one hand edit into two contradictory answers on two screens.
- **SET FROM THE DELIVERY SIDE, WHICH IS THE ORDER THE DOCUMENTS ARRIVE IN.** The vendor emails the invoice at shipment, so the invoice is normally on hand FIRST and the packing list that comes with the material carries its number. The office cannot pair them — it does not know which delivery a number belongs to — so the recorder does, at entry or later. **This is the correction the groundwork commit made**: the reason `Delivery Items` links `PO Item` is availability, not order of delivery, and as written it read as an argument against this link.
- **A DROPDOWN, NOT A TYPED NUMBER, AND #211 IS WHAT CHANGED THAT.** The design that reached this issue chose a number input for one reason: a picker has to show invoice numbers, and #166 withheld invoice existence from site staff, so typing was the only shape that disclosed nothing. #211 opened the invoice routes to any viewer who may see the order behind an invoice item — which every row of the delivery form already is — so the disclosure is gone and the picker is strictly better: it cannot be mistyped and it cannot name an invoice that does not exist. What it cannot do is invent one, which is why blank is a normal answer and the field says so where the blank is.
- **THE SCOPE GATE IS `canViewPR`, THROUGH `lib/invoiceVisibility.js`, AND THE SHORTCUT THAT WAS TEMPTING IS WORTH NAMING.** `getDeliveryCandidates` already holds every purchase order on the viewer's jobs, so "an invoice invoicing one of those orders" is free — and it is a SECOND answer to the visibility question that would disagree with the first, since `canViewPR` also admits a requester, a signer and the recipient of a correction request, none of whom need a Job assignment. `offline/invoice-visibility.mjs` asserts the new module imports the walk, calls it TWICE (once on the read, once in the guard) and does not import `deliveryAllocation.server` at all.
  - **AND THE ANSWER IS REQUIRED, BECAUSE THE FIRST VERSION FAILED OPEN.** `invoiceLinkRefusal` tested `visible === false`, so as not to confuse "refused" with "not asked" — which made a caller who forgot the argument pass the gate. The distinction was deliberate and the direction was still wrong: a permission check whose DEFAULT is admit is the hazard whatever its reason, and nothing asserted that the one caller passed it, so the safety of that shape rested on a fact no check could see. It **throws** now, and the choice of a throw over an AST check over call sites is `verification.md`'s own — "source shape is not execution", and an AST check can see neither an indirect call nor whether the value passed was right. It is also the call `lib/airtableFormula.js:orByField` already makes for a caller bug. A non-boolean throws too, since coercing `"yes"` to admit or `null` to refuse would both answer a question nobody asked. **What the throw costs is that a forgetful caller 500s instead of failing CI**, so the one call site is pinned in `offline/invoice-visibility.mjs` beside the other call-site claims — covering the cost rather than replacing the guard. **What neither proves** is that the value is CORRECT: a caller passing `true` unconditionally satisfies both, which is the browser's and the credentialed tier's to establish.
- **VENDOR IS THE WHOLE NARROWING, AND DELIBERATELY NOT THE JOB.** An invoice can charge orders on more than one job, so narrowing by job could hide the right invoice; a delivery has exactly one vendor and an invoice from another supplier is never the answer. The viewer's own scope is already applied by the gate, so the vendor filter is semantic rather than a second gate.
- **AN ALREADY-PAIRED INVOICE STAYS ON THE LIST, unselectable, naming where it went** — #162's rule applied one level up. Its item dropdown lists a fully delivered item rather than dropping it, because dropping it lands the recorder on "not in the dropdown", which says it may never have been ordered here and would be false. The same is true of an invoice somebody paired: it exists, it is this vendor's, and a recorder holding a packing list that names it needs telling where it went rather than shown a gap. **The delivery is NAMED only when the reader may reach it** — a delivery is Job-scoped and an invoice can charge two jobs, so the holder is not always in view, and naming it then would confirm a record outside someone's scope.
  - **THE REFUSAL MAKES THE SAME SPLIT, AND #206'S RULE IS WHY.** `taken-by-another` ended `detach it there first if this is the right delivery`, which names an action the reader cannot take whenever the holder is outside their scope — it sends them to a page that will tell them the delivery does not exist. #206 gave its own qualifier two voices rather than three on exactly this ground: naming an unavailable action is worse than silence. So the FACT is shared and only the action is conditional, the arrangement `noLongerOverSentence` uses: both voices say the invoice is taken and say the rule that makes it exclusive, and only the reachable one says what to do about it. **Nothing is invented for the other voice** — "ask the office" would name a process this app does not model, and the reader can see the invoice, so the fact is what they act on.
- **DETACH RATHER THAN SWAP.** Re-pointing an invoice is a claim about two deliveries at once, so it is two steps: the screen it left says so, and the refusal stays truthful instead of being something the app silently overrides. Detaching passes no vendor to the predicate, because a pairing that somehow crossed vendors has to stay detachable — otherwise the refusal locks in the state it objects to.
- **THE ENTRY PATH GUARDS BEFORE IT CREATES AND WRITES LAST, INSIDE THE ROLLBACK.** Refusing after a create would mean rolling a delivery back over a pairing; writing the link last means nothing follows it, so a failure cannot leave a pairing whose delivery was then destroyed. Destroying the delivery removes the link with it, so the rollback needs no undo of its own. `deliveryRecordId` is null at guard time and that is the correct reading rather than a special case: the delivery does not exist yet, so ANY existing pairing is a refusal. **The guard half went with #231**, which took the entry form's invoice field away and computes every link the entry path writes from a fresh read (see "Computing the pairing" below), so there is no picked invoice left for it to refuse; the write-last-inside-the-rollback half stands. Corrected per #181 by #438.
- **EDITABLE IN PLACE, AND IT PASSES THE TEST THE OTHER FOUR FIELDS FAIL.** Item, quantity, vendor and packing-list PO are fixed on one ground: changing them changes what the delivery was allocated against, and there is deliberately no allocation-editing UI. A pairing changes no `Delivery Items` row, moves no quantity between orders and re-runs nothing — it is orthogonal to that reason, which is why it joins the received date, the note and the photo rather than the delete-and-re-enter list.
- **THE INVOICE AXIS IS TWO STATES AND A DISCREPANCY.** The chip is the link's own two values; a quantity shortfall is a marker beside it. **No marker without a link** — every invoice item of an unpaired invoice is trivially short, so marking them would put a discrepancy on nearly every invoice on the base. The dash left the axis too, and as UNREACHABLE rather than unwanted: it meant "there was nothing to compare", which was true while the chip came from the invoice items, and the chip comes from a header field now. **#232 MADE THE DISCREPANCY THE THIRD VALUE** and retired the marker on both invoice screens; the "no marker without a link" clause survives as the clause order inside `summarizeInvoiceStatus`, which asks about the link before it asks about quantities. See the premise section at the top for why a third value does not reopen what this issue closed.
- **THE DELIVERY AXIS KEEPS THREE KEYS, AND THAT IS NOT A BARE LOOKUP.** The issue's own wording was "turns `summarizeDeliveryInvoicing` from a line-level existence test into a lookup", and a literal lookup would be wrong: a delivery can carry material nobody has invoiced yet, so "does this delivery have an invoice" would read `Invoiced` while half of it is still owed. So it compares, per ordered item, what the invoices NAMING this delivery charge against what this delivery brought — and the middle key is the state the worklist exists for. `>=` rather than `===`, because a vendor invoicing more than it shipped is the invoice axis's discrepancy and leaves nothing to chase from this side.
- **THE SEED WAS NOT CHANGED, AND THE PAIRINGS ON THIS BASE WERE MADE THROUGH THE APP.** Every seed here is skip-if-exists, so teaching one to write this field would produce nothing on an already-seeded base — a claim about future coverage rather than a verification of the present one, which `verification.md` records measuring on #181. Two demo deliveries were paired through the real attach path instead, which is both the data and the verification.
- **Not in this issue:** `selectOverageInvoice` (#167) still guesses which invoice carries an excess and becomes a lookup once this pairing exists, but its `spansInvoices` refusal needs rethinking alongside it — **#219 is that issue, and the answer was not a lookup but a tiered narrowing**, because an invoice naming no delivery is this feature's own ordinary state rather than a gap; `/pos` and `/pos/[poId]` are untouched, since the PO axis compares delivered against ORDERED and no invoice enters it; and #20 is still where "what should ordered mean" is decided.

### Deliveries

- **`Job` is a direct link, not a lookup through PO**, because a delivery may name no PO at all — site orders first and the PR/PO follow as a record — and the Job is what scopes both authorization and the item dropdown, so it must be present unconditionally.
- **`Created At` was added because the ID counter needed a field nobody can backdate, and #164 then took that reader away** — the counter now counts the ID prefix and reads no date field at all (see "The daily counter counts the ID prefix"). The field stays, on its other two readers: the deliveries list's tie-break, and being the only timestamp on the record nobody typed — a packing list often carries no date at all, unlike a vendor invoice, so `Received Date` can be an unbacked guess. What #162's reasoning got right is unchanged and is why the rule generalized: `Received Date` is routinely earlier than entry (material arrives late afternoon, gets recorded next morning), so counting on it would have made the ID's date and the counted population different sets, which is exactly what `generateNextInvoiceId` was doing.
- **`Packing List PO` is the packing list's own reference, recorded even when allocation could attribute nothing to it.** Deliberately on the header and not on the delivery items: a delivery item links a PO ITEM, because that is what carries quantity. The two are separate levels of attribution, and an over-delivery row claims only the level it can support. **Named `PO` until #181**, where a bare `PO` was found to read as the order the delivery was recorded against — the other level entirely.
- **`Recorded By` is load-bearing, not audit** — deletion is restricted to this user plus Admin, and deletion is the only way to correct an item or a quantity.
- Editable in place: `Received Date`, `Notes`, `Packing List File`, and since #680 `Delivery Address`, corrected to another of the job's addresses on a form of its own. Nothing else. Item, quantity, vendor and the packing list PO are fixed, because changing them changes what the delivery was allocated against and there is no allocation-editing UI.

### Delivery Items

- **Links to `PO Item`, never to an Invoice Item**, and the reason is AVAILABILITY rather than order of delivery: the ordered item is always there to compare a delivery against, and an invoice usually is but not always. The order runs the other way from what this bullet claimed until the dedup commit — a vendor emails the invoice when it ships and the material turns up afterwards, so the invoice is normally on hand FIRST. That does not change the conclusion, because a link a rollup travels cannot be one that is sometimes empty, and "usually present" is what disqualifies it. Never matched on `Item Name` text; allocation matches on #18's `Material` link.
  - **#210 ADDED AN INVOICE LINK AND THIS BULLET HELD, which is worth stating because the two look like the same decision; #640 then removed that link.** `Invoices."Delivery"` is on the HEADER and no rollup travels it — it is a fact about which delivery a document describes, optional by design, and `summarizeDeliveryInvoicing` reads it in JS where an absent value is a state rather than a gap. A `Delivery Items` link to an INVOICE ITEM would still be the wrong thing for the reason above: `Delivered Qty` sums through this field, and a rollup over a sometimes-empty link silently under-counts. **"Usually present" is exactly why the pairing is set from the delivery side**, too — the recorder has the number in hand while the office does not know which delivery an invoice belongs to.
- **`Qty` is per row, and that is what makes the rollup correct.** A link field carries no quantity, so one row pointing at two ordered items would contribute its FULL Qty to both ordered items' `Delivered Qty` (a rollup counts the row once per linked parent) and double-count. Splitting 20 into 15 + 5 is structural, not cosmetic.
- **`PO Item` is never empty on a row allocation writes (#165), and the field stays optional in the schema anyway.** Those are two different statements and both are deliberate. **#277 writes an empty one on purpose** — an item recorded with no order, which allocation never plans (below) — so the first is a statement about allocation now and not about the app. Allocation attaches every row, including the over-delivery one, and refuses to plan at all when it has no ordered item to attach to — so `createDeliveryItem` is never called with a null link. The Airtable field is left optional because tightening it would be a schema change that buys nothing the code does not already guarantee — and because it cannot be done: **Airtable exposes no way to make a link field required**, on the Metadata API or in the UI, which is the same limit `prefersSingleRecordLink` runs into. Measured at #165: 0 of the base's stored rows lack the link, so there was nothing to backfill.
  - **THE READING SIDE SURVIVES A HAND-EMPTIED LINK AND NO LONGER DESCRIBES ONE (#278), and the split is by what each half is for.** This bullet said readers must "cope with" such a row and cited `ALLOCATION_COPY.banner.overUnattached` as rendering the state rather than swallowing it. Half of that is still true and half is not, so it is split rather than kept. **What survives is every guard against a crash**: the four slice guards in `lib/deliveryStatus.server.js`, the `continue` in `lib/poDocuments.js`, `groupRowsByItem`'s fall back to the frozen name when there is no `Material`, and the null-tolerant writes in `lib/airtable/deliveryItems.js`. A page that does not load shows nobody anything, so that half is about the reader whether or not the state is reachable. **What went is every place that named the state on a screen**: `not against any order` in the delivery detail's order cell, the delivery axis's `no-ordered-items` chip and its em dash, and `OVERAGE_BLOCKED.noOrderedItem` with its sentence and its strip chip. Two reasons, and the second is the one that decides it. #165 measured the state at **0 rows**, so three pieces of copy existed for something that has never happened. And the only person who can empty a `PO Item` link is somebody with the Airtable base open — who is, on this project, the one person who would be reading the explanation. A screen explaining a state to whoever created it is copy with no audience, which is a different thing from a defensive guard.
  - **#277 MADE THIS COST A STATE, AND THE PARAGRAPH BELOW IS ITS RECORD.** A delivery holding no item on an order is judged on nothing now — `getDeliveryInvoicing` gives it no summary, so the list draws the dash a missing chip draws, and the vendor-chasing strip leaves it to the office's `No order, office to check` — and a hand-emptied link reads as an item recorded with no order. What #278 wrote: A delivery whose every link was emptied now reads `Awaiting invoice` instead of an em dash, which is false in a specific direction: nothing has invoiced it *as far as this walk can see*, and the row stays on the vendor-chasing worklist where somebody will open it. The alternative false answer was `Invoiced`, which would have called it settled and dropped it. Neither is right; the one that takes a reader to the row is the one to prefer. `overageEligibility` refused such a row under **no key at all**, so the delivery detail offered no request and said nothing about why, and `awaitsOverageRequest` excluded it so the strip of excesses awaiting one did not list a row it could not explain — both until #674 retired the overage request.
  - **`ALLOCATION_COPY.banner.overUnattached` STAYS, and #278 found that it is not about this state at all.** It fires when the flagged slices of one item do not all name ONE order (`poIds.size !== 1`), which includes slices spanning two orders with every link intact — a shape the app can write through the delete-replay split. So it describes something reachable, which is exactly the test the rest of this bullet applies. The seed comment calling `UNATTRIB` its only producer was wrong on that point and is corrected.
- **`Item Name` / `Size` / `Maker` / `Unit` are frozen copies of the linked PO Item's**, so they are blank exactly where the ordered item's are. This said they were never blank and came from the `Material` when there was no PO Item; that branch went with #165's unattached row and a size was never required, which `createDeliveryItem`'s own comment already said (corrected in #675).
- **`Overage PR` (link -> Purchase Requests, single) and `Former PO Item` (link -> PO Items, single) are #167's two fields**, both app-enforced as single-record: the Metadata API refuses `prefersSingleRecordLink` on field CREATE (measured 422 `INVALID_FIELD_TYPE_OPTIONS_FOR_CREATE`, another limit alongside its refusal to write a select's option list), and on field UPDATE (422 `INVALID_REQUEST_UNKNOWN`, both shapes tried), so the field is multi in Airtable and single in this app, exactly as `Invoice Items."PO Item"` already is — and the invariant is therefore checked on the stored ROWS rather than on a schema property nothing can set. Their symmetric sides are `Purchase Requests."Overage Delivery Items"` (the rows this request corrects) and `PO Items."Former Delivery Items"` (the rows that left this ordered item), and nothing writes either. **The two symmetric sides are deliberately NOT the same name**, which they were until the rename: one name for two meanings across two parents is worse than the accidental collisions #164 had to census, because it would be on purpose. The PO-side name went through `Reattached Delivery Items` first and that named THE WRONG END — the row is re-attached to the OVERAGE order's item and from this one it DEPARTED, so anyone opening the record read it backwards. `Former` says what the field it mirrors says, and beside `Delivery Items` it makes clear at a glance which of the two is the past. **`Overage PR` is the whole of "is a correction pending" — read from that PR's Status, never stored, which is what makes a withdrawal reopen the row.** **`Former PO Item` is PROVENANCE, not state:** the apply step re-points `PO Item` at the overage order, which destroys the only link back, and deriving the original through the shared Delivery breaks whenever the whole delivery was excess (#165's fully-delivered branch leaves that delivery with no other row for the material). Every reader took `Former PO Item ?? PO Item` (`lib/overage.js:resolveOriginalPOItem`). **NAMED FOR WHAT IT STORES, WHICH IS ALWAYS A PAST VALUE** — empty on a row that never moved, the previous ordered item on one that did, and never a current one. It was briefly `Original PO Item`, chosen on the strength of that `?? PO Item` fallback, but the fallback is a property of the EXPRESSION rather than of the field: the field holds the past and the function collects an answer across both states. Named for what it holds rather than for the overage for a second reason too — a later re-attachment for some other cause belongs in the same field, and the cause is already next to it on `Overage PR`. **#674 bore that out and parted the two**: its attach step re-attaches through the same write, so `Former PO Item` is still written (`lib/retroactiveRequest.server.js:attachRetroactiveItems`) and read by no screen, `resolveOriginalPOItem` having gone with `lib/overage.js`; `Overage PR` is read and written by nothing and goes by hand after the deploy (`data-model.md`).
  - **THE FIELD AND THE FUNCTION MEAN DIFFERENT THINGS, and the premise that keeps them interchangeable is on the field's own description.** `Former PO Item` is the IMMEDIATELY PREVIOUS value; `resolveOriginalPOItem` is the FIRST. A row moved twice (A -> B -> C) would part them. Unreachable under #167, and moot since #674 took the function: an overage PO Item's `Qty` equals the excess exactly, so no further excess can arise on it, and a `Delivery Items` row's `Qty` is fixed at creation, so the same row cannot become an over-delivery row a second time. If either changes, the field is the one that stays correct.
- **`Over Delivered` is its own row rather than a swollen last row** (the field was `Over Delivery` until #181 — a noun where a checkbox takes a participle; see "A checkbox takes a participle" under the naming rules), so the flagged quantity IS the excess with no arithmetic, and every unflagged row stays a within-order fact — the property #20 filters on.

### Deliveries waiting for an invoice (#216)

**#640 changed what puts a delivery here and nothing else**: whether it is invoiced comes from the ordered items' `Invoiced Qty` filling their deliveries oldest first, not from invoices naming it. The strip's shape, order and words below stand.

A strip above `/invoices` listing deliveries nobody has invoiced for, longest wait
first. The second of three built to the shape #176 set — #217 is the third.

- **`?unbilled=1` IS GONE FROM `/deliveries`, AND THAT IS THE POINT RATHER THAN A
  SIDE EFFECT.** It was the vendor-chasing worklist wearing a checkbox on a page
  whose other job is a chronological log, and the two pull opposite ways: a log
  reads newest first and its empty state means nothing delivered, a chasing list
  reads oldest first and its empty state means there is nothing left to do.
  Nobody visits a query parameter on a schedule. What died with it: the checkbox,
  its URL sync, and `invoicingKey` on the row — the column renders from
  `invoicingChip` and the key had no other reader. What did NOT die is the rule:
  `isNotFullyInvoiced` and `sortLongestWaitingFirst` stay in
  `lib/deliveryStatus.js` and the strip calls them, so the predicate has one
  implementation and simply changed caller.
- **THE RULE WAS ALREADY WRITTEN, WHICH IS THE FIRST THING #176's PATTERN DID NOT
  TRANSFER.** That issue wrote `selectPRsAwaitingPO` fresh into the host screen's
  view module. Doing the same here would have been a second implementation of a
  predicate that already existed and was already pinned offline. **And the
  predicate's SHAPE differs too**: #176's is a status set intersected with an
  empty reverse-link, where this one is a per-ordered-item quantity comparison —
  #210 changed it from an existence test to `invoiced >= arrived`, so "waiting" now
  means *this* delivery is uninvoiced rather than *its order* is.
- **ONE VOICE, NOT TWO, AND THAT IS THE SECOND THING THAT DID NOT TRANSFER.**
  #176 needed two because it offered an action only an Admin could take. This
  strip offers no action at all, so there is nothing for a voice to split over.
  **The copy names no control either**, which is a live constraint rather than a
  style choice: `/invoices` has a `New invoice` button that only an Admin sees,
  and the strip renders for every viewer who can reach a delivery — measured,
  `scoped-fixture@` sees the strip and zero `New invoice` links. The offline check
  asserts the copy contains no such word, because the day it does is the day two
  voices are needed again.
- **NO ACTION LINK, AND NO PREFILL.** A `Record invoice` control per row would be
  a second thing going where the button already at the top of the page goes — one
  fact rendered twice on one screen, which is the reason #166 took the
  `beyond order` tag off this very list. Prefilling `/invoices/new` from the
  delivery was weighed and rejected on three measurements, all recorded in
  `app/invoices/AwaitingInvoiceStrip.js`'s header: #92's detect-po reads vendor
  and order off the invoice PDF and nothing says which source wins when they
  disagree; the form's PO list is the OPEN ones (#57), so a closed order would be
  filtered out of its own prefill; and **9 of the 13 waiting deliveries span one
  purchase order while 4 span two**, because `planDelivery` matches per material.
  Narrowing the item picker to what was delivered would be worse still — an invoice can
  legitimately charge for what the delivery did not bring, which is exactly what
  #210's mismatch marker catches, so the restriction would make the real case
  unenterable.
- **THE STRIP'S ROWS ARE GATED BY THE DELIVERY RULE, NOT THE PAGE'S.** This is the
  finding #176 could not surface, because there the strip and the table were both
  `canViewPR`. Here the table is invoices under `getVisibleInvoiceIds` and the
  strip is deliveries under `canAccessJobDeliveries`, and the two admit different
  people: an employee can reach an invoice through an order they raised without
  being assigned to that job. Measured on one load: `scoped-fixture@` sees 13
  strip rows and 13 table rows where `soo@` sees the same 13 strip rows and 15
  table rows. **A strip uses its own rows' rule.**
- **ORDERED BY `Received Date` ASCENDING**, which `sortLongestWaitingFirst`
  already did for the filter this replaces. The row shows the date AND a day
  count, because the question a chasing list answers is how long, and making a
  reader subtract defeats scanning. `daysWaiting` takes `today` as a parameter so
  the offline tier pins every boundary without a clock, and its header records the
  two properties that are worth knowing rather than fixing: the count is the
  SERVER's day, and `Received Date` is calendar-only so it moves at midnight
  rather than at the hour material was delivered. The date beside it is what a doubting
  reader checks against.
- **`getDeliveryInvoicing` RETURNS THE DELIVERY ITEM ROWS IT READ NOW**, and that
  removed a duplicate that had been standing on `/deliveries` unseen. That page
  fetched the same level itself to summarize what was delivered and then called this
  function, which fetched it again — invisible because the page carried no
  `withOpsLabel`. **Measured: `/deliveries` 8 operations with a
  `Delivery Items ×2` repeat before, 7 with none after.** A function that reads
  something and does not hand it back forces its caller to read it again.
- **BOTH SCREENS ARE LABELED NOW**, which is what made the line above a
  measurement rather than a claim. #224 is the sweep across every other unlabeled
  screen; labeling the two this issue changes is what lets it show a before and an
  after at all. `/invoices` measured 6 operations before and 11 after — the strip
  costs five, none of them per row. **Four of the repeats in that 11 are two
  reconciliation walks touching the same tables with different id sets**
  (`getInvoiceDeliveryStatus` for the invoices, `getDeliveryInvoicing` for the
  deliveries), which is not a re-read of the same records and is not what #193
  removes; merging the two walks would be its own change.
- **THE EMPTY STATE RENDERS NOTHING**, #176's rule and #216's issue body
  independently. It could not be produced by having nothing to chase — most of this
  base's deliveries are waiting and this repo does not delete records — so it
  was observed with `authz-fixture@`, which is assigned to no job and therefore
  reaches no delivery at all. That is a different route to the same render: the
  component's guard is `rows.length === 0` either way, but "nothing waiting" is
  covered by the offline check rather than by that browser run.

### Reading which invoice carries an excess (#219)

**Superseded three times**: #265 retired the tiers, #640 retired the pairing the remaining preference read — the quotation's invoice was then preferred by the oldest-first fill past the ordered quantity (see the head of this file) — and #674 retired the request that preferred one: a retroactive request is raised from the invoice whose invoice item that same fill leaves past its order.

`selectOverageInvoice` sorted every `Invoice Items` row on the over-delivered
ordered item and took the oldest, so an order filled by two deliveries could
attach the wrong vendor invoice to a correction — and since the quotation, its
code and its unit price all come off that invoice, the document that goes out
would be wrong rather than merely uncertain. #210 stored the pairing, so the
candidates narrow to the invoices describing the delivery the excess delivered against.

- **THE HYPOTHESIS THAT OPENED THIS WAS HALF RIGHT, AND MEASURING IT IS WHAT
  CHOSE THE RULE.** The observation was that every over-delivery on the base
  reads `Awaiting invoice` while only some can raise a correction, and the
  proposed cause was that the eligibility was being granted by ANOTHER
  delivery's invoice — the two judgments looking at different levels, one
  delivery-scoped and one PO-Item-scoped. **The level claim is right and the
  mechanism is not.** Measured over every over-delivery row on the base by
  calling `getDeliveryInvoicing` and `getOverageContext` as the screens call
  them: the eligible ones all quoted an invoice that names **no delivery at
  all**, and **none quoted another delivery's invoice**. The wrong-delivery pick is
  reachable in code and unreachable on this base — no ordered item under an
  over-delivery row carries two invoices, and the few invoices that do name a
  delivery touch none of those ordered items. So
  `spansInvoices` and the `inferred` marker had never fired here either.
- **WHICH IS WHY THE NARROWING IS TIERED RATHER THAN ABSOLUTE.** Taking the
  issue body literally — candidates are the invoices naming this delivery, full
  stop — was measured first: **eligibility went to 0**, because pairing is
  optional and few of this base's invoices carry one. That is
  not a data artifact to wait out. #210's own reasoning is that an invoice
  naming no delivery is the ORDINARY state, since the vendor emails the invoice at
  delivery, so a strict rule makes a site-work affordance wait on office work
  that has not happened. **An empty pairing is the absence of evidence, not
  evidence of a wrong delivery.** So: an invoice naming another delivery is never a
  candidate, an invoice naming this one always is, invoices naming none are the
  fallback, and the tiers are never mixed — a recorded pairing must not lose to
  an unrecorded one under an ordering. Measured after: the same 2 rows stay
  eligible, 0 pick another delivery's invoice, and both now carry the marker they
  did not before.
- **THE FALLBACK TIER CHOOSES BETWEEN NOTHING, WHICH IS WHERE THE TWO TIERS PART
  COMPANY.** The first version of this reused the oldest-first ordering in both,
  and that was wrong in a way worth writing down. In the PAIRED tier the ordering
  is a **tie-break over narrow ignorance**: both candidates are recorded as
  describing this delivery, so the only open question is which of the two the
  excess sits in, the marker says so, and the worst case is a coin landing the
  other way between two documents that both belong here. In the FALLBACK tier
  nothing records that either invoice describes this delivery, so an ordering is not
  a tie-break but a **choice with nothing behind it** — decided in practice by a
  human-entered, backdatable `Issue Date` (#164's property) — and what comes out
  of the choice is the file, the vendor code and the unit price on a purchase
  order that goes to a vendor. So **two or more unpaired candidates are refused**
  (`several-unpaired-bills`). That is `spans-invoices`'s own posture: one refuses
  because a request takes one quotation, this one because nothing records which
  quotation it would be.
  - **Exactly one unpaired candidate still proceeds**, since there is nothing to
    choose between and no arbitrariness to hide, and the marker says nobody has
    placed that invoice on this delivery. **No ordering is applied in that tier at
    all** — the count decides — and `offline/overage.mjs` asserts the ordering is
    called from exactly one tier, because the difference is invisible at one
    candidate and symmetry between the two is what a later tidy-up would restore.
  - Measured: **not reachable on this base.** Both eligible rows have exactly one
    unpaired candidate, so the refusal changes no verdict here and #217's strip
    keeps its shape. What stays open in that tier is the single unpaired invoice
    turning out to belong to another delivery — narrowed to the same order,
    material and vendor, and ANNOUNCED, which is the marker's own job and #166's
    rule that a fact is stated and the verdict left to a person.
- **THE MARKER COMES OFF WHEN THE PAIRING ANSWERS, WHICH IS THE QUESTION THE
  ISSUE ASKED.** One invoice naming this delivery is a lookup, not a guess, so
  there is nothing to qualify. The fallback tier stays inferred **at its one
  candidate**, because that invoice is only the one nobody happened to pair — and
  at two it does not infer, it refuses, per the bullet above. So one premise
  became two (`OVERAGE_INFERRED`), and they are keys rather
  than a boolean for the reason `OVERAGE_BLOCKED` already gives — a reworded
  message fails nothing. Both sentences share one message key, since they are
  two readings of one qualifier rather than two qualifiers, the arrangement
  `noLongerOverDelivered` already uses.
- **THE `spans-invoices` REFUSAL SPLIT IN TWO BECAUSE IT WAS FALSE FOR HALF ITS
  CASES.** It said "so it spans more than one invoice" whenever the excess
  exceeded the oldest invoice — including when the ordered item carried exactly one
  invoice, where nothing spans anything. That was reachable before this issue and
  is a lie about the data, not a wording preference. Now: more than one
  candidate on this delivery keeps `spans-invoices` and its quotation argument
  (one request takes one quotation); a single candidate says the excess is
  larger than what this delivery's invoice charges. **Two more refusals join them**,
  and every one of the three new ones exists because a message that already
  existed would have been false in its place: `other-delivery-only`, where invoices
  exist and every one names a different delivery, since `no-invoice` would have
  said nothing charges the ordered item; and `several-unpaired-bills` per the tier
  bullet above. Both name an action the reader can actually take, because
  attaching the pairing is this delivery's own Edit page (#210 opened that path to
  the same Job scope). Neither promises the correction then becomes available —
  the newly named invoice still has to carry a file and cover the excess.
- **THE ORDERING MOVED AND DID NOT STAY EXPORTED, WHICH RETIRES #182'S
  EXCEPTION RATHER THAN RELOCATING IT.** `sortInvoicesOldestFirst` and
  `INFERRED_PREMISE` were #166's, kept in `lib/deliveryStatus.js` after #210
  deleted the only reader there, and pinned offline so a dead-export sweep could
  not take them. The ordering is needed still — one delivery can carry two invoices
  for one ordered item — so it lives in `lib/overage.js` beside its one caller
  and is **private**, and its whole reasoning (the backdatable `Issue Date`, the
  `Invoice ID` tie-break, the undated invoice sorting last) moved with it. The
  premise constant is simply gone: a constant exists to keep two things in step
  and #210 removed the second thing. `offline/delivery-status.mjs` now asserts
  the absence, with an anti-vacuity that its sort matcher still sees
  `sortLongestWaitingFirst`.
- **THE CALLER OBLIGATION IS THE HAZARD HERE, AND THE FIRST CHECK FOR IT HAD A
  HOLE.** A `selectOverageInvoice` call that forgets the delivery does not throw —
  it falls to the fallback tier, which is the honest answer for a row naming no
  delivery and the WRONG one for a forgetful caller. It cannot refuse on a null
  instead, because null is a legitimate value. So the pin is an AST assertion
  that every call site passes `deliveryRecordId` — and the first version asserted
  it only of `selectOverageInvoice` calls, which a mutation then passed: the apply
  path hands the delivery to `splitInvoiceItemForOverage` first, whose own
  shorthand property survives the outer call dropping it. Both names are
  asserted now, and the mutation fails as it should. **The apply step matters
  most of the three call sites** — it splits the invoice item, so picking a
  different invoice from the one the preview quoted would move a quantity the
  request never mentioned.
- **THE NARROWING COSTS NO QUERY.** `invoicesByOrderedItem` already reads the
  invoices for their `Issue Date` and their file, so which delivery each names
  comes off records it holds; the row's own delivery is on the `Delivery Items`
  row every caller already has. Flattened through
  `lib/deliveryInvoicePairing.js:linkedDelivery` rather than indexed a second time,
  so #210's single-record rule keeps one home — asserted offline.
- **Not in this issue:** the pairing itself is still set by hand from the
  delivery side, and nothing here writes it; a correction whose draft quantity is
  edited after the fact is still #206's unreachable second shape; and what a
  fully unpaired base should do about the fallback tier's residual is a question
  for whoever measures pairing coverage once the app is in use.

### Over-deliveries with no correction (#217)

**Retired by #674**, with the strip, `createOverageDraftAction` and `OverageButton`. What waits above `/prs` now is an invoice charging beyond an order (`getInvoicesAwaitingRequest`), and a delivery raises nothing. This section is #217's record.

A strip above `/prs` listing every over-delivered `Delivery Items` row that no
live correction covers, longest wait first, each row raising the correction
itself. The third of three strips built to the shape #176 set, and the one that
settles what those three actually share.

- **IT IS ON `/prs`, AND WHO CAN ACT IS WHY — the mirror of #176's argument.**
  That issue put its strip on `/pos` because `generatePOAction` is
  `withAdminAction` and the office works from that screen. This action is
  `requireUser` plus the delivery's own job scope, and a correction IS a purchase
  request raised by the site staff who record deliveries, so it belongs where they
  work. The two strips together are the symmetry #176's commit message predicted.
- **THE ACTION IS ON THE ROW BECAUSE THAT IS WHAT THE ACTION TAKES.**
  `createOverageDraftAction` takes one `Delivery Items` record id, and one purchase
  order can carry several ordered items each with its own excess, so neither the
  order nor the delivery is a unit that can raise anything. Same test as #176 (its
  retry takes one PR, so its row is a PR) and as #216 (nothing there takes a
  delivery, so it has no action at all). **Where the action attaches is decided by
  the action's own argument, not by the strip's layout.**
- **AND IT IS `OverageButton`, THE DELIVERY DETAIL'S OWN COMPONENT, UNCHANGED.**
  One action, one preview: the modal names the invoice, the unit price and the file
  the quotation is taken from, and a bare button on a list would create a request
  without the reader ever seeing them. A second implementation would also be a
  second place for the inferred marker to explain itself differently, which is what
  #166 needed an assertion to prevent — so `inferredLabel` moved into
  `lib/overage.js` and both screens call it.
- **ONE VOICE, AND THE CONDITION IS NARROWER THAN #216 LEFT IT.** That issue's rule
  was "two voices when the strip carries an action". This strip carries one and
  still needs a single voice, because everyone who can see a row can press its
  button: the rows are gated by `canAccessJobDeliveries` and the action
  re-authorizes on exactly that. So the real condition is **"can some readers not
  take it"** — #176's action was Admin-only, which is what forced its second voice.
  The copy may therefore name the control, which #216's was barred from doing.
- **THE SELECTION RULE WAS HALF-WRITTEN ALREADY, WHICH IS #216's LESSON APPLIED.**
  `awaitsOverageRequest` is `overDelivered` and `overagePRState === "none"` — the
  complement of two refusals `overageEligibility` already returns
  (`notOverDelivered`, `alreadyRaised`). So it is a composition in
  `lib/overage.js` beside them rather than a fresh predicate in the screen's view
  module, which is what #176 did and what #216 said not to repeat. It inherits both
  reopening clauses for free: a withdrawn correction and a withdrawn overage order
  both put the row back on the list with no write anywhere.
- **A BLOCKED ROW IS LISTED WITH A CHIP, NOT ITS SENTENCE, AND NOT IN A SECOND
  LIST.** The issue asks for ineligible excesses to appear with their reason, and
  the shortest refusal runs to 130 characters — not a row at 832px. So
  `OVERAGE_COPY.strip.reason` is a chip per refusal, which is
  `STATUS_COPY.column`'s density argument applied a second time; the sentences stay
  on the delivery detail, where there is room. One list rather than two, because
  the reader's question is "what still needs correcting" and splitting would make
  them scan twice for one answer. The offline check asserts a chip for every
  refusal the strip can show **and none for the two the selection excludes**, over
  the whole key set rather than a list written twice.
- **ORDERED BY `Received Date` ASCENDING, AND UNLIKE #176 A REAL DATE EXISTS.**
  That issue had no approval instant and approximated with `PR ID`; this row's
  parent delivery carries both `Received Date` and `Created At`, measured present on
  all six of this base's rows. `sortLongestWaitingFirst` is reused unchanged, so the
  same delivery sits in the same position on `/deliveries`, on #216's strip and on
  this one. `Created At` — when the excess was RECORDED rather than when it landed —
  was the alternative and the two orderings differ on this base; the delivery date
  wins because the excess is a fact about the delivery.
  - **Two rows of one delivery would tie on both dates**, since a `Delivery Items`
    row carries no date of its own and one delivery can exceed two ordered items. The
    rows are therefore fed in `Delivery Item ID` order and `Array#sort` is stable,
    which makes the ordering total without inventing a third key on a function
    #216 also calls. Not reachable on this base — six rows, six deliveries.
- **THE REDIRECT DID NOT NEED CHANGING, WHICH RETIRES #176's DEFERRAL.** That issue
  left `generatePOAction`'s redirect alone and said the decision was worth having
  all three strips in hand for. Now it is, and the rule that falls out is: **an
  action that CREATES redirects to what it created; an action that REPAIRS
  redirects to the record it repaired.** `createOverageDraftAction` goes to
  `/prs/new?draft=…`, the draft it just made, which is the next step for a reader
  who pressed it on the delivery detail and for one who pressed it here — and it
  stays on `/prs`'s own screen family. Neither action needs per-caller behavior, so
  neither gets any.
- **THE STRIP'S ROWS ARE GATED BY THE DELIVERY RULE, NOT THE PAGE'S — measured
  with the numbers #216 could only claim.** The table is purchase requests under
  `canViewPR`; these rows are deliveries under `canAccessJobDeliveries`. On one load
  each: `soo@` sees 6 strip rows and **53** table rows, `scoped-fixture@` sees the
  same 6 strip rows and **40**. The rules can diverge on the strip side too —
  `canViewPR` admits a requester, a signer and a correction recipient with no job
  assignment — but on this base they agree on all six rows, because every excess
  here is on the one job the non-Admin fixture is assigned to. The decisive reason
  to use the delivery rule is not the divergence: it is that the ACTION
  re-authorizes on it, so any other gate would render a button the action refuses.
- **THE WALK IS ONE READ FOR THE WHOLE PAGE, AND FINDING THAT COST 14 OPERATIONS
  MEASURED.** `getOverageContext` took one delivery's rows, so a strip calling it
  per delivery measured **38 operations** for this base's six rows against **19**
  called once — the per-row shape #193 exists to remove. Rows may span deliveries
  now (`deliveryIds` is a Map the caller supplies, since every caller already holds
  the deliveries and the human id is needed only for copy). Of the 19, **14 were the
  signer chain and none of the 14 was the data**: `getSignersByPR` re-`find()`s a
  request the function already holds to reach a reverse-link `recordToPR` already
  carries, and `getActiveUsers()` read the whole Users table once per request — six
  reads of one table in one render. Both collapse to one batched read each.
  - **So the rule that picks the signers is pure now** (`selectCopyableSigners` in
    `lib/overage.js`), shared by the batched read and the write path, which fetch
    differently and judge identically. It sorts by `Sequence Order` because the
    batched reader cannot: a read by record id returns the ids' order. A comment
    claimed `getSignersByPR` promises no order, which was false — it sorts and says
    so.
  - **`/prs` measured 8 operations before and 17 after**, with the label it already
    carried; the strip is 9 of those and none of the 9 scales with rows. A viewer
    with no assigned jobs pays **nothing at all** — the walk returns before its
    first query — measured as a 5-operation render for `authz-fixture@`. Two of the
    five repeats are `Purchase Requests` and `Users` read twice with different id
    sets, which is the same honest kind #216 recorded for `/invoices` rather than a
    re-read of the same records.
- **THE DELIVERY DETAIL'S ALREADY-COVERED MESSAGE NAMES A STAGE AND LINKS THE
  REQUEST.** It said "X already covers this excess." and stopped, which answers the
  wrong question: a reader who finds an excess covered is deciding whether to WAIT,
  and a draft nobody submitted, a request with its signers, and an order already
  generated are three different answers. `overageStageKey` picks the voice as a
  **copy-only refinement** of `overagePRState` — that function collapses `Draft` and
  `In Review` deliberately and keeps its deny-by-default posture, so an unrecognized
  status still reads as pending and takes the in-review voice, which tells the
  reader to wait rather than to go nudge a draft nobody submitted. A fourth
  stageless voice keeps #167's sentence for a caller that supplies none.
  - **The message arrives in parts (`prefix`, `prId`, `suffix`) so the id can be a
    link** without copy learning JSX: the delivery detail composes them, the Server
    Action keeps returning the flattened `text` as its refusal string, and the
    offline check asserts the two cannot drift. Only that one message carries a
    `prId`, asserted over every refusal, so a later message cannot become a link
    without someone deciding it should.
  - **Not observable on this base**, which carries no live correction at all: the
    stage voices and the link are covered offline only. Producing one would mean
    pressing the button and leaving a permanent request behind, which was weighed
    and declined.
- **`signersDropped: 0` WAS FORCED ON THE DELIVERY DETAIL AND IS NOT ANY MORE.**
  The override made the one message that reports a dropped signer unreachable on the
  only screen that shows the preview, while the walk paid to compute the count.
  Nothing visible changed on this base — the count is 0 on all six rows and
  `signersEmpty` is true only on rows whose refusal is the single message they show
  — so this is asserted offline rather than observed.
- **Not in this issue:** no shared strip component, deliberately; what the three
  strips share and what differed every time is in this issue's commit message, as
  the input to that decision. The pre-existing per-requester `getUserByRecordId`
  loop on `/prs` (4 of the page's 8 original operations, and 3 of its repeats) is
  untouched — it is #193's shape and predates this strip.

### Computing the pairing (#231)

**Retired by #640.** The computed pairing, its refusals, the tie-break and the arrival box are gone; this section is their record.

`Invoices."Delivery"` was only ever filled by hand. Both documents already name
ordered items, and one invoice sits inside one delivery, so an invoice charging only
ordered items a delivery brought is a candidate for it — computed at both entry
points, because either document can arrive first. `lib/deliveryInvoicePairing.js`
is the rule and its copy; `lib/deliveryInvoicePairing.server.js` grew the second
gated read.

- **THE SEARCH FOR A PRIOR DECISION CAME BACK EMPTY, AND THAT IS RECORDED
  BECAUSE THE NEAREST THING LOOKS LIKE ONE.** Nothing in this repository has
  weighed or rejected set containment as a way of FINDING the pairing —
  CLAUDE.md, every file under `docs/notes/`, every commit body, every issue body
  and comment, and the comments under `lib/` and `app/` were searched. #166's
  `CONTAINMENT_PREMISE` is the near miss: it says one invoice lies inside one
  delivery, and it was used to justify an oldest-first QUANTITY fill. It is a
  premise about scope, never a proposal to match on the sets. #219's "the pairing
  itself is still set by hand" is an acknowledgment rather than a rejection, and
  #216's three measurements rejected PREFILLING `/invoices/new` from a delivery,
  which is a different question again.
- **MEASURED BEFORE IT WAS BUILT, ON ONE READ OF THE BASE.** For each unpaired
  invoice, how many deliveries contain its ordered items: **0 for 6, exactly 1 for
  7, and 2 or more for none** (13 unpaired invoices, 2026-08-13). From the other
  end, over all 15 deliveries: 8, 7, 0. So the rule answers, and on this base it
  never has to refuse for ambiguity. The 6 zeroes are data rather than strictness
  — 2 are the hand-entered invoices whose rows name no ordered item at all, and 4
  charge orders nothing has delivered yet.
  - **The pool is unpaired invoices against ALL deliveries**, not against unpaired
    deliveries. The link is n:1, so a delivery already carrying one invoice can carry
    another; the issue body's "unpaired deliveries" would have dropped exactly the
    legitimate second invoice.
  - **The shape that would produce a 2 existed here** — `HYE-PO-260804-04-001`
    and `HYE-PO-260730-02-002` were each filled by two deliveries — so the zero
    was a fact about the invoices of the day rather than a property of the rule.
- **THE UNIT PRICE GATE CHANGES NOTHING ON THIS BASE, AND IS IN ANYWAY.** One
  invoice departs from an agreed price (`HYE-INV-260716-02`, 32.00 invoiced against
  33.89 ordered on `HYE-PO-260716-02-001`) and containment already excludes it,
  so the gate removes **no candidate pair at all**. It is `checkUnitPriceVariance`
  from `lib/variance.js` — the repo's existing comparison, absolute 0.01 — rather
  than a second tolerance. `Invoice Items.Variance Flag` was NOT reused as the
  test: it is set for a unit-price variance OR an over-invoiced quantity, and
  quantity must not reach this rule. Being unreachable on live data, the gate is
  asserted offline or nowhere.
- **QUANTITY IS NOT PART OF THE TEST.** A vendor invoicing 13 and shipping 10 is the
  discrepancy #210's mismatch marker exists to show, and matching on quantity
  would drop such an invoice from consideration so that no marker ever appeared.
  Measured: `HYE-INV-260804-07` invoiced 13 against a delivery of 10 and paired.
- **THE RIVAL CLAUSE, WHICH THE MEASUREMENT FOUND AND THE ISSUE BODY DID NOT
  HAVE.** Running the rule with this base's two hand-made pairings removed puts
  BOTH `HYE-INV-260804-05` and `HYE-INV-260804-04` on `HYE-DL-260804-06`: each
  sees exactly one candidate, so "several candidates, attach nothing" never fires
  — the ambiguity is on the other side of the relation. That is #166's scenario D,
  the case #210 exists to get right (one ordered item of 30, two invoices of 15, one
  delivery of 15), so the rule as stated would have quietly undone it. An invoice is
  therefore not a candidate when another invoice charging the same ordered item
  stands in its way. With it: 6 attach, 2 blocked, 7 have no candidate.
  - **A rival is not itself tested for containment**, and the wider rule is
    deliberate: testing it needs the rival's ordered items priced, and a price the
    module cannot answer for would then fail closed the wrong way — an unknown
    rival would stop blocking and the pairing would be made. Measured, both widths
    attach the same 6 and block the same pair, so the width costs nothing
    observable here.
  - **A `held &&` null guard was removed rather than kept.** It was left over from
    an earlier, narrower rival rule and could not change an answer under this one;
    the offline check that claimed to pin it was vacuous, and a mutation is what
    showed both.
- **THEN THE CLAUSE SPLIT IN TWO, BECAUSE AN INVOICE ALREADY ON THE DELIVERY IS NOT AN
  AMBIGUITY — IT IS AN OCCUPANT.** The first version treated "another invoice charges
  this ordered item" as one fact whether or not that invoice was already attached
  here, and the two are different. If 15 arrived and an attached invoice charges all
  15, a second invoice charging that ordered item is not the one we cannot tell apart:
  it cannot fit. So capacity is computed — what the delivery brought of an ordered
  item, less what the invoices already on it charge for that ordered item — and a
  candidate needing an ordered item with nothing left is refused as `no-room`.
  `shared-order` narrows to what it always meant: two invoices NOBODY has placed.
  - **IT IS NOT THE QUANTITY MATCH THIS RULE REFUSES TO MAKE, and the test is which
    two figures meet.** Matching on quantity asks whether THIS invoice's quantity
    equals what the delivery brought, which would drop the invoices #210's mismatch
    marker exists for. Capacity asks whether the delivery's room for that ordered
    item has been spoken for by SOMEBODY ELSE. So the comparison is `> 0` and never
    `>= invoiced`: 13 invoiced against 10 delivered with nothing attached leaves 10 of
    room and pairs, and 13 invoiced with 4 already claimed leaves 6 and still pairs.
    Pinned offline, and a mutation to `>= invoiced` fails three checks.
  - **IT IS ARITHMETIC, SO IT IS SILENT.** `no-room` is a refusal key that never
    becomes an outcome — there is nothing for a reader to resolve, and the state it
    produces is the ordinary unpaired one. Only `shared-order` speaks.
  - **THE MESSAGE COULD NOT HAVE STAYED TRUE OTHERWISE.** `shared-order` says
    nothing records which invoice this delivery answers; with one of the two already
    attached, something does. The split is what let that sentence keep meaning what
    it says, and the wording now names the condition — `nobody has attached`.
  - **MEASURED, AND IT MOVES NO PAIRING ON THIS BASE.** 6 attach under either
    rule. What changes is one message: `HYE-INV-260804-04` was being told the app
    could not choose and is now silent, because `HYE-DL-260804-06` brought 15 and
    `HYE-INV-260804-05` claims all 15 — room 0. The case #210 exists for is
    untouched: with both invoices unplaced the room is 15 and `shared-order` fires for
    both, exactly as before. **A pairing WOULD be added where an attached invoice
    claims only part of what was delivered**, which is unreachable here — both pairings
    on this base claim 100% of what was delivered.
  - **THE DATA WAS ALREADY IN HAND, in both directions.** `getDeliveriesForInvoice`
    already reads the delivery's `Delivery Items` for their ordered items, so their
    `Qty` is free; the invoice pool's `Invoice Items` were already read for the same
    reason, so their `Qty` is free too. The entry form takes the delivery's
    quantities from `planDelivery`'s own rows. **Zero additional operations**, and
    on the entry path capacity is always full — nothing can be attached to a
    delivery that does not exist yet.
- **AND THEN A THIRD TIME, FOR THE PAIR NOTHING TELLS APART.** What was left of
  `shared-order` still covered two invoices charging the same ordered item in the SAME
  quantity at the SAME price, and there the refusal has nothing to hand a reader:
  attaching either one leaves the delivery with the same room and gives either invoice
  the same #210 mismatch marker, so no figure this app computes comes out
  differently for the two choices. One is attached. **This is #166's own scenario D
  — an ordered item of 30, two invoices of 15, one delivery of 15 — which #210 and the
  first two versions of this rule all refused**, so it is a decision reversed rather
  than a case nobody had considered.
  - **WHICH ONE IS ARBITRARY, AND THE ORDER SAYS SO.** `Invoice ID`, because it is
    on the option already and any total order would do. Deliberately NOT #166's
    oldest-invoice-first: that ordering asserts the earlier invoice has the better title,
    which is the assertion this case exists to say cannot be made.
  - **#219 IS NOT THE PRECEDENT IT LOOKS LIKE, and the citation was corrected on
    the way in.** Its tie-break sits in the tier where both candidates ALREADY name
    this delivery, so the pairing records what it is choosing between; in its own
    fallback tier — where neither is recorded, which is exactly this case — #219
    refuses too. What licenses attaching here is that the consequences are
    identical, not that somebody else broke a tie.
  - **A DIFFERENT QUANTITY IS OBSERVED, SO IT STILL REFUSES.** Invoices of 10 and 5
    against a delivery of 15 leave 5 or 10 of room depending on which is attached,
    and the marker moves with them. Narrowing THAT with a quantity test would be
    the forbidden comparison wearing a tie-break's clothes: `room >= invoiced` is the
    same comparison that would drop 13 invoiced against 10 delivered, and it would
    have the app perform the very inference the marker exists to make visible. The
    two cases differ in what they are about — a tie is two documents for ONE
    delivery, `several` is two physically different deliveries — and a wrong
    attachment of the second kind is not corrected by any later measurement.
  - **IT IS SAID OUT LOUD, BECAUSE THE TWO DOCUMENTS ARE NOT THE SAME DOCUMENT.**
    The rows match; the file and the vendor's own invoice code do not, and those
    are what a person reconciles against. So a tie-broken attachment carries a
    sentence naming what it was chosen over — a QUALIFIER (`PAIRING_COPY.tieBreak`)
    rather than an outcome, in the shape #166 gave its own marker: it composes with
    `matched` and `several-attached` instead of doubling them. The preview names
    both invoices, because the recorder is holding the packing list; the banner names
    neither, because it arrives as a flag on a query string.
  - **THE FOLD CAME BACK WITH IT, WHICH IS THE COST.** Two tied invoices are not
    disjoint, so a decision has to count against the room before the next invoice is
    judged, or a delivery of 15 takes both invoices of 15. `planPairings` folds each
    attachment into the pool as attached to this delivery again, and takes the pool
    in `Invoice ID` order rather than the caller's — among tied invoices the pass
    really does choose, so the choice must not be the caller's array order. The
    disjointness assertion left behind when the fold was removed is what would have
    caught its absence, and a mutation confirms it does.
  - **ROOM DECIDES HOW MANY, EXACTLY AS FOR ANY OTHER INVOICE.** Two tied invoices of 15
    against a delivery of 30 both attach and nothing is said, because nothing was
    passed over; against a delivery of 15 one attaches and the other is refused as
    `no-room`. So the tie-break is reported from what the pass LEFT unattached
    rather than from what it saw, which is the difference between a choice and a
    coincidence.
  - **Unreachable on this base**, for the same reason `shared-order` is: both pairs
    that share an ordered item have one invoice attached already, so capacity answers
    before a tie can be found. Asserted offline, with mutations covering the rival
    clause, the fold, the fold-without-deducting, the pool order, and each figure in
    the signature.
- **`price-departs` SPLIT OFF `price-unknown` IN THE SAME PASS, AND THE REASON IS A
  SENTENCE THAT IS NOT YET WRITTEN.** One key covered both "the invoiced price is not
  the agreed one" and "no price could be compared at all", and the second is not a
  departure — it is a caller handing over an incomplete map, which is a defect in
  this repo rather than something a vendor did. Both fail closed and both are
  silent, so nothing on a screen moves today; what the split protects is the
  sentence `price-departs` will need when there is somewhere to say one. **The new
  key is unreachable and that is not evidence of anything**: both callers build
  `agreedPrices` from the very ordered items they then test against, containment is
  decided first, and `PO Items."Unit Price"` is a frozen snapshot that is never
  blank.
- **ONE PREDICATE, TWO DIRECTIONS.** `pairingRefusal` decides one (invoice, delivery)
  pair and both entry points call it, so whether a pairing gets made cannot depend
  on which document was typed in first. **The ARITY differs and the judgment does
  not**: a delivery attaches every invoice its ordered items place on it, while a
  invoice attaches to at most one delivery, because the link is n:1 and says so.
  Every pair either direction makes passes the same predicate.
  - **THE ENTRY FORM'S INVOICE CONTROL IS GONE, AND THAT IS WHAT MADE THE ARITY A
    PROPERTY OF THE RULE RATHER THAN OF A WIDGET.** #210 put an invoice picker
    there on the premise that a packing list carries an invoice number; this app's
    plan never said so — only the PO number was ever described as printed on that
    document. While the computed answer preselected that one-value control, two
    candidate invoices meant two values in one field and NOTHING was attached, which
    left a shape that never converged: two invoices charging different ordered items
    from one delivery are each individually unambiguous, so no later invoice would
    ever fire direction 2 and the pair stayed for a person permanently. Removing
    the control removed the shape.
  - **The override went with it**, and its removal simplified the rule rather than
    narrowing it: `planPairings` lost `transcribed`, `createDeliveryAction` lost
    its `invoiceRecordId` field and its `checkInvoicePairing` guard, and every
    link the entry path writes is now computed. `LINK_COPY.field` lost `label` and
    `transcribed`, which that control was the only reader of.
  - **The manual path is untouched.** #210's edit page is the surface that is
    about the delivery RECORD rather than about the packing list, and it is
    already plural: it lists every attached invoice and offers the rest one at a
    time, which is where a computed pairing that is wrong gets corrected.
  - **Unreachable on this base:** no delivery holds two unpaired contained invoices,
    sharing an ordered item or not — 0 pairs either way, measured 2026-08-13. The
    precondition is here though, so it is one record away rather than
    hypothetical: several deliveries brought more than one ordered item, and
    `HYE-DL-260804-10` has one of its two invoiced by `HYE-INV-260804-08` and the
    other invoiced by nobody. One invoice for `HYE-PO-260804-14-001` produces it.
- **THE RIVAL POOL NEEDS NO UNSCOPED READ, and the derivation is load-bearing.** A
  rival shares an ordered item with a candidate, a candidate's ordered items all
  lie inside the delivery, a delivery sits on one Job, and `canViewPR` clause 4
  admits anyone assigned to it — so the scoped list `getInvoiceLinkCandidates`
  already returns IS the rival pool, and a refusal may name what it blocks on. The
  PR behind it cannot be a `Draft` either, since ordered items exist only after PO
  generation.
- **THE DELIVERY SIDE PREVIEWS; THE INVOICE SIDE REPORTS AFTERWARDS.** Both
  attach — only the moment of telling differs, and it differs because the delivery
  form already holds both halves of the comparison while the invoice form holds
  neither. Buying a preview there would mean reading the whole delivery axis on a
  screen where the answer is usually nothing: an invoice normally arrives before
  its material, and most unpaired invoices here have no candidate at all. So
  the delivery form states what the action is about to do, in `describePlan`'s
  posture, and the invoice's own page says it once on the way in from creation,
  from a KEY on the query string rather than a sentence.
  - **THE MESSAGE NAMES A CONTROL THE READER CAN REACH, and all three preview
    sentences stopped doing so when the invoice control was removed and they were
    not.** They sent a recorder to a checkbox that is no longer on the screen —
    #206's rule broken by a deletion rather than by a decision. They name the
    delivery's own page now, which is where the plural picker lives and the only
    place a computed pairing can be changed.
  - **The tie-break's second parameter is not the count this voice refuses to
    carry.** `paired` stays a key; `tied=1` is a bare flag beside it. The objection
    to sending a count was that a reader cannot act on two differently from three;
    this is a fact they act on by opening the delivery, and folding it into the
    outcome key would make one key report both what happened and how it was
    decided.
- **`none` SAYS NOTHING, ON EITHER SCREEN.** An unpaired invoice is this feature's
  ordinary state — what #216's strip lists and what `Awaiting delivery` says — so
  announcing it would report the normal case as an event. Unlike an allocation,
  where an unattached row belongs to no ordered item at all, nothing is lost by
  staying quiet. It is also why no parameter is sent for it.
- **THE INVOICE SIDE'S WRITE IS OUTSIDE THE ROLLBACK**, unlike #210's. There a
  recorder typed a number off the packing list and dropping it would discard what
  they said; nothing was said here, so a failure to work the answer out must not
  undo an invoice the office entered — `lib/materialsCache.js`'s posture, and
  #167's about not undoing the approval that produced it. What a failure leaves is
  an unpaired invoice.
- **THE RULE NEVER JUDGES A PAIRING THAT EXISTS**, and the one on the base it
  disagreed with was already marked. `HYE-INV-260804-03` was hand-paired to
  `HYE-DL-260804-05` and the rule computed no candidate for it, because it invoiced 7
  of `166-DEMO Tee` that the delivery did not bring. Measured: that invoice
  carries #210's mismatch marker, which fires on the same fact. A second signal
  would be one fact rendered twice — #166's reason for taking `beyond order` off
  `/invoices` — and it would invert #210's thesis that the pairing is a fact
  somebody knows rather than one the app guesses.
- **WHAT THE RULE CANNOT REACH, stated because it is the boundary rather than a
  bug:** an invoice charging for an item that did not arrive at all is never paired,
  so its mismatch never surfaces. The quantity axis survives (13 invoiced against 10
  delivered still pairs); the item axis does not.
- **COST, MEASURED.** `/deliveries/new` is **11 operations** for an Admin and 11
  for `scoped-fixture@`, the Invoice Items read this issue makes unconditional
  being one of them — it was fetched only for a non-privileged viewer before,
  because it existed to answer the row gate. The invoice side's pairing read is
  **1 operation when nothing has been delivered on the invoiced orders**, which is the
  ordinary case, and **7** when something has. Neither grows with row count.
  `/invoices/new` and `createInvoiceAction` are labeled here, which #193's own
  comment asked for by name; #224 remains the sweep.
  - **`createDeliveryAction` IS LABELED TOO, BECAUSE THIS ISSUE MADE IT READ
    SOMETHING IT DID NOT READ BEFORE.** It was a write path that read only what it
    was about to record; the computed pairing added `getInvoiceLinkCandidates` to
    it, and an unlabeled action has no before and after — which is the lesson #217
    took from labeling the signing chain and finding that 14 of its operations were
    not data. **The read it gained measures 3 operations for an Admin and 5 for a
    Job-scoped viewer**, all batched `list` calls that do not grow with row count;
    the two extra are `canViewPR`'s walk through `Purchase Orders` and `Purchase
    Requests`, which the office short-circuits. The ACTION'S TOTAL is not measured:
    the form required a packing list photo then (#700 made it optional) and the browser tooling cannot fill a
    file input, so reaching it means posting to the Server Action the way
    `verify-invoice-pairing-231.mjs` does, which is a second credentialed script
    and this issue did not write one.
- **THE INVOICE SIDE IS EXERCISED END TO END, THROUGH THE REAL ACTION.** The
  browser tooling cannot fill a file input, so the half of this feature that
  WRITES had no execution at all — and it is the half with a partial-failure mode,
  which is the worse one to leave to a pure check.
  `scripts/tests/verify-invoice-pairing-231.mjs` posts to `createInvoiceAction`
  the way a browser with no JavaScript does: React's `useActionState` renders
  `$ACTION_REF_n`, `$ACTION_n:0`, `$ACTION_n:1` and `$ACTION_KEY` into the form,
  and a multipart POST carrying those four plus the ordinary fields reaches
  `createInvoiceAction(null, formData)` through the whole pipeline — the guard, the
  creates, the variance pass, the pairing, the redirect. **Rebuilding the handler's
  steps in a script was rejected**: the ordering and the write's position outside
  the rollback are what needed executing, so a script that re-implemented them
  would have tested itself.
  - **The action id is read from the live page, not from a manifest.** Measured:
    `.next/server/server-reference-manifest.json` and the running dev server give
    different ids for the same export (`7f66b7ec…` against `7fe526d5…`), so the
    built one would have addressed nothing.
  - **Measured, on the target chosen to make the outcome unambiguous.**
    `HYE-DL-260804-09` brought one ordered item, nothing invoiced it and no other
    invoice charges it, so `matched` is the only outcome the rule can reach there. The
    run: the redirect carried `paired=matched`, `Invoices."Delivery"` named the
    delivery, and the delivery's own `Invoices` named the invoice.
  - **The residue check is about the DELIVERY, not about the fixture.** A stored
    link is the one thing this feature writes to a record it does not own, so
    "the invoice is deleted" and "the delivery is unchanged" are different claims.
    The run detaches through the production write first, then deletes, then re-reads
    the delivery: 0 invoices before, 0 after, 4 records deleted, no residue in any
    bucket, and the Blob object removed. 14 operations in the script itself.
  - **One `Auth Tokens` row is spent and left**, rather than deleted as tidying-up.
    It is single-use and reads `Used: true`, so it is inert.
- **Not in this issue:** an invoice edited after creation does not recompute its
  pairing; `several`, `shared-order` and the tie-break are all unreachable on this
  base and are asserted offline only — every ordered item here carrying two invoices
  has one of them attached, so capacity answers before ambiguity can; and the
  invoice side's three failure points are stated in
  `lib/deliveryInvoicePairing.js`'s header rather than exercised — all three leave
  the same state, an invoice naming no delivery, which is the ordinary one.
  - **A REFUSAL IS NEVER SAID ON A SCREEN THAT DID NOT COMPUTE IT, and that leaves
    two facts unsaid.** An invoice whose price departs from the agreed one, and an invoice
    charging an ordered item no delivery brought, are both simply unpaired
    wherever a reader meets them afterwards. Saying either on the invoice detail
    means that page running `planPairings`, which it does not: it is a new read on
    a screen #210 got down to 3 operations, plus new copy and a decision about
    where it renders — and `not-contained` mixes "not yet" with "never", which the
    key alone cannot separate. **The tie-break is the same shape**: it is spoken at
    the moment of telling and nowhere afterwards, because whether a pairing was
    tie-broken is not stored and recomputing it on a later render means reading the
    vendor's other invoices and their `Invoice Items`. All three are one piece of
    work, and it is bigger than this issue.

### Scoping the box to its invoice (#232)

**#640 replaced the box with a table** of every item's ordered, delivered-to-date and invoiced-to-date totals and this invoice's share; the scope argument below survives as the `to date` heads, and the rest is the record of the box.

The invoice detail's delivery section described the ORDERED ITEM while sitting on a
page about one invoice. `Billed` was the `Invoiced Qty` rollup across every invoice,
`Delivered` every delivery on the order, and the list under each box held every
delivery that had touched that ordered item. Redrawn so that every figure a box
carries is this invoice's, the delivery it matches is stated once, and the one thing
that stays the order's says so by name.

- **THE FRAME WAS HONEST UNTIL #210 AND THE MARKER IS WHAT SHOWED IT WAS NOT.** With
  no pairing stored, which delivery answered an invoice was unknowable, so the ordered
  item's context was the most that could truthfully be shown. #210 stored the pairing
  and hung `— attached to this invoice` on the existing frame without revisiting it —
  a marker that distinguishes one entry from the others in a list, on a screen where
  **all 9 boxes on this base that listed any delivery listed exactly one** (measured
  2026-08-14, #231). A marker with nothing to mark is the tell that the list it sat in
  was answering somebody else's question.
- **`HYE-INV-260804-04` WAS THE CASE, AND IT WAS FIXED RATHER THAN DESCRIBED.** Before:
  `Billed 30 EA` while the invoice charged 15, `HYE-DL-260804-06` listed although that
  was `HYE-INV-260804-05`'s delivery, and `Nothing delivered yet` under both. After:
  no figures, no delivery listed, no verdict, and `No delivery has been matched to
  this invoice yet.` once at the top. The box is its item name alone, that ordered
  item having nothing to report. Rendered as `soo@` and as `scoped-fixture@`.
- **THE DELIVERY MOVED OUT OF THE BOX BECAUSE THE LINK IS SINGLE.**
  `Invoices."Delivery"` holds one record, so naming it per box printed one document
  once per invoice item — the repetition #233 had just removed from the order's page,
  where an invoice header fact was rendered once per row it charged. What genuinely
  differs box to box is how much of that delivery answered THAT ordered item, and that
  is the `Delivered` figure. The marker retired with the move rather than moving: a
  document named directly under this invoice's own heading is this invoice's
  structurally, which is #166's own argument for putting the deliveries inside the
  boxes, applied one level up.
- **THE DELIVERY IS NAMED WITHOUT ITS ORDERED ITEMS.** It can carry charges this invoice
  has nothing to do with, so listing what it brought would show orders this invoice
  never charged. #233 recorded the mirror of this from the other side and found that
  only half of it transfers: naming the ordered items of THIS order on the order's own
  page is inside its frame by construction, while a document's own total is not.
- **WHERE THE NARROWING STOPS IS "WHAT AN INVOICE CAN BE THE SUBJECT OF".** `Billed` and
  `Delivered` have invoice-scoped answers and took them; `ordered` does not, there
  being no such thing as what one invoice ordered. The first pass kept it, moved onto
  `Against the order:` and rendered unconditionally, on the ground that it was then
  the box's only order-scoped statement and its label was load-bearing. **THE SECOND
  PASS TOOK IT OUT, AND BOTH HALVES OF THAT ARGUMENT FELL AT ONCE.** Once a box that
  agrees is silent there are no figures to anchor and no scope confusion to prevent —
  the line appears only when something exceeds, and when it appears it is the only
  thing there. And the `N ordered` term answered "how much of this ordered item was
  ordered", which `/pos/[poId]` answers in its `Qty` column, one click away and since
  #233 on a page that names this invoice. **The label was also false**: the figure it
  compares against is one `PO Items` row's `Qty`, never the order's total, so it reads
  `Against the ordered item:` per #227's rule.
- **NEITHER BEYOND-ORDER FACT WAS NARROWED, AND THE TWO REASONS DIFFER.**
  `invoicedBeyondOrder` has no honest per-invoice form: two invoices of 20 against an order
  of 30 leave every invoice reading clean while the order is over-billed by 10, so
  scoping it would delete the fact rather than rescope it — and it is the fact #167
  and #219 act on. `deliveredBeyondOrder` COULD be narrowed to the matched delivery for
  nothing, since the slices are already read, and must not be: the two terms share one
  line, and two scopes on one line is the defect this issue removes one level up.
- **`This bill:` WENT AND ITS PREDICATE WENT WITH IT.** The line existed only to
  caption a `Billed` that was the ordered item's; scoping that figure removes the
  premise, and `sharesOrderedItem` then had no caller. Deleted rather than left
  standing, with the absence pinned in `offline/delivery-status.mjs`. **What it said is
  not lost from the app**: "another invoice charges this ordered item" is the order's fact
  and #233 put it on the order's page. Its removal frees the name for
  `lib/deliveryInvoicePairing.js:chargesSameOrderedItem`, whose docstring explained the
  collision and is now a note about history rather than a distinction being drawn.
- **THE VERDICT IS WITHHELD WHERE NO DELIVERY IS MATCHED, WHICH IS A DISTINCTION #210
  CREATED.** "Nothing has been matched to this invoice" and "the matched delivery brought
  none of this ordered item" are different facts since the pairing was stored, and
  `Nothing delivered yet` asserted the second while only the first was known. The first
  has ONE answer for the whole invoice, so the section states it once and
  `describeInvoiceLine` returns a null verdict for a judged box; `hasDelivery` comes
  from the caller because a share with `delivered: 0` cannot tell the two apart. A
  `not-compared` box kept its verdict either way, being a fact about the invoice item
  rather than about any delivery — **#278 removed that box** with the invoice item behind
  it, so nothing speaks without a matched delivery now and the exception is gone. On
  `HYE-INV-260804-02` both shapes were once on one page: a judged box with no verdict
  beside a free-text box that had one.
- **AND A BOX THAT AGREES IS SILENT TOO, WHICH IS THE SAME ARGUMENT AT FULL STRENGTH.**
  The first pass left `Billed 15 · Delivered 15` and `All billed material delivered` on
  every box of a normal invoice — correct figures, correct verdict, and identical on
  every box, because under the one-delivery premise "everything invoiced was delivered"
  is a fact about the INVOICE. Stating it per item states one fact as many times as the
  invoice has items, which is the repetition #233 took off the order's page and #232
  took off this one, one level further down each time. So `all-delivered` has no copy
  branch at all — the judgment survives, `describeInvoiceLine` reads it to decide there
  is nothing to say — the figures line went entirely, and what remains on a normal box
  is the item name. **THE INVOICE LEVEL SAYS WHAT THE STATE IS, THE ITEM LEVEL POINTS
  AT AN EXCEPTION**, and that division is what the rest of this section follows from.
- **THE TWO SURVIVING VERDICTS ARE WORDED AS DISCREPANCIES, AND `yet` HAS ONE HOME.**
  Under the premise nothing further is coming: what an invoice charges either delivered against
  the delivery it matches or was never shipped, so a shortfall is an event to take up
  with the vendor rather than a stage on the way to complete. `Nothing delivered yet`
  therefore became `40 EA invoiced, none of it delivered by the matched delivery`, and
  `3 EA more invoiced than delivered` became `3 EA more invoiced than the matched delivery
  delivered`. Both take `MISMATCH_REASON` as their reference vocabulary, both name what
  they compare against, and both carry their figures — which reverses the old rule that
  a verdict states no quantity, since the figures line that rule pointed at is gone.
  The one honest `yet` on this screen is the section's own empty state, where the
  material may still arrive or the delivery may still be recorded.
- **THE DISCREPANCY IS THE CHIP'S THIRD VALUE, AND THE MARKER IS RETIRED ON BOTH
  INVOICE SCREENS.** The second pass put #166's marker beside the detail's chip, to
  close a real gap — the chip is shared so a row and the page it leads to cannot
  describe one invoice differently, and the marker beside it was not, so
  `HYE-INV-260804-03` was marked on `/invoices` and unqualified on its own page.
  Opening it showed the fix was too quiet: the cell read `Delivered` with a small `!`
  after it, so the normal word came first and the one that mattered was behind a
  hover. **This is money — a reader has to stop paying and call somebody — and the
  tone has to say so before the word `Delivered` does.** `Mismatch` is a chip value
  now, `summarizeInvoiceStatus` returns it as the key, and the `mismatch` BOOLEAN is
  gone with it: the key carries the distinction, so keeping both would be two
  representations of one fact — the same call that function already made on
  `anyArrived`. Every screen asks `summary.key === "mismatch"`.
- **IT DOES NOT REOPEN WHAT #210 CLOSED, and the test is stage against error.** That
  issue removed `partly-delivered` because it read as progress toward a whole while
  the fact it named was a vendor shipping less than it invoiced, which under the premise
  cannot be a middle. The argument bars a STAGE word. `Mismatch` is not on the way to
  anything, so the rule stands and goes on barring exactly what it was written to bar
  — asserted both ways in `offline/delivery-status.mjs`, which now requires the stage
  word to be absent from this axis and present on the PO axis.
- **AND THE MARKER'S OWN ARGUMENT TURNED OUT NOT TO HOLD HERE.** #166 made a
  discrepancy a marker because it composes with any chip value and would double a
  closed set. It composed with exactly ONE value: a mismatch needs a delivery matched,
  so it could only ever qualify `Delivered`. Two values became three, not four. The
  other half — that the marker's sentence is its tooltip and its accessible name at
  once — is what made the shape wrong rather than merely unnecessary, since a tooltip
  reaches neither touch nor a keyboard. `QualifierMarker` kept one caller, #167's
  inferred attribution, which is a guess; that is what a qualifier is for, and the
  component was named for its shape rather than either meaning, so it needed no rename.
  #674 retired that caller, and the component went with it.
- **ITS OWN TONE, NOT `partial`'s.** They would be the same amber, and on the delivery
  axis `partial` is `Partly invoiced` — a stage — so one color would mean a stage on
  one list and an error on the other, which is the property `DeliveryStatusMarks`
  exists to hold still. Red is what this page already gives a discrepancy between two
  figures (`⚠ Header Variance`), while amber there is the PROMPT that asks a person to
  look. So the chip states the discrepancy in red and the box below asks in amber —
  the split those two already had.
- **THE DETAIL SAYS IT IN A SENTENCE WITH SOMETHING TO DO, IN AN AMBER BOX SHAPED LIKE
  THE VARIANCE PROMPT.** `⚠ This invoice has variance flags — review before confirming
  payment.` sits further down the same page and is the same grade of fact: a person
  must look before money moves. So `STATUS_COPY.detail.mismatch` gets the same shape
  rather than a new kind of alarm, and a reader who has learned one has learned both.
  **It carries no figure**, which is the division of labor this issue settled: one
  invoice can be short on two ordered items carrying different Units, so a figure at
  invoice scope would be a sum of nothing or one of several. The entries below carry
  one each. **BELOW THE DELIVERY, NOT ABOVE IT** — the sentence says the invoice charges
  more than the delivery matched to it delivered, so the reader meets the subject
  first; and the section's first line stays the same line in all three states, which
  makes the box read as an addition rather than as a different layout. The check that
  used to assert there was NO detail-density twin now asserts the twin's contents,
  since the reason for its absence was that every box stated the shortfall itself.
- **NO BORDER ON AN ENTRY.** The border was drawn around `Ordered · Invoiced ·
  Delivered`, a share line, a verdict, an aside and a delivery list. With the inside
  emptied it framed a name, and a bordered box holding one word reads as a card that
  failed to load. A list is enough.
- **NO ITEM LIST AT ALL WITHOUT A MATCHED DELIVERY.** This section compares what an
  invoice charges against what one delivery brought; with nothing matched there is no
  second term, so an entry per invoice item was a list of names with no fact in any of
  them. The sentence above is the whole answer. It named `Not compared — no ordered
  item` as going with them, since it said why an invoice item was left out of a
  comparison that is not happening; that sentence is gone at every pairing (#278).
  **What this costs is one line, and it is a line the app still has.**
  `Against the ordered item: 3 EA more invoiced` used to render on an unmatched invoice
  — `HYE-INV-260804-07` was the case — and the second pass justified keeping it on the
  ground that the figure was visible on no other screen. **That was wrong**: #233 gave
  `/pos/[poId]` an `Invoiced` column with a red `(over)` mark, so
  `HYE-PO-260804-11` read `Qty 10` and `Invoiced 13 (over)`. Verified on that
  page rather than assumed. The invoicing excess is one click away, beside the quantity
  it exceeds, which is a better place for it than a delivery section on an invoice nothing
  has been matched to.
- **SO THE SECTION'S DENSITY FOLLOWS ITS STATE.** Matched to nothing: one sentence.
  Matched and covered: the delivery, then item names. Matched and short: the chip in
  red, the delivery, the amber box, then item names with the short ones carrying their
  figures. Three shapes for three states, and no state renders a row whose every cell
  would be the same as its neighbor's.
- **THE ENTRY'S PO LINK IS GONE ENTIRELY, WHICH MOVES #167's ARGUMENT TO #237.** The
  second pass kept it where the invoice spans more than one order; that is reversed.
  #167 put the link here because the items table dropped its `PO` column — a row an
  overage split produced spans two orders once folded, so the cell had no single value
  — and this section was the nearest place with one order per entry. It is the wrong
  place on two counts: which order an item was invoiced against is not a delivery fact,
  and it is not one a reader of THIS screen acts on, since nothing about whether to pay
  turns on it. **#237 TOOK THE QUESTION**, under `Purchase Orders` on the same page,
  answered only where the folded items do not all touch the same set of orders — which
  is where the ambiguity #167 was solving actually lives, and where the order's own
  page answers it from the other side since #233. **Recorded because the next reader's
  first instinct will be to restore the items table's `PO` column**: that column is
  still impossible for the reason #167 gave, and the answer is #237's list, not a cell.
  `poRecordId` left the reconciliation row with the link — #237 inherits nothing from
  that walk, reading `Invoice Items."PO"` off the items the page already holds.
- **`matched` IS #231's WORD AND IS NOT A NEW ONE.** `PAIRING_COPY`'s banner already
  says the delivery below was matched from the ordered items the invoice charges, so the
  empty state uses it rather than coining a second word for one fact — the drift #179
  exists to remove. The chip above it still reads `Awaiting delivery`, which is the
  invoice-level word #210 chose and is unchanged here.
- **`nothing-delivered` SURVIVED THE NARROWING, AND WHETHER IT IS REACHABLE IS TWO
  QUESTIONS.** Through the app's own pairing it is NOT: `fitRefusal`'s `notContained`
  requires the delivery to bring every ordered item the invoice charges, and
  `roomOnOrderedItem` refuses a pair with no room, so a computed pairing has
  `arrived > 0` on every judged ordered item. Through the data it plainly was —
  `HYE-INV-260804-03` invoiced `166-DEMO Elbow` 5 on `HYE-PO-260804-07` and
  `166-DEMO Tee` 7 on `HYE-PO-260804-08`, and the delivery matched to it,
  `HYE-DL-260804-05`, held one `Delivery Items` row: the Elbow. So the Tee's box
  reported `7 EA invoiced, none of it delivered by the matched delivery` while the
  Elbow's said nothing. That pairing predates the computed rule and `notContained` would refuse
  it today, which is precisely why the row is KEPT rather than repaired: it is the only
  way to see this branch on a screen. An invoice of 0 reaches it too, by the clamp. So the
  key stays, and the distinction between "unreachable in code" and "absent from this
  base" is written down rather than collapsed into one word.
- **THE READ THAT SHRANK AND THE READ THAT DID NOT, both measured.** Level 3 was every
  delivery that had touched the ordered items; it is the one the invoice matches, read
  off the invoice's own link. Level 2 still reads every slice on those ordered items,
  because `deliveredBeyondOrder` stays order-scoped and only the rows carry
  `Over Delivered`. Measured read-only on this base with the `_selectRecords` /
  `_findRecordById` instrument, before then after: `HYE-INV-260804-05` (matched)
  3 -> 3, `HYE-INV-260804-03` (matched, two ordered items) 3 -> 3, `HYE-INV-260804-04`
  (matched to nothing, ordered item touched by another invoice's delivery) **3 -> 2**,
  `HYE-INV-260804-02` (matched to nothing, ordered item with no deliveries) 1 -> 1,
  `HYE-INV-260727-03` (every invoice item free text) 0 -> 0. The saving lands only
  where level 3 had something to read, and **that one operation is what keeping the
  order-scoped fact costs** — narrowing it too would take an unmatched invoice to 1.
- **THE PAGE IS LABELED NOW (`/invoices/[invoiceId]`).** It was one of the last read
  surfaces without one, which is why the figures above are the WALK's rather than the
  page's: an unlabeled screen has no before and after, and #216's duplicate read on
  `/deliveries` stood invisible for exactly as long as that page carried no label.

### Naming the order behind an item (#237)

**Retired by #660**, with `lib/invoiceOrderBreakdown.js` and its check: the items table names an item's order on the item itself now — see "Entering an item as the vendor wrote it (#660)" at the foot. What follows is #237's record.

The invoice detail listed the orders it charges and never said which of them any one item
was invoiced against. The items table cannot hold the answer (#167) and the delivery
section is no longer a place for it (#232), so it hangs under `Purchase Orders`, and
only where the folded items disagree about which orders they touch. The rule, the
per-order quantity and the copy are `lib/invoiceOrderBreakdown.js`.

- **THE QUESTION LOST ITS HOME TWICE, AND THE SECOND TIME WAS THIS ISSUE'S CAUSE.**
  #167 dropped the `PO` column because a row an overage split produced spans two orders
  once folded — unrepresentable in one cell rather than merely awkward — and put the
  order on the delivery section's per-item boxes, which had exactly one each. #232 then
  emptied those boxes: which order an item was invoiced against is not a delivery fact,
  and it is not one a reader deciding whether to pay acts on. **The column is still
  impossible for #167's own reason**, which is the first instinct to head off here: the
  answer is a LIST under an order, not a cell beside an item.
- **THE UNIT OF JUDGMENT IS THE FOLDED ITEM, because that is the unit the reader sees.**
  The items table renders folded rows, so a rule stated over raw rows would turn the
  list on for an invoice whose table shows one item per order. `foldInvoiceItems` needed
  no change to supply it: its `rowIds` already state which raw rows are one item, and
  the new module joins them back to the invoice items the page holds. What the fold
  cannot supply is the order — its key is `Material` + unit price and excludes the
  order on purpose, which is the same fact that makes the column impossible.
- **THE SAME-SET TEST NEEDS NO CASE FOR A CORRECTIVE ORDER, WHICH IS THE POINT OF
  STATING IT AS A SET.** One order gives every item `{A}`; a correction that split every
  item gives every item `{A, B}`; both agree, so both are silent. An invoice carrying two
  orders because of a correction is the ordinary reason to carry two, and a list there
  would repeat one answer once per item — the repetition #233 took off the order's page
  and #232 took off this one. The list appears for `{A}` beside `{B}`, and for `{A, B}`
  beside `{A}`, which are the shapes where the reader genuinely cannot tell.
- **THE EXCLUSION KEYS ON `PO Item` AND NOT ON `PO`, AND KEYING IT ON THE ORDER LINK
  WOULD EXCLUDE NOTHING.** A free-text invoice item is not a row without an order —
  `createInvoiceAction` refuses an item with no `PO` (`app/invoices/new/actions.js`) and
  only `PO Item` is optional — so what it lacks is the ordered item. It names no order,
  is in no order's list, and **is out of the decision too**: one such row would otherwise
  make the sets differ and turn the list on for every invoice that has one. It was
  untestable in a browser because only hand-entered rows had no ordered item, and
  since #278 it is untestable because no row can: the read is a crash guard on a
  hand-emptied link now, not a rule about a kind of charge.
- **AN ORDER REACHED ONLY THROUGH SUCH A ROW KEEPS ITS ROW WITH NOTHING UNDER IT.** The
  section's own list is every item's `PO`, free-text ones included, and is untouched by
  this issue — so the order is listed, correctly, and the empty space under it is the
  answer rather than a gap. A `No order` bucket was the alternative and was rejected: it
  asserts a heading for something that is not an order.
- **A LINE CARRIES THE QUANTITY AND NO MONEY, WHICH IS #232's JUDGMENT ABOUT
  `Amount Due` ONE LEVEL DOWN.** Unit price is part of the fold key, so both products of
  a split share it by construction — a price per order would print one number twice in
  exactly the shape this list exists for — and the items table above already carries it
  once per folded row. A per-order amount would be a partial sum of this invoice's total
  sitting beside a purchase order, inviting the addition `poDocuments.js` refuses from
  the other side and #167's `invoiceCaveat` exists because of. **The quantity is the one
  fact the table above cannot hold**: its `Qty` is the folded total, and the split is
  what the reader came for.
- **ONE GRAMMAR WITH `/pos/[poId]`, AND THE PRICE'S ABSENCE IS PART OF IT RATHER THAN AN
  EXCEPTION TO IT.** #233 nests an invoice item under the invoice that made it; this nests an
  item under the order it was invoiced against — parent row for the document's identity
  and its own facts, child list at `pl-4` in smaller gray text for the pair facts. The
  line's syntax is `PO_DOCUMENTS_COPY.deliveries.brought`'s (`Item Size — qty UNIT`)
  rather than `invoices.charge`'s, so the price travels with whether the frame can see it
  elsewhere: on the order's page the invoiced price is the pair fact the order cares about
  and no items table is present, and here it is directly above.
- **THE ITEM NAME COMES FROM THE INVOICE ITEM, NOT FROM THE ORDERED ITEM, WHICH IS THE
  OPPOSITE SOURCE FROM `lib/poDocuments.js`.** Deliberate, and stated in the new module's
  header so nobody unifies them: the frame here is one invoice and the items table is
  directly above, so a name disagreeing with the row above it would be the defect; on the
  order's page the subject IS the `PO Items` row. It also costs nothing — the frozen
  copies are on records the page already holds.
- **THE SECTION STAYS ABOVE THE ITEMS TABLE.** These names therefore precede the table
  they mirror, which is the one thing to say for moving it; not moved, because the list
  appears only in the ambiguous case, its subject is the order rather than the items, and
  redrawing the page's section order is not what was asked for. Written down so the
  position reads as a decision rather than an accident.
- **NO NEW READ, and the reason is structural rather than measured.** Every fact the list
  needs is already on the page: an Invoice Item carries its own `PO`, `PO Item`, `Qty`,
  `Unit` and frozen names, the fold is already computed for the table, and the order
  records are the ones this section already renders. No credentialed function gained a
  call site, so the count cannot move.
- **`poById` WENT WITH THE SECTION IT SERVED.** #232 removed the per-entry PO link from
  the delivery section and left the lookup it fed standing, unread — eslint does not flag
  it under this config, and it sat in the middle of the block this issue rewrites. Deleted
  here rather than filed.
- **THE SILENT SIDE IS ON THE BASE NOW, MADE BY A SEED RATHER THAN BY HAND**
  (`scripts/demo/seed_order_breakdown_237.mjs`). Before it, the only two-order invoice
  here was `HYE-INV-260804-03`, where each item touches one order — so the LISTED half
  had been seen on a screen and the silent half had not, which is backwards: a
  correction is the overwhelmingly common reason a real invoice carries two orders.
  `HYE-INV-260817-01` was that case: `HYE-PO-260817-01` and `-02` both named, no
  item list under either. `HYE-INV-260817-02` was its pair on the listed side,
  `HYE-PO-260817-03` and `-04` with a line each.
- **AN ORDER WITH NO CHILD ROW IS NOT SEEDED, AND THAT IS A DECISION RATHER THAN A
  GAP.** It needs an invoice item with no `PO Item`, which the form could not make and
  which #278 made unwritable outright — free-text charges were built, dropped, and
  finally removed, so neither the state nor the path stands. A seed exists to put a reachable state in front of a
  person; seeding one the app cannot produce would assert the opposite. **The exclusion
  is still required defensively** and `offline/invoice-order-breakdown.mjs` is the only
  thing holding it, on both halves separately — such a row stays OUT OF THE JUDGMENT
  (read off an invoice that must stay silent) and lands UNDER NO ORDER (read off one
  that must stay listed) — each shown to fail under a mutant that keys the exclusion on
  `PO` rather than `PO Item`, which is the plausible mistake because a free-text row
  does carry an order link. One such row was seeded on `HYE-INV-260817-02` and then
  retired, its `Amount Due` corrected from 184 to 144 in the same pass; the order it
  charged, `HYE-PO-260817-05`, was left standing, an order having existed either way.
- **THE CORRECTION SEED GOES THROUGH THE REAL FLOW BECAUSE THE FOLD KEY IS WHAT MAKES
  THE CASE.** Two halves at different prices do not fold, and then each touches one
  order and the list turns ON — the exact inverse of the shape being seeded. Writing
  the end state by hand would be asserting the key; `splitInvoiceItemForOverage`
  carries `invoice.unitPrice` onto the half it creates and takes its name, size and unit
  from the corrective order's ordered item, whose `Material` #18's cache wrote in the
  same PO generation. Verified at the record level: both ordered items behind
  `HYE-INV-260817-01` linked Material `237-DEMO Elbow_2"_EA`, and both invoice items
  were at 12 — which is why one row of 13 appeared in the items table.
- **ONE CORRECTION IS ONE ORDERED ITEM, so the browsable case has ONE folded item
  touching both orders rather than several.** `createOverageDraft` took a single
  delivery row and raised a single-item request, until #674 retired it, so two split items would mean two
  corrections and two corrective orders — `{A1,A2}` beside `{A1,A3}`, which DIFFER and
  would turn the list on. The all-items-split-across-the-same-two variant is a shape
  the app cannot reach and is asserted only in `offline/invoice-order-breakdown.mjs`.
- **AN INVOICE ITEM COSTS ONE READ AND SO DOES A DISTINCT ORDER, AND NEITHER IS
  #237's.** What this issue adds is nothing: measured on the labeled route with the
  pre-#237 page restored from git and then re-applied, same session and same invoice,
  `HYE-INV-260817-02` read 11 ops both times with the same per-table breakdown both
  times, and `HYE-INV-260817-01` read 10 both times. **The per-item cost was stated the
  wrong way round when those numbers were first written down**, on the reasoning that
  the items arrive in one list read: they do not. `getLinkedRecords` is 1 + N — one
  `.find()` per child, said out loud in its own header — so `getItemsByInvoice` pays a
  find per invoice item, and the section pays one `getPOByRecordId` per distinct order.
  Retiring one invoice item that was also the only one naming its order took
  `HYE-INV-260817-02` from 11 to 9, with `Invoice Items` finds 3 -> 2 and
  `Purchase Orders` finds 3 -> 2: one each, exactly. What misled the first reading was
  `HYE-INV-260804-03` also totalling 11 on 2 items and 2 orders — two fewer finds there
  are spent on the delivery it matches, so two different sums landed on one number.

### Reading one material as one entry (#241)

**#640 kept the fold and reversed the silence**: every folded item has a row now, carrying figures rather than a verdict. What follows on the fold still holds; what it says about dropping an agreeing entry is the record.

The delivery section listed one entry per `Invoice Items` row while the items table
above it folded, so an invoice whose item an overage split divided showed one
material twice under the delivery and once in the table. Folded on the key
`lib/invoiceItemFold.js` already uses, with the shares added rather than re-derived,
and an entry that agrees no longer rendered at all. The rule is
`lib/invoiceDeliveryEntries.js`.

- **#237 REVEALED IT AND DID NOT MAKE IT.** When #232 redrew this section there was no
  split invoice on this base, so every screen it verified had unfolded items and this
  shape never appeared; #237's seed ran the correction flow for real and put
  `HYE-INV-260817-01` in front of a person, where the items table read one row of
  `237-DEMO Elbow 2"` at 13 EA and the section below listed that name twice. Recorded
  because the defect was two issues old by the time anything could see it, which is an
  argument for seeding the shape a rule is about rather than the shape that is handy.
- **THE FOLD IS FOR THE READER AND NEVER FOR THE JUDGMENT, WHICH IS WHY IT IS NOT IN
  THE WALK.** `getInvoiceReconciliation`'s per-row shares are also
  `summarizeInvoiceStatus`'s input, and that summary is the CHIP — shared with
  `/invoices`, where `getInvoiceDeliveryStatus` reads neither `Material` nor a unit
  price and so cannot fold without new queries. Folding inside the walk would either
  move the chip on one screen and not the other, or pay for the fold on a list that
  does not render one. So the walk is untouched but for the join key, the fold stays
  where the page already computes it, and the entries are a view rule with their own
  module — the shape #237 established, joining on the same `rowIds`.
- **A FOLDED ENTRY ADDS ITS MEMBERS' SHARES; IT DOES NOT RE-CLAMP.** `invoiceShareStatus`
  clamps what an invoice can be credited with at what that invoice invoiced, per ordered item,
  because a delivery may legitimately bring more of an ordered item than this invoice
  charges. Clamping once at the folded scope instead — sum the invoiced, sum what
  arrived, `min` — is the tidier-looking rule and is wrong twice: **a surplus on one
  ordered item would cancel a shortfall on another**, which is what the per-pair clamp
  exists to prevent; and **it would disagree with the chip**, which is computed off the
  unfolded shares, leaving the amber sentence standing above a list with nothing in it
  that points anywhere. `SPLIT_CROSSED` in `offline/invoice-delivery-entries.mjs` is
  that case — 10 invoiced against 8 delivered on one ordered item, 3 against 5 on the
  other — and the mutant is built and run there rather than described. It also needs a
  field the row does not carry: the clamp destroys its own input, so re-deriving would
  mean handing the raw delivery down, which is itself part of the answer.
- **THE TWO BEYOND-ORDER TERMS ARE THE EXCEPTION AND ADD OVER DISTINCT ORDERED ITEMS.**
  `invoicedBeyondOrder` and `deliveredBeyondOrder` belong to a `PO Items` row rather than to
  an invoice, so two invoice items reaching one ordered item carry the same figure and adding both
  would print one excess twice. The invoice form cannot make that shape — #91 excludes
  an ordered item a sibling invoice item already claimed — so the dedupe is defensive
  against hand-entered data and is pinned offline, the way #237's exclusion is.
- **THE SUBJECT AGREES IN NUMBER, WHICH IS #227's RULE AND NOT GRAMMAR TIDYING.** An
  entry folded across a correction covers two ordered items and its figures are sums
  over them, so `Against the ordered item:` would name one thing the sentence is not
  about — the same falsity #232 corrected when it retired `Against the order:`. The
  count is the caller's and defaults to one, so every unfolded entry, which is every
  entry on an invoice no correction touched, reads exactly as it did.
- **A SILENT ENTRY LOST ITS PLACE, AND THE FOLD IS WHAT DECIDED IT.** #232 kept a silent
  entry when the list was one per invoice item; folded, the list is the name column of
  the items table directly above — same count, same names, same order — which is the
  repetition #233 took off the order's page and #232 took off this one. This is the last
  cell of that division: **the invoice level says what the state is, the item level
  points at an exception**, and an entry with no exception has nothing to point at. What
  it costs is the per-material delivered quantity on a normal invoice, and that is
  recoverable rather than lost: under the one-delivery premise a `Delivered` chip means
  everything invoiced arrived, so the per-material delivered quantity IS the per-material
  invoiced quantity, which the items table carries. `This invoice has no lines.` went with
  it — an invoice with no items has no exceptions either. **Its second reason was that
  "the table above already says it is empty", and that half was never true — corrected
  on sight in #330.** An empty `tbody` under seven column heads with the totals footer
  still drawn says the opposite: it reads as an invoice charging for nothing. The
  decision stands on the first reason alone, which is enough — this section is about a
  delivery's exceptions and there are none. What #330 did was put the sentence where
  that half of the reason was pointing, in the items section itself, in this app's
  words rather than the barred ones.
- **THE NAME NOW COMES FROM THE INVOICE ITEM, WHICH REVERSES WHAT THE WALK DOES.** A row
  was labeled from the `PO Items` row it compares against; a folded entry can span two of
  those, so there is no single one to name — the fact that makes the items table's `PO`
  column impossible (#167). It takes the fold group's frozen copy instead, #237's source,
  so an entry and the row above it cannot disagree. On this base the two agree: both
  ordered items behind `HYE-INV-260817-01` and both invoice items read `237-DEMO Elbow`.
- **A CHARGE WITH NO ORDERED ITEM WAS UNAFFECTED, BY CONSTRUCTION RATHER THAN BY A CASE.**
  `foldKey` gives a row with no `Material` its own record id as a key, so it was a group
  of one; it carried no share and `describeInvoiceLine` spoke for it. One state was
  pinned only in the offline tier — a COVERED invoice carrying such a row, the chip
  reading `Delivered` and a single gray `Not compared — no ordered item` under it — and
  no invoice on this base ever both matched a delivery and held a free-text row, so it
  was never seen on a screen. **#278 removed that item, the entry, the gray tone and
  that fixture**, and applied the test this file states two bullets up: an unreachable
  state is removed rather than documented. `foldKey`'s fallback stays as a crash guard
  on a hand-emptied link.
- **A DIFFERENT KEY FROM #238's, ON PURPOSE.** That issue folds a delivery's own rows on
  `Material` + ORDER, because a folded row there must still name the order the correction
  acts on; this folds on `Material` + UNIT PRICE, because an invoice split across two orders
  is one vendor charge and the order is what the entry cannot name. Same question, two
  frames — do not unify the keys.
- **NO NEW READ, AND IT IS MEASURED RATHER THAN ASSERTED.** Both inputs are already
  computed for the items table, and no credentialed function gained a call site. On the
  labeled route, `HYE-INV-260817-01` read **10 ops before and 10 after**. #237's 10/11/13
  are not the comparison — they predate #249, which made `getLinkedRecords` batched — so
  the before figure was taken on this branch rather than read out of that note.
- **THE ENTRY WEARS ONE COLOR, NAME INCLUDED, AND #232's RULE HERE WAS THE OPPOSITE.**
  That issue colored the verdict alone and left the name black, on the ground that its
  first version colored everything and the color then distinguished nothing. **That
  ground was the list holding every invoice item**: coloring names there would have
  colored the silent ones too, so the color would have marked nothing. Dropping the
  silent entry emptied the premise in the same issue that noticed the symptom — with
  only exceptions listed, a colored name cannot reach a normal item and the color says
  exactly which one is the problem. Read on `HYE-INV-260804-03`, where a black name over
  an amber sentence left the color attached to nothing a reader could name; with several
  short items the two would alternate down the page. **The tone is the verdict's**, and
  it said `not-compared` is gray in both halves, an invoice item nothing was measured
  against being the absence of a problem rather than one. That entry and its gray are
  gone (#278), so the list carries one grade of thing.
  **An entry admitted by the order-scoped aside alone is `exception`**: it has no verdict
  to read a tone off, and something exceeding an ordered item is the whole reason it is
  in a list that holds nothing else. The aside stays uncolored, which is #232's
  distinction between a verdict and a fact about the ordered item and is untouched.
- **THE TONE COMES FROM `lib/deliveryStatus.js`, THE COLOR FROM THE PAGE**, which is the
  split `DeliveryStatusMarks` already states for the chips: "this is a discrepancy" is
  semantic and is decided where the sentence is authored, "which amber" is rendering.
  `ENTRY_TONE_CLASS` is in the page rather than in that component because these are text
  colors on a detail list and the chip map is a closed set of STATES with a background
  each — one map for both would tie a discrepancy in a sentence to the background of a
  chip meaning something else. **Half of #232's argument survives intact and is kept**:
  `describeInvoiceLine` returns named slots rather than a list precisely so a caller
  iterating one collection cannot color the aside, and that is still true — what moved
  is which tone, not whether the page can reach the aside with it.
- **THE GRAY ENTRY WAS NEVER SEEN ON A SCREEN AND IS NOW GONE (#278)**, for the same
  reason the state it belonged to was not: no invoice on this base both matched a
  delivery and carried an invoice item with no ordered item. `offline/invoice-delivery-entries.mjs`
  pinned it with an assertion that the two tones differ; what stands there now is that
  every entry on every fixture is an `exception`, which is the same claim with one
  value instead of two.

### Reading one material as one row (#238)

A delivery that brought more of one material than an order asked for is two
`Delivery Items` rows, and its own page showed them as two — the same name, the same
order, differing only in a tag and a quantity. Folded on the material and the order
together, with the excess stated as a figure rather than a tag. The rule is
`lib/deliveryAllocation.js:groupRowsByItemAndOrder`.

- **THE KEY IS THE MATERIAL AND THE ORDER, AND THE `Order` COLUMN IS WHY.** One
  delivery can fill two orders of one material, so a group folded on the material
  alone has no single value for that cell — the situation #167 met on the invoice's
  items table, where the `PO` column had to go instead. Here the column is what the
  table is for, so the order joins the key. Both halves are visible on one screen:
  `HYE-DL-260804-02` brought `165-DEMO Pipe 2"` 10 against `HYE-PO-260804-01` and
  10 + 5 against `-02`, so the last two fold and the first does not.
- **A DIFFERENT KEY FROM #241's, AND THE REASONS ARE OPPOSITE.** That issue folds an
  invoice's items on `Material` + UNIT PRICE and excludes the order deliberately,
  because an invoice item split across two orders is one vendor charge and the order is what
  the folded row cannot name. This folds on `Material` + ORDER, because a folded row
  here must still name the order the correction acts on. Same question — when does a
  screen read one material as one line — and the frame decides the answer. Do not
  unify the keys.
- **IT IS A THIRD GROUPING BESIDE `groupRowsByItem`, NOT A REPLACEMENT.** That
  function answers "what was delivered", for the headline and a list row that name no
  order, so an item spanning three orders is one line there and stays one. The two
  live side by side under the same header for the reason that header gives — the
  collapse is one place rather than one per screen — and the difference between them
  is the column the caller has to fill.
- **THE `Over-delivered` TAG WENT AND A FIGURE TOOK ITS PLACE.** Before the fold the
  flagged row WAS the excess, so a tag on it was exact; a folded row holds the within
  piece and the excess together, so the same tag would say the whole quantity was
  beyond the order. `15 EA (5 over)` says which part. `(over)` is this base's own word
  — `/pos/[poId]`'s `Delivered` column prints `13 (over)` for the same fact one frame
  up — and the quantity is what the fold adds to it. **The word does not leave the
  page**: the headline item keeps its tag and the banner still reads `Over-delivered —
  5 EA delivered beyond what HYE-PO-260804-02 ordered.`
- **THE COLOR IS ON THE EXCESS ALONE, WHICH IS #241's RULE AT ITS OTHER HALF.** There
  an entry was wholly an exception, so its name took the tone; here the row is partly
  one, and coloring the total would say the 10 delivered inside the order is a
  problem too. **AMBER FOR ONE DELIVERY'S CONTRIBUTION, RED FOR AN ORDERED ITEM BEING
  OVER, AND THAT IS NOT A DRIFT TO TIDY UP.** On the order's page the red figure says
  an ordered item is over-delivered — the order asked for 10 and holds 13 — which is
  the discrepancy that page prints beside `⚠ Header Variance`. Amber is one delivery's
  contribution, which on this page is every over-delivery word: the headline tag, the
  banner, and the correction box under it. Unifying them would make one color mean
  both "this order is over" and "this delivery brought some excess", which is the
  property `DeliveryStatusMarks` exists to hold still.
  - **THIS SAID "AMBER HERE, RED ON `/pos/[poId]`" UNTIL #266, AND THAT PHRASING WAS
    THE WEAKER READING OF ITS OWN ARGUMENT.** It located the distinction on the PAGE
    when the argument it makes is about SCOPE, and #266 put the amber mark on
    `/pos/[poId]` too — that page now carries both colors, on the two facts named
    above. Corrected rather than left, since the sentence would otherwise read as a
    claim about which color that page gives this mark.
- **THE JUDGMENT IS UNTOUCHED, AND `summarizeDelivery` IS THIS SCREEN'S CHIP.** #241
  kept the fold off the invoice chip because a list row and the page it leads to
  cannot describe one invoice differently; the same shape is here and is wider —
  `summarizeDelivery` and `groupRowsByItem` are read by `/deliveries`, by the awaiting
  strip on `/invoices` and by this page's own headline. The fold reaches none of them,
  and it reaches neither `Over Delivered` nor `describeDelivery`. It regroups rows for
  one table.
- **THE SILENT ROW KEEPS ITS PLACE, WHICH IS WHERE #241 DOES NOT TRANSFER.** That
  issue dropped an entry with nothing to say because its section compares an invoice
  against one delivery, and an item that agrees has nothing to contribute to a
  comparison. This table is not a comparison: it is the record of what this delivery
  brought and what it was allocated against, so a row with no excess is the subject
  rather than an absence of news. Dropping the quiet rows would empty the table on
  every ordinary delivery.
- **`overRowIds` HAS NO READER YET AND IS STILL A LIST.** The correction affordance
  #167 offers is not in this table — it is built from the raw rows and rendered per
  flagged row under the banner — so the fold owes it nothing today. The field exists
  for the move that puts the button on the row it corrects, and it is plural because a
  singular would be wrong: `recomputeOverDelivery` flags every row past the ordered
  quantity, so 6, 6, 6 against an order of 10 leaves a split remainder and a wholly
  flagged row, two flagged rows against one ordered item in one delivery. The offline
  check produces that state with the real function rather than asserting it. Today's
  base has at most one per pair; the code does not, and #182 should read this before
  treating an unread field as dead.
- **`HYE-DL-260817-01` IS THE REGRESSION CASE, NOT THE FIXTURE.** Its `-002` row looks
  like an excess and is not one any more: #237's seed ran the correction to the end,
  and `reattachDeliveryItemToPOItem` moves the row to the corrective order's ordered
  item and clears the flag in the same write. So the delivery holds two rows of one
  material against two orders, and they must NOT fold. Read after this change: two
  rows, `10 EA` and `3 EA`, no excess figure anywhere.
- **NO NEW READ.** The fold is a pure regrouping of rows the page already built, and
  no credentialed function gained a call site. Measured on the labeled route,
  `HYE-DL-260804-02` read **14 ops before and 14 after**.

### Naming the two variance kinds (#179)

An invoice carries two flags that both read `Variance` on screen and are not the
same kind of fact. `Invoices."Variance Flag"` compares the total the vendor wrote
against the sum of the items somebody typed in from the same page;
`Invoice Items."Variance Flag"` compares an item against what the order agreed. The
list said `⚠ Variance` for the first and the detail's items table said it for the
second. The words are `lib/variance.js:VARIANCE_COPY` now, beside the predicates that
set them. **#623 took the three-way match's names over the grammar below**:
`⚠ Price variance` and `⚠ Quantity variance` for the item, `⚠ Totals differ` for the
invoice, and the delivery chip's `Delivery variance` — see that issue's section.

- **`⚠ Order variance` AND `⚠ Check the total`, AND THE TWO GRAMMARS ARE THE
  DISTINCTION.** The charge one is a STATE — the vendor invoiced something other than
  what was settled, an external fact that stays true until somebody takes it up with
  them. The document one is an INSTRUCTION, because it is an internal arithmetic check
  and what it asks for is a second look; no other mark on these screens has that shape,
  which is what stops a reader taking it for a third state. **Neither names a
  direction, and that is measured rather than stylistic**: `checkHeaderVariance` and
  `checkUnitPriceVariance` both compare an absolute difference, so each fires when the
  figure is under as readily as over. `Over-billed` was the issue's first choice for
  the item one and would have been false half the time it appeared.
- **`Mismatch` WAS THE ISSUE'S FIRST CHOICE FOR THE OTHER ONE AND IS NOT AVAILABLE.**
  #232 made it a chip value on the delivery axis of these same two screens, so taking
  it here would put one word on two axes of one page — this issue's own defect, pointed
  the other way.
- **THE FORM'S SENTENCE IS UNTOUCHED, AND THE TENSE IS WHY.** `/invoices/new` already
  says `Vendor's Stated Total (…) doesn't match the calculated total (…) — double-check
  before submitting` (#57). Same verb family on purpose, different moment: the form
  addresses the person still typing the number, and `before submitting` has nothing to
  point at once the record is stored — where the reader may not be the person who
  entered it.
- **NO SENTENCE BESIDE THE CHARGE BADGE, and the stored data is the reason.**
  `createInvoiceAction` sets that flag on `unitPriceVariance || invoicedQty >
  poItem.qty` — a price that differs from the order's, or a quantity invoiced beyond what
  it asked — and the checkbox does not record which fired. Any explanation naming one
  cause would be false whenever the other did. The name carries what can be carried
  (what it was compared against), and the comparison itself is on the order's own page,
  which #233 gave an `Invoiced` column beside the ordered quantity and price.
- **THE AMBER PROMPT IS THE CHARGE KIND'S VOICE ALONE NOW, WHICH CLOSES A BACKLOG
  ITEM.** It fired on either flag and said `variance flags`, so a header variance
  printed the same fact twice on one page — the red box under the totals states it with
  both figures and sits outside the Payment gate, so nothing is lost by narrowing.
  Whether the amber should name the kind or drop what the red box already said was
  recorded as an open copy decision in `backlog.md`; that line is deleted and this is
  where it was settled. **The action changed for the same reason #211 created**: it
  said `review before confirming payment` to readers who cannot pay, and now asks for
  something anyone can do — check the item against the order, or take it up with the
  vendor — with payment as the deadline rather than the act, which is #232's grammar in
  the amber box further up the same page.
- **THE LIST'S BADGE AND ITS COLUMN ARE THE OFFICE'S NOW, AND #211's REASON FOR
  KEEPING THEM WAS A MISIDENTIFICATION.** That issue left the badge for every viewer on
  the ground that it was "invoiced-against-ordered … the reason an employee is on this
  page at all". It is not: the list badge reads `Invoices."Variance Flag"`, the header
  kind, which is an arithmetic check only an Admin can act on since only an Admin can
  edit an invoice. The kind an employee is here to catch has no mark in this list for
  anyone — it is on the invoice's own page, per item, next to the order it disagrees
  with. So the column goes with the payment state it shares a cell with, and an
  employee reads six columns.
  - **BOTH HALVES OF THAT CELL ARE OPEN AGAIN (#309), AND THE BADGE'S OWN REASON DID
    NOT SURVIVE THIS FILE.** Payment opening forced the decision rather than inviting
    it: the badge shares the cell, so the column cannot render for an employee with
    the badge still hidden unless a new privilege flag is introduced for it. Two
    things settled it against keeping one. **First, the same fact is already ungated
    one click away** — the red box under the invoice's totals, stating both figures,
    which the bullet above this one relies on when it narrows the amber prompt
    ("nothing is lost by narrowing"). #179 wanted one kind, one word, on the row a
    reader clicks and the page they land on, and its own gate is what broke that: a
    mark on the row and none on the page is #211's "hides a figure on one screen and
    shows it on another". **Second, "only an Admin can act on it" is not this app's
    test for who may READ a variance** — the item kind is open to every reader under
    the identical constraint, and #179 reworded the amber prompt precisely so that it
    asks for something anybody can do. The alternative cost a fourth inline copy of
    `President || isAdmin` in `app/`, or an extraction of that predicate, neither of
    which #309 authorizes.
- **THE BADGE STACKS UNDER THE PAYMENT WORD, WHICH IS WHAT A RE-CUT WOULD HAVE COST.**
  Measured at 832px before the change: the column is 176px, `Paid 2026-07-27` is 104px
  and `⚠ Variance` was 68px — the pair fitting exactly, which is what the dropped right
  padding bought. `⚠ Check the total` is 102px, so the pair needs 210px. Every other
  column is declared from its own widest content and has 8px or less to give, and
  `Invoice ID` has none, so finding 34px means re-cutting against today's data rather
  than the worst case #166 sized for — the first 17-character vendor name would wrap.
  Stacking costs a second line on an invoice that is both paid and flagged (47px
  against 30px) and nothing else. **The employee row's freed 11rem goes to Vendor**,
  which is #211's own move for the 6rem it freed; both rows still sum to exactly 52rem.
  Re-measured after: 832px, no horizontal scrollbar, every unflagged row one line.
  **#309 EMPTIED THE ARITHMETIC THAT FORCED THE STACK** by taking the date off the
  payment word — `Paid` beside `⚠ Check the total` fits on one line at 176px — and the
  stack is kept anyway, because the reason to unstack it would be to spend width, and
  the width is the design work's to decide. The measurement stands as the record of why
  the pair was ever stacked.
- **THE COPY LIVES WITH THE PREDICATES, AND `PO_DOCUMENTS_COPY` GAVE UP ITS TWO.**
  `lib/variance.js` owns the judgment, so it owns the words — the shape
  `deliveryStatus.js` and `deliveryAllocation.js` already have — and that gets them out
  of JSX, where `offline/line-vocabulary.mjs` cannot see them. The order page's two
  badge strings were a second home for words that are invoice facts, and a word with
  two homes is what this issue removes; `/pos/[poId]` reads the constant directly.
  **No client-bundle hazard**: `lib/variance.js` imports nothing at all, so the one
  Client Component that needs it (`EditInvoiceForm`) reaches no credentialed root —
  the #198 case, where `lib/airtableOps.js` could not be imported from
  `app/login/page.js`, does not arise. Asserted by `offline/client-import-safety.mjs`
  on every run.
- **THE CHECK PINS THE WORDS AND THE ABSENCE OF THE OLD ONES.** Two constants that
  differ, neither a prefix of the other, neither carrying `Mismatch` or a direction,
  the detail sentence leading with the badge's own label — and a scan of every file
  under `app/` for the retired strings, comments excluded, since a call site going back
  to a literal is how the two would drift apart again. `offline/po-documents.mjs` now
  asserts the two keys are GONE from that module rather than asserting their values.
- **NOT MEASURED, DELIBERATELY.** Nothing about this changes what is read: the copy is
  static, the one condition that narrowed (`hasItemVariance`) reads invoice items the
  page already holds, and no credentialed function gained or lost a call site.
- **Not in this issue:** the tolerance the form applies against the one the backend
  applies, which #254 owns — `lib/variance.js`'s three numbers are untouched here.

### One tolerance for the header comparison (#254)

`/invoices/new` warned when the vendor's stated total differed from the sum of what was
typed in, past a cent. The flag stored on the saved record needed five dollars or one
percent, whichever was larger. So an invoice could be warned about on the way in and
then carry no mark at all, which reads as the discrepancy having been resolved rather
than as the app having decided it was small enough to ignore. One rule decides it now,
`lib/variance.js:checkHeaderVariance`, and the figure is **half a cent**.

- **NEITHER NUMBER IN THE CODE HAD BEEN CHOSEN FOR THIS COMPARISON, which is what
  reframed the issue from picking a survivor to making a first choice.** #57's body says
  it outright — `No variance-tolerance decision (#17) needed here — these are
  data-entry-time sanity checks on what's being typed in` — and it took a cent as a
  floating-point epsilon. #17 did choose two shapes, but they were the header against the
  UNIT PRICE, two comparisons on different data; the form's check is nowhere in its
  comment. So a single comparison had acquired two thresholds because two issues each
  answered a question the other believed it was not being asked. Neither was inherited.
- **THE DERIVATION, WHICH IS WHERE THE FIVE DOLLARS DIED.** `Amount Due` is a total
  someone copied off the vendor's paper; `Calculated Total` is
  `SUM(Items Subtotal, Shipping Fee, Tariff, Sales Tax)` over figures copied off the same
  paper. Two transcriptions of one document are not measurements, so the noise #17's
  comment names — `normal rounding accumulation and minor line-item aggregation noise` —
  can only come from the vendor rounding its own printed amounts while we recompute
  `{Qty} * {Unit Price}`. That is at most half a cent per item, so the accumulation is
  `N × $0.005`: five cents at ten charges, ten at twenty, and **five dollars at a
  thousand charges all rounding the same direction**. Measured on this base the largest
  invoice carries three charges and the median carries one, and the count is structurally
  bounded by the ordered items of the orders an invoice charges, since #91 gives one
  ordered item to one invoice item. The floor was three orders of magnitude away from its own
  mechanism.
- **AND THERE IS NO PER-CHARGE ROUNDING ON OUR SIDE AT ALL**, which takes the bound
  further down than the table above. A whole quantity at a whole-cent price is exact to
  the cent, so both sides of the comparison are whole numbers of cents and any real
  difference is at least one. What remains is the binary representation error of summing
  them — about 1e-11 dollars on a hundred-thousand-dollar invoice. **Half a cent is the
  interval's own name**: five hundred thousand times above the slop, one unit below the
  smallest difference the currency can express. A cent would go silent on a genuine cent,
  which is what #57's figure would have done had it been adopted rather than derived to.
- **THE REPOSITORY HAD ALREADY WRITTEN THE ANSWER DOWN, in the one place that actually
  ran the comparison.** `scripts/tests/verify-variance-15.mjs` reads `Amount Due` against
  `Calculated Total` on the live base and compares them with `const CENT = 0.005`, whose
  comment gives the same reason in the same words. The shipped rule was `max($5, 1%)` and
  its own credentialed verification used half a cent, and that disagreement was green for
  as long as #254 was open.
- **THE PERCENTAGE TERM WAS PROPORTIONAL TO THE WRONG QUANTITY.** One percent of a
  fifty-thousand-dollar invoice is five hundred dollars, so a missing four-hundred-dollar
  charge was silent — the larger the invoice, the larger the error that hid, which is the
  wrong direction for a mark whose whole purpose is to be acted on. And the mechanism it
  claimed to absorb scales with how many items there are, not with what they come to: a
  fifty-thousand-dollar invoice can be one item.
- **#283 IS THE COUNTEREXAMPLE TO ANY DOLLAR FLOOR, and it is sharper than a floor
  hiding small errors.** A term the app has no column for makes `Calculated Total` short
  by exactly that term's value, which is unbounded downward — a small freight surcharge,
  a pallet charge, sales tax on a small invoice. The smallest invoices on this base are
  $120–$180 and a state sales tax there is $5–$15, so a five-dollar floor swallows the
  small end of precisely the class #283 was raised to expose, and it swallows a larger
  FRACTION of a smaller invoice: $5 is 4.2% of $120. A cent-scale threshold is not
  reachable by that argument, since no missing column is worth a cent.
- **WHAT THE FORM PASSES, AND WHY THE SHARED THING IS THE TOLERANCE AND NEVER THE
  INPUTS.** The form computes `calculatedTotal` from what was typed and always will:
  there is no rollup in a browser, and `offline/invoice-money-terms.mjs` asserts on that
  declaration by name because a term missing from it reads low. The backend re-reads
  Airtable's `Calculated Total` after the items are linked. The two cannot always see
  the same number — a coercion maps a typed `0` to null, and a rollup is not a
  client-side reduce — so the form asserts only that **the two figures on the screen
  right now disagree by more than the rule allows**, and never that the saved record will
  carry the mark. `calculatedTotal` is the same binding the `Calculated total:` label
  renders, so the warning and the figure a reader is comparing against cannot come apart.
- **THE PREMISE WAS RESTING ON NOTHING, AND ESTABLISHING IT IS PART OF THE ISSUE.**
  Half a cent needs both sides to be whole numbers of cents, and three separate things
  were assumed to hold that. None does, and all three were measured. **Airtable's
  `precision` is a DISPLAY option** — writing 2.5 into the precision-0 `Qty` field and
  1.005 into the 2-decimal `Unit Price` stored both verbatim, and `Amount` came back as
  `2.5124999999999997`. **The value the actions read is a hidden `itemsJson`**, not the
  controls, so nothing declared on a control could gate it. **And the controls' own
  validation does not fire**: the quantity input declares no `step` and the price input
  declares `step="0.01"`, yet on this form `2.5` and `1.005` both report
  `checkValidity() === true` and the form submits — while a detached
  `<input type="number">` DOES report `stepMismatch` for 2.5, so the absent attribute is
  not the cause and the shape of the form is. The judgment is
  `lib/variance.js:isWholeQty` / `isWholeCentPrice`, beside the tolerance it is the
  premise for. The price test carries 1e-9 of slack rather than comparing exactly,
  because a whole-cent value need not be exactly representable in binary: 8.11 is not,
  and an exact test rejects prices the rule is meant to admit.
- **SO IT IS REFUSED AT TWO LEVELS, AND THE SECOND ONE WAS ADDED BECAUSE THE FIRST
  DRAFT GOT THIS WRONG.** That draft paired the guard with no message, on the ground
  that no form could produce the state — the reasoning #278 uses to decide when a
  service-layer throw stands alone. The measurement above refutes it: a person can type
  `2.5` into the quantity box and press the button. Without a refusal the throw reached
  them as `Something went wrong creating the invoice. Please try again.`, on an input
  they could have corrected and would have retried unchanged — which is the shape #232
  and #278 both argue against, a reader refused where they cannot see why. So both
  invoice actions ask the predicate and return `ITEM_PRECISION_COPY`, and
  `lib/airtable/invoiceItems.js` keeps the throw as the last line for a request that
  never went through a control. **The lesson is not about `step`**: it is that a claim
  about what a form cannot produce is a measurement, and this one was written as an
  inference.
- **`PO Items` AND `PR Items` WERE NOT GUARDED UNTIL #308, AND THE CHAIN IS WORTH
  NAMING BECAUSE ONE HALF OF IT REALLY DOES FLOW IN.** That issue did the upstream work
  this bullet scoped out and priced, so the first clause is corrected rather than left
  standing (#181); everything after it is why, and is unchanged. `PO Items."Unit Price"` is copied into an invoice item
  in three places on the form — `defaultedItem`, `updatePoItemSelection` and
  `handleCancelUnitPriceEdit` — and the PR form's own `step="0.01"` is behind the same
  hidden-JSON submit, so `PR Items` → `PO Items` → `Invoice Items` is open for a price
  the whole way. `Qty` is not copied at all; an item's quantity is typed. The guard is
  still a funnel because it sits DOWNSTREAM of the copy: a price that arrives from an
  ordered item still passes through it. What changes is only the failure mode, from a
  silent wrong mark on a stored record to a refusal at creation — which is the trade
  worth having. Guarding upstream would mean `lib/poGeneration.js` and
  `persistPRFromForm`, in two areas with their own notes files, and the PR is where a
  price is typed, so a refusal there needs copy and a brief. Measured: all 37 `PO Items`
  and all 43 `PR Items` rows are whole-cent today.
  - **#308 PAID EXACTLY THAT PRICE AND THE ESTIMATE WAS RIGHT.** It wrote the copy
    (`ITEM_PRECISION_COPY` reused verbatim, plus one new sentence for the shipping fee
    and one for the PO retry), touched both areas' notes files, and put the enforcement
    at `persistPRFromForm`'s two actions, the signing chain's edit turn, and the freeze
    — `createPOItem` and `createPO`, which is `lib/poGeneration.js` reached through the
    service layer rather than in it. `docs/notes/purchase-requests.md` carries the
    derivation.
- **THE OVERAGE SPLIT COMPUTES A QUANTITY AND STILL CANNOT INVENT A FRACTION.**
  #674 put `lib/retroactiveRequest.server.js:attachRetroactiveItems` in its place, and
  the argument holds of it: it writes `covered.qty - take` and `qty: take`, `take` the
  lesser of a request item's whole `Qty` and a difference of whole quantities, and a
  guard's throw lands in that step's per-pair `failed`. What follows is the overage
  split's record. `lib/overage.server.js` wrote `(invoice.qty || 0) - excess` and `qty: excess`, where
  `excess` is always a `Delivery Items."Qty"` passed straight through, and there is no
  division anywhere in that path. Integer minus integer is exact at these magnitudes, so
  the split can only PROPAGATE a fraction already stored — and if it ever does, the
  guard's throw is caught per row by the apply step's own `catch` and reported in
  `failed` with the guard's message, so the correction fails to settle loudly rather than
  reaching `Calculated Total` quietly.
- **THE THREE CENT-SCALE CONSTANTS STAY THREE.** `UNIT_PRICE_TOLERANCE_ABS` compares a
  charge's price against the order's — two figures that should be identical — and the
  form's `shippingFeeMismatch` compares a typed shipping fee against the order's frozen
  one, which is the same question again. The header compares one statement against a sum
  of terms. Same order of magnitude, three different questions. The same derivation does
  land on half a cent for the unit-price one, which is written in that constant's own
  docstring and is the only place it is said: changing it moves what
  `Invoice Items."Variance Flag"` is set on, which is stored data on records that already
  exist, and #254 owns the header comparison alone. **The header being the tighter of the
  two is not a principled ordering** — it is one constant tightened and one not.
- **WHAT NO CHECK IN THIS REPOSITORY CATCHES:** a fractional quantity typed by hand in
  the Airtable UI, where a precision-0 field stores 2.5 and shows 3. No credentialed
  script reads live rows for it — `verify-variance-15.mjs` builds its own whole-number
  fixtures and compares its own invoice — so the state would surface only as the screen's
  own false positive, `⚠ Check the total` on an invoice whose vendor did nothing but
  round its printed amounts. Closing it needs a credentialed check reading live values,
  the shape `verification.md` prescribes for every Airtable-side rule, and #254 does not
  add one. `offline/invoice-header-tolerance.mjs` says so in its header, where the
  threshold's own premise is asserted.
- **NOT MEASURED AS A COST, BECAUSE THERE IS NONE:** the form judges with two figures it
  already holds in state, and the backend uses the `getInvoiceByRecordId` it already
  calls after linking the items. No screen gained or lost an Airtable operation.
- **THE COUNT THAT IS SAFETY RATHER THAN JUSTIFICATION.** Of the 23 invoices on this
  base, exactly one has a non-zero difference (90.00) and the other 22 are exactly zero,
  because `seed_full_demo.mjs` writes `amountDue: amountDue ?? computed` — the same
  arithmetic — so there is no rounding-noise population to count and the base could not
  have decided this either way. What it does establish is that no stored mark changes:
  the one flagged invoice stays flagged under half a cent, and the 22 stay silent.

### Invoices waiting on a delivery (#256)

**#640 made the second row word exact**: `partly delivered` (was `delivered, not matched`) comes off the fill and is about this invoice alone, and the strip reads nothing the chip did not. The threshold, order and words below otherwise stand.

The other end of #216: a second strip above `/invoices`, listing invoices nobody has
matched to a delivery, longest wait first. The fourth built to the shape #176 set.

- **THE REFUSAL REASON CANNOT BE SHOWN, AND THAT IS A MEASURED CONSTRAINT RATHER
  THAN A CHOICE.** The issue body asks for the distinction between an invoice whose
  orders have seen no delivery and one whose delivery exists but was refused a
  pairing. The second half is unavailable as asked: `fitRefusal` produces seven
  reasons, is pure, and **is never stored** — it runs at write time only, from
  `createInvoiceAction` and from `createDeliveryAction`. Re-deriving one per row
  means `getDeliveriesForInvoice` per invoice, five reads each, which is the per-row
  shape #143 ruled out and #162 measured at over 200 calls.
- **SO THE SPLIT IS BY DELIVERY, NOT BY REASON**, and it costs one batched read.
  `PO Items."Delivery Items"` answers "has anything been delivered against what
  this invoice charges" for every ordered item on the page at once, and
  `getPOItemsForReconciliation` already carried the field. No `Delivery Items`
  level is read: a non-empty link array is the whole claim. Quantities would let
  the strip say more than it should — whether what was delivered covers what is invoiced
  is the *matched* delivery's question, and these invoices have no match.
- **THE TWO WORDS NAME THE OBSERVATION AND NEVER THE CAUSE**, which the base
  forces. `docs/notes/backlog.md` records, measured, that every seed writes
  invoices directly and none calls the matcher, so an empty `Invoices."Delivery"`
  here is usually an invoice the app was never asked about. `nothing delivered yet`
  and `delivered, not matched` are true under a refusal, under nothing having
  arrived, and under the matcher never having run. A word claiming a refusal
  would be false about most of the rows it labeled.
- **`Issue Date`, NOT `Created At`**, and the delivery side set the precedent: it
  counts from `Received Date`, the date on the packing list, although
  `Deliveries` carries `Created At` too. Both strips therefore count from the
  document's own date and their `Nd` figures mean the same kind of thing.
  `Created At` reads better in one respect — nobody could act before the office
  entered the invoice — and loses to comparability, with the row showing the date
  beside the count so a reader can check either.
- **AN INVOICE CHARGING NO ORDERED ITEM IS EXCLUDED**, the one place the strip is
  narrower than the chip it selects on. It can never be paired (`noOrderedItem`)
  and the delivery question cannot be asked of it, so both row words would be
  false. `countsTowardStatus`'s own reasoning one level up. **The consequence is
  that the row count and the number of `Awaiting delivery` chips in the table can
  differ, and it is written down in three places** — the selector's docstring,
  `offline/awaiting-delivery.mjs`, and `docs/briefs/invoices.md` — because anyone
  comparing the two figures will find them apart and read it as a bug.
- **BELOW #216's STRIP, ON THE DOCUMENTS' OWN ORDER.** A delivery waiting for a
  invoice precedes an invoice waiting for a delivery in the flow the two describe, so
  reading down the page puts the two ends of one situation in the order they
  occur. The adjacency argument was weighed first and is weaker: this strip's rows
  also appear in the table below, which argues for putting it there and equally
  well against it, since a row rendered twice is a duplication rather than a
  relationship. It is the first strip whose rows are a subset of its own list —
  #176's and #217's report rows that have no place in their tables at all — and
  the duplication is the point: the table carries no wait and no ordering.
- **NEITHER STRIP'S CONTENTS DEPEND ON THE OTHER'S.** One situation seen from both
  ends produces a row in each. Suppressing either would make one strip's rule a
  function of the other's, and they admit different readers anyway — #216's rows
  are Job-scoped deliveries, these are invoices under #211's walk.
- **`waitingSince` REPLACED `receivedDate` ON THE SHARED SORT.** Three callers
  order by `sortLongestWaitingFirst` and the third passes an invoice's date, so a
  property named after the delivery field was false at one of them. An accessor
  parameter was the alternative and is worse for a reason outside the function:
  `offline/delivery-status.mjs` pins that no `.sort()` in `lib/deliveryStatus.js`
  mentions `issueDate`, because #219 moved the one ordering of invoices by that field
  into `lib/overage.js` and made it private (that module went with #674; the pin
  stands). Passing `(r) => r.issueDate` from a
  page passes only because the call site sits elsewhere; move row-building into
  that module later and it trips #219's guard. A neutral property never can.
- **THE TIE-BREAK WAS INERT HERE AND IS NOW THE `Invoice ID` (second pass).**
  `sortLongestWaitingFirst` broke a tie on `createdAt` descending and `Invoices` has
  no creation timestamp — no field on the table, none on the mapper — so this axis
  passed `undefined` and every same-day pair silently held whatever order the
  invoice read returned. Visible on the base at the time: `HYE-INV-260716-03` and
  `-02` were both `2026-07-16`. The property is `createdKey` now, generalized the way `waitingSince`
  was and for the same reason — the two callers pass different KINDS of value, so a
  name borrowed from one of them was a claim the other could not honor.
- **THE SUBSTITUTION IS EXACT, AND #164 IS WHY.** A generated id's date half comes
  from `new Date()` at mint time (`lib/idSequence.server.js`), never from a date field — that
  issue found Invoice ID counting `{Issue Date}`, the vendor's own human-entered
  date, and measured the filter matching 0 of 5 invoices. So descending by
  `Invoice ID` says what descending by `createdAt` says on the delivery side: most
  recently entered first, with the within-day sequence settling a same-day tie. It
  is not an approximation of a timestamp; it is the same fact in another encoding.
- **THE PROOF MOVED WITH IT, BOTH TIMES.** `offline/delivery-status.mjs` names the
  sort's fields in an anti-vacuity assertion, so each rename would otherwise have
  left it reporting "the matcher works" by finding a field no sort here reads —
  the same silent death `waitingSince` risked. Both renames updated that line in
  their own commit, and a check now also fails on any sort in this module still
  reading a pre-#256 name, so a half-converted call site cannot hide behind the
  assertion passing on the other one.
- **THE COPY NAMES NO CONTROL, AND THE REASON IS SHARPER THAN #216's.** There the
  barred control was `New invoice`, Admin-only on a strip that is not. What a
  reader would act on here is recording a delivery, which is Job-scoped site work,
  so the office staff most likely to be reading this page cannot take it at all.
  It also gives no instruction about paying, which is President-or-Admin (#211)
  while the strip is not — the fact is stated and the fact is the argument.
- **Not in this issue:** re-running the pairing for invoices already on the base,
  which is what would make an unmatched invoice mean "refused" rather than "never
  asked". That is the seed defect `backlog.md` records, and it changes another
  issue's data.

### Holding an invoice out until it has waited (#263)

#256's strip listed every invoice naming no delivery, so one entered a minute ago sat
beside one from six weeks back. That is the ordinary case rather than an exception —
the vendor emails the invoice at shipment, so an unmatched invoice is what a normal
Tuesday looks like, and a worklist holding all of them is the table below with a
different heading. **The threshold goes on this axis only**, which is the whole
content of the issue: material standing uninvoiced reads as waiting from the first
day, so #216's strip is right as it is and `AWAITING_INVOICE_COPY` must not grow a
threshold.

- **CALENDAR DAYS, AND 7 IS WHAT MAKES THAT HONEST.** `daysWaiting` subtracts two
  dates and sees neither weekends nor holidays; the office's intuition is five working
  days. **Any seven consecutive days contain exactly five weekdays**, so a 7-day
  calendar threshold delivers the working-day intuition without claiming to be a
  working-day count. Three reasons that is the right trade: what is waited for is not
  on this office's calendar, since material in transit does not stop on Saturday and
  only recording it is office work; a working-day count with no holiday table is not
  one, and calling weekend-skipping arithmetic `business days` on a screen would be a
  name its contents contradict, which is `naming.md`'s own test; and a row already
  renders `· 20d` from `daysWaiting`, so a threshold on a second clock would filter on
  one number while showing another. **What 7 fixes over 5 is the wobble** — at 5 the
  working days inside the window ranged from three to five depending on the issue
  weekday. Holidays still shorten it, which is accepted rather than solved.
- **`daysWaiting` IS UNTOUCHED AND THE JUDGMENT SITS BESIDE IT.** Three strips read
  that function — #216's, #217's and #256's — and only one has a threshold, so folding
  the rule in would move the figure the other two display.
- **THE NUMBER IS A MODULE CONSTANT, AND THE ISSUE SETTLED THAT RATHER THAN THE
  NUMBER.** `TOKEN_TTL_MINUTES` is the precedent, including the reason it lives where
  it does: every reader that states the figure has to be able to read it, the offline
  tier included, and `lib/deliveryStatus.js` is offline-safe. Not an environment
  variable — all twelve `process.env` uses under `lib/` are secrets or infrastructure
  toggles and no business rule is tuned that way here, and the ability to change it
  without a deploy is worth nothing while there is no deploy and no non-developer who
  would change it. Not a row on the base — that puts the rule in the tier no file-only
  check can see and adds a read to a page whose budget this issue must not grow. Not a
  settings screen — a surface with its own authorization, audit and brief, for a number
  that changes approximately never. **The test the issue names is who edits it**, and
  today that is whoever edits this repository; the day it is somebody else is the day
  to move it, and it moves from one place.
- **THE SENTENCE INTERPOLATES THE CONSTANT, so the two homes are unreachable rather
  than merely discouraged** — `CONFIRM_COPY`'s shape. It is the THIRD sentence and the
  first two are byte-identical to #256's, because the two strips share a grammar on
  purpose and `screen-briefs.mjs` pins those two as one substring; the asymmetry this
  issue is about is additive. The new pin carries the wording and **not** the figure,
  which is the convention that list already documents — the figure is the one thing
  meant to change.
- **A NULL WAIT IS REFUSED, AND THAT IS `sortLongestWaitingFirst`'s CALL EXTENDED.**
  That comparator already refuses to let an undated row claim the longest wait, on the
  ground that a data gap must not take the top of a worklist; this says a data gap does
  not earn a place in the worklist either. Admitting it while sorting it last would be
  two judgments about one row. The cost is that such an invoice appears in no
  worklist — real, and small: it is in the table below with its chip and an em dash
  where its date would be, and a row with no date is a DATA problem fixed by filling
  the date in. Reachable only by a hand edit, since both write actions refuse a blank
  `Issue Date`, which is the category `getOrderedItemsWithDelivery`'s neighbors already
  decided to survive rather than describe.
- **ONE THRESHOLD FOR BOTH ROW KINDS, AND THE SIGNAL DECIDES THAT RATHER THAN
  SYMMETRY.** `deliveredNotMatched` reads as though it should skip the wait: something
  arrived, so the office rather than the vendor is what is being waited on. That is
  right about the concept and cannot be built on this flag, which means "some slice was
  allocated against SOME ordered item this invoice charges, in any quantity, by any
  delivery, possibly answering another invoice". The measured pair is recorded on
  `getOrderedItemsWithDelivery` rather than here, because that is where the imprecision
  is created and already described. **The counter-argument is NOT the kinds' "observation
  never cause" rule** — that is about why the flag cannot NAME a cause and licenses no
  second rule; the reason is the imprecision, which is measurable. **Tightening the flag
  was considered and refused:** the kinds are a binary ternary with two words, so a row
  failing a stricter test falls to `noDeliveryRecorded`, whose word is `nothing
  delivered yet`, and the measured pair did take delivery — one false word for another,
  needing a third state. The condition for revisiting is storage of the refusal.
- **THE STRIP IS A SUBSET OF THE CHIP NOW, not a second reading of it.** Every row
  carries `Awaiting delivery` and not every chip earns a row, and the threshold is the
  ordinary reason the two figures disagree — measured the day it went in, 17 chips
  against 16 rows on this base.
- **NO AIRTABLE OPERATION IS ADDED, verified in the code rather than assumed.**
  `selectInvoicesAwaitingDelivery` is a pure loop over rows the page already holds, and
  the one read behind it — `getOrderedItemsWithDelivery` — is awaited in the argument
  list over every invoice's ordered items regardless of what the filter later keeps. So
  the filter can neither add an operation nor remove one; making it remove one would
  mean narrowing before that read, which changes what the set covers.
- **Not in this issue:** `daysWaiting`, `sortLongestWaitingFirst`, #216's strip and its
  copy, #217's strip, a holiday calendar, and any change to #256's two row kinds.

### Reading one ordered item as one line on an order (#266)

An order's page listed one line per stored child row, so an over-delivery — two
`Delivery Items` rows against one ordered item — read as one material twice under
one delivery, and React warned on the ordered item's record id appearing twice as a
key. Folded on the ordered item, with the excess stated as a figure. The invoice
side folded with it, on the ordered item AND the unit price. The rule is
`lib/poDocuments.js`.

- **#238 CONFIRMED THE DELIVERY DETAIL AND DID NOT LOOK ONE HOP OUT.** That issue
  folded the same data on the screen it was reading and left the order's page drawing
  it the other way, which is how a rule about "when does a screen read one material
  as one line" came to have two answers in the same repository for four issues. So
  the first move here was a sweep of every surface that renders several
  `Delivery Items` or `Invoice Items` under one ordered item, written out below,
  rather than a fix to the screen the report named.
- **THE KEY IS THE ORDERED ITEM, AND THAT IS #238's KEY WITH BOTH COMPONENTS FUSED.**
  That issue folds on `Material` + ORDER; a `PO Items` row links exactly one purchase
  order and exactly one material, so in this frame one record carries both. Not a
  third answer to the question — the same one, where the frame hands it a shorter
  spelling. **It also lands strictly finer than folding on the material would, which
  this list needs**: one order can carry two ordered items of one material, an ordered
  item is what these lines are named and sorted by, and folding them together would
  put a sum under a single name that the table above shows as two rows.
- **NEITHER `groupRowsByItem` NOR `groupRowsByItemAndOrder` COULD BE CALLED.** Both
  take the delivery detail's own row objects, and both group across a WHOLE delivery,
  while this fold happens inside one (delivery, order) entry that
  `foldDeliveriesOnOrder` has already built. What is shared is the rule, stated in one
  paragraph in each module and pointing at the other; sharing the code would need a
  parameterized identity and would make three call sites harder to read than two
  functions that each name their own key.
- **OVER-DELIVERY IS NOT THE ONLY PRODUCER, AND THIS IS WHAT THE FOLD IS REALLY
  ABOUT.** `recomputeOverDelivery` splits a straddling row on the delete path and
  `lib/deliveryDelete.js` creates the new piece with `deliveryRecordId` taken from the
  row it split — the SAME delivery, the SAME ordered item. So one delivery can hold
  two FLAGGED rows against one ordered item, which is the `6, 6, 6` case #238 records
  for `overRowIds`, and — once a deletion frees room and a flag clears beside a row
  already inside the order — two UNFLAGGED rows against one. `overQty` therefore SUMS
  the flagged members rather than reading one, and a folded row with nothing flagged
  says nothing about excess at all. Both are inputs to `offline/po-documents.mjs`: an
  implementation that read a single flagged row passes the first and fails the second,
  and one that treated a second row as evidence of an excess fails the third.
- **THE FIGURE EXISTS BECAUSE THE FOLD CREATED THE NEED FOR IT.** Before it, this line
  carried no over signal and needed none — the excess was a line of its own, and the
  document-level `Over-delivered` badge said which delivery. Folded, the quantity
  became the within piece plus the excess, so with no figure the fold would have
  absorbed an excess into a total and left only a badge that names neither the item
  nor the amount. That is the loss #233 names when it says the over signal is the one
  place information could have gone.
- **THE WORD IS `ALLOCATION_COPY.table.overPortion`, CALLED RATHER THAN COPIED.**
  `(N over)` already existed there for the identical fact one frame down, and a second
  copy in `PO_DOCUMENTS_COPY` would be the second home #179 exists to remove. The page
  appends it in its own element because only the excess is colored, which is the
  arrangement the delivery detail already uses; `lib/poDocuments.js` gained no import.
- **THE COLOR IS THE BADGE'S, NOT THE TABLE'S, AND IT PUTS BOTH ON ONE PAGE.** The red
  `(over)` in the `Delivered` column says an ordered item is over across every
  delivery; this says one delivery brought some excess against one ordered item, which
  is what the amber badge two lines above it already says. So the distinction #238
  drew is by SCOPE rather than by page, and #266 is what proves it — that issue's own
  phrasing has been corrected above, and both briefs now state the pair, because a
  designer who did not know would unify them. **Measured in the browser** on
  `HYE-PO-260819-17`: the folded row's mark computes to the badge's color and not
  to the two table cells', which is the assertion no file-only check can make.
- **THE INVOICE SIDE FOLDS ON THE ORDERED ITEM AND THE UNIT PRICE**, which is
  `lib/invoiceItemFold.js`'s key at this scope with the ordered item where that module
  has `Material` — for the reason above, and because an invoice item here is listed
  under an ordered item. The price stays in the key, so two of them at two prices are
  two facts and a folded one's `@ price` is exact by construction. **That is the
  whole of what a folded item says about a price that differs: nothing, because a
  differing price is never folded.** A missing price is not a price of zero, the
  normalization that module already states.
- **THE ISSUE NAMED #167's SPLIT AS THE PRODUCER AND IT IS NOT ONE.**
  `splitInvoiceItemForOverage` created the new invoice item with
  `poItemRecordId: target.id` — the OVERAGE order's ordered item, as #674's attach
  step now puts its part on the retroactive order's — and
  `foldInvoicesOnOrder` admits only rows whose `PO Item` is one of THIS order's, so
  each order's page sees exactly one half and never both. The form cannot make the
  shape either: #91 excludes an ordered item a sibling invoice item already claimed.
  **Measured on this base: 25 invoice items, no (invoice, ordered item) pair twice.**
  So the invoice fold is defensive against a record edited by hand, the same ground
  #241 gives for the same shape one screen away, and the duplicate key was reachable
  on the delivery axis only. Done in this issue rather than deferred, because leaving
  a known shape unhandled gives the next reader no reason to look at that line again.
- **THE FOUR SURFACES THAT WERE ALREADY RIGHT, AND WHY TWO OF THEM MUST STAY
  UNFOLDED.** The sweep found no third screen to fix, but it found two that a later
  issue could break by tidying. **The invoice EDIT form renders raw `Invoice Items`
  and has to**: folding would leave a split's two halves un-editable, and editing is
  the one thing that needs the stored row rather than the reading of it. **The
  over-delivery banners, the correction blocks and #217's strip are per flagged ROW on
  purpose** — a correction acts on one row, so a folded group is not the unit they
  address, which is the same reason #238 gives for keeping them out of its own fold.
  The other two, the delivery detail and the invoice detail, fold already (#238, #167,
  #237, #241).
- **NO NEW READ, MEASURED RATHER THAN ASSERTED.** The fold is a pure regrouping of
  rows the page already holds and no credentialed function gained a call site. On the
  labeled route, `HYE-PO-260819-17` read **14 operations before and 14 after**, with
  the same ten tables and the same four repeats.
- **Not in this issue:** the red `(over)` in the items table and its predicates, which
  are #169's and #233's and unchanged; the delivery detail's own fold; and the demo
  runbook, which turned out to carry no claim this change makes false — its Act IV
  sentence about coloring only the excess is now true of two screens instead of one.

### Raising a correction only where the invoice agrees (#265)

**Retired by #674 with the overage request.** What it settled — a request for an excess only where an invoice charges past the order — is the retroactive request's premise now, read off the invoice item rather than a delivery row (`beyondOrder`). This section is #265's record.

**#640 left the judgment and replaced the preference**: the quotation's invoice is preferred by the oldest-first fill past the ordered quantity, then entry order, where this section's pairing and `Issue Date` order stood.

`Over Delivered` sat on a `Delivery Items` row the moment a delivery filled past
what an ordered item asked, and a correction was offered from there without asking
what was invoiced — the invoice entering only as somewhere to quote a price from,
picked by rules that guessed when nothing named the delivery. So a vendor's own
mistake, twelve shipped and ten charged, read as an order to correct, and the
purchase order that went out asked the vendor for material the vendor never charged
for.

- **THE RULE COMES FROM THE TWO SHAPES A CORRECTION ACTUALLY HAS, and both have the
  same signature.** A site orders more without saying so; or a vendor ships in packs
  and sends twenty against an order for fifteen. In both the vendor delivered what it
  delivered and invoiced for it, so the two documents agree and the only thing out of
  step is the ORDER. That is what earns a correction, and it is why the test is
  agreement rather than excess.
- **`Over Delivered` KEEPS ITS MEANING AND STOPS BEING SUFFICIENT.** More arriving
  than was ordered is a fact about the delivery, true whatever any invoice says, and
  the office should meet it the moment the packing list is entered — making it wait
  for an invoice would hand over the information late. What changes is only that the
  flag opens a QUESTION rather than an affordance. The flag is still stored and the
  eligibility is still computed, and the line between them is not arbitrary: the flag
  is an ATTRIBUTION — which row carries the excess, and which ordered item it attached
  to under #165's fill order — and that is not re-derivable from later state. The
  agreement is arithmetic over two live rollups. Storing what is re-derivable is what
  `overagePRState` already refuses to do.
- **THE COMPARISON IS THE ORDERED ITEM'S TOTALS, and three things force that scope.**
  `Invoiced Qty` is a rollup over the ordered item and #166 already measured what
  summing one invoice does — it reports material as uninvoiced when it is invoiced twice
  over. An excess exists only relative to the ORDERED quantity, which is the ordered
  item's, so one delivery's figure has nothing to compare against. And `Over
  Delivered` is itself an ordered-item judgment: `recomputeOverDelivery` flags a row
  only once the cumulative fill has passed what was ordered. **The consequence is
  real rather than theoretical** — two invoices of 8 and 4 against 12 delivered
  AGREE, because the vendor charged for everything it sent across two documents, and
  a rule reading one invoice at a time would refuse a correction that is owed.
  - **SO THE SCREEN HAS TO SAY WHAT IT COMPARED.** A reader is looking at ONE
    delivery while the verdict comes from every delivery and every invoice on the
    ordered item, and without that line the figures on the page do not add up to the
    sentence beside them: `HYE-DL-260819-11` shows 19 EA received and its refusal is
    derived from 19 delivered against 4 invoiced on an order of 10 — where the 4 came
    from is nowhere else on the screen. One sentence, on all three states, naming the
    order and the three totals. It is absent on the one answer that never reaches the
    totals (`notOverDelivered`) and on `alreadyRaised`, whose reader is deciding whether
    to wait rather than what was measured. `noOrderedItem` was the second and #278
    removed it — a refusal with no key renders no line at all.
  - It says `on this order` rather than `on this ordered item`: the figures are one
    ordered item's, but the box already names the order in its summary and the reader
    has a packing list rather than the schema. `ordered item` stays the word
    everywhere it is the subject.
- **THREE STATES, AND THE THIRD IS NOT PERMANENT.** The totals meet above the order
  (a correction is owed), they do not (the vendor's own discrepancy), or nothing charges
  the ordered item yet. #231 pairs in both directions, but the third state does not
  even need the pairing: `Invoiced Qty` moves the moment an invoice item is created,
  so the answer arrives whichever document is entered second. The sentence says that
  instead of naming an action nobody has to take.
  - **THE DISAGREEMENT RUNS BOTH WAYS, and the issue's own rule covered half of it.**
    "The invoice charges only inside the order" is one shape; 12 delivered against 11
    invoiced is another, and invoiced-MORE-than-delivered is a third that is live on this
    base (`HYE-DL-260819-10`, 13 delivered against 26 invoiced). So the test is that the
    totals differ, not that the invoice stayed inside the order. ONE KEY, TWO VOICES:
    both are the vendor's discrepancy rather than the order's and both refuse for the
    same reason, so the direction belongs to the copy. The strip takes one chip,
    because what a reader does about either is take it up with the vendor — #217's
    density rule, where a closed set gains nothing from two values with one action.
  - **IT NAMES FIGURES AND NEVER A VERDICT**, which is #166's standing rule on this
    axis: "the vendor under-invoiced" and "a second invoice has not arrived" are the
    same measurement at any one moment.
- **`hasInvoice` IS NOT `invoicedQty > 0`, AND `delivered > 0` IS WHAT FAILS CLOSED.**
  An invoice invoicing zero is a document saying nothing was charged, which is a
  disagreement; NO document is a question nobody has answered. And the agreement
  requires something delivered — **found by the check rather than reasoned in**: the
  first version compared the two totals alone, so a caller that omitted the figures
  read 0 against 0, called it agreement, and opened the correction. Fail-OPEN, on the
  one path this issue exists to close. A flagged row always has something delivered on
  its ordered item, so 0 is not a state the data reaches.
- **#219's TIERS AND BOTH ITS INFERENCES ARE GONE.** They existed to pick a document
  when the app could not tell whether the excess had been invoiced at all: the pairing
  tiered the candidates and `OVERAGE_INFERRED` said which guess had been made. Under
  the agreement rule a correction is owed only where the excess IS invoiced, so the
  document exists by construction and there is nothing to infer. `OVERAGE_INFERRED`
  and `inferredLabel` are deleted rather than left standing, the call `lib/deliveryStatus.js`
  made on `arrived-more`.
  - **WHAT REPLACED THEM IS NARROWER AND IS NOT A TIER.** The candidates are the
    invoices charging AT LEAST the excess, because a request takes one quotation
    (#167). If they disagree on the unit price the choice is REFUSED, since it would
    change a figure on the order that goes to the vendor —
    `severalUnpairedInvoices`'s posture on the axis where the choice is now
    observable. Otherwise the pairing is a PREFERENCE among equals, then oldest first.
  - **THE PAIRING SURVIVES BECAUSE #219's DEFECT DOES.** An ordered item filled by two
    deliveries and invoiced by two invoices, each large enough to cover the excess and
    both at the agreed price: the excess belongs to the delivery whose row carries the
    flag, and `Invoices."Delivery"` is the only thing that says which invoice
    describes it. Ignoring it would quote the other delivery's document at the right
    price. It is a preference rather than a tier — an invoice naming ANOTHER delivery
    is still a candidate, which is exactly what #219 refused, and it has to be,
    because it counts toward `Invoiced Qty` and therefore toward the agreement that
    got this far.
  - **THE ORDERING DECIDES LESS THAN IT DID.** `sortInvoicesOldestFirst` now runs over
    candidates that already agree on price, so what it picks changes no figure this app
    computes — which retires the argument #219 had to make about a backdatable
    `Issue Date`. What still differs is the file and the vendor's own code, so the
    choice is said out loud: #231's argument for its own tie-break, inherited.
  - **THE MARKER'S MEANING CHANGED AND ITS SHAPE DID NOT.** `QualifierMarker`'s `!`
    stood for an inference; it carries the tie-break now, and the brief says so,
    because a designer reading "the app guessed" would preserve the wrong idea.
- **NINE REFUSALS BECAME EIGHT, AND THREE OF #219's WENT.** `other-delivery-only` said
  every invoice on the ordered item names a different delivery, which is no longer a
  refusal at all — those invoices are in `Invoiced Qty` and so are part of the
  agreement. `several-unpaired-bills`'s choice is now either unobservable or refused
  under `several-prices-differ`. And `excess-exceeds-bill` became UNREACHABLE: with one
  invoice on an agreeing ordered item it charges the whole delivered quantity, which is
  at least the excess, so nothing is left for it to say. `spans-invoices` absorbed the
  many-invoice case it was split from, and its sentence got truer in the process — it
  said "larger than the oldest invoice", which asked one document, and every invoice is
  asked now.
- **THERE IS NO FOURTH STATE, AND THE PREMISE IS PINNED RATHER THAN ASSUMED.** A flag
  standing while the ordered item is no longer over would need one, and
  `recomputeOverDelivery` flags a row only where `room === 0` — deletion being the
  only thing that mutates rows after creation. So `overageAgreement` takes `orderedItemQty`
  and never compares it. `offline/overage.mjs` asserts the implication as a property
  of that function, which is what makes the absent key a decision rather than an
  oversight; #206's own rule is that an unreachable message is removed rather than
  written.
- **THE CANDIDATES ARE FOLDED PER INVOICE, and #265 is where that stopped being
  cosmetic.** `invoicesByOrderedItem` builds one entry per `Invoice Items` row, which
  is the right projection of the level and the wrong unit for this question. #219 only
  COUNTED entries, so an invoice split across two rows on one ordered item could not
  change a figure; here a candidate has to cover the excess on its own, and two
  half-entries would each look too small. `foldByInvoice` sums them. Noted as a
  backlog item while the previous design was being weighed and resolved here instead,
  because the rule now depends on it.
- **COST, MEASURED, BEFORE AND AFTER: ZERO.** `/prs` 15 both ways, with the same one
  `PO Items` list; `/deliveries/[deliveryId]` 20 both ways on `HYE-DL-260819-05`, with
  the same `PO Items` breakdown. Every figure the judgment needs is a `PO Items` field
  — `Qty`, plus the `Delivered Qty` and `Invoiced Qty` rollups — and
  `getPOItemsForReconciliation` gained the two it was missing for nothing, because
  `findByRecordIds` passes no `fields`. `Unit Price` came with them, for the price the
  candidates are compared on. The comparison the previous design needed — an invoice's
  whole invoiced set against a delivery's — is not asked at all, so the read it would
  have cost is not spent.
- **THE EIGHT OVER-DELIVERIES ON THIS BASE REDISTRIBUTE 4 / 2 / 1 / 1**, measured
  through the real strip walk. AGREED: `HYE-DL-260819-05` and `-09` raise;
  `-07` refuses as `spans-invoices` (excess 20 against invoices of 15 and 15) and
  `-08` as `no-invoice-file`. DISAGREE: `-11` invoiced short (19 against 4) and `-10`
  invoiced over (13 against 26). AWAITING: `-06`. And `-12` still names no ordered item.
  So all three states are on the base and the demo keeps two raisable rows — the seed
  was not touched. `-09` is the one row whose reading changed without its verdict
  changing: it raised with the `!` marker under #219's fallback tier and raises with
  no marker now, because its single invoice is the only candidate and nothing is
  passed over.
- **Not in this issue:** an invoice's pairing is still not recomputed when the invoice
  is edited (#231's boundary); the correction still covers the ROW's quantity rather
  than the ordered item's total beyond the order, which part company when two
  deliveries each exceeded one ordered item; and nothing here reports the
  disagreement anywhere but on the correction box — the invoice's own mismatch marker
  (#210) is what says it on that axis.

### The way out of an invoice with no order (#272)

**Retired by #674**, with every reader and writer of `Direct Purchases`. `/invoices/new` records an invoice charging no order as an invoice now, its invoice items made `Not on a PO`, and its site raises a retroactive request from it ("A retroactive request raised from the invoice (#674)", at the end of this file). This section is #272's record.

`/invoices/new` could reach a state it had no exit from: the vendor's invoice
names no order this app holds, or names one whose ordered items are not what it
charges for. The office records the invoice as a `Direct Purchases` row instead,
and the site raises the purchase request from it — the table, and why it is a
table, are in `purchase-requests.md`; what belongs here is the half that lives on
this screen.

- **THREE DEAD ENDS, AND ONLY TWO OF THEM ARE STATES.** The vendor has no open
  order at all (the picker is empty and the items section stays locked behind
  `Select a PO above to add items.`); detection found nothing, or a number
  matching nothing, or a withdrawn order (three messages, all ending "select the
  PO manually below", which is advice with nothing behind it here); or an order
  IS picked and its ordered items are not what the invoice charges for. **The
  third is a judgment only the reader can make** — nothing in the data says that
  `Elbow 90` is not what this document is about — so no conditional can reveal a
  control for it, and the way out has to be a control that is always there. That
  is the whole argument for an always-visible affordance on a screen whose other
  messages are all conditional.
- **IT DOES NOT OVERLAP #278's AMBER LINE, and the two were checked against each
  other.** That one fires when every ordered item on a row's order is already
  claimed by another item of the same invoice (#91), and its remedy is a
  different order or one fewer charge — a real fix, on a row whose order exists.
  This is the case where no order holds the material at all, and there is nothing
  to pick. Different cause, different remedy, separate words.
- **THE FILE GOES STRAIGHT TO AIRTABLE, WHICH THE OVERAGE REQUEST CANNOT DO.**
  #167 fetches Airtable's own copy of an invoice and uploads a fresh Blob object
  because re-submitting an expired attachment url silently empties the field
  (#142). Here the office uploaded the document minutes earlier and nobody has
  ingested it, so the url the form is already carrying is handed over as it is.
  The action schedules `confirmIngestThenDelete` at its end, as every path does.
- **THE JOB IS FETCHED WHEN THE MODAL OPENS.** `/invoices/new` is a heavily read
  screen and this modal is for the rare invoice; `getAllJobs()` on the page would
  have spent a read on every load that never reaches it. `GET /api/jobs` is #57's
  own shape — the escape hatch on the same form fetches its orders the same way —
  and its own ops label is what keeps that cost visible instead of folded into
  the page's.
- **WHAT THE OFFICE LOSES BY LEAVING IS SAID BEFORE THEY LEAVE.** The invoice
  cannot be entered until the request is approved and its order signed, so the
  form's contents are not kept and the modal says so in its second sentence. The
  landing is a fresh `/invoices/new` with a green line naming the record and the
  job it waits on, because there is nothing to come back to and the next invoice
  is the likely next act.
- **Not in this issue:** the items typed on the invoice form are not carried onto
  anything, and could not be — at the dead end the items section is locked, so
  there are none. Nothing reminds the office when the request they are waiting on
  is approved; `/pos` shows the new order like any other, and the awaiting-invoice
  strip is keyed on deliveries rather than orders, so it will not list it.

### Naming the job an invoice charges for (#314)

- **THE FINDING CAME FROM THE DESIGN PASS, NOT FROM A CHECK, AND THAT IS WHY IT STOOD SO LONG.** `docs/briefs/` goes to a tool that does not read this repository, one screen at a time, and a reader holding several briefs at once sees what no single screen shows: `/prs` and `/pos` folded a second field into the job's cell, `/deliveries` headed `Job`, and `/invoices` headed neither — one fact, three ways, across four lists of the four document kinds. Nothing in the code says those four columns are about the same thing, so no check could have asked. The removal half is in `purchase-orders.md`; this section is the column this list did not have.
- **AN INVOICE HOLDS NO JOB, WHICH IS WHY IT IS THE ONLY ONE OF THE FOUR THAT NEEDED A JUDGMENT.** A delivery has a `Job` link; a request has one too since #708, a lookup until then; an order borrows its parent request's. An invoice reaches one only by walking `Invoice Items` → `Purchase Orders` → `Purchase Requests`, which is **exactly the walk `getVisibleInvoiceIds` already makes** to reach `canViewPR`. So the column added no level: `lib/invoiceVisibility.js:resolveInvoiceScope` hands back the orders and requests that walk resolved and used to drop, which is #216's rule on this file's neighbor — a function that reads something and does not hand it back forces the next caller to read it again. **#674 gave one kind of invoice a job of its own**: an invoice charging no order holds `Invoices."Job"`, which `jobForInvoices` reads only while none of its invoice items names an order.
- **THE ALTERNATIVES WERE MEASURED AND BOTH LOST FOR THE SAME REASON.** `Invoices` → `Delivery` → `Deliveries."Job"` is free for a paired invoice and silent for every other, and an unpaired invoice is the ORDINARY state on this axis (the vendor emails at shipment) — but the disqualifying half is that it is a SECOND path, so a paired invoice and an unpaired one would answer from different sources. An Airtable lookup chain (`PR.Job` → `PO` → `Invoice Items` → a rollup on `Invoices`) is free for every reader and loses on the ground #311 already recorded when it refused the same shape for the payment column: a screen judging from a rollup while another screen walks is two answers to one question, and rollups are outside CI entirely.
- **THE JUDGMENT TAKES NO READER, AND THAT IS THE POINT RATHER THAN AN ECONOMY.** #211 split this screen into a reader who walks and a reader who skips the walk, so a job resolved on each side of that split is a rendered fact that can differ by reader on one row, with both halves looking right and nothing failing. `lib/invoiceJob.js` is pure and has no `user` parameter and no privilege term, which is the shape #309 left `resolveDeleteCopy` in and the property `offline/job-column.mjs` reads off the signature — stronger than any assertion about call sites, because a function with no reader cannot differ by reader. `_shared.md` carries the standing form: no table in this app drops a column by reader, and the fact is not what varies.
- **SO THE COLUMN IS NOT NARROWED TO THE ORDERS THAT ADMITTED THE INVOICE**, and under the premise that costs nothing: an invoice charges orders on one job, so a reader who may see the invoice may see an order on that job. Narrowing it would buy protection in a state the app has decided does not happen, and buy it by making a reader-dependent cell permanent. The residual — a multi-job invoice naming a job outside the reader's scope — cannot arise, because the judgment names no job there at all.
- **AND THE SCREEN STOPPED ASKING A PRIVILEGE QUESTION ALTOGETHER.** The last one was `seesEveryInvoice` deciding whether to fetch the invoice items the gate walks from — a pure cost decision while the walk was only ever the gate's. The column needs those records whoever is reading, so the branch is gone. `authorization.md` records what that leaves the helper doing; `offline/invoice-visibility.mjs`'s assertion is INVERTED rather than deleted, and now holds that neither invoice route asks who the reader is.
- **THE BUDGET, MEASURED IN A BROWSER WITH BOTH FIXTURE ACCOUNTS: 14 FOR EVERYONE, FROM 12 AND 15.** The office pays two more (the walk it used to skip); a site employee pays one FEWER, and that is a duplicate this issue had to close rather than inherit. `/invoices` fetched every invoice's items for the gate and `getInvoiceDeliveryStatus` fetched the gated subset's again, so a site reader's page load read `Invoice Items` three times — the third being `getDeliveryInvoicing` on the other axis. Making the office walk too would have made it three for every reader, so the level moved to the caller and that function maps rather than fetches. **The breakdown is identical table for table between the two readers**, which is a stronger statement than the equal total: one path, not two paths that happen to cost the same.
- **THE ITEMS ARE FILTERED TO THE GATED ROWS BEFORE THEY ARE HANDED OVER.** Not an optimization — `orderedItemsByInvoice` feeds a `PO Items` read, so passing every invoice's items would put a refused row's ordered items on the wire. Same line #169 draws on `/pos` and `offline/po-payment-column.mjs` holds there.
- **THE TABLE RE-CUT ITS 52rem RATHER THAN APPENDING**, which is this table's own rule since #166 and the point on which it diverges from `/pos`: that list lets its extra columns push it past the page and scroll. `Job` is 5.75rem, the width `/deliveries` already declares for a job code, and it came out of `Status` (−70px, which #309 had measured as slack and left) and `Delivery` (−14), each still clear of its content by 4px, plus 4px from each date column.
  - **TWO FIGURES IN THAT COMMENT WERE STALE AND WERE RE-MEASURED (#181).** A column needs `max(content, its own header) + 8px` of `pr-2`, and the first cut of this column got it wrong by ignoring the padding: an Invoice ID needs 128px against a 136px declaration, so it had ZERO spare rather than 8, and taking 4px wrapped 23 rows. Measured at 14px/20px Arial: **Vendor at 8rem is 33px short of `Lone Star Pipe & Supply`** and has been wrapping to two lines on every row — the comment claimed it held the longest name "at 16 characters with nothing to spare", which described a shorter vendor than this base now has — and **`Amount Due` is bound by its own header at 84px against 88px declared**, 4px short. Neither is made worse and neither is fixed here: giving Vendor its 161px is a re-cut this page cannot afford and the design pass can.
- **`/pos/[poId]` GAINED A LINE AND IT COST ONE OPERATION, NOT NONE.** The line's value was a record id on the parent request this page already loads for the gate, as the job's is, and no NAME until its row was read, so the page went 12 to 13, measured on one order both ways. #708 took the line off again with the table it read.
- **Not in this issue:** no list gained a job FILTER. The issue names one as the obvious next thing these lists want and as the argument for the column — a filter taking effect on `/invoices` had nothing on screen to show it — but wanting one is not the same as adding four. Nor does anything refuse a multi-job invoice; see the one-delivery premise for why the column is honest without it.

### Marking an unpaid invoice past its due date (#316)

- **THE JUDGMENT ALREADY EXISTED AND THE TWO SCREENS THAT OWN THE FACT DID NOT CALL IT.** #311 built `invoicePayment` for the order axis: `/pos` folds it across every invoice charging an order and renders `⚠ Overdue` under the payment chip. Neither `/invoices` nor `/invoices/[invoiceId]` read the function at all — the list headed a `Due Date` column and said `Not paid`, leaving the reader to compare the two against today on every row, and the detail printed the due date in its identity block and `Not paid yet.` below. So the screen the office calls a payment queue could not say what in it was late, and a mark shown on the ORDER list was missing from the two screens the invoice owns. That is the shape #309 removed when it opened the payment column, one issue later and one scope down.
- **THE VERDICT IS DERIVED FROM THE DAY COUNT RATHER THAN COMPUTED BESIDE IT, AND THAT IS THE WHOLE OF THE FUNCTION CHANGE.** The list cell carries how many days late, so the figure had to come from somewhere, and the cheap shape was to leave `invoicePayment` alone and call `daysWaiting(dueDate, today)` at the call site. Then `dueDate < today` and `days >= 1` are two ways of saying one thing — agreeing on every row until they do not, and what that looks like on a screen is a cell reading `⚠ Overdue · 0d`. So the count is taken first and the verdict is `days > 0`: one expression, two fields, no boundary for them to disagree at. `daysOverdue` is null rather than 0 wherever the badge does not stand, so no copy branch can render a zero and no caller has to test the number as well as the verdict.
  - **`daysWaiting` IS THE ARITHMETIC BECAUSE IT ALREADY IS.** It is this module's one whole-calendar-day subtraction between two dates, generalized off the delivery axis in #256 when an invoice's `Issue Date` became its third caller; a second implementation inside `invoicePayment` would be the duplication CLAUDE.md's one-rule-one-implementation section exists against. Its two properties travel unchanged: the server's day rather than the reader's, and an answer that moves at midnight rather than at an hour.
  - **THE CONTRACT MOVED, AND IT REACHES `/pos` AND `/pos/[poId]` — WHICH IS WHY IT IS WRITTEN DOWN RATHER THAN LEFT AS A SIDE EFFECT.** `dueDate < today` was a STRING comparison, so an unparseable `Due Date` was judged by lexical order; `daysWaiting` returns null for one and a null count is not late. `summarizePOPaymentStatus` folds this function, so the two order screens took the new judgment too. **Unobserved on this base, counted rather than assumed:** all 23 invoices carry a parseable due date (22 on `2026-09-30`, one on `2026-08-21`), and both order screens were re-read after the change and still say `⚠ Overdue` with no figure. The offline table pins the divergence directly — `2026-00-15` sorts before today and parses to nothing — and pins the near miss beside it, since `Date.parse` accepts `2026-02-30` as March 2, so only a month or day outside its range reaches the new answer.
- **THE DETAIL'S SENTENCE STANDS AFTER THE `isAdmin` BRANCH, AND THE READING THAT FORCED IT IS NOT IN THE ISSUE.** The obvious home was beside `Paid on {date}` / `Not paid yet.`, and that line is the ALTERNATE of the section's `user.isAdmin` test — an Admin gets `PaidForm` INSTEAD of it and would never see a word put there. The consequent is no better, one reader the other way. So the fact sits after the branch, where both halves reach it: #309 opened reading payment to everyone who reaches the row, and lateness is a payment fact of exactly that grade. It carries the figure for the same reason the list cell does — one screen, one invoice — at the density this constant's `detail` half is for. **#318 REMOVED THAT BRANCH AND THE PLACEMENT MOVED WITH IT**, which is worth reading here rather than only in that issue's own section: the reason given above is a reason of last resort — the sentence went after the branch because both halves of the branch hid it from somebody — and once the section reads the same for every reader, what the sentence is ABOUT decides where it stands instead. It sits under the payment sentence it qualifies now.
  - **`offline/invoice-visibility.mjs` CANNOT HOLD THAT PLACEMENT, WHICH IS WHY #316 HAS A CHECK OF ITS OWN.** That file's rule is the right one — a payment READ may not sit on one side of a privilege test — and it finds a read by the five shapes `.paid` arrives in. This line hands the whole record to `invoicePayment` and names no payment field, so moving it inside the ternary fails nothing there. Measured by planting exactly that mutant: `offline/invoice-visibility.mjs` stays green and `offline/invoice-overdue.mjs` reports one gated read.
- **THE MARK NEVER STANDS WITHOUT THE DATE IT READS, AND THAT WAS THE THIRD THING TO DECIDE RATHER THAN A TIDY-UP.** The list now says a row is late while its `Due Date` column still shows only a date — one place a judgment, one place the raw material — which reads like a divergence waiting to happen. It is not: both come from one field of one record in one render, so what could diverge is the RULE, and the rule has one implementation. What the pairing is for is already written down on `daysWaiting` — the row shows the date beside the count because the date is the fact and the count is the reading of it that makes a worklist scannable, so a reader who doubts the number can check it. The column stays, the badge states no date, and `offline/invoice-overdue.mjs` asserts both screens still render the due date. **That assertion also makes an implicit dependency explicit**: `offline/po-payment-column.mjs` proves its "names no due date" walk is not vacuous by finding one on `app/invoices/page.js`, so dropping this column would have made that check silently weaker rather than failing. Measured — with the column removed, both files fail, one for its own claim and one for its control.
- **NO AIRTABLE OPERATION IS ADDED, MEASURED IN A BROWSER ON BOTH SCREENS.** `Paid` and `Due Date` are already on every invoice record the mapper returns, so today is the only new input and it comes from `new Date()`. `/invoices` was 14 before and 14 after, table for table — the figure #314 established for both readers; `/invoices/[invoiceId]` was 7 before and 7 after on `HYE-INV-260821-02`, from one settled reload each way. `/invoices` already took the server's day for its two strips and the detail page gained the one line that takes it.
- **THE BADGE FITS THE COLUMN WITH NOTHING RE-CUT, WHICH IS THE FIRST TIME THAT HAS BEEN TRUE OF THIS TABLE.** Measured at 832px: `Status` is 106px with no right padding, `⚠ Overdue · 10d` is 98px and `· 1d` is 92px, against `⚠ Check the total` at 102px — so the new mark is narrower than the widest thing the cell already held. #166's rule that the budget is re-cut rather than appended to did not have to fire, because nothing was appended. The bound is the digit count at about 7px each: three digits lands at ~105px and four would not fit, which is an invoice 2.7 years past its due date. **And it costs no row height today only because of a defect** — Vendor at 8rem is 33px short of this base's longest name, so every row is already two lines and a row carrying the badge measured the same 48.5px as a plain one. Give Vendor its width back and this cell becomes the tallest thing in the row.
- **THE BADGE OPENS WITH THE ORDER LIST'S WHOLE WORD, WHICH IS #311's CONVERGENCE HELD AS A PREFIX.** `⚠ Overdue · 10d` starts with `⚠ Overdue`, so a reader crossing `/pos` and `/invoices` meets the same two words first and the figure is an addition rather than a second wording. Asserted as a `startsWith` against `STATUS_COPY.column.poPaymentOverdue.text` rather than as two literals that happen to agree, and pinned in `offline/screen-briefs.mjs` without the figure, as the four threshold and strip sentences already are.
- **WHAT THE EXTRACTOR CAN AND CANNOT SEE SPLIT ACROSS THE TWO SCREENS, and `docs/briefs/strings/unfindable.md` records it as this issue's own case of its own test.** `/invoices` imports describers and never names `STATUS_COPY`, so the badge is invisible to `scripts/screen-strings.mjs`; `/invoices/[invoiceId]` already imports the constant by name for `detail.mismatch`, so its sentence IS found. One issue, one constant, two screens, one of them blind. The row's piece count moved 22 to 28, measured as the delta the extractor reports on the screen that names the constant (20 to 26) rather than counted by hand.
- **Not in this issue:** no figure on either order screen (a day count belongs to one invoice and that badge is about a set — #311's call, carried); no strip above `/invoices` (the rows are in the table below with a due date column beside them, and a third card would put a stage color on the page's only fact about money already being late); no sort or filter by lateness; no change to `Invoices."Due Date"`, which stays optional on both write paths; and nothing that emails or notifies. `summarizePOPaymentStatus`'s result shape is unchanged and does not carry `daysOverdue` — it folds the verdict and drops the figure, which is the one direction that stays honest.

### Putting the payment form behind a control (#318)

- **THE SECTION SPLIT ON WHETHER THE READER MAY WRITE, AND #309 HAD ALREADY DECIDED IT SHOULD NOT.** That issue opened reading payment to every reader who reaches the row and left recording it behind `withAdminAction`; the screen did not follow. The body branched on `user.isAdmin` — an Admin got the form, everybody else got `Paid on {date}` / `Not paid yet.`, and neither saw what the other did — so the fact and the control for it were ALTERNATIVES rather than a fact with a control beside it. **The cost was measurable one issue later:** #316 added a lateness sentence to the same section and had to place it outside the branch, because either half hid it from one reader, and that placement then needed an offline check of its own to hold. The section reads the same for everybody now and an Admin gets `Edit payment` beside it.
- **THE CONTROL OPENS THE FIELDS WHERE THEY SIT, WHICH IS `/invoices/new`'s SHAPE AND NOT A DIALOG.** This app's modals stop the reader and take an answer for something it cannot undo — a withdrawal, a deletion, an overage claim until #674 — and recording payment can be recorded again. `app/invoices/new/InvoiceForm.js` already had the affordance for a locked unit price: a small text control that unlocks the field in place, and a `Cancel` beside it that puts the value back. Three things carried over exactly — the opener disappears while the fields are open, `Cancel` appears only then, and **`Cancel` re-derives from the SOURCE rather than from a copy taken when the control opened** (`handleCancelUnitPriceEdit` reads `poItemsCache`; this reads the props, which are the record). **#459 dropped the rule this bullet opens with**, which CLAUDE.md carried from here as "a modal is for an act that cannot be undone; an act that can is edited in place": where a dialog goes is the design's, and the tools axis already had dialogs outside it. The section's shape stands on what the rest of this bullet carried over, not on the rule.
- **AND ONE THING DELIBERATELY DID NOT CARRY, WHICH IS WHERE THE READ VALUE GOES WHILE THE FIELDS ARE OPEN.** At `/invoices/new` the display and the field are ONE element, so the stored value is not visible while it is being edited — the input holds what was typed and only `Cancel` brings the other back. Here the read state is a SENTENCE and the control is a checkbox and a date, which cannot be one element, so the same property has to be bought differently: the sentence stays and goes on stating what is RECORDED while the fields hold what is about to be written. That is not redundancy and it is what gives `Cancel` a visible referent. The two screens differ because their subjects do: that form is composing a new document, where the PO Item's price is a reference on another one; this section is amending an existing record whose current value is what the page exists to state. **AND THE SENTENCE PREVIEWS RATHER THAN LAGS, WHICH REVERSED THE SECOND HALF OF THIS BULLET.** It stated the RECORD in both states for one revision, on exactly the reasoning above; read on a screen it was worse than it argued — the reader picks a date and the line above the field goes on saying `Not paid yet.`, so the page contradicts the box they are looking at and nothing marks the sentence as a step behind. It shows the DRAFT while the control is open now: `Save payment` keeps what is shown, `Cancel` puts it back, and the fact is never absent, which is the property the check holds. What survives of the reasoning is the part that was always right — the value is never hidden by opening the control, which is what `/invoices/new` buys with one element and this buys with two.
- **THE QUIET MUTANT MOVED RATHER THAN WENT, AND THAT IS THE WHOLE REASON THIS ISSUE ADDS A CHECK.** Removing the `isAdmin` ternary removes the branch `offline/invoice-visibility.mjs`'s assertion 3 was written for; it does not remove the shape. Hiding the read sentence while the control is open puts the fact and the control back behind one condition, with `editing` where `user.isAdmin` used to be — and `asksPrivilege` is false of `editing`, so that file collects the branch nowhere and stays green through it. **Measured by planting exactly that:** the sentence behind `!editing` leaves every assertion in that file passing and fails only 3b, which is the assertion this issue added. It is the same rule with a second predicate, and the locals come off `useState` rather than off a name list so that renaming `editing` does not retire it.
  - **TWO NARROWINGS 3b MAKES THAT ASSERTION 3 DOES NOT, both load-bearing.** It counts a payment read only inside JSX, because the question is what a reader SEES — `cancel()` re-derives from `paid` and `paidDate` inside a function and hiding that hides nothing. And it counts only the VALUE shapes, a member read or a bare identifier, because a form field's own wire name is the literal `"paidDate"`: without that, `name=`, `id=` and `htmlFor=` on the date input would read as the fact being stated inside the `checked` branch that renders them, and the rule would fail on the correct code.
- **`canEdit` IS A PROP BECAUSE THE OBVIOUS SHAPE TRIPS #309's OWN RULE.** `{user.isAdmin && <PaymentSection paid={invoice.paid} …/>}` is a privilege branch carrying the payment fact in its consequent and nothing in its alternate, which is exactly what assertion 3 reports — the fact disappearing with the control. It would be a false positive, the sentence being stated unconditionally inside the component, and it is structurally indistinguishable from the real defect: the only way to admit it is to teach that rule "unless the file states the fact somewhere else too", which weakens it for every other registered file. Passing the answer as a prop removes the branch instead. **It is still #185's pair rule** — the screen condition is `user.isAdmin` and the action is `withAdminAction` — held now in two halves: the page hands `canEdit` the privilege question itself and nothing else, and every `<button>` and `<form>` in the section sits behind it. Either half alone is satisfied by the other going wrong, which is why both are asserted.
- **THE FILE IS RENAMED AND THE INVENTORY MOVED WITH IT.** `PaidForm.js` names a form and the file holds the whole section — the payment sentence, #316's lateness sentence, and the control — which is `naming.md`'s own test for a file name. `PaymentSection.js` is registered in `PAID_READERS` with the reason, and a stale entry there fails, so the rename could not be half-done.
- **NOTHING CLOSES THE CONTROL AFTER A SAVE AND NOTHING HAS TO, WHICH IS A MEASUREMENT THAT REVERSED THE FIRST ANSWER.** The page carried a `key` built from the record's `paid` and `paidDate` on the section for one revision, on the reasoning that a save changes the record, so the key changes and the component remounts closed. It does come back closed — **and it comes back closed with the key removed**, because `updatePaidAction` ends in a `redirect` and a redirect from a Server Action replaces the segment rather than re-rendering it in place. Read in a browser both ways, including a save that changed nothing, which was the case the key was expected to be needed for. The key went rather than stand with a comment explaining a property it did not have, which is the call this area's modules already make about an unreachable branch.
- **`Edit payment` RATHER THAN `Edit`, AND THE COLLISION IS THIS SCREEN'S OWN.** `/invoices/new` labels the same act `Edit` because nothing there competes with it. This page already carries an Admin-only `Edit` link beside its heading, which opens `/invoices/[invoiceId]/edit`, so a bare `Edit` here would be one word for two acts, visible at once to exactly the reader who can press either. `Save` and `Cancel` are unchanged words for unchanged acts. The three are tier-3 strings written into JSX: `offline/screen-briefs.mjs`'s `PINNED` cannot hold them, since it requires a loadable copy constant, and `TIER_TWO` exists for the two credentialed constants rather than for JSX. They are pinned instead by the check that reads the component, and `invoices-invoiceId.md` quotes them.
- **NO AIRTABLE OPERATION MOVES, MEASURED ON THE SCREEN THAT CHANGED.** `/invoices/[invoiceId]` was 7 operations across 6 tables before and 7 across 6 after, on `HYE-INV-260821-02` with an Admin session, itemized identically. The section reads what the page already held; what changed is which of it is drawn when.
- **WHAT THE BROWSER SHOWED, since none of it is reachable from source shape.** As `soo@` (Admin): the sentence, `Edit payment` beside it, #316's sentence under both. Opening leaves both sentences standing and replaces `Edit payment` with `Save` and `Cancel`; ticking `Paid` reveals the date prefilled with today; `Cancel` closes the section and the box comes back unticked, which is the revert. `Save` closes it, the sentence reads `Paid on 2026-09-01`, and the lateness sentence is gone — a paid invoice cannot be late. Unmarking it through the same control put the record and the sentence back. As `scoped-fixture@` (Employee): the same two sentences, no control of any kind in the section, and the paid invoice `HYE-INV-260819-08` reading `Paid on 2026-08-14`.
- **Not in this issue:** the fields inside the control, which are still a checkbox and a date and are a separate issue's to merge into one; the write path, unchanged in every part — `updatePaidAction`, its `withAdminAction` gate, its refusals and its redirect; the heading's own `Edit` link, whose label is the design's question rather than this one's; and the invoice list, which states the same axis in a cell and did not move.

#### The second half: one date carries the payment (#318)

- **THE CONTROL WROTE TWO FIELDS THAT COULD DISAGREE, AND ONLY ONE DIRECTION WAS REFUSED.** `Invoices."Paid"` was a checkbox beside `Paid Date`, so the pair made four combinations of which two had a meaning. The form demanded a date when the box was ticked and **nothing refused the reverse** — a record could carry a date for a payment it said never happened, while every screen that judged payment read the box. A `Paid Date` is the whole of the fact now: an invoice with one was paid on that day and an invoice without one was not, which is the shape #138 gave withdrawal and #281 gave the send.
- **THE FLAG'S READERS WERE COUNTED BEFORE ANYTHING MOVED, AND ONE OF THE THREE THE ISSUE NAMED WAS NOT ONE.** The body said #292, #309 and #311 all ask it; #292 is `fix: format every money figure the app emails` and asks nothing about payment. The actual set is **#309** (the invoice list's word, the detail's sentence, the order detail's badge), **#311** (`invoicePayment` and the order list's column), **#233** (`lib/poDocuments.js`'s fold and `✓ Paid`), and **#162/#309**'s third delete-confirmation voice. Eleven sites in `app/` + `lib/`, one in the credentialed tier, and **nothing at all on the Airtable side** — the whole schema was read and no formula, rollup, lookup or other field anywhere in the base references `Paid`, and neither field carries a description.
- **THE DERIVATION IS NOT AT THE MAPPER, WHICH IS #281's SHAPE RATHER THAN AN ECONOMY.** The cheap change was one line — keep exposing `paid` and derive it from the date where the record becomes an object — and it was refused. `lib/airtable/purchaseOrders.js` carries `sentAt` and no `sent` boolean; `lib/poListView.js`, `lib/poSend.js` and `/pos/[poId]` each test the timestamp's presence at their own site. **A presence test has no boundary to disagree at**, which is exactly what separates it from `dueDate < today` — that one is a rule and lives in one place, and `offline/invoice-overdue.mjs` already holds the line. So the mapper carries the date and five sites ask whether it is there.
- **`invoicePayment` TAKES THE DATE, AND THAT MOVES `/pos` AND `/pos/[poId]` A SECOND TIME.** #316's section above records the first: `summarizePOPaymentStatus` folds this function, so the order screens inherit whatever it reads. Counted rather than assumed — **observable only on a record where the two fields disagreed, and there is none**: 23 invoices, one paid with both fields set and 22 with neither, read off the base before the change. Both order screens were re-read after it and still say `Paid`, `✓ Paid` and a figureless `⚠ Overdue`.
- **`Invoices."Paid"` IS DELETED FROM THE BASE, BY HAND, AFTER THIS MERGES — AND THE API CANNOT DO IT.** Measured three ways against a field id that does not exist, so nothing on the base was touched: `PATCH .../fields/{ghost}` answers **403 `INVALID_PERMISSIONS_OR_MODEL_NOT_FOUND`**, which is a route that exists answering about the model; `DELETE .../fields/{ghost}` answers **404 `{"error":"NOT_FOUND"}`**, byte-identical to `DELETE .../nosuchcollection/{ghost}`. There is no endpoint, exactly as #280 measured for a table. So the field goes in the Airtable UI, and the UI's own warning is the one check nobody here can run — the Metadata API does not expose a view's filters, so whether a view filtered on the flag is unknowable from this side.
  - **THE ORDER HAS A SAFE DIRECTION AND #280's DID NOT.** A table rename breaks in both directions, which is why that issue's procedure is one commit and a window on one machine. Here the code stops reading `Paid` first and the field sits unread until it goes; the reverse — deleting first — makes `record.get("Paid")` return `undefined`, `|| false` reads every invoice as unpaid, and nothing says so. So: merge, then delete.
  - **AND IF THE DELETION NEVER HAPPENS THE APP IS STILL RIGHT.** `offline/table-field-names.mjs` holds that no reference in `app/` or `lib/` addresses the name, so a flag ticked by hand in Airtable changes nothing on any screen. That is the safe failure, and it is why the deletion is tidying rather than a second half of the change. What is lost by deleting is one stored `true` on `HYE-INV-260819-08`, whose `Paid Date` already says the same thing.
- **THE PROOF THAT NO SITE SURVIVES IS #280's CHECK, NOT A NEW ONE.** `offline/table-field-names.mjs` already asks the one question this tier can answer — does any reference address a name the base does not have — over the five positions where a string reaches Airtable, scoped to `app/` and `lib/`. `Paid` is its first entry that is a deletion rather than a rename, and its first field entry whose successor is named in the same table: the check asserts `Paid Date` is addressed in the tree, which is the only evidence this tier can offer that the flag was replaced rather than dropped. Mutation, run: restoring `paid: record.get("Paid") || false` to the mapper reports `lib/airtable/invoices.js:98 [record.get()] "Paid"` and fails.
- **CLEARING THE DATE IS HOW A PAYMENT IS UN-RECORDED, AND `Clear` IS THE CONTROL FOR IT.** One field, one act — and the act needed somewhere to be pressed. This argued the opposite first: no control, on the ground that a second one would be a second way to say one thing and that `Cancel` beside it already means abandon, with a sentence buying the discoverability instead (`Clear the date to record that this invoice is not paid.`). **What that missed is where the clear affordance already was.** A `type="date"` input carries one INSIDE the browser's own calendar popup — a signal a reader has to open something else to find, which is the shape #232 retired `QualifierMarker` over and CLAUDE.md records as a standing rule on anything that opens over the page. So the button is ours, in our own markup, beside the field and reachable by keyboard, and it renders only while there is a date in the box. The sentence went with it: the control names the act where a reader would try it and the sentence above previews what it does, so the words said what the screen already shows. **One string is not replaced by another here — it is replaced by a control**, which is the trade #232 made in the other direction.
- **`Save payment` RATHER THAN `Save`, AND THE LATENESS SENTENCE STANDS DOWN WHILE THE DRAFT SAYS PAID.** The label takes `Edit payment`'s own modifier one control along: this page carries a second form, so a lone `Save` names no subject and the pair reads as one control's two ends. The stand-down is what the preview forced — `overdue` is resolved on the SERVER from the record, so a reader who types a date would otherwise see `Paid on 2026-08-27` with `⚠ Overdue` under it, the screen contradicting the state it is showing. `!statedDate` is not a second answer to whether the invoice is late: it applies the premise the badge is already built on, that only an unpaid invoice can be late, to the state being previewed. **THE PREVIEW IS ONE-WAY AND THAT IS RECORDED RATHER THAN HIDDEN:** clearing a paid invoice's date previews `Not paid yet.` and brings no lateness sentence with it, because the server resolved that fact for a record that was paid. Producing the other half means handing the section `dueDate` and the server's day and letting it call the judgment itself — a bigger change than the one that made the preview necessary, and the sentence appears on the next load as it did before.
- **THE FIELD OPENS EMPTY ON AN UNPAID INVOICE, AND THAT IS THE ONE PLACE THIS COSTS SOMETHING.** It prefilled today the moment the box was ticked, which was a convenience while the tick was the deliberate act. With the box gone the date IS the payment, and a prefilled field turns `Edit payment` → `Save` into a payment recorded by two clicks and no typing. The office pays on one weekday, so today is usually the right answer — that is the cost being paid to keep the date typed rather than accepted. An invoice that already carries a date opens holding it, or opening the control and saving would move it.
- **`Paid Date is required when marking as Paid.` IS GONE WITH THE STATE IT DESCRIBED**, and so is the `required` attribute that made it unreachable. A blank date is a value rather than a gap, so there is nothing left to refuse. It was `unreachable.md`'s most argued entry — listed as reachable, then corrected by #185 after somebody read the control — and it leaves that file by the one route that needs no decision: the string is no longer in the tree.
- **Not in this issue:** the field's label, still `Paid Date`; `updatePaidAction`'s name, its gate, its remaining refusal and its redirect; the `done=paid-updated` key; and the deletion itself, which is a UI step for whoever owns the base.

### What the delivery and invoice lists filter by (#324)

The four document lists filtered three different ways and no list filtered by vendor, though every one of them heads a `Vendor` column. `/deliveries` carried one checkbox and `/invoices` carried nothing at all. The shared answer, the rule behind it and the words are `lib/listFilters.js`; this section is the half of it that belongs to these two screens.

- **THE RULE IS THIS ISSUE'S AND #216 IS THE PRECEDENT IT GENERALIZES, WHICH IS WORTH SAYING PRECISELY BECAUSE A READER WILL GO LOOKING.** #216 moved `?unbilled=1` off `/deliveries` and made it a strip above `/invoices`, and it wrote down why: "a log reads newest first and its empty state means nothing delivered, a chasing list reads oldest first and its empty state means there is nothing left to do". That is one move with its grounds, and it is all that is there. The general rule — **a closed set a list renders is a filter when the document or its own item rows hold the value, and a strip's subject when the values lie along a wait whose end is the good one** — is #324's, derived from that reason rather than quoted from it.
  - **AN EARLIER DRAFT OF THE RULE SAID "a relation to another document is a strip's subject" AND IT IS FALSE.** `AwaitingDeliveryStrip` (#256) counts INVOICES, and every one of them has a row in the table directly beneath it. A strip is not defined by what its rows are about; it is defined by being a worklist — ordered longest-wait-first, rendering nothing when empty. So a fact may take both shapes, and often should: `/pos` carries a status filter alongside two strips about statuses.
  - **A WAIT IS RECOGNIZED BY DEGREES.** `Awaiting X` -> `Partly X` -> `X` is a wait; a binary fact with no middle is a state. That is what splits payment across two lists instead of leaving it to taste — see below.

- **`Over-delivered` SURVIVES ON `/deliveries` BECAUSE THE RULE PRODUCES IT, NOT AS AN EXCEPTION.** #181's body records `Delivery Items."Over Delivery"` as a checkbox rendered `Over-delivered`, so it is a stored value on the delivery's own item rows. It has no degrees, it does not end, and its absence is not "done". The wait it creates — an excess with no request raised for it — is #217's strip on `/prs`, which is the same fact in the other shape. **Recording it as an exception would have been the defect**: an axis whose only ground is one precedent gets reopened by the next person, and the brief's own warning ("a redesign adding filters here should know it is adding, not restoring") was already carrying that weight alone.
- **THE `Invoiced` CHIP ON `/deliveries` AND THE `Delivery` CHIP ON `/invoices` ARE NOT FILTERS**, by the same rule and with no case-by-case argument: both are waits with degrees, and both already have their strip on `/invoices`.

- **PAYMENT IS A FILTER ON `/invoices` AND NOT ON `/pos`, AND THE APP ALREADY DREW THAT LINE BEFORE THE RULE NAMED IT.** An order's payment aggregates the invoices charging it, so it has a `Partly paid` and reads as a chip in the shared palette; an invoice holds `Paid Date` itself, so it is binary and reads as a word in the `Status` column. Degrees is what makes one a wait and the other a state. The filter is named `Status:` after the column it narrows rather than after the field behind it, which is the same relation `job` already has to the `Job` column.
  - **`Overdue` IS NOT A THIRD OPTION.** #316 made it a badge that composes with the payment word rather than replacing it, so an option would make the select's values overlap and leave a reader wondering what picking `Not paid` had excluded.
  - **THE TWO WORDS COME OUT OF THE CHIP SET RATHER THAN BEING WRITTEN AGAIN.** `INVOICE_PAYMENT_WORDS` reads `STATUS_COPY.column.poPayment`'s two builders, so #311's convergence on `Not paid` — which followed the app having spent `Unpaid` and `Not paid` on one fact — is now held by construction. The invoice list had been spelling the pair inline, in JSX, where no check could see it.

- **`/invoices` GAINED A CLIENT COMPONENT, AND ITS ABSENCE WAS THE REASON THAT LIST HAD NO FILTER.** The table was rendered inside `app/invoices/page.js`, so there was nowhere for a narrowing to live and nothing to hand a row to. `InvoicesListClient.js` is the shape the other three already had: every judgment stays on the server — the chip, the payment word, the overdue badge, and the job the gate's own walk resolved — and the browser reads keys. #316's rule is kept rather than re-argued, since nothing in the new component compares `Due Date` to anything. **Four checks moved with the table** and none of them changed what it asserts: `offline/job-column.mjs`'s header map, `offline/invoice-overdue.mjs`'s due-date render, and `offline/invoice-visibility.mjs`'s `.paid` inventory, which now carries the page for the judgment and the client for the render.

- **`/deliveries` WAS TELLING A READER SOMETHING FALSE, AND THIS IS THE FINDING RATHER THAN A CARRIED-OVER RULE.** The three-way empty state is the rule `lib/poListView.js` stated when `/pos` was written and `/pos` was the only list obeying it: "nothing here yet" and "nothing here FOR YOU" are two facts, and the word `yet` is what makes the first false for the second case. This list had `No deliveries recorded yet.` for a reader who has jobs and no delivery on them — on a base with plenty. `/prs` had the milder version of the same thing, two sentences where its own brief recorded that the second "covers both an empty base and a reader whose scope is empty, and it does not distinguish them".
  - **THE BASE COUNT COSTS THIS PAGE NOTHING, which is why the fix is here rather than filed.** `getAllJobs()` already returns every Job's `Deliveries` reverse-link and the page was narrowing that array and discarding the original. Counting the union of the unnarrowed one is a `flatMap` over records already in hand: **zero new queries**, and `Deliveries."Job"` is single-link so no delivery is counted twice. `allJobs` and the narrowed `jobs` stay two locals for the reason #314 refused to fold the same pair on `/invoices`.
  - **THE ACCESS SENTENCE SURVIVES AS THE `hidden` SENTENCE.** "You are not assigned to any job yet" and "your jobs hold no delivery" are one state — nothing in your scope — so one sentence covers both, and it keeps the Airtable line that makes this the app's only screen telling a reader how to get access. The packing-list teaching moved to `none`, which is the state it is true of.

- **THE VARIANCE AXIS HOLDS AND IS NOT BUILT HERE, AND THIS PARAGRAPH IS WHY RATHER THAN AN OMISSION.** `Invoices."Variance Flag"` is a state this invoice holds — backend-set, closed, and already rendered on the row — so the rule produces a filter for it, and it can never be a strip's subject: it is arithmetic inside one document with no wait to order by, so a fact the rule admits nowhere else would fall through the partition. What it lacks is a NAME on this list. The design pass has settled that the marks of that family merge into one textless `⚠` here with the kind distinction moving to the detail, and a separate issue groups them as tabs, where the tab names and the subject marks get decided. A filter label would then be the only word this screen has for the fact, which is code naming a symbol before design has said what it asserts — and it is not yet settled whether the merged mark covers the header flag alone or order variance too, so a filter keyed on the one flag could disagree with the symbol beside it. Recorded in `docs/notes/backlog.md` so it is picked up with that work rather than rediscovered. **Moot since #673**: an invoice saves with its totals differing only with the reason for them, so the list draws no mark for the state and nothing is left open to filter by, and the backlog entry went.
  - **AN UNPAID-INVOICE STRIP IS A DIFFERENT QUESTION AND IS ALSO NOT HERE.** The rule says which shape a fact takes when a screen surfaces it, not that a fact may have only one; payment is a filter on this list and whether the office also wants a chasing strip for it is untouched. #263's shape is what one would copy.

### Recording who entered an invoice (#382)

`Deliveries` and `Direct Purchases` each stored the person who entered them — `Direct Purchases` until #674 took its every reader and writer — and `Invoices` stored nobody. Two things followed from that one gap, and the second is why this issue stood when it did: an invoice was the one document whose reader had no way to ask about a figure that looks wrong, and `/invoices` was the one document list `#324` could give no reader's-own toggle. That issue wrote the absence down in five places as a fact about the schema rather than a judgment about the screen, so the field and the toggle had to ship together or the repository would be holding a reason that had stopped being true.

- **ONE ENTRY POINT WRITES IT, AND THAT WAS CHECKED RATHER THAN ASSUMED.** `createInvoiceAction` is the only thing in the app that creates an `Invoices` row. **#272's direct-purchase path did not**, which is the reading a glance at `app/invoices/new/actions.js` invites, since both actions live in that file and both take an invoice PDF: `createDirectPurchaseAction` called `createDirectPurchase` and wrote a `Direct Purchases` row, and the invoice it came from could not be entered at all until the request it raised was approved and its order signed. #674 took that path away: an invoice charging no order is an `Invoices` row from `createInvoiceAction` as well.
- **THE EDIT PATH IS CLOSED BY HAVING NO PARAMETER, NOT BY A GUARD.** `updateInvoice` builds its `fields` object from named parameters, so a field absent from the signature has no route to the record — and who typed an invoice in is not who last touched it. Stating that as a refusal inside the writer would have been a rule to keep in step; leaving the parameter out is the rule.
  - **SO THE RULE HAS NO CHECK OF ITS OWN AND DOES NOT NEED ONE.** `offline/invoice-money-terms.mjs` pins the parameters `createInvoice` and `updateInvoice` DO take, one term at a time, because a money term silently dropped is a wrong total. This is the opposite shape: the mutant would be somebody adding a parameter, which is an edit to a signature nobody makes by accident, and a check asserting the absence of a name is a check that any rename passes.

- **NO BACKFILL, AND UNLIKE `#386` THERE IS NOTHING TO BACK FILL FROM.** Every invoice on this base predates the field. The base records no fact that would say who entered one — an invoice carried no `Created At` until #623, and its `Invoice ID` dates the record without naming a person — so a backfill would have to guess from who signed the order it charges, which is a different claim wearing this field's name. This is `#387`'s decision one table over, taken for a sharper reason: there the twelfth delivery *could* have been guessed at and was not, here there is no candidate at all.

- **THE INVOICE'S LINE CARRIES NO INSTANT AND THE DELIVERY'S DOES.** `/deliveries/[deliveryId]` reads `Recorded by: {name} on {Instant}` off its own `Created At`; `Invoices` had no such field and this issue did not add one — #623 did, and the line says the day since. The day is not missing from the screen — an `Invoice ID` is `HYE-INV-YYMMDD-##`, which is exactly why `getAllInvoices` sorts by it — so the heading already dates the record, and a second rendering of the same day beside a name would be the app saying one thing twice. **The word is identical and only what is said beside it differs**, which is the distinction `docs/notes/naming.md`'s new row records.

- **THE LINE IS ALWAYS DRAWN, WITH AN EM DASH WHEN EMPTY, AND TODAY THAT IS EVERY INVOICE.** The three lines above it in that block already render an em dash for a missing fact, so the grammar is the screen's own. Hiding it when empty was considered and rejected on the ground the field exists for: a reader who cannot tell who to ask needs to be told that nobody is recorded, and a screen that says nothing leaves them unaware the app holds this at all.

- **THE SESSION IS READ ONCE AND THE ACTION SPENDS NO MORE THAN BEFORE.** `createInvoiceHandler` already called `requireUser()` — below the create, inside `#231`'s pairing block, with a note that `withAdminAction` loads a user to decide the gate and discards it. The write needs the same person, so the call moved above the first create and the pairing reads the binding: two reads of one person, which is what this action already spent, rather than the three a second call would have made. Placed below the refusals, so a submission this action turns away still costs nothing and no record is created before the person writing it is known.
  - **AND IT TOOK THE CALL OUT OF A `catch` THAT SHOULD NEVER HAVE HELD IT.** `requireUser()` can `redirect()`, which in a Server Action is a throw; inside the pairing's best-effort `try` that throw was caught and logged as a pairing that could not be computed. Nothing had met it — the wrapper has already established an Admin by then — but the two states it could reach are both worse than a refusal: a signed-out reader, and since `#381` a signed-in one with no name. Outside the `try`, an Airtable failure on that read now means no invoice was created rather than one created without a recorder.

- **THE AXIS IS `#324`'s DECLARATION WITH ONE MORE ROW, AND THE BAR NEEDED NO CHANGE AT ALL.** `LIST_AXES["/invoices"]` gains `mine("Recorded by me")` in the subject-axis position, `ROW_KEY.mine` and `FILTER_PARAMS` already held the names, and `app/components/ListFilterBar.js` draws whatever is declared. What that leaves is one line on the page — `isMine: inv.recordedBy?.[0] === user.id`, resolved on the server so nobody's identity reaches the browser, which is the arrangement all three neighbors already use.
  - **AND IT EXPOSED A MUTANT THE TIER COULD NOT SEE, WHICH IS THE REAL FIND OF THIS ISSUE.** Declaring an axis is half the work and shaping its row key is the other half, in another file, with nothing pairing them. `matchesFilters` reads `row[ROW_KEY[param]]`, and a missing key is `undefined` — which passes every control while it is idle and fails every one of them the moment a reader picks something. So a list could declare `mine` and never set `isMine`, drawing a live toggle that narrows to nothing, and every assertion `#324` wrote would still pass. `offline/list-filters.mjs` now reads each of the four pages' own object literals against `ROW_KEY`, which is why that constant is exported. It is `offline/job-column.mjs`'s shape — "remove the render, leave the read, and the screen is right, the budget is unchanged and nothing anywhere fails" — one axis over, and it was reachable here because adding an axis to a list is the one edit that produces it.

- **THE LABEL IS WRITTEN INTO JSX, AND THE MEASUREMENT BEHIND THAT IS WORTH KEEPING.** `Recorded by:` is a bare text node on both detail screens rather than a copy constant. `scripts/screen-strings.mjs` reports one as `[JSXText]`, measured on the delivery's own line, so a vocabulary sweep finds it; what a JSX literal cannot have is a PIN, since `offline/screen-briefs.mjs` falls back to asking whether the literal appears anywhere under `app/`. A constant was weighed and dropped: it would be invoice-only, which is one word in two shapes across two screens saying it, or shared, which is a new module for one label against `CLAUDE.md`'s remaining headroom. **The word is not a sentence a design may reword** — it follows the field name, which `naming.md`'s participle convention fixes — so what a pin would protect is the thing least able to drift.
  - **`lib/userName.js` WAS CARRYING THE WRONG REASON FOR THE SAME CHOICE AND IS CORRECTED ON SIGHT (`#181`).** Its `USER_NAME_COPY` docstring said the extractor cannot see a string written into an element, which has been false since `#288` added `JSXText` to that tool. The real reason a constant buys something is the pin, and `offline/screen-briefs.mjs`'s own header says so.

- **THE WHOLE PATH WAS EXECUTED, NOT ARGUED — `verify-invoice-recorder-382.mjs`.** `createInvoiceAction` is out of reach of both cheaper tiers (the offline tier never opens a page, and no browser tooling can fill the file input `/invoices/new` requires), so the half of this feature that WRITES had no execution without a script. `verify-invoice-pairing-231.mjs` is the precedent and PR #234 named this pattern as the way to measure an action behind a required file input without adding one. Measured, against the field in its final single-record shape: the create wrote `["recobE1w6Hrlk4xwA"]` and nothing else, the detail page rendered `Recorded by: Soo` and an invoice entered before the field rendered the em dash, the list's bar carried `Recorded by me`, and `?mine=1` through the production filter admitted exactly the one row. 13 Airtable operations.
  - **THE EDIT IS RUN RATHER THAN READ OFF THE SIGNATURE, AND BOTH HALVES ARE ASSERTED.** "There is no parameter for it" is a claim about a PATH, so the script posts a real edit and checks that the field it was given changed AND that the recorder did not. Either half alone is the vacuous version: a field that did not move proves nothing if the edit never ran.
  - **THE DELETE GOES THROUGH THE APP'S OWN ACTION, WHICH MEANT ESTABLISHING A MECHANISM THIS TIER DID NOT HAVE** — `deleteInvoiceAction` has no form, so the `$ACTION_*` post #231 uses does not reach it. `docs/notes/verification.md` carries the RPC, its id lookup and the two things that fooled the first run.
  - **AND THE ORPHANS ARE COUNTED RATHER THAN ASSUMED, because `deleteInvoiceHandler` earns the suspicion.** It destroys its children in a settled batch whose results it discards and then destroys the parent regardless, so a child that failed to go would be invisible from inside the action — and afterwards it has an empty `Invoice` link, so nothing asked from the parent's side would find it either. Every child id is captured BEFORE the delete and read back by id. Measured 2 of 2 gone, the invoice gone, and the base back to 22 invoices, 24 invoice items and 23 join rows with nothing parentless.
- **`Direct Purchases."Recorded By"` IS WRITTEN AND READ BY NO SCREEN**, found while looking for the second neighbor's rendering of this word. `recordToDirectPurchase` mapped it and no caller read the key. That was a finding from this issue's work and not this issue's to fix, and it closed when #674 took the table's every reader and writer.

### Refusing an invoice with no items (#330)

`createInvoiceAction` has refused a submission carrying no rows since #15 and nothing else in the app held the fact. So an invoice whose `Invoice Items` were removed in Airtable rendered seven column heads over an empty body with the totals footer under it — which reads as an invoice charging for nothing rather than as a record missing its own contents, and the footer's `Calculated Total` was the shipping fee on its own.

- **THE TWO REFUSALS ARE TWO FACTS AND MUST NOT BECOME ONE STRING.** `createInvoiceAction` refuses a SUBMISSION with no rows; `updateInvoiceAction` refuses a RECORD with none. The tidy-up that merges them is wrong in both directions: `Add at least one item.` is an instruction the create form can carry out and the edit screen cannot — adding an item there is out of scope since #117, which its own text says ("to change an item's PO or add/remove items, delete and recreate the invoice") — and the record's sentence says nothing useful to somebody filling in a form. **The pair is the update refusal and the DETAIL SCREEN's empty state**, which do say the same thing about the same record, and they share one string.
  - **THAT IS ALSO WHY THE MODULE IS NAMED FOR THE FACT.** `lib/invoiceItemsMissing.js` holds "this invoice has no items". A name pointing at the shared rule — `invoiceItemsRequired` was the first draft — would invite the next reader to fold the two refusals back together, which is the one change this design is against. `offline/invoice-items-missing.mjs` holds the split in both directions: the two record surfaces say the string, the create action does not, and nothing writes it a second time.

- **THE COUNT COSTS NOTHING, AND ITS PLACEMENT IS THE POINT.** `recordToInvoice` carries the `Invoice Items` reverse-link, so `updateInvoiceAction` already holds the answer on the record `getInvoiceById` returned — no query, no operation. It is read BEFORE the `try`, because `updateInvoice` writes the header first: a count taken at the `getItemsByInvoice` call further down would already have changed the record it was refusing to touch. That call stays where it is and is for the item edits.

- **HOW AN INVOICE REACHES THE STATE, WHICH IS WHAT LETS THE SENTENCE SAY WHAT IT SAYS.** `Invoice Items` rows are destroyed in exactly two places — `createInvoiceAction`'s rollback and `deleteInvoiceAction` — and both take the invoice with them in the same block; `updateInvoiceAction` edits values and deletes nothing. So no path in this app leaves one standing, and the second sentence ("Every invoice is entered with at least one") is the reader's only actionable fact: something outside the app removed them.
  - **AND THE WAY OUT STAYS OPEN, deliberately.** `deleteInvoiceAction` is not gated on this and must not be: an invoice in this state is one somebody has to be able to remove, and its own `getLinkedRecords` walk finds nothing to destroy and then destroys the invoice.

- **THE SENTENCE REPLACES THE WHOLE TABLE AND NOT JUST THE ROWS.** Column heads promise rows; the footer is arithmetic over an absence. The shape is the document lists' own, one level down — `/invoices` renders `LIST_EMPTY_COPY` INSTEAD of its table, never a sentence inside one. **The red header-variance box goes with the footer** for the same reason: it is a reading of a total there is nothing to compute, and the stored flag was set when there were items. `Amount Due` at the top is untouched, and it is what makes the state legible at all — a vendor's claim with nothing behind it.
  - **ONE NOUN, AND NO `yet`.** The rows are `items` in both sentences; `rows` and `lines` were in the drafting and are barred — `Invoice Items` is the table so its row is an invoice item (#303), and `line` names no row of any table since #280. `yet` is what `lib/listFilters.js` bars from an empty state it is false of, and this is the sharpest case on the base: nothing is coming, because the app cannot add to this invoice.

- **THE `Purchase Orders` SECTION IS NOT DRAWN IN THAT STATE EITHER, and #278 is the entry this reopens.** That issue deleted a `None linked.` empty state from it, on the ground that `poRecords` is never empty because the create path requires an order per item — noting the two invoices which had rendered it were hand-entered. A hand edit can still empty an invoice, so the ground held for the app's own paths and not for the base. It gets no sentence of its own: the absence has one cause and is stated once, where the rows would be, and this section's heading is simply not rendered rather than standing over nothing.

- **NO INVOICE ON THE BASE IS IN THIS STATE — 0 of 22, counted**, with item counts running 1 to 3. So the screen's new branch is unreachable from today's data and `verify-invoice-items-330.mjs` has to build it: it creates a fixture invoice through the real action and then deletes that invoice's own `Invoice Items` row, which is the only way to reach a state no form can produce. This issue repairs no existing record and changes no schema.

### What each document list searches (#325)

The four lists offered no way to reach a record by its name. A vendor rings the office quoting THEIR invoice number and an office reader holds a printed document and reads the one on it, and neither reached the row except by scanning the list. The box, the words and the composition are `lib/listFilters.js` and the tokenizer is `lib/typedText.js`; this section is the half of the decision that belongs to these two screens, plus the rule itself, which is settled across the four exactly as the filters are.

- **THE RULE: A LIST SEARCHES THE NAMES ON THE ROW — the document's own id, any second name the document's OWN row carries, and the two subjects every one of these lists heads a column for, the vendor and the job. It never reaches into another document to borrow a name.** `/invoices` has crossed it since #649, for the orders and deliveries an invoice is reconciled against, and searches neither the vendor nor the job — see that section. The premise is that a reader types what they are holding and does not know which field they are naming, so the app works that out; what the rule bounds is how far "what they are holding" reaches.
  - **AN EARLIER DRAFT SAID "the names the document itself is called" AND IT COLLAPSES THE MOMENT THE VENDOR AND THE JOB ARE IN.** Neither of those is the row's own name. What survives is a different distinction: the vendor and the job are the row's SUBJECTS — a row is "this document, for this job, from this vendor", which is how a person says it out loud and what #314 gave all four lists a column for — where the next document along is a link.
  - **AND THE REASON THE LINE HAS TO BE DRAWN SOMEWHERE IS THAT THE CHAIN HAS NO END.** Allow a delivery to be found by the order on its packing list and the same argument reaches an invoice by the order it charges, an order by its request, a request by its quotation. The chain is the app.

- **THREE NAMES FALL ON THE FAR SIDE, AND EACH WAS WEIGHED RATHER THAN OVERLOOKED.** `Deliveries."Packing List PO"` is a link, so what a delivery holds is a reference and the name is the ORDER's; the way from an order to the deliveries filling it already exists and is better, since `lib/poDocuments.js` lists them under the order. A request's `Quotations."Vendor Quotation Code"` and its `Direct Purchases."Vendor Invoice Code"` are both real vendor-side names one link away, on another table's row. **All three also cost a read of a table the page does not fetch**, where the vendor and the job cost nothing — which is not why they are out, but is the shape of the same fact. **#674 took the third with its table.**
  - **`offline/list-filters.mjs` HOLDS THEM BY NAME**, because an exclusion nobody wrote down is one the next reader re-adds.

- **WHAT THE LIVE SCHEMA SAYS, READ RATHER THAN ASSUMED.** `Invoices` is the ONE of the four document tables holding a human-entered second name (`Vendor Invoice Code`, singleLineText). `Purchase Requests` holds none. `Deliveries` holds none — it has a packing list FILE and a link to an order, and no packing list number anywhere on the base. `Purchase Orders` holds none either, and that one is worth stating: what the vendor receives is the PDF this app emails them (#281) with our own `PO ID` on it, so our name is the only name an order is ever called.

- **THE TOKENS AND THE MATCH ARE `/materials`' RULE, CONVERGED RATHER THAN COPIED.** `lib/typedText.js` now owns the fold, the AND, the substring and the empty case, and `buildSearchTokens` is a call to it with the two arguments that belong to that screen — the separator a pasted category path carries, and the formula-length ceiling. The alternative that was rejected outright is `lib/airtableFormula.js:prefixMatch`: measured case-SENSITIVE in #164, anchored at the front, and an Airtable formula builder, where this box matches in the browser. Each of those three alone rules it out, and the middle one matters most — the fragment a person picks out of `HYE-INV-260803-02` is as often the date in the middle as the prefix.
  - **THE MATCH SIDE IS NECESSARILY TWO IMPLEMENTATIONS AND THE QUERY SIDE IS NOT.** `/materials` asks Airtable because it queries a table its screen does not fetch; the lists ask JavaScript because every row they could match is already in the browser. One semantic, two languages, and `offline/search-tokens.mjs` holds them to the same answers.

- **THE AND CROSSES FIELDS, WHICH IS THE ONE DECISION THIS ISSUE ADDED OVER ITS FIRST DRAFT.** The row's names are joined into one haystack, so `acme 2608` finds an invoice from Acme whose id carries 2608 — two tokens, two fields, one row. Per-field AND, where one name must hold every token, is predictable and was rejected: it requires the reader to know the fields, which is the burden this box exists to remove, and `acme 2608` would find nothing. The asymmetry decides it the way it decided #357's substring question — joining can only ADD matches and an unwanted one is narrowed by another word, where per-field can only lose them.
  - **AND `/materials` ALREADY CROSSES FIELDS, WHICH IS WHAT MAKES THIS CONVERGENCE RATHER THAN TASTE.** Its haystack is `Material Label`, itself a concatenation of category path, size and unit, and `buildSearchTokens` records the consequence in as many words. Choosing per-field here would have made one rule behave two ways on identical input.
  - **JOINING ON A SPACE NEEDS NO SEPARATOR CHARACTER.** A token never contains a space, because the tokenizer split on one, so nothing can match across the boundary between two joined names.

- **A TYPED NAME AND A CHOSEN ONE COMPOSE WITH AND, AND NEITHER CONTROL TOUCHES THE OTHER.** Typing `Acme` with the vendor picker set to another vendor returns nothing, which is right — the reader said two different things, and the count beside `Clear all filters` is how they see it. The box does not preselect a picker and a picker does not fill the box: one narrowing silently rewriting another would put a state in a shared link that the screen never showed. `Clear all filters` empties the box too, which is what "all" has to mean for a control sitting in this bar.

- **THE EMPTY RESULT IS `filtered` AND THERE IS NO FOURTH STATE.** The box is a control in this bar and the value it matches is held by the document, so #324's own rule makes it a filter — `emptyStateKind` is untouched and still answers its three questions. What is new is that the sentence NAMES the narrowing, because a typed term is the one whose content the reader can get wrong: `No invoices match “ABC-1029”.`, and `… “ABC-1029” and these filters.` when both are on, since neither half alone would be true. The four `filtered` sentences are built from a noun per list now and are byte-identical to #324's; `offline/list-filters.mjs` pins all four as literals, which is the only way to catch a builder that punctuates differently.
  - **NO SECOND SENTENCE EXPLAINING THE MISS, WHICH `/materials` HAS.** That box can ask the catalog whether the words exist at all. Here the two candidates are a typo and a document nobody has entered, and nothing on the base distinguishes them — the pair this list CAN tell apart is already `none` and `hidden`.

- **IT RUNS IN THE BROWSER AND COSTS NOT ONE AIRTABLE OPERATION, ON ANY OF THE FOUR.** Each list already fetches every row its reader may see, so there is nothing for a server search to find that is not in hand; going to the server would also need a second implementation of each list's gate. Every value the box matches is already resolved for a column or a picker label: `vendorName` is a rendered cell on all four, `jobCode` likewise, `jobName` rides on the same `getAllJobs()` records the job picker's label is built from, and `vendorInvoiceCode` is on the record `getAllInvoices` returns. The rows carry one new key each (`jobName`) and `/invoices` two. **Since #649 `/invoices`' box can cost one read**, of the `Delivery Items` a reader's delivery scope leaves out, and its row carries `poIds` and `deliveryIds` instead of `jobName` — see that section.
  - **`/api/pos/search` IS NOT THIS AND STAYS AS IT IS.** That route is Admin-only and backs the invoice form's escape hatch to orders the FORM did not fetch, which is the one condition that makes a server search the right shape.

- **THE URL MIRROR IS DEBOUNCED NOW, AND THE REASON IS A CLAIM NOBODY HAD MEASURED.** `useListFilters` wrote the URL on every state change, which was one `router.replace` per click until this issue put a text box in the bar and made it one per KEYSTROKE — seventeen for a printed id. FOUR places in this repository called that write free ("no navigation, no history entry, no server round trip") and none of them had ever been measured — `ListFilterBar.js`, `POListClient.js`, `DeliveriesListClient.js`, and the #166 note near the top of this file. **All four are corrected in the same commit**, which is #181’s rule rather than a courtesy: a comment false about the current code is fixed on sight, and this one had been repeated three times by copying. **Measured in a browser:** a soft navigation on a page that reads `searchParams` fetches that page's payload again, one `GET …?_rsc=…` per write, so being wrong costs every read the screen makes, seventeen times over. A 250ms trailing delay brings it back to one write per query — seventeen keystrokes, one request, measured after the change. **The rows do not wait** — narrowing is synchronous and only the address bar catches up.

### What a page of a document list holds (#326)

The four lists rendered every row a reader could see, and not one of them said how many that was — so a reader could not tell a whole list from the beginning of one, and a long list was a long scroll. `#324` left the name `page` reserved for this and `#325` spent the one beside it; this is the last of the three and it is the same module's declaration with a slice on the end, not a second one beside it.

- **THE CUT IS IN THE BROWSER, AFTER THE BAR, AND THE READ IS UNTOUCHED.** The chain is: the server reads, gates, shapes rows and hands them over; `useListFilters` narrows them with the bar; and `pageOfRows` divides what survived. It cannot be earlier than the gate, which is the issue's own sentence — most of these lists admit rows through `canViewPR`, whose ordered rules are not expressible as a query, so a page of RECORDS read from the base is not a page of ROWS a reader sees. It cannot be on the server at all, for a second reason the first one hides: **the bar narrows in the browser**, so nothing upstream knows how many rows survive to divide. That is also why the page parameter is the only one on these four routes that no page validates before handing it down — what it has to be checked against is a count only the browser holds.
- **WHEN THE READ WOULD HAVE TO DIVIDE, WITH THE FIGURES THAT SAY WHEN.** Measured while this issue was open — rows on the base, and operations per render aggregated from 18,643 scopes in `.airtable-ops.jsonl`:

| list | rows | ops per render (min / median / max) | pages at today's size |
|---|---|---|---|
| `/prs` | 41 | 1 / 15 / 19 | 2 |
| `/pos` | 37 | 7 / 8 / 10 | 2 |
| `/invoices` | 22 | 3 / 14 / 15 | 1 |
| `/deliveries` | 15 | 7 / 7 / 7 | 1 |

  The read grows in steps rather than smoothly: children come back one query per fifty identifiers, so a list crosses a step every fiftieth row and sits flat between them. **What must change before the read can divide is one of two things, and neither is cheap.** Either `canViewPR`'s ordered rules become expressible as a query — which means the gate's answer living on the base as a stored field, written by this app and kept in step, with everything that implies for a rule that reads a request's signers; or the lists accept that a page of records is not a page of rows, which means a reader seeing fewer than a page's worth on a page that is not the last, and a total that is a count of records rather than of rows they may see. **The figures above are the baseline for deciding that.** Nothing here is near it: the largest median is 15 operations and the largest list is 41 rows.
- **THE SIZE IS IN ONE PLACE AND NO SCREEN READS IT.** `LIST_PAGE_SIZE` lives in `lib/listFilters.js` and `pageOfRows` is the only thing that touches it, so the four lists agree by construction rather than by four constants that happen to match — and moving the figure is one edit with nothing to sweep. `offline/list-filters.mjs` derives every length it asserts from that constant rather than pinning the number, which was proved by moving the size to 40 and watching the check still pass while six real defects — an off-by-one slice, a clamp to the wrong end, a parameter written on the first page, a client slicing by hand, a list that stopped rendering the foot, and a noun that lost its singular — each failed it.
- **THERE ARE THREE NUMBERS IN THIS APP THAT LOOK LIKE ONE AND ARE NOT, AND THE COINCIDENCE IS WORTH RECORDING BEFORE SOMEBODY FOLDS THEM TOGETHER.** `TOOL_PAGE_SIZE` was ten when this was written, and its own note left this issue the choice: that screen is read at a phone width (#336) and its row is three short facts, where these four are read at a monitor and their rows are six columns. **#442 made it 25, the design's figure for that list, so all three carried one number** — the coincidence at its most tempting, which is why that issue put the warning above both declarations and why `offline/tool-list-view.mjs` fails a fold of the two page sizes into one constant. **#538 made it fifty and left these four at 25**, which was one edit for the reason the warning gives; `offline/asset-list-view.mjs` is the check's name since #513. #617 took it back to 25, and **#643 made both fifty, Soo's figure**, an edit to each, so the two page sizes agree again and are still two, nothing having made them one reader's page; `docs/notes/tools.md` has what fifty was read against. `/materials` has a 25 of its own and it is a THIRD kind of thing — a bound on what Airtable is ASKED for, passed into `searchMaterials`, which is why that screen has no second page and says `Add another word to narrow the search` instead. Sharing it with this one would make a decision about how tall a table is change how much of the base a search reads.
  - **AND THAT IS WHY THE TOOLS BRIEF WRITES ITS NUMBER AND THESE FOUR DO NOT.** `docs/briefs/tools-toolRecordId.md` — `asset-categories-categoryRecordId.md` since #513 — says how many printed ids a page holds in a sentence — ten when this was written, twenty-five from #442, fifty from #538, twenty-five from #617 and fifty again since #643 — and it is right to: that screen's page box selects the tool items on the page for a label run (#443; until then its print control sent the page itself), so how many are on it is part of what the screen DOES and a reader of the brief needs it to understand the action. How many rows a table shows — twenty-five when this was written, fifty since #643 — is a value the design pass owns and will move, so writing it into a brief would put it in a second place to edit and make the brief wrong the day it changes. The difference is whether the figure is a property of the feature or a property of the layout; it is not that one of the two briefs is doing it wrong.
- **A PAGE PAST THE END RESOLVES TO THE LAST ONE, AND THE ADDRESS IS REWRITTEN TO THE PAGE ACTUALLY SHOWN.** A URL is typed, edited and copied, so the parameter is a request rather than a promise. `pageOfRows` clamps, which is `pageOfToolItems`' rule; what is new here is the second half, because clamping alone leaves `?page=99` in the address bar over a screen showing page 2, and a reader who copies that link hands on a number that means nothing. `useListFilters` mirrors the RESOLVED page rather than the asked-for one, so the two agree within the mirror's own delay. **The tools screen does not do this** — its clamp is a Server Component's and rewriting there means a `redirect()` rather than a `router.replace`, which is a different mechanism on a different axis; `backlog.md` carries it.
- **EVERY NARROWING RETURNS TO THE FIRST PAGE, AND THE FIRST PAGE HAS NO PARAMETER.** Page 3 of a job's orders is a row offset into a set of rows the reader has just replaced, so every setter in the hook puts the page back to 1. The address follows for free: `listQuery` appends the page only above 1, which is #324's own convention that absence is the unapplied state — so a bare URL, a cleared one and `?page=1` are one string rather than three.
- **`Previous` AND `Next` NOW EXIST TWICE, AND THE CONDITION FOR MERGING THEM IS WRITTEN HERE RATHER THAN LEFT TO TASTE.** `lib/toolListView.js` has held both words since #339 and `lib/listFilters.js` has them now, which is two literals for one control on two axes. They are not merged because there is no module either axis owns that could hold them: `toolListView` is the tools axis's copy and `listFilters` is the document lists', and importing one from the other would make a tools screen depend on the document lists' vocabulary for the sake of eight characters. **The condition that would change that is a THIRD screen wanting them**, at which point the shared home is a paging module of its own and both axes become callers — the move `countsAsOrdered` made at its third consumer (#169). Until then the duplication is two words with no judgment behind them, and the cost of the wrong shared module is higher than the cost of the copy. What IS shared is the rule, and that is `pageOfRows` against `pageOfToolItems`: two functions, because one divides ids before a read and the other divides rows after one, which the tools module's own note settled before this issue existed. The sweep in `offline/list-filters.mjs` is scoped to the four clients and the two shared components for exactly this reason — repository-wide it would report `toolListView.js` as a stray.
- **THE FOOT SAYS TWO THINGS AND NEITHER IS THE COUNT IN THE BAR.** `N of M` beside `Clear all filters` is the FILTER's arithmetic and renders only while something is active. The foot is about the LIST: how many rows it holds and which slice is on screen, stated unconditionally, because the reader who has filtered nothing is exactly the one with nothing else on screen telling them whether they are seeing everything. **Its total counts the rows after the bar** — what is actually being paged — so the two figures differ while a filter is on and agree when it is off. Seen in a browser: `39 of 41` in the bar over `39 purchase requests · Page 1 of 2` at the foot.

### An address the list cannot show (#630)

`/prs`'s requester picker made a link name a PERSON, and a link naming somebody whose requests are outside a reader's scope is the case the issue's own sentence is about. `parseFilters` already dropped it before the browser; what the screen did with the address it arrived on was the gap.

- **THE MIRROR'S FIRST RUN RETURNED ON THE GROUND THAT "the URL already reflects the initial filters", AND THAT WAS FALSE OF EXACTLY THE LINKS WORTH WORRYING ABOUT.** The server seeded the state from the address and dropped whatever this reader's options do not hold, so a forged id or an unreachable requester stayed in the address over a screen that never applied it, until the reader's next change. A link copied from there handed on a narrowing the copier's own screen did not show — #325's ground for neither control rewriting the other. #326 closed the same gap for a page past the end and left the filters.
- **`sameQuery` IS THE QUESTION NOW: does the address already ask for the screen on it.** It compares the parameters as pairs, so neither order nor encoding is a difference and a hand-typed `?mine=1&job=…` costs nothing. A link the server narrowed costs one render more, which is the price of the address telling the truth, paid by those links alone.
- **IT ALSO FOUND THAT EVERY PAGED LINK WAS WRITTEN BACK OVER ITSELF.** `page.page === asked` compared the resolved page, a number, with the asked one, the string the address holds, so it was false for every `?page=N`. **Measured on the test base as `soo@`, with the hook swapped back to main's and then restored:** `/prs?page=2` rendered twice on main's hook and once on the branch's; a link carrying a forged requester rendered once on main's and kept the id, twice on the branch's and lost it; `?page=99` still rendered twice on the branch's and came back as `?page=2`, #326's behavior kept; a hand-typed `?mine=1&requester=…` rendered once and was left as typed; `/pos` with a forged job came back as the screen it showed. Every `/prs` render was 14 operations and every `/pos` render 9.

### The rest of the half-cent premise (#405)

`HEADER_TOLERANCE` is half a cent because both sides of the comparison are whole numbers of cents, and from #254 to this issue that sentence was enforced for one of the five figures it is about. `Calculated Total` is `SUM(Items Subtotal, Shipping Fee, Tariff, Sales Tax)`; #254 held `Items Subtotal` through the item writers and the item loop in both actions, and nothing asked the three terms summed beside it, or `Amount Due` on the other side. Both invoice actions refuse all four now, in a sentence naming the figure, and both writers in `lib/airtable/invoices.js` throw.

- **THE HOLE WAS NOT A ROUNDING NUISANCE, it was the tolerance ceasing to mean what its own docstring says.** Half a cent is chosen to sit one unit below the smallest difference the currency can express, so `> 0.005` separates a real cent from binary slop. Put `1.005` in a shipping fee and `|100.004 - 100.00|` is 0.004 — silent, on a genuine disagreement — while `0.006` fires on a difference no invoice can actually state. The mark stops being either a true positive or a true negative; it becomes a report about the third decimal place.
- **`Amount Due` IS IN THOUGH IT IS NOT A TERM OF THE SUM, and that is what the derivation asks for rather than a widening.** #254's own words are "both sides of the comparison are whole numbers of cents". The terms are one side. Holding only them moves the hole one step rather than closing it, and closing the terms while leaving the figure they are compared against would have made this file's claim false in a new way. It costs nothing real: a vendor's printed total is in cents, so the refusal catches a typo and never a document.
- **FOUR SENTENCES IN ONE CONSTANT, WHICH IS `ITEM_PRECISION_COPY`'s SHAPE AND #330's TEST.** That test asks whether two refusals are really about one fact. Here the fact is one — `isWholeCentPrice` decides all four — and only the subject differs, which is the case for one constant keyed by subject. `HEADER_PRECISION_COPY.shippingFee` IS `SHIPPING_FEE_PRECISION_COPY`, the same binding rather than a copy: #308 named that constant for the figure instead of for the request's screen precisely so this issue would import it, and said so in its docstring. The field is `Shipping Fee` on a request and on an invoice alike.
- **THE STATED TOTAL'S SENTENCE SAYS `Amount Due` THOUGH `/invoices/new` LABELS THAT CONTROL `Vendor's Stated Total`.** Both actions already answer `Amount Due is required.` on that screen, so a refusal naming the label would disagree with the refusal directly above it; and the edit screen's own label is `Amount Due (vendor's stated total)`, which is both names in one place. The brief for each screen records it, because a design that renames one has to rename the other.
- **THE ORDER OF THE REFUSALS IS ONE DECISION AND NEITHER SCREEN'S LAYOUT.** `headerPrecisionRefusal` reports the sum's terms in the order `Calculated Total` sums them and then the other side, which is the same answer whichever action asked. Taking a screen's control order would have made the other screen's arbitrary: `/invoices/new` puts the stated total last and the edit screen puts it first.
- **THE READER THIS INVENTS IS NOT #308's, AND THE EDIT SCREEN IS WHERE THEY APPEAR.** That issue's edit turn refused over a row the person had just typed. Here every save from `/invoices/[invoiceId]/edit` sends all four header figures, so an invoice that reached the base carrying an off-cent `Tariff` — which only a hand edit in the Airtable UI can now produce — is refused on an edit that changed only the vendor. **Verified rather than reasoned about** (`verify-invoice-header-precision-405.mjs`, section D): the `Tariff` control renders on that screen carrying `value="1.005"` under a label reading `Tariff`, the refusal names `Tariff` and neither of the boxes the reader was changing, the refusal writes nothing at all, and correcting `Tariff` lets the same vendor change land. So the sentence is an instruction rather than a dead end — which is the property that makes checking every submitted figure the right trade here, as it was for the edit turn.
  - **THE ALTERNATIVE WAS CHECKING ONLY WHAT CHANGED, and it needs a before-and-after the action does not have.** It would also let a save write the header while leaving a term of the total off the cent, which is the state this issue exists to remove.
  - **THE BROWSER IS NOT A FIRST LINE OF DEFENSE ON EITHER SCREEN, and working out why took finding the mechanism rather than observing the two screens disagree.** All eight controls carry `step="0.01"` and no `min`, and neither form sets `noValidate`, `formNoValidate`, `step="any"` or an `onSubmit` — grepped. What decides it is the STEP BASE: for `input type=number` HTML takes it from `min` when present and **from the `value` CONTENT ATTRIBUTE otherwise**, so with no `min` the constraint asks whether a figure is a whole number of cents *away from whatever that attribute holds* rather than away from zero.
    - **`/invoices/new` binds these four to React state, which keeps that attribute equal to the current value** — measured, it goes from `""` to `"1.005"` the moment the value does. The base follows the figure, so the figure always sits on it and `checkValidity()` is true for anything typed. The constraint is vacuous there.
    - **The edit screen renders them with `defaultValue`, so the attribute is whatever the record loaded with and never moves** — measured, it stays `"0"` however the property changes. **Proved rather than inferred:** giving that same control a `min="0.005"` with the value and the step untouched makes the mismatch disappear, and removing it brings the mismatch back.
    - **#673 bound the edit screen's four to state as well**, because the totals question reads them as they are typed, so this bullet and the next describe the edit screen before that issue. Measured after it: the attribute follows each typed figure and `1.005`, `2.005`, `1.01`, `1.00` and `12.34` all pass, as on `/invoices/new`.
  - **WHICH MEANS THE EDIT SCREEN'S CONSTRAINT INVERTS ON EXACTLY THE RECORD THIS ISSUE IS ABOUT.** An invoice storing `Tariff` of `1.005` renders that as the content attribute, so the base becomes `1.005`, and the browser then **accepts `1.005` and `2.005` and refuses `1.01`, `1.00` and `12.34`** — measured, all five. It admits the off-cent figure and blocks every repair of it. The earlier reading of this, that the browser catches the bad value and focuses the right box, is true only while the stored figure is itself on the cent, which is the case that needs no catching. `docs/notes/backlog.md` carries what to do about the controls, because whether these four may hold a negative is a product question this issue did not ask.
  - **SO THE APP'S REFUSAL IS THE ONLY CORRECT CHECK ON BOTH SCREENS**, rather than the backstop behind a working control. On the create path nothing else fires at all; on the edit path what else fires is wrong in both directions on the one record that matters. And a Server Action is directly callable whatever the page rendered — CLAUDE.md's re-authorization rule is the same fact one axis over — so the action is where this has to be regardless of what any control does.
- **TWO LAYERS, NOT #308's THREE, AND THE MISSING ONE IS THE FREEZE.** That issue's third layer was `createPOItem`/`createPO` writing a request's figures into a document about to be emailed to a vendor. An invoice is snapshotted into nothing, `Calculated Total` is an Airtable formula, and the other writer on `Invoices`, `setInvoiceDelivery`, carries no figures — nor did `linkInvoiceToPO`, the second one until #492. So the layers are the actions with words and the two service writers with a throw.
  - **THE ISSUE BODY SAYS `lib/airtable/invoices.js` THROWS AND THERE ARE TWO FUNCTIONS IN IT THAT DO.** `createInvoice` writes all four; `updateInvoice` writes any subset, and `isWholeCentPrice`'s abstention on `undefined` is what lets one guard serve a partial update — the callers that write only `paidDate` or only `varianceFlag` are asking about nothing and are refused nothing.
- **A SIDE EFFECT WORTH NAMING: `Tariff` and `Sales Tax` could be written as `NaN`.** Both actions coerce with `tariff ? parseFloat(tariff) : null`, so a non-numeric value posted directly became `NaN` on the record. `isWholeCentPrice(NaN)` is false — `Number.isFinite` is the first half of it — so that now meets a sentence instead. Not the issue's subject, and not a state the `type="number"` control can reach, but the guard closes it on the way past.
- **THE BASE NEEDED NO REPAIR, COUNTED RATHER THAN ASSUMED.** Of 22 invoices: `Amount Due` set on 22, `Shipping Fee` on 22, `Tariff` on 2, `Sales Tax` on 2, and **none of the 48 values is off the cent**. #308's census said the same of the three terms and this issue re-ran it over all four. No seed or verification fixture writes a sub-cent figure either — `61.05`, `118.8`, `866.05` and `1810.8` are the only non-integers among them and all four are whole cents — so nothing that was green before this guard is refused by it.
- **THE CHECK GOES IN `offline/invoice-header-tolerance.mjs` RATHER THAN A NEW FILE**, on that file's own stated rule: a threshold and the thing that makes it correct should fail together. It already asserted the item half of this premise at both levels, so the header half sits beside it. **The figures are asserted BY NAME at both levels**, because the mutant is dropping one of the four rather than all of them — `Tariff` carries a value on 2 of 22 invoices, so a count reading three is what nobody would notice.

### Giving each charge in the order breakdown its ordered quantity (#408)

**Retired by #660** with the list it gave a denominator to; a quantity variance's own figures say what was ordered now (`VARIANCE_COPY.quantityFigures`).

Each line under an order on `/invoices/[invoiceId]` carried the quantity this invoice charged against that order and nothing beside it, so `5 EA` read the same whether the order asked for 5 or for 500. The line now carries that quantity over the ordered quantity of the `PO Items` rows it charges on that order. The rule, the sum and the words are `lib/invoiceOrderBreakdown.js`.

- **THE DENOMINATOR WAS ALREADY IN THE PAGE'S HAND, MEASURED RATHER THAN ESTIMATED.** `getInvoiceReconciliation` calls `getPOItemsForReconciliation` over every invoice item that names an ordered item — the same set `ordersNamedByFoldedItem` walks — and that reader already maps `Qty`, which #232 used and this module now needs. `findByRecordIds` passes no `fields`, so the whole record was already coming back: **zero extra Airtable operations and zero extra bytes.** What was missing was only that the level was read and thrown away, which is `orderedItemsByInvoice`'s shape from #256 one function along, and the reason that shape exists — a function that does not hand back what it read makes the next caller read it again.
- **IT TRAVELS AS A MAP AND NOT AS A FIELD ON THE RECONCILIATION ROW, AND THAT IS THE DECISION.** #232 took `ordered` OFF those rows deliberately: nothing on the delivery side of this screen states what was ordered, and `/pos/[poId]` answers it. `lib/invoiceDeliveryEntries.js` reads the same rows, so putting the figure back on one would place it in front of the section that was cleared of it — a later editor would find it there with nothing saying why not. `orderedQtyByOrderedItem` goes to `chargesByOrder` and to nothing else.
- **THE SUM IS OVER DISTINCT ORDERED ITEMS, AND THE SHAPE THAT NEEDS IT IS REACHABLE THROUGH THE APP.** `lib/prItemMerge.js:mergeKey` holds `Remark` and the quotation; `lib/invoiceItemFold.js:foldKey` holds neither. So two request items differing only in their remark survive the merge as two `PR Items`, `lib/poGeneration.js` snapshots them one-for-one into two `PO Items` on one order, #18's cache gives both the same `Materials` row, and the price is equal because it is part of the merge key — one folded invoice item then covers both. The fold is strictly the coarser unit. **Run rather than argued** (`verify-order-breakdown-408.mjs`, section A): `mergeIdenticalItems` is asked, its output is what gets written, and the two ordered items are read back off the base sharing one material and one price. The control runs in the same section — two rows agreeing on everything merge to one — because a merge that never merges would make the observation vacuous.
- **BOTH FIGURES ARE ACCUMULATED IN ONE LOOP UNDER ONE TEST, WHICH IS AN INVARIANT AND NOT AN ARRANGEMENT.** A row with no `PO Item` leaves the numerator and the denominator in the same pass. Written as two walks, one could admit a row the other refused and the line would read `7 of 15` with the two figures counted over different sets. That row still says nothing of its own, which is the silence `lib/deliveryStatus.server.js` and `lib/poDocuments.js` both keep for the same row: #278 removed the one sentence this app had about a charge with no ordered item behind it, and the numerator has omitted such a row since — this issue puts a whole beside a part that was already partial rather than creating the gap.
- **THE UNIT IS WRITTEN ONCE, AFTER BOTH FIGURES.** `Invoice Items."Unit"` is a frozen copy of the linked `PO Items."Unit"`, so the two figures are in one measure by construction and a disagreement means the wrong ordered item was picked — a different fact with its own home. `5 EA of 10 EA` would assert two measurements that happen to agree; `5 of 10 EA` states one measure with a part and a whole on it, which is `FILTER_BAR_COPY.count`'s shape for the same relation. Pinned by COUNTING the unit in `offline/invoice-order-breakdown.mjs` rather than by matching the sentence, because the two-unit form contains the one-unit form's terms.
- **`of` CARRIES THE SCOPE, WHICH IS WHAT `docs/briefs/_shared.md` ASKS OF A LINE HOLDING TWO OF THEM.** The numerator is this invoice's and the denominator is the order's. `N of M` puts the part inside the whole, so which figure belongs to which document is read rather than counted, and no label is needed to say it. **What the line deliberately does not say** is what is left to invoice: a sibling invoice may already have charged the rest, `PO Items."Invoiced Qty"` is the figure that would answer it, and that is the order's cross-document total and `/pos/[poId]`'s.
- **AN UNRESOLVED WHOLE IS ABSENT RATHER THAN ZERO.** A charge whose ordered items yield no numeric `Qty` renders exactly as the line rendered before this issue. A whole of `0` is a figure and is printed; `null` is not. On this base neither is reachable — 0 invoice items have an empty `PO Item` and 0 ordered items have a blank `Qty`, counted 2026-09-18 — so this is a crash guard on a hand edit, in the shape #278 left the rest of the module.
- **THE BASE COULD NOT SHOW THE FEATURE, WHICH IS WHY THIS ISSUE HAS A CREDENTIALED SCRIPT AT ALL.** Counted 2026-09-18 over 22 invoices, 24 invoice items and 39 ordered items: exactly ONE invoice turns the list on (`HYE-INV-260911-12`), and its three lines read `60 of 60`, `25 of 25` and `120 of 120` — every denominator equal to its numerator, so a screen with the feature and a screen without it are indistinguishable there. No folded item anywhere covers two ordered items on one order. `verify-order-breakdown-408.mjs` creates a partial charge and a summed whole, reads them back through the production path, **fetches the rendered page and asserts both lines out of the HTML**, then deletes everything inside the same run — it reuses one order and one of its ordered items and writes on neither, and no path through it leaves rows on the base while a person decides something.

### Showing the order breakdown when the charges are split differently (#409)

**Retired by #660** with the list.

`chargesByOrder` decided whether the breakdown appears by comparing the SET of orders each folded item named, so an invoice whose items all named the same two orders stayed silent however unevenly they were divided between them. The comparison now takes each item's SPLIT — the orders it names and the proportions its quantity divided among them. The key is `lib/invoiceOrderBreakdown.js:splitSignature`.

- **THIS IS NOT #232 AND #233 BEING UNDONE, AND THE DISTINCTION IS WHERE THE ISSUE STANDS.** What those two removed is A SINGLE ANSWER RESTATED ONCE PER ITEM — an invoice fact printed once per row it touched, a delivery named once per item of the invoice that matched it. Items that divided themselves differently across the same orders are not a single answer: one went 10 and 3, the other 2 and 11, and nothing else on the screen holds either figure. The repetition rule is untouched; what changed is which invoices fall under it.
- **#408 HAD TO LAND FIRST, AND NOT FOR A MECHANICAL REASON.** While a line carried a bare quantity, two lines under one order carrying different quantities really were one answer restated — the quantity is in the items table directly above. The denominator is what makes them say different things, so the ground for silencing them went with it. An issue ordering that looks like a dependency is a dependency of the ARGUMENT here rather than of the code.
- **THE REDUCTION IS BY THE GREATEST COMMON DIVISOR, AND WHAT IT BUYS IS THE ABSENCE OF A CLAUSE.** A one-order item's vector has one component and reduces to `1` whatever the quantity, so a one-order invoice is silent by construction. The raw per-order quantity does not have that property — `A:10` beside `A:20` differs — and an invoice whose every item sits on one order would then draw a list repeating the items table exactly. The five cases (one order; one item split; all split alike; different orders; same orders split differently) fall out of one comparison with no case for a corrective order, which is the same property the set-only rule had and the reason to keep the shape.
- **NO FLOAT REACHES THE KEY, WHICH IS A FACT ABOUT THE BASE.** `isWholeQty` is `Number.isInteger` and `assertWholeQty` guards every writer of a quantity into an item table — `createItem`/`updateItem`, `createPOItem`, `createInvoiceItem`/`updateInvoiceItem` — so quantities are integers, their sums are integers, and the reduction is integer arithmetic end to end. Counted 2026-09-18: 0 non-integer quantities across 24 invoice items and 39 ordered items. A hand-edited fraction is compared UNREDUCED rather than rounded, which can only tell two items apart and never merge them — and telling them apart turns the list on, which states a fact rather than hiding one. No tolerance and no chosen precision anywhere.
- **TWO INVARIANTS, MEASURED RATHER THAN ARGUED, AND BOTH HELD IN `offline/invoice-order-breakdown.mjs`.** Over every pair of integer vectors up to (12,12) — 28,561 pairs — reduced-equality and proportionality agree exactly, so the reduction merges the proportional class and nothing else; there is no accidental collision to find. And raw-equal never becomes reduced-different, so **the reduction only ever merges**. Separately, the order ids stay in the key, so two items whose sets differ cannot sign alike: **nothing listed before this issue goes silent after it.**
- **WHERE THE PREMISE BREAKS, NAMED SO THE NEXT PERSON DOES NOT HAVE TO FIND IT.** `same ratio, one answer` is not the same claim as `same line`, and the gap is the denominator. Two items each split 2:1 across A and B, one ordered 10 and 100 and the other 1000 and 10, read `10 of 10` and `5 of 100` against `20 of 1000` and `10 of 10` — one exhausted A, the other exhausted B, and this rule is silent. That is ordinary data rather than a corner, since two materials on two orders carry their own ordered quantities. **The condition for revisiting is a reader shown to need `which order is used up` on THIS screen**, and the answer would then be a figure rather than a trigger: the honest one is `PO Items."Invoiced Qty"` across every invoice, which is `/pos/[poId]`'s.
- **THE DENOMINATOR WAS CONSIDERED FOR THE KEY AND REFUSED, AND THE DECISIVE TEST WAS A ONE-ORDER INVOICE.** Signing `5 of 5` apart from `5 of 50` is a real argument — those lines are not one answer. It fails because it signs them apart ON ONE ORDER too: two items of 5 against ordered quantities of 5 and 50, charging a single order, would draw a list that repeats the items table line for line, and #409's own sentence is that an invoice charging one order stays silent. It is also the wrong KIND of fact — an ordered quantity belongs to the order and is identical for every invoice charging it, so it says nothing about how THIS invoice divided anything. **If it is proposed again, run it against a one-order invoice**; the proposal is built and run as the third mutant in `offline/invoice-order-breakdown.mjs` so the refusal is executable rather than a paragraph.
  - **ONE REACHABLE CASE ESCAPES THE ONE-ORDER SENTENCE, AND THE REPAIR BELONGS TO THE VALUE RATHER THAN TO THIS JUDGMENT.** A zero-quantity invoice item signs `A:0` where a real charge signs `A:1`, so a one-order invoice mixing the two draws a list. The qty control is `required` with no `min`, so a typed `0` reaches the base; there are none on it (counted 2026-09-18). Both repairs INSIDE the key were worked out and both NARROW the judgment somewhere else — dropping zero shares from the key silences an item that touched an order its neighbour did not, and dropping zero-total items silences an item that named an order alone — and this issue only widens, so neither was taken. **What closes it with no change to the judgment is refusing the quantity**, which is `docs/notes/backlog.md`'s entry beside #405's `min` finding: `isWholeQty` admits `0` and it is the only test any quantity meets. Whoever fixes the value should know this key follows it — a `0` that cannot be written is a signature that cannot read `A:0` — and should not reach for the two narrowing repairs above.
- **THE BASE COULD NOT SHOW ANY OF IT, WHICH IS WHY THERE IS A SECOND CREDENTIALED SCRIPT.** Counted 2026-09-18: one invoice charges more than one order and it is listed already because its order sets differ, so this issue turns nothing on that was not already on; and no invoice has two folded items on one order with different quantities, so even the raw-versus-reduced distinction is unobservable. `verify-order-breakdown-409.mjs` builds three invoices through the app's own paths — one listed, two silent — reads the judgment back through the production path, fetches all three pages and asserts the exact lines present on one and ABSENT on the other two, then deletes everything inside the same run. The two silent pages are asserted to still name their orders, because a page that failed to render would satisfy every absence on its own.

### Drawing the invoice file beside the form (#422)

Every field on `/invoices/new` transcribes something printed on the vendor's document, and the document was not on the screen: it was attached, read for an order number, and then stood as a filename while the reader worked from a second window. The file has its own column now, to the left of the form — a box that takes the file and then holds it. The rendering is `app/components/FileFrame.js`, which is #331's frame moved out of `FileViewer.js` unchanged; the classes, the breakpoint and the box's one sentence are `app/invoices/new/filePane.js`, whose header carries the arithmetic.

- **THE FILE IS IN TWO PLACES BEFORE SUBMIT AND THE PANE USES THE CHEAPER ONE.** `handleInvoiceFileChange` has the browser's own `File` and uploads it to Vercel Blob in the same handler, so by the time anything renders there is a public Blob URL as well. The pane draws `URL.createObjectURL(file)`: it costs no request, it is ready before the upload finishes rather than a second later, and it dies with the document instead of being an address that exists. The Blob URL would also have brought #140's measured naming defect along — Blob's own `Content-Disposition` carries the random suffix — which is why `uploads-and-drafts.md` already keeps these three pre-save previews off the file route.
- **`/api/files` IS NOT AN OPTION AND THAT IS STRUCTURAL.** The route takes `{axis, documentId}` and re-reads the record per request, gating the invoice axis on `getVisibleInvoiceIds`. There is no `Invoices` row until this form is submitted, so there is no address to build and nothing for a gate to answer about. **No new route was added either**, which is what keeps this issue out of the authorization surface entirely: an object URL is reachable only from the document that minted it.
- **THE FRAME MOVED RATHER THAN BEING COPIED.** How a file is drawn — an image for a photograph, a frame for a document, neither for a type that would open a download dialog, and a sentence under the frame because nothing can detect that a document failed to render — is one rule, and it now has two callers. The move was diffed character for character and the body is byte-identical; the export sits below the declaration so it could stay that way. `offline/file-route.mjs` follows it: the clause that pinned `documentHint` inside the viewer now reads the frame's own module AND requires the viewer to render `FileFrame`, so neither half can pass while a reader sees nothing and is told nothing about it. **#433 drew a PDF in the app rather than in a frame, so the standing sentence is gone** and the check pins each failure sentence where its failure is seen instead — `uploads-and-drafts.md`, "Drawing a file".
- **THE PANE HAS NO CONTROLS, AND THE DOWNLOAD CHECK IS WHAT SAYS SO OUT LOUD.** `offline/file-route.mjs` holds `download` to exactly one attribute in `app/`, in the viewer. That is the right answer here for a reason of its own rather than by deference: the reader picked this file off their own disk seconds ago, so there is nothing to save. The same goes for a title — the file section names the file a few centimetres to the left. **Since #433 the pane has a toolbar** — the page in view, the zoom, `Fit width` and `Rotate` — and still no title and no download, for the same reasons.
- **A TYPE THE FRAME WILL NOT DRAW GETS NO PANE, WHERE THE VIEWER GETS A SENTENCE.** `notViewable` exists because a viewer somebody opened may not open empty. Nobody opens the pane, so it owes nothing, and half a screen of empty column carrying `download it to open it` would answer a question the reader did not ask. The file control offers PDF, JPEG and PNG, so this is a state a reader arrives at rather than one the screen offers.
- **THE BREAKPOINT IS `xl` AND THE COLUMN IS `38rem` BECAUSE THE FIRST ARITHMETIC WAS WRONG.** 1280 leaves 1216 inside the page's `p-8`, and 42rem to the form looked right because the container is `max-w-2xl`. Measured in a browser, the form is **608px** at 1279 — the 42rem cap less that same padding — so a 42rem column put the padding outside the form and handed it 672: crossing the breakpoint widened every field by 64px. At `38rem` the form measures 608 on both sides of the boundary and nothing inside it reflows; the pane gets 576, measured at 561 with the scrollbar this form always has — at 1280 the pane sits at x=32 and the form at x=625, and at 1440 the pane widens to 721 and the form moves to x=785. At `lg` the same subtraction leaves 320, which is not a document.
- **THE PAGE WIDENED THROUGH `:has()` WHILE THE COLUMN WAS CONDITIONAL, AND THAT WENT WITH THE CONDITION.** The container is in `page.js`, a Server Component that also renders the heading (and rendered the direct-purchase notice until #674), while whether a file is attached is client state inside `InvoiceForm` — so the container carried `xl:has-[[data-invoice-file-pane]]:max-w-[96rem]`, one class reading the pane's own data attribute, rather than the heading being moved into the client to let one component hold both. Worth keeping in this record because the trick is the answer whenever a server-rendered container has to follow client state: the attribute and the selector are one string that cannot be bound as one, since a Tailwind class is matched in the source as a literal, so they belong on adjacent lines with a comment saying so. Here the box made the column unconditional and the container is simply wider at that width.
- **THE DOCUMENT IS THE LEFT COLUMN AND THE FORM THE RIGHT, AND THE KEYBOARD ORDER IS THE OTHER WAY ROUND.** The sides decide nothing about the widths — the form keeps its 38rem and the pane takes what is left, either way — so what they decide is reading order: the source on the left, the transcription of it on the right. The FORM still comes first in the document and the pane is placed into the first column by hand, which is a deliberate mismatch between visual position and focus position. Reordering the elements instead would need no placement classes at all, and it would put a PDF frame between the reader and every field of the longest form in the app: a browser's own viewer is several focusable controls rather than one stop, and the pane has nothing to fill in. So the pane is first in the order things are read and last in the order they are reached, and the one element whose two positions disagree is the one nobody acts on.
- **THE COLUMN STARTED OUT CONDITIONAL, AND WHAT CLOSED THAT IS MAKING IT THE CONTROL.** It was drawn when a file was attached, which is what `_shared.md`'s rule about not reserving space for a conditional asks for — and the cost was that the page widened under the reader at the moment of attaching, moving the form sideways: measured at 1440, from x=409 to x=785. Two repairs were written down and neither was taken, because the third one was better than both: **the box is the file control now**, standing empty at the document's exact size and taking a file dropped on it or opening the dialog when clicked. An empty control is not a reserved space — it is the normal state of a control — so the rule is satisfied rather than traded against, the columns are drawn from the first paint, and the form never moves at all. The conditional thing is what the box HOLDS.
- **THE BOX AND THE DOCUMENT ARE ONE RECT, AND THE FIRST CUT WAS 24PX OFF.** The empty box carries `FileFrame`'s own `mt-4 min-h-0 flex-1`, and that was taken to be enough: measured at 1440 it was not — the box 792 tall and the PDF frame that replaced it 768, the difference being the standing sentence `FileFrame` puts under a document inside the same column. An image has no such line and was drawn at 792. It was left and written down as the cost of not editing a shared frame, and #422's body then fixed the size as part of what the issue is: an empty box at the document's size, and the document in the same place at the same size. **The repair is a slot in the pane rather than an edit to the frame.** `FILE_SLOT` holds whatever is drawn, and in the two states that have no sentence — the empty box and an image — it keeps the sentence's line empty with `pb-6`, which is `mt-2` plus a `text-xs` line, 24px. Measured afterward at 1440 the box, the PDF frame and the image's container are each top 80, left 32, 721 × 768, and at 1280 — the narrowest pane the breakpoint allows — each is 561 × 768 with the sentence at 16px, one line. **What would reopen it is the sentence wrapping** at the narrowest pane, which a type change could do; the module header says the fix then belongs in the slot and not in the frame six other surfaces share. **#433 removed the sentence and put the pane's toolbar under the file**, so the reserved row is the toolbar's now: `FILE_SLOT_TOOLBAR_ROOM`, `pb-11`.
- **THE BOX STOPS TAKING DROPS ONCE IT HOLDS A DOCUMENT, AND THE FILE CONTROL UNDER IT IS THE ANSWER.** A frame is another document: a file dropped on it goes to the browser's own viewer and nothing in the page can intercept it. So the control sits under the box in every state rather than appearing with the file — which is also part of what keeps the box one size, since a control that appeared would take its line out of the box the moment a document arrived. It is the browser's own file input, which means no second way to replace a file and no word coined for one. The drop handler is on the column rather than on the box, so a drop outside the frame still reaches the form — observed with a drop dispatched on the column while a PDF was showing, which replaced it with the dropped image. **The first half is untrue since #433**: the file is drawn in this document now, so a drop on it reaches the column's handler and replaces it. The control stays under the column for the other reasons given.
- **ONE CONTROL, TWO PLACES IT IS DRAWN, AND ONE FUNCTION EVERY FILE ARRIVES AT.** Below the breakpoint the input is in the `Invoice File` section where it has always been; above it, under the box. Only one of the two is ever visible, each inside something the other width hides. All three ways in — either input, or a drop — call `acceptFile`, so the size guard, the preview, the upload and the detection are one sequence with three doors rather than three sequences.
- **A DROP ASSIGNS ITS `FileList` ONTO THAT INPUT.** Without it the control beside a dropped document reads `No file chosen` while the section opposite says the file is uploaded — two controls on one screen disagreeing about what is attached. The input carries no `name`, so nothing is submitted from it either way; the form's own hidden fields carry the url. **That rule had two gaps, closed on #433's branch, and one function now covers all three cases** — `showHeldFile`, which puts the file the form holds on both inputs:
  - **A canceled dialog.** Reopening the control over an attached file and dismissing the dialog left the pane and `Uploaded …` describing the file while the control read `No file chosen`: Chromium empties the input and fires `change` with no file, and the handler returned. The form's state was right and the control was wrong, so the control is what is corrected. **The control below the breakpoint did the same, and did it before #422** — the handler returned on an empty list then too, with `Uploaded …` already beside it.
  - **The control the other width hides.** A pick goes through one input only, so the hidden one kept naming an older file or none — measured: after a pick below the breakpoint and a drop above it, the hidden control still named the first file, which is what a reader would see the moment the window crossed 1280px. Every accepted file now goes on both, which is what makes `renderFileInput`'s `nothing here for the two to disagree about` true rather than false.
  - **Why handing a file back is safe inside the handler, measured rather than assumed.** Assigning `files` from script dispatched neither `change` nor `input`, so nothing is uploaded again and detection does not run again: the upload and detection counts stayed where they were across every restore, and the only events were the ones the cancel itself fired.
  - **The form holds the `File`, never a `FileList`.** In Chromium a control keeps the very list it is given — after `input.files = list`, `input.files === list` — and emptying the control empties that list in place, the `DataTransfer` it came from included. A list held and handed out once would be empty at the second cancel, so `fileListOf` builds a new one for every hand-off.
  - **What was seen, and where.** Chromium only, with the cancel reproduced by emptying the input and dispatching the `input` and `change` a cancel fires, since a native dialog cannot be dismissed from a script; a real dismissal was not driven. Whether Firefox or Safari empties the input on a cancel was not looked at; in a browser that keeps the file, no empty `change` arrives and nothing here runs.
- **WHAT THE SECTION KEEPS AT A WIDE VIEWPORT IS WHAT IT SAYS, NOT WHAT IT DOES.** The heading, the line saying why a file is required, the upload's own state and the detection message stay in the text column. That is not only placement: the detection message runs to three lines and changes length, so under the box it would resize the box every time a file was attached, which is the one thing the reserved box exists to prevent.
- **UNDER BOTH TABS, AND THAT FOLLOWS FROM WHAT A TAB IS HERE.** The tab reorders four blocks and does nothing else, which `docs/briefs/invoices-new.md` calls the outermost structure of the screen. A pane that came and went with the tab would make the tab mean more than order, and would take the document away mid-transcription from anyone who switched. A file attached last on `Manual Entry` gets a pane it has less use for; that is the cost of there being one rule, and it was weighed rather than overlooked. **#327 removed the tabs**, so the question no longer arises: the form has one order, the file section first, and the pane never followed the tab.
- **THE PREVIEW RIDES ON `invoiceFile` SO THE PANE AND THE FILE SECTION CANNOT DISAGREE.** One state object, so every path that replaces it carries both the address and the content type forward or drops both. The split that falls out: a file refused for its size leaves no pane, because `refuseOversizeUpload` throws before the address is minted and the form is then holding nothing it could attach; an upload that fails over the network keeps it, because the file is fine and the retry is to pick it again. The address is minted as the second statement inside the try, after the guard `offline/upload-limit.mjs` pins as the first.
- **ONE OBJECT URL AT A TIME.** A replacement revokes the previous address in the handler before anything else, and an unmount effect revokes the last one. Verified in the browser: after a swap, `fetch` of the old address throws.
- **WHAT THE BROWSER SHOWED, INCLUDING A CONTROL THAT WAS READ WRONG.** A three-page PDF pages inside the pane — the built-in viewer's toolbar reads `1 / 3`, its sidebar holds three thumbnails, and the page text renders. **The first two PDF attempts drew an empty frame, and so did the app's existing file viewer on an invoice's own page**, which was taken for a browser with no PDF support and was in fact a cold plugin: both painted on a later attempt, in the same session and the same browser. The conclusion to carry is about the evidence rather than the frame — a blank frame is exactly the state `documentHint` existed for, and it looks identical whether the browser cannot draw a document or has not drawn it yet. #433 removed both the frame and the sentence.
- **WHAT IT COST THE BLOB STORE.** Five objects, 100,934 bytes, all orphans — a file picked on this form is uploaded whether or not an invoice follows, which is the one orphan source `uploads-and-drafts.md` describes as surviving by design. No Airtable record was created or deleted for this issue.

### One order of blocks on the invoice form (#327)

`/invoices/new` opened on two tabs, `PDF Upload` and `Manual Entry`, that changed nothing but the order of four blocks — the file section, the header fields, `Items` and the totals. The form has one order now, the file first, which is the order `PDF Upload` drew; that was the default tab, so on the screen most readers saw, nothing moved but the row of tabs. What the screen carries is in `docs/briefs/invoices-new.md`; this is what was checked before the tabs went and what their going showed.

- **THE TAB HELD NOTHING BUT THE ORDER, AND THAT WAS COUNTED RATHER THAN TAKEN FROM #46's COMMIT.** `activeTab` was one `useState("pdf")` with two readers: the buttons' styling and the branch that chose the order. No URL parameter carried it — `page.js` read `recorded` and `job` — #272's arrival line, which #674 removed — and nothing else — nothing stored it, and neither `detectAndApplyPOs` nor its `pristine` test read it. So detection applies and backs off exactly as it did, and what a reader can no longer do is ask for the second order.
- **SWITCHING DID LOSE WHAT WAS TYPED, IN ONE FIELD — MEASURED BEFORE THE TABS WENT.** The two branches rendered the same four blocks at different positions and with no keys, so React matched them by position and remounted what was inside them on every switch. A field bound to state came back holding its value; `Due Date`, the one field that keeps its value in the element rather than in state, came back empty — a date typed on either tab was gone after a switch in either direction, while `Vendor Invoice #` kept `V-12345` across the same switch. So the brief's `switching never loses what is typed` was false for that field. Nothing carries forward: with one order there is no switch, and `Due Date` stays uncontrolled.
- **TWO SENTENCES WERE TRUE IN ONLY ONE OF THE TWO ORDERS, AND NEVER IN THE DEFAULT ONE.** Detection's back-off message ended `Select manually above if needed.` (#57), and the direct-purchase modal's vendor refusal read `Pick the vendor at the top of the form first.` (#272). Both put the header above the file section, which is `Manual Entry`'s order — and the default tab had been `PDF Upload` since #46, merged the day before #57. So removing the tabs is not what made them false: each was false on the screen most readers saw, from the day it was written. The tabs let two orders share sentences that were true in only one, and nothing on either tab could say which order a sentence had been written for — which is evidence for what this issue removes, not a side effect of removing it. The first says `below` now; the second was `Pick the vendor on the form first.`, which says where the field is without placing it, until #674 took the modal.
- **THE MODAL'S REFUSALS START WITH THE FILE.** `directPurchaseBlocked` follows the order a reader fixes things in, and the form starts with the file, so its refusals do too: the file, then the vendor, then the Job. It named the vendor first, on a comment that placed the vendor at the top of the form — the same premise as the second sentence above. Observed at 1440: with neither a file nor a vendor the modal says `Attach the vendor's invoice first — the record is that document.`, with a file and no vendor `Pick the vendor on the form first.`, and with both `Pick the job it was bought for.`, `Record it` disabled at each. `createDirectPurchaseAction` asked the same function, so the action's first refusal moved with the modal's. The modal, `directPurchaseBlocked` and the action went with #674.
- **THE CHECK HELD A TAB LABEL AS ITS PROOF OF REACH.** `offline/no-free-text-item.mjs` proved its literal walk read the form by finding `Manual Entry`, so removing the label failed it for a reason unrelated to free-text items. It finds `/api/invoices/detect-po` now — a route, which a design pass does not reword. `Manual Entry` matches nothing among the form's literals on this branch.
- **WHAT EACH WIDTH LOST, MEASURED AT 1440 AND 1024 BEFORE AND AFTER.** The row of tabs went at both, and the `Invoice File` section starts where it stood: its heading at y=88 instead of 151, the vendor field 63px higher. From 1280px up the section carries the upload's state and detection's message and no control, and the column beside the form never followed the tab — the same rect before and after, x=32 and 721 × 836 at 1440. Below 1280px the section holds the control, which is the form's first keyboard stop now where `PDF Upload` was; the arrangement gone at that width is `Manual Entry`'s, which put the control just above the submit button.
- **THE WAY `Manual Entry` WAS USED STILL WORKS, AT BOTH WIDTHS.** Vendor, order, quantity, both dates and the stated total typed first, then the file — dropped on the column at 1440, picked through the section's control at 1024. Every typed value stayed, `Due Date` on the same element; detection backed off as it always has and said `Select manually below if needed.` from above the order picker (y=172 against 268 at 1440, 200 against 296 at 1024); and the submit button read `Create Invoice`. The same file attached first auto-filled the vendor, the order and its first ordered item at both widths, with the message, the fields and the one-operation `detect-po` call the unchanged form gave before any edit.
- **TWO READMES USED THE TABS AS THEIR EXAMPLE.** `docs/briefs/README.md` and `docs/briefs/strings/README.md` each named `/invoices/new` being two tabs as one of the 28 facts #288 moved into the briefs. The example went and the figures stayed, since they are still what #288 measured.
- **WHAT IT COST.** Six Blob objects, 5,981 bytes, all orphans for the reason the #422 section gives above. Airtable was read and not written: nothing was submitted.
### Naming an invoice's variances and its entry as the design does (#623)

**#640 retired `Delivery variance`**, word and key, with the pairing it compared against; the other names here stand. **#673 took `⚠ Totals differ` off every saved invoice** — the list row, the order's page, the detail's totals box: the forms say it while the figures are typed, and the detail states the reason a saved difference was given.

The screens said `⚠ Check the total`, `⚠ Order variance` and `Mismatch`, one stored flag stood for an item's price and its quantity together, the base called both an invoice's own disagreement and an item's `Variance Flag`, the vendor's figure was `Amount Due` on the field and three names on screen, and `Invoices` held no moment at all. This issue takes the three-way match's words — the invoice against the order, against the delivery, against itself — the names under them, and the moment the design shows beside who entered an invoice.

- **FOUR NAMES, AND THE ITEM'S FLAG IS TWO.** `Price variance` is an item's unit price against its order's, `Quantity variance` what every invoice has charged against one ordered item past what it ordered, `Delivery variance` an invoice item against what the delivery linked to its invoice brought of the same ordered item, flagged when it brought less — that invoice and that one delivery, never a sum across invoices or deliveries (`Mismatch` until here), and `Totals differ` the vendor's `Invoice Total` against our `Calculated Total`, with `Totals agree` when that passes. The app already judged price and quantity apart and stored the union; they are stored apart now (`Has Price Variance`, `Has Quantity Variance`) by one predicate each, `checkPriceVariance` and `checkQuantityVariance` — the second new, where three writers had compared inline and one of them read a blank ordered quantity the other way. Each badge names its cause, which `⚠ Order variance` could not, since the flag behind it recorded none.
- **AN INVOICE ITS DELIVERY COVERED IS `Matched`, AND AN ORDER STILL `Delivered`.** The invoice axis's complete state shared the order axis's key and word, `delivered`, on #169's ground that the two asked one question. They do not: the invoice's answers whether it was matched to a delivery that covered it — the three-way match's answer — and the order's how much of the order has been delivered. So the invoice's is `Matched` under the key `matched`, `Awaiting delivery` and `Delivery variance` stay, and the order axis is untouched; `offline/delivery-status.mjs` holds that the two keys and words stay apart and that `Awaiting delivery` stays shared.
- **THE GRAMMAR #179 ARGUED FOR IS GONE, AND WHAT IT PROTECTED SURVIVES.** That issue made the totals word an instruction so it could not read as a third state. `Totals differ` is a state with the verb as its answer; the instruction is the sentence under the totals, which names both figures and which is whose and leads with the badge's words. The form says the same pair: `⚠ Totals differ — …` or, once an Invoice Total is typed and it matches, `Totals agree` — the design's form draws that line (`niMatch`), and a stored invoice whose totals agree carries no mark, as an invoice with nothing wrong carries none.
- **`Amount Due` WAS ONLY EVER THE VENDOR'S FIGURE, SO IT IS `Invoice Total`.** Read before the rename: the field is written by both invoice actions from the one control, compared by the totals check, refused off the cent by `headerPrecisionRefusal`, and drawn on the detail, the list and both forms — nothing on the payment side reads it, and no field on either base references its id. `Amount due` is said on no screen: it is the same figure. Labels keep their surroundings' case — `Invoice Total` as a column head and beside `Shipping Fee`, `Invoice total` on the detail, where the label is set in capitals — and sentences say `Invoice Total` and `Calculated Total` as the labels do.
- **`Has`, AND ONE CLAUSE.** A checkbox takes a participle on this base (`naming.md`), and the item's two would need a verb no screen says; `Totals Differ` is the clause its screen word already is.
- **`Invoices."Created At"` IS WRITTEN BY THE APP, AS EVERY `Created At` ON THE BASE IS.** A dateTime in UTC with `Deliveries."Created At"`'s options, written by `createInvoice` with `Recorded By` and by nothing else — `updateInvoice` has no parameter for it, the #382 shape, and `offline/invoice-entered-at.mjs` holds both. An invoice standing before the field took its record's own `createdTime`, the moment its row was entered — read, not guessed, unlike #382's recorder, for which the base held no fact. On the test base the 22 read `2026-10-21T13:06:28Z` or `:29Z`, when #537 made the demo again there; the live base had none.
- **THE LINE IS THE DESIGN'S WORDS IN THE UNDESIGNED BLOCK.** `Recorded by {name} · {day}`: no colon, a dot assistive technology skips, and `Instant` with `DAY_FORMAT`. The name stays the first name, `lib/userName.js`'s rule for the materials screens until their design pass. A name nobody recorded is an em dash; a row with no `Created At` draws the name alone. The delivery's line, which no drawing shows yet, keeps `Recorded by:` and its date and time.
- **THE SPLIT JUDGED EVERY ITEM AGAIN.** Renamed, the old flag would claim a price for a row that only went over, so the script recomputes both flags on every invoice item with the app's predicates and the reads `createInvoiceAction` makes — the ordered item's `Unit Price`, its `Invoiced Qty` rollup and its `Qty`. On the test base: 24 items, every one judgeable; the 9 that carried the old flag split 2 price and 7 quantity, one each, and the other 15 stayed clear. 7 rows were written.
- **MEASURED AT 832px, NOTHING RE-CUT.** `⚠ Totals differ` is 83px in the 106px `Status` cell; `Delivery variance` 104px in the 114px `Delivery` cell; the `Invoice Total` head is 85px against the 80px its 88px column leaves, two lines, as `Amount Due` at 84px was, the head row 41px either way.
- **NO SCREEN READS MORE.** The new values are fields of records each page already holds. Read back to back with main's code swapped in and out on the same server and session: `/invoices` 14 operations, the invoice detail 7, 8 and 9, `/pos/[poId]` 13 — the same on both, and the same again after the split.
- **THE LIVE BASE TOOK ALL OF IT BEFORE THE MERGE, AND THAT IS #622's ORDER TURNED ROUND ON PURPOSE.** #622 renamed after the deployment was Ready because a window of new code on old names is shorter than one of old code on new names. Here the window that matters is the other one, and it reaches nothing: the old code reads these fields by name in `lib/airtable/invoices.js` and `invoiceItems.js` alone, the entry points that import them were traced statically on the production tree — every one under `/invoices`, `/deliveries`, `/pos` or `/prs`, closed on production (#631), but one, the file route `app/api/files/[axis]/[documentId]/[filename]/route.js` — and that route uses an invoice's id and file and its items' links, never these values, which `record.get` returns empty under a name the base no longer has rather than throwing. And `Invoices`, `Invoice Items`, `Deliveries` and `Purchase Orders` held no row on 2026-11-12, so the route answers 404 before the mapper runs, and every action that writes them refuses before its first write. So on 2026-11-12 `--fields-only` made the two new fields, two writes, and a full run then made the three renames with 0 invoices to fill and 0 items to judge, each dry run saying so before its apply; `verify-base-parity-534.mjs` passed after, and both live ledgers are committed. **A row the old code wrote between the field and the names would hold the joined flag under the price's name**, which is why the recompute is the names' run and not the field's, and why it ran over 0 rows rather than being skipped. `Created At`'s description named this script at the path it had before it moved into `scripts/import/ran/`, so `describe_created_at_path_623.mjs` replaced that one path on both bases, #626's shape, and parity passed again.
- **THE TEST BASE'S WINDOW IS LONGER AND IS REAL.** Renamed before the merge, as #534 orders, so a server running main's code against it reads the flags and the vendor's figure as empty — measured on the first pass: main's page drew `HYE-INV-260911-08` with no totals box, nothing thrown, the quiet symptom `airtable-access.md` records for #333 — and main's `createInvoiceItem` writes `Variance Flag` on every item, so creating an invoice there is refused by the base and rolled back until a checkout takes this issue's code.
- **WHAT THE DRAWINGS SHOW AND THIS DID NOT TAKE**, left for the next pass against them: `Received` where the delivery chip says `Matched`; no mark for totals that differ on a list row (an attention stripe and a tab instead); the overdue count's notation; per-item figures (`Ordered 10 EA Invoiced 12 EA +2 EA`); a count of each under the items' heading; a signed difference beside the vendor's total; no amber prompt for an item and no amber sentence for a delivery; the line at the page's foot; and the form's reworded warning.

### Accepting an invoice's variances (#648)

**#672 took the quantity variance's acceptance away** ("Settling a variance through the site or the vendor (#672)", at the end of this file): what this section says of accepting one, and of `Quantity Variance Accepted`, is the record of #648. **#673 took the totals' away too** ("Settling a totals difference while entering the invoice (#673)"): a difference is settled before the save, and what this section says of accepting one, of `Totals Differ Accepted` and of the accepted badge on `/invoices`, is #648's record as well.

A variance stayed red until its cause was corrected, and some causes have nothing to correct — a vendor raised the price and the office decided to pay it. The three-way match's answer is the one taken here: somebody with the authority accepts the variance and says why. An Admin accepts a `Price variance`, a `Quantity variance` or `Totals differ`, each on its own and each with a required reason; the mark then reads as accepted, who, when and why stand under it, and an edit that moves what it was accepted on opens it again. `Awaiting delivery` is not one of them: it is a wait, and a delivery recorded makes the invoice `Matched` by itself. Recording a payment is never blocked — the app records a payment made elsewhere — and asks once when something is left.

- **WHERE THE RECORD LIVES: AN APPEND-ONLY `Invoice Variance Log`, AND A CHECKBOX ON EACH FLAGGED ROW AS ITS CACHE.** An audit asks who accepted a variance, when and why, and when it stopped standing. Three shapes were weighed against that question and against what the screens read.
  - **Fields on the flagged rows alone** — accepted by, at and why, per kind, on `Invoice Items` and `Invoices` — answer the first three for the acceptance standing now and lose it the moment an edit reopens it and an Admin accepts again. Nine fields, and the auditor's last question has no answer at all.
  - **One row per acceptance with a `Reopened At` written later** keeps each acceptance's life on one row, but it is a row edited after the fact, and it says when an acceptance ended without saying what it ended on.
  - **A log with no cache** answers everything and makes `/invoices` and `/pos/[poId]` read it to know which variance is accepted — an operation on two lists that read none for this today.
  - So an event per row, `Accepted`, `Reopened` or `Cleared`, each holding the two figures the variance compared at that moment (`Vendor Figure`, `Our Figure`), and the state on the row the badge is drawn from: `Invoice Items."Price Variance Accepted"` and `"Quantity Variance Accepted"`, `Invoices."Totals Differ Accepted"`. That is `Assets."Status"` and `Asset Log`'s shape. An `Accepted` row says what was accepted; a `Reopened` row says what it was changed to.
  - **`Invoice Variance Log`, BOTH HALVES OF #333's RULE.** A child table takes its parent's name and an append-only event table its subject and `Log`, and this is both: a child of `Invoices` whose rows are what happened to an invoice's variances. It was `Variance Log` first, on the test base, which named the subject and not whose it was — a reader meeting it in the list of tables, or a reverse link called `Variance Log` on `Users`, could not tell what it was a log of. Soo had it renamed before the live base took it. `Invoice Item Variance Log` was not the name, because the totals' rows are the invoice's own and name no item; nor `Variance Acceptances`, because a row is an event and two of the three events end an acceptance rather than being one.
- **WHAT AN ACCEPTANCE STANDS ON IS ITS TWO FIGURES, REMEMBERED, AND THEY ARE COMPARED WHERE THE VARIANCE IS JUDGED AGAIN.** The other way was to clear an acceptance in whatever action edits the invoice. That reopens it on an edit that moved nothing it compares — a Due Date, the vendor's number — and it has no answer for a retry: an edit that failed after its writes and before the clearing would leave the acceptance standing on a figure that moved, and the retry, comparing the edit's own before and after, would find nothing changed. Comparing against the stored figures has neither defect. `lib/variance.js:acceptanceAfter` is the judgment — null while the variance stands on the same figures within half a cent, `Reopened` when it stands and either moved, `Cleared` when it no longer stands — and `lib/variance.server.js:judgeInvoiceAgain` is the one place it runs.
  - **`Reopened` AND `Cleared` ARE TWO EVENTS, AND THAT WAS SOO'S CALL ON THE FIRST PROPOSAL.** It had one, `Reopened`, for both. An edit that leaves no variance has nothing open again; it settled the cause, which is a different fact for an auditor reading the log, so it is its own event. Both clear the cache.
  - **A CACHE WITH NO `Accepted` ROW UNDER IT STANDS ON NOTHING**, and the next judgment ends it — a box ticked by hand in Airtable is the only way to reach it.
- **A QUANTITY VARIANCE'S FIGURES ARE THE ITEM'S OWN `Qty` AND ITS ORDERED ITEM'S, NOT `Invoiced Qty`.** The flag compares what every invoice has charged against the ordered item, and it is a snapshot (#15): another invoice charging the same ordered item later does not judge this one again. Taking the cumulative figure would leave this acceptance standing until its own invoice was next edited, for anything at all, and then reopen it on a figure that edit did not move. An acceptance is of this invoice's charge; another invoice charging more raises a variance on its own item. The item's own quantity moves only when its own invoice is edited or split, and both judge it again — so the cache can never stand on a figure that has changed. `offline/variance-acceptance.mjs` holds both halves: a quantity edit leaves a price acceptance standing, and `Invoiced Qty` rising leaves a quantity acceptance standing.
- **ONE RE-JUDGMENT, WHERE THERE WERE TWO.** `updateInvoiceAction` and an overage correction's split each recomputed both item flags inline, and each now calls `judgeInvoiceAgain` — the split's call is #674's attach step's since that issue retired it — which ends the acceptances in the same pass. `offline/variance-acceptance.mjs` holds that a flag on a stored row is written there and in the create action alone (rows no acceptance can stand on yet), and the three caches there alone. **It reads less than the two loops did**: each distinct ordered item once by `find`, which carries `Unit Price`, `Qty` and `Invoiced Qty` together since #235, where the loops found the same record twice per item; the invoice once, fresh, for the rollup the edit just moved and the two link arrays below it; and the log only when a cache says something is accepted. **The split passes `totals: false`**: it moves quantity between two items at one price, so the sum does not move, and it never read `Calculated Total` straight after creating an item. No person is in hand when an order's generation runs the split, so the rows it writes name nobody.
- **EVERY ROW IS WRITTEN BEFORE ITS CACHE.** An acceptance writes its `Accepted` row and then ticks the box, and a box that fails takes its row back out, the create-then-delete rollback `createInvoiceAction` uses. An ending writes its `Reopened` or `Cleared` row and then clears the box; a failure between the two leaves the log saying it ended, and the next judgment, finding the latest row already an ending, clears the box without a second row.
- **THE CONTROL IS THE OFFICE'S AND THE FACT IS EVERY READER'S.** `acceptVarianceAction` is `withAdminAction` — accepting is invoicing, which is the office's — and `Accept` renders where `user.isAdmin` is, handed down as `canAccept` for #318's reason. The accepted badge and `Accepted by {name} · {day} — {reason}` are behind neither: what the office decided about an invoice is a fact of the invoice, of #309's grade. The action refuses a blank reason, one of spaces included, in its own words inside the form rather than through `required`, and a press on a variance no longer open refreshes as it refuses (#378) — it is what a page drawn before an edit sends.
- **THE PAYMENT CHECK ASKS AND NEVER REFUSES.** A save that turns an unpaid invoice paid while a variance nobody accepted is open, or not everything it charges has been delivered, stops once on `Still open on this invoice:` — the variances in red as their badges are, the delivery chip's words and wait in gray, since a wait is information — then `Save payment anyway` or `Go back`. Moving the date of a payment already recorded asks nothing. The question stops the form's submission rather than the button, so Enter in the date field asks too. **Whether to ask is judged at the press and held in state**, because a payment-derived value drawn in the JSX behind the open-state branch is exactly what `offline/invoice-visibility.mjs` 3b reports — it did, on the first draft, which derived `needsCheck` from `paidDate` in render.
- **AN INVOICE'S LOG GOES WITH IT.** `deleteInvoiceAction` deletes its `Invoice Variance Log` rows with its items, before the invoice, so no row is left naming an invoice that is gone.
- **THE WORDS.** The accepted badge is the kind's word and `· Accepted` — `Price variance · Accepted` — the open badge's lead without its `⚠`, as `⚠ Overdue · 10d` adds its figure to `⚠ Overdue`, in green. The kind's word is `Invoice Variance Log."Variance"`'s choice too, so the badge and the select are built from one constant (`VARIANCE_KINDS`). `Reopened · {day} — the figures it was accepted on changed.` stands under a variance open again; the edit screen says `Changing the figures it was accepted on reopens it.` under an accepted badge, since that is where it happens. **On `/invoices` the accepted badge wraps**: in the 106px `Status` cell at 1024px it is two lines, and a row carrying it measured 63px against 49px for a row carrying `⚠ Totals differ`. The words were kept the same on every screen rather than shortened for one cell; the cell's width is the design pass's.
- **WHAT THE SCREENS READ, MEASURED ON THE TEST BASE WITH `soo@`, MAIN'S FILES AND THIS BRANCH'S SWAPPED ON ONE DEV SERVER, SAME ROWS:** `/invoices` 11 and 11; `/invoices/[invoiceId]` with no `Invoice Variance Log` rows 6 and 6; `/invoices/[invoiceId]/edit` 6 and 6; `/pos/[poId]` 15 and 15. **The invoice detail reads one more where its invoice has `Invoice Variance Log` rows, 8 against 9**, and only there: the rows come off the ids the invoice already carries, and the people they name are read in one batch with the recorder rather than beside it, so `Users` stays at its two. An invoice entered with no recorder pays one more again, the batch standing where no recorder read stood (7 against 9). The alternative to that one read was copying who, when and why onto the flagged rows — the nine fields refused above.
- **THE SCHEMA, BY API EXCEPT THE THREE LINKS' SINGLE-RECORD SETTING.** `scripts/import/ran/add_invoice_variance_log_648.mjs` made the table — its ten fields, both selects' choices and colors, every description — in one create, the three checkboxes, and the three reverse links' descriptions: 10 calls on the test base under the first name, as `add_variance_log_648.mjs`, re-read clean, and Airtable named all three reverse links after the table. **The rename went through the same script**, which finds the table under a name it has worn and PATCHes by id: the table's name, its primary's, the three reverse links' and the descriptions that named the old table — eight writes, 10 calls, a ledger of each before and after, every row and link kept, and a second run with nothing left to write. The live base was made under the new name. `prefersSingleRecordLink` is the refusal `airtable-access.md` records, so `Invoice`, `Invoice Item` and `Recorded By` are turned to one record by hand on each base, and the script exits 2 until they are.
- **THE BROWSER WALK ON THE TEST BASE.** One invoice was made for it on `HYE-PO-260911-05` — one item at a price over the order's, one past the ordered quantity and not all delivered, a total $10 over the sum — and every variance was accepted, a blank reason refused first. Editing the vendor's number left all three accepted; a new unit price reopened the price variance and the totals (the sum moved) and left the quantity one standing; a quantity back within the order cleared the quantity variance, and the invoice read `Matched`. The payment check asked with only the delivery's sentence while all three stood accepted, and with the two open variances after; `Save payment anyway` recorded the payment, and a second date on the paid invoice asked nothing. A press sent for a variance no longer open came back with the stale sentence and wrote nothing. The `Invoice Variance Log` read back three `Accepted` rows, two `Reopened` and one `Cleared`, each with the figures it was written on. The price variance was accepted again, and the invoice was then deleted through its own page, its items and all seven rows with it.
- **THE LIVE BASE TOOK THE SCHEMA BEFORE THE MERGE**, #623's order: adding a table and three fields has no window — main's code reads none of them, and its mappers return the rows whole — and on 2026-11-13 the live base's `Invoices` and `Invoice Items` held no row, read before the first write. With Soo's approval the script made the table under its new name there, never having held the first, with the three checkboxes and the reverse links' descriptions — seven writes in ten calls, a ledger first — and re-read it as written. Soo turned the three links to one record by hand, the script's next read found all three single and exited 0, and `verify-base-parity-534.mjs` then read the two bases alike, 27 tables and 342 fields. The three ledgers — the test base's first make, its rename and the live make — are committed beside the script.

### Finding an invoice by its orders and deliveries (#649)

The invoice list's box found an invoice by its ID, the vendor's own number, the vendor and the job — #325's rule, the names on the row. The office looks an invoice up by the order it charges or the delivery that brought it far more often than by any of those, and the vendor and the job are both a picker beside the box. So that box takes four things now — the `Invoice ID`, the `PO ID` of every order its items charge, the `Delivery ID` of every delivery on those ordered items, and `Invoices."Vendor Invoice Code"` — and no longer the vendor or the job. Soo decided the four, the sentence and that the vendor and the job go; what follows is how.

- **#325's LINE IS CROSSED ON THIS LIST ALONE, AND THE CHAIN IT FEARED DOES NOT FOLLOW.** That issue barred another document's name because allowing one opens the whole chain — a delivery by its order, an order by its request, a request by its quotation. An invoice is where the chain ends: the three-way match reconciles it against exactly two other documents, the order and the delivery, and its own page already names both. The other three boxes keep the line — `offline/list-filters.mjs` holds that `/prs`, `/pos` and `/deliveries` search no other document's id, and that `Packing List PO` and a quotation's code still go unsearched everywhere — a direct purchase's went with its table in #674.
- **WHICH DELIVERIES: THE ONES THE INVOICE'S OWN PAGE NAMES.** Every delivery with a row on an ordered item one of the invoice's items charges (#640), so a delivery whose material two invoices charge finds both — `HYE-DL-260911-10` finds `HYE-INV-260911-19` and `-20` on the test base. The oldest-first fill was the other candidate — only the deliveries whose quantity answered this invoice — and lost: it is a statement about quantities, a delivery belongs to no one invoice (#640), and a reader holding a packing list wants every invoice charging what it brought. The naming is one function, `namedDeliveries` in `lib/deliveryStatus.server.js`, which the detail's section and the list's search both call, so the two cannot name different deliveries.
- **WHERE THE VALUES COME FROM, AND THE ONE READ IT CAN COST.** The `PO ID`s are off the orders the gate's walk already resolved (`poById`), in item order — no read. The `Delivery ID`s need `Delivery Items` rows (a row's ID carries its delivery's, `parentIdOf`, so `Deliveries` is never read), and which rows is on the `PO Items` the delivery-status walk already reads, whose `Delivery Items` arrays `getInvoiceDeliveryStatus` now hands back. The page already holds the rows of every delivery on the jobs the reader may see deliveries on — the strip's, from `getDeliveryInvoicing` — so `getInvoiceDeliveryIds` reads only the rest. **For the office and the President that is every delivery, and the read is empty.** For a reader who sees an invoice their delivery scope does not cover — a signer off the job — it is one query per fifty missing rows.
  - **THE OTHER WAY READ NOTHING AND WAS TURNED DOWN.** Searching only the rows in hand costs no read for anyone, and finds an invoice by a delivery only for a reader who may see that delivery. Measured before choosing, on the test base: one non-office account sees all 22 invoices through `canViewPR`, and 10 of them have their deliveries off that account's jobs, so the box would not have found them by IDs their own pages print. Soo chose one rule for every reader at the price of that read.
- **A KEY MAY HOLD A LIST NOW.** `poIds` and `deliveryIds` are arrays, and `matchesFilters` spreads each into the haystack rather than stringifying it — `String(["a", "b"])` is `a,b`, and a token carrying that comma would match across two ids of one row. Nothing renders either key. `jobName`, which only the box read on this row, left it.
- **THE SENTENCE IS WRITTEN OUT, NOT BUILT.** `Search invoice, PO or delivery ID` is Soo's: three ids sharing one noun say it once, and the vendor's number, which the office is quoted now and then, is found without being named. The other three lists keep `searchBy`'s `Search by …`, so an axis declares its label rather than the names it was built from; `docs/notes/naming.md`'s row has the words.
- **NOTHING ELSE ABOUT THE BOX MOVED.** The matcher is `lib/typedText.js`'s — fold, every token anywhere, substring — so `DL-260911-10` finds a delivery's invoices without its `HYE-` prefix; `?q=` composes with the pickers, the status, the toggle and the page as before; and an emptied search says `No invoices match “…”.`, or `… and these filters.` beside another narrowing, with the bar and `Clear all filters` still drawn.
- **MEASURED ON THE TEST BASE.** `/invoices` as `soo@`, main's three files and this branch's swapped on one dev server: 11 operations on both, table for table, idle and with `?q=` and a status. The page's reads replayed by a script for three readers: `soo@` and `scoped-fixture@` 10 on main's sequence and +0 here; the non-office account above 7 and +1, a `Delivery Items` read; and all three got the same `Delivery ID`s for the same invoices.

### Entering an item as the vendor wrote it (#660)

An invoice charging two orders is usually the same material bought again, so a vendor's `Elbow 7 EA` stands for five on the older order and two on the newer one. Each invoice item names one ordered item (#278), so the office split that item by hand, one row per ordered item, and an item entered whole ran past what its ordered item had left and read as a `Quantity variance` with nothing wrong. Now the item is entered as the vendor wrote it — a material from the invoice's orders, a quantity, a unit price — and the app spreads it, the way invoice automation tools match one vendor line to several receipts. Soo decided the shape: choices by material from the header's orders, no spread shown at entry and one sentence where an item runs past what is left, oldest order first with the excess on the last share, a hand split only where the orders' prices differ, a quantity per order on the edit screen, and the detail's items in the vendor's order with a share per order beneath an item that spans two and three rules for where an order is named. What follows is how.

- **WHAT RECORDS THAT SEVERAL INVOICE ITEMS ARE ONE WRITTEN ITEM: `Invoice Items."Position"`, A NUMBER.** Every invoice item one written item was spread into holds that item's place on the invoice, 1 for the first. A table of written items was the other shape and lost on three counts: the detail would read one more table, which the screens may not; the item's quantity and amount would be stored twice, beside the shares that sum to them; and the edit screen, the overage split and the create action would each have a parent to keep in step. A number on the rows every reader already holds costs nothing to read and has one writer per path. **Grouping by material alone was refused** because it merges a vendor's two deliberate items of one material — the case the issue names — and that is also why the detail's items table no longer uses `foldInvoiceItems`.
  - **The name is not `Line`.** `offline/line-vocabulary.mjs` bars the word from copy and identifiers since #227, and a field named for it would be the first identifier to break that in four issues. `Position` says what the number is — where the item stands on the document — and the code calls a written item a `position` (`lib/invoiceSpread.js:invoicePositions`).
  - **A row with no number is an item of its own**, after the numbered ones in `Invoice Item ID` order: a row made by hand, and every row a seed made before this. The edit screen numbers such a row when it adds a share beside it, or the two would read back as two items.
  - **#674's attach step copies it** (`lib/retroactiveRequest.server.js:attachRetroactiveItems`), as the overage split did, so the invoice item split off reads back as a second share of the item it came from — what `foldInvoiceItems` drew for the items table until here.
- **ONE CHOICE IS A MATERIAL AT ONE ORDERED PRICE (`spreadKey`).** The header's orders' ordered items are grouped on #18's `Material` link and the ordered item's `Unit Price`; the list offers one entry per group, with what is uninvoiced on all of it. A material at one price on two orders is one choice, spread over both. **At two prices it is two choices, each naming its orders and its price** — the one case the office enters an item per order, as Soo set it: a spread putting a $10 item on a $12 order makes a price variance the vendor never caused. Grouping by price rather than refusing the material outright also covers three orders where two agree: those two are one choice. An ordered item with no `Material` is a choice of its own, never matched on text.
- **THE SPREAD IS #162's POUR, AND IT IS ONE FUNCTION (`lib/deliveryAllocation.js:fillOrderedItems`).** `planDelivery` wrote the fill inline; it is out on its own now and both call it, the delivery with what is undelivered on an ordered item and the invoice with what is uninvoiced. Oldest order first by `sortCandidates`' chain, each ordered item up to what is left on it, the excess on the last one filled, or where none had room the newest — #165's tail, unchanged. Two pours would come to say two different things about which order a quantity belongs to, which is the office reading a delivery and an invoice side by side. `offline/invoice-spread.mjs` holds that both call it and the spread takes no share of its own.
  - **Within one written item an ordered item takes one share**, the excess merged into the last share's quantity rather than a row of its own as a delivery's is: an invoice item names one ordered item, and a second row on the same one would be a split nothing asked for.
  - **Items are spread in the order written, each taking only what the ones above left**, so the vendor's two items of one material are spread one after the other and never double-count the same room. That is why #91's rule — an ordered item on one row is not offered on another — went from the form: a vendor can write one material twice, and both items have to be enterable. It also retires #278's second path, a row whose order a sibling had exhausted: a list no row narrows cannot run out, and `offline/no-free-text-item.mjs` now holds that every row's select is the whole list.
  - **Two invoice items of one invoice can name one ordered item now**, where #91 made that unreachable. The readers that met the shape already handled it — `lib/invoiceDeliveryEntries.js` adds beyond-order terms over distinct ordered items, `foldInvoicesOnOrder` folds on material and price — and they were written defensively for it, so nothing changed for them.
  - **No `withKeyLock` around the spread.** `createInvoiceItem` mints its id under one, and two locks are never nested; two invoices saved at the same moment can only over-spread an ordered item, which reads as the `Quantity variance` the app already shows.
- **Until #665, THE ENTRY SCREEN SHOWED NO SPREAD AND SAID ONE THING ABOUT IT** — see "One item, one quantity, its split by PO under it (#665)" below for what it shows now. The form calls `spreadInvoiceItems` over what it fetched, for one answer: an item whose quantity runs past what its choice has uninvoiced carries `INVOICE_SPREAD_COPY.over` under it — `2 EA more than the 5 EA uninvoiced on these orders — it will show as a Quantity variance.`, or with nothing left, `Nothing on these orders is left uninvoiced — all 7 EA will show as a Quantity variance.` It replaces #57's amber warning and the `Remark` box that warning asked for; the box stays for a unit price opened for editing, which is a different fact. `createInvoiceAction` spreads again from a fresh read of the orders' ordered items — what is written is never the form's arithmetic — and refuses a choice the orders no longer hold (`INVOICE_SPREAD_COPY.choiceGone`). The per-row PO picker is gone, and `Every item needs a PO — pick one at the top or per item.` became `Select a PO.`
  - **An untouched item's choice is derived on render**, #187's derivation, rather than written when an order's items load: the first choice no other row shows, those with something uninvoiced first. A row the reader types into keeps what it showed, so an order joining the header cannot move a typed quantity onto another material.
  - **The PO detection's multi-PO case no longer scaffolds a row per order** — an item is the vendor's and is spread over every order, so the one pristine row stands.
- **Until #665, THE EDIT SCREEN TOOK A QUANTITY PER ORDER WHERE AN ITEM HAD TWO OR MORE TO TAKE ONE ON (`editableShares`)**, which #665 replaced with the entry screen's split. Its candidates are the ordered items of the invoice's own orders on the item's choice, in fill order, each with this item's quantity on it — nothing where it has none — and what is uninvoiced on it apart from this invoice. An item with one candidate keeps one quantity box. The name, the unit price and the remark are the item's and are written on every share. `updateInvoiceAction` reads the items off the ids the invoice carries, its orders and their ordered items before any write, plans each item with `planShareEdits` — a share changed, one at nothing removed, one given a quantity made on an ordered item of the item's own choice and nowhere else — and refuses an item adding up to nothing before the header is touched.
  - **A REMOVED SHARE KEEPS ITS RECORD.** The invoice stands, so what was decided about the item stands: `lib/variance.server.js:recordInvoiceItemsRemoved` writes a `Cleared` row for each kind the log follows on the share — its latest row `Accepted` or `Reopened` — with the share's two figures, the editor and the moment, BEFORE the destroy, and no row of the log is deleted. After the destroy each row's `Invoice Item` link reads empty and its `Invoice` link, kind, figures, person and moment remain. `deleteInvoiceAction` still deletes the log with the invoice, since there the invoice goes too. A kind the log never mentioned writes nothing, as an open variance an edit clears writes nothing. Soo's call over the first proposal, which deleted the share's rows on the `deleteInvoiceAction` precedent.
  - **A share made or kept is judged by `judgeInvoiceAgain` as every save is**, and an acceptance whose figures the new quantity moved ends there, `Reopened` or `Cleared`, as #648 built it.
- **THE DETAIL DRAWS THE ITEMS AS WRITTEN (`invoicePositions`), WITH A SHARE PER ORDER UNDER AN ITEM THAT SPANS TWO.** The item's row carries its total quantity and amount; each share's row its order, quantity and amount, in fill order. A share carries the variance, so its badge, the figures the variance compared and `Accept` sit on its row; an item on one order carries them on its own row as before.
  - **WHERE AN ORDER IS NAMED IS `orderNaming`'s, FROM THE INVOICE'S ORDERS OLDEST FIRST:** `none` on an invoice of one order; `split` where every item has a share on the oldest order — the newer ones only bought more of what it had — and then only the shares of a spread item name theirs; `every` where some item has no share on the oldest order, and then every item names its order. The rule reads the shares rather than the orders' contents, so an item whose whole quantity went to the newer order because the older one was spent turns the names on, which is what a reader needs: that item is not where the others are.
  - **A VARIANCE'S FIGURES.** A quantity variance compares everything every invoice has charged an ordered item against what it ordered, so its figures are those two: `Ordered 5 · Invoiced 7`, `Invoiced` being the ordered item's `Invoiced Qty`, every invoice on it, and where another invoice charges it too, this invoice's part in brackets — `Ordered 5 · Invoiced 7 (2 on this invoice)` (`VARIANCE_COPY.quantityFigures`). A price variance takes the same shape, `Ordered $10.00 · Invoiced $12.00` (`priceFigures`): what the order says, then what was invoiced, for both kinds. **Soo set this shape after two others.** The proposal had `$12.00 vs. $10.00 ordered` for a price and three terms for a quantity, `Ordered · Previously invoiced · This invoice`; `Previously` was false — the figure was `Invoiced Qty` less this invoice's own, which counts an invoice entered after this one too, and the rollup holds no order of entry to count only the earlier ones by — and `Other invoices` replaced it for a commit. Naming the cumulative figure itself and bracketing this invoice's part names nothing the figures cannot back, and neither `Other invoices` nor `This invoice` stands. The page hands `Invoiced Qty` and never less than this invoice's own part. `Invoice Variance Log."Vendor Figure"` and `"Our Figure"` are untouched: they are what an acceptance stands on (#648), and the item's own quantity is still that.
  - **#237's LIST UNDER THE ORDERS WENT.** `lib/invoiceOrderBreakdown.js` hung each item's charge under each order where the items disagreed about their orders, with the order's quantity beside it (#408, #409); the shares now say which order each item is on and a variance's figures what it was measured against, so the list said one thing twice. The `Purchase Orders` section is the orders and their status.
  - **THE DELIVERY SECTION KEEPS `foldInvoiceItems`**, material and price: its question is whether a material arrived, one answer per material, and folding by written item would print an ordered item's totals once per item of it.
  - **The payment check names a share's variance with its order** where the share's order is named (`openVariances`, handed the shares).
- **WHAT THE SCREENS READ, MEASURED ON THE TEST BASE WITH `soo@`, MAIN'S FILES AND THIS BRANCH'S SWAPPED ON ONE DEV SERVER, SAME ROWS:** `/invoices/[invoiceId]` 9 and 9 on an invoice with `Invoice Variance Log` rows, 8 and 8 on a two-order invoice without, 7 and 7 on a three-item invoice from before; `/invoices/[invoiceId]/edit` 7 and 7 on both invoices it was opened on; `/invoices/new` 3 and 3; `/invoices` 11 and 11. The detail adds no read because `Position` is on the rows it reads and the shares' ordered items are the reconciliation's own `PO Items` level, handed back whole (`orderedItems`, where `orderedQtyByOrderedItem` was). The edit screen reads its orders' ordered items, one query per fifty, and pays for it by reading its items off the ids the invoice carries rather than finding the invoice a second time (#640's move). `createInvoiceAction` reads the same level once and judges each ordered item with one `find` where it made two per item.
- **THE TEST BASE'S 24 ROWS WERE NUMBERED BY THE FOLD THE PAGE DREW THEM WITH** — per invoice, `Invoice Item ID` order, one number per `Material` and unit price — so no invoice read differently the day the field landed. Measured first: no two rows of one invoice shared a material and price, and every row's ordered item had a `Material`, so every row took a number of its own, 1 to 3. `scripts/import/ran/add_invoice_item_position_660.mjs` made the field, by API with no hand step, and numbered them in 9 calls, a ledger first; a second run rewrote the field's description when the script moved into `ran/`, which the description names, in 6 calls with its own ledger. The four demo seeds that write invoice items number them as the action does.
- **THE BROWSER WALK ON THE TEST BASE.** Five orders were made for it through approve-and-generate (`HYE-PO-261116-01` to `-05`), and four invoices entered through the form: one material over two orders within what was left (7 → 5 and 2, the shares alone named); one over two orders past it (9 → 4 and 5 with a `Quantity variance` on the second share, its sentence under the item before saving) beside an item on the newer order alone (every item named); one material at two prices on two orders (two choices, two items, each named); and two orders of different items (each named). The edit screen moved a spread from 5/2 to 4/3, which raised a quantity variance with the figures 4 ordered and 5 invoiced, 3 of them on this invoice — read in the figures' first wording, `Previously invoiced`, and held in their present one by `offline/invoice-spread.mjs`; a share's quantity variance was accepted and the share then set to nothing, which removed it and left its `Accepted` row and a new `Cleared` row on the log with the invoice linked and the item link empty; and a quantity given to an order the item had no share on made one. A unit price changed on the edit screen showed the order's $3.00 against $4.00 invoiced, in the wording of the time. The four invoices were deleted and the five orders withdrawn through the app afterwards.
- **THE LIVE BASE TOOK THE FIELD BEFORE THE MERGE**, #623's order: main's code reads no `Position` and its mappers return the rows whole, so adding the field has no window. With Soo's approval, on 2026-11-16: `Invoice Items` read 0 rows first, the dry run would write the field and its description and nothing else, and `--apply` created `Position` in 5 calls, a ledger first (`scripts/import/ledgers/add_invoice_item_position_660-live-2026-11-16T21-33-03-257Z.jsonl`), and re-read it as specified; a second run found nothing to do. `verify-base-parity-534.mjs` then read the two bases alike, 27 tables and 343 fields. The script stops before writing the field if it finds a row there.

### One item, one quantity, its split by PO under it (#665)

#660 left one item looking two ways: the entry form took one quantity and showed no spread, and the edit form turned an item that could be on two orders into a quantity box per order, so the item entered as `Elbow 7 EA` came back as two boxes and a total under them. Both forms now draw an item as one quantity in its own box and its split by PO folded beneath it (`app/invoices/InvoiceItemSplit.js`): one line of text, each order's part, and where the item can be on more than one ordered item, `Edit split` opens a box per order with what is uninvoiced on it. The entry form shows the spread its save will make; the edit form the saved split, or the one a new quantity makes. Soo decided the shape: a new quantity spreads the item again, oldest order first, and so does a header PO added that changes which ordered items an item can be on, with a line under the item saying its split was recalculated.

- **THE QUANTITY IS THE VENDOR'S FIGURE, AND A SPLIT DIVIDES IT AND NEVER CHANGES IT.** The other shape was a total that follows the sum of the boxes. It was refused because the quantity is what the office checks against the paper, and a total moving as a box is typed is the silent difference between the two the issue rules out. So a split set by hand that does not add up to the quantity says so under the item (`INVOICE_SPREAD_COPY.splitMismatch`) and a save is refused with `splitMismatchRefusal`, naming the item, on both actions. A new quantity drops a hand split rather than scaling it: there is no right way to share a changed figure out over a split a person chose.
- **A SPLIT SET BY HAND IS TAKEN AS GIVEN (`spreadInvoiceItems`' `split`).** An entry carrying one is not poured; each part lands on its ordered item, and the items below take what it left. A part on an ordered item the item may not be on is reported (`foreign`) and the action refuses it with `choiceGone`, never moved. The edit screen hands every item over this way: a saved item its split as stored, a changed one its new quantity to pour or its hand split, each in the order written, so an item's room is what other invoices and the items above it left — the entry screen's rule. `editableShares`, which this replaced, measured an item's room apart from the whole invoice, so two items of one material each saw the same room.
- **THE EDIT SCREEN SPREADS AGAINST THE ORDERED ITEMS APART FROM THIS INVOICE (`apartFromInvoice`)**: each ordered item's `Invoiced Qty` less this invoice's own rows on it. The page reads nothing more for it — the rows and the ordered items were already in hand — and the action does the same over its own fresh read.
- **WHAT A SAVE WRITES IS WHAT THE FORM SHOWED, OR NOTHING (`spreadSignature`).** The form sends, per item, each share's ordered item, quantity and whether it will be a quantity variance; the action spreads again over a fresh read, before its first write, and refuses where the answer differs — another invoice moved what is uninvoiced on those orders, and writing would put on the base a split nobody saw. Comparing the answer rather than the figures refuses only where the figures changed what the save would do. The entry action hands back the `Invoiced Qty` it read (`invoicedNow`), which the form puts into the orders' items it fetched, so the next spread shown is the one the next press writes and nothing typed is lost; the edit action refreshes the page as it refuses (#378), whose figures are the page's and whose changes are the form's state. The edit form compares only the items the reader changed: a saved item is read again and written as stored.
- **WHETHER A SHARE WILL BE A QUANTITY VARIANCE IS `lib/variance.js:checkQuantityVariance`'s (`judgeShares`)**, over the figure each save judges on — the ordered item's `Invoiced Qty` with every share of this invoice on it, items below included, since `createInvoiceAction` judges once every share is written and `judgeInvoiceAgain` once every edit is. So two items of one invoice that only together run past an ordered item both read as one, as they will on the detail. Under an item: `over` where a poured item runs past what its choice had left, as #660 said it, and `orderOver` for every other share that will be one, naming its order. A saved split's variances stay its badges, beside its order's part.
- **A HEADER PO ADDED DISCARDS A HAND SPLIT ONLY WHERE IT CHANGES WHAT THE ITEM CAN BE ON.** The split remembers the ordered items it was set over (`splitBasis`); once every order's items are in, an item whose choice now holds a different set drops it while rendering, is poured again, and carries `INVOICE_SPREAD_COPY.recalculated` until the reader changes the item. A PO added that holds none of the item's material leaves its split alone. Soo asked for a PO added or removed; removing or replacing one already clears every item behind a confirm (#57, `replacePoSlots`), so no split outlives a removal, and #57's clearing was left as it is — the judgment reads the set the split was made over rather than what changed it, and holds if that clearing ever goes.
- **AN ORDER THE FORM FINDS SORTS AS THE SAVE SORTS IT.** Checking that the entry form could call `spreadInvoiceItems` before a save — the hypothesis this issue started from, and true: #660 already called it for `over` — found the two disagreeing on order. The fill sorts by an order's `Created Date`, and `/api/pos/search` and `/api/invoices/detect-po` returned none, so an order picked by search or found in the file sorted after every dated one in the form while `createInvoiceAction` sorted it by its date. Both routes return it now, off the record each already read. And the form's cache of an order's items claimed reuse was safe because ordered items are frozen; `Invoiced Qty` is a rollup another invoice moves, which is the case the comparison above exists for, and the comment says so.
- **`lib/deliveryStatus.js`, `lib/materialStock.js` AND `fillOrderedItems` ARE UNCHANGED.** The split is the invoice spread's alone; the delivery planner's pour is the same function as before.
- **WHAT THE SCREENS READ, MEASURED ON THE TEST BASE WITH `soo@`, MAIN'S FILES AND THIS BRANCH'S SWAPPED ON ONE DEV SERVER, SAME ROWS:** `/invoices/new` 3 and 3; `/invoices/[invoiceId]/edit` 7 and 7; `updateInvoiceAction` saving a header change alone 17 and 17, table by table alike; `GET /api/pos/search` 1 and 1. No server file gained or lost an awaited call: the spread apart from the invoice is worked out over the rows and ordered items each already read, and the two routes take `Created Date` off the record each already found. `createInvoiceAction` read the same calls as main's and was 25 on this branch for three items written as four rows.
- **THE BROWSER WALK ON THE TEST BASE**, `soo@` signed in through the app on a host of its own, over `HYE-PO-261006-01` and `HYE-PO-261009-01`. `HYE-INV-261203-01` was entered with an item on one order (Y-Strainer, 2), one on both (Ball Valve, 20, its split opened and set by hand to 14 and 6, after 13 and 6 drew `splitMismatch` and the save refused it) and one past its order (Spiral Wound, 65 against 60, `over` under it). The detail read 14 and 6, and the edit screen drew each item as one quantity with that split folded under it. There the split went to 10 and 10 (`orderOver` naming `HYE-PO-261009-01`), Y-Strainer to 5 (`over`) and Spiral Wound to 60, after a 9 and 10 was refused; reopened, the screen read 10 and 10 with a `Quantity variance` beside the second order, 5 with one and 60 without. No third order on the base holds one of these materials at its price, so `recalculated` was drawn with a page-side stub giving `HYE-PO-261130-05`'s items a Ball Valve, nothing saved: 3 and 17 set by hand became 6, 0 and 14 with the line under it, which went once the split was set by hand again, and a PO holding none of the material then left 6, 9 and 5 alone. The invoice stays on the base.
- **A REFUSAL KEEPS WHAT WAS TYPED BECAUSE BOTH FORMS HAND THE ACTION THE FORM (`handleSubmit`, `startTransition`), AND THE STALE WALK IS WHY.** React resets a form whose action is its `action` prop once that action returns. Walked in two tabs before the change, `stale` was said and the split redrawn, but the entry form's Vendor and PO selects stood on their empty options while the state behind them held the picks, so the required Vendor stopped the next press (`Please select an item in the list.`) and picking the vendor again would have cleared every item (#99's confirm); the edit form put its header fields back on their saved `defaultValue`s, a `Vendor Invoice #` and a `Shipping Fee` typed before a refusal reading as saved after it. The items survived on both, being state. It was so on main for every refusal of either form; this issue made a refusal the ordinary answer to another invoice landing first and says nothing typed is lost, so it is fixed here, in the shape the delivery forms took for #675's reason, and `offline/invoice-spread.mjs` holds both forms to it.
- **THE STALE REFUSAL, WALKED IN TWO TABS ON THE TEST BASE.** First `HYE-INV-261203-01`'s Ball Valve went to 11, which took its share off `HYE-PO-261009-01` and left 5 and 6 uninvoiced. Entry: one tab held 6 spread 2 and 4 after a first walk that found the reset above; the other saved `HYE-INV-261203-03`, 1 on `HYE-PO-261006-01` (`-02`, 3, was that first walk's); the first tab's save was refused with `stale` naming both orders, the split redrew as 1 and 5 with the vendor, both POs, the file, the number, the date, the total and the quantity as typed, and the next press saved `HYE-INV-261203-04` as 1 and 5. Edit: one tab held `-04` at 5, spread 1 and 4, with a new number, a shipping fee and a total typed; the other saved `HYE-INV-261203-05`, 1 on `HYE-PO-261006-01`, past its order; the first tab's save was refused the same way, the page redrew the split as 5 on `HYE-PO-261009-01` with every typed field kept, and the next press saved it so, the share on `HYE-PO-261006-01` removed. All five invoices stay on the base.

### A closed job takes no new delivery or direct purchase (#488)

**#674 took the direct purchase away, so its half below is the record, and the invoice took its place.** An invoice charging no order names its job on `/invoices/new`, which offers what `GET /api/jobs` hands it, the open jobs alone, and on the edit screen, which offers the open jobs and the one the invoice holds once it has closed (`offeredJobs`); `createInvoiceAction` and `updateInvoiceAction` refuse a closed job newly named (`closedJobRefusal`). Raising a retroactive request does not ask: the draft stands on the invoice's job, and `/prs/new` keeps the job a draft holds.

A job is closed while its `Closed Date` holds a day, and a closed job is offered nowhere a job is newly chosen (`lib/closedJob.js`). Here that is two places. **`/deliveries/new`** offers the jobs `canAccessJobDeliveries` admits less the closed ones, and `createDeliveryAction` refuses a closed one off the job row it already reads, before `getDeliveryCandidates` and every write — no operation more on either. A delivery has no draft, so nothing is held. **The direct-purchase modal** lists what `GET /api/jobs` hands it, the open jobs alone, and `createDirectPurchaseAction` reads the one job a press names and refuses it closed before the write — the one operation this costs, since that action read no job before; an id naming no job is still the create's to refuse.

**A CHOICE CLOSED JOBS EMPTY SAYS WHY.** `/deliveries/new` drew `You are not assigned to any job yet…` whenever its choice was empty, which is false for a reader assigned to jobs that have all closed. `noOpenJob` tells the two apart and picks one of two sentences for the second — a reader's own jobs, or every job for one who may use every job, the office's case found by comparing what the reader may use with every job rather than by spelling the office clause again.

**WHAT DOES NOT MOVE.** The four lists' job filters, a delivery's and an invoice's own job, the `/prs` strips of overages and direct purchases waiting on a job's request, and the direct-purchase claim — each shows a job a record already names. A direct purchase on a job closed before its request is raised keeps that job for the request (`purchase-requests.md`). **Seen in a browser** on the test base with `25-USA-13` and `26-DEMO-01` closed: `/deliveries/new` and the direct-purchase modal each listed the five open jobs; the page read 3 operations and `GET /api/jobs` 1.

### A delivery's quantity is stock at its address (#675)

The inventory counts what a job holds at an address from the deliveries recorded there and `Material Log` (`docs/notes/materials.md` has the derivation), so two things on this axis changed with it.

- **A DELETE THAT WOULD TAKE AN ADDRESS BELOW ZERO IS REFUSED, BEFORE ANY DESTROY.** Its quantity is stock read off it, so deleting it removes that stock with no write of its own; once some has been issued, the address would go negative. Deleting is still the only way to correct a delivery's items, quantity or allocation, so the refusal says how to get there without passing zero: record the correct delivery first, then delete this one — the new delivery's quantity is what holds the count up. `DELETE_REFUSAL["below-zero"]` names the material and the address. **It costs one read on a job with no log row**, the job's own: with no issue recorded, removing one delivery leaves the others at zero or above. Seen on the test base: `HYE-DL-260915-03`'s delete refused, the delivery kept, 10 operations.
- **`createDelivery` REFUSES A DELIVERY WITH NO ADDRESS.** `/deliveries/new` has required one since #387; the backstop is for every other caller, and the demo seeds and the credentialed checks that record deliveries take one from `scripts/demo/_delivery_address.mjs`. The twelve older test-base deliveries were given their job's default, and the inventory throws on a delivery with none rather than leaving it out of a count.
- **`Delivery Address` STAYED WRITE-ONCE**, as #387 left it, until #680 gave it a correction with its own refusal below zero (below).

### Correcting a delivery's address (#680)

#387 left a delivery's address write-once on the ground that moving a recorded delivery moves stock, and #675 made that real: a job's stock is counted at the address its deliveries name. So an address picked wrong put stock in the wrong place, and the only way to move it was to record a sending and a receiving that never happened (#677). #680 reverses #387's decision. A delivery's address is one of its job's, when it is recorded and when it is corrected, and a correction stands unless it would take the address it leaves below zero, with a row on the delivery's activity saying who moved it from where. Material that really moved after it was delivered is still #677's.

- **THE STOCK FOLLOWS WITH THE ONE WRITE, AND THAT WAS READ RATHER THAN ASSUMED.** `Delivery Items` carry no address: `foldJobInventory`, `shortfallWithout` and `materialActivity` read the delivery's own `Delivery Address` for every row of it, and #206's split row is created on its source row's delivery. So the correction is one write to the header, and the inventory, the material's activity and a later delete all read the new address with nothing else to keep in step. Seen on the test base: `HYE-DL-260915-02` corrected from `Leander Yard - Gate 3` to `Round Rock Compressor Station - Site` moved its 4 EA of `Pipe, A312-TP316L` between the two in the view by address, and back.
- **A DELIVERY STANDS AT ONE OF ITS JOB'S ADDRESSES**, since the stock at it is the job's: another job's address would put this job's material where none of its screens says why. `/deliveries/new` lists `addressesOnJob` alone, where it listed every address with the job's first; an address the orders agree on that is not the job's is no default (`not-on-job`), because a request still names any address — a supplier's counter is ordinary — and its order freezes it; `createDeliveryAction` refuses an address off the job off the address table it already reads, so the refusal costs nothing. **A JOB WITH NO ADDRESS SAYS SO AS SOON AS IT IS PICKED**, before anything is typed, with a link to `/addresses/new?job=` — any reader may add an address (#384), and nothing on the form is a draft to lose. Counted on 2026-11-20: 5 of the test base's 7 jobs hold no address (`UA00001`, `26-DEMO-03`, `23-USA-09`, `26-USA-12`, `25-USA-13`), and all 9 of the live base's — it holds no address at all, no delivery and no `Material Log` row — so the first delivery on the live base waits on its job's first address. The materials screens are closed on production, so no reader meets that yet.
- **WHO: WHOEVER MAY RECORD A DELIVERY ON THE JOB**, which is `createDeliveryAction`'s two questions asked of the job the delivery names — `canAccessJobDeliveries` and the job open. So a closed job's delivery keeps its address; its date, note and photo stay editable as before, since none of them moves stock. Both are asked inside `lib/deliveryAddress.server.js:correctDeliveryAddress` rather than in the action, `deleteDeliveryAsUser`'s arrangement, so a script can reach the real guard.
- **THE REFUSAL BELOW ZERO IS THE DELETE'S JUDGMENT, ONE FUNCTION FOR BOTH.** A delete and a correction both take a delivery off its address, so `deleteShortfall` became `shortfallWithout` for its second caller. The correction asks it before its write, writes, then asks `belowZeroAt` of the address it left — the stock read again, which counts any write that landed in between — and writes the old address back when a material there now stands below zero: `recordIssue`'s take-back, for a write that can be taken back as an issue's can.
  - **HOW FAR AN ISSUE AT THE SAME ADDRESS IS HELD OFF.** A second press: the form is busy. Two corrections of one delivery in one process: a lock on the delivery, and the delivery read again under it. An issue at the address the delivery leaves, in this process or another: the two reads after the two writes, since the later write is read after the earlier lands and so sees it; both may be taken back, which overdraws nothing. **No lock is shared with an issue**, because an issue locks one material at one address and a correction moves every material on the delivery at once, and two locks are never nested. **What is left**, none of it seen: a take-back that fails, which is logged; a third write in the same moment, an issue from the address the delivery was moving TO drawing on stock the take-back then removes; another delivery at the address deleted in the same moment, which cannot be taken back, so the correction yields; and two corrections of one delivery from two processes, which the lock cannot see.
  - **A PAGE DRAWN BEFORE THE ADDRESS CHANGED IS REFUSED AS OUT OF DATE, AND REFRESHES AS IT REFUSES (#378).** The form names the address it was drawn with, so two pages cannot both record a move from the same place; the refusal is judged before what was picked, so its reader is shown the delivery as it stands rather than told to pick again. Seen with two tabs: the second press read `This delivery's address was changed…` over the delivery's new address, its list redrawn.
- **THE RECORD IS A TABLE OF ITS OWN, `Delivery Log`, BECAUSE A DELIVERY HAD NOWHERE TO PUT IT.** `Recorded By` and `Created At` are its recording, and `Notes` is the recorder's own text. **`Material Log` was the other candidate and was refused**: its rows are signed changes to a job's stock, every one of them read into every count, and a correction changes no quantity a row could hold — it changes where the delivery's quantity stands, which the delivery itself says. A row stores both addresses, since the delivery holds only the one it stands at and the first correction's starting point is on no other row. It is written out of the lock, because its id is minted under the delivery's own child lock (`Deliveries::Delivery Log`, the eleventh relation) and two locks are never nested; a row that fails takes the address back, so a correction never stands without its row. The delivery's page draws `Activity` once it has a row, and a delete takes its rows with it, as an invoice's delete takes its variance log.
  - **`Order attached` WAS MADE WITH THE TABLE**, for #277's office attaching a delivery recorded with no order to one: a select's choices are written only at create (`airtable-access.md`). #277 writes it, with two links of its own (`PO`, `Material`), and its page says `Linked to` (below).
- **THE TEST BASE'S ONE DELIVERY OFF ITS JOB STAYS WHERE IT IS, AT SOO'S CHOICE, AND IT IS THE REFUSAL'S WITNESS.** `HYE-DL-260915-03` holds 2 EA of `Aluminum 2 in` at `Cedar Park Shop`, an address of `26-DEMO-02`, on `26-DEMO-01`, and #675's walk issued 1 EA from there (`HYE-ML-261119-01`). `26-DEMO-01`'s `Aluminum 2 in` stands at 0 at `Round Rock Compressor Station - Site` (2 delivered, 2 issued) and 1 at `Cedar Park Shop`; corrected to Round Rock it would stand at 2 there and −1 at `Cedar Park Shop`, so the correction refuses it, as #675 refused its delete — seen in a browser, the delivery unchanged. #677's race issued the last unit there, so it stands at 0 and a correction would leave −2, refused the same (`materials.md`). Its edit page says the address is not one of the job's.
- **WHAT EACH COSTS**, from the dev log on the test base as soo@, 2026-11-20, before and after on the same records: `/deliveries/new` 8 and 8; `/deliveries/[deliveryId]` for `HYE-DL-260915-02` 10 before and 11 once corrected — its `Delivery Log` rows, the address table in place of one address and the people in one batch in place of the recorder — while a delivery never corrected reads the tables it did; `/deliveries/[deliveryId]/edit` 4 and 5, the address table. A correction 15, or 16 when the delivery already had a row and its child id read its siblings; refused below zero 8; refused as out of date 4.
- **NOT SEEN IN A BROWSER:** the `not-on-job` sentence, since both test-base orders that name an address name `26-DEMO-01`'s, and a delete taking a delivery's rows, since the walk deleted no delivery. `offline/delivery-address.mjs` holds both.

### A delivery recorded with no order, and linking it to one (#277)

Material can arrive with no order in the app to attach it to. `/deliveries/new` records such an item with no order, it counts as stock at the address it was delivered to, the deliveries list marks it `No order, office to check`, and the office links it to an order once it knows which. `lib/deliveryLink.js` is the judgment and every word, `lib/deliveryLink.server.js` the reads and the writes; the words are Claude Design's Materials 2a and 2b, the screens' shape is not, and the four places the app says otherwise are in `docs/briefs/design-copy-findings.md`.

- **THE MATERIAL IS NAMED THROUGH THE CATALOG, NOT PICKED FROM `Materials`, AND THE LIVE BASE IS WHY.** The first design had the form offer every `Materials` row. Read before anything was built (2026-11-30): the live base holds **0 materials and 0 orders** against 777 categories, because a `Materials` row is made only when an order is generated (`lib/materialsCache.js`) — so on production that list is empty, and an item never ordered anywhere is in no list at all. So an item recorded with no order is named as `/prs/new` names one — the four category levels, `Size`, `Maker`, `Unit` — through the shared `CategoryPicker`, and the save finds or makes its material with `upsertMaterial` on the same identity a generated order uses. That is what lets the office's link find it: a later order for the same category, size, maker and unit names the same `Materials` row. An item named differently — another size spelling — is another material, and is corrected as any wrong item is, by deleting the delivery and recording it again. **A unit is required**, which the request form does not ask: an ordered item with no unit gets no material (`collectMaterialsCacheEntries` skips it), so an item recorded with none could never be linked. **#723 replaced the naming with a pick:** the materials catalog is on both bases since #722, so the row opens `MaterialPicker` on it as a request's item does, the save reads the material picked and refuses one that is no catalog row, and the item copies its name and unit (`lib/materialIdentity.js:materialCopy`). A later order for the same material names the same row because the request picks it too; nothing finds or makes a material, and the unit is the material's.
- **THE CATALOG IS READ WHEN THE FIRST ITEM IS RECORDED WITH NO ORDER, NOT AS THE PAGE LOADS.** `GET /api/deliveries/catalog` hands the tree (8 operations for 777 rows) and every material's identity key (one query per 100 materials), 10 operations on the test base; the page reads what it did. The keys are what lets the row say the design's first sentence — `No order on {job} has {item}.` — only where it is true: where an order on the job, from any vendor, holds the same material, the row says the second sentence alone. The judgment is `lib/materialIdentity.js`'s key, so the form and `upsertMaterial` cannot disagree about which material an item is. **Since #723 the catalog is `GET /api/material-catalog`'s, fetched as the picker first opens and kept across requests** (`lib/materialCatalog.server.js`, `materials.md`), and the first sentence is judged by the material's record id: `lib/deliveryLink.js:orderedMaterialIds` collects the materials of the job's ordered items counting as ordered, which the page already reads, so the key went with `upsertMaterial`.
- **EVERY VENDOR IS OFFERED**, where the form offered the vendors of the job's orders and told a recorder whose vendor had none to raise the request first and come back. Material from a vendor no order on the job names is recorded with no order now. The names were already read with the orders (`getDeliveryCandidates`), so the whole table costs nothing, and the action refuses a vendor id naming none. **#694 found that refusal turning away every vendor on a job with no request**, whose walk returned no names; the walk reads the vendors there now (below).
- **AN ITEM RECORDED WITH NO ORDER STAYS ONE EVEN WHERE AN ORDER HOLDS IT.** The recorder chooses `Record without an order` on a row; the action does not re-plan such a row against the orders it finds, because #679's `None of these` will send exactly that row for an item an order elsewhere holds. The office links it.
- **LINKING IS THE DELIVERY'S OWN ALLOCATION NARROWED TO THE ORDER CHOSEN** — `planDelivery` with the order as `poRecordId`, the hard restriction a packing list's PO is. What fits fills what is undelivered on that order's ordered items, oldest first; what does not is an over-delivered row on the last of them; an order delivered in full takes all of it as over. So an excess reads `Over-delivered`, and what an invoice charges past the order waits for a retroactive request (#674), with nothing of the link's own. The item's row takes the plan's first row in one write (`setDeliveryItemOrder`: `PO Item`, `Qty`, `Over Delivered` and the ordered item's frozen copies), and each further row is created beside it on the delivery. **Order of linking decides**, as order of entry does (#162): a linked quantity fills what is undelivered when it is linked, so a delivery recorded before another and linked after it can be the over one. #206's replay draws the boundary again if a delivery on the ordered item is deleted.
- **WHICH ORDERS: THE DELIVERY'S JOB, ITS VENDOR AND THE ITEM'S MATERIAL**, counting as ordered — withdrawn out, unsigned in, allocation's rule — one per order, oldest first, with what is undelivered of the material on it, and an order delivered in full kept with nothing undelivered, #162's reason for a wider dropdown. A delivery's vendor is fixed, so an order placed with another is not this delivery's whatever it holds.
- **THE STOCK DOES NOT MOVE, AND THAT WAS READ RATHER THAN ASSUMED.** `foldJobInventory` counts a delivery item's `Material` at its delivery's `Delivery Address` and reads nothing else of it; a link writes neither, and the rows it splits an item into add up to the item's quantity. `offline/delivery-link.mjs` folds a job's stock before and after a link that splits. **Seen on the test base:** `26-DEMO-06`'s `Plate, AL 1/4 in` stood at 24 SHEET at `Taylor Fab Yard` and 12 at `Hutto Laydown Yard` before `HYE-DL-261130-03` was linked to `HYE-PO-261130-01` (10 ordered) and after it, the delivery's 24 then 10 within and 14 over.
- **NOTHING ON AN INVOICE OR AN ORDER COUNTS AN ITEM WITH NO ORDER UNTIL IT IS LINKED.** `PO Items."Delivered Qty"` rolls up through `PO Item`, which it leaves empty; the three-way match fills ordered items and finds none; a retroactive request starts from invoice items and reads no delivery item (#674), where `overageEligibility` and `awaitsOverageRequest` passed one naming no ordered item until then. The one place it entered was the delivery's own invoicing chip, `awaiting-invoice` for a delivery holding no item on an order, which put such a delivery on the strip chasing vendors for invoices above `/invoices` although nothing can invoice it until it is linked. So `getDeliveryInvoicing` gives a delivery holding no item on an order no summary: its `Invoiced` cell reads `—` and the strip leaves it out. A delivery holding both kinds is judged on its items on an order. Seen: `HYE-DL-261130-02` (no order) off the strip, `-01` (both) and `-03` (linked) on it.
- **WHO LINKS: THE OFFICE, `withAdminAction`.** The issue says the office links, and the office runs with `Is Admin`; the President who is not Admin does not. The delivery's page reads the job's orders (five operations) only for an Admin on a delivery holding an item with no order, so every other page reads what it did. A reader who may not link reads the stock sentence without its instruction.
- **ONE FUNCTION LINKS, `linkDeliveryItemToOrder`, SO #674 LINKS THE SAME WAY.** It takes a delivery, an item and an order and nothing a screen holds; the order #674 raises for material bought before it is attached by this function.
- **THE LOCK AND THE TAKE-BACK, #680's SHAPE.** Under a lock on the item, the delivery, the item and the job's orders are read and the item's own row written — from then the link stands, and a second press in this process reads it linked. Out of the lock, the further rows and the `Delivery Log` row are created, each minted under the delivery's child lock (two locks are never nested); if either fails, the rows made are destroyed and the item written back as recorded, so a link never stands half made or without its row. Two links of one item from two processes are not held; none has been seen. **A page drawn before the link refreshes as it refuses (#378)**: seen with two tabs, the second press redrew the page with the item on `HYE-PO-261130-04` and its `Activity` line — and since the redrawn page offers no link, the dialog that would have held the refusal's sentence closed with it (#495).
- **A WRONG LINK IS CORRECTED AS A WRONG ALLOCATION IS**: delete the delivery and record it again, the PO its packing list names typed in — and record the right one first where some has been issued (#675). Unlinking would be the allocation-editing #162 left out, and the design draws none. An item that was linked by mistake and belongs to no order is recorded again with no order by `Record without an order`, which every row offers whatever orders hold the item — this said it could not be until #679's `None of these`, which the bullet above already contradicted; `None of these` is the same record for a row whose orders ship elsewhere, its material the one picked.
- **`Delivery Log` GAINED `PO` AND `Material`** (`scripts/import/ran/add_delivery_log_order_277.mjs`, on the test base and then the live one, each single-record by a hand toggle). An `Order attached` row names both, because a delivery can hold several items with no order linked one at a time, and the order read off the rows can be a retroactive request's later, whose attach step moves over-delivered delivery items onto it (#674; an overage order's until then, #167). The page reads the order in the read of orders it makes anyway, and names the material off the rows it holds.
- **WHAT EACH COSTS**, from the dev log on the test base as soo@, 2026-11-30, before and after on the same records: `/deliveries` 6 and 6, `/invoices` 11 and 11, `/prices` 9 and 9, `/materials/[jobCode]` for `26-DEMO-01` 13 and 13, `/deliveries/[deliveryId]` for `HYE-DL-260915-02` 11 and 11 — its packing list's PO now in the read of orders the rows make, one operation fewer for a delivery whose packing list names one and whose rows read orders anyway. `/deliveries/new` read 10 before and 11 after, the same reads: the walk's seed took the test base past 50 orders, and `getDeliveryCandidates` reads them 50 to a query. New: the catalog 10; a delivery's page for an Admin with an item with no order 15, a reader who is not Admin 7; recording a delivery of one item on an order and one with no order whose material was new 18; a link that splits 15 and one that fits 12, each with the wrapper's one; a link refused as made since 9.
- **`/prices` SHOWS A MATERIAL A DELIVERY MADE, AND SAYS IT HAS NO PRICE.** Soo asked, since such a material has none. The list reads `No vendor prices recorded for this item yet.` under its name and the material's page `No purchase orders recorded for this material yet.` — both true, neither a blank row; seen for `Plate, PVC, Fabricated 2 ft x 4 ft` before its order existed.
- **NOT SEEN IN A BROWSER:** a link whose further rows or activity row failed and was taken back, which `offline/delivery-link.mjs` holds by shape; two links of one item from two processes.

### Filling the orders shipped where a delivery stands (#679)

A delivery naming no order filled its vendor's orders for a material oldest first wherever they shipped, so on a job with two addresses material delivered to one could land on an order for the other, and the order it was meant for read as never delivered. `planDelivery` now takes the address the delivery stands at (`addressRecordId`). Soo's rule, and what each part of it is:

- **A PO NAMED ON THE PACKING LIST STILL DECIDES, WHEREVER THE MATERIAL WAS DELIVERED.** The address narrows only where no order is named; with one, the plan is #165's hard restriction as before, and the plan's `elsewhere` lists the order if it ships somewhere else, so the form says so before saving and the delivery's page after. The same holds for an order the recorder chose and for the office's link (#277), which hands `planDelivery` an order and no address — so a link reaches an order shipping elsewhere, and the delivery then reads as delivered elsewhere.
- **WITH NO ORDER NAMED, ONLY ORDERS SHIPPING THERE OR RECORDING NO ADDRESS, OLDEST FIRST, THE EXCESS ON THE LAST.** `shipsElsewhere` in `lib/deliveryAddress.js` is the one question: an order recording no address is never elsewhere, nor is anything judged of a delivery standing nowhere.
  - **AN ORDER RECORDING NO ADDRESS SHIPS ANYWHERE, AND THE BASE IS WHY.** Read on the test base on 2026-11-30, before this issue's seed: 9 of 52 orders name an address, and 19 of 68 ordered items are on one (#675 had counted 2 of 48 items). #386 froze the request's address onto the order and backfilled none, and #385 requires one on every request submitted since, so these orders are the ones made before and their number only falls. Excluding them would send almost every delivery to the recorder's choice; ranking them after the orders that name the address would make two queues of what is one oldest-first rule, over data that is leaving. The live base holds no order.
  - **`planDelivery` REFUSES A CALL NAMING NEITHER AN ORDER NOR AN ADDRESS, BY THROWING.** Without one, the only plan left is every order wherever it ships — the guess this rule exists to stop — so a caller that forgets the address fails rather than allocating across addresses. The form plans only once an address is picked or a PO typed; the action refuses a delivery with no address before it plans; the two demo seeds and `verify-deliveries-162.mjs` pass the address they record at, their orders recording none.
- **THE RECORDER IS ASKED IN TWO CASES, AND THEY ARE ONE QUESTION** (`BLOCKED.ordersElsewhere`). No order ships the material to the address; or every order that does — or records none — is delivered in full while an order shipping elsewhere still waits for it. The second is Soo's amendment to the first draft, which over-delivered it on the last order here: such material is more likely the other order's, and an excess here reads later as a quantity difference on the invoice. Where anything is left here, it fills here and the rest is over-delivered on the last order here, #165 unchanged; where nothing is left anywhere, it is over-delivered here, since no order elsewhere is waiting either. The orders offered are every order shipping elsewhere for the material from the vendor, one each with what it still awaits — `ordersOf`, which `linkOptions` now calls too, so the site's choice and the office's link list orders alike.
  - **PER ITEM, NOT PER DELIVERY.** Allocation runs per material, and which orders ship elsewhere differs per material; two items on one packing list can belong to two orders. A delivery-wide answer already exists and is the packing list's PO.
  - **`None of these` IS #277'S ITEM RECORDED WITH NO ORDER, ITS MATERIAL THE ONE THE ROW PICKED.** No catalog read, since the material is known; its frozen copies are any ordered item's of the material, as a planned row's are. The office links it later.
- **THE PREVIEW AND THE SAVE PLAN AT ONE ADDRESS WITH ONE CHOICE.** The form plans at the address in its control and sends it; each row sends its choice (`orderChoice`: an order's record id, `none`, or nothing); the action plans with both through the same `planDelivery`. A sent choice is honored as a typed PO is — any order on the job from the vendor holding the material, which a typed PO could name already — and a packing list's PO overrides it. An item sent unanswered where its orders ship elsewhere is refused with the form's own question, and a chosen order that no longer holds the item in #277's link refusal for the same fact. `offline/delivery-allocation.mjs` holds both calls' arguments by source.
- **THE ADDRESS DEFAULT IS ASKED OF THE ORDERS AWAITING EACH MATERIAL, NOT OF THE PLAN.** The plan waits on the address now, so it cannot also supply it. `awaitedOrderedItems` hands every order with something left for the material, address aside, or the last in fill order where none has; `deliveryAddressDefault` reads them as it read the plan's. Open orders at two addresses are two rivals, where the plan's oldest-first fill would have reached one and called the default agreed — and that matters now as it did not, because the default decides which orders are filled. Seen: pipe on `26-DEMO-07` with orders open at the site and the yard opened with no address and `disagree`'s sentence.
- **`Delivered elsewhere` IS READ, NEVER STORED, AND A FILTER BY #324'S RULE.** The delivery's `Delivery Address` against the address of each order its rows fill: a correction (#680) or a link (#277) moves it with nothing to keep in step. It is a state with no degrees and no end that nobody waits on, so `/deliveries` filters by it (`?elsewhere=1`) and the row wears it as it wears `Over-delivered`. The list reads where each order ships from `PO Items."PO Delivery Address"`, a lookup of the order's frozen address made for this (`scripts/import/ran/add_po_item_delivery_address_679.mjs`, the test base and then the live one, the same answer from each): `getPOItemsForReconciliation` reads ordered items whole, so the lookup costs nothing, where reading the orders would have cost one operation per fifty.
- **THE WORDS ARE SOO'S, AND THREE MOVED.** `No order on {job} ships {item} to {address}. Choose the order it belongs to, or record it without an order.` and `None of these, record it without an order` are as given. `Arrived at {address}; the PO ships to {PO address}` is `Delivered to {address}; {PO} ships to {address}.` and `Arrived elsewhere` is `Delivered elsewhere`: #166 and #227 spend `delivered` on this act and nothing on `arrived`, which `offline/line-vocabulary.mjs` bars from every sentence, and the PO is named because a delivery can fill several. The second case of the question needed a first sentence of its own, since `no order ships` is false where one does and is delivered in full: `The orders on {job} for {item} at {address} are already delivered in full.` Two sentences in JSX that the change made false were corrected with it: the delivery page's `oldest order first, skipping ones already fully delivered` and the form's `The app decides which order each item belongs to`.
- **WHAT EACH COSTS**, from the dev log on the test base as soo@, 2026-11-30, before and after on the same records: `/deliveries/new` 11 and 11; `/deliveries/[deliveryId]` for `HYE-DL-261130-04` 10 and 10, `HYE-DL-260915-02` 11 and 11, `HYE-DL-261130-03` 15 and 15; recording one item on an order with no PO 12 and 12. `/deliveries` read 6 before and 7 after, and main's page read 7 on the same base too: the walk's first delivery took the base to 51 delivery items, and they are read fifty to a query. A delivery delivered elsewhere reads the address table whole in place of its one row — 10 for `HYE-DL-261130-07` on main's page and on this one. Linking an item to an order that ships elsewhere 12, #277's figure for a link that fits.
- **SEEN ON THE TEST BASE**, on `26-DEMO-07` (seeded for this issue: a site and a yard, orders to each, one recording none): at the site, pipe filled the site's order and its excess stayed there, the yard's order — next in line under the old rule — untouched; a 90D elbow ordered only to the yard asked, and its yard order chosen read `Delivered to …; HYE-PO-261130-07 ships to Elgin Pipe Yard.` before and after saving; 3 in pipe whose site order was delivered in full asked in the second case, and `None of these` recorded it with no order; a 45D elbow filled the order recording no address; the yard's PO typed on a packing list delivered to the site filled that order and said so; the office's link of the 3 in pipe to the yard's order went through and added its line. `?elsewhere=1` listed five of thirty: the walk's two and three recorded before this rule, `HYE-DL-261021-01`, `HYE-DL-260915-01` and `-03`, which filled the oldest order wherever it shipped — `HYE-DL-260915-01` stands at `Round Rock Compressor Station - Site` and filled `HYE-PO-260915-01`, which ships to `Leander Yard - Gate 3`.
- **NOT SEEN IN A BROWSER:** the action's refusal of an item sent unanswered and of a chosen order withdrawn while the form sat open, which the form cannot send; `offline/delivery-allocation.mjs` holds the question's words and the arguments both sides pass.

### A GC-furnished delivery (#694)

Material the GC furnishes under the contract is not bought, and #693 records the request for it; this records it delivered. `/deliveries/new` offers `GC-furnished` under the job: the PO number and the vendor leave the form, every item is named through the catalog as #277's item with no order is, and the delivery is stock at the address it was delivered to — one of its job's (#680) — and fills the job's requests to GC oldest first (`docs/notes/materials.md` has the fill and the cancel's guard). The judgment and the words are `lib/gcRequest.js`; the field is `Deliveries."GC Furnished"`.

- **ON THE DELIVERY, A CHECKBOX, AND NOT ON ITS ITEMS.** Who furnished material is a fact of the delivery, as its vendor is, and the form asks it where it asks the vendor. **A flag per item was weighed and refused**: a delivery with a vendor would then hold items the vendor did not furnish, its `Vendor` false of them, and the list would need a state for a delivery partly furnished by each. **Reading an empty `Vendor` as the GC was refused** too: a vendor emptied by hand would read as material the GC furnished. **A truck carrying both is recorded as two deliveries**, one GC-furnished and one from the vendor — the form's own rule for a second vendor's material — the same photo, or none, on each; Soo judged it rare.
- **ONE READING OF IT, `isGcFurnished`.** `lib/airtable/deliveries.js` maps the field and no module but that function reads what it maps, so the field's shape can change in those two places. A screen's row carries the answer as `fromGc`. `offline/gc-furnished.mjs` holds the field's name to the mapper and the key's reads to the function.
- **ITS ITEMS ARE #277'S ITEMS WITH NO ORDER, AND NONE OF THEM WAITS.** `PO Item` empty, `Material` named through the HQ tree by `materialsNamedInCatalog`, the one sequence a request to GC named its material by too, until #723 — picked from the materials catalog since, as a request to GC's is. So what reads a delivery reads this one with no change, **and that was read rather than assumed**: `foldJobInventory` counts it at its address; `shortfallWithout` refuses its delete below zero (#675) and `correctDeliveryAddress` its correction (#680); `getDeliveryInvoicing` gives a delivery holding no item on an order no summary (#277), so its `Invoiced` cell reads `—` and the strip chasing vendors above `/invoices` leaves it out; `PO Items."Delivered Qty"` rolls up through `PO Item` and never sees it; no price row is written, a material it makes first being listed on `/prices` with none as #277's and #693's are. **What it changes is who waits**: `holdsItemWithoutOrder` and `itemsWithoutOrder` take the delivery and answer nothing for a GC-furnished one, so it carries no `No order, office to check`, draws no line to the office and offers no link, and `linkDeliveryItemToOrder` refuses one (`gc-furnished`) before it reads the job's orders.
- **THE ACTION READS NO ORDER FOR IT.** `createDeliveryAction` plans nothing for a GC-furnished delivery, so `getDeliveryCandidates` is not called; a vendor, a PO or an item on an order sent with the choice is refused — calls the form does not make — and `createDelivery` refuses a vendor or a PO beside the checkbox as the backstop.
- **WHERE IT SAYS SO IS SOO'S.** The list's `Vendor` cell and the delivery's `Vendor` line, on its page and its edit page, say `GC-furnished` in gray: the GC is who furnished it, and that is the place a GC's own name will take. The `Delivered` cell carries no mark of its own. `PO on packing list` is not drawn on one, and the line under the facts names no vendor or PO to edit. The rows' `Order` cell keeps `No order`, the true word for an item no order holds, and the sentence about how the rows were allocated is not said, since nothing allocated them. A material's activity says `Delivered 25 FT · GC-furnished`.
- **A FILTER, BY #324'S RULE**: the delivery holds the value itself, with no degrees, no end and nobody waiting on it — `?gc=1`, `GC-furnished`, as `Delivered elsewhere` is. The search box reads the vendor cell, so `GC` finds them.
- **WHO RECORDS ONE: WHOEVER RECORDS A DELIVERY**, `canAccessJobDeliveries` on an open job, the same as any delivery. Taking material in is the site's act whoever furnished it; recording and canceling the request stay the inventory's (`authorization.md`).
- **#277'S EVERY-VENDOR RULE REFUSED EVERY VENDOR ON A JOB WITH NO REQUEST, FOUND WALKING THIS ISSUE'S JOB.** `getDeliveryCandidates` returned before reading anything for a job with no request — so no order — and with no vendor names, so `createDeliveryAction` refused any vendor with `Select the vendor who delivered.` at two operations, while the form offered every vendor. It reads the vendors there now, one operation, and `offline/delivery-link.mjs` holds it.
- **WHAT EACH COSTS**, from the dev log on the test base as soo@, 2026-11-30, before and after on the same records: `/deliveries` 7 and 7, `/deliveries/new` 11 and 11, `/deliveries/[deliveryId]` for `HYE-DL-260915-02` 11 and 11 and for `HYE-DL-261130-02` 12 and 12, its edit page 5 and 5, `/invoices` 12 and 12. New: a GC-furnished delivery's page 6, against 11 for a vendor's, since it reads no order and no vendor; recording one of three items, one material new, 18, and of one item 9 — no order and no vendor read; a vendor's delivery recorded with no order on a job with no request 10, the vendors' read included, where it was refused at 2; a GC-furnished delivery's delete refused below zero 10, and one deleted 11.
- **SEEN ON THE TEST BASE**, on `26-DEMO-09` (made for this issue: two addresses, requests to GC for two sizes of pipe, #693's `26-DEMO-08` untouched): `HYE-DL-261130-09`, GC-furnished, three items at `Bastrop Plant - Site` with no photo — the requests filled oldest first, the size nobody requested simply stock, `Vendor: GC-furnished` on its page and in gray on the list, `?gc=1` listing it alone and `?noorder=1` leaving it out, off the strip above `/invoices`; `HYE-DL-261130-10`, a vendor's delivery with no order on the same job, recorded once the vendor rule above was fixed, still `No order, office to check`; `HYE-DL-261130-11`, GC-furnished, recorded and deleted, its request's received figure falling back with it; `HYE-DL-261130-09`'s delete refused below zero once 6 FT of its 3 in pipe was issued.
- **NOT SEEN IN A BROWSER:** a link pointed by hand at a GC-furnished delivery's item, which no page offers, and the action's refusals of a vendor, a PO or an order row sent with the choice; `offline/gc-furnished.mjs` holds each by source.

### A delivery recorded with or without a packing list photo (#700)

#162 required a photo at creation as the evidence a delivery happened, so material that came with no packing list, or before anyone could photograph one, waited outside the app. A delivery is recorded with or without one now, and one is attached later on its edit screen by the photo form that replaced one — `replaceDeliveryPhoto`, still the field's second and last writer.

- **THE URL GUARD STAYS WHERE A URL COMES.** A url the action is handed is our own Blob store's before anything is written (#438); the refusal of one that is not keeps `Attach a photo of the packing list.`, the sentence a missing photo got, reachable now only by a call the form does not make. No url, no file, and no clean-up scheduled for an upload that never happened.
- **THE FORM'S BUTTON WAITS FOR AN UPLOAD IN FLIGHT AND NEVER FOR WANT OF A PHOTO**, so a delivery is not recorded without the photo its recorder is attaching; a failed upload is no photo, its red line still under the field. The label says `(optional)` as `Notes` does.
- **A DELIVERY WITHOUT ONE SAYS `none`**, on its page and its edit page, as `PO on packing list` says it of a packing list naming no PO. The amber line it replaces — telling the reader to reload in a moment if the photo was just uploaded — had no recorder's case behind it: a photo is on the record from its create, its attachment id being what #140's clean-up polls by, so only seeded deliveries, which carry none, met it. The edit page's photo form says `Attach a packing list photo` and `Attach photo` where none is held, and its failure says which it was doing.
- **THE DELETE NAMES THE PHOTO ONLY WHERE THERE IS ONE**, in all three voices, and `plain` says nothing of ordered items to a delivery recorded against none — a delivery with no order (#277) or a GC-furnished one (#694) had been told `the 0 ordered items it was recorded against go back to showing nothing delivered`.
- **THE LIST'S EMPTY STATE LOST ITS TEACHING SENTENCE**, `the packing list photo is what makes it a record`, which was the rule #700 removes; it says when a delivery is recorded.
- **THE INVOICE FILE AND THE QUOTATION STAY REQUIRED, AND THE BRIEFS SAID THE THREE WERE ONE RULE.** An invoice is entered from the vendor's document and a request from its quotation, so each document is what its record is; a delivery is recorded from material on the ground. `invoices-new.md`, `prs-new.md` and `deliveries-new.md` each said the requirement matched the other two, and say why they differ now.
- **THE SAME PREMISE, FOUND IN THE REPOSITORY AND THE BASE AND SWEPT**: the base's description of `Packing List File` (`Required at creation`, both bases, by `scripts/import/ran/add_gc_furnished_694.mjs`), the delivery briefs and `_shared.md`, `strings/unreachable.md`'s gate, `docs/demo/runbook.md`'s empty-state line, `scripts/demo/seed_full_demo.mjs`'s comment, and comments in `lib/deliveryAllocation.js`, `lib/deliveryDelete.js` and `app/invoices/AwaitingInvoiceStrip.js`.
- **WHAT EACH COSTS**: attaching a photo to a delivery holding none 3 operations, a replacement's figure. Every page above reads what it did.
- **SEEN ON THE TEST BASE**: `HYE-DL-261130-09` and `-10` recorded without a photo, each page reading `Packing list: none`; a photo put on our Blob store and posted through `-09`'s own edit form, its page then naming the file; the delete dialog of `-09` naming its photo and of `-11` naming none.

### A GC-furnished delivery names its GC and each item's number (#699)

#694 marked a delivery GC-furnished with a checkbox; a job can work under several GCs now, so the delivery names which one, and each item carries that GC's number for its material. `docs/notes/materials.md` has the numbers' rules and the fill by GC.

- **THE CHECKBOX BECAME A LINK, AND THE FACT KEPT ITS ONE READING.** `Deliveries."GC"` names the GC, and a delivery naming one is GC-furnished — `lib/gcRequest.js:deliveryGc` and `isGcFurnished` are still the only readers of what `lib/airtable/deliveries.js` maps, so every screen #694 taught to ask moved with two functions. A field's type cannot be PATCHed (`airtable-access.md`), so the link is a new field and `GC Furnished` stays read by nothing, its description saying so, until it is deleted by hand **after the merge**: the code on main writes it on every delivery, and `test.hyeusa.com` runs main on the test base, so deleting it first would refuse every delivery there until the merge rebuilt it. The test base's one GC-furnished delivery took `Test GC`; the live base held none.
- **WHICH GC IS ASKED UNDER THE JOB, AND THE WRITE ASKS THE JOB.** The form names the job's one GC, asks which where it has several, and holds the choice with a sentence where it has none; `createDeliveryAction` asks `chosenGc` of the job it reads anyway, so a GC that is not the job's, or none where several are, is refused before anything is read about the items.
- **EACH ROW STARTED AT THE GC'S NUMBER, UNTIL #709 (below) PICKED IT FROM THE REQUESTS**, looked up as it is typed: one the GC has names its material and asks nothing else, one it has none for is named through the catalog under it. The catalog is read only once a row needs it, where #694 read it as soon as the box was ticked. Two rows of one number are one item, keyed by the number where a vendor's no-order rows are keyed by identity, and the items copy the number as the GC's row keeps it.
- **WHERE IT SAYS SO**: the list's `Vendor` cell, the delivery's `Vendor` line and its edit page's say the GC's name in gray where #694 said `GC-furnished` — the place #694 kept for it — and each item says its `GC material #` under its name. The filter keeps #694's word; the search box finds the GC's name. **Seen on the test base**: `HYE-DL-261201-01` on `26-DEMO-10`, from Test GC 2, `Vendor: Test GC 2` on its page and in gray on the list beside `HYE-DL-261130-09`'s `Test GC` under `?gc=1`; and on `26-DEMO-10` with no GC yet, the box held with `26-DEMO-10 has no GC linked yet. Ask the office to link the job's GC.`
- **WHAT EACH COSTS**, from the dev log on the test base as soo@, 2026-12-01, before and after on the same records: `/deliveries` 7 and 8, the GCs' names, none on a list holding no GC-furnished delivery; `/deliveries/new` 11 and 12 where an offered job has a GC; `HYE-DL-261130-09` 6 and 7, its edit page 4 and 5; `HYE-DL-261130-10`, a vendor's, 8 and 8. Recording one item by a number the GC has 9, as #694's one item did.

### A GC-furnished delivery takes its items from the requests to its GC (#709)

#699's rows started at the GC's number, typed by hand. Soo decided a number is typed where the request to GC is recorded and not on the delivery: a row picks from what the job asked its GC for and has not yet received in full, and material nobody requested is named through the catalog with no number. `docs/notes/materials.md` has the fill by received date, what moves the received figures and why the number stopped being required; `authorization.md` has the route's gate.

- **THE FORM READS THE REQUESTS ONCE A GC IS NAMED, NEVER AS THE PAGE LOADS** — `GET /api/deliveries/gc-requests`, on the catalog route's reason (#277): the page reads nothing new and a vendor's delivery costs what it did. It hands over the GC's requests, what the GC's deliveries on the job already hold, delivery by delivery, and the materials still waiting with their line, unit and number. A GC picked again reads again and starts the rows again, so a row never holds another GC's material.
- **A ROW IS ONE OF TWO KINDS, AND THE ACTION ASKS WHICH.** Picked from the requests, a row sends `requested` and the material; named through the catalog, #277's four levels, size, maker and unit. `createDeliveryAction` refuses a GC row that is neither, and `gcFurnishedItems` refuses a picked material the GC was never asked for on the job (`not-requested`) before the catalog's naming may write one — calls the form does not make, held by source in `offline/gc-furnished.mjs` and `offline/gc-request.mjs`, each shown failing under a mutation. GC rows are not grouped by #277's vendor key: one material is one item, however its rows were picked. Where nothing is waiting every row starts named through the catalog and says why; once every waiting material is on a row, `+ Add item` adds that kind, as #277's form does once every ordered material is on one.
- **WHAT A ROW FILLS IS SAID BEFORE THE PRESS**, under each material's first row, by `lib/gcRequest.js:gcDeliveryPreview` — the inventory's own pour, with and without the delivery — so the form and the screens after it cannot disagree, and it follows the received date and the quantity as they are typed. Over-request is said in amber and recorded, Soo's call: what the GC sends is on the ground.
- **THE DELIVERY'S NUMBER CODE WENT, AND WHAT THE REQUEST TO GC'S PAGE RUNS STAYED.** The form's number lookup and its per-row number state, and `createDeliveryAction`'s call to `materialsForGcCodes`, were the delivery's alone and are gone; the lookup route, its hook and `materialsForGcCodes` are the request page's and unchanged. **Two refusals inside them are unreachable now and stayed**: `gcMaterialCodesDisagree`'s `code-twice` and `material-twice` — one number on two items naming two materials, one material on two items under two numbers — which only a delivery's several rows could reach; the request names one item. Its docstring says so, and the two sentences stay in `GC_MATERIAL_CODE_COPY` beside it, since `materialsForGcCodes` still takes a list; they go if the request never takes more than one item, which is the request page's call and not this issue's. #725 lifted `code-twice` and its sentence, since one number may stand for several materials; `material-twice` stays. `materialFacts`, the line parts an item copies off a material, was the request's and is now the delivery's too, exported from `lib/gcMaterialCode.server.js` rather than written twice.
- **WHAT EACH COSTS**, from the dev log on the test base as soo@, 2026-12-03, on one dev server: `/deliveries/new` 11, its server code unchanged; the requests to a GC read once it is named, 4 on a job with no delivery — the session, the job, its requests to GC, the waiting materials — 5 where nothing is waiting and 6 with the GC-furnished deliveries' items, against #699's 3 for each number typed (2 for one the GC has none for), so a one-item delivery reads 1 to 3 more before its press and one of three items 3 to 5 fewer. **Recording one item 11 on both sides**, main's files swapped in on the same job: the requests to GC read where main read the GC's numbers, and the deliveries and their items 3 each, the read after #684's write included, as main's; #699's 9 was measured before #684. One item picked from the requests and one named through the catalog, a material new to the base, 17. A delivery's page 7 and a material's page 10 on `26-DEMO-11`, measured on this branch alone: neither page's reads were touched.
- **SEEN ON THE TEST BASE**: `docs/notes/materials.md` lists the deliveries and requests on `26-DEMO-11` and `26-DEMO-12` and what each filled. On the form: the options naming `GC material #TG-100` and what was not yet received; `Pick a GC first…` on the two-GC job until one was named; the preview of 14 FT saying `Requested 2026-12-01 · GC request #GCR-709-1` 10 FT and `Requested 2026-12-02` 4 FT; the amber line for 2 FT beyond a 3 FT request; the gray line for a delivery received before both requests; and, once everything was received, `Nothing requested from Test GC on 26-DEMO-11 is waiting to be received. Each item is recorded without a request to GC.` with a catalog row in place. `HYE-DL-261203-03`'s page names `GC material #TG-100` under its pipe and nothing under its nut.

### A retroactive request raised from the invoice (#674)

Material bought before its order reached a request two ways until here: an overage request raised from a delivery past its ordered item (#167, #217, #265), and a direct purchase recorded apart from the invoices (#272). #674 makes them one kind, the retroactive request, raised from the invoice whose invoice items charge what no order covers. `lib/retroactiveRequest.js` is the judgment and every word, `lib/retroactiveRequest.server.js` the reads and the writes, and a request's kind is `lib/prKind.js`'s, read off `Purchase Requests."Invoice"`.

- **ONE KIND, RAISED FROM THE INVOICE, BECAUSE THE TWO OLD KINDS WERE ONE FACT AT ONE DOCUMENT.** An excess on a delivery and an invoice naming no order both reach the office as a vendor's invoice charging for something no order covers, so the request starts at that invoice and a delivery raises nothing. Its vendor and job are the invoice's, and its quotation is the invoice's own file, re-uploaded to our Blob store (`uploads-and-drafts.md`).
- **WHAT AN INVOICE ITEM CHARGES BEYOND AN ORDER IS ALL A REQUEST MAY COVER (`beyondOrder`).** On an invoice item recorded `Not on a PO`, all of it. On one charging an ordered item, what that ordered item's quantity does not reach once every invoice item on it is filled oldest first in entry order — `lib/deliveryStatus.js:fillOldestFirst`, the three-way match's own rule, through `getWithinOrder` — so an ordered item invoiced twice past its quantity puts the excess on the later invoice item, the one that charged it. `offline/retroactive-request.mjs` holds the cap from both sides and that composition.
- **ONE RAISE CONTROL PER INVOICE, COVERING EVERY OFFERED INVOICE ITEM.** The invoice's page says how many of its invoice items wait and offers `Raise retroactive request` once. The draft it makes holds a request item per waiting invoice item no draft holds, each asking for all that invoice item has beyond its order at the price the vendor charged, its category taken from its ordered item's material where there is one. An invoice item a draft covers still waits — the strip and the page name who holds the draft — but is not offered again; one a submitted request covers has left the wait; one only a withdrawn request covered is offered again (`coverState`, over `lib/prWait.js`'s stages). The raise reads the coverage again under a lock on the invoice, so a second press in the same process is refused rather than making a second draft.
- **THE REQUESTER MAY LOWER OR REMOVE REQUEST ITEMS, AND WHAT IS LEFT OUT WAITS AGAIN.** `retroactiveItemsRefusal` is asked on every save, every submission and a signer's edit turn, over coverage read afresh (`retroactiveSaveRefusal`): each request item covers an invoice item on the request's invoice, once, in that invoice item's unit, for no more than it has beyond its order, and not one another live request covers. A blank quantity is not refused, since a draft may be half-finished. A removed request item's invoice item, and what a lowered one did not ask for, are still beyond an order and wait for a request again. Signing is the ordinary chain (`purchase-requests.md`).
- **THE ORDER'S GENERATION ATTACHES THE INVOICE ITEMS (`attachRetroactiveItems`), #167's SETTLEMENT IN ITS NEW PLACE.** Per ordered item made from a request item: an invoice item whose whole quantity was asked for is re-pointed, its `PO` and `PO Item` becoming the new order's; one charging more keeps the rest, and the part asked for is split off onto a new invoice item on the new ordered item at the same price and `Position`, the request item then naming the invoice item split off. Where the invoice item charged an order past it, that ordered item's over-delivered delivery items move onto the new one, whole rows up to what was attached, through `reattachDeliveryItemToPOItem`'s three-field write with `Former PO Item` naming where they were. The variances are judged again once, `judgeInvoiceAgain` with `totals: false`: quantities and prices sum to what they did, the header does not move, and a paid invoice is attached the same as an unpaid one. Idempotent per pair, and outside generation's rollback for #165's reason. The order itself is never sent (`purchase-orders.md`).
- **AN INVOICE CHARGING NO ORDER IS RECORDED AT ONCE, AND ITS JOB IS OPTIONAL.** Both invoice forms offer `Not on a PO` beside the ordered items; such an invoice item names what it charges, typed from the vendor's invoice, and needs a unit — `createInvoiceItem` throws on one with no name, and still on one on a PO naming no ordered item (#278). While no invoice item names an order the form asks for the invoice's `Job`, optional: the open jobs alone (`GET /api/jobs`), and on the edit screen the job the invoice holds as well once it has closed; a job newly named is refused closed (#488). That job is the invoice's own only while it charges no order (`lib/invoiceJob.js`), and it decides who sees the invoice and who raises the request, so an invoice with no order and no job is the office's alone and its page asks the office to add the job.
- **WHO RAISES: A READER WHO SEES THE INVOICE AND REACHES ITS JOB'S DELIVERIES**, `canAccessJobDeliveries` on the job `jobForInvoices` gives it — the site, the axis the overage request and the direct purchase's claim stood on. `authorization.md` has the gate and the exemption. Raising does not ask whether the job has closed: the draft stands on the invoice's job, and `/prs/new` keeps the job a draft holds (#488).
- **THE STRIP ABOVE `/prs` LISTS THE INVOICES WAITING**, oldest entered first (`getInvoicesAwaitingRequest`): an invoice with an invoice item beyond an order that no submitted request covers, on a job the reader reaches — an ordered item's excess only once the office has asked the site (#672). Its first read is the invoice items naming no ordered item, or flagged `Has Quantity Variance` with `Site Asked At` set, so a base with nothing past an order costs it one read. An invoice with no job is not listed.
- **DELETING THE INVOICE IS REFUSED WHILE A REQUEST RAISED FROM IT STANDS**, withdrawn ones apart: the request's items cover the invoice's items, and once its order is generated those invoice items charge that order.
- **UNOBSERVED, AND STATED IN THE SERVER MODULE'S HEADER RATHER THAN LEFT TO BE FOUND.** An attach that fails leaves the order standing and the invoice items where they were while the request reads as covering them, and nothing runs it again — `generatePOForApprovedPR` returns early once the order exists — so the invoice is corrected in Airtable by hand, the server log naming it. Two readers raising from one invoice at once can each get a draft covering the same invoice item, since the lock holds one process; the second draft is refused on its first save or submission, which reads the coverage again.
- **NO DATA MIGRATION.** Read on both bases before the change: no `Direct Purchases` row and no request linked from `Delivery Items."Overage PR"`, so nothing stood on either old kind. Their fields and the table go by hand after the deploy, in the order `data-model.md` gives.

### Settling a variance through the site or the vendor (#672)

An Admin settled a quantity variance by accepting it (#648), so material billed beyond its order was approved without the signers a request for it would have had, and an invoice whose variance the office had raised with its vendor read the same as one nobody had looked at. A quantity variance has no `Accept` now. The office asks the site for a retroactive request, or raises the variance with the vendor; a price variance can be raised with the vendor too, and accepted while it waits. `lib/varianceWait.js` is the judgment and the words.

- **TWO WAYS OUT, EACH LEAVING THE DECISION WITH SOMEBODY WHO CAN MAKE IT.** Billed beyond the order is either material the site took, which a request's signers approve as they approve any purchase (#674's retroactive request), or the vendor's mistake, which a corrected invoice from the vendor removes. Accepting it was a third way that skipped both, so it went; a price variance keeps `Accept`, since a price the office decides to pay is the office's to decide (#648).
- **THE OFFICE ASKS FIRST, AND NOTHING WAITS ON THE SITE UNTIL IT DOES.** An ordered item's excess no longer waits for a request by itself (`waitingItems` asks `asksForRequest`): which of the two it is, the office finds out, since it holds the invoice, and a request raised for a vendor's mistake would have the signers approve the mistake. An item on no order waits as #674 made it — nobody ordered it, so there is nothing to rule out. `offline/variance-wait.mjs` holds both halves and was seen failing with the ask dropped from the filter.
- **AN ASK IS A ROW AND A CACHE, WRITTEN BY ONE FUNCTION (Soo's amendment).** `Ask site` writes a `Site asked` row on `Invoice Variance Log` with the two quantity figures, and `Invoice Items."Site Asked At"` copies its moment, so the strip above `/prs` finds an asked item without reading the log. `lib/variance.server.js:writeSiteAsk` writes both, row first, and is the only writer of the field (`offline/variance-acceptance.mjs`); an ask or a decline whose field fails takes its row back out, as an acceptance does, while a `Cleared` row stays and the next judgment empties the field without a second row. A `Declined` row empties it, and so does the `Cleared` row a corrected invoice or a request's order writes when the variance goes, so the item leaves the strip with its ask; asking again writes the new moment, and the wait counts from it.
- **A WITHDRAWN REQUEST ENDS THE ASK WITHOUT A ROW.** Withdrawing is the request's own act, on its own screens, so it is read rather than written: an ask stands while `Site Asked At` is set, unless a request raised after it was withdrawn and none raised after it still stands (`siteAsk`), the requests' own `Created At` against the ask's moment — the coverage the strip and the page read anyway. A request older than the ask cannot end it. The page says `Reopened · {day} — HYE-PR-… was withdrawn.` and offers `Ask site` again; the cache stays set until the office asks again or the variance goes, which is why the strip asks the coverage too.
- **THE SITE DECLINES WITH A REASON, ON THE SAME GATE AS RAISING.** `Decline` is offered while the ask stands and no request answers it, to a reader who may raise the request on the invoice's job (`authorization.md`). The app has no status refusing a request (#122) — a signer returns one, its requester withdraws it — so a declined ask is the site turning down the office, and its reason is what the office takes to the vendor.
- **THE VENDOR MARK KEEPS NO CACHE.** `Raise with vendor` writes a `Raised with vendor` row, which stands until an `Accepted` (a price variance) or `Cleared` row on its kind (`vendorMark`). Only the invoice's own page shows it, and that page reads the log already, so a field would only be a second copy to keep true. `judgeInvoiceAgain` ends a mark on a variance a save took away, which is what a corrected invoice is: the edit screen takes the vendor's new file with the figures typed from it, `replaceInvoiceFile` writing `File` in the same press as `updateInvoice`, after which `after(confirmIngestThenDelete)` takes the upload off the Blob store, `createInvoiceAction`'s step.
- **WHERE THE LOG IS READ.** `updateInvoiceAction`'s re-judgment read the log only when a cache said something was accepted; it now reads it too when an ask is to end (an item holding `Site Asked At` whose quantity variance went) or a flag clears on an invoice with rows, where a vendor mark may stand. `recordInvoiceItemsRemoved` writes `Cleared` for a removed item only where something runs on it — an acceptance, a vendor mark, or an ask — so a removed item nobody had looked at leaves no row.
- **WHAT A STAGE CHIP SAYS.** Once a request covers an asked item, the wait chip gives way to how far the request has got, `coverStage`: `draft with {name}`, `Requested · HYE-PR-…`, `Approved · HYE-PR-…`, `PO created · HYE-PR-…` — each a link for a reader who may open the request. `PO created` and not `Ordered`, since a retroactive request's order is never sent (#281). After the order's generation `attachRetroactiveItems` moves the excess onto it and the variance clears, so the stage chip is seen mostly before then; the share on the retroactive order then carries `Retroactive`, `/pos`'s mark.
- **NO MIGRATION, AND ONE FIELD TO DELETE.** `Quantity Variance Accepted` is read and written by nothing; a quantity variance accepted before the deploy reads open again, which is what the issue asks of it. Its description says so on both bases, and it goes by hand after the deploy (`data-model.md`).
- **A REFUSED REASON TAKES THE CARET BACK (#522's rule).** `Accept` has disabled its submit while it sends since #648, which drops focus to the page, so the refusal of a blank reason left the reader nowhere, and `Decline` took the same form. Both actions mark that refusal `refused: "reason"`; `ReasonFields` marks the box around the reason `data-refused`, makes the sentence its description, and hands its form to `useRefusalFocus` once the sentence has rendered — the controls' one rule, which finds a `textarea` in a refused field since then. The wrapper keeps the form's 4 between the sentence, the label, the box and the buttons. A refusal that is not the reason's — a page out of date, a failed write — still leaves focus on the page, as every undrawn form's disabled submit does. `offline/variance-acceptance.mjs`'s sixth block holds the marks, and each of its ten assertions failed under one of fifteen mutations. Read on the test base as soo@: a blank `Decline` on `HYE-INV-261203-09`, and blank `Accept`s on `HYE-INV-260911-08`'s price variance and its totals, each went from the box to the page while the action ran and back to the box, marked invalid and described by `Reason is required.`, and wrote nothing.
- **UNOBSERVED, AND IN THE SERVER MODULES' HEADERS.** An ask and a decline take no lock, because writing a log row takes the invoice's own lock for its ID and two locks are never nested; two presses at once can each write a row, and the field keeps whichever write lands last, which the page then names.
- **THE BASES.** `scripts/import/ran/add_variance_waits_672.mjs` made `Site Asked At` on both (`fldzWhARAm4VvmPZe` on the test base, `fldDzKQOfLVlXqy95` on the live one) and wrote the descriptions. `Event`'s three options are Soo's hand step, taken on both on 2026-12-03; the UI gave the first two `blueLight2` and `cyanLight2` where the step asked for `purpleLight2` and `blueLight2`, and `EVENT_CHOICES` keeps the UI's, since the app reads no color. The re-read finds both bases alike and exits 0.
- **THE WALK, ON THE TEST BASE (2026-12-03).** soo@ as the office, `scoped-fixture@` as the site of `26-DEMO-01`, `authz-fixture@` for a refusal, each signed in through `/login` on its own host. `HYE-INV-261203-08` (`HYE-PO-260911-31` and `-34`): `Ask site` wrote the row and the field at one moment and the strip listed the invoice, reading no log; the site's `Decline` emptied the field and the strip, and `Ask site` came back for the office; asked again, `HYE-PR-261203-04` showed `draft with Scoped`, then `Requested · HYE-PR-261203-04`, and its withdrawal showed `Reopened · … was withdrawn.` with the field still set and the strip empty; asked a third time, `HYE-PR-261203-05`'s one approval generated `HYE-PO-261203-04`, which took the two over the order with `Retroactive` beside it, and the `Cleared` row emptied the field — so `Approved ·` and `PO created ·` were not seen, as the stage bullet expects. The Bushing's price variance was raised with the vendor and accepted while it waited, which ended the mark. `HYE-INV-261203-09` (`HYE-PO-260915-02`) held both marks and an ask on one item at once; an edit with the vendor's corrected file and figures wrote two `Cleared` rows, emptied the field and replaced `File`, and both uploads read 404 on the Blob store afterwards. `askSiteAction` and `raiseWithVendorAction` posted from the site's session returned their Admin refusals; `declineSiteAskAction` on a `26-DEMO-04` invoice returned `Invoice not found.`, and from `authz-fixture@` stopped at `requireUser()`'s job step with one read. `HYE-INV-261203-09` was left at 50 with an ask standing, so the strip has one row to show.
- **WHAT THE SCREENS READ, BRANCH AGAINST `main` ON ONE BASE STATE** (dev-log ops, soo@, the files swapped byte for byte and back). Before any ask: the invoice detail 8 against 9 on both invoices (nothing waits, so the page skips the orders' requests it reads for the job only once something does), `/prs` 6 against 11 (the strip's first query finds no asked item), the edit screen 7, `/pos/[poId]` 11 and `/invoices` 12 on both. With an ask standing on `HYE-INV-261203-09`: the detail 10, its edit screen 6, `HYE-INV-261203-08`'s detail 11, `/prs` 11, `/pos/HYE-PO-260915-02` 13 and `/invoices` 12 — the same on both. The actions: `askSiteAction` 8 to 10, `raiseWithVendorAction` 7 or 8, `declineSiteAskAction` 5, and `updateInvoiceAction` 20 for a save that replaced the file and wrote two `Cleared` rows, the log read included.

### Settling a totals difference while entering the invoice (#673)

The vendor's Invoice Total differing from the sum of what was typed in from the document was a flag an Admin accepted afterwards (#648), and only the person holding the document knows why the two differ. The entry and edit screens now ask before the save: correct the figures, or choose a reason and save as it is. Nothing is left open once the invoice is saved, and nothing in it is any narrower than entering an invoice already is. `lib/invoiceTotals.js` is the judgment and the words; `app/invoices/TotalsReason.js` the control both forms draw.

- **THE QUESTION IS ASKED WHERE THE DOCUMENT IS.** A vendor rarely adds a total up wrong, so a difference is nearly always something on the paper the items do not carry — a discount, a fee, rounding — and an Admin reading the invoice later knows less than whoever typed it. The reasons are `Discount or credit`, `Surcharge or fee`, `Rounding`, `Vendor's math error` and `Other`, which takes a description. `Surcharge or fee` is a charge with no field of its own: shipping, tariff and sales tax have theirs.
- **THE SAVE IS REFUSED, NEVER BLOCKED.** Both actions judge before their first write and refuse a difference with no reason, or `Other` with nothing typed, naming the control (`totalsReasonRefusal`); the form draws the sentence beside it rather than at the top and puts focus there (#522), which is why `useRefusalFocus` reaches a `select` since this issue — no screen on the assets axis draws one inside a refused field, read in code. Neither control is `required`, so the words are the app's and not the browser's. Totals that agree ask nothing and write nothing.
- **ONE SUM FOR THE FOUR PLACES THAT ASK** (`invoiceSum`). Both forms show it as `Calculated total` and decide from it whether to ask; both actions refuse from it before writing. Airtable's `Calculated Total` is the same four terms and still sets `Totals Differ` after the items are linked; the two agree because every figure is whole cents (#405) and the half-cent rule is `checkTotalsDiffer`'s alone. The edit's sum is its own action's — each item's quantity once its writes land, at the unit price the save gives it, and an item the form did not send at what it holds — so the edit form's preview now counts an item kept as it is, as Airtable does, where it used to leave it out.
- **WHAT A SAVE WRITES.** `Totals Reason`, `Totals Reason Notes`, `Totals Explained By` and `Totals Explained At`, while the totals differ (`totalsReasonWrite`). An edit that leaves the reason, its notes and the difference as they were writes none of them, so correcting a Due Date does not make the editor the one who explained the totals; one that moves the difference asks again — the edit form shows the stored reason only while the difference it was given for stands (`storedReasonHolds`) — and one that makes the totals agree empties all four. The difference is what is compared, not the two totals, so both moving by the same figure leaves the reason standing.
- **THE DETAIL'S TOTALS END ON THE INVOICE TOTAL.** The footer lost its `Calculated Total` row and the totals box; a saved difference is one line under the table — what the rows add up to, how far from the Invoice Total and on which side, then `Explained by {name} · {day} — {reason}` in `Recorded by`'s shape, the day in `DAY_FORMAT` as `Site asked`'s is. Inside the items branch, as #330 put the box it replaces. The person is read with the recorder in the one `Users` read the page makes already, or in the log's batch where the invoice has log rows, and not at all where they are the reader, whom the gate has read already — so the line adds a read only on an invoice naming no recorder, explained by somebody other than whoever is reading it.
- **NO MARK AFTER THE SAVE.** `/invoices` lost the totals badge and its accepted form, `/pos/[poId]` the row's `⚠ Totals differ`, the payment check and the variance list their totals lines, and `VARIANCE_KINDS` and `ACCEPTABLE_KINDS` hold the item's kinds alone. `Totals Differ` stays, set by the create action and `judgeInvoiceAgain` as before, and gates the detail's line. #674's attach step keeps `totals: false`: it moves quantity between two items at one price, so the sum and the reason given for it stand.
- **AN INVOICE SAVED BEFORE THIS WITH ITS TOTALS DIFFERING HAS NO REASON**, and shows nothing under its total until an edit settles it — its edit screen asks as an entry does. Its acceptance, if it had one, is read by nothing. After the deploy Soo deletes `Invoices."Totals Differ Accepted"`, then the `Totals differ` choice of `Invoice Variance Log."Variance"`, whose rows stay as history (`data-model.md`).
- **THE BASES.** `scripts/import/ran/add_totals_reason_673.mjs` made the four fields on both bases, the select's five choices set as the field was created, and rewrote the descriptions the change made false — `Totals Differ`, `Totals Differ Accepted`, `Calculated Total`, and `Invoice Variance Log` with four of its fields. The link's single-record setting is refused on create and was Soo's hand step on both; the re-read finds both bases alike and exits 0. Test base: `Totals Reason` `flds5x823t2MtK0o4`, `Totals Reason Notes` `fldlOlnaEJ7fQfLcb`, `Totals Explained By` `fldUlgvdAcINko8tZ` (its reverse `Users."Invoices (as Totals Explainer)"`, `fld7pKwTe1QR2GpbO`), `Totals Explained At` `fld1dpW7whABjcIhf`. Live base: `fldSvnN4fNshKSxSH`, `fldIyNpcX68hTUPAF`, `fldNpdPdsIgKnOkTP` (`fldivd4aYyKtRzjgf`), `fldzEffJM8oI2rNT0`.
- **THE CHECK.** `offline/totals-reason.mjs` holds the judgment, the refusal before each action's first write and returned, the writer's four fields, the forms' branch and focus, and the select's list against the schema script's; each of its 76 assertions failed under one of 75 mutations made in a scratch copy of the tree. The eighteen assertions this issue added to five existing checks each failed under one of eighteen. A first pass of `invoice-money-terms.mjs` read `invoiceSum`'s names off the whole function and missed a term dropped from the sum while still destructured; it reads the body now.
- **THE WALK, on the test base as an Admin.** `HYE-INV-260911-08` (1,620 against 1,710, saved before this with no reason): saving with no reason was refused with focus on the select and no write, `Other` with nothing typed with focus on the box; a reason saved drew the line; a Due Date alone left the reason, its explainer and `Totals Explained At` as they were, read back off the record; a Shipping Fee of 60 made the totals agree and emptied all four; 150 again asked again; `Other` drew its description as the reason, and `Discount or credit` after it emptied the notes and stamped a new time. `/invoices/new` refused the same two ways, its action reading nothing before it refused, then made `HYE-INV-261203-10` with the figures corrected and no reason, and `HYE-INV-261203-11` with `Vendor's math error`, its line naming the recorder.
- **OPERATIONS, against main with this issue's files swapped back byte for byte:** the detail of an invoice naming no recorder 6 and 6, of one the reader recorded 7 and 6, of one with log rows 11 and 11; `/invoices` 12 and 12, `/pos/[poId]` 11 and 11, the edit screen 6 and 6, `/invoices/new` 3 and 3. The create action is 11 operations when the totals agree and 12 when they differ, the twelfth `Totals Differ`'s write as before; a refused save writes nothing.
- **THE EDIT FORM'S FOUR HEADER CONTROLS ARE STATE NOW**, because the question reads them as they are typed. That ended #405's finding that their `step` refused every whole-cent repair of an off-cent figure: measured, the attribute follows the typed figure and the constraint refuses nothing, as on `/invoices/new` (the #405 section above, and `backlog.md`'s `min` entry).

### Reopening an accepted variance (#666)

An acceptance could be taken back only by changing the figures it compared, so an Admin who accepted the wrong variance, or learned later that the price was not one the office meant to pay, had no way to open it again. `Reopen` stands beside an accepted badge for an Admin and opens the variance again in one press, and the invoice's log keeps every acceptance and every reopening. Only a price variance is accepted since #672 and #673, so only a price variance is reopened.

- **ONE ACT FOR AN UNDO AND A LATER REOPENING.** The control is there the moment an acceptance lands, since the action's redirect draws the accepted badge with it, so taking back an acceptance made by mistake and reopening one accepted months ago are the same press. A separate undo — a toast's, for a few seconds — was weighed and not taken: a second control for one fact, and an undo that erased the `Accepted` row would leave the log unable to say that an acceptance stood, however briefly.
- **ITS OWN EVENT, `Acceptance undone`, APART FROM `Reopened`.** `Reopened` is the judgment's: an edit moved a figure the acceptance stood on. An Admin taking it back moved nothing, and an auditor asking whether the figures changed or somebody changed their mind needs the two told apart. The row holds the two figures as they stood, names who took the acceptance back in `Recorded By`, and carries no reason. The screen says `Reopened by {name} · {day}` under the red badge (`ACCEPTANCE_COPY.reopenedBy`), in `Accepted by`'s shape; `naming.md` records why the event and the screen's word differ.
- **NO REASON.** Reopening returns the variance to where it stood before anybody decided anything, and what is decided next — accepting again, with a reason, or raising it with the vendor — is where a reason belongs. Soo's call on the proposal.
- **NO VENDOR MARK COMES BACK.** `vendorMark` reads the latest of `Raised with vendor`, `Accepted` and `Cleared`, and `Acceptance undone` is not among them, so a mark an acceptance ended stays ended and `Raise with vendor` is offered again. A revived mark would say the office still waits on a vendor it stopped waiting on before it accepted. `offline/variance-wait.mjs` holds both halves.
- **WHERE IT SHOWS AGAIN** is wherever the cache is read: the detail's red badge with its figures, `Accept` and `Raise with vendor`; the amber line above `Payment`; the payment check's list; the edit screen's mark; the invoice's row on `/pos/[poId]`. `/invoices` carries no item variance (#179) and since #673 no totals mark, so its row does not change.
- **AN ENDING'S ORDER, NOT AN ACCEPTANCE'S.** `reopenVariance` writes its row and then clears the cache, with no rollback, as `Reopened` and `Cleared` do: a failure between the two leaves the log saying it ended and the box still ticked, and the next press or the next `judgeInvoiceAgain`, finding the latest acceptance row already an ending, clears the box without a second row. It acts only where the cache reads accepted and refreshes as it refuses otherwise (#378). An item removed with its acceptance taken back is open again, so `recordInvoiceItemsRemoved` ends it with `Cleared` as it ends a `Reopened` one.
- **A FORM WHOSE CONTROL HAS GONE IS CLOSED AS THE MARK DRAWS.** A press that lands redirects to the same page, and Next rejects the action's promise with that redirect so that `RedirectBoundary` remounts what is under it — reached only through the component holding the action, if the new page still draws it (`server-action-reducer.js`, 16.2.10). `AcceptForm` is gone once its variance reads accepted, so `VarianceMark` kept `opened` across the press, and `Reopen` straight after `Accept` brought the reason form back, focused and empty, in place of `Accept` and `Raise with vendor`. #672's `Decline` did the same to an Admin, who answers an ask as well as making one: after the press neither `Ask site` nor `Raise with vendor` drew until a reload. Both were read in a browser before the fix and gone after it. The mark now closes a form whose guard no longer holds as it draws, and `offline/variance-acceptance.mjs` holds that each form it opens is closed on its own guard. The same mechanism is why `Edit payment` comes back closed after its own save — `PaymentSection` holds the action and is still drawn — and why it stays open, its draft kept, across an `Accept` pressed while it is open.
- **THE CHECK.** `offline/variance-acceptance.mjs` gained sixteen assertions — the event and its note, the writer's order and shape, the item removed, the control and its action behind the Admin pair, the forms closed on their guards — and `offline/variance-wait.mjs` two for the mark that does not come back; `offline/action-refusal-shape.mjs` classifies the new action. Each of the eighteen failed under one of 23 mutations run against the branch's own tree, and none of the 23 survived. `PaymentSection.js`'s header and the page's comment beside it said a Server Action's redirect replaces the segment; they say now what reaches `RedirectBoundary`.
- **UNOBSERVED, AND IN `lib/variance.server.js`'s HEADER.** The cache write failing after its row, and two presses at once, which take no lock because the row's ID takes the invoice's own and two locks are never nested.
- **THE BASES.** `Event`'s seventh option, `Acceptance undone` in `yellowLight2`, is Soo's hand step, found taken on both bases on 2026-12-04. `scripts/import/ran/add_acceptance_undone_666.mjs` rewrote the descriptions the event made false — the table, `Event`, `Our Figure`, `Recorded By`, `Invoice Items."Price Variance Accepted"` and the reverse links on `Invoices` and `Users`, seven writes on each base — and its re-read finds both alike and exits 0. Test base: the table `tblLgovOhjR5bFLGr`, `Event` `fldqqUA3wljfma6Wi`. Live base: `tblW0aCPN3Fo9EkYP`, `fldyzLH80AhrhFJbd`.
- **THE WALK, ON THE TEST BASE (2026-12-04).** soo@ as the office on `m.localhost:3666`, `scoped-fixture@` as the site of `26-DEMO-01` on `s.localhost:3666`, signed in through `/login`. `HYE-INV-261203-08`'s Bushing (`HYE-PO-260911-31`, ordered 14.50, invoiced 15.25), accepted by #672's walk: `Reopen` drew it red with `Accept`, `Raise with vendor` and `Reopened by Soo · 12/04/2026`, brought back the amber line, listed it in the payment check with the delivery wait, marked it on the edit screen and on the order's page, and wrote `-008` with both figures, Soo and no reason; `/invoices` drew the row as before. Accepted again with a reason, it read green with `Reopen` beside it at once; pressed then, the undo, it read red again. `-008` to `-015` alternate the two events, and the Bushing was left accepted on #672's reason. `HYE-INV-261203-09`'s Pipe took two `Declined` rows and two `Site asked` rows for the form finding, and was left with an ask standing, as found. A payment saved with no date on `-08`, which wrote the empty date it held, read how `Edit payment` closes. `scoped-fixture@` saw the accepted badge and its line and no `Reopen`; `reopenVarianceAction` posted from that session returned `Only an Admin can reopen a variance.` after the gate's one read, and wrote nothing.
- **OPERATIONS, against `main` with this issue's files swapped back byte for byte** (dev-log ops, soo@, `-08` accepted): the detail 11 and 11, `-09`'s 9 and 9, the edit screen 8 and 8, `/pos/[poId]` 11 and 11, `/invoices` 12 and 12, and the detail with the variance reopened 11. `reopenVarianceAction` is 9 operations to `acceptVarianceAction`'s 8: it reads the log for the latest acceptance row before it writes.
