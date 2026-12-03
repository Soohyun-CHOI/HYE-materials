# Shared brief — HYE USA Portal

Read this once before any screen brief. It carries what is true across the whole
app: the levels every screen brief tags its facts with, the distinctions the app
has to make visible, the words that are already settled, who reads which screen,
and the five constraints that already exist. Each screen brief then says what
that one screen carries and cites this document's vocabulary rather than
restating it.

Everything here was read out of the code, not remembered. Where a statement
rests on a decision that took an issue to reach, the issue number is given so
the argument can be found.

## The current appearance has no authority

These screens exist and are in use, and nothing about how they look was
designed. Color, spacing, size, weight and placement were each chosen while the
logic around them was being written, one class at a time, by a coding assistant
with no brief and no rule to follow. There is no version of it to preserve and
no intent behind it to recover. What is written down here — what a screen
carries, which distinctions it must make visible, and which words are fixed — is
the whole of what carries over. Everything else is open, and a design that
resembles what is there now has taken a resemblance for a requirement.

**The Equipment & Tools screens and the sign-in steps are the exception: they were
designed, and they match their drawings.** Each follows its Claude Design file —
`Tools - new direction` or `Sign in - new direction`, on the shared frames of
`Invoices - new direction` — and its brief keeps only what the drawing does not
show (`README.md`, #620). What this section says is about the screens no design has
drawn yet.

**Three visual decisions are real, and they are the only three.** The app is
light-only, and modal chrome had a single source — until #456 brought the
design's own frame to the assets axis. Both were decided on their own
terms with the reasoning recorded — #218 and #126 — and both are in
"Constraints that already exist" at the foot of this document with what they
rest on. **The third is the design's own**: the code a tool label prints is set
in Inconsolata, and the label's brief carries it, because the label's width is
measured in that face (#431). Everything in the paragraph above is about the
choices nobody made; it is not a claim that no decision was ever taken.

**The repository is deliberately not connected to the design tool.** Connecting
it would align the work to the existing styles, which is what that feature is
for and exactly the wrong outcome here: it would make a coding assistant's
unconsidered defaults into the thing a design has to justify departing from. So
the brief travels and the code does not, and this document has to say so itself
— otherwise a reader either wonders why they are drawing from nothing or
imagines an app that was never designed.

## What the design is free to change

All of it, except the four things in the next section. Every color, every
spacing value, every type size and weight, every border, radius and shadow,
every column width, the shape of a chip, the shape of a card, where a thing
sits on the page, and whether a page is one column or two.

What is amber today may be green; what has no shadow today may have one; what is
a colored pill today may be a rule, an underline or a dot. Issue #462 names the
values once, beginning with the ones the asset screens read; #258 opened the
names and the primitives built on them to every screen, and each screen above
the asset screens comes onto them as its design is drawn, from the design
rather than from what the screen does today.

Two consequences worth stating plainly, because they are the ones a reader of
this document is most likely to doubt. The colors named in this file — the
green, the amber, the red, the gray — appear only to say which facts currently
share an appearance and which are deliberately kept apart. Substitute freely, as
long as the distinctions in "What the app must make visible" survive the
substitution. And the current column widths are hand-counted rem values in a
`colgroup`; #179 and #235 both had to reason about them at the pixel, and each
list's design takes them away. They are not a layout to preserve.

## What the design must not change

1. **The distinctions** in "What the app must make visible". How they are
   rendered is open; that two things read as different is not.
2. **The locked words**. Each one cost an argument, and the argument is not
   recoverable from the word.
3. **What is conditional stays conditional.** A screen brief's
   "What it carries only sometimes" is a list of things that are absent in the
   normal case. Reserving space for one, or drawing it as always present, is the
   most likely way to get a screen wrong.

   **No brief says how often a state occurs, because nobody can yet know.** The
   app is not deployed and every record in the base is dummy data, so a
   frequency taken from it would be a false statement about real work. A
   conditional list says what is *possible*, never what is *frequent*, and its
   order is the order a reader meets things on the screen rather than a ranking.
   Where a design needs to know which state is the common one, that is a
   question to ask rather than to infer from this document.
4. **Color never carries a meaning by itself** — see "Constraints that already
   exist".
5. **One fact reads one way across the four document lists.** `/prs`, `/pos`,
   `/invoices` and `/deliveries` list the four kinds of document, and where they
   carry the same fact they must carry it identically. `Job` is the worked case
   (#314): three of them said it three ways — two folded a second field into the
   job's cell under a two-word heading, one headed `Job`, and the invoice list
   carried neither — and a reader holding the
   four briefs side by side is the only person who could see that, which is why it
   went unnoticed for six milestones. All four head `Job` and carry a job code, at
   the same 5.75rem where a width is declared. Position and styling are open like
   everything else; **the word and what is under it are not.**
6. **The arrival is the confirmation.** A create action lands on the document it
   made and an edit action lands on the one it changed, and that arrival is the
   whole of what the app says about the act. **No screen says it a second time**
   — no banner, no toast, no line under the heading (#321). Five screens carried
   one and it said what the page already said, while the parameter behind it
   outlived the sentence: a reload repeated it and a copied link showed a
   stranger a confirmation for something they had not done.

   **The four exceptions are the places the arrival answers nothing**, and they
   are exceptions to the placement rather than to the rule. `/invoices/new`
   records a direct purchase and comes back to an empty form, because the
   request it raises belongs to the site; the three admin create forms have no
   detail screen to land on at all. Each still says what it wrote, and each
   brief describes its own line.

   **A registration was a fifth, and it joined the rule rather than finding a
   better exception (#449).** The registration — the page `/tools/new` until
   #456, a dialog over the page that opens it since — writes as many assets
   as were bought, so it has no one document to land on — and it lands on their CATEGORY, the
   screen that lists them, with every one it wrote selected. The selection is
   what it says about the act: it names each id, survives a reload, and is one
   press from their labels. The form stated its own account of the ids until
   then, which a reload lost along with the only control that printed them.
   **Two facts ride beside that selection and neither is a confirmation** —
   that fewer were written than asked for, which offers to write the rest or be
   done, and which of those written have no recorded registration. They are what
   the arrival cannot show — the shape the invoice screen used, until #640, to say how
   a delivery was matched to it (#231) — and the category page's own brief carries both
   and what a reload does to them.

   A redesign that adds a success state to a document screen is undoing this,
   which is why it is here rather than in one brief.
7. **Every stored moment is in the reader's own zone, and no screen names a
   zone.** A time the reader does not have to convert needs no label, which is
   why none of them carries one; a label would be the app explaining a
   conversion nobody has to make. **The times on every screen are therefore the
   reader's own clock**, and a design that adds `UTC`, an offset or a zone
   abbreviation beside one is describing something that is no longer true.

   **They appear a moment after the page does, and that is structural rather
   than a loading style.** Only the browser knows the reader's zone, so a time
   is blank until the page is interactive while the sentence or the row around
   it is already there. A design may not reserve a placeholder that reads as a
   value, and may not assume a row's facts all arrive together.

   **The one exception has no reader to ask**: the purchase order document a
   vendor receives states the company's own zone and names it, because a printed
   page cannot be asked where it is being read. That is the rule's other half
   rather than a break in it — a time in a zone the reader did not choose must
   say which zone it is.

   **And every screen writes one the design's way since #463**: `09/14/2026` —
   the month and the day in two figures, the slashes dimmed — and the time after
   it with no comma, `4:31 PM`, in that order whatever language the reader's
   browser is set to. A moment inside a sentence takes the same figures with
   plain slashes. The order document takes the two-figure month and day too, with
   its zone named. A calendar date a person typed — an invoice's due date, a
   delivery's received date — is the stored string and not a moment, and keeps
   its own form until the screen that shows it is drawn.

## The four levels

Every screen brief tags what it carries with one of four levels. They say what
a fact is *for*, never how large or how bold it should be, which is what lets
them survive a redesign. A level is not a position on the page and not a type
scale; two facts at the same level need not look alike.

**identity** — which record this is. A reader arriving from a list has to be
able to confirm they landed on the right one before reading anything else. On
the four document detail screens the identity is the document ID and the app
currently makes it the page heading.

**verdict** — the answer to the question the screen exists to answer. It is
what the reader came for, and on most screens there is exactly one. A verdict is
often a single word from a closed set.

**evidence** — the figures and rows the verdict rests on. Read when the verdict
is not what the reader expected, and skipped entirely when it is. Most of the
bulk of a detail screen is evidence.

**action** — what can be done here. Buttons, forms, links that change something.

A screen with no verdict is a real shape rather than an oversight: a create form
answers no question about existing data, so its brief tags nothing as verdict.

## What the app must make visible

### Status tones — six names in three groups

`lib/deliveryStatus.js` is the one place in the app where a distinction is
stated apart from its rendering. Every status value it produces carries a `tone`,
which is a semantic name rather than a color, so that two screens cannot drift
into two palettes for one fact. Six names exist — seven until #278. **They are
not one set of six, and treating them as one is the mistake this section exists
to prevent.**

**Group 1 — chip tones.** A closed set of states, each currently a background
plus a text color. A reader learns them once and recognizes them thereafter, the
way an Airtable single select works.

| Tone | What it means | Currently |
|---|---|---|
| `complete` | Nothing is outstanding on this axis. | green |
| `partial` | Some of it is outstanding. A stage, on the way somewhere. | amber |
| `none` | Not begun. No judgment implied. | gray |

**No chip tone is an error since #640.** `variance` stood here, red, for the
`Delivery variance` chip — an invoice against the one delivery it named — and went with
that chip: compared cumulatively, less delivered than invoiced is a wait. If an error
chip comes back it needs its own color, away from `partial`'s amber, for #232's reason:
one color saying a stage on one list and an error on another is the single thing this
vocabulary exists to prevent.

**Group 2 — the detail tone.** One name, for a line of text rather than a chip. It is
deliberately not a chip tone: reusing one would make a single word mean a chip on one
screen and a text color on another.

| Tone | What it means | Currently |
|---|---|---|
| `waiting` | A row of the invoice detail's delivery table whose quantity has not all been delivered yet. | amber text |

**This group has been three things.** `exception` (#241) was a shortfall against the
one delivery an invoice named, a discrepancy to act on; `unjudged` (until #278) was
gray text for an invoice item with nothing behind it. #640 replaced both with
`waiting`, because under the three-way match a shortfall is material still to come. A
row answered in full carries no tone at all.

**Group 3 — `absent`, which is not a chip at all.** It means the comparison was
never made, and it renders as plain text with no color. Making it a chip would
put "we did not measure" into the same set as three values that are
measurements. Its text is an em dash, and the em dash is the copy — see the
locked words. **Since #278 it reaches only the two ORDER axes**: the delivery
axis's dash went with the state behind it, and the invoice axis lost its own in
#210, so neither document axis has one.

**Which tones can meet on one screen.** `complete`, `partial`, `none` and
`absent` appear together anywhere a list column carries a status, and
`/pos/[poId]` puts two such chips on one row since #235 — the delivery axis and
the invoicing axis, deliberately sharing one palette so a reader crossing
between them does not learn a second. `waiting` reaches only the invoice detail,
where it appears alongside chip tones on the same page. What never
happens is two *different* chip vocabularies for one predicate on one screen;
`STATUS_COPY.column.po` records that the two sets sharing three words never meet.

**Which grade demands a person.** No tone, since #640: `partial`, `none` and
`waiting` are waits, not problems. What demands a person is the variance badges and
the totals box (`⚠ Price variance`, `⚠ Quantity variance`, `⚠ Totals differ`), which
say what to do beside them. This is the distinction most worth keeping legible under a
new palette: a redesign in which "waiting" and "wrong" are equally loud loses the only
signal the app has for "stop". **One an Admin has accepted demands nobody**: it reads
`· Accepted` after its word, in green, with who accepted it and why on the invoice's own
page, and drawing it as loud as an open one would put "stop" on a decision already made.

### Distinctions that are not tones

The entries below, each of which the app currently makes visible by wording or
placement rather than by color. A design that collapses any of them produces a
screen that lies.

**This said `Five more` and there were eight before this issue added two**, which
is `backlog.md`'s rule about a figure being the first thing here to go stale,
happening in a document rather than in an entry: nothing kept the number current
while the list grew under it. Where a count is not the claim, name what to count —
so it names the list.

**A refusal slot is not a thing every form has, and #185 is what decides.** A
Server Action's refusal comes back as a value the form renders, or it throws and
reaches nothing this app owns — and which one depends on how the call site binds
the action, not on how important the refusal is. So `/admin/categories/new` has a
red box above its fields and `/admin/jobs/new` and `/admin/vendors/new` have
nowhere at all to put a sentence; their briefs say so and say why. **Where a slot
exists, draw it once**: every refusal that screen can produce arrives in the same
one. **Where none exists, do not invent one** — nothing can fill it, and the fix
would be the binding rather than the design.

**A file opens over the screen that named it (#331).** Six surfaces link an
uploaded file — a request's quotations, an order's PDF, an invoice's file, a
delivery's packing list photo on both of its screens, and the direct-purchase strip
above the request list. All six open the same viewer over the page they were on,
titled `{what it is} · {filename}`, with the document shown in it and a control
that saves it. **Since #433 the app draws the document itself** rather than
handing a PDF to the reader's browser, so what the viewer looks like is this app's
in every browser: a PDF is shown a page at a time, stepped by `‹` and `›` either
side of `Page 2 of 3` in the viewer's own header, and a zoom sits beside them for a
PDF and a picture alike. A one-page file gets the zoom and no paging. Two things
follow for a design. **The file is never a way out of the
app**: it used to be a link to the storage provider, which landed the reader in a
tab naming neither the document it belongs to nor a way back, and the page behind
the viewer is now what answers both. **And showing it and saving it are two acts**,
so a design may not merge them: what a click did used to depend on the reader's
browser, and one of the two controls is now each. The one exception is a file
picked in the current session and not yet saved, on `/prs/new`, `/invoices/new` and
Edit and continue — there is no record to open, so those keep a plain link out, and
`/prs/new`'s brief says how the two read differently side by side.

**Since #422 one of those three also draws the file where it stands**, and the two
facts do not contradict each other. `/invoices/new` shows the attached invoice
beside the form at a wide enough viewport, because every field on that form is
copied off that document; the link stays what it was, and the drawing is not a
viewer — no title, no download, nothing to close, since nothing was opened. It
has controls of its own instead, in a row under the file: every page scrolls one
under the next, the page in view is named, and the zoom, `Fit width` and `Rotate`
work on a picture as on a PDF. What carries over is the rendering itself, which is
one component for every file this app shows. A design may put a document beside a form elsewhere on the same terms;
what it may not do is make a second thing that looks like the viewer.

**And on that screen the place the file is drawn is also the place it is
attached** — a box that says to drop a file on it or click it, standing empty at
the document's exact size until there is one. So a file surface in this app can be
a control as well as a picture, and where it is both, the empty state belongs to
the control: it is drawn from the first paint rather than appearing with the file.
The file control itself stays the browser's own, under the box, because
something has to replace the document from the keyboard once it is there. A file
dropped on the drawn document replaces it too since #433 — before, a frame held the
PDF and took the drop itself.

**And a file link does not go stale, which removes a caution a design might
otherwise have drawn.** The viewer asks this app for the file and this app re-reads
the record on every request, so a page held open overnight, a bookmark and a link
sent to somebody else all still work. Before #331 they did not: the link carried a
fixed expiry stamped when the page rendered — observed dying at the wall-clock
instant its own address named, two and a half hours after a render — and ended at a
blank page outside the app reading `This URL has expired.` Nothing on any screen
needs to warn about that any more, and nothing should.

**Frozen against live.** `PO Items` is a snapshot taken when the purchase order
was generated and never recomputed; `PR Items` and `Invoice Items` carry live
formulas. A purchase order showing a stale price is correct — that is the price
that was agreed. The two must not read as the same kind of number.

**This document's figure against the ordered item's total.** The invoice detail
carried both, under `Billed` for the ordered item's total across every invoice
and `This bill:` for this document's own share. **Neither word is on a screen
any more** — #232 scoped the figure to the invoice being read and deleted the
caption that existed only to say it was not, and #241 folded the entries — so
this paragraph is corrected rather than restated (#181, in #274). The
DISTINCTION survives and is what a redesign inherits: `/invoices/[invoiceId]`
speaks for one document and `/pos/[poId]` for the order across every invoice on
it, so a figure moved between those two pages changes meaning. Anywhere both
scopes appear on one screen, which one a figure belongs to has to be
recoverable without counting.

**The three-way match, in three names and a wait.** `⚠ Price variance` is an item
whose unit price differs from its order's, `⚠ Quantity variance` an ordered item
invoiced past what it ordered, across every invoice, and `⚠ Totals differ` one
document's Invoice Total not matching its own Calculated Total — `Totals agree` when
it does, said only on the form where both are typed. Different facts with different
remedies, all of which can be on one invoice at once; each variance's qualifier is
what tells it from the others, so no two may share one. **Delivery is not a variance
(#640):** invoices and deliveries meet only through the ordered items both name, what
has been delivered on an ordered item answers its invoices oldest first in entry
order, and an invoice not yet answered in full is `Awaiting delivery`. `Delivery
variance` — an invoice against the one delivery it named — went with that link.

**Nothing against zero.** An em dash means no comparison was possible; a `0`
means a comparison was made and came to zero. They are different facts and the
app already spells them differently.

**What a request IS, against how far it has got.** A request carries a mark
saying which of three kinds it is — nothing at all for an ordinary one,
`Overage` for one covering material that arrived beyond an order, and
`Direct purchase` for one covering material a site bought with no order behind
it (#272). It appears beside the id on the request list and on the request's own
page. **It is not a status and must not be rendered as one:** the tones above are
one closed vocabulary for how far something has got on an axis, and reusing one
here would make a single word mean a stage on one screen and a classification on
another — the reason `exception` is not a chip tone either. The silence on an
ordinary request is the answer rather than a gap: the derivation runs on every
row, and a word on all of them would make the exceptional ones invisible. The
two words are one set and share a grammar for #235's reason; a redesign may give
them any treatment except the status palette.

**The signing chain's four step states.** A fourth vocabulary, on the purchase
request detail only, and not one of the tones above: `done`, `current`, `paused`
— a signer who was passed and then pushed back by a correction — and `not reached
yet`. It is worth stating here because two of the four are currently told apart
**without color at all**: `paused` and `not reached yet` share one fill and one
text color and differ only by a dashed border, on the reasoning that a signer who
is not currently actionable reads the same as one not yet reached, with the dashed
border marking "already touched once". The words for all four exist only in each
step's accessible name. A redesign is free to re-render this, but it inherits the
requirement that four states stay four and that the pair sharing a color keeps
some other difference.

## Locked words

Every string below is on a screen today and was argued to its current form. A
redesign may change where it sits, its type and its color. It may not reword it,
and it may not use one of these words for a second meaning elsewhere.

Three tiers, and the tier matters because it says how much protection a word
has. **Tier 1** words live in an exported constant in `lib/` and are pinned by
`scripts/tests/offline/screen-briefs.mjs`, so a change to one fails CI. **Tier
2** words live in a constant that no offline check can load, because its module
reaches `lib/airtable/` — they are checked only as "this literal still appears
somewhere under `app/`". **Tier 3** words are written straight into JSX; the
same weak check is all they get. #227's vocabulary sweep DID reach tier 3 — the
invoice edit form's standing sentence said `Edit line values … add/remove lines`
about invoice items and now says `item` — but it reached it by reading the files,
not by a check: `offline/line-vocabulary.mjs` bars a barred word inside a
`*_COPY` constant and cannot see a sentence written into JSX. So a tier-3 word is
protected against DELETION and not against REWORDING, which is the gap that
paragraph exists to name.

### The status vocabulary (tier 1, `lib/deliveryStatus.js`)

Five axes. Within an axis the words are a closed set; across axes the same word
is deliberately the same word, because the predicate is the same and only the
denominator differs — the row supplies that, never the chip. **An invoice's
complete state is `Matched` and an order's is `Delivered`**, because they are
not one predicate: everything the invoice charges has been delivered through its
ordered items, the order has had what it asked for delivered.

| Axis | Words |
|---|---|
| An invoice against its ordered items' deliveries | `Matched`, `Awaiting delivery` |
| A delivery against its invoices | `Invoiced`, `Partly invoiced`, `Awaiting invoice`, `—` |
| An order against its deliveries | `Delivered`, `Partly delivered`, `Awaiting delivery`, `—` |
| An order against its invoices | `Invoiced`, `Partly invoiced`, `Awaiting invoice`, `—` |
| An order against its invoices' payment | `Paid`, `Partly paid`, `Not paid`, `—` |

`partly`, never `partially`. One stem across a set: `Invoiced` / `Partly
invoiced` / `Awaiting invoice`, never `Billed` / `Partly billed` alongside them.
`Delivered` and `delivery`, never `arrived` or `arrival` — #166 swept that and
the sweep is the reason the words agree at all.

**The fifth axis breaks the third-value pattern on purpose.** The others end
`Awaiting delivery` / `Awaiting invoice`, so the parallel would be `Awaiting
payment` — and it is not taken, because the app already had TWO words for an unpaid
invoice (`Unpaid` on the invoice list, `Not paid` on the order detail's badge) and a
third would be a third name for one fact. They converged on `Not paid`, which is the
participle `Paid` negated rather than a second lexeme, and it is now the word at all
three places. Each other axis coined the only word its axis had; this one was
choosing among words that existed.

**One mark composes with a chip rather than joining a set: `⚠ Overdue`**, on the
payment axis, when an invoice charging the order is past its due date and still
unpaid. It is not a fifth value because an order can be `Partly paid` AND overdue at
once, and a closed set would have to throw one of the two away.

**It reads at two scopes and only the invoice's carries a figure (#316).** At ORDER
scope — the order list's payment cell, the order detail's `Invoices` heading — it is
`⚠ Overdue` and nothing else: the mark is about a SET of invoices, and an order with
two late ones has no rule for which number to print. At INVOICE scope — the invoice
list's `Status` cell, and as a sentence in the invoice detail's `Payment` section — the
figure has one candidate, so the cell reads `⚠ Overdue · 10d` and the sentence reads
`⚠ Overdue — this invoice is 10 days past its due date.` **All three open with the same
two words.** Never a date at either scope: the date is in the `Due Date` column beside
the mark, which is what the mark is a reading of.

**Two states are not lateness and must not be drawn as a lesser one.** An invoice due
today is not late — the boundary day belongs to the side that still has time, the same
direction the sign-in link's expiry takes — and an invoice with no due date is not
late, there being nothing to have passed. Both are ordinary: the field is optional on
both invoice write paths.

**The word for what an invoice does, in two forms and no third (#274).** As a
participle or a quantity it is `invoiced`, which is what the base already says
(`Invoiced Qty`, `Uninvoiced Items`) and what every chip above says. As a
transitive verb — an invoice doing something to an order, an ordered item or an
item — it is `charges`, which is what `No invoice charges this order yet.`
already said. Never `billed`, and never `invoices` as a verb: an invoice
invoicing something reads as a plural noun and was tried.

The sentences that go with them, all tier 1:

- `No delivery has been recorded for this invoice's items yet.`
- the delivery table's heads, `Ordered`, `Delivered to date`, `Invoiced to date` and
  `This invoice`, and its last cell, `N of N EA delivered`
- `Longest wait first. No invoice yet covers what these deliveries brought.`
- `Longest wait first. Not everything these invoices charge for has been delivered.`,
  with the strip's two row words `nothing delivered yet` and `partly delivered`
- beside `Awaiting delivery`, the wait as `Nd`, counted from the `Issue Date`

`to date` is what tells the ordered item's totals from this invoice's own figure
(#232's scope confusion, kept away by words). The three verdict sentences that stood
here compared an invoice with the one delivery it named and went with that link
(#640).

### Variance (tier 1, `lib/variance.js`)

`⚠ Price variance` — one item's unit price against its order's.
`⚠ Quantity variance` — what every invoice has charged against an ordered item,
against what it ordered.
`⚠ Totals differ` / `Totals agree` — a document's Invoice Total against its own
Calculated Total.
A fourth, `Delivery variance`, was the delivery axis's until #640. They are pinned by
`offline/variance-copy.mjs` as well: one noun and a qualifier each for the two
variances, one subject with two verbs for the totals, and `Delivery variance` barred.

The badge has a third string behind it, the invoice-level prompt, and this
document named it as locked without quoting it until #303:
`⚠ An item on this invoice differs from what its order agreed — check it against
the order, or take it up with the vendor, before this invoice is paid.` The two
refusals that hold the whole-number premise are the same constant's neighbours and
are quoted on `invoices-new.md` and `invoices-invoiceId-edit.md`.

### The order's documents (tier 1, `lib/poDocuments.js`)

Headings `Invoices` and `Deliveries`. Empty states `No invoice charges this
order yet.` and `Nothing has been delivered against this order yet.` Badges
`✓ Paid`, `Not paid`, `Over-delivered`. **`✓ Paid` is a whole string and not a
template** — it carried the payment date until #309, which made a badge mark the fact
and left the date to the sentence on the invoice's own page.

### The document lists' filter bar (tier 1, `lib/listFilters.js`)

One component on `/prs`, `/pos`, `/deliveries` and `/invoices` (#324), with four
control kinds and nothing else. Which axes a list carries is settled per list and
every difference between them is chosen; the words are shared.

- The search box, first and on all four lists (#325). One string serves as its
  label and its placeholder: `Search by PR ID, vendor or job`, `Search by PO ID,
  vendor or job`, `Search by Delivery ID, vendor or job`, and on `/invoices`
  `Search invoice, PO or delivery ID` (#649), which finds an invoice by the orders
  and deliveries it concerns and by the vendor's own number, unnamed, and leaves the
  vendor and the job to the pickers. It is drawn even when the pickers beside it are
  not, because it has no options to be missing and it reaches a name no dropdown on
  the screen offers.
- The pickers: `Jobs: All jobs`, `Vendors: All vendors`, and on `/prs` alone
  `Requesters: All requesters`; `N selected` when something is picked,
  `Search jobs…` / `Search vendors…` / `Search requesters…` inside,
  `Clear jobs` / `Clear vendors` / `Clear requesters` beside the search, and
  `No matching jobs.` / `No matching vendors.` / `No matching requesters.` when
  the search finds none. Every one of these is BUILT from the axis's noun, so the
  requester picker coined no strings by hand.
- The selects: a label and a colon, then `All` as the first option — `Status:` on
  three lists and `Kind:` on one.
- The toggles: `Requested by me` on `/prs` and `/pos`, `Recorded by me` on
  `/deliveries` and `/invoices`, `Over-delivered` on `/deliveries`. The
  reader's-own toggle is on all four lists since #382 — two words for two
  fields, and which word a list says follows the field it narrows by.
- When anything is active: `N of M` and `Clear all filters`, together.
- A link asking for something this reader's list cannot show — a job, vendor or
  requester none of their rows carries, or a page past the end — opens on what the
  list can show, and the address is rewritten to it, so a link copied from the
  screen says what the screen shows.

Twelve empty-state sentences, three per list, in the same module so they stay
comparable:

- `No purchase requests yet. Raise one and it appears here once it is submitted.`
- `No purchase requests to show. You see a request you raised, one on a job you are assigned to, or one you are asked to sign.`
- `No purchase requests match these filters.`
- `No purchase orders yet. One is generated automatically when a purchase request is fully approved.`
- `No purchase orders to show. You see a purchase order when you can see the request behind it.`
- `No purchase orders match these filters.`
- `No deliveries recorded yet. Record one as material is delivered.`
- `No deliveries to show. You see a delivery when it is on a job you are assigned to. An Admin can add you to a job in Airtable.`
- `No deliveries match these filters.`
- `No invoices yet.`
- `No invoices to show. You see an invoice when it charges a purchase order you raised or one on a job you are assigned to.`
- `No invoices match these filters.`

**The third of those three gains the typed term when there is one (#325), and
there is still no fourth state.** A search is a filter, so what changes is the
sentence rather than the judgment behind it — and it names the term because a
typed one is the only narrowing whose content the reader can get wrong. Three
shapes, from one noun per list:

- `No invoices match these filters.`
- `No invoices match “ABC-1029”.`
- `No invoices match “ABC-1029” and these filters.`

A reader who has narrowed twice is told so, because neither half alone would be
true. There is no second sentence explaining the miss the way `/prices` has
one: here the two candidates are a typo and a document nobody has entered, and
nothing on the base tells them apart.

**The bar is drawn only when the reader has at least one row before filtering.**
An empty scope gets the empty-state sentence alone; a filter that empties the list
keeps the bar, because that is the moment the clear control is what the reader
needs.

**A closed set a list renders is a filter when the document or its own item rows
hold the value, and a strip's subject when the values lie along a wait whose end
is the good one.** That is what decides, for a designer as much as for the code,
why the three chips on `/pos` have no controls while its `Status` does, and why
`Over-delivered` on `/deliveries` does while the `Invoiced` chip beside it does
not. A wait is recognizable by having degrees — `Awaiting X` → `Partly X` → `X`.

### Purchase orders (tier 1, `lib/poListView.js`, `lib/poUnsigned.js`)

- Its three empty states are in the section above, with the other three lists' nine.
- `N approved requests have no purchase order`, with two voices under it:
  `Generation failed when the request was approved. Generate the order here.`
  for the office and `… Ask the office to generate it.` for everyone else (#176).
- `unsigned`, lowercase, as a suffix inside a dropdown option label (#198).

### Deliveries (tier 1)

`lib/deliveryAllocation.js` carries the over-delivery banner (`Over-delivered —
N EA delivered beyond what {order} ordered.`), its unattributable twin, the
`(N over)` table mark, and the refusal `Nothing on this job orders this item
from this vendor, so there is no order to record it against.`

`lib/deliveryInvoicePairing.js` carried the pairing's words — the edit page's rule
and refusals and the seven pairing sentences — until #640 removed the pairing.
`lib/overage.js` carries the overage request's preview, its eight
refusals, its five short strip reasons (`no invoice yet`, `invoice and delivery
disagree`, `spans two invoices`, `invoices differ on price`, `invoice has no
file`) and seven banners. **A sixth read `no ordered item` and went in #278**,
with the state it named: a delivery row whose order link was emptied by hand.
Such a row is refused silently now and the strip does not list it. **Three of those reasons are
#265's and this list named the three it replaced** — corrected in #274, which
was sweeping the word one of them carried.

### Sign-in (tier 1, `lib/authTokenState.js`, `lib/productName.js`)

`HYE USA Portal` is the product name and lives in exactly one module; the
company's legal name is a different constant and belongs on the purchase order
PDF, not on a screen. The sign-in steps carry it as their wordmark and the email
as its subject.

**The words are the Sign in file's, and this section no longer lists them.** They
live in `CONFIRM_COPY`, `CODE_COPY`, `SIGN_IN_COPY`, `USER_NAME_COPY`,
`USER_JOBS_COPY` and `COMPANY_EMAIL_COPY`, and the four sign-in briefs name each
case by its key (#620). What stays locked is the shape the words carry: a missing
token and an unknown one say the same thing, deliberately, and a ceiling's refusal
reads the same for every address. The figures come from the constants that decide
them.

### Uploaded files (tier 1, `lib/fileLinks.js`)

What the viewer calls each of the five files it can show, over the filename:
`Quotation` / `Purchase order PDF` / `Invoice file` / `Packing list photo`, and
`Invoice file` again for the document on a direct-purchase row — the same words
the screens carrying those files already used. Its controls are `Download` and
`Close`, and since #433 the paging and the zoom: `Previous page` and `Next page`
either side of `Page 1 of 3`, and `Zoom out` and `Zoom in` either side of a
percentage of the file's fitted width. The pane on `/invoices/new` adds
`Fit width` and `Rotate`.

Three sentences stand in for the file when it cannot be shown. For a type the
viewer will not draw: `This file cannot be shown here` — then
`download it to open it.` For a picture or a PDF that will not open:
`This file could not be loaded.` And for a PDF that asks for a password:
`This file is protected by a password and cannot be shown here.` While a PDF
opens: `Opening the file…`.

**All three are states now, and a design may draw them as states.** Until #433 a
PDF was handed to the browser inside a frame, and nothing could tell whether it
rendered — so a standing sentence sat under every document and a design was told it
was not a state. The app draws the pages itself now and sees a document fail, so
that sentence is gone. The control that saves the file stays beside every state
anyway, because showing and saving are two acts.

**Two of the labels are pinned and four strings are not, which is a fact about the
matcher rather than about their standing.** `Purchase order PDF` and
`Packing list photo` are distinctive enough that a pin fails on a rewording;
`Quotation`, `Invoice file`, `Download` and `Close` are words this app uses in
other constants, so a pin on one would go on passing after the viewer stopped
saying it — the reason `Paid` is not pinned either.

### Items (tier 1, `lib/prItemMerge.js`, `lib/invoiceSpread.js`)

`N items repeat an item above them — each will be saved into that item, with the
quantities added.` (#170), and the sentences under an invoice's item about its split by
PO, the same on both invoice forms: a quantity past what its orders have uninvoiced
(`INVOICE_SPREAD_COPY.over`, #660), an order a split puts past it (`orderOver`), a split
set by hand not adding up to the quantity (`splitMismatch`) and one a change of POs
discarded (`recalculated`) (#665).

### Withdrawal and deletion (tier 2)

`lib/poWithdraw.js` and `lib/deliveryDelete.js` cannot be loaded by an offline
check because both reach `lib/airtable/`. Their words are the two withdrawal
voices (`Withdrawn — the requester ended the plan to order before this PO was
signed. It can't be signed or invoiced.` and the signed variant) and the three
deletion voices, which differ by whether the delivery's ordered items are
uninvoiced, invoiced, or on a paid invoice. All three end `This cannot be
undone.` **All three reach whoever may delete (#309)** — the third used to be
withheld from a site recorder, which is the one place payment was disclosed inside a
modal.

The three deletion bodies are the app's clearest example of copy doing work a
visual cannot: they are not warnings but accurate accounts of what becomes
inconsistent, because deletion here is the only correction mechanism there is
and a recorder fixing a typo is doing the expected thing. Whatever a confirmation
dialog becomes, that voice is the point of it.

### Screen headings (tier 3)

`Purchase Requests`, `Purchase Orders`, `Invoices`, `Deliveries`, `Material
prices`, `New Purchase Request`, `New Invoice`, `Record a delivery`, `New Job`,
`New Vendor`, `Check your email`, `Delivery not found`, and
`Edit {document ID}`. The four document detail screens have no heading word at
all — their heading is the document ID.

### A glyph inside a locked string

Five strings carry a glyph as part of the string rather than as a rendered
decoration: `⚠ Price variance`, `⚠ Quantity variance`, `⚠ Totals differ`, `✓ Paid`,
and the em dash
that is `absent`'s entire text. Replacing one with an icon is a change to a
locked word, not a change to its presentation, and the em dash in particular is
a *value* — the thing the cell says — rather than a placeholder for a missing
one. Any icon has to be added beside these, or the constant has to change and
this document with it.

### Two places the app disagrees with itself

Recorded rather than resolved, because settling either is a copy decision and
this document only writes down what is there.

The purchase order list's own heading is `Purchase Orders` and the rail's
section for it says `Purchase orders`, the design's word (#460), as the root
screen's link did until #542 removed that screen. One screen, two casings.
Every other list heading is `Title Case` except `Material prices`, which is
sentence case. The request list's heading disagrees with its section,
`Purchase requests`, too.

`WITHDRAW_COPY` uses contractions (`hasn't`, `can't`) and `DELETE_COPY` uses
`cannot`, in two modals that a reader can meet in the same week.

## Who reads which screen

Two mechanisms, and the distinction is organizational rather than a trust
ladder. **Role-scoped** means a role reaches the screen at all. **Row-scoped**
means anyone signed in reaches the screen and then sees only the records the
rule admits — and a refusal renders the ordinary not-found text, because
confirming that a record exists outside someone's scope is itself a leak.

Office staff all run as Admin, so gating something to Admin scopes it to the
office. Invoicing is Admin because invoicing is office work.

| Screen | Who |
|---|---|
| `/login`, `/login/confirm` | anyone, signed in or not |
| `/login/name`, `/login/jobs` | a signed-in reader with no name (#381), and then one with no job who is neither Admin nor the President (#554) |
| `/prs`, `/prs/[prId]`, `/pos`, `/pos/[poId]` | row-scoped by `canViewPR` |
| `/invoices`, `/invoices/[invoiceId]` | row-scoped, reaching `canViewPR` through the orders the invoice charges (#211) |
| `/prs/new` | anyone signed in; a request goes on one of the reader's assigned jobs, or on any job for the office and the President (#639) |
| `/deliveries`, `/deliveries/[deliveryId]`, `/deliveries/[deliveryId]/edit`, `/deliveries/new` | anyone signed in, then Job assignment |
| `/prices`, `/prices/[materialId]` | anyone signed in; document identifiers gated per row (#19) |
| `/materials`, `/materials/[jobCode]`, `/materials/[jobCode]/[materialId]` | an Admin on every job, a site manager on their own (#675) |
| `/asset-categories` | anyone signed in, with no Role and no Job gate (#337); the list starts from the reader's jobs, the office's on all of them (#656), and any job's may be chosen by anyone (#509, #593); adding items from it is a site manager's (#506) |
| the registration dialog, over `/asset-categories` and `/asset-categories/[categoryRecordId]` (#456) | a site manager on either page (#506); only one assigned to a job can open it (#338) |
| the labels' dialog, over `/asset-categories/[categoryRecordId]` and `/assets/[assetId]` (#457) | a site manager on either page (#506) |
| `/asset-categories/[categoryRecordId]` | anyone signed in, with no Role and no Job gate (#337); the list starts from the reader's jobs, the office's on all of them (#656), and any job's may be chosen by anyone (#509, #593); selecting and printing labels, and adding items, are a site manager's (#506) |
| `/assets/[assetId]` | anyone signed in, with no Role and no Job gate (#337) — off the reader's jobs included (#509); checking out and in, retiring and printing are a site manager's (#506) |
| `/l/[labelCode]` | anyone, signed in or not — it draws nothing and redirects (#348) |
| `/invoices/new`, `/invoices/[invoiceId]/edit`, `/admin/**` | Admin only |

`canViewPR`, in order, first match wins: a Draft is visible **only** to its
requester, ahead of everything including the office (#143); then
President or Admin; then the requester; then anyone assigned to the PR's Job;
then a signer on the chain; then the recipient of a correction request.

**Two things the design has to accommodate because of this.** A screen can
render *differently* for two readers, not merely show fewer rows.

**NO TABLE IN THIS APP DROPS A COLUMN OF FACTS BY READER, AND THAT IS NOW A FACT RATHER
THAN AN ABSENCE.** This said any column until #506, which took a category page's column of
boxes away from a reader who is not a site manager: the boxes are a control, the selection
a label run is made from, so the column goes with the act it serves and every fact on the
row stays — and the row's last column, the job, takes the room rather than a budget being
re-cut. Two did drop facts. The invoice list's `Status` column — the payment word with the
total variance badge stacked under it — existed only for a President or an Admin, and
the purchase order detail's items table had two column sets. #235 gave that table one
set and #309 opened that column, so those tables' column counts ARE constants now, and
both tables sum their declared widths to exactly the page width on the assumption that
each stays one. **A design that reintroduces a reader-dependent column of facts is
re-cutting a budget in two directions at once, which is what both of those did and what
both of them then had to undo** — the freed width had been handed to a neighbor each
time, so opening the column took it back off that neighbor. The category page's list sums no
budget: its last column takes whatever the others leave.

**What survives is smaller than a column and still real.** A single LINE can be
absent: the invoice list's `New invoice` control is Admin-only, and since #506 every
control on the asset screens that adds an item, prints a label, checks one out or in or
retires one is a site manager's — absent, not disabled, for anybody else, for the same
reason `New invoice` is: it is a role, and a role is not something a reader asks for.
**The other example this named is gone** — the purchase order detail's office-only
`Delivery Address Used` went in #384 with the field it read, which leaves that screen
with no reader-dependent READ at all, only write controls that each match their own
action's gate.

**AND NO SECTION RENDERS TWO WAYS EITHER, SINCE #318.** One did. The invoice detail's
`Payment` was a form for an Admin and the same fact as a sentence for everybody else —
two shapes for one section, and this paragraph named it the shape to copy where a
reader may not act. **What it got right is the half that survives: the fact is not what
varies.** What it got wrong is that the fact and the control for it were ALTERNATIVES,
so nobody saw both and the read followed whatever the control's condition became — and
a later issue adding a sentence to that section had to place it outside the branch to
reach anybody. **The shape to copy is what replaced it: the section reads the same for
every reader, and a reader who may act gets a CONTROL BESIDE the fact.** A control may
be absent; the fact may not, and it may not be drawn twice.

**The same rule covers a control that is present and closed.** That `Payment` control
opens one field where the fact sits, and the fact stays visible while it is open —
hiding it there is the same defect with the reader's own state in place of their
privilege.

And the same screen can be reached by a reader who sees no rows at all, which is
why the empty states are worded three ways rather than one: nothing exists yet,
nothing you can see, nothing matching your filters. Those three are different
sentences on purpose and a single "No results" would lose the distinction that
matters most — whether the reader is looking at an empty base or at their own
scope.

**All four document lists draw that three-way distinction since #324, and only
one of them did before.** The word `yet` is what makes the first sentence false
for a reader whose scope is simply empty, so only the base-empty sentence carries
it — and `/deliveries` was telling a site staffer whose jobs held no delivery that
none had been recorded, on a base with plenty. Twelve sentences, three per list,
in one module so they stay comparable.

## Constraints that already exist

Five, and they are the only design rules the codebase has today. Four are
recorded decisions; the first is this document's own.

**Color never carries a meaning by itself.** Every status must be readable with
color removed. **This is stated as a rule here for the first time** — the
codebase has no accessibility, contrast or color-blindness rule anywhere, and a
search of `app/`, `lib/`, `docs/notes/` and the offline checks finds none. It is
written here because the app already satisfies it structurally and the design
should not be free to undo that by accident. What makes it true today: every
chip is built as a key, a text and a tone together, and the one component that
renders a chip renders its text unconditionally, so a chip cannot exist without
its word; and `absent` renders as text with no color at all.

The principle behind it is already in the code, argued twice in a neighboring
form. `QualifierMarker`'s own documentation says a tooltip "opens on neither
touch nor a keyboard", so the sentence it carries is also its accessible name —
a signal available only on hover is not available. #232 then retired that marker
on the same ground: the chip said `Delivered` and the marker qualified it, so a
reader met the normal word first and had to hover for the one that mattered. It
became a chip value in words. A meaning carried by color alone fails the same
test one step further along, which is why the rule reads the way it does.

**Modal styling had a single source until #456, and has two until each screen's
design draws its dialogs.** `app/components/modalStyles.js` holds the backdrop and
the card, imported at ten sites since #258 put the invoice form's confirmation on
it, and the screens above the assets axis keep it. The assets axis
opens its dialogs in the design's own frame, `app/components/DialogFrame.js` —
the registration first, and every one of them since #458 moved the asset
page's two off the old one. It was the one shape in the app that was already a primitive
rather than a per-page reassembly; any screen may open a dialog in the design's
frame since #258, and each screen's dialogs join it as that screen is drawn.

**BUT THE BEHAVIOR HAS TWO, AND THAT IS AN INCONSISTENCY RATHER THAN A
DISTINCTION.** Anything opening over the page is supposed to close on `Escape`
as well as by its opener and hand focus back to it. **The file viewer (#331)
and the design's frame (#456) do** — the frame is the browser's own modal
dialog, and the asset page's retire dialog (#363) has opened in it since
#458 — and the rest close only by their own controls, so a reader who learns `Escape`
on one meets a dead key on the next. Repairing the others was out of scope for
every issue that got it right, so it is written down here instead of being
discovered: **a design pass over modals should settle this for all of them**,
and the fix is behavioral rather than visual.

**The app is light-only, deliberately.** #218 removed 343 `dark:` variants and
the `prefers-color-scheme` block, and added `color-scheme: light` so the browser
does not decide for the chrome it paints itself — a scrollbar, a `<select>`
popup, a date picker. `scripts/tests/offline/no-dark-mode.mjs` keeps it that
way, and that file's own header says to **delete it** when dark mode returns
rather than widen it or add an exemption. A second appearance is not forbidden;
it is deferred until every screen reads its look by name — #462 declares the
names, #258 opened them to every screen, and each screen above the assets axis
comes onto them as its design is drawn.

**The asset's screen and the two sign-in screens are used at a phone width
as well as at a monitor. Every other screen is used at a monitor**, the rest of
the assets axis among them. An item is added and its labels printed at a desk,
so the category list, the registration dialog, a category's screen and the labels'
dialog do not support a phone's width; an asset is scanned on site, on a
phone, possibly by someone wearing gloves (#336). **`/login` and
`/login/confirm` joined that set in #373**, which is a consequence of the same
scan rather than a second premise: a label followed while signed out lands on
the sign-in screen, so both steps of signing in happen on the phone before the
asset is ever drawn.

**Those two, and the name step after them, are drawn at both widths, and #473 is
where that was settled** — and the job step after the name since #554. Each tools brief says which width it is drawn for; these
are one page in two looks — a centered column at a desk, and the phone's step page
with the action at its foot, riding on the keyboard — because each step is one
field and one button with nothing to fold, so neither width is the other folded
down.

**Both widths does not mean both first, and each tools brief now says which
one it is drawn for (#348).** `/asset-categories`, the registration dialog over it and
`/asset-categories/[categoryRecordId]` are DESKTOP and nothing else: a site has laptops and
monitors too, entering a name and a quantity is typing, and printing the
labels that follow happens at whatever machine the printer is attached to.
`/assets/[assetId]` is PHONE first, because a scan is what arrives
there, and the desktop still has to work for it — the priority says which
width is drawn first and how the other folds out of it. **That
premise was decided rather than drifted into, and this is the constraint with
the most bearing on drawing the screens above the assets axis**: breakpoints, touch targets and a spacing scale drawn
for a monitor and widened for a phone afterwards are decided twice, and drawn
with the phone case beside them are decided once. Both cases are on the table
now, which is why the assets layout landed before the tokens rather than after.

**The two axes also differed in how many places a width lands, and #336 was
why.** Every screen outside the assets axis declared its own container inside its
own page — twenty pages, twenty-four declarations in all — so a width settled
there was an edit per page, where the asset screens held one container in the
layout they shared.

**#258 gathered those containers into one box rather than one width.** Every
screen now stands in the column beside the rail, and a screen the design has not
drawn stands there in one box holding the width its page had, by kind of screen —
a form, a document, a delivery, a list — so a width is one edit again, and the
box goes screen by screen as each is drawn. A drawn screen takes its measure from
the design's names, as the asset screens do. **None of those widths is a layout
to preserve**: they are the old pages' own, moved and not chosen.

**The column holds the rail and nothing of a screen's own** (#460):
a screen's measure, room and type are its own, read from the names the design's
values are declared under. **Every asset screen is drawn the design's way since
#463** — the asset's as 0n's record page at a desk and 1j's app screen on a
phone, the category list and a category's screen as 1a and 1d's lists, each one scroll
with what heads it held at the top as its rows pass under (0i, #519).

**The rail stands beside every screen but the sign-in steps (#460, #258).** The
design drew a rail with every section on it and a breadcrumb above a record; the
asset screens carry both, and the screens above them carry the rail at a desk and
no breadcrumb, which each record screen's design brings. There every "back"
affordance is still a per-page link written by whoever added the page, and at a
phone's width those screens have no navigation of their own. **And while the site uses Equipment & Tools alone, those
screens are closed on the production deployment (#542, #631)**: the rail carries
no section for them and an address on one leads to the Equipment & Tools list,
which is also where `/` and a sign-in with nowhere else to go land. One switch in
`lib/openScreens.js` opens them on every other build; until #542 a root screen of
links was the way in.

## How a screen brief reads

One file per page, named after its route. Each carries two header lines and four
sections, always in this order:

- `Route:` the URL template, and `Who reaches it:` one line from the table above. A
  screen a design file draws carries a `Design:` line between them, naming the
  frames it follows, and its brief is the shorter kind `README.md` describes.
- **What it answers** — the question the reader arrived with.
- **What it always carries** — every fact on the screen, each tagged
  identity / verdict / evidence / action.
- **What it carries only sometimes** — one entry per condition, each stating
  what appears, when, and what stands there the rest of the time. Usually
  nothing does, and that is written out.
- **What must agree elsewhere** — the cross-screen constraints, each naming the
  other screen.

The title of each file is the name a person uses for the screen, not its route,
and it is drawn from the app's own words: a list screen's title is its own
heading verbatim, and a detail screen — whose heading is a document ID — takes
the record word from the list that holds those records. So `Purchase orders`
gives `Purchase order detail`, and no title invents vocabulary the screens do
not already use.
