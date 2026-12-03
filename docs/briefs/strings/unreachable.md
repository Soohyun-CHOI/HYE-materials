# Strings no reader can reach

**Text the app holds, renders in principle, and nobody sees — by screen (#288).**

A vocabulary sweep does not need to reword these, and a design must not draw room
for them. They are grouped by screen rather than by shape because both of those
questions arrive per screen: *what on this page does nobody read.* The other file is
grouped by shape because its reader is fixing a tool.

**Almost all of it is one pattern.** A Server Action returns a refusal for a state
its own form cannot produce, because a `required` control or a disabled submit
answers first — so the words a reader meets on a bad submit are the browser's, not
this app's. The rest is a role gate refusing after the page already refused, or a
failure path that needs Airtable to fail.

**How each was judged.** By reading the control that would produce the state: an
input's `required`, a submit's `disabled` expression, or the condition under which a
control renders at all. One was checked in a browser instead, and says so — a second,
on `/login`, left with that screen's entries (#473). **Where a
screen's refusals were not all judged, the count says so** — a silence here would be
the same false completeness the inventory this replaces was written to avoid.

**A THROWN SERVER-ACTION MESSAGE IS NOT THIS FILE'S SUBJECT (#185).** The heading
says *renders in principle*, and one does not: `app/` has no `error.js` and no
`global-error.js`, so nothing in this repository renders a message thrown inside a
`"use server"` file. `scripts/screen-strings.mjs` stopped collecting them on that
ground and nine strings left its census, so the entries for them left this file too —
`attachment fetch` was already excused by hand as "not a screen string at all", and
that hand-excusing was the symptom. The counts below are per screen and moved with
them. **If an error boundary is ever added they all become screen text at once**,
which `offline/action-refusal-shape.mjs` asserts the absence of for exactly this
reason.

## `/login`

**Nothing since #473, because the screen renders no sentence a server sends.** Its
four entries here — `Email is required`, `Cross-origin sign-in is not allowed`, and
the mail builder's `A sign-in email needs a six-digit code` and `A sign-in email needs
its link` — were the routes' answers, shown by the screen's error slot. A request
that did not go now reads the screen's own `Something went wrong. Try again.`, so the
four are answers to a caller with no screen, and `unfindable.md` records the move.
What made each unreachable still holds of the route — an empty field asks for
nothing, the screen posts to its own host, and the only caller hands the builder the
code and the link the row it just created carries — and the builder's two, with
`A sign-in email needs the address it signs in` beside them since #473, exist so that
a future caller who forgets a value fails instead of mailing `undefined`.

## `/invoices/new`

Fourteen refusals when this was counted; **ten unreachable, one reachable, three
needing a failure** then, and not re-derived since. The reachable one was the
ordered-item select's refusal, the select carrying no `required`; #674 rewrote it as
`Every invoice item needs an ordered item, or Not on a PO.`, still reachable for the
same reason, and added `Every item not on a PO needs a unit.`, which the row's
`required` `Unit` select pre-empts.

- **`Not authorized.`** — the page refuses a non-Admin before the form exists, so
  neither action can be reached from it.
- **`Select a Vendor.`** — the vendor select is `required`, and the submit needs a
  chosen order, which needs a vendor.
- **`Issue Date is required.`**, **`Invoice Total is required.`** — both inputs are
  `required`.
- **`Attach the invoice file.`** — the submit is disabled until the upload reports
  done.
- **`Add at least one item.`** — the form opens with one row and the row `Remove`
  renders only from two rows up.
- **`Every item needs a name, quantity, and unit price.`** — Qty and Unit Price are
  `required` and the name is copied from the chosen ordered item.
- **`One of the selected POs no longer exists. Reload the form and try again.`** — an
  order must be deleted from the base between the page load and the submit.
- **`Something went wrong creating the invoice. Please try again.`** — a throw inside
  the rolled-back block, which needs Airtable to fail.
- **`Search failed — try again.`**, **`Couldn't load this PO's items — try
  re-selecting the PO.`**, **`Couldn't load the jobs — cancel and try again`** —
  each needs its own fetch to fail.
- **`Upload failed: {error}. …`** — needs a rejected upload, and it is listed for
  the interpolated message rather than the sentence. **The "with effort" this entry
  used to claim is gone (#146):** picking a file over the size limit produces it
  immediately, with no upload attempted and no network involved, so it is now among
  the most easily reached lines on this screen. A content type outside PDF/JPEG/PNG
  still reaches it too. Both are one file-picker away, which is what took the
  qualifier off.

## `/invoices/[invoiceId]/edit`

Nine refusals, all in the parent route's `actions.js`; **seven unreachable, two
reachable** (the whole-number pair, which #254 measured as reachable because the
controls' `step` validation does not fire).

- **`Not authorized.`** — the page refuses a non-Admin first.
- **`Select a Vendor.`**, **`Issue Date is required.`**, **`Invoice Total is
  required.`** — all three controls are `required`.
- **`Every item needs a name, quantity, and unit price.`** — all three are `required`
  on every row.
- **`Invoice not found.`** — the invoice must be deleted between the load and the
  submit.
- **`Something went wrong updating the invoice. Please try again.`** — needs Airtable
  to fail.

## `/invoices/[invoiceId]`

Five refusals; **all five unreachable.** Seven until #185, which took `Invoice not
found` out as a thrown message rather than screen text, and six until #318 deleted one.

**AND THE ONE #318 DELETED IS THE ONE THIS FILE ARGUED HARDEST ABOUT.**
`Paid Date is required when marking as Paid.` was listed as REACHABLE first, "because
the date control carries no `required`"; #185 read the control, found the attribute,
and corrected the entry — the date input rendered only while the `Paid` box was checked
and was `required` whenever it rendered, so the browser refused the submit and the
action never ran. **Checked in a browser then**: with Paid checked and the date
cleared, `form.checkValidity()` was `false` and `requestSubmit` did nothing. #318
merged the two fields into one date, so there is no box to tick, an empty date is a
value rather than a gap, and the refusal has no state left to describe. **The string is
gone from the tree** — which is the one way an entry leaves this file without anybody
deciding to remove it.

- **`Only an Admin can update payment status.`**, **`Only an Admin can delete
  invoices.`** — both controls render for an Admin only. **The first was thrown until
  #185** and is returned now, so a refusal would land in the Payment section's own red
  box rather than on an error page. **#318 put that control behind `Edit payment` as
  well**, so the form and its box render only once an Admin has opened them — which
  narrows the same refusal further and changes nothing about why it is unreachable.
- **`Something went wrong updating payment status. Please try again.`**,
  **`Couldn't delete the invoice. Please try again.`** — need Airtable to fail.
- **`Invoice File`** — not a refusal but the same class: the link's fallback text,
  used when an attachment carries no filename, and every upload path sends one.
- **`That item`** — `INVOICE_SPREAD_COPY.choice`'s fallback for a choice whose
  ordered items carry neither an item name nor a size; an ordered item takes its
  name from its category on every write path.

Not judged: what #674 added — the retroactive request's raise, `Invoice not found.`,
`Couldn't open the request draft. Please try again.` (moved here from the delivery
detail with the request it opens), `Add the job to this invoice so a retroactive request can be raised for it.`,
`You can't raise a request on this invoice's job.` and
`Nothing on this invoice is waiting for a retroactive request.`, and the delete's
`{PR IDs} was raised from this invoice, so it can't be deleted.` The button's own
condition and the section listing the requests decide them.

## `/deliveries/new`

Fourteen refusals judged here; **eleven unreachable, two reachable, one needing a
failure.** #277's and #679's own refusals — the catalog row's, the address's and the
order choice's — are not judged in this list. The submit is gated on one expression
that covers most of them: no photo still uploading, job set, vendor set (or the
delivery GC-furnished), at least one filled row, every started row complete, and a
received date.

- **`Select a job.`**, **`Select the vendor who delivered.`**, **`Received Date is
  required.`**, **`Add at least one item.`**, **`Every item needs to be picked from
  the list.`**, **`Every item needs how much was delivered.`** — six clauses of that
  one gate. `Select the vendor who delivered.` was reachable on a job with no
  request, every vendor refused there, until #694 found and fixed it.
- **`Attach a photo of the packing list.`** — a clause of the gate until #700 made the
  photo optional; now the refusal of a url not on this app's Blob store, which the
  form's own upload never sends.
- **`A GC-furnished delivery names no vendor and no PO. Nothing was recorded.`**
  (#694) — the form takes the vendor, the PO number and the rows on an order off
  itself once `GC-furnished` is ticked.
- **`An item picked from the requests to GC was not requested from this GC on this
  job. Nothing was recorded.`** (#709) — the form lists only materials the job
  requested from the GC, and the action judges a pick against every request the job
  made to it, canceled or received in full alike; the log is never deleted from.
- **`You can only record deliveries on a job you are assigned to.`** — the job
  dropdown offers only jobs the reader is assigned to.
- **`That job no longer exists.`** — the job must be deleted mid-form.
- **`Something went wrong recording this delivery. Please try again.`** — needs
  Airtable to fail.

Reachable, and not listed above: the packing-list order refusal (`… on this job for
this vendor. Check the number on the packing list.`) and `Nothing to record — check
the quantities.`

## `/pos/[poId]`

Six refusals; **all six unreachable.** Eight until #185 took the two thrown ones
out — `PO not found` and `attachment fetch`, the second of which this file had
already had to excuse by hand. This is the clearest case in the app of an
action stating refusals its own screen cannot produce, because every control here is
rendered only in the state its refusal excludes.

- **`This PO was withdrawn and can no longer be signed.`**, **`This PO has already
  been signed.`** — the signing control is not offered in either state; the page's
  own comment says the action refuses it too and the control simply does not offer
  it.
- **`This PO was withdrawn — its PDF can't be regenerated.`**, **`This PO hasn't been
  signed yet.`** — the regenerate control renders only where the document is missing
  from a signed order.
- **`Something went wrong recording your signature. Please try again.`**,
  **`Something went wrong generating the PDF. Please try again.`** — need Airtable to
  fail.

## `/admin/jobs/new`, `/admin/vendors/new`

- **Neither screen's refusal is a string here at all.** `/admin/jobs/new` and
  `/admin/vendors/new` throw, because each page is a Server Component
  handing the action to `<form action={…}>`, a binding that discards a return — so
  there is no `state` for a message to reach and no error slot on either screen. A
  thrown message renders nowhere in this app, so it is developer-facing text and out
  of this file's subject (see the note at the top).

## `/prs/new`

Fifteen refusals; **thirteen judged unreachable, two reachable.** The form carries
`required` on the job, the vendor and every item field, and the
submit is disabled until a quotation file has uploaded — which answers eleven of the
thirteen. The reachable pair are both a second tab's: #438's `One of this draft's
quotations was changed in another tab. Reopen the draft and try again.`, once the
other tab has replaced or removed one of the draft's quotations, and #440's `This
draft has already been submitted. Open it from the PR list.`, once the other tab has
submitted it — on a save, a submit, or a delete from the drafts list this tab loaded
earlier.

- **`That draft no longer exists.` is held and never drawn here (#440).** It is what
  a save, a submit and a delete answer for a draft that is gone and for somebody
  else's request alike, and neither answer reaches this screen as a sentence: a save
  or a submit refused that way lets go of the draft and shows the amber notice in its
  place, and a delete refused that way takes the row out of the list as a delete
  would. What reaches it is a direct call.
- **`Couldn't delete the draft. Please try again.`** needs Airtable to fail, the same
  class as every other `Please try again.` in this file. It and the sentence above
  were two of four this list carried as not judged; the other two were
  `deleteDraftAction`'s own `Only drafts can be deleted here.` and `You can only
  delete your own drafts.`, and #440 retired both for the pair above.

## `/prs/[prId]`

Twenty-one refusals; **four judged, seventeen not.** The signing chain's guards depend
on whose turn it is and on the request's status, and the controls that would produce
each state are spread across the signer bar, the correction form, the withdraw button
and the edit-and-continue form. Judging those means tracing four control sets against
`prSigning`'s turn rule, which this pass did not do.

- **`One of the quotations picked for an item is not on this PR. Reload the page and
  try again.` is judged unreachable (#440).** The edit form builds each item's
  quotation dropdown from this request's own quotations, and the action refuses only a
  choice it would WRITE — one differing from the item's stored link — so the form's
  own options never produce it. What does is a direct call, or a quotation removed in
  Airtable while the form stood open.

- **The three that are judged are #188's**, and they are judged REACHABLE rather than
  unreachable: the failed-rollback voice of each signing action, reached when an
  Airtable write fails inside the rollback of a turn that already failed. Two
  failures, not one, which is why the pair they belong to reads as the shape below —
  and why they were demonstrated rather than reasoned about. **Fourteen of the
  seventeen unjudged are what the extractor still finds in `actions.js`; the other
  three are these three's clean counterparts, which moved into
  `lib/rollbackReport.js` with them** and are the same class as every other
  `Please try again.` in this file — they need Airtable to fail.

**Two are worth stating even unjudged**, because they are the shape the rest of this
file is: `Only an Admin can generate a PO.` and `This PR isn't fully approved yet.`
are also rendered on `/pos` through the same imported action, and on that screen the
strip offers the control only for an approved request with no order — so on `/pos`
both are unreachable and on `/prs/[prId]` they may not be.

## `/prs`

No refusals since #674. Ten belonged to the two strips' claim actions, unjudged,
and went with them; the strip that replaced them raises nothing, its row opening
the invoice.

## `/deliveries/[deliveryId]` and `/deliveries/[deliveryId]/edit`

Seven refusals, shared between the two screens; **six judged unreachable, one not
judged.** Eleven until #674 took the overage request off the delivery detail.

- **`That delivery no longer exists.`**, **`That delivery item no longer exists.`** —
  the record must go between the load and the submit.
- **`Received Date is required.`** — the edit form's control is `required`.
- **`Something went wrong saving this delivery. Please try again.`**, **`Something
  went wrong replacing the photo. Please try again.`** — `attaching` for a delivery
  holding none (#700) — need Airtable to fail.
- **`A GC-furnished delivery has no order to link.`** (#694) — no GC-furnished
  delivery's page offers the link.

Not judged: `Upload a photo first.`

## Screens with nothing here

`/login/confirm`, `/prices`, `/prices/[materialId]`, `/invoices` and
`/deliveries` hold no refusal at all. Every state on those five is a consequence of the
data or of who is reading, and all of it is reachable **between the two fixture
accounts and `soo@`** — which is what the sentence here should always have said. It
said "with the two fixture accounts", and both of those are non-Admin, so on
`/invoices` it was false twice: of the `New invoice` control, which only an Admin is
offered, and — until #309 — of the whole `Status` column with the payment word in
it. **The column is open now and the control is not**, so what the two fixture
accounts cannot reach on these five screens is one string, `New invoice` — and
`, Admin` on `/` was a second until #542 removed that screen. Corrected per #181 by
#309, which needed to know what those accounts could see.

**And one string on `/invoices/[invoiceId]` was unreachable and is not listed above,
which #309 found and did not add.** `Paid on {date}` / `Not paid yet.` — the
read-only payment sentence — rendered only for a President who is not an Admin, and
this base has no such account, so it reached nobody. #309 made it the ordinary case for
every non-Admin reader, so an entry would have been added and removed in one commit.
Recorded here as the finding rather than as an entry, because the omission is the thing
worth knowing: **a string can become unreachable through the INTERSECTION of two role
flags, and reading one control at a time does not find that.**

**#318 MADE THAT SENTENCE EVERY READER'S, WHICH IS THE SECOND HALF OF THE SAME
FINDING.** #309 made `Paid on {date}` / `Not paid yet.` the ordinary case for a
non-Admin; an Admin still never saw it, because it was the alternate of a branch whose
consequent was the form. So the string was reachable by some readers and unreachable by
the office throughout — a reachability that varied by role rather than by data, which
this file has no shape for. The section reads the same for everybody now, and the
sentence was read with both fixture sessions on `HYE-INV-260821-02` and on
`HYE-INV-260819-08`, the base's one paid invoice.

**#316 IS THAT FINDING USED RATHER THAN RE-DISCOVERED, WHICH IS WHY IT ADDS NO ENTRY
HERE.** Its overdue sentence goes in the same `Payment` section, and the section's
`isAdmin` split is what would have hidden it: put in the alternate it reaches no Admin,
put in the consequent it reaches nobody else. It sits after the branch instead, and
both halves were read with a real session — `soo@` (Admin) and `scoped-fixture@`
(Employee) each saw it on `HYE-INV-260821-02`. The invoice list's badge is on the
`Status` column, which the paragraph above records as open to every reader since #309.

## `/admin/categories/new` (#368)

**Judged by reading the controls, as the method above has it.** Six refusals reach
that screen's one red box and four of them need a forged submit, because every
control is `required` and the submit is disabled until the plan is complete.

- **`A category needs a level 1 and a level 2 from the catalog, a level 3, a level 4
  and an item name.`** — the two parent selects and the level-3 select carry
  `required`, the level-4 input carries it unless the no-division box is checked, the
  item-name input carries it, and the submit is disabled while `planCategory` returns
  no plan. So every state this sentence describes is one the form cannot submit.
- **`That level 2 is not in the catalog. Pick one from the list.`** — the value
  submitted is a code the page put in the option, and it is also what the level-1 and
  level-3 codes are checked against, so reaching this needs a forged submit.
- **`Not authorized.`** — returned rather than thrown, its form going through
  `useActionState`, and unreachable all the same: the page refuses a non-Admin before
  the form exists. What an ordinary reader meets is the page's own
  `Not authorized. This page is Admin-only.`
- **`{parent} has no code left between 901 and 999, which is the range this office
  adds paths in.`** — needs 99 paths added under one parent. **Unreachable by
  arithmetic rather than by a control**, which is the one entry here of that kind:
  HQ's own numbering under any parent stops at 33, and the block is empty on the live
  base.
- **REACHABLE, and named here so the absence is not read as a claim:** the two
  duplicate refusals. `{name} is already the item name of {path}.` is what a person
  meets by typing a name the catalog holds — the form previews it and the action
  returns it — and `{path} is already in the catalog.` is what they meet by naming a
  level 4 that exists. Both are ordinary states of this screen rather than forged
  ones, and the amber preview above the submit is where a reader sees them first.
- **`{code} is already a category code, so nothing was created.`** — reachable only
  through the window `withKeyLock` cannot close, or a row filed under another branch
  carrying a code in the block. Neither has been observed; the sentence is
  deliberately worded so it does not promise a second attempt succeeds.
- **`Pick a category.`** — `CATEGORY_PICKER_COPY.awaitingParent(0)`, which this
  screen reuses for its level-2 and level-3 controls and never reaches at index 0:
  level 1 always has options, so no control on this screen is ever waiting for a
  parent that does not exist. The sentence belongs to `/prs/new`, where it is
  reachable.

**The counts in `Coverage` below predate this screen** and were not re-derived here:
this section is judged on its own terms, and recounting 86 strings across every
screen is a pass over that section rather than part of an issue that adds one page.

## `/l/[labelCode]` (#460)

**The scan's hop renders nothing, so every string the census gives it is one no
reader meets there.** Its page reads the code and redirects to the asset's page
before anything is drawn. The census counts the layouts above a screen as part of
it, so the hop lists the root layout's title template and the product's name — two
strings a reader reads, each met on another screen and none here. From #460 it also
listed the words the rail imports from `lib/navigation.js`, eleven in all, until #478
took the page out of the assets layout, which it had no use for. None is a refusal, so
`Coverage` below does not move; the hop is listed because a census reader meets its
count.

## Coverage

**86 distinct refusal strings across the twenty-one screens.** It was 87 until #318
deleted `Paid Date is required when marking as Paid.` with the checkbox that made it
possible. Six screens hold none
at all; the rest are declared in eight `actions.js` files and, since #188, one `lib/`
module, and a file's refusals are attributed to every screen that imports one export
from it — which is why `/pos` carries the signing chain's and both delivery detail
screens carry the same ten.

**The counts in this section were not re-derived for #674**, which removed
`app/prs/actions.js` and the overage request's refusals and added the retroactive
request's; the sections above say what moved.

**This file judges the refusals of sixteen screens and names what it did not judge
per screen.** Every unjudged refusal belonged to one of four files before #674:
`app/prs/actions.js`, `app/prs/[prId]/actions.js`, `app/prs/new/actions.js` and
`app/deliveries/[deliveryId]/actions.js` — plus, since #188, the three in
`lib/rollbackReport.js` that the second of those reaches, which are judged. In the
four the gate is a control set —
whose turn it is, which strip offers which row — rather than a `required` attribute
on one input, and tracing it means reading four control sets against
`lib/prSigning.js`'s turn rule and `lib/prWait.js`'s offering rule.

**Read the count, not the absence.** A screen with no entry under it either holds no
refusal — the six named above — or has its unjudged ones counted in its own section.
Nothing here is claimed reachable by omission, and nothing unjudged is claimed
either way.
