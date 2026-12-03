# Delivery detail

Route: `/deliveries/[deliveryId]`
Who reaches it: anyone signed in who is assigned to the delivery's job, or the
office. Editing is open to the same set, because what it changes — the received
date, the note, the photo and the address — is a correction to the record
rather than to what the delivery was allocated against; the address is corrected
only while the job is open, as a delivery is recorded only then. Deleting is the
recorder's or the office's.

## What it answers

What was delivered, and which orders did it fill? Two readers, both real: the person who
recorded it, checking that the app allocated the delivery the way they expected, and
someone reconciling later who needs to know what a packing list actually brought.

The screen has one structural peculiarity worth stating first: **the reader
cannot correct most of what is on it.** The item, the quantity, the vendor and
the order are decided by the allocation at recording time and are not editable —
correcting one means deleting the delivery and entering it again. The screen says
so in as many words, and a design that makes these look like fields invites an
edit that is not available.

## What it always carries

**identity.** The Delivery ID as the page heading.

**verdict — the headline received block.** A bordered block, the first thing
under the heading, labeled `Received` with the item count appended when there is
one. Inside it, one line per material: the quantity, the unit, then the item name
and size, and the maker after a comma where the order named one, in lighter weight. This is the answer to "what was delivered" and it is the
reason a reader opened the page. The app currently sets it in the largest text on
the screen after the heading.

