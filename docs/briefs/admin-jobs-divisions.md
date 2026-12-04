# Job divisions

Route: `/admin/jobs/divisions`
Who reaches it: Admin only, like everything under `/admin`. A reader who is not
Admin is told the page is Admin-only, and so is every press made from outside it.

## What it answers

How one job splits its work, and into what. A job may have no divisions, one
level of them or two, and it names each level the way the job itself speaks of
it — one job's first level is its trades, another's its areas. A division on the
second level belongs to one division on the first. The records that will name a
division name one on the job's last level.

This page is where the office sets that up. It stands in until the job's own
page takes it in, so nothing about it is designed.

## What it always carries

**identity.** The page's title and one line saying what a division is for.

**the job.** A choice of the open jobs, each as `{code} — {name}`, and a press
that opens the one chosen. The job opened is in the address, so a reload or a
copied link opens the same one. A closed job is not offered: its divisions are
kept as they stand until it reopens.

## What it carries only sometimes

**When a job is open on the page:**

- **its levels.** The two level names, level 1 first, each a text field, and one
  press saving both. Naming level 1 gives the job divisions; naming level 2 too
  gives it two levels. Clearing a name removes that level. A level's name is
  said wherever the page names the level — a heading, the new division's field —
  and a level's number only where its name is what is being asked for.
- **its divisions, once level 1 has a name.** Every level-1 division by name,
  each one renamed in place or deleted, and a field adding another. On a job
  with two levels each level-1 division holds its own level-2 divisions the same
  way, and a field adding one under it. Numbers in a name sort as numbers.
- **a refusal, under the form that was pressed.** The words are
  `JOB_DIVISION_COPY.refusal`'s. Every change is judged against the job as the
  base holds it at the press, never against the page's copy.

**When the address names a code no open job holds:** a line under the choice
saying so, and no job opened.

## What must agree elsewhere

**What may change is one rule: nothing a record names stops being a division it
may name.** So a division and a level are renamed freely; a division is deleted
only while nothing names it and nothing is under it; a level is removed only
once it holds no division; and a second level is added only while nothing names
any of the job's divisions, since every first-level one then stops being on the
last level. Each refusal says which of these stopped it.

**`division` is the word, on every screen and in the base.** A level's own name
is the job's and is shown as typed. The materials category screen says
`division` for something else; that is recorded in `docs/notes/naming.md` as a
divergence with the condition for sweeping it.

**What a record names is a division on the job's last level, and whether a job
has divisions is one question** — `lib/jobDivision.js` answers both for every
screen that will ask them.
