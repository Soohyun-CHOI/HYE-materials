# Purchase order detail

Route: `/pos/[poId]`
Who reaches it: row-scoped — anyone signed in, then only orders whose purchase
request they can see, through `canViewPR`. One fact is narrower: an internal
address field is office-only. **Payment badges were too, until #309.**
**Each write control has its own reader**: signing is the President's; making the
order document and sending it to the vendor belong to the requester who raised the
request **or** the office; and withdrawing is the requester's. Sending the order
is placing it, which is why the requester is on those two at all. They were not
always separated this way — the page offered signing and document work to the
whole office while only the President could do either — so a redesign that groups
them into one "admin" block would rebuild the defect.

## What it answers

Has everything on this order been delivered, and has everything on it been invoiced? This
is the reconciliation screen — the one place where what was ordered, what came
in and what was charged sit on one page — and it is the answer to the problem
the whole app exists for. A secondary question, asked by a different reader: has
the President signed it, and has the vendor been sent it — the order is sent
**from this page**, so both halves of that are answered and acted on here.

The order is a **frozen snapshot**. Its items were copied from the purchase
request when the order was generated and are never recomputed, so a price here
that differs from today's price is correct: it is what was agreed. Nothing on
this screen may suggest the figures are live.

## What it always carries

**identity.** The PO ID as the page heading. Then a block of small lines: the
status in bold, the purchase request's ID, the job as code and name, the vendor,
the two internal contacts, `Our PIC` and `Our Manager`, and where the order goes. Any of them may be missing and renders as an em dash.

**`Delivery address` is the place, and it is the order's own rather than the
job's.** The requester picked it on the request and the order froze it at
generation, so it is what the purchase order PDF told the vendor and it does not
move when the job's usual address changes later. The line shows the address's own
label — the human-typed name of the place, like `Leander Yard - Gate 3`, and the
same value the request's detail screen shows — rather than the street; the street
is what the PDF prints, because a vendor needs the address and not our name for
it. **Every reader of this page sees it**, on the same reading as the send record
below: where an order was sent is not office-only information.

**The request's ID is a link to that request, and it carries no condition of its
own.** It is the only way into the request from here, and it works for every
reader of this page: whether the request may be read is what decides whether
this page opens at all, so by the time the block renders the question has been
answered. A design that hides or disables this one line for some readers would
be describing a reader who does not exist — and the job, the vendor and every
figure in the items table come from that same request and sit beside it.

**evidence — `Total Amount`.** The order's total, in the largest type on the
page, in a bordered block of its own. This is the figure the purchase order PDF
prints as its TOTAL line, so it is what the vendor was told.

**evidence — the items table, eight columns.** Item, Unit, Qty, Unit Price,
Amount, Delivered, Invoiced, Remark. The four money and quantity columns are
right-aligned. **Item is the material's name as the order was made, one line**,
joined from the ordered item's frozen description, size, specification, maker and
part number in the catalog's order, where Size and Maker were columns of their own
until #723; an ordered item from before reads `{Item Name} {Size}, {Maker}`, as
its copies were. `Delivered` and `Invoiced` are the two axes this screen
exists to compare against `Qty`, and the reader does the subtraction: columns
named `Undelivered` and `Uninvoiced` used to sit beside them and were each their
own row's `Qty` minus the column next to it, which is two figures where one
would do. Under the table: Items Subtotal, Shipping Fee, Total Amount.

Every viewer who can see the order sees all eight columns, including both
quantity axes. Delivery figures were never gated; invoice figures stopped being
gated in #235, on the reasoning that what a vendor invoiced is readable by anyone
who may read the order behind it.

**evidence — a caveat under the table.** That the shipping fee is a frozen copy
from the request and has to be compared against each invoice's own shipping fee
at reconciliation time. It is a standing warning about a figure the table shows,
not a state, so it is always there.

**verdict — two chips, one per axis.** Beside the `Deliveries` heading, a chip
from `Delivered` / `Partly delivered` / `Awaiting delivery` / `—`. Beside the
`Invoices` heading, one from `Invoiced` / `Partly invoiced` / `Awaiting invoice`
/ `—`. They deliberately share one palette and one grammar, so a reader crossing
between them does not learn a second vocabulary for the same three states.

**Each chip folds the table above it, not the list below it.** It counts ordered
items whose delivered — or invoiced — quantity has reached what was ordered, and
knows nothing about how many documents brought them. A design that visually
attaches a chip to the list under it would make it say something it does not say.

**evidence — the two document lists, both always rendered.** `Deliveries` first,
matching the column order above, then `Invoices`. Each entry is a document ID as
a link, its date, and an indented child list in smaller gray text naming what
that document brought or charged, per ordered item.

