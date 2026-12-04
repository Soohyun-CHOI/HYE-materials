# New invoice

Route: `/invoices/new`
Who reaches it: Admin only. Recording a vendor's invoice is office work.

## What it answers

Nothing about existing data — it is a create form. Its job is to get a vendor's
paper invoice into the system **item by item against the orders it names**, which
is the reconciliation the whole app exists to make possible. This is the most
complex form in the app by a wide margin, and almost all of that complexity is one
thing: an invoice can charge more than one order, and each of its items is entered
as the vendor wrote it and spread over the ordered items of the orders it names.

The reader is holding the vendor's document. Everything on the form is a
transcription of something printed on it, plus the app's attempt to guess which
orders it refers to.

## What it always carries

**identity.** The heading `New Invoice`, and a link to the invoice list.

**The form is four blocks in one order, and there are no tabs:** the `Invoice
File` section, the header fields, `Items`, and the totals. The file leads because
nothing can be submitted without it, and what it fills in is what the fields below
would otherwise be typed into. A reader typing everything by hand meets the same
fields in the same order, so a design draws one sequence of blocks and no second
arrangement of it.

**action — the vendor,** a required dropdown, first of the header fields because it
narrows everything below it.

**action — the vendor's own invoice number,** with the placeholder
`The vendor's own invoice number, as printed on their document`. The placeholder is
doing real work: this field is the vendor's numbering, not the app's, and the app
generates its own ID separately.

**action — issue date and due date.**

**action — `Invoice File`,** its own section. Required: the submit button cannot
be pressed without it, and says so — see below. A line under the heading says why:
`The vendor's original invoice document — required, every received invoice is kept
on file.` The section states what happened to the file — see the upload states
below — and, **below 1280px, holds the control that picks it.**

**action — the file's own column, from 1280px up.** A box down the left of the
screen, the height of the viewport, that stays in place as the form is scrolled,
with the file control under it. **The box is where the file is attached and where
it is then drawn**, at the same size in both states: empty it says
`Drop the invoice file here, or click to choose one.` and takes a file dropped on
it or opens the file dialog when clicked; with a file it holds the document
itself. So the reader is shown where the document will go rather than told, and
the page does not rearrange itself when they attach one. At that width the
`Invoice File` section keeps its heading, its line and its states, and does not
carry the control.

**The column is drawn before there is a file, and a design may not make it
conditional.** It is the file's control, not a preview of one — an empty state is
the normal state of a control. What is conditional is what the box holds.

**The form is still what the keyboard reaches first.** The document is to the left
and the form to the right, which is the reading order; the focus order is the
other way round, because the pane holds a document and the controls that move it
while the form is the work.

**action — one or more order slots.** Each slot is labeled `PO` and holds one
order, chosen from a dropdown. A `+ Add another PO` control appends a slot; each
slot past the first can be removed. **One slot holds one order and no order can be
picked twice**, which is the rule the whole picker is built around.