**identity — a block of facts copied off the delivery.** The job as code and
name, the vendor, the received date, `Delivery address`, `PO on packing list` as a
link or the word
`none`, who recorded it and when, and the
packing list photo as a control that opens it over this page in the shared viewer
(`_shared.md`, "A file opens over the screen that named it"), titled
`Packing list photo · {filename}`, or the word `none` for a delivery recorded without
one (#700). `PO on packing list` is named at that length on
purpose: a bare `PO` would read as the order the delivery was recorded against,
which is a different thing living on the rows below and reached another way.

**A GC-furnished delivery (#694) says so on its `Vendor` line**, the GC's name in
gray where a vendor's name would stand (#699) — the GC is who furnished it, and the
list's `Vendor` cell says the same — and draws no `PO on packing list`, since no order
stands behind it. **Each of its items carries the GC's number it was recorded with**,
`GC material #…` in gray under the item's name — the number the job's requests to the
GC carry for its material (#709); an item of material nobody requested from the GC
carries none, and neither does one recorded before #699. Reading the GC's name costs
one operation.

**`Delivery address` is where the material was delivered, not where it was ordered
to.** The order's own address is on the purchase order's page and says where it was
meant to go; the two are allowed to differ, and this line is the record of it. It
shows the address's own label — the human-typed name of the place, the same value
the request and the order both show — rather than the street, which belongs to the
purchase order document a vendor reads. **There is no control for it on this
page:** it is corrected on the edit page, to another of the job's addresses, and
the correction moves the delivery's stock with it — so it is a deliberate act with
a record of its own (the activity below) rather than a field to tap. Every
delivery holds one; an em dash would mean a row emptied by hand.

**No `Invoices` row (#640).** An `Invoices` row named the invoices paired with this
delivery until #640 removed the pairing. Invoices and deliveries meet only through the
ordered items both name, so which invoices charge what this delivery brought is the
order's fact: each row below names its order, and the order's page lists the invoices
charging it and the deliveries filling it.

**evidence — the `Recorded against` table, three columns.** Item, Order, Qty.
One row per material and order: a stored row is one allocated slice, so an
delivery that filled an order and then exceeded it is two slices, and this table
folds them back into one row because what is real there is the split rather than
two deliveries. **An order cell with nothing behind it reads `No order` (#277)**, the
design's word for an item recorded with no order. It read `not against any order`
until #278, which emptied it while the only way to reach it was a link emptied in
Airtable; #277 made the state the app's own, and a hand-emptied link reads the same.

**evidence — the allocation caveat under the table.** That the app allocated the
rows to the order named, or else oldest order first among those shipping to the
delivery's address (#679), skipping ones already fully delivered, and that the
item, quantity, vendor and order cannot be edited. Always present, because it
describes how every row above it came to be — but its first sentence is left out of
a delivery recorded wholly with no order (#277), which the app allocated nothing of,
and of a GC-furnished one (#694), which also has no vendor or order to name, so its
second says the item and the quantity alone. Its rows' `Order` cells read `No order`,
the true word for an item no order holds; it draws no `Recorded without an order` line
and offers no `Link to an order`, since nobody is asked to link what the GC furnished.

**action.** An `Edit` link beside the heading, and a link back to the list.

## What it carries only sometimes

Everything here is absent unless the entry says otherwise.

**When a material was delivered beyond what was ordered:** an `Over-delivered` tag on
that material's line in the headline block. It sits on the headline item and
**not** on the folded table row, because that row holds the within-order piece
and the excess together and a tag on it would claim the whole quantity was
excess.

**When any material exceeded its order:** one amber banner per case, under the
headline block, naming the excess and — where the app can attribute it — which
order it went beyond. Where it cannot be attributed to one order, a different
sentence says so. Several can appear at once, because several materials can each
exceed.

**When an order the delivery fills ships somewhere other than where it stands
(#679):** one amber banner per such order, after those, `Delivered to {address}; {PO}
ships to {address}.` — the sentence the entry form showed before it was saved. The
order may be the packing list's, one the recorder chose, or one the office linked an
item to; an order recording no address is never one. It is read off the delivery's
address and the order's each time, so correcting the address or linking an item moves
it. Such a page reads the address table whole for the order's address, in place of its
one row: one operation either way.

**On the same row of the table, when part of a slice was the excess:** a small
amber `(N over)` after the quantity. **Only the excess is colored, never the
total** — coloring the whole figure would say the part delivered inside the
order is a problem too. The purchase order detail prints this same mark, in this
same color, on its own folded row; the red `(over)` on that screen is a different
scope and says *the ordered item is over*, counting every delivery. The
distinction is by scope, not by screen.

**When an item was recorded with no order (#277):** an amber block per item, under
the headline block and any over-delivery banner, saying the design's 2b sentence in
the past tense — `Recorded without an order. The {qty} {unit} went into stock at
{address}` — naming the item once the delivery holds more than one, as the banners
above do. **The design says `are in stock`, and the app does not**: an issue or a send
from the address afterwards would make the present false, while what the delivery did
stays true (`design-copy-findings.md`). To the office the sentence goes on `; link it
to the order it belongs to`, and under it stands `Link to an order`; a reader who may
not link reads the fact alone, since naming an act a reader cannot take is worse than
silence (#206). Where no order on the job, from any vendor, holds the item yet, the
office reads `No order on {job} has {item}.` in place of the control.

**`Link to an order` opens the design's dialog (2b) on the frame every dialog the
design draws opens in:** the delivery, the item and its quantity under the title; a
choice headed `Orders on {job} that have {item}`, offering every order on the job from
this delivery's vendor holding the material, oldest first, each with what is
undelivered on it, its vendor and where it ships; `Cancel` and `Link order`. An order
delivered in full is offered with `0 … undelivered`, as the entry form keeps such an
item listed. **Linking is the delivery's own allocation narrowed to that order**:
what fits fills what is undelivered, and what does not is an over-delivered row on the
same order, so the screen draws it as any over-delivery — the tag, the banner, the
`(N over)` mark and the overage block. The item's material and the delivery's address
do not change, so the stock does not move. The page then reads five operations more for
an Admin on a delivery holding such an item — the job's orders — and nothing more for
anyone else (`docs/notes/deliveries-and-invoices.md` has every figure).

**What the dialog says of a refusal**, above its actions: `Pick the order this delivery
belongs to.` under the choice when none is picked, and `Something went wrong linking
this delivery. Please try again.` A page drawn before the item was linked, or before
its order left the choice, refreshes as it refuses (#378) — and since the redrawn page
holds no item to link, the dialog closes with it, so what the reader then sees is the
item on its order and the `Activity` line saying who linked it.

**When an over-delivery can have a request raised for it:** a
bordered block per case, directly under the banner that reported the excess,
headed `Overage —` and the material's label. Inside, one or more sentences
about what the request would do, and a control to raise it.

**The block answers one of three questions, and they are not degrees of the same
thing.** What earns a request is the delivery and the invoice agreeing above
the order — the vendor sent more than was ordered and charged for it, so the only
thing out of step is the order. Where they do not agree the discrepancy is the
vendor's rather than the order's, and the reader's next step is the vendor, not a
request. Where nothing has been invoiced yet there is nothing to compare and the
answer is to wait. A design that collapses these into "can" and "cannot" loses
the distinction the screen exists to make.

**Every one of the three names what was compared.** One further sentence giving
the ordered quantity, the delivered total and the invoiced total, and the order they
belong to. This is not decoration: the reader is looking at ONE delivery while the
verdict comes from every delivery and every invoice that touched the ordered item,
so without it the figures on the page do not add up to the sentence beside them —
a delivery of 13 sitting next to a refusal derived from 19. It is absent on the
one answer that never reaches the totals: nothing delivered beyond the order at
all. A second such answer, no ordered item behind the row, went in #278.

**When it cannot be corrected, the block still appears and says why.** This is
the important half. `No invoice charges this ordered item yet`, `the excess spans
more than one invoice`, `more is invoiced than was delivered` and four more are
all *answers*, and a missing button is not. So the block is present in both
states and only the control is conditional.

**The one exception is silent, and it is deliberate (#278).** A row naming no order
gets no overage block: there is no order for a request to correct. Since #277 that row
is the app's own — an item recorded with no order — and the block above it says so and
offers the office its link; a link emptied by hand in Airtable reads the same.

**When more than one invoice could have supplied the quotation:** one further
sentence saying which was quoted and what it was chosen over. **The `!` marker
beside the button means this and no longer means a guess** — the app used to pick
a document without being able to say the excess had been invoiced at all, and the
agreement rule removed that guess. The candidates here all cover the excess at the
same price, so the choice changes no figure; what differs is the file and the
vendor's own invoice code, which is why it is said rather than left silent.

**When a message names a purchase request:** that ID is a link inside the
sentence. The copy arrives in parts so the link can be rendered, and the same
sentence flattened is what the server returns as a refusal — so the two cannot
diverge.

**When the delivery's address has been corrected, or an item linked to an order:**
`Activity`, under the `Recorded against` table, newest first — one line per correction
naming the address it moved from and the one it moved to, and since #277 one per link,
`Linked to {PO} · {item}` (the design's verb; the stored event keeps #680's `Order
attached`), then who made it and when, in the reader's own zone
(`DELIVERY_ACTIVITY_COPY`). Absent on a delivery with neither: its recording is the
`Recorded by` line above, and a heading over nothing would say that twice. **A correction is not a movement of material**, and
a design should not draw it as one — material that really moved between a job's
addresses is #677's sending and receiving.

**When the delivery has notes:** one more line in the facts block.

**When the delivery holds no packing list photo (#700):** `none` in its place, a
fact of the record as the line above says of a packing list naming no PO. It was an
amber sentence saying to reload in a moment if the photo was just uploaded, while a
photo was required; a photo is on the record from its create, so only deliveries
seeded without one ever met it. One is attached on the edit screen.

**Five actions land here and none of them says so.** Recording the delivery,
editing it, attaching or replacing the packing list photo, correcting its address and linking an
item to an order (#277) all finish on this screen, and each one is visible on it: the
record, the edited facts, the new photo, the new address and the item's order, each of
the last two with its line under `Activity`. Attaching and
detaching an invoice were two more until #640. This carried a green line for each until #321 — see `_shared.md`, "The
arrival is the confirmation".

**When the reader may delete this delivery:** a delete control at the foot,
behind a top border. Its confirmation has **three voices**, chosen by the
strongest true statement — whether the delivery's ordered items are uninvoiced,
invoiced, or on an invoice that has already been paid. **All three reach whoever may
delete (#309)** — the third was President-or-Admin, so a site recorder deleting their
own delivery was never told in a modal that the vendor was paid, and payment is no
longer withheld from a reader who can reach the invoice. The voices are not warnings
but accounts of
what becomes inconsistent in the meantime, because deletion here is the only
correction mechanism there is and a recorder fixing a typo is doing the expected
thing. **Each names the packing list photo only where the delivery holds one (#700)**,
and a delivery recorded against no order — with no order (#277) or GC-furnished (#694) —
is told it is removed for good and nothing of ordered items.

## What must agree elsewhere

**The headline block and the deliveries list summarize the same way.** Both read
`summarizeDelivery`, and the strip on the invoice list reads it too, so no screen
can describe this delivery differently because this table regrouped.

**`Over-delivered` is one word in three places on this page** — the headline
tag, the banner sentence, and the delivery's row on the purchase order detail —
and it is a stored checkbox on the row, not a judgment made per screen.

**The order this delivery filled is a link both ways.** The purchase order detail
lists the deliveries filling it and names each one; this screen names the orders
from the other side. Neither is the only place that answers it, and they must not
disagree about which orders a delivery touched.

**`PO on packing list` is a fact copied off the physical document**, and it sat
beside the invoice row for that reason until #640 removed the row.

**The block's sentences are shared with the strip on the purchase request
list**, which lists the excesses still waiting for a request in short form. The long sentence here
and the short reason there describe one situation and are authored together.

**The `(N over)` mark is shared with the purchase order detail**, which prints it
on the same fact — part of a quantity was excess — in the same color, from the
same constant. That screen also has a `(over)` in a different color, qualifying a
whole cell, and that one says something else: the ordered item is over across
every delivery. A redesign may unify the two shapes only knowingly, because the
color is what tells a reader which of the two they are looking at.
