# New purchase request

Route: `/prs/new`
Who reaches it: anyone signed in. This is the one create screen that is not
office-only, because raising a request is site work.

## What it answers

Nothing — it is a create form, so nothing on it is a verdict about existing data.
What it has to do instead is collect a request that is already settled: the
vendor was chosen and the prices agreed in a conversation outside the app, and the
quotation proving it is in the requester's hand. **The form is transcription, not
decision-making.** A design that shapes it as a wizard for choosing a vendor is
solving a problem that happened before the reader arrived.

It is also the longest form in the app, and the one create form that is not
office-only — so it is filled in wherever the requester is rather than at a desk in
the office. Which devices that means in practice is not something this repository
records.

## What it always carries

**identity.** The heading `New Purchase Request`.

**action — the request's context, two dropdowns.** Job and Vendor, both required.
**Which jobs Job offers depends on the reader.** A requester is offered the jobs they
are assigned to and no others, in one list with no groups. The office and the
President are offered every job, grouped under `My Jobs` and `All Jobs` when they
have assigned jobs, and under just `Jobs` otherwise.

**A request on any other job is refused on save and on submit, whatever sent it**,
with `Select a Job you're assigned to.` in the same red line as every other refusal.
The server judges the request's own job, so a submission that did not come from this
screen is refused in the same words.

