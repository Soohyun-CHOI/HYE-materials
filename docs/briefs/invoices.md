# Invoices

Route: `/invoices`
Who reaches it: anyone signed in, then row-scoped — an invoice is visible when it
charges a purchase order the reader can see. Creating one is Admin only. **Every
column is readable by every reader who reaches the row** — that was not true until
#309, which opened the payment column, and it is the only reader-dependent thing this
screen has ever had.

## What it answers

Which invoices have come in, and is anything wrong with one before it gets paid? For
the office this is a payment queue; for a site staffer it is the record of what a
vendor has charged against their jobs.

## What it always carries

**identity.** The heading `Invoices`.

**action — a filter bar (#324), and this list had none at all until then.** Five
controls: a search box reading `Search invoice, PO or delivery ID` (#325, #649); a
job picker and a vendor picker, each taking several at once and each searchable; a
`Recorded by me` checkbox; and a `Status` dropdown offering `Paid` and `Not paid`
with `All` first. It is the same component the other three lists carry, so
the controls look and behave identically across them.

**This is the one list whose box finds a row by other documents' ids, and that is
how the office looks an invoice up (#649).** It takes the invoice's own ID, the
`PO ID` of every order its items charge, and the `Delivery ID` of every delivery on
those ordered items — the same deliveries the invoice's own page names, so a delivery
whose material two invoices charge finds both. **It does not take the vendor or the
job**: both are a picker beside it, and until #649 the box took them as well.

**It also takes the vendor's own invoice number without naming it.** A vendor now
and then rings the office quoting THEIR number, and `Invoices."Vendor Invoice Code"`
is the only human-entered second name any of the four document tables holds. **No
column shows it, nor the orders or the deliveries** — this table has no width to
spare and a column is the design work's to place. Every word must appear, anywhere
among the row's names, in any order and any case, and part of an id is enough, so
`DL-260911-10` finds every invoice charging what that delivery brought.

**`Recorded by me` arrived in #382 and this list was the one that could not have
it.** It reads `Invoices."Recorded By"`, the person who typed the invoice in, which
that issue added — the same field and the same word the deliveries list uses. Until
then the table held no author at all, so there was no axis for a control to read;
three controls where the others had four was a fact about the schema and never a
judgment about the screen.

**An invoice entered before that field existed is nobody's, and the toggle says so
by excluding it.** Nothing backfills them, because the base records no fact that
would say who. A reader who ticks the box on today's data sees an empty list, which
is the truth about it.

**The `Status` dropdown is named for the column it narrows and offers that
column's verdict.** `Overdue` is not a third option: it is a qualifier that
composes with `Not paid` rather than replacing it, so offering it would make the
options overlap and leave a reader wondering what picking `Not paid` excluded.

**The `Delivery` chip is not a filter, and the variance badge is not one yet.** A
closed set on one of these lists becomes a filter when the document or its own
item rows hold the value, and a strip's subject when the values lie along a wait
whose end is the good one — the delivery chip is a wait and already has its strip
above this table. The variance flag is a state this invoice holds, so the rule
does produce that axis; what it has no name for is the fact on THIS screen, since
the design pass merges the marks of that family into one textless symbol and a
separate issue groups them as tabs. A filter label would then be the only word
this list has for it, which is code naming a symbol before design has said what it
asserts.

**The bar is drawn only when this reader has at least one row before filtering.**
An empty scope gets the sentence alone; a filter that empties the list keeps the
bar, because that is the moment `Clear all filters` is what the reader needs.

**Neither strip above the table is narrowed by the bar.** A strip's rows are gated
by their own rule — these are deliveries where the table is invoices — and its
heading carries a count of what is waiting, which filtering would falsify.

**evidence — the table, eight columns, the same eight for every reader.**
Invoice ID, Vendor, `Job`, Issue Date, Due Date, Invoice Total, Delivery, Status.
Invoice Total is right-aligned currency and is the vendor's own figure, never a
computed one.

**`Job` arrived in #314 and this list had carried nothing like it.** The other three
document lists all did — `/prs` and `/pos` folded a second field into the job's
cell and `/deliveries` headed `Job` — so the office, which #211 gave every invoice
on the base, read this one with no way to tell which site the material was for. It
is the job code alone, and an em dash where the app cannot name one.

**A job code is not a value a person composes, and that changes what the column is
for.** Its shape is fixed, so the cell is matched and looked up rather than read as
words — which is why it can be narrow, and why it is a poor column to scan for a
row. A design that treats it as a name will give it width it cannot use.

**An invoice holds no job unless it charges no order, which is why this is the only
one of the four that needed a judgment behind it.** A delivery and a request each
hold a `Job` link; an invoice charging an order reaches one only by walking to the
order it charges and the request behind that, and one charging none holds its own
since #674, added by the office on entry or on edit. **It is the same walk this screen's row gate
already makes**, so the column costs no query of its own — and it is resolved by one
function that takes no reader, which is the whole of what keeps two readers from
seeing two values on one row. Measured: the office and a site employee spend the
same 14 operations on this screen and the breakdown is identical table for table.

**An invoice normally charges orders on one job**, and nothing makes it: no field
holds it and nothing on the write side enforces it (it followed from the one-delivery
premise until #640 retired that). So where the walk finds two the column names
neither rather than picking — the em dash again. A redesign should know the cell has that third state and that no reader
has ever seen it.

**verdict — the payment word, in the `Status` column.** `Paid` in green or `Not paid`
in gray, and **no date beside either**: a list marks that the vendor was paid, and
when is stated on the invoice's own page. It read `Paid 2026-08-14` until #309, which
also opened the column — it was President-or-Admin from #211 and gone entirely for
everyone else from #179.

**`Not paid` was `Unpaid` until the order list grew a payment column of its own.**
The app had two words for one fact — this cell and the order detail's badge — and a
third surface would have made three, so they converged on the negation of `Paid`,
which is the participle the field is named for. The same word now reads at three
places, about one invoice here and about a set of them on the order list.

**verdict — the Delivery chip.** One of `Matched` / `Awaiting delivery`. This is the
same chip the invoice detail shows beside its own `Delivery` heading, from the same
function, so the row a reader clicks and the page they land on cannot describe the
invoice differently. `Matched` says everything the invoice charges has been delivered:
invoices and deliveries meet only through the ordered items both name, and what has
been delivered on an ordered item answers its invoices oldest first, in the order they
were entered. Until then the invoice is `Awaiting delivery` — a wait, never an error,
since the rest may still be on its way. **An invoice charging no order has no chip,
only an em dash (#674)**: no delivery can answer its items until a retroactive
request's order takes them.

**Beside `Awaiting delivery`, in gray, how long it has waited** — `12d`, the days since
its `Issue Date`, the same figure the strip above prints for the same invoice. It is
not part of the chip: a chip is a closed set and carries no figure.

**The column head is `Delivery`**, the same word the purchase order list carries
over the same chip set. One word, two subjects, and the row supplies which.

**A row the app could compute no summary for at all carries an em dash instead of
a chip**, which is a different fact from `Awaiting delivery`: that one is a
measurement, and this one is the absence of one. It is text with no color rather
than a fourth chip value, for the reason `_shared.md` gives about `absent`.

**evidence — the foot of the list, two facts, always.** How many invoices the list
holds, and which page of them this is. Both are stated whether or not there is a
second page: a position that appears only once a list is long leaves the short
case saying nothing, and the short case is where a reader most needs to know they
are seeing all of it. **The total counts the rows the filters admit**, which is
what is actually being paged — so it differs from the `N of M` count in the bar
above while a filter is on, and agrees with it when none is. The page size is one
number for all four lists and is not named here; it is a design value and
`lib/listFilters.js` is the one place it lives.

## What it carries only sometimes

**When the list runs past one page:** a step to the next page, and a step back
when this is not the first one. The two are absent at the ends rather than drawn
and dead, so a list that fits on one page carries neither and the foot is two
sentences. **Any change to a filter returns the reader to the first page** — a
position is an offset into a set of rows, and narrowing replaces the set — and
the address drops the page along with it, which is the same rule the filters
follow: absence is the unapplied state.

**When the address asks for a page that is not there:** the last page, and the
address is rewritten to the page actually shown. A URL is typed, edited and
copied, so the number in it is a request rather than a promise; answering it with
an empty screen would show the reader nothing and tell them nothing, and leaving
the asked-for number in the bar would hand the next reader a link that means
something else.

**When the reader is an Admin:** a control to record a new invoice. Everyone else
reaches this list but cannot add to it, because invoicing is office work.

**When an unpaid invoice is past its due date:** a red `⚠ Overdue · 10d` badge, in
the same cell, **directly under the payment word and above the variance badge**. The
order in the stack is what each mark qualifies: this one qualifies the payment, so it
sits with it; the variance badge is about the invoice's own arithmetic and sits below
both. It carries **how many days**, written `· Nd` — the same day count the two strips
above this table render, in the same notation.

**The order list shows the same badge and deliberately carries no figure.** There
`⚠ Overdue` is about the set of invoices charging one order, and an order with two
late invoices has no rule for which number to print. A row here is one invoice, so the
figure has one candidate. **Both open with the same two words**, which is what keeps
one fact from becoming two marks across the two lists.

**Two states look like lateness and are not, and a redesign must not collapse them.**
An invoice whose due date is **today** is not late — the due day itself still has time
— and an invoice with **no due date at all** is not late either, because there is
nothing to have passed. A blank due date is an ordinary record: the field is optional
on both write paths. Both render the payment word alone, with the `Due Date` column
showing the date or an em dash.

**The badge fits the column as it stands.** Measured at 832px: the `Status` column is
106px, `⚠ Overdue · 10d` is 98px, `⚠ Overdue · 1d` is 92px and `⚠ Totals differ`
is 83px, so the widest mark the cell holds fits with 8px to spare and no other column
gave anything up. Each extra digit is about 7px,
so a three-digit count is the last that fits. **It also costs no row height today**,
and only because Vendor is already wrapping every row to two lines; give that column
its width back and this cell becomes the tallest thing in the row.

**When the invoice fails its own arithmetic:** a red `⚠ Totals differ` badge
**stacked underneath** the payment word rather than beside it, in the same cell.

**When an Admin has accepted that difference:** the badge reads
`Totals differ · Accepted`, in green — settled, and no longer the red a reader is meant
to act on. It stays rather than going, since the invoice still carries the difference,
and who accepted it and why are on the invoice's own page. **It does not fit the column
on one line**: at 1024px in a 106px `Status` cell it wraps to two, and a row carrying it
measured 63px against the 49px of a row carrying `⚠ Totals differ` — the one mark in this
cell that costs height, which is the design pass's to re-cut.

This badge is **not** the kind of variance an employee is on this screen to
catch. It is the totals flag — the vendor's Invoice Total against what its items
add up to — which means the entry missed something, and it is the office's to
check and the office's to fix since only an Admin can edit an invoice. **It is
readable by every reader anyway**, and the reason is worth carrying into a redesign:
the same fact is stated on the invoice's own page, ungated, in a red box under the
totals with both figures in it. A mark on the row a reader clicks and no mark on the
page they land on is the state #309 ended.
The kind an employee cares about, an item differing from what its order agreed,
has **no mark in this list at all**: it is on the invoice's own page, per item,
where the order it disagrees with is one click away.

**What the column's width assumes, because a redesign will want to re-cut it.** The
`Status` column was declared at 176px and the stack is what that figure was chosen
against: the payment word measured 104px as `Paid 2026-08-14` and the badge measures
102px, so the pair needed 210px on one line and would not fit. **#309 took the date
off the word, so the widest thing in the cell is the badge at 102px** and the pair
would fit on one line — the stack is kept, because a width is the design work's to
decide rather than a visibility change's. The eight columns sum to exactly the 832px
the page has. **A column is never appended here; the budget is re-cut** — which #314
did, taking `Job`'s 92px out of `Status` (−70) and `Delivery` (−14), each of which
keeps 4px on top of what it needs, plus 4px each from the two date columns.

**Two figures this brief carried were stale and #314 re-measured them in a browser.**
Every column here needs `max(its content, its own header) + 8px` of cell padding, and
on that basis: Vendor at 8rem is **33px short** of this base's longest name,
`Lone Star Pipe & Supply`, so that column has been wrapping to two lines on every row
— the old claim that it held the longest name "at 16 characters with nothing to
spare" described a shorter vendor than the base now has. And `Invoice Total` is bound
by its own header at 85px against 88px declared, 5px short, so its head wraps to two
lines, as `Amount Due` at 84px did. Neither is made worse and
neither is fixed: giving Vendor the 161px it wants is a re-cut this page cannot
afford and the design pass can. **Vendor is where to give width back first.**

**And every string length behind those figures is a dummy, so none of them can
ground a width.** The base carries seeded records only — its job codes are `26-A`
and `26-B`, which are not even the shape a real one has — so `Lone Star Pipe &
Supply` is the longest vendor name *that was typed into a fixture*, not the longest
this company buys from. What the measurements above establish is the method and the
direction of the error, and that Vendor is the column starved; the numbers move the
day real data arrives. **A width settled against this base is settled against
nothing**, which is the one thing a redesign should not inherit from these figures.

**When there are no rows:** one of three sentences, the same distinction all four
document lists draw. `No invoices yet.` when the base has none. `No invoices to
show. You see an invoice when it charges a purchase order you raised or one on a
job you are assigned to.` when the reader's scope is empty. `No invoices match
these filters.` when the reader filtered them out — the third is #324's, because
until then there were no filters for it to be about.

**When any filter is active:** a `Clear all filters` control and a count beside
it, `N of M` — how many rows survived out of how many this reader has.

**When some delivery is still waiting for an invoice:** a strip above the table, with
a counted heading — `N deliveries are waiting for an invoice` — the line
`Longest wait first. No invoice yet covers what these deliveries brought.`, and one
row per delivery: its ID as a link, its details, and how many days it has been
waiting. This is the vendor-chasing worklist, and it is the reason the whole
delivery feature exists — the month-end email asking every vendor for missing
invoices is what currently stands in for it.

**Like every strip, it is silent when empty.**

**The strip and the table admit different readers, and that is deliberate.** The
table is invoices, gated by the walk that reaches `canViewPR`; the strip is
deliveries, gated by job assignment. Two different rules on one page, because
the two report on two different kinds of record.

**When some invoice is still waiting on a delivery:** a **second** strip, below the
first and above the table, with a counted heading —
`N invoices are waiting on a delivery` — then this line:

`Longest wait first. Not everything these invoices charge for has been delivered.`
`Only invoices that have waited N days or more are listed.`

and one row per invoice: its ID as a link, its issue date with the days it has
waited, the vendor, and one of two words saying which state it is in.

**The third sentence is the threshold, and the strip states it because the list is
a claim.** An invoice still awaiting delivery is the ordinary state, not an
exception — the vendor emails the invoice at shipment, so a worklist holding every
one of them is the table below with a different heading. So an invoice reaches this
strip only once it has waited long enough that nobody expects the delivery to still
be in flight, and the strip says which number it applied so a reader knows what the
list is asserting. `N` is a whole number of **calendar** days, counted the same way
the row's own `Nd` is counted, so a reader can check one against the other.

**The wait applies to both row words equally.** A partly delivered invoice is
waiting on the vendor exactly as a wholly undelivered one is. A redesign must not
present the two words as two urgencies.

The two words are `nothing delivered yet`, when nothing has been delivered for any
item the invoice charges, and `partly delivered`, when some of it has and not all.
**Neither claims a reason.** The app knows how much has been delivered, never why the
rest has not.

**This strip is silent when empty too**, and it counts the days from `Issue Date` —
the vendor's own date on the document, the same choice the delivery strip makes in
using the packing list's `Received Date` rather than when either was entered here.

**Both strips can appear at once, and often on one situation seen from both ends.**
A delivery not yet invoiced and an invoice not yet delivered each get a row, in
different strips. Neither strip's contents depend on the other's. They are told
apart without color: each heading names and counts its own subject, and the row IDs
carry different prefixes.

**Its row count and the number of `Awaiting delivery` chips in the table can
differ, and that is not a defect.** A chip says not everything has been delivered;
a row says that **and enough time has passed to ask about it**. The threshold is the
ordinary reason the two figures disagree: an invoice issued this week wears the chip
and earns no row. An invoice whose items were all removed by hand wears the chip and
has no row either, since neither row word can be said of it.

## What must agree elsewhere

**The Delivery chip is the invoice detail's chip.** If the two vocabularies drift,
the list and the page describe one invoice two ways.

**The wait beside the chip is the strip's figure.** Both count from `Issue Date` and
both print `Nd`; a design that redraws one redraws the other.

**This axis carries no variance.** `Delivery variance` compared an invoice with the one
delivery it named and left with that link (#640); less delivered than invoiced is a
wait. The variances are `Price` and `Quantity`, against the order.

**`⚠ Totals differ` is one of three badges.** The others are `⚠ Price variance`
and `⚠ Quantity variance`, which appear on the invoice detail and on the
purchase order detail. The purchase order
detail is the one screen showing both at once. They change together or not at all.

**`⚠ Overdue` is one word at three places** — this cell, the order list's payment
cell, and the order detail's `Invoices` heading — and here it carries a day count the
other two may not. A redesign may restyle the mark; what it may not do is give the
invoice scope a different word from the order scope, which is the state #311 spent a
whole issue undoing on this same axis when `Unpaid` met `Not paid`.

**The `Due Date` column is what the badge is a reading of, and both stay.** The date is
the fact and the mark is the reading that makes the list scannable — the same pairing
the two strips above the table use, where each row prints its date beside its `Nd`. A
redesign that keeps the mark and drops the column leaves a reader no way to check it;
one that states lateness in the `Due Date` column as well would say one thing twice.

**An over-delivery tag is deliberately absent from this list**, though the
deliveries list carries one. The difference is whose fact it is: an over-delivery
is a fact about a delivery, and on an invoice row it would read as a fact about
the invoice.

**The two empty states are a set** with the purchase order list's three — the
distinction between "none exists" and "none for you" is the one that has to
survive.

**`Job` is one column on four lists** — this one, the request list, the purchase
order list and the deliveries list. **The decision is stated once, in the shared
brief's `One fact reads one way across the four document lists`**, and the other
three briefs each carry it from their own side; it is not restated here, because five
copies of one rule is five things to keep in step. What this list adds is only what
is particular to it: the column is the one of the four with a judgment behind it,
for the reason above. Its width is declared here and on two of the other three —
`/prs` declares none at all.

**The strip shares its shape with every other strip in the app.**
