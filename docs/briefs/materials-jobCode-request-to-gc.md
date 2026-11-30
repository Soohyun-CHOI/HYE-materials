# Record a request to GC

Route: `/materials/[jobCode]/request-to-gc`
Who reaches it: an Admin, on every job, and a site manager, on the jobs they are
assigned to — the readers of the job's inventory, each of whom may record. Anyone
else, and an address naming no job, reads the not-found text.

## What it answers

The GC furnishes some material under the contract, and the site asks for it on the
GC's own site. How do I write that request down here, so the job counts it as ordered
before it arrives?

Nothing on this page sends anything to the GC: the request was already made
elsewhere, and this records it.

## What it always carries

- The job's code, a way back to its inventory, and one sentence saying what the page
  is for.
- **The material**, named through HQ's catalog as a purchase request names an item:
  four levels, each narrowing the next, the item's name shown once the four resolve
  to one; then its size and maker, typed, and its unit, picked from the list every
  item uses. The same category, size, maker and unit name the same material an
  order or a delivery names, so a material requested and later ordered or delivered
  is one row on the job's list.
- **Quantity requested**, a whole number above 0, in the unit picked.
- **Date requested**, the day the GC was asked, starting at the reader's today and
  movable back, never forward.
- **GC request #**, the GC's own number for the request, and **Notes**, both optional.
- One button that records it. While it records, it says so and cannot be pressed
  again.

## What it carries only sometimes

- **A job that has closed** shows one sentence saying no request to GC can be
  recorded on it, in place of the form. A job closed while the form was open refuses
  the press and the page is drawn again with that sentence.
- **A refusal** says which field is wrong — no category, no unit, a quantity that is
  not a whole number above 0, no date or one later than today — or that the reader
  may not record on the job, and that nothing was recorded. What was picked and typed
  stays.

## What must agree elsewhere

- A request that stood lands on the material's page on the job, where it is listed
  with what it has not yet received and is the newest activity row; the job's list
  counts it in `Ordered`.
- A request is a row of `GC Request Log` with the event `Requested`; the material is
  found or made on the identity an order and a delivery recorded with no order use. A
  GC-furnished delivery of the material on the job fills it, oldest request first.
- The page costs 10 operations — the session, the jobs and the catalog's eight — and
  2 on a closed job. Recording costs 6, and 7 when the material is new to the base; a
  refusal for who or for a field 1, and for a closed job 2.
