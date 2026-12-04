# Edit invoice

Route: `/invoices/[invoiceId]/edit`
Who reaches it: Admin only, like every invoice write path.

## What it answers

Nothing — it is a correction screen. What it has to make clear is **which parts of
an invoice can be corrected and which cannot**, because the boundary is not
obvious: an invoice's own numbers are editable, but the structural links that
connect it to an order are not.

## What it always carries

**Two states come before the form.** A reader who is not an Admin gets one
centered line, `Not authorized. Editing an invoice is Admin-only.` An id matching
no invoice gets `Invoice not found.` In neither case is any part of the form
drawn.

**identity.** The heading `Edit {invoice ID}`, using the app's own ID — so the
heading is the record's name with one word in front of it. A link back to the
invoice, labeled `← Back to invoice`.

**action — the header fields:** vendor, the vendor's own invoice number, issue
date, due date, `Invoice Total`, `Shipping Fee`, and then `Tariff (optional)` and
`Sales Tax (optional)`, both with the placeholder `Leave blank if none`. Editing
`Invoice Total` is allowed and recomputes the totals check — the app never
overwrites the vendor's figure, but a person may fix a typo in it, and a
line under that field says so: `The figure printed on the vendor's invoice.
Editing it re-checks it against our calculated total.`

**Both optional money terms are always visible here, and hidden behind reveal
controls on the create form.** The difference is what each screen is for: a
correction screen shows every value that can be corrected, including the ones this
invoice does not currently have, because a term the vendor charged and nobody
typed is exactly what someone comes here to fix. A create form asks only for what
the document in front of the reader states. Neither convention should be moved
onto the other screen.

**action — `Items`,** with a standing sentence directly under the heading,
`INVOICE_SPREAD_COPY.editIntro`: where an item can be on more than one order, its
split by PO is under it, Size, Maker and Unit are fixed on an item from a PO, and
adding or removing an item means deleting and re-entering the invoice. This is the sentence that draws the boundary, and it is
always visible rather than appearing on a failed attempt.

**Each item is a card — an item as the vendor wrote it, as the invoice detail shows
it — and its fields are labeled by placeholder alone** — no label sits above any of
them, so a filled row shows no field names at all. Item name, quantity, unit price and
remark are editable, and the name, price and remark are the item's on every order it
is on. Size, Maker and Unit are rendered as **disabled inputs**, not as text — they are
frozen reference copies from the ordered item, and the disabled control shows both what
they are and that they are not yours to change.

