# Design copy findings

**Words a screen says that the code and the base no longer say, and what moves
when the design chooses.** One entry per finding. This is not a brief — no screen
is described here, and nothing in it is handed over on its own. It is the list a
design decision needs in order to be one sweep rather than a hunt, and it is in
this directory because this directory is what the design work reads.

Each entry states three things: the strings a reader sees, the identifiers that
mirror them by name, and what the base calls the thing underneath. **The base is
not reverted if the design picks a different word** — a schema name and a screen
word have different owners and different lifetimes, which is the whole reason
`docs/notes/naming.md` keeps a table of the divergences. What an entry buys is
that the sweep is already enumerated.

**SINCE #616 NOTHING HERE IS ABOUT THE TOOLS SCREENS OR SIGNING IN.** Soo sent
Design what the files of 2026-11-05 drew otherwise or not at all, in the words
the app said after #614; the files Design sent back on 2026-11-06, Tools 54 and
Sign in 30, draw every one of those words, and the three states Tools 54 drew
otherwise — a moved item's commitment held, the catalog's dialog standing over
`Only admins can edit the catalog.`, and `Loading…` on the dialog's `Print` —
Soo decided for the files, and the app draws them since #616. Sign in 30 is Sign
in 29 unchanged. The one entry, the purchase request screen's (#333), waits on
no sending, since the files draw no such screen: the app decides it when the
materials screens open again.
**What the files draw nothing of is no entry**: the export file's columns — the
serial number's (#601), and a loan's `On loan` and `Owner job` (#598), the first a
count the files draw on no list since 1a dropped it and the app since #652 — the
sign-in mail's plain-text part, a job change's `Choose a job`, which no screen
can send, and where a deletion lands, a list the app already draws, are the
app's, in `docs/notes/tools.md` and `docs/notes/authorization.md`.

---

## A delivery recorded with no order, against Materials 2a and 2b (#277)

#277 built recording a delivery with no order and linking it to one before the delivery
screens were drawn to the design, in the design's words, from `project/Materials.dc.html`'s
2a `Record a delivery` and 2b `Delivery without an order`. Four places say something else,
each for a reason the drawing could not see; the issue that brings the delivery screens to
the design decides each.

| The design says | The app says | Why |
|---|---|---|
| `Recorded without an order. The 24 EA are in stock at 1530 FM 973 #304; link it to the order it belongs to` (2b) | `… The 24 EA went into stock at 1530 FM 973 #304 …` | An issue or a send from the address afterwards makes the present tense false; what the delivery did stays true. Soo's call. |
| `24 open` beside each order in the link dialog, and `40 open` in 2a | `24 EA undelivered`, leading the order's note | `docs/notes/naming.md`: a subtraction is named for what it subtracts, and the entry form's own dropdown says `N undelivered` for the same figure. The figure leads because the choice cuts a long note at its end. |
| `No order on 26-USA-05 has Pipe Hanger SS304 3/8". It goes into stock …` (2a), always | the second sentence alone where an order on the job, from another vendor or one passed over, holds the item | The first would then be false. |
| the dialog and the delivery's line with the instruction for every reader (2b) | `; link it to the order it belongs to` and `Link to an order` for the office alone | Only the office links, and naming an act a reader cannot take is worse than silence (#206). |

**What the drawing has nothing of is no row:** the activity line a link leaves (`Linked to
HYE-PO-… · {item}` — the design's verb, the stored event keeping #680's `Order attached`),
`Pick the order this delivery belongs to.` and the dialog's other refusals — the app's, in
`lib/deliveryLink.js` — and the catalog the form picks an item from, the request form's
picker since #723 (`lib/materialPick.js`), which took `The catalog could not be read.` and
`Every item needs a unit.` away.

**What moves when the design chooses:** `NO_ORDER_COPY` and `LINK_COPY` in
`lib/deliveryLink.js`, `DELIVERY_ACTIVITY_COPY.orderAttached` in `lib/deliveryLog.js`, and
`scripts/tests/offline/delivery-link.mjs`, which holds each by value.

---

## `correction`, for what a signer sends back (#333)

`Correction Requests` and `Edit Log` became `PR Edit Requests` and `PR Edit Log`.
The tables are named for their parent now, as every other child table on this
base already was, and one act stopped having two words: an edit request asks for
an edit, and what it produces is a row in the edit log.

**The screen was left alone, deliberately.** #333's scope was the code and the
schema, not the screen's word. So `/prs/[prId]` still says `correction` in six
places, and the identifiers named after those six strings were left with them —
an identifier that mirrors a button is a truthful name for as long as the button
says it.

### What a reader sees

All six are on `/prs/[prId]`, and nowhere else in the app.

| String | Where | What it is |
|---|---|---|
| `Return for correction` | `app/prs/[prId]/SigningPanel.js` | the button a signer presses |
| `What needs to be corrected?` | `app/prs/[prId]/ReturnForCorrectionForm.js` | the label over the reason box |
| `Explain what needs to be corrected.` | `app/prs/[prId]/actions.js` | the refusal when that box is empty |
| `paused (returned for correction)` | `app/prs/[prId]/SignerProgressBar.js` | inside each step's `title`, so it is a tooltip and an accessible name |
| `… returned it to … for correction: "…"` | `app/prs/[prId]/page.js` | a History line |
| `… resolved the correction` | `app/prs/[prId]/page.js` | the History line for the other end |

**The last two are invisible to `scripts/screen-strings.mjs`**, which is worth
knowing before trusting a census here: they are template literals in a `text:`
property, which is none of the shapes that tool collects. It finds the first four.
Whatever word is chosen, these two have to be swept by hand.

### What moves with them

Renaming the strings without these leaves an identifier claiming a word the app
has stopped saying, which is the same defect one layer down.

- `returnForCorrectionAction` — the Server Action. Its name is also its
  `withOpsLabel` label, which `offline/airtable-ops.mjs` DERIVES from the export
  name, and it is an `offline/authz-structure.mjs` exemption entry. Both follow
  the export automatically; the exemption's reason text does not.
- `ReturnForCorrectionForm` — the component and its file. Every form in that
  directory is named after its own button (`ApproveForm`, `EditAndContinueForm`,
  `WithdrawPRForm`, `GeneratePOForm`), so this one moves when the button does and
  not before.
- `ROLLBACK_ACT.returnForCorrection` and its two `ROLLBACK_COPY` sentences in
  `lib/rollbackReport.js` — the copy itself says `sending this back for
  correction`, twice.
- `RESTORE.correctionCreated` / `RESTORE.correctionResolved`, same file. These are
  the rarest shape in this list: **the key's own value is screen copy** (`the
  correction request this turn resolved`), so the key and the string move
  together or the key stops describing what it holds.
- `id="correction-arrowhead"` in `SignerProgressBar.js`, and the `markerEnd` that
  points at it. Not visible, but it names the arc the button draws.
- The comments in `lib/prSigning.js`, `app/prs/[prId]/actions.js` and
  `SignerProgressBar.js` that say `correction arcs`, `return-for-correction` or
  `delegated the correction` — all about the act rather than the row.

### What the base calls it

A row of `PR Edit Requests`: an **edit request**. `Initiated By`, `Sent To`,
`Requested At`, `Resolved At`, `Status` (Pending/Resolved). The reverse links are
`Purchase Requests."PR Edit Requests"` and, on `Users`,
`PR Edit Requests (as Initiator)` and `PR Edit Requests (as Recipient)` —
`(Initiated)` and `(Sent To)` until #622.

**One reason to prefer `edit`:** the same
screen already says `Edit and continue` for the other thing a signer can do to a
request, and `Edit payment`, `Edit` and both edit screens use the word elsewhere.
`correction` on this screen is the app's only use of the word for something a
person RAISES; everywhere else it means fixing a record that already exists
(`/deliveries/[deliveryId]/edit`, `/invoices/[invoiceId]/edit`, and the delete
confirmations), which `naming.md` records as a use the word keeps.

**And one reason the answer is not free:** #272 barred `correction` for the
overage request because a table owned the word, and the retroactive request that
replaced it in #674 keeps the bar. No table owns it now, so what bars it there is
this screen. If this screen stops saying `correction`, that bar
is worth re-deriving rather than assuming — `naming.md`'s bullet on it says so in
its own words.

**The app decides it when the materials screens open again (#612, Soo).** The
files draw no purchase request screen, so no sending takes this entry up. The
screen is closed on the production deployment (#542, #631); the word is chosen, and
swept with everything under `What moves with them`, when `lib/openScreens.js` opens
it there.

