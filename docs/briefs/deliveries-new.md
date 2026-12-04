# Record a delivery

Route: `/deliveries/new`
Who reaches it: anyone signed in and assigned to at least one job. This is site
work: recording a delivery is the job of whoever received it.

## What it answers

Nothing about existing data. But unlike the other two create forms, this one does
make a **judgment while the reader watches**: the app decides which order each item
belongs to, and shows that decision before it is saved. Half the screen is that
preview.

**Where it was delivered decides which orders it fills (#679)** when the packing list
names no order: only orders shipping to that address, and orders recording no address,
oldest first. Where no order ships an item there, or every one that does is delivered
in full while an order shipping elsewhere still waits for it, the app does not choose:
the reader picks which of those orders it belongs to, or none. A packing list naming
an order still limits the item to that order, wherever it was delivered. Either way,
an item going to an order that ships elsewhere is said so before it is saved.

**An item no order has is recorded with no order (#277)** — nothing in the app ordered
it, or nothing on the job from the vendor that delivered it. It still counts as stock
at the address it was delivered to, and it waits on the deliveries list as
`No order, office to check` until the office links it to an order. The words for it
are the design's (Materials 2a).

**Material the GC furnishes under the contract is a GC-furnished delivery (#694)** — no
vendor and no order. It names one of the job's GCs (#699), and each item is picked from
what the job requested from that GC and has not yet received in full, or, for material
nobody requested, picked from the catalog (#709, #723); no GC number is typed. It counts as
stock at the address it was delivered to and fills the job's requests to the same GC
made by its received date, oldest first; it waits on nobody, so none of #277's sentences
is said of it.

Two facts shape everything about it. The reader is transcribing a **paper packing
list at the point the material is delivered**, which is site work and not desk work —
though which devices that means in practice is not something this repository
records. And **they cannot correct most of what they enter afterwards** — the item,
the quantity, the vendor and the order are fixed by the allocation at recording
time, and fixing one means deleting the delivery and entering it again. The form
says so twice.

## What it always carries

**identity.** The heading `Record a delivery`, and under it the line
`What was delivered, and on which job. The app works out which order it belongs
to.` — a statement of the form's whole contract, in one sentence, before any field.

**action — the job,** a required dropdown with the placeholder `Select a job…`,
showing code and name. It gates everything below it. **It offers the open jobs
alone (#488):** a closed job — one whose `Closed Date` holds a day — takes no new
delivery, and a delivery sent naming one, from a form drawn before the job closed or
from no form at all, is refused with `{Job Code} is closed.` above the button.

**action — `GC-furnished` (#694), a checkbox in a bordered box under the job,**
disabled until a job is chosen, with a gray line under it once one is: `Material a
GC furnishes under the contract: no vendor and no order. It goes into stock where it was
delivered and fills {job}'s requests to the same GC made by its received date, oldest
first.` Ticking it takes the PO number and the vendor off the form, starts the rows again
as rows picked from the requests to the GC, and keeps a picked address, which is one of
the job's either way. The button
stays `Record delivery`. A truck bringing material the GC furnished and material a
vendor sent is two deliveries, and so is a truck bringing two GCs' material.
- **Which GC (#699).** Ticked on a job linked to one GC, the box names it (`GC: Test
  GC`); on a job linked to several it asks which, and the button waits for the answer.
  **On a job the office has linked no GC to, the checkbox is held** and the gray line
  says so instead: `{job} has no GC linked yet. Ask the office to link the job's GC.`
- **Each row picks from the requests to the GC (#709)**: `Item`, a dropdown of the
  materials the job requested from that GC and has not yet received in full, each
  `{material} · GC material #{number} — {qty} not yet received`, with the quantity
  beside it taking the material's unit. The placeholder is `Select a requested item…`,
  and `Pick a GC first…` while a job with several GCs waits for the answer; the list is
  read once a GC is named, and says `Loading the requests to GC…` or that it could not
  be read. Only the named GC's requests are offered, and a GC picked again starts the
  rows again. **No number is typed**: the item copies the number its requests carry,
  and a material nobody requested keeps none.
- **`Record without a request to GC`**, under each such row, turns it into one that
  picks its material from the catalog, as `Record without an order` does — for material
  nobody requested from the GC. Where nothing requested from the GC is waiting, every row
  is that kind from the start and the line above the rows says `Nothing requested from
  {GC} on {job} is waiting to be received. Each item is recorded without a request to
  GC.` The catalog is read only once a picker is opened. Rows of one material are one
  item, however each was picked.
- **Under a material's first row, the requests it fills**, by the fill the inventory
  runs with this delivery added: each request it takes from, `Requested {date}` with
  `· GC request #{code}` where it has one, and the quantity; then `Without a request to
  GC` and what goes into stock beyond them, said in amber: `{qty} is more than was
  requested from GC by the received date, so it goes into stock without a request to
  GC.` Where a request still open was made after the received date, the gray line `A
  request to GC made after the received date is not filled by this delivery.` follows.
  Nothing is said under a material nobody requested.
- **The caveat under the rows**, where the list offers anything, says how it was built
  in place of the vendor's caveat below: `This list holds what was requested from {GC} on
  {job} and is not yet received in full. Material nobody requested is recorded without
  a request to GC.`

**action — a checkbox in a bordered box:** `The packing list shows a PO number`,
not drawn on a GC-furnished delivery.
It is disabled until a job is chosen. Ticking it reveals a text field with the
placeholder `HYE-PO-YYMMDD-##`, which is the app's own ID format spelled out as
the hint. It read `YYYYMMDD` until #313 moved purchase orders onto the two-digit
year every other document writes.

**action — the vendor,** a dropdown **only when no order number was given**. An
order fixes its vendor, so the field disappears rather than being pre-filled and
locked. **It offers every vendor (#277)**, where it offered the vendors of the job's
orders: material can come from a vendor no order on the job names, and is recorded
with no order. Choosing one costs nothing, since the page already read every vendor's
name with the orders.

**action — `Items on the packing list`,** a repeating row: the material chosen from
a dropdown, and a quantity. An add-row control sits beside the heading and is
disabled until a vendor is chosen; once every material the vendor's orders list is
on a row, a new row is one recorded with no order.

**action — `Record without an order` (#277),** under each row that picks from the
vendor's orders, turning that row into one that picks its material from the catalog
with the request form's picker (#723) — `Choose material`, then the material's name
with `Change` beside it — its `Unit`, the material's and not typed, and `Qty`.
Where the vendor's orders on the job list nothing, every row is that kind from the
start. The catalog is read when a picker is first opened, never as the page loads, so a
delivery recorded against its orders costs what it did. Until #723 the row named its
material through the HQ tree's four levels and typed its size, maker and unit, and
`Every item needs a unit.` refused one with none.

**An option names the material** by its item name and size, the maker after a
comma where its order named one, and the unit in parentheses — an order made since
#723 naming its material whole, the catalog's `Material Name`, which says the size and
the maker itself — so two makers' versions of one item are two options.

**Each option in the material dropdown carries its own remaining quantity** —
`N undelivered`, or `fully delivered` when there is none left. So the choice is
made with the order's state visible rather than after it.

**evidence — two standing caveats under the item rows,** both always present
because both describe how the list itself was built:

- that the list holds only materials from purchase orders on this job for this
  vendor, and that something ordered from a different vendor is its own delivery.
  It also said an order placed before the app recorded deliveries would not appear,
  and to keep the packing list and tell the office; #277 records such an item with
  no order, so that clause went.
- that the app decides which order each item belongs to, and asks when only an
  order shipping elsewhere could take it (#679) — not said on a GC-furnished delivery,
  whose items belong to no order — and that correcting an item or a
  quantity later means deleting the delivery and entering it again.

**action — `Received Date`.**

**action — `Delivery address`,** a required dropdown beside the date, holding the
addresses the chosen job uses and no other (#680): a delivery's address is where
the job's stock is counted, so another job's address, or a supplier's, would put
this job's material where none of its screens can say why. **The app fills it in
from the orders still waiting for the items above**, and the reader can change it: the
order says where the material was meant to go and this says where it was
delivered, which is a different fact and the reason the field exists. **With no
order named on the packing list it also decides which orders the items fill (#679)**,
so open orders shipping to two places are two rivals and nothing is preselected. It is the
same control and the same word as the request form's own address picker, but one
list where that form's has two groups, since a request may name any address.

**Under the control, one line saying where the default came from** — or none. Five
states, and the silence is one of them: before any item has been entered the
control stands alone, because the app has nothing to claim yet. When the orders
agree it reports `Taken from the order this delivery attaches to.` in gray, with
`Some of these orders record no address` added in amber when only some of them
named one. When none of them did, gray again — it names the ORDER rather than the
reader, who has done nothing wrong, since almost every order on the base records
none. When two orders name different addresses, nothing is preselected and an
amber line says `so pick where the material was delivered`. And when the orders
agree on an address that is not one of the job's, nothing is preselected and a
gray line says so — the request was free to name it, and the recorder has done
nothing wrong.

**It never falls back to the job's usual address.** The job's addresses are the
list, one click away, but the app does not assert one: this is the field
inventory is counted by, so a prefilled guess a busy reader accepts puts stock in
the wrong place and leaves nothing on screen to say so.

**action — `Packing list photo (optional)`,** a file input accepting PDF, JPEG or
PNG, with `(optional)` inside the label in lighter weight as `Notes` has it. Optional
since #700: material can come with no packing list, or before anyone can photograph
one, and the delivery is recorded either way — one can be attached later on its edit
screen. The button waits while a photo is uploading, and never for want of one.

**action — `Notes (optional)`,** with `(optional)` inside the label in lighter
weight, and the placeholder `Damage, a partial pallet, who signed for it…` — three
examples that tell the reader what the field is for better than a label could.

**action — the submit button,** whose label is `Record delivery`, or `Recording…`
while saving — and `Record without an order`, the design's, when every item is one
recorded with no order (#277).

## What it carries only sometimes

**When a chosen material has nothing left undelivered:** an amber paragraph under
that row saying everything ordered from this vendor for this item on this job is
already delivered, that recording it will be flagged as over-delivered, and to
check the packing list against the order. It does **not** block the entry — the
packing list is the fact and the app records it. Not while the row asks which order
(#679), since `None of these` flags nothing.

**When the app can plan the allocation:** a preview under the first row for each
material, separated by a rule, listing one line per order the quantity will be
split across — the order's ID — with an amber `over-delivered` beside any row that
exceeds. This is the app showing its work before the reader commits. **With no
order named, it waits for the address (#679)**, which decides the orders: until one is
picked the row says `Pick where the material was delivered to see which order it goes
to.` in gray.

**When no order ships an item where it was delivered (#679):** in place of the preview,
an amber question over a choice — `No order on {job} ships {item} to {address}. Choose
the order it belongs to, or record it without an order.`, or, where orders there exist
but are all delivered in full while one elsewhere still waits, a first sentence saying
those orders are already delivered in full and the same second one. The choice opens on
`Pick an order` and lists each order shipping elsewhere with what it still awaits and
where it ships — the office link's note — and last `None of these, record it without
an order`. A chosen order is previewed as a packing list's order is; `None of these`
says the 2a sentence's second half and records the item with no order, its material the
one the row picked. The row cannot be saved until it is answered.

**When an order the item goes to ships elsewhere (#679):** the packing list's order or
one the reader chose, an amber line in the preview, `Delivered to {address}; {PO} ships
to {address}.` — the words the delivery's page says afterwards.

**When a row recorded with no order names its item (#277):** the design's sentence
under it in amber, `No order on {job} has {item}. It goes into stock and shows in
Deliveries for the office to check`. **Its first sentence is said only where it is
true**: where an order on the job, from any vendor, holds the same material, the row
says the second sentence alone. Whether one does is judged on the material itself, the
one picked against the ones the job's ordered items link, which the page already
reads — so the form and the material the save records cannot disagree.

**While the catalog is loading, and if it does not load:** the picker's dialog says
`Loading the catalog…`, then `The catalog didn't load. Close this and try again.`,
as on `/prs/new`. `The catalog could not be read. Reload the page to try again.`, in
red under the row's category, said it until #723.

**When nothing on the job orders that item from that vendor:** the refusal
`Nothing on this job orders this item from this vendor, so there is no order to
record it against.`

**When the packing list named an order and the quantity exceeds it:** a sentence
saying that, because the packing list names that order, the extra is recorded
against it and flagged rather than allocated to another order. An order the reader
chose says the same with `Because you chose {PO}` for the reason (#679).

**No invoice is mentioned on this screen (#640).** A box above the date said which
invoice the app had matched to this delivery until #640 removed the pairing:
invoices and deliveries meet only through the ordered items both name, so recording
a delivery says nothing about any invoice, and how much of an order has been invoiced
is the invoice and order screens' to say.

**When the photo is uploading, attached or failed:** `Uploading {filename}…` in
gray, `{filename} attached` in green, or `Upload failed: {error}` in red.

**When a picked photo is over the size limit:** that same red line, but
immediately and before anything is sent — `This file is larger than the upload
limit`, then the photo's own size against the limit. It reuses the failed-upload
line and needs no room of its own. The limit is one number for the whole app, so
a phone photo is held to what a quotation and an invoice are.

**When the chosen job has no address (#680):** an amber line under the job, as soon
as it is picked and before anything is typed, saying so and that no delivery can be
recorded on it, with a link to add an address to the job; the address dropdown is
disabled, and so is the button. Any reader may add an address, and nothing on this
form is a draft to lose by leaving.

**When the save fails:** the error in red above the button.

**When the reader may use no open job:** no form, only the heading and one line
saying why. A reader on no job reads `You are not assigned to any job yet, so there
is nothing to record a delivery against. An Admin can add you to a job in Airtable.`
One whose every job has closed (#488) reads `Every job you are assigned to is
closed, so there is nothing to record a delivery against. An Admin can add you to a
job in Airtable.`, and the office and the President, who may use every job, read
`Every job is closed, so there is nothing to record a delivery against.`

## What must agree elsewhere

**`N undelivered` / `fully delivered` names a specific subtraction** — the ordered
quantity less what has been delivered — and the app's rule is that a subtraction is
named for what it subtracts. `fully delivered` is used for the zero case rather
than `none undelivered`, because the double negative is unreadable and the positive
says the same thing.

**`over-delivered` here is the same word as the stored flag** it will write, and as
the tag on the delivery detail, the deliveries list and the purchase order detail.
Four places, one word, one meaning.

**The allocation preview is the same rule that writes the rows**, and the delivery
detail's `Recorded against` table is the same allocation read back. A reader should
recognize the second from the first. **So is the question and the choice (#679)**: the
save plans at the address and with the order the form showed, and refuses an item sent
unanswered with the question's own words.

**`Delivered to {address}; {PO} ships to {address}.` is the delivery page's sentence
too, and `Delivered elsewhere` the list's word for the same fact (#679).** `Delivered`
and not `arrived`, the word this app spends on nothing.

**The photo is optional where the quotation on the request form and the file on
the invoice form are required (#700).** Those two are the documents the request and
the invoice are entered from; a delivery is recorded from material on the ground, which
can come with no packing list at all.

**`No order` is the delivery detail's word for an item recorded with no order
(#277).** The preview said `Not against any order` for a planned row naming no order,
which allocation has not produced since #165, and the detail's table had stopped
saying it in #278; the phrase went from the preview with #277.

**What the form's sentence says will happen is what the list then shows:** the item
shows in Deliveries for the office to check, and the deliveries list marks it, and
filters by it, as `No order, office to check`.

**`Delivery address` is the request form's own word**, and so is the placeholder —
one question about one table, asked on two forms. The two refusals are shared too,
so a missing address reads identically whichever form refused it. The request
form's two group headings are not here: this list is the job's alone.

**The gray-versus-amber split under this control is the app's general grammar:**
gray reports what the app did, amber asks a person to check. (The pairing box above
it used the same split until #640 removed it.)

**This screen sets the address, and the delivery's edit page corrects it (#680)**
— to another of the job's addresses, refused when the address it leaves would go
below zero, with a line on the delivery's activity. Inventory is counted per
address, so a correction moves the delivery's stock with it; material that really
moved after it was delivered is #677's sending and receiving, not a correction.

**`GC material #` is the request to GC's page's word for the same number (#699)**, and
since #709 it is typed there alone: a GC-furnished delivery's item copies the number its
requests carry, so the number the site requested by is the number the delivery is
recorded under. The delivery's page shows it under each item that has one. The page
costs one operation more where an offered job is linked to a GC — the GCs' names. The
requests to a GC are read once a GC is named, 4 operations on a job with no delivery
and 5 or 6 on one with GC-furnished deliveries, where #699's form read 3 for each number
typed; recording one item picked from them costs 11, the same as one recorded by its
number before #709 (`docs/notes/deliveries-and-invoices.md`).
