# Jobs — the reasoning

Governs what CLAUDE.md's index binds to this file. **Read this before editing
there** — CLAUDE.md carries only the rules that bind code outside this area; the
derivation, the evidence and the alternatives weighed are here.

`lib/airtable/jobs.js` and `lib/airtable/jobDivisions.js` are NOT governed by this
file: they are under `lib/airtable/**`, which `airtable-access.md`, `naming.md`
and `data-model.md` already govern. What is here about them is the reasoning their
headers point at. Whether a job is closed is `lib/closedJob.js`'s, under
`docs/notes/purchase-requests.md`'s row since #488.

---

### Modules

Each module this area owns, with what it owns — CLAUDE.md's Service layer pattern keeps only the modules whose rule binds code outside their own area. Why each owns what it does is in the sections below.

- `lib/jobDivision.server.js` — every write `/admin/jobs/divisions` makes (#730), each judged under the job's lock on the job and its divisions as the base holds them.

`lib/jobDivision.js` is a line in CLAUDE.md's Service layer pattern rather than here, because the screens that will name a division (#731, #732, #733) ask it.

### A job's divisions (#730)

**WHAT THE OFFICE ASKED FOR.** A job's work splits differently on each job: one
site speaks of its trades, another of its areas, and a large one of areas and,
inside each, trades. So the number of levels is the job's — none, one or two — and
so is each level's name. The app names neither: a level's name is data, typed on
the job, and the code and the base call one row a **division** whatever the job
calls it. A level-2 division belongs to one level-1 division of the same job. The
records that will name one — #731's request, order and invoice, #732's site
request, #733's GC list — name a division on the job's last level.

**A JOB IS DIVIDED ONCE IT NAMES ITS FIRST LEVEL (the approved design, option N).**
Two readings were weighed. Option D made a job divided once it held a division on
its last level, so naming a level was setup and nothing more; that left the job's
state in two places — the names and the rows — and a job whose last division was
deleted would silently stop being divided while records still named divisions on
it. Option N reads the names alone: `hasDivisions` is `Division Level 1 Name` being
filled, and `lastDivisionLevel` is how many of the two run unbroken. A job named but
holding nothing on its last level yet is divided and offers nothing to choose — the
office is setting it up — and a record made then names no division, as every record
made before the job was divided names none. #731 says how such a record reads.

**ONE TABLE, BOTH LEVELS.** `Job Divisions` holds every division, and a level-2 row
names its level-1 parent in `Parent Division`. A table per level was refused:
the last level is the first on one job and the second on another, so a record would
need a link to each table and a rule choosing which it fills, where one table takes
one link. The level is stored nowhere but the parent, so it cannot disagree with it.

**THE ONE RULE EVERY CHANGE KEEPS: NOTHING A RECORD NAMES STOPS BEING A DIVISION IT
MAY NAME.** Each refusal in `lib/jobDivision.js` follows from it:
- a division and a level's name are renamed freely, since a record links the
  division and the name follows it;
- a division is deleted only while nothing names it and nothing is under it;
- a level is removed only once it holds no division — a named division is never
  deleted, so a level a record depends on cannot be removed either;
- level 2 is added only while nothing names any of the job's divisions, because
  adding it moves the last level down and every level-1 division stops being one a
  record may name;
- a closed job's divisions are kept as they stand (`lib/closedJob.js`), the page
  offers no closed job, and reopening one lets them change.
What was weighed and not built: moving the records when level 2 is added (a choice
per record, which is the office's and has no screen), and removing a level by
deleting its divisions with it (a delete the reader did not press row by row).

**WHAT NAMES A DIVISION IS EVERY LINK ON ITS ROW BUT ITS OWN THREE.** `namingRecordIds`
reads every record id in every field of the row except `Job`, `Parent Division` and
`Job Divisions (as Parent)`, so #731's links count from the day they land without a
word here, and so does a field nobody expected. It fails closed: an unexpected link
refuses a delete it should not stop, rather than letting through one it should. The
row is read whole for this — `getJobDivisions` passes no `fields` — which costs no
query, since Airtable returns a row's fields in the same select.

**THE PAGE STANDS UNDER `/admin/jobs` UNTIL THE JOB'S PAGE (#487) TAKES IT IN.** The
design has not drawn it, so it is built from the controls the office's other undrawn
forms use and stands in `UndrawnPage`'s document measure. The job is named in the
address by its code, `/addresses/new`'s shape, picked from the open jobs. Three forms
send through `useActionState` from `onSubmit` — `<form action>` would reset a field
the refusal is about — and each action refreshes the page as it answers, so a write
says what it did by the page redrawn from the base (#321, #378).

**READS.** The page reads the reader, every job — the picker's list and the chosen
job's row, whose level names and division ids `getAllJobs` already returns — and that
job's divisions, one query per 50. A write takes the job's lock, reads the job
through a select scoped to `Jobs` (`getJobForDivisions`: the id comes from the
browser, and `find` would hand back another table's row, #440), reads its divisions,
and writes one row. No other screen reads more: the two new fields and the reverse
link ride on the `Jobs` rows every screen already selects whole.

**NOT OBSERVED, AND NOT GUARDED.** `withKeyLock` holds within one process, so two
presses landing in two processes may each find a name free and each make a row —
two divisions of one name side by side, which the office deletes one of. The same
race could let a level-2 add pass beside a record naming a level-1 division in
another process; #731's writes ask `isOnLastLevel` of the division they are handed,
which refuses that record rather than storing it.
