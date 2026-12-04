# Purchase request detail

Route: `/prs/[prId]`
Who reaches it: row-scoped by `canViewPR` — a Draft only its requester, then
President or Admin, then the requester, then anyone assigned to the job, then a
signer on the chain, then the recipient of a correction request. Signing is
whoever's turn it is; withdrawing is the requester's; generating a missing order
is the office's.

## What it answers

Where is this request in its approval chain, and what is it asking for? Two
readers arrive with two questions. A signer wants to know whether it is their
turn and what they are being asked to approve. Everyone else wants to know
whether it has been approved yet and what happened to it along the way.

This is the only screen in the app with a **full audit trail**, and that is its
second job: every approval, every edit, every return for correction and its
reason, in one ordered list. A design that treats the history as decoration
loses the record of who agreed to what.

## What it always carries

**identity.** The PR ID as the page heading, then a block of small lines: the
status in bold, the job, the vendor, the **delivery address** (#385) and the
requester. The address is where this request's material goes, and it is on the
screen every signer reads before approving — until #385 it was read off the job
and appeared nowhere, so a signer could not tell a request shipping to the usual
place from one shipping somewhere else. It is ungated like every other line here.
**A request raised before the field existed shows a dash**, and the 39 on this
base all do: nothing was backfilled. **A mark sits beside the heading when this is
not an ordinary request** — `Retroactive`, the same word the request list
uses.

**evidence — `Total Amount`.** The request's total, in the largest type on the
page, in a bordered block of its own.

**evidence — the items table, six columns.** Item, Unit, Qty, Unit Price, Amount,
Remark. Qty and the two money columns are right-aligned. **Item is the material's
name, one line** — the catalog's `Material Name`, which says the size, the maker
and the part number itself — where Size and Maker were columns of their own until
#723; a row raised before it reads its typed name, size and maker in the same
column, `{Item Name} {Size}, {Maker}`. Under it,
Items Subtotal, Shipping Fee and Total Amount. These figures are **live**, unlike
the purchase order's frozen copies of them — this table changes when a signer
edits and continues, and the order's does not.

**verdict — the signing chain.** A horizontal row of circles under a `Signers`
heading: `R` for the requester, then one numbered circle per signer in order,
then `PO` for the final signature. Each circle has the person's name truncated
underneath, and each has an accessible name giving the step, the person, the
confirmation type and the state in words. Connectors join them, and an arc is
drawn over the chain where a correction sent it backwards.

**Four step states, and two of them are told apart without color.** `done`,
`current`, `paused` — a signer who was passed and then pushed back by a
correction — and `not reached yet`. `paused` and `not reached yet` deliberately
share one fill and one text color, and differ **only** by a dashed border: a
signer who is not currently actionable reads the same as one not yet reached, and
the dashed border alone marks "already touched once". A redesign that drops the
border style has to replace that distinction with something other than color,
because the two states currently share theirs. The words for all four exist only
in the accessible name today.

**evidence — the history.** An ordered list under a `History` heading, each entry
a timestamp, an em dash and a sentence. It carries the request being created,
each signer's action — `approved`, `agreed`, or `edited and continued`, which
keeps its own word because editing is neither an approval nor an agreement — a
return for correction with the reason quoted verbatim, a correction being
resolved, every field change as `changed {field}: "old" → "new"`, and the
withdrawal if there was one. Sorted by time, not grouped by kind.

The field name in a change entry is printed **verbatim from the stored value**,
so it reads as the same word the items table above uses. It follows a field's
identity rather than the label in use when the row was written.

**action.** A link back to the full request list, deliberately unfiltered —
returning to a filtered list is the back button's job.

## What it carries only sometimes

Everything here is absent unless the entry says otherwise.

**When the request has two or more quotations:** an eighth column, `Quotation`,
on the items table, naming which quotation each item's price came from. With
zero or one, every item resolves to the same quotation and the column earns
nothing. The totals footer's trailing span changes with it.

**When the request has any quotation at all:** a `Quotations` section listing
each one as a control that opens its file over this page, with the vendor's own
quotation code in parentheses when there is one. The viewer is the same one every
screen in this app shows a file in — `_shared.md`, "A file opens over the screen
that named it" — titled `Quotation · {filename}`. A request cannot be submitted without one, so this
is absent only on a Draft.

**When a quotation file picked while editing and continuing is over the size
limit:** a red line on that entry, immediately and before anything is sent —
`This file is larger than the upload limit`, then the file's own size against the
limit. It reuses the entry's failed-upload line and needs no room of its own; the
limit is one number for every upload in the app.

**When the status is `In Review` and it is the reader's turn:** the signing
panel — the controls to approve, to edit and continue, or to return it to someone
earlier for correction, with the list of people it may be returned to. For anyone
else at that status: one sentence, `Waiting on {name} to act.` The panel is the
largest thing on the page when it is there and absent entirely when it is not.

**Editing and continuing offers the item as a material picked from the catalog,
not as a name (#723).** The same material picker the request form carries: the
row's material by name with `Change` beside it, opening `Choose a material`.
It is the same control on both screens deliberately — a signer reaches an item the
way the requester did — so everything `/prs/new`'s brief says about the picker
is true here too. Quantity, unit price and remark are editable as before; **the
unit follows the material and is not typed**, except on a retroactive request's
row, which keeps its invoice item's. A changed material is logged under
`Material`, from the line the item read to the new material's name. Size, maker
and unit were editable and logged on their own until #723, when the material came
to carry all three.

**The name is never offered as text, and that is the rule rather than a
restriction on this screen (#355).** `Item Name` is the material's name, so a
signer changing one without the other would make the two disagree — silently,
since the order generated links the material. Between #355 and #367 the name was
shown read-only and nothing here could change the item at all, which made a wrong
item cost a return to the requester.

**A row raised before #723 may stay as it was.** It opens on its typed line with
`Change` beside it, and a signer may pick a material for it or leave it: a
request is already in review by the time a signer sees it, and refusing the turn
over a row somebody else raised would stop a signer editing a request they can
still approve outright. Its order is generated from its typed copies, as before.
**A material is never taken away**: a turn that would leave a picked row naming
none is refused with `Choose a material for every item.`, which a press on this
form cannot reach.

**When any figure on the form is not on a cent:** the turn is refused and nothing
is saved (#308) — `Every item's quantity has to be a whole number.`, `Every item's
unit price has to be a whole number of cents.`, or `Shipping Fee has to be a whole
number of cents.` **This one checks every row rather than only the rows the signer
touched**, which is where it parts from the material rule above: a figure is
carried into the order and printed for the vendor, and the box holding it is
editable right here, so a signer refused over somebody else's row can fix it
without returning the request.


**When a turn failed and putting it back failed too:** a red line where the
ordinary failure message goes, one per control — `Do not save again`,
`Do not approve again`, `Do not send it back again` — and then what is still on
the request, by name: the items, the Shipping Fee, this turn's history entries,
the quotation it added, the reader's own signing status. It closes with
`Ask for these to be corrected in Airtable`, which is the only place this app
sends a reader off it.

**The distinction a redesign may not lose is between the two failures, not
between the three controls.** The ordinary one asks for a retry and is right to.
This one is the state where a retry commits the edit and destroys the record of
it, so the two must never read as one message with a different tail. Nobody
reaches either without an Airtable write failing.

**When the status is `In Review` and the reader is the requester:** a withdrawal
control at the foot, behind a top border. It sits outside the turn gate on
purpose — a requester may withdraw their own request whatever whose turn it is.

**When the status is `Approved` or `PO Signed`:** a `Purchase Order` section.
Either the order's ID as a link with its status in bold, or — when approval
happened but no order exists — a sentence saying generation failed, in one of two
voices: the office is told to generate it here and given the control, everyone
else is told to ask the office. The sentence deliberately does not say `yet`:
generation runs inside the approving action and is never retried on its own, so a
request showing this has already failed and `yet` would tell the reader to wait
for something that will not arrive.

**When the request has notes:** one more line in the identity block.

**When the request was withdrawn:** a red caption above the signing chain saying
the requester ended it and no further signing will happen, and the chain below it
dims. The circles stay frozen where they got to, which is the honest record of
how far it went. The caption is needed because the paused and not-reached colors
read the same as a chain that never started.

**When this request is a retroactive one:** one amber line at the top, above the
money, saying the vendor has already invoiced this material on the named invoice
and no PO covered it, then what approving it means — it records a purchase already made — and that its PO isn't sent to the vendor. It names the vendor and
the invoice the request was raised from, whose file is the quotation further down.
**The middle clause is the point of the whole mark**: a signer's decision here is
not whether to buy. It is drawn at every status, signed or not.

**Six actions land here and none of them says so.** Submitting, approving,
editing, returning for correction, generating the order and withdrawing all
finish on this screen, and what each one did is on the screen: the status word,
the signing chain, the correction, the link to the order. This carried a green
line for each until #321 — see `_shared.md`, "The arrival is the confirmation".

## What must agree elsewhere

**The status word is the request list's.** `Draft`, `In Review`, `Approved`,
`PO Signed`, `Withdrawn` — five values of one field, and the list column and
this block must not name them differently.

**The failed-generation sentence is shared with the purchase order list's
strip**, which reports the same state across every request at once. One state,
one sentence, two screens, and the two voices — office and everyone else — travel
together.

**The purchase order this generated is a link both ways.** That screen names this
request; this one names that order.

**`line` names no row of any table (#280)** — it
was this table's word until then, and a redesign that labels a table row a "line"
now reaches for a word the app has stopped using rather than one it has spent.

**A row of THIS table is a `PR Items` row, and the word for it is `item` (#303).**
This brief said such a row was an *ordered item* "in prose and screen copy
everywhere in the app", and it was wrong twice. Nothing is ordered here — a
purchase request is what a requester raises before any order exists, and `ordered
item` is the word for a `PO Items` row, which is the frozen snapshot the purchase
order page shows. And no screen says `ordered item` for a row of any items table:
this one, the purchase order's and the invoice's all head the section `Items` and
the column `Item`, which is correct because only one kind of item row appears in
each. A row takes its own table's name in the singular, and the modifier drops
where nothing else on the screen competes for the word.

**The items table is the same seven columns as the purchase order's first
seven**, because the order is generated from it. What differs is that these are
live and those are frozen, and a reader crossing between them should see the same
shape carrying that one difference.

**A disagreement to know about rather than to preserve:** this table renders Unit
Price and Amount as **raw numbers** while the purchase order detail and the
invoice detail render the same two columns as formatted currency. Three tables of
the same shape, two number formats. It is recorded here because a brief says what
is there; a redesign should settle it rather than reproduce it.
