# Material purchase history

Route: `/prices/[materialId]`
Who reaches it: anyone signed in, with the same per-row gate on document
identifiers as the price list.

## What it answers

Every time we have bought this item, and what we paid each time. Where the price
list answers "what is the going rate", this answers "is that rate moving, and who
have we been buying from".

## What it always carries

**identity.** The material's name as the page heading — this is the one detail
screen in the app whose heading is a human name rather than a generated ID, because
a person knows a material by what it is rather than by its `Material ID`. **A row
of the materials catalog is headed by its `Material Name` (#723)** — description,
size, specification, maker and part number in one line — and only its unit stands
under it, in small gray text. A material made before the catalog is headed by its
item name, with its size, maker and unit under it joined by a middle dot, when any
exists.

**That item name is the HQ tree's own item name**, up to 99 characters and 30 at the
median — `Metal Face Seal (VCR) Fitting, Gland`. It is one string from one field.
It was the whole category path until #416, up to 146 characters and carrying the
ancestry with it; HQ writes these names with eight templates and most of them keep
enough of the branch to say what the item is, but **the branch is no longer
guaranteed to be in the heading** — 435 of the 777 names hold no word of their own
Level 1. What the page does NOT carry is the path itself, and where one belongs is
the design pass's. **The heading wraps on a phone and nothing overflows**, which
is the current behavior rather than a decision.

**evidence — `Purchase history`,** a table of six columns: Date, Vendor, Qty, Unit
price, Amount, Order. One row per time this material was ordered.

Here Qty comes **before** Unit price, the reverse of the price list one level up,
because this table has an `Amount` column and quantity times price equals amount.
The two screens differ on purpose and each ordering follows its own arithmetic.

**The rows come from the orders themselves**, not from the price cache the list
screen reads. So this is the actual history and the list is a latest-value summary
of it.

## What it carries only sometimes

**When the material does not exist:** `Material not found.` — the same ordinary
not-found text every row-scoped screen uses for a refusal, so a reader is never
told that something exists but is not theirs.

**When there is nothing to say under the name** — a catalog material with no unit, or
one made before the catalog with no size, maker or unit: the subtitle is absent rather
than showing a placeholder.

**When a row's order is not in the ordinary signed state:** a short tag beside it —
`PO unsigned` for one awaiting signature, `PO withdrawn` for a withdrawn one, and
`PO: {status}` for anything else. A signed order gets **no tag at all**, so the
tag's presence is the signal and its absence is the ordinary case.

**Per row, when the reader may see it:** the order identifier, and the job — this
screen's `Order` column is a composite cell carrying both, which is why it is the
widest column in the table.

## What must agree elsewhere

**The table's shape is deliberately close to the price list's** so the two read as
one family, and the column widths on both were set from their headers rather than
their figures — several of these headers are wider than the numbers under them.

**`PO unsigned` and `PO withdrawn` describe the same two states the purchase order
screens name** with `Awaiting Signature` and `Withdrawn`. The short forms here are
tags in a dense table rather than a second vocabulary, and they must keep pointing
at the same two states.

**The history is read from the orders and not from the price cache**, which is why
a withdrawn order can appear here with a tag while the list screen shows its price
as the vendor's latest with a caveat. The two screens disagree in appearance and
agree in fact, and that is the relationship to preserve.

**A material's identity is its row of the catalog since #723** — never the vendor, and
never the name, which the catalog's formula writes and nobody types. It was the HQ
category, size, maker and unit from #356 until then, which is still what tells the
materials made before the catalog apart.
Two vendors' prices for one material are two rows here, not two materials.