**Each ordered item appears once in a child list, however many rows are behind
it.** One recorded delivery is one row per allocated slice, and an over-delivery
writes two against the same ordered item — the part inside the order and the
excess — so what a reader would otherwise meet is one material listed twice under
one delivery. It is one line, with the quantities added. The invoice side folds on
the same principle, with the unit price joined to it: two invoice items at two
different prices are two facts and stay two lines, so a folded row's price is
always exactly what was invoiced.

**Empty is a reading here, and the sentence says which.** Both sections render
even with nothing in them, because this is the page a reader comes to in order to
reconcile and an absent section cannot be told apart from a section that found
nothing. `No invoice charges this order yet.` and `Nothing has been delivered
against this order yet.` are the two sentences.

**verdict — the signature state.** Always stated, in one of several voices: the
signature's timestamp, or that the order was never signed, or that it has not
been signed yet.

**action.** The purchase order PDF, openable by anyone who can see the order —
site staff place the order from it. It opens **over this page**, in a viewer that
shows the document and carries a control that saves it; the reader keeps the order
they were reading and never leaves the app. **The document is the order's own two
pages followed by every quotation on the request**, in the order the request
numbered them: a PDF quotation adds its own pages at its own size, and a photograph
or screenshot adds one page shaped like the picture, at the order's scale and the
way up the app shows it. So a document of many pages of mixed sizes is ordinary.
**The document alone prints an item's parts apart** — `ITEM`, `SIZE`, `MAKER`
and `PART NO.` — the item being the material's description and specification,
since the vendor reads a line per column; an ordered item from before #723 prints
its `Item Name` as it was and no part number. Six lines of this brief called it a
download until #331, which is what the click never did: the response has always
said `inline`, so it showed the file where the reader's browser could and prompted
a save where it could not. Showing it and saving it are two acts now, and the
viewer offers both.

**evidence — whether the vendor has been sent it.** Once the order has been
emailed to the vendor, a line beside that control says so, naming the address, the
time and the person who sent it. **Every viewer who can see the order sees this**,
not just the office: whether the vendor has the order is not office-only
information, and it is the question the whole screen is downstream of.

## What it carries only sometimes

Everything here is absent in the normal case unless the entry says otherwise.

**Nothing here varies by the reader's ROLE any more.** One line did — an internal
`Delivery Address Used`, Primary or Alternate, in the identity block for office
staff only — and it went in #384 with the second address slot it named: a job has
one default address now, so the word named a choice the data cannot express. **A
redesign should not draw room for a reader-dependent line in that block.** #386
put the place itself back there, for every reader, which is the line above.

**When the order froze no delivery address:** the value reads as an em dash, and
under it a short amber line says the purchase order PDF
`shows no delivery address either` and to
`Give the vendor the address separately`. **It says only what the dash cannot** —
the dash already means "no address", so the sentence carries the consequence and
the instruction and nothing else. The reader it is for is the one about to send
the order, which is done from this page. This is the ordinary state for every
order generated before the request carried an address at all, so on a base of old
orders it is on most of them rather than on an exceptional few.

**Beside the `Invoices` heading, two chips rather than one.** The invoicing state was
there already; the payment one joined it — `Paid` / `Partly paid` / `Not paid` / `—`,
with a red `⚠ Overdue` badge beside it when an invoice charging this order is past its
due date and still unpaid. Both are the chips the order list shows on this order's
row, from the same functions.

**The payment chip is a fold of the badges under it, and that is why it is here.**
The list says an order's invoices are paid; this screen names those invoices and
marks each one. A reader who meets `Paid` on a row and opens it has to find the same
answer spelled out, so the chip and the badges cannot be two rules — the chip is
literally the fold of what the list below shows.