**action — `+ Add Job`, while no PO is picked (#674),** a small text control on the
same row as `+ Add another PO`. It adds an optional `Job` select under the order
slots, with the line
`The job this material went to. Its site can raise the retroactive request once it's added.`
above it and a `Cancel` beside it. The job list is fetched the first time the field
is added, so the select reads `Loading jobs...` and then `Select a Job`, and **it
lists the open jobs alone (#488)**: a press naming one closed since is refused with
`{Job Code} is closed.` A third reading,
`Couldn't load the jobs — cancel and try again`, needs that request to fail. **The Job is optional because the edit screen
can add it later**, and until then the invoice's own page tells the office to. It
is written only while the invoice charges no order; an invoice charging one takes
its job from its orders.

**Each slot has its own independent search toggle,** labeled
`Show all / search closed POs`. Off, the dropdown offers orders with something
still uninvoiced. On, the slot gets a search box with the placeholder
`Search all POs by number...`, which can reach any order including fully invoiced
ones.

**action — `Items`.** One row per item as the vendor wrote it: a choice from a
dropdown of the slots' orders' materials, then quantity and unit price, and **no
order** — the row never asks which order an item is on. The dropdown offers **one
entry per material at one ordered price across every slot's order**, so a material
ordered on two orders at one price is one entry; entries with something still
uninvoiced come first, and **each carries what is uninvoiced on all of it** — the
item's name, its size, its maker after a comma where the order named one — an order
made since #723 naming its material whole, the catalog's `Material Name` — and
`(Uninvoiced: N)`. **Where a material stands at two ordered prices, each of its
entries also names its orders and its price** (`INVOICE_SPREAD_COPY.choice`), and
that is the one case the office enters an item per order. No row's list is narrowed
by another's: a vendor can write one material twice.

**Each item shows the spread its save will make, folded under the row (#665)**, as
the edit screen shows a saved item. Oldest order first, each ordered item up to what
it has uninvoiced, what is left on the last one — where it reads as a `Quantity
variance` on the invoice. Folded, it is one line of text, each order's part
(`INVOICE_SPREAD_COPY.splitPart`); where the item can be on more than one ordered
item, `editSplit` opens it into a quantity box per order, each with what is
uninvoiced on it once the items above took theirs, and `closeSplit` folds it.
**A split set by hand is saved as typed** and never spread again; it divides the
item's quantity and never changes it. A new quantity spreads the item again, and so
does a header PO added that changes which ordered items it can be on.

**The rows are a growable list.** A `+ Add item` control appends one, and every
row carries a `Remove` once there are two or more. Each row states its own
`Amount (preview):` and the section foot states `Items total (preview):`, both
computed from what is typed; `preview` is the word the edit screen uses for the
same thing.

**Size, Maker and Unit are not editable anywhere on this form.** They are frozen copies
taken from the ordered item, shown for reference. A mismatch there means the wrong
ordered item was picked, not that the value needs correcting.

**action — the money row:** `Shipping Fee` and `Invoice Total` side by side.
`Invoice Total` is the vendor's own figure and the app never overwrites it.

**evidence — a calculated total,** stated under the money row as
`Calculated total:` and nothing more. **It is the figure the save is judged
with**: where it differs from the Invoice Total, the form asks why before the save
(below), and the action judges with the same sum.

**The label names the figure and not its terms, which is a decision and not an
omission.** It used to enumerate them — `Calculated total (Items + Shipping):`,
gaining `+ Tariff` when a tariff was present — and a term list with optional
members has only two states, both wrong: fixed, it omits a term that is in the
sum; complete, it grows a word per term, and two optional terms already make four
spellings of one label. So the terms are named where their figures are, which is
the money row's own labels plus the reveal controls for the terms that are absent.
What the list was really keeping out was `Invoice Total`, which sits in that
same row and is the one figure the sum must exclude; what carries that now is
`Calculated` against `Invoice`, and the line below that puts the two figures on
opposite sides of one comparison. A redesign that wants to say more here should
say it on the Invoice Total field, not by putting a term list back on this one.

**When the two totals disagree:** a warning under the calculated total, reading
`⚠ Totals differ — Invoice Total (N) doesn't match the calculated total (N).
Correct the figures, or choose a reason below.` — and under it
`Reason for the difference`, a select
reading `Choose a reason` until one is chosen: `Discount or credit`,
`Surcharge or fee`, `Rounding`, `Vendor's math error`, `Other`. `Other` opens a
box, `Describe the reason`. **The threshold is half a cent**, the rule the action
judges with. **When they agree, the same place says `Totals agree`**, in gray, once
an Invoice Total is typed: the comparison has two answers and the form gives either,
rather than leaving silence to mean the app decided the gap was small enough to
ignore. The form carried its own looser threshold until #254 and the two could
disagree.

**When the reader saves with them disagreeing and no reason, or `Other` with
nothing described:** the save is refused with
`Choose a reason for the difference, or correct the figures.` or
`Describe the reason.`, in red beside the control it names rather than at the head
of the form, and focus goes to that control. Neither is `required`, so the words are
the app's. Correcting the figures takes the select away, and nothing chosen in it is
saved. **The vendor's figure is stored either way, and nothing about the difference is
left open once the invoice is saved**: the invoice's own page states the reason under
its total.

**action — the submit button,** full width, and its label is the form's validation
state: `Attach the invoice file to continue` until a file is attached,
`Uploading file...` during upload, `Create Invoice` when ready, `Submitting...`
while saving. It is disabled in every state but the last.

## What it carries only sometimes

**When the reader is not an Admin:** the form does not exist. The page is one
centered line, `Not authorized. This page is Admin-only.`, and nothing on it
suggests what would otherwise be here.

**When the box holds a file, it is drawn the way the file viewer draws one** — an
image for a photograph, and for a PDF the app's own pages, every page one under the
next and scrolled in the column (#433). **Under the file is a row of controls**:
`Page 2 of 3` naming the page in view — for a PDF only, since a picture has one —
then `−`, the zoom as a percentage of the column's width, `+`, `Fit width` and
`Rotate`. The zoom opens at the column's width and the turn is a quarter turn
clockwise, because a scan or a photograph often arrives on its side; both work on a
picture as on a PDF. **The box has no title, no size and no download**: the file is
the reader's own, picked a moment ago, and the control under it replaces it. **The
empty box and the drawn file are one rect**, and a design may not let them differ:
the row the controls take is part of the column in every state, left blank until
there is a file, so the file is drawn exactly where the box was and at exactly its
size.

**A PDF that will not open, or asks for a password, says so in the box** —
`This file could not be loaded.` or
`This file is protected by a password and cannot be shown here.` — and the row of
controls stays blank, since there is nothing to move.

**While a file is dragged over it**, the box says so — currently a darker border
and a tint, and nothing else changes.

**A file the app will not draw leaves the box as it was**, prompt and all: a type
outside PDF, JPEG and PNG, which the control does not offer but a reader can still
arrive with. The viewer says `This file cannot be shown here` in that case and the
box says nothing, because here the box is a control before it is a picture and the
section opposite already names the file that is attached.

**A file dropped on the drawn file replaces it**, as a drop on the empty box
attaches one. Until #433 a PDF was drawn in a frame, which is another document, and
a drop on it went to the browser instead. The control is under the column in every
state, which is one of the two things that keep the box one size; the blank row
above it is the other.

**Below 1280px the column is not drawn at all** — one column, the control back in
the `Invoice File` section, and the form the same width as above the boundary.
Nothing else about the screen changes.

**When a file is attached, the app tries to read the order numbers off it.**
Detection runs on any upload and is best-effort, so it always produces a message,
and the message has several distinct voices at two levels — informational, or a
warning. They must stay distinguishable from each other:

- nothing found: `Auto-detection didn't find a PO number in this file — select the
  PO manually below.`
- an order found and applied, named in the message.
- an order found that has been **withdrawn** — reported as a warning, and its
  wording has to be tellable apart from a failed detection.
- an order found that the President has **not signed** — a warning stating that it
  was still selected, because an invoice can be recorded against an unsigned
  order. The wording is the app's shared unsigned-order copy, not this form's.
- an order found with nothing left uninvoiced.
- several orders found: the one row stands, since an item is spread over every order.
- **orders found belonging to two different vendors** — a warning, because
  nothing can be auto-applied and the reader has to pick.
- **a PO-shaped string found that matches no order** — a warning naming what was
  read, and worded to be tellable apart from finding nothing at all.
- **an order found and deliberately not applied**, because a PO or an item was
  already entered. Detection never overwrites work in progress; it names what it
  found and says to pick manually.

**Before a vendor is chosen:** every order slot's dropdown is disabled and its
one option reads `Select a Vendor first`. Once a vendor is chosen the same option
reads `Select a PO...` and the dropdown fills. The order picker is unusable until
the field above it is answered, and it says which field.

**When an order in a dropdown is unsigned:** the option's own label carries the
word `unsigned`, lowercase, appended. So the state is visible at the moment of
choosing, not only after.

**When the file is uploading, uploaded or failed:** three different lines in the
file section — a gray `Uploading {filename}...`, a green confirmation, or a red
`Upload failed: {error}. Pick a different file to continue`. And `No file attached
yet.` before any of them.

**When a picked file is over the size limit:** the same red line, but immediately
and before anything is sent — `This file is larger than the upload limit`, then
the file's own size against the limit. It reuses the failed-upload line and needs
no room of its own. One limit covers every upload in the app, so the sentence is
word for word what the request form and both delivery forms show.

**When a slot's search is running or fails:** `Searching...`, `Search failed — try
again.`, or `No matching POs.` inside the dropdown.

**When one order is selected and its shipping fee differs from what was typed:** a
warning naming both figures and saying to double-check before saving. When exactly
one order is selected and the fees agree, the order's own shipping fee is shown for
reference instead. **When more than one order is selected, neither appears** —
there is no single order shipping fee to compare against.

**When the reader adds a tariff:** a `+ Add Tariff` control reveals a `Tariff`
field between shipping fee and amount due, with a control to remove it again.
Absent by default, and revealed only by that control.

**When the reader adds a sales tax:** the same thing again, `+ Add Sales Tax`
revealing a `Sales Tax` field. It sits after `Tariff` and before amount due —
the order the vendor's own document prints them in, a duty being a cost of the
goods and a tax being assessed on the sale, and the same order the invoice
detail's totals footer uses.

**The two are independent, so the money row has four arrangements** — neither
term, either one, or both — and the reveal controls are present exactly for the
terms that are absent, so the pair also states what this invoice is being
recorded without. This screen asks only for what the document in front of the
reader actually states, which is why both terms are hidden by default here and
both are always visible on the edit screen. The two conventions differ on
purpose; neither is drifting toward the other.

**When a row has an entry chosen:** its unit price is **locked** to the entry's
ordered price, with an `Edit` control beside the field that opens
it and a `Cancel` that reverts it and clears whatever remark was written for the
edit. A price is not freely typed on a matched row, and the two controls are a
per-row affordance a design has to place.

**When a row's quantity exceeds what its entry has left uninvoiced:** one amber line
under the row, `INVOICE_SPREAD_COPY.over` — how much over and how much was left, or
that nothing was, and that it will show as a `Quantity variance`. A caution rather
than a refusal.

**When a split puts an order past what it has uninvoiced** — one set by hand, or an
ordered item two items of this invoice both fill — one amber line per order,
`INVOICE_SPREAD_COPY.orderOver`, naming it. The same caution, and the same rule the
save judges a `Quantity variance` by, over every item of the invoice.

**When a split set by hand does not add up to the item's quantity:** an amber line,
`INVOICE_SPREAD_COPY.splitMismatch`, and a save refused with `splitMismatchRefusal`,
which names the item.

**When a header PO added changes which ordered items an item can be on:** a split
set by hand is discarded, the item is spread again, and an amber line under it says
so, `INVOICE_SPREAD_COPY.recalculated`, until the item is changed. Removing or
replacing a PO clears every item, as it did before.

**When another invoice moved what is uninvoiced on these orders while the form was
open**, and that changes a spread the form shows, the save is refused before
anything is written, `INVOICE_SPREAD_COPY.stale`, naming the orders. The form takes
the figures the save read, so the split under each item is the one the next press
writes, and nothing typed is lost.

**When an item's price differs from what its order agreed:** the remark field is
where the reader says why, and its placeholder says so — `Remark — why this differs
from the PO`. The field appears when the price lock is open; the placeholder is
what names its purpose.

**A free-text item beside an order's does not exist (#278), and one on no order
is typed (#674).** #278's was hidden behind a flag in this file with its backend
path left open, so a design was told the option existed and was merely hidden; the
flag, the path and every branch that described the result went. #674 reopened
typing for one case: every row's dropdown ends with `Not on a PO`, for an item the
vendor charges that no order covers. Chosen, the row adds `Item name` and a `Unit`
select from the list every Unit field holds, both required, and `Size` and
`Maker`; its quantity and unit price are typed as on any row. **A second box survived that removal and went in #272**: the one a
row showed before its own order was picked, which the header reaches whenever it
holds two orders. **Nothing else on this screen types an item name.** Every
other invoice item takes its name from the ordered items of its entry. **No row
can run out of entries**, since no row's list is narrowed by another's, so there is
no sentence for a row with nothing left to pick.

**The refusal behind it is `Every invoice item needs an ordered item, or Not on a PO.`,
and it is the only one of this action's submit refusals a reader can reach**, the
item dropdown carrying no `required`. Its neighbor for a typed item,
`Every item not on a PO needs a unit.`, is pre-empted by the `Unit` select's. It carries both modifiers because it names a row of two tables in one
sentence, which no restructuring avoids — the fact it states IS the relation
between them (#303).
Every other is pre-empted by a `required` control or by the submit button being
disabled, so the words a reader meets on a bad submit are the browser's rather
than this app's. A design should not lay out room for that error list; the
exceptions are this one, the whole-number pair below, and the totals reason's two,
which stand beside their own controls.

**While a picked order's items are still loading:** every row's item control is a
disabled dropdown reading `Select a PO above` (`Pick this item's PO first` went
in #660). With no order picked the rows are open and every one is `Not on a PO`,
its dropdown's only choice.

**When the vendor is changed, or an order already chosen is replaced:** a modal
asking `Changing the {Vendor|PO} will clear the items you've entered so far.
Continue?`, with `Continue` and `Cancel`. It appears **only once the rows have
diverged from what the app auto-inserted**, so an untouched form swaps silently
and a reader is interrupted only when there is something to lose. Confirming
clears every row.

**When an item's quantity is not a whole number, or its unit price not a whole
number of cents:** the form is refused on submit with
`Every item's quantity has to be a whole number.` or
`Every item's unit price has to be a whole number of cents.` These sit with the
form's other submit-time refusals, at the head of the form, and they are the only
place the app states this rule to a reader — no control marks either figure as it
is typed.

**When one of the money row's four figures is not a whole number of cents:** the
same treatment, in a sentence naming the figure —
`Shipping Fee has to be a whole number of cents.`,
`Tariff has to be a whole number of cents.`,
`Sales Tax has to be a whole number of cents.` or
`Invoice Total has to be a whole number of cents.` One at a time, in the order
`Calculated Total` sums them and then the Invoice Total they are compared against,
so a form with two bad figures names the first and the reader meets the second on
the next press. The control, the field, this sentence and the refusal above it,
`Invoice Total is required.`, all say `Invoice Total` — a design that renames one
has to rename them all.

**Nothing about these four controls stops it either**, although all four carry
`step="0.01"`. They are bound to React state and carry no `min`, and with no
`min` the browser takes the step base from the `value` attribute — which React
keeps equal to the current value, so any figure sits on its own base and
`checkValidity()` is true for all of them. Measured. So these sentences are the
only place this screen states the rule, and a design should not read `step` as
enforcing it. The edit screen's copies are bound to state the same way.

## What must agree elsewhere

**`Invoice Total` is `Invoice total` at the top of the invoice detail**, the same
field and the same word, and the list's column says it too. `Amount due` is said
on no screen: it is the same figure.

**The sum is the edit screen's and both actions' too**, and Airtable's
`Calculated Total` adds the same four terms: the form decides whether to ask from
the figure it shows and the action refuses from the same figure, so a save the form
showed as agreeing is never refused for a difference. **The invoice detail shows no
`Calculated Total`**: its totals end on the Invoice Total, and an invoice saved with
a difference carries one line under them — what the figures add up to, how far from
the Invoice Total, and the reason with who chose it and when.

**Every figure on both sides of that comparison is a whole number of cents** —
an item's quantity and unit price, the three terms of the money row, and the
stated total itself — which is what makes that shared threshold half a cent
rather than something looser. **Nothing about the controls enforces it** — the
browser marks neither a fractional quantity nor a sub-cent price invalid on this
form — so the app refuses them on submit, and the same rule holds on the edit
screen. A design
here has no decimal quantity to lay out, and a redesign that adds a decimal
affordance to either control is promising something the app will decline.

**The unsigned-order wording is shared with every other place an order is offered
for an invoice.** The judgment runs on the server and the client reads only a
boolean, so the form cannot invent its own phrasing for it.

**Size, Maker and Unit being read-only here is what makes them reference data on the
invoice detail too.** Neither screen offers an edit path, and the same reasoning
covers both: a mismatch means the wrong ordered item was picked.

**The uninvoiced-first sort uses the same rule the base uses** for its own
`Has Uninvoiced Qty` field, so the form's ordering and the order detail's `(over)`
marks cannot disagree about what counts as still open.

**One slot, one order is the picker's rule** and it is also what makes the invoice
detail's `Purchase Orders` list unambiguous. A design that allowed one order in two
slots would make that list meaningless.

**The pane draws the file the same way the viewer does**, and that is one
component rather than two descriptions of one rule. What it does not share is the
viewer's chrome or its controls: the viewer names the file and offers to save it
because it is an overlay somebody opened, and pages a PDF one page at a time; the
pane is beside the form for as long as the file is attached, and scrolls through
every page because the reader is copying from all of them. A redesign that gives the
pane a header is adding a second thing that names the file — the file section
already does, just to its left.

**A file is required: the invoice is entered from the vendor's document**, so the
document is what makes the record a record. The delivery form's packing list photo is
not the same rule and is optional (#700): a delivery is recorded from material on the
ground, which can come with no packing list.

**An invoice charging for material no PO covers is recorded at once and lands on
its own page, like every other (#674).** Nothing on this screen raises a request:
the invoice's page says how many of its items no PO covers, and the site raises the
retroactive request from there once the invoice has a job.
