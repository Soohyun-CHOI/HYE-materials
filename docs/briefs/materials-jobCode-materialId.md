# A material on a job

Route: `/materials/[jobCode]/[materialId]`
Who reaches it: an Admin, on every job, and a site manager, on the jobs they are
assigned to. Anyone else, and a material nothing on the job names, reads the
not-found text.

## What it answers

How much of this material is ordered on the job and how much of that was requested
from the GC, how much is at each of the job's addresses, what is on its way to or
from them, what has happened to it, and — for the person standing at the address —
how do I record what we took, what we sent and what arrived, and put a count right
that no longer matches what is there?

## What it always carries

- The material's name, size and maker — a catalog material's name, which carries
  them (#722) — and the job's code.
- **Ordered** on the job, in its unit — the same figure as the job's list — and, once
  some of it is requested from GC, how it splits between orders and requests
  (`PO 80 + requested from GC 40`).
- **Issue materials**: the address it is issued from — asked only where more than one
  holds some — where the materials are used (#717), the quantity, and the date it was
  issued, which starts at the reader's today and may be set back. Where they are used
  may be the address they are issued from or any of the job's, never another job's,
  and is asked only where that is more than one address: it starts on the address they
  are issued from and follows it until another is picked. It moves no stock: what is issued still
  comes off the address it is issued from.
- **Send materials**: the address it leaves — asked only where more than one holds
  some — where it goes, the quantity, and the date it was sent, which starts at the
  reader's today and may be set back but not forward. Where it goes is any address of
  any open job, this job's own others first and then each other job's, grouped by
  job; the address it leaves is not offered. A closed job may still send what it
  holds, and is offered as no place to send to.
- **Edit count**: the address — any the stock table draws, at zero or below zero too,
  asked only where there is more than one, each with its count in stock — the new
  count, a whole number of 0 or more, a reason (`Recorded wrong`, `Damaged or lost`,
  `Returned to the vendor`, `Physical count`) and notes if there is more to say. Under
  the count, before the press, the change it will record with its sign
  (`Change to record: -3 EA`), or that nothing would change. A closed job may still
  edit its counts. What is in transit is not an address's and no edit moves it.

## What it carries only sometimes

- **In stock, by address**, once the material is at an address: each address it was
  delivered to, received at, issued or sent from, or is on its way to or from, with
  `Delivered`, `Issued` and `In stock` in its unit. A material only ordered or only
  requested from GC is at none, and the table is not drawn.
- **Requests to GC**, while any of the material's requests on the job has something
  not yet received: one entry per request — the day the GC was asked, the GC it is to and
  its `GC material #` (#699), the GC's number for the request if one was given, who
  recorded it, and how much was requested, canceled, received and is not yet received —
  and under each, **Cancel request**: how much of what is not yet received to cancel,
  all of it unless fewer are typed, on a closed job too. **What was received is what the
  job's deliveries from the same GC hold of the material** (#699), each delivery in the
  order of its received date filling that GC's requests made by that date oldest first
  — by the day the GC was asked, then the order recorded — each up to what it still asks
  for (#709). So another GC's delivery fills none of them, and material received before
  a request was made does not fill it: that is stock, and the request is left for a
  cancel to clear. A delivery recorded late with an earlier received date can therefore
  move what later deliveries filled, and a request recorded late with an earlier day can
  take from a delivery already recorded; nothing about receipt is stored, so every view
  works the figures out afresh. A cancel may
  take only what is not yet received, and a request received in full leaves the list. What a GC-furnished
  delivery brings beyond the requests, or with none, is stock and nothing more. A cancel that leaves none of the material's requests counting lands on the
  job's list, where the material is no longer a row unless something else names it.
- **A material that was sent or received** carries `Received`, `Sent` and
  `In transit` in the stock table as well, as the job's list does.
- **A material whose count was edited** carries `Count edited` in the stock table,
  signed, as the job's list does.
- **In transit**, while any of the material is on its way from or to this job: one
  entry per send. Leaving: where it goes (the address and its job), the address it
  left, the day it was sent and who sent it, how much of what was sent is not yet
  received, and how many days it has been on the way. Coming: where it comes from,
  the address it goes to, the day it was sent and who sent it, and how much is not
  yet received. Under each, what the reader may do to it:
  - **Receive materials**, on the job it goes to: how many arrived and the day, which
    starts at the reader's today and may be set back to the day it was sent but no
    earlier, and not forward. Less than is left keeps the rest on its way, to be
    received later.
  - **Cancel send**, on the job it left: how many of what is left to take back to the
    address it left — all of it unless fewer are typed. The send it cancels is the
    one recorded; material that did leave is received or written off instead.
  - **Write off**, the office's alone: all that is left, after one question that names
    the quantity. Nothing more of that send can be received afterwards.
- **Nothing in stock anywhere** replaces the issue and send forms with one sentence
  saying none can be issued or sent; the count can still be edited.
- **A refusal of a cancel** says the quantity is not a whole number, or what is left
  of the request now and that nothing was canceled, over the figures drawn again; two
  people canceling one request in the same moment are told so without a figure.
- **A refusal** says which field is wrong, or — when the address no longer holds that
  much, or less is on its way than was typed, or the place it goes has closed — what
  is true now, and that nothing was recorded. The page's figures are redrawn with it,
  since they were out of date. An issue with no place picked for where the materials
  are used asks for one; one naming an address that is not the job's says so and that
  nothing was issued, over the figures drawn again. Two people settling one send in the same moment are
  told so without a figure, over the figures drawn again. An edit of a count that
  moved since the page was drawn says what the count is now and that nothing was
  changed, over the figures drawn again; one landing beside another record at that
  address in the same moment is told so without a figure; a count that is already the
  count in stock is refused as no change.
- **A count below zero** is shown as it is, as on the list, and an edit to 0 or more
  puts it right.
- **Activity**, once there is a row, newest first by the day it happened: each
  delivery of the material as `Delivered` and its quantity, `· GC-furnished by {GC}`
  after it for one a GC furnished (#699), naming the delivery and linking to it; each issue as `Issued`, and where its materials
  were used after its quantity when that is not the address it was issued from
  (`Issued 1 EA · used at Hutto Fab Shop`, #717), so no address is said twice; each send as `Sent`, naming where it went;
  each receipt as `Received`, naming where it came from and the day it was sent; each
  cancel as `Send canceled` and each write-off as `Written off`, naming the day the
  send left and where it was going; each count edit as `Count edited`, the count before
  and after, and its reason, with its notes under it; each request to GC as recorded,
  with the GC it is to, its `GC material #` and its `GC request #` (#699) and its notes
  under it, dated the day the GC was asked;
  each cancel of one, naming the day its request was made, at no address — with the address, who recorded
  it and when. The
  day it happened and the moment it was recorded are two columns, so a receipt shows
  the day it arrived, the day it was sent and when it was recorded apart.

## What must agree elsewhere

- A request to GC is a row of `GC Request Log` with the event `Requested` and its
  quantity, and a cancel one with `Canceled`, its quantity negative, naming the
  request; the job's list counts what each request still asks for as ordered.
- An issue is a row of `Material Log` with the event `Issued` and a negative
  quantity, naming where its materials were used in `Usage Address` (#717), a send one with `Sent`, a receipt `Received`, a cancel `Send canceled`,
  a write-off `Written off` and a count edit `Count edited`, its quantity the count
  less the stock it replaced and the count itself beside it; the job's list counts
  them the same way this page does.
- What this page shows on its way to another job is what that job's page shows
  coming, and the other way round.
- Deleting a delivery whose quantity has since been issued or sent, so that the
  address would go below zero, is refused on the delivery's page; that refusal says
  to record the correct delivery first.
- The page costs 13 operations, the people who recorded each row and who sent what is
  on its way among them, and one more once the job sent any material to another job
  or received any from one — 14 for a material on `26-DEMO-01` never sent, measured
  with #678 — and a count edit costs it nothing more; and one more once the job has a
  request to GC — 11 for a material on `26-DEMO-08`, only ordered and requested — and
  one more for the GCs' names where a request or a GC-furnished delivery names one
  (#699), 12 there.
  Recording a cancel costs 9 — the session, the job and its requests before the write
  and again after it, the job's deliveries and the GC-furnished ones' items once, the
  id and the row; a refusal for the quantity 6, for who 1. Recording an issue costs 11: the
  session, the stock read before the write and again after it, the id and the row — 12 on `26-DEMO-04` and `26-DEMO-05`, measured with #717 — and
  one more, the address table, when its materials are used somewhere other than where
  they are issued from (#717); a refusal for the stock, 6 or 7, for no address picked for where they are used 1,
  and for one that is not the job's 3. Recording a send costs 13 — the issue's reads, and
  the jobs and addresses where it goes — a receipt 6, a cancel and a write-off 7; a
  refusal for what is left, 2 to 4. Editing a count costs 11, as an issue; a refusal
  for the stock 7, and one for a field or for who 1.