**A closed job is offered to nobody (#488)** — one whose `Closed Date` holds a day —
**but for the job the draft opened here already stands on**. That one stays among
the choices, in its own group, **while the form
edits that draft** — not once the reader declines the resume prompt and writes a new
request — and the draft saves and submits on it as on any job. A request naming any other closed job is refused on
save and on submit with `{Job Code} is closed.` in the same red line, judged by the
same rule whatever sent it.

**action — Quotations,** a section with its own heading and the line
`A Vendor can send more than one quotation — add one entry per quotation
received.` Each entry is a file input plus an optional `Vendor Quotation Code`
text field. At least one entry with a file is required; the last remaining entry
cannot be removed. An `Add` control appends another.

**action — Items,** a repeating row: a material picked from the materials catalog,
its unit, quantity, unit price and remark. Each row shows its own computed amount.

**action — the material, which replaced the HQ tree's four levels and the typed
size and maker (#723).** A row reads `Choose material` until one is picked, and
the material's name with `Change` beside it after. Either opens `Choose a
material`, the dialog Equipment & Tools' Add items picks a kind in: a search
labeled `Description, maker or part #` over the catalog's 3,955 rows, a
`Category` chip offering its fourteen categories, and a list of descriptions,
each saying what picking it leads to — `3 sizes`, `2 makers` — where the rows
under it give a choice. Picking one goes on to its `Size`, `Specification`,
`Maker` and `Part #`, in that order, **each asked only where the rows left
give a choice**: a level holding one value takes it without asking, and a
description its words leave one material under is that material as it is picked.
**The catalog is wide and uneven** — 86 of its 352 descriptions are one row each
and the widest holds 130 — so the second step asks nothing for some and several
levels for others.

**read — the material's name, the line a picked row is drawn with.** It is the
catalog's `Material Name` — description, size, specification, maker and part
number in the catalog's order — and the string the request detail and the
purchase order detail print. **Two makers' versions of one item are two materials
and read apart**, since the maker is in the name. The order document alone prints
the parts in columns of their own.

**read — the unit, the material's.** A catalog row says its unit, so picking sets
it and nothing on the row offers another; the field shows it and cannot be typed
in. **A retroactive request's row keeps the unit it was raised with**, the vendor's
on the invoice item it covers, when a material is picked for it.

**action — `Delivery address`, where this request's material goes (#385).** It
sat on the job until now, so a request that had to ship somewhere else could not
say so and the requester was the only person who knew. The control has two
shapes and which one appears depends on the JOB, not on the reader:

- **The job has a default:** two choices.
  `Use this job's default address — {label}`, which NAMES the place rather than
  referring to it, and `A different address`. The first is chosen to begin with.
  The picker below appears only under the second.
- **The job has none:** no choice to make, so the picker is shown with
  `This job has no default address, so pick where this request goes.` above it.
  **This is the ordinary state today** — no job on the base holds a default and
  no screen in this app sets one — so a redesign should treat it as the normal
  case rather than an edge.

The picker offers **every address on the base**, in two groups:
`Addresses on this job` first, then `All addresses`. It is grouped and never
filtered — borrowing a place another job already uses is the case this whole
chain of work started from. A vendor's own address is in the second group and is
deliberately not hidden.

**action — `Shipping Fee (optional)`.** Labeled optional in the field name
itself.

**Three figures on this form are held to the cent, on save as well as on submit
(#308).** A quantity has to be a whole number and a unit price and the Shipping
Fee have to be whole numbers of cents, because they are summed into the total the
vendor reads on the order. The refusals name the figure, one each:
`Every item's quantity has to be a whole number.`, `Every item's unit price has to
be a whole number of cents.`, `Shipping Fee has to be a whole number of cents.`
The first two are the same words the invoice form already says, since it is the
same rule about the same kind of figure.

**The Shipping Fee carries two refusals and they answer different questions.**
`Shipping Fee must be a number.` is about whether a figure was typed at all;
the sentence above is about where it lands. An empty box and `1.005` are two
mistakes.

**Saving a draft is refused on these too, which is one of the two places this
screen's draft is not permissive — the job is the other.** A draft may be
half-finished — no material chosen, no quantity typed, no quotation attached — and
all of that still saves. What it may not hold is a figure that is wrong rather than
absent, or a job the reader may not raise a request on.

**action — Signers,** an ordered list the requester builds. Each signer is a
person plus a confirmation type, `Approval` or `Agreement`, chosen per signer on a
segmented control — two named kinds rather than a sliding toggle, because neither
is the on-state of the other.

**action — `Notes`,** free text.

**action — two final controls, side by side.** `Submit PR` is the filled primary.
`Save as draft` sits beside it as the secondary, and becomes `Save draft` once a
draft exists. Submit is first in the DOM.

## What it carries only sometimes

**When the reader has a saved draft and did not arrive from the draft list:** a
modal asking whether to resume it, before the form is usable.

**When the reader opens a draft from the list instead:** no prompt — the form is
already populated, and the draft's row is marked as being edited.

**When the reader opens the draft list:** a modal listing their saved drafts, each
with a delete control.

**When a draft opened here is on a job the reader is not offered** — written on a job
the office has since taken them off, or before requests were held to a reader's own
jobs: the Job dropdown shows that job, as an option that cannot be chosen. Saving and
submitting are both refused with the sentence
above until the reader picks one of their own jobs, and once they do, the draft's job
leaves the list. A draft is otherwise allowed to be half-finished; a job the reader may
not raise a request on is a wrong answer rather than a missing one, which is the
figures' rule above.

**When every job the reader may use has closed**, a line under the Job dropdown says
why — under the empty choice, or under a draft's own closed job, which is then all it
offers: to a
requester, `Every job you are assigned to is closed, so there is no job to raise a
request on. An Admin can add you to a job in Airtable.`, and to the office and the
President, who may use every job, `Every job is closed, so there is no job to raise a
request on.`

**When a draft has just been saved:** a `Draft saved` modal — **except when the
save was the first half of leaving to create an address**, where the reader is
carried straight on and the modal would interrupt the one act they asked for.

**Under the address picker, always while it is open:** a control reading
`Save draft and add an address`, with
`Your draft is saved first, so you come back to everything you have typed.`
under it. **The label is load-bearing rather than descriptive**: it saves before
it navigates and a failed save does not navigate at all, which is what stops a
requester sent away for an address from losing a half-filled form. A redesign may
move it but must not turn it into a plain link.

**When the draft currently open in the form is deleted:** a notice, and the form
detaches from that record rather than silently re-targeting a new one. **The same
state is reached from a second tab since #440**: a save or a submit naming a draft
that was deleted somewhere else is refused, and the form lets go of it exactly as if
this tab's own list had deleted it — the typed content stays and the next save is a
new request. Either way the draft leaves the drafts list and its count, so the list
never counts a draft the notice beside it says was deleted. The notice has two wordings and the difference is the draft's own
quotation files, which go with it: `The saved draft was deleted. Your changes are
still here and will be saved as a new PR.` when it had none, and `The saved draft was
deleted, and its quotation files with it — attach them again. Everything else is
still here and will be saved as a new PR.` when it had some. The entries themselves
stay, with their `Vendor Quotation Code`, and show the file control again. Until #440
the list's own delete left those files on the entries and the next save was refused.

**When the draft open here was submitted from somewhere else in the meantime** — a
second tab, or this one before the browser went back: saving, submitting and deleting
it from the drafts list are all refused with `This draft has already been submitted.
Open it from the PR list.`, and nothing is written. **The form does not let go of this
draft**, which is the difference from the case above and is deliberate: a save as a new
draft would make a second request for one already in review. The sentence is in the
same red line every other refusal on this form uses.

**When a quotation file is uploading or has failed:** per-entry state on that
entry — a filename, a spinner, or the error. A file is required per entry before
the request can be submitted.

**When a row names no material:** `Choose material` alone, and the request
cannot be submitted — `Choose a material for every item.` A draft saves in this
state on purpose; a draft is allowed to be half-finished.

**When a draft row was saved before #723:** it opens naming no material, under the
amber line `This item was saved before the catalog. Choose its material to
continue.` and the name, size and maker it was saved with, so the person can find
the matching material. Nothing repairs it automatically, and a save keeps those
words until a material is picked.

**When a retroactive request's row covers an invoice item on no PO (#674), or on
an order whose material was made before the catalog:** the same, under `This item
is from the vendor's invoice. Choose its material to continue.` instead, since the
first sentence is false for a row the raise made minutes earlier. A row whose
order names a catalog material opens with it picked.

**While the catalog is loading, and if it does not load:** the dialog's list says
`Loading the catalog…`, then `The catalog didn't load. Close this and try
again.` The catalog is fetched as the first picker on the page opens, once for
every row.

**When a level is still to choose and the reader presses `Choose`:** `Choose a
size` — or `Choose a specification`, `Choose a maker`, `Choose a part #` —
under each level not yet chosen, as Add items says it.

**A quotation already on the draft and one picked in this session read
differently, and that is the only screen in the app where both kinds of file link
appear at once.** An entry hydrated from a saved draft says `Already attached` and
opens the file over this page in the shared viewer, because there is a record to
open. An entry whose file was picked in this session says `Uploaded` and links out
to the uploaded copy in a new tab, because no record exists yet for the viewer to
show. Replacing the file on a hydrated entry moves it to the second reading. The
first said `Uploaded` too until #331, which was false on a resumed draft — nothing
was uploaded in that session.

**When the same draft was saved from another tab after that tab replaced or removed
one of its quotations:** saving or submitting here is refused and nothing is
written — `One of this draft's quotations was changed in another tab. Reopen the
draft and try again.` (#438). This tab is still holding a quotation the draft no
longer has, and saving it used to put the old file back, or an empty one once its
link had expired. Reopening shows the draft as it is now; picking the file again on
that entry is the other way through, since a file picked here is a new upload.

**When a picked file is over the size limit:** the same red line as a failed
upload, but immediately and before anything is sent —
`This file is larger than the upload limit`, then the file's own size against the
limit. It needs no room of its own: it reuses the entry's error line. One limit
covers every upload in the app, so this sentence is word for word what
`/invoices/new`, `/deliveries/new`, `/deliveries/[deliveryId]/edit` and
`/prs/[prId]` show.

**When two or more quotations exist:** an extra `Quotation` column on every item
row, so each item can name which quotation its price came from. With zero or one
there is no choice to make and the column is absent.

**When two item rows are identical:** a gray note above the final controls saying
`N items repeat an item above them — each will be saved into that item, with the
quantities added.` It is a **preview of what saving will do**, not an error and not
a blocker — the merge happens on save either way, and this is the form telling the
reader in advance.

**When a matching request already exists for this job:** a yellow box after
submitting, naming the earlier request's ID, who submitted it and when, and asking
`Submit this one anyway?` with two controls — dismiss, or `Submit anyway`. This is
a confirm-then-resubmit, so the reader's first Submit does not go through. A
generic error resets it, so the next honest resubmission re-runs the check.

**While either action is pending:** the button's own label changes —
`Submitting...`, `Saving draft...` — and Submit is hidden while the duplicate
warning is open, so the reader cannot bypass the question by clicking behind it.

## What must agree elsewhere

**The unit dropdown is the canonical 19-value list** shared by five tables. It is
not free text anywhere in the app and must not become free text here.

**The delivery address is required to SUBMIT and not to save** — every required
field on this form has that shape, and a draft is allowed to be half-finished.
The refusal is `Pick a delivery address.`

**The request stores an address, not a choice.** The two branches are a way of
picking; what the record keeps is one address either way, which is why a resumed
draft opens on whichever branch displays its stored address truthfully rather
than on the one the requester originally used. A redesign may replace the branch
entirely without changing anything stored.

**The address picker and the address screen's own job list are one rule.** Both
ask which addresses a job already uses, and that answer is a union of two links —
a second implementation of it would go wrong silently.

**The merge note's wording is shared with the rule that performs the merge** —
one sentence, authored beside the key that decides what counts as identical.
**The key's first field is the material since #723**, so two rows are the same
item when they picked the same material, and a row naming none merges with
nothing.

**There is no request path for a material the catalog does not have.** The site
asks the office, and adding a material is #724's, so this screen offers no
`can't find it?` control and nothing here builds one.

**The material is the one string a signer and the vendor both read, and both
screens pick it the same way.** Edit and continue carries this picker, not a copy
of it: the dialog, its words and the line it draws are one implementation, so a
change to the control here changes it there. What differs is the rule around it —
that screen lets a row from before #723 through as it was, and this one lets
nothing be submitted without a material.

**The items table is the shape the request detail and the purchase order detail
both show.** A reader picks the material and fills in Qty / Unit Price here, reads
Item / Unit / Qty / Unit Price back on the detail, and sees them frozen on the order.

**`Approval` and `Agreement` are two names for two things**, and the signing
chain on the request detail prints the chosen one in each step's accessible name
and uses it to pick the history's verb — `approved` or `agreed`. Renaming either
breaks a word on two other screens.

**Draft is a status, not a local buffer.** A saved draft is a real request record
with `Status: Draft`, visible **only** to its requester — ahead of every other
visibility clause, including the office. Both Save and Submit re-target that same
record, Submit promoting it rather than creating a second one. A design implying
drafts are unsaved local state would contradict where they actually live.

**A draft can arrive already holding a quotation, its items and its job: a
retroactive request, opened by `Raise retroactive request` on an invoice's page.**
It carries the invoice's vendor and job, the invoice's own file as its quotation,
and one request item per invoice item still waiting, each asking for all that
invoice item charges beyond a PO at the price the vendor charged — its material
already picked when it is on an order and in the catalog, picked here when it is
not. The
signers are what only the requester knows. It lands here through the ordinary
draft-resume path, so this form is what finishes it. A reader who arrives that way
did not fill in what is already there, and the form should not read as though they
did.

**While the form edits a retroactive request:** an amber line above the fields —
`Retroactive request for HYE-INV-261203-01. Its vendor and job are the invoice's, and each item can ask for no more than the invoice charges for it beyond a PO.`
— the Job and Vendor dropdowns showing the invoice's and locked, each item's unit
locked, and under each item the line `Covers HYE-INV-261203-01-01, up to 3 EA`. No
item can be added; one can be lowered, or removed while another remains. The server
takes the vendor and the job from the stored request whatever a submission says,
and refuses an item asking for more than its invoice item charges beyond a PO —
`HYE-INV-261203-01-01 charges 3 EA beyond its PO, so its item can't ask for more.`
— in the same red line as every other refusal. A form let go of the draft writes an
ordinary request.

**A quotation is required, and that is the workflow rather than a validation
choice.** The vendor and the prices were settled before this form opened, and the
quotation is the evidence. The delivery form's packing list photo is not the same
requirement and is optional (#700): a delivery is recorded from material on the
ground, which can come with no packing list.