**Nothing in the invoice list is gated (#309).** Each invoice carries a payment badge
— `✓ Paid` or `Not paid`, always one of the two, for every reader. **No date on the
badge**: it marks that the vendor was paid, and when is on the invoice's own page. It
read `✓ Paid {date}` when the invoice had one and `✓ Paid` when it did not, so one
badge said two things and the shorter reading looked like missing data.

Until #309 both words were withheld from a non-office reader, on the ground that
showing `Not paid` answers a question they are not being shown. What retired that is
structural rather than a change of mind: every invoice listed here charges THIS order,
and a reader is on this page only because the request behind it is visible to them —
which is the same clause that admits them to the invoice's own page. There was never
an invoice here whose payment they could not have read one click away.

**When a delivered or invoiced quantity exceeds what was ordered:** that cell
turns red and gains ` (over)` after the figure. The two columns are treated
identically, because both perform the same subtraction against the same `Qty`
and a negative means the same thing in either — more arrived, or more was
invoiced, than was ordered. Signaling one differently would imply a distinction
neither makes. This is the only red in the table.

**When a delivery brought more than the order asked for:** an `Over-delivered`
badge on that delivery's row in the list, and on the child row for the ordered
item that received the excess, a small `(N over)` after the quantity, in the
badge's color. **Only the excess is colored, never the total** — the folded row
holds the part delivered inside the order and the part beyond it together, so
coloring the whole figure would say the part that was ordered is a problem too.

**So this screen carries `(over)` at two scopes, in two colors, and unifying them
would destroy the distinction.** The red one in the table qualifies a whole cell
and says *this ordered item is over* — every delivery counted, which is the
discrepancy this page exists to surface. The other says *this one delivery
brought some excess*, which is a contribution rather than a verdict; it wears the
same color as the badge two lines above it, and as the same mark on the delivery's
own screen. Two facts, both true at once, and a reader needs to be able to tell
which one they are looking at.

**When one item on an invoice differs from what this order agreed:** a
`⚠ Price variance` or `⚠ Quantity variance` badge on that child row, or both,
inside the indented list. An invoice whose own total differs from what its figures add
up to carries no mark here: that difference is settled with its reason as the invoice
is entered, and the invoice's own page states it.

**When an Admin has accepted one:** it reads `Price variance · Accepted` in green, the
words the invoice's own page uses — a quantity variance is not accepted since #672. Who accepted it and why are stated there and not
here; this screen marks it, one click away from the reason. What a variance waits on,
the site or the vendor, is the invoice's page's alone.

**When an invoice carries the vendor's own invoice number:** it appears in gray
between the invoice ID and the date.

**When the reader raised the request and the order has already been sent:** the
withdrawal control is replaced by a sentence saying it cannot be withdrawn here,
because calling off an order the vendor already has means agreeing it with them
first. This is one of three refusals in that slot — the others are an invoice
already being linked, and an order recording a retroactive request (below) — and
all three explain rather than vanish, unlike a status from which withdrawal was
never possible.

**When the order has been withdrawn:** a red box above the money and the items,
saying so in the third person and past tense — it is stated to whoever opens the
page rather than to whoever acted — with the withdrawal timestamp under it. It
sits above every figure on purpose: "this order was called off" changes how the
rest of the page should be read. Withdrawal also removes the signing control and
the regeneration control, and replaces the missing-PDF message with one saying
none will be generated now. An already-generated PDF stays openable, because
the order did exist and was signed and that document is audit trail.

**When the order records a retroactive request (#674):** a small `Retroactive`
mark beside the PO ID heading — the request's own mark, as the request list draws
it. Such an order records material the vendor has already invoiced, so it is never
sent: where `Send to vendor` would be, the requester or the office reads
`This PO records a retroactive request, so it isn't sent to the vendor.` Nor is it
withdrawn: where the withdrawal control would be, its requester reads
`This PO records a retroactive request, so it can't be withdrawn.` rather than the
linked invoice's sentence, whose unlink no screen offers for the invoice items such
an order took as it was generated. And the
purchase order PDF says so in a bordered line under its title —
`RETROACTIVE — records a purchase already made. Not an order to ship.` — because a
copy read away from this page has to say it too.

**Four actions land here and none of them says so.** Signing, generating a
missing document, sending to the vendor and withdrawing all finish on this
screen, and each one changes what the screen shows: the signature block, the
control that opens the document where the generate control was, the sent line
under it, the withdrawal banner. This carried a green line for each until #321 — see `_shared.md`, "The
arrival is the confirmation".

**When the order is unsigned and the reader is office staff:** the signing
control. For any other reader, the sentence that it has not been signed yet.

**When the order is signed but its document was not created:** for the
requester or the office, a control that makes it, and above it the sentence
explaining why it is missing — the signature should have produced it, that step
failed, pressing makes it now, and the order can be sent once it exists. **That
sentence goes to everyone who has the control, not to the requester alone**:
neither of them created the state. For any other reader, a sentence saying the
document is not available yet, and no control. A control that can only fail is
never offered.

**When a quotation on the request cannot be added to the document**, pressing
that control makes nothing, and the answer names every such quotation — by its
file's name, as the request's page lists it, and its quotation ID — with why: it
has no file, its file is not a PDF, JPEG or PNG, its file cannot be read, or it is a
protected PDF. It asks for a readable PDF, JPEG or PNG to be attached to that
quotation in Airtable and never says to try again, because pressing again fails
the same way until one is. **No document is
made without it**: one missing a quotation would go to the vendor as it was, since
a document that exists is never remade.

**The control appears only when there is no document, and that is a rule rather
than a coincidence.** The order document is a partial snapshot — the items and
the money are frozen, while the vendor, the job, the addresses, the internal
contacts and the President are read fresh each time it is made — so making it a
second time would produce a *different* document, and a changed President would
sign an order somebody else signed. A design must not offer a way to remake a
document that exists.

**When the order is signed, its document is on file, and it has not been sent
yet:** for the requester or the office, a `Send to vendor` control beside the one
that opens the document, with the address it would use printed above it. **The address is on
the screen and that is why there is no confirmation dialog** — the reader has
already seen where it goes, so a dialog would ask the same question twice. If a
redesign moves the address away from the button, the dialog has to come back.

**When the requester or the office cannot send it, the reason is named where the
control would be**, and on this screen four of the send's six refusals can
appear: the order was withdrawn; it records a retroactive request, in the sentence
above; its document is larger than an email to the
vendor can carry — which says to download it and send it another way, and that
the order will still show as not sent, since the app records only what it sent;
or the vendor has no `PIC Email` on record — which says to add the address on the
vendor's record first. The size is said before the address, so nobody adds an
address only to learn the order cannot be mailed from here. **The other two cannot
be reached from here, because the page's own shape already answers them**: this
whole block only exists once the order is signed, and the send lives inside the
branch where a document is on file, so "not signed" and "no document" have their
own sentences higher up and never reach the send. They are still refused by the
app, for a caller that does not come through this page. Nobody but the requester
and the office sees any of them: for another reader there is simply nothing there,
since the send is not theirs to make.

**Once it has been sent the control is gone for good**, replaced by the record
of the send. A second send is refused rather than offered: two copies of one
order read as two orders, and material arrives twice. A send that FAILS records
nothing, so the control is still there and pressing it again is a first send
rather than a second.

**Two people may send, so two can press at once, and the second one is told a
fact rather than shown a failure.** Their screen is a moment stale and their
button still works; the answer names who sent it and when, and says nothing was
sent again. It must not be styled as an error — nothing went wrong, and the
vendor has the order, which is what the presser wanted.

**When the reader raised the request behind this order:** a withdrawal control
at the foot, behind a top border — and this sits outside the office gate on
purpose, because site staff place the vendor order and are the ones who decide
not to. If an invoice is already linked, the control is replaced by a sentence
explaining what would have to happen first. If the status is one from which
withdrawal is impossible, **nothing renders at all**: there is nothing the
requester can do, and promising a path that does not exist is worse than
silence.

## What must agree elsewhere

**Both chips are the ones the purchase order list shows**, from the same
functions. The list and this page cannot describe one order two ways.

**The request's page points back the same way.** On the purchase request there
is a `Purchase Order` section holding the order's ID as a link with its status
beside it, and here the request's ID is a link in the identity block. Two
screens, one shape: an underlined identifier, no badge, no button, and no
gate of its own on either side, since each page has already asked whether its
reader may see the request.

**The chip's placement is the invoice detail's grammar.** That screen puts its
chip beside the `Delivery` heading; this one does the same beside each document
heading, so the two read alike.

**The nesting grammar is shared with the invoice detail.** Parent row is a
document's identity and its own facts; indented child list in smaller gray text
is the facts about the pairing. Both screens do this, in both directions.

**`Invoiced` is both a column head here and a chip word on this same page, and
that is not a collision to fix.** A chip is one of a closed set of three; a
column head sits over a quantity. The delivery axis has had the identical pair
since #233 — a `Delivered` column under a `Delivered` chip — and the shapes
keep them apart. Renaming either to break a tie the shapes already break would
cost a word for nothing.

**This screen owns the ordered quantity.** The invoice detail deliberately does
not carry it, and points here instead. Whatever happens to this table, `Qty`
per ordered item stays legible on it.

**`Over-delivered` is this base's own word**, a checkbox on the delivery's
rows, and the delivery detail uses the same tag.

**The `(N over)` on a folded child row is the delivery detail's own mark**,
from the same constant, for the same fact one frame down: part of a quantity
was excess. That screen's table and this list read alike on purpose, and a
redesign that changes the shape of one changes both.

**The two withdrawal voices are paired with the modal's.** The banner is third
person and past tense; the confirmation dialog is second person. They are
written together so neither can drift into describing different behavior, and a
redesign that rewrites one has to rewrite both.