**An item not on a PO is a card of its own kind (#674)**, marked `No PO` at its top:
its `Item Name`, `Size`, `Maker`, `Unit` — a select from the list every Unit field
holds — `Qty`, `Unit Price` and `Remark` are all typed, as on the new-invoice form,
and it has no split. A part an item on an order has kept on no order, the part a
retroactive request did not take, is stated in its folded line as `No PO`.

**action — the split by PO, under the item, as the new-invoice form shows it (#665).**
Folded, it is one line of text, each order's part (`INVOICE_SPREAD_COPY.splitPart`), so
an item on one order states that order there. Where the item's material at its ordered
price is on two or more of the invoice's orders, `editSplit` opens it into a box per
order — each labeled by the order's ID, or by the ordered item's where two of the item's
are on one order, with what is uninvoiced on it once other invoices and the items above
took theirs (`INVOICE_SPREAD_COPY.uninvoiced`) — and `closeSplit` folds it. **The
quantity stays one box, and it is the item's total**: a new one spreads the item again
oldest order first, as the new-invoice form does, and a box changed sets the split by
hand, which has to add up to it. **An order whose part is nothing is taken off on save,
and an order given a part the item had none on is put there**; a save leaving an item at
nothing is refused. A share on an ordered item none of the item's orders holds — only a
hand edit in Airtable makes one — is stated in the folded line and kept as it is.

**evidence — running previews.** Each card shows `Amount (preview):` computed from
the quantity and price as typed, and the section foot shows
`Items Subtotal (preview):`. Labeled `preview` because the stored values are
formulas that will be recomputed on save.

**evidence — the totals, under the subtotal:** `Calculated total:`, the subtotal
with the money row's three terms — the sum the save is judged with, an item kept as
it is counted at what it holds — then `Totals agree` in gray, or the new-invoice
form's warning, `VARIANCE_COPY.totalsBeforeSaving`, with its `Reason for the
difference` select under it. **It is the new-invoice form's question, asked again**:
a save with the totals differing needs the figures corrected or a reason, refused in
the same words beside the same controls.

**action — a submit button, and a `Cancel` beside it.** The cancel is a link back
to the invoice rather than a button: nothing is staged here, so there is nothing
for it to discard.

## What it carries only sometimes

**When the invoice was saved with a reason and the difference it was given for still
stands:** the select shows that reason, and `Other`'s box what was typed. A save that
keeps both writes nothing to them, so who explained the totals and when stay as they
were — correcting a due date does not make the editor the one who explained them.
**When an edit moves the difference**, the select is back at `Choose a reason` and the
save asks again; **when it makes the totals agree**, the select goes and the save takes
the reason off the invoice.

**When an item carries a variance flag:** the `⚠ Price variance` or
`⚠ Quantity variance` badge beside its order's part in the split, or both, the same
badges as on the invoice detail's items table.

**When a new quantity or a split set by hand puts an order past what it has
uninvoiced:** the amber lines the new-invoice form shows, `INVOICE_SPREAD_COPY.over` and
`orderOver`, judged over every item of the invoice. A saved split's variances are its
badges, and it says nothing more.

**When a split set by hand does not add up to the quantity:** an amber line,
`INVOICE_SPREAD_COPY.splitMismatch`, and a save refused with `splitMismatchRefusal`,
which names the item.

**When what is uninvoiced on the invoice's orders moved since the page was drawn**, and
that changes a split the reader changed, the save is refused before anything is written,
`INVOICE_SPREAD_COPY.stale`, naming the orders, and the page is drawn again with the
figures the save read. What the reader changed stays.

**When an Admin has accepted one:** `Price variance · Accepted` in green — a quantity
variance is not accepted since #672 — and under it
`Changing the figures it was accepted on reopens it.` — because this screen is where that
happens: a save that moves the item's unit price opens the variance again on the
invoice's page, and one that leaves no variance clears it. A save that moves neither leaves it accepted.

**The `Invoice File` section (#672)**, under the header fields: the line
`If the vendor sent a corrected invoice, attach it here and update the figures below. It
replaces the current file when you save.`, then `Current file: {filename}` and a file
control. A file picked uploads at once, in the entry form's words — `Uploading {name}...`,
`Uploaded {name}` linking the upload, or `Upload failed: {error}. The current file is
kept.` — and `Save changes` reads `Uploading file...` and waits until it lands. The save
replaces the file and writes the figures in one press, so the file and what was typed from
it never stand apart; a variance the corrected figures leave clears, and with it a wait on
the vendor or the site. A save with no file picked keeps the one on file.

**When the invoice charges no order (#674):** a `Job (optional)` select under the
header fields, with the line
`The job this material went to. Its site can raise the retroactive request once it's added.`
under its label. It opens on the job the invoice holds, or `No job yet`, and offers
the open jobs and the one it holds even once closed (#488). A job newly named and
closed since the page was drawn is refused with `{Job Code} is closed.` An invoice
charging an order has no such select: its job is its orders'.

**While saving:** the button reflects it.

## What must agree elsewhere

**`⚠ Price variance` and `⚠ Quantity variance` are the same words here, on the
invoice detail, and on the purchase order detail's list of invoices.** One flag,
one word, three places, for each.

**Size, Maker and Unit are read-only on an item from a PO, here and on the new-invoice
form, for one reason:** a mismatch means the wrong ordered item was picked, so the fix
is the link and never the value. An item not on a PO has no link, so they are typed. Both screens have to keep saying that, and the disabled-input treatment
is currently how this one says it.

**An invoice item's quantity has to be a whole number and its unit price a whole
number of cents**, and this screen edits both freely, so it is refused on submit
with `Every item's quantity has to be a whole number.` or
`Every item's unit price has to be a whole number of cents.` The same rule holds
on the new-invoice form; no control marks either figure as it is typed. What rests
on it is the half-cent threshold behind the box below.

**And so does every figure in the header block**, refused in a sentence naming
the figure: `Shipping Fee has to be a whole number of cents.`,
`Tariff has to be a whole number of cents.`,
`Sales Tax has to be a whole number of cents.` or
`Invoice Total has to be a whole number of cents.` **This screen is the one that can
refuse over a control nobody touched**, and a design has to keep that survivable:
every save sends all four figures, so an invoice that reached the base carrying an
off-cent `Tariff` — which only a hand edit in Airtable can now produce — stops an
edit that only changed the vendor.

**These four controls also carry `step="0.01"`, and a design must not read that
as the rule being enforced in the browser.** They carry no `min`, so the step
base is the `value` attribute, and since #673 they are bound to React state —
the totals question reads them as they are typed — which keeps that attribute on
the current figure. So the constraint asks whether a figure is a whole number of
cents away from itself, and **`1.005`, `2.005`, `1.01` and `12.34` all pass**:
measured on this screen, as on the new-invoice form, which binds the same four
the same way. Before #673 they were rendered with `defaultValue`, the base was
the stored figure, and on an invoice storing `1.005` the browser refused every
whole-cent repair; that obstruction is gone, and the constraint now refuses
nothing at all.

So **the app's sentence is the only refusal on this screen**, not a backstop
behind a working control, and a design should not draw the control as though the
browser enforced anything. Keeping every one of
these controls visible still matters — the app's sentence names a figure, and
hiding the optional terms behind a disclosure would name a box the reader cannot
see.

**Editing `Invoice Total` re-asks the totals question**, and this screen is where the
line under the invoice detail's total is given, changed or taken away. A design that
hides the relationship between the figures and the reason makes the reason read as a
note rather than as a reading of them.

**The items here are the invoice detail's items, and an order's part of a split is a
share of one.** Both screens show the vendor's items in the order written; the stored rows
are one per order an item is on, which neither screen counts. A share an edit removes
keeps the record of its variances: what was accepted on it stays on the invoice's log,
ended by a `Cleared` entry rather than deleted.

**`preview` is this screen's word for a value the server will recompute**, and it
appears nowhere else in the app. If a redesign introduces live-calculated fields
elsewhere, this is the existing precedent to follow.
