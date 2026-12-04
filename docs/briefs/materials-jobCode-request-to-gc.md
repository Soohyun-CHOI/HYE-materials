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
- **The GC** the request is to — one of the GCs the office has linked to the job. A job
  linked to one GC names it (`GC: Test GC`) and asks nothing; one linked to several
  offers them by name and the reader picks.
- **GC material #**, the GC's own number for the material, required: the number the
  site asks the GC by. It is looked up at that GC as it is typed, its case and its
  spacing ignored.
  - **A number the GC has** lists the materials it stands for under the field, labeled
    `Test GC's number for`: each by its line, its part number where it has one
    (`Part # NU-8`) and its unit — one product from several makers is one number for
    several materials (#725), and a catalog material's line is its name, which ends on
    its part number, so its option says that once (#722). The one alone starts picked; several start on
    `Select a material…`, and the reader picks the one the GC was asked for. Nothing else
    about the material is asked. A material made before the materials catalog is never
    offered, though the office kept a number for it (#723).
  - **A number the GC has none for** says so (`A number new to Test GC. Choose the
    material it stands for, and it is kept for Test GC.`) and the material is chosen from
    the materials catalog as a purchase request's item is: `Choose material` opens the
    picker, a search over the catalog's descriptions under a category, then its size,
    specification, maker and part number, each asked only among several. The unit is the
    material's. Recording keeps the number for that GC, so the next request by it is the
    case above. Until #723 the material was named through HQ's four-level tree, its size
    and maker typed, and a number the GC had could be kept for one more material through
    `Another material…`.
  - While the lookup is on its way it says so; one that cannot be made says the number
    is checked when the request is recorded, and the catalog's picker is offered.
- **Quantity requested**, a whole number above 0, in the material's unit.
- **Date requested**, the day the GC was asked, starting at the reader's today and
  movable back, never forward.
- **GC request #**, the GC's own number for the request, and **Notes**, both optional.
- One button that records it. While it records, it says so and cannot be pressed
  again.

## What it carries only sometimes

- **A job that has closed** shows one sentence saying no request to GC can be
  recorded on it, in place of the form. A job closed while the form was open refuses
  the press and the page is drawn again with that sentence.
- **A job linked to no GC** shows one sentence in place of the form: no request to GC
  can be recorded on it, and the office links a job's GCs. The office does so in
  Airtable until the job's page does. A GC unlinked while the form was open refuses the
  press and the page is drawn again with the GCs it has.
- **A refusal** says which field is wrong — no GC material #, no GC picked, no
  material picked where the number stands for several, no material chosen for a number
  new to the GC, a quantity that is not a whole number above 0,
  no date or one later than today — or that the reader may not record on the job, and
  that nothing was recorded. What was picked and typed stays.
- **A number and a material that do not fit the GC's numbering** are refused with both
  named: a new number for a material the GC already numbers otherwise (`Test GC already
  numbers {material} as GC material #TG-100 — check the number.`), and a material picked
  that the number no longer stands for, the office having corrected it since the page was
  drawn. Within a GC a material holds one number, and a number may stand for several
  materials.

## What must agree elsewhere

- A request that stood lands on the material's page on the job, where it is listed
  with what it has not yet received and is the newest activity row; the job's list
  counts it in `Ordered`.
- A request is a row of `GC Request Log` with the event `Requested`, naming its GC and
  keeping the number it was recorded with — the number as the GC's `GC Material Codes`
  row keeps it, so a number the office corrects later leaves the request as it was. The
  material is the number's — the one picked, where it stands for several — or the
  catalog's material chosen for a new number, the row an order and a delivery recorded
  with no order name when they choose it too. A
  GC-furnished delivery from the same GC of the material on the job, received on or
  after the day the request was made, fills it, oldest request first; another GC's delivery does not, nor one received before that day
  (#709). Such a delivery is picked from these requests and copies their number, so
  this page is where a GC's number is typed.
- The page costs 3 operations — the session, the jobs and the job's GCs — since
  #723 took the HQ tree's eight off it, 2 on a job linked to no GC and 2 on a closed
  job. Looking a number up costs 3 however many materials it stands for, 2 for one the
  GC has none for; the catalog a new number's material is picked from is the picker's
  own read, 1 operation while it is kept (`docs/notes/materials.md`). Recording by a number
  the GC has costs 7, a material picked among several or not, #684's read after the
  write included; by a new number, its material picked from the catalog, 12 — the pair
  kept for the GC one of them — and refusing one the GC already numbers 9 (#723).
  Until #723 a new number cost 12, or 13 when the material was new to the base too,
  and keeping a known number for a material new to the base through `Another
  material…` 14 (#725). A refusal for a pick the number no longer stands for 4, for no
  pick 3; for who or for a field 1, and for a closed job 2.
