// All auto-generated ID logic lives here, in one place, since every later
// phase depends on it. Two shapes:
//   1. PR / PO / Invoice / Delivery / Direct Purchase / Asset IDs —
//      date-based, resets daily
//   2. Child IDs (PR Item, PR Signer, PR Edit Request, PR Edit Log, PO Item,
//      Quotation, Invoice Item, Delivery Item, Asset Log) — parent-prefixed,
//      resets per parent record
//
// EVERY DAILY COUNTER SHARES ONE RULE (#164): the sequence is counted over the
// rows whose ID CARRIES THE SAME DAILY PREFIX, never over a date field. See
// mintDailyIds below for why, and lib/idSequence.js for the pure part. The
// families are enumerated in ID_KINDS there rather than counted here, because
// this header said "four" through two additions before #335 corrected it.
//
// AND EVERY MINT READS AGAIN AFTER ITS WRITE BEFORE IT RETURNS (#684). `withKeyLock`
// holds a mint's read and its create together inside one process only, and two
// processes writing at one instant each read the same highest number: measured on
// the test base, two node processes minting together wrote one ID twice in 12 of 12
// trials, across a daily family, the asset batch and a child relation. So the rows a
// mint creates are read again with the query that counted them, and a row another
// row's ID collides with moves to the next free number, before the mint hands any
// row back — `confirmIds` below, `lib/idSequence.js:readBackAfterWrite` for the rule.
// Nothing outside this file has an ID until then: every `createFn` creates its rows
// and answers with them, and its caller turns them into links, addresses, sentences
// and labels only once the mint has returned.
//
// WHAT IS LEFT, NONE OF IT SEEN:
//   - A reader listing a table in the moment between a create and the read after it
//     sees the row's first ID, and a row's ID moves only when it collided. A label is
//     drawn from the asset read at the press (`readAssetLabelsAction`), so a moved ID
//     reaches paper only if that read too falls inside the moment.
//   - A failed batch request whose rows are read back by their minted IDs
//     (`lib/airtableBatch.js`) while another process holds the same IDs could take
//     the other's row for its own and move it.
//   - Rounds run out (`CONFIRM_ROUNDS`) with a collision still standing: the mint
//     throws, naming the rows, and they keep the IDs they hold.
//   - `generateFirstChildIds` reads nothing, and says what that leaves in its header.

import { base, TABLES, withKeyLock } from "./airtable/client";
import { prefixMatch } from "./airtableFormula";
import {
    ID_KINDS,
    childKind,
    dailyIdPrefix,
    formatSequentialIds,
    nextChildId,
    nextSequence,
    readBackAfterWrite,
} from "./idSequence";

/** Reads after a write, at most, before a collision still standing is thrown rather than tried again. */
const CONFIRM_ROUNDS = 8;

/**
 * How long a writer that does not move first waits before it reads again: long enough
 * for the first mover's read, update and read after to land — about a second together
 * on this base — and spread, so two waiters do not read at one instant.
 */
const CONFIRM_WAIT_MS = 1000;
const CONFIRM_SPREAD_MS = 500;

/** Airtable's ceiling on the rows one update request may carry. */
const RECORDS_PER_UPDATE = 10;

/**
 * Every row of `tableName` whose `kind.idField` starts with `prefix`, as
 * `{ recordId, id }` — the one query every mint counts with and reads back with.
 *
 * ONE QUERY FOR BOTH SHAPES SINCE #684. A daily family's prefix is the day's; a child
 * relation's is its parent's own ID, so the rows are the parent's children, read off the
 * child table — and a child left behind by a parent that is gone is among them, which the
 * parent's link array never showed (`docs/notes/id-generation.md` has the row that proved
 * it). `nextSequence` re-tests membership, so a prefix that over-matches costs rows and
 * cannot move a number.
 */
async function readIds(tableName, kind, prefix) {
    const records = await base(tableName)
        .select({
            filterByFormula: prefixMatch(kind.idField, prefix),
            fields: [kind.idField],
        })
        .all();
    return records.map((record) => ({ recordId: record.id, id: record.get(kind.idField) }));
}

/** Write `ids` onto `records`, in order, `RECORDS_PER_UPDATE` to a request, one request at a time. */
async function rewriteIds(tableName, idField, records, ids) {
    const rewritten = [];
    for (let start = 0; start < records.length; start += RECORDS_PER_UPDATE) {
        const batch = records.slice(start, start + RECORDS_PER_UPDATE);
        rewritten.push(
            ...(await base(tableName).update([...batch.map((record, i) => ({ id: record.id, fields: { [idField]: ids[start + i] } }))]))
        );
    }
    return rewritten;
}

/**
 * The read after the write (#684): read the rows sharing `prefix` again until none of
 * `records` — the rows this mint just created — shares its ID with another row, moving
 * them as `lib/idSequence.js:readBackAfterWrite` says, and answer with them as they stand.
 *
 * `nextIds(taken, count)` is the family's own composition: `count` IDs after the highest of
 * `taken`, in its shape. A moved batch stays contiguous and in the order it was minted.
 *
 * Every record must carry one of `minted` in `kind.idField` — the IDs this mint handed
 * `createFn` — or the mint throws: a `createFn` that wrote its ID elsewhere, or answered with
 * something other than its rows, leaves nothing here to read back.
 */
async function confirmIds({ tableName, kind, prefix, minted, records }, nextIds) {
    for (const record of records) {
        if (!minted.includes(record?.get?.(kind.idField))) {
            throw new Error(
                `idSequence: ${tableName} answered with a row that does not carry a minted "${kind.idField}" — ` +
                    "a createFn creates its rows and answers with them"
            );
        }
    }
    if (records.length === 0) return records;

    let current = records;
    let waited = false;
    for (let round = 0; round < CONFIRM_ROUNDS; round += 1) {
        const read = await readIds(tableName, kind, prefix);
        const { mine, clash, movesFirst } = readBackAfterWrite(
            current.map((record) => record.id),
            read
        );
        if (!clash) return current;
        if (!movesFirst && !waited) {
            waited = true;
            await new Promise((resolve) => setTimeout(resolve, CONFIRM_WAIT_MS + Math.random() * CONFIRM_SPREAD_MS));
            continue;
        }
        waited = false;
        const byRecordId = new Map(current.map((record) => [record.id, record]));
        const moved = await rewriteIds(
            tableName,
            kind.idField,
            mine.map((row) => byRecordId.get(row.recordId)),
            nextIds(
                read.map((row) => row.id),
                mine.length
            )
        );
        const movedById = new Map(moved.map((record) => [record.id, record]));
        current = current.map((record) => movedById.get(record.id) ?? record);
    }
    throw new Error(
        `idSequence: ${current.map((record) => record.get(kind.idField)).join(", ")} still shared another row's ID ` +
            `after ${CONFIRM_ROUNDS} reads in ${tableName}`
    );
}

/**
 * Mint `count` consecutive `{TOKEN}-{date}-{seq}` IDs for one family and hand
 * them to `createFn`, which creates the records. Every generator below is this
 * function with a different table.
 *
 * `createFn` ANSWERS WITH THE BATCH WRITER'S ACCOUNT, `{ written, unwritten, failure }`
 * (`lib/airtableBatch.js`), which is what "the rows that landed" means for a batch, and the
 * account comes back with its `written` records as they stand after the read after the
 * write (#684). `mintDailyId` wraps a single create in that shape.
 *
 * ONE LOCK, ONE QUERY BEFORE THE WRITE AND ONE AFTER IT (#684), N IDS — AND THAT IS WHY
 * IT TAKES A COUNT (#335). An asset
 * registration creates many assets at once, and minting them one at a time
 * is wrong twice over. It costs a lock acquisition and a full day-prefix query
 * PER ITEM, and that query grows with the day, so a warehouse arriving on the
 * first day of use is quadratic. Worse, it is not contiguous: two people
 * submitting together interleave, so one registration's assets come back
 * with another's numbers scattered through them. Holding the critical section
 * across the whole batch fixes both, and `withKeyLock` supports it — the lock is
 * held until the callback settles, whatever the callback does.
 *
 * THE LOCK HOLDS WITHIN ONE PROCESS ONLY, AND THE READ AFTER THE WRITE IS WHAT HOLDS
 * BETWEEN TWO (#684). `withKeyLock` serializes within ONE process or invocation (see
 * client.js), so two concurrent Vercel invocations read the same highest sequence and
 * both create — measured, 12 of 12 trials on the test base when two processes started
 * at one instant. The lock is kept: within a process it costs nothing and turns every
 * collision there into none. `confirmIds` settles the rest before anything is handed
 * back, and it is a read, not a distributed lock: no new service, and no state but the
 * rows themselves. The frontend disable-on-click guard remains the other half.
 *
 * WHY THE POPULATION IS THE ID PREFIX AND NOT A DATE FIELD (#164). Counting
 * `IS_SAME({some date}, TODAY(), 'day')` makes the counted rows and the ID's
 * namespace the same set only as long as that field always holds the moment of
 * creation. Invoice ID counted `{Issue Date}` — the vendor's own date off their
 * document, human-entered and almost never today — so the count was almost always
 * 0 and every invoice entered on one day got `-01`. Measured read-only on
 * 2026-08-03: that filter matched 0 of 5 invoices.
 *
 * The other three were correct, and correct CONDITIONALLY: on nobody ever writing
 * their date field with something other than now. That condition has already been
 * broken by a committed script — scripts/demo/seed_material_prices.mjs backdated
 * `Purchase Orders."Created Date"` inside its creation loop and produced FIVE POs
 * sharing one PO ID. The ID prefix needs no such condition: it is the population
 * the sequence must be unique within by definition, nobody can backdate it, and
 * it is the same rule for all four families instead of three different date
 * fields with a note explaining which are safe.
 *
 * It also settles the two-clock question. The stamp comes from the JS clock while
 * `TODAY()` evaluates in GMT — they agree on Vercel, where the process clock is
 * UTC, and need not agree anywhere else. Airtable is no longer asked what day it
 * is.
 *
 * `createFn` LIVES INSIDE THE LOCK for the same reason it does in
 * generateChildId: reading the count and creating the record with it have to be
 * one critical section, or two requests landing together both read the same
 * highest sequence and mint the same ID. The read after the write is inside it too,
 * so a second mint in this process counts the first one's rows as they finally stand.
 */
async function mintDailyIds(tableName, kind, count, createFn) {
    const prefix = dailyIdPrefix(kind, new Date());
    const lockKey = `${tableName}:${prefix}`;
    const nextIds = (taken, n) => formatSequentialIds(prefix, nextSequence(taken, prefix), n, { padLength: kind.padLength });

    return withKeyLock(lockKey, async () => {
        const read = await readIds(tableName, kind, prefix);
        const minted = nextIds(
            read.map((row) => row.id),
            count
        );
        const account = await createFn(minted);
        const confirmed = await confirmIds(
            { tableName, kind, prefix, minted, records: account.written.map(({ record }) => record) },
            nextIds
        );
        // The items a mint's rows are written from are the IDs it handed out, so each comes
        // back as its row's ID now — an item still naming the first ID would be one leaving
        // the mint unconfirmed.
        return {
            ...account,
            written: confirmed.map((record) => ({ item: record.get(kind.idField), record })),
        };
    });
}

/**
 * The singular, which is what seven of the eight families want: one ID, handed to a
 * `createFn` that creates one record and answers with it.
 *
 * IT DELEGATES RATHER THAN DUPLICATING, and that direction is forced rather than
 * chosen. `scripts/tests/offline/id-sequence.mjs` asserts this file builds
 * EXACTLY ONE `filterByFormula` and that it is a bare `prefixMatch` call — so a
 * batch helper with a query of its own fails CI, correctly: two queries for one
 * rule is how the two drift.
 */
async function mintDailyId(tableName, kind, createFn) {
    const { written } = await mintDailyIds(tableName, kind, 1, async ([id]) => ({
        written: [{ item: id, record: await createFn(id) }],
        unwritten: [],
        failure: null,
    }));
    return written[0].record;
}

/** HYE-PR-YYMMDD-## */
export async function generateNextPRId(createFn) {
    return mintDailyId(TABLES.PURCHASE_REQUESTS, ID_KINDS.PR, createFn);
}

/**
 * HYE-PO-YYMMDD-## — the same stamp every other family writes since #313. It was
 * `YYYYMMDD` to match the company's own pre-app purchase order numbers; why that
 * observation is true and why it was not a constraint is in lib/idSequence.js,
 * beside the registry that no longer carries a width at all.
 */
export async function generateNextPOId(createFn) {
    return mintDailyId(TABLES.PURCHASE_ORDERS, ID_KINDS.PO, createFn);
}

/**
 * HYE-INV-YYMMDD-## — top-level, NOT a child ID under a single PO, since
 * Invoice<->PO is many-to-many (each invoice item names its own PO).
 *
 * This is the generator #164 was filed against; the population it counts is now
 * the same one the other three count.
 */
export async function generateNextInvoiceId(createFn) {
    return mintDailyId(TABLES.INVOICES, ID_KINDS.INVOICE, createFn);
}

/**
 * HYE-DL-YYMMDD-##.
 *
 * `Deliveries."Created At"` is no longer read here (#164) — the prefix rule needs
 * no date field at all. The field keeps its other two readers, the deliveries
 * list's tie-break and being the only timestamp on the record nobody typed, so
 * #162's reason for adding it stands; what changed is that its correctness is no
 * longer load-bearing for the ID. `{Received Date}` was never counted and now
 * cannot be: there is nothing here to point at the wrong field.
 */
export async function generateNextDeliveryId(createFn) {
    return mintDailyId(TABLES.DELIVERIES, ID_KINDS.DELIVERY, createFn);
}

/**
 * HYE-DP-YYMMDD-## (#272).
 *
 * The office records a direct purchase from the vendor's invoice, so the row
 * carries that document's `Issue Date` — a date somebody else wrote, often weeks
 * old. Counting it is #164's exact defect with a worse input than the one that
 * produced it, and there is nothing here to point at it: the population is the
 * rows whose `Direct Purchase ID` starts with today's prefix, like the other four.
 */
export async function generateNextDirectPurchaseId(createFn) {
    return mintDailyId(TABLES.DIRECT_PURCHASES, ID_KINDS.DIRECT_PURCHASE, createFn);
}

/**
 * HYE-ML-YYMMDD-## (#675) — one `Material Log` row, the day it is recorded.
 */
export async function generateNextMaterialLogId(createFn) {
    return mintDailyId(TABLES.MATERIAL_LOG, ID_KINDS.MATERIAL_LOG, createFn);
}

/**
 * HYE-GCR-YYMMDD-## (#693) — one `GC Request Log` row, a request to GC or a cancel of one, the day
 * it is recorded.
 */
export async function generateNextGcRequestLogId(createFn) {
    return mintDailyId(TABLES.GC_REQUEST_LOG, ID_KINDS.GC_REQUEST_LOG, createFn);
}

/**
 * HYE-AST-YYMMDD-### × `count`, contiguous (#335).
 *
 * THE ONLY PLURAL GENERATOR, because it is the only family created in bulk: one
 * registration takes a quantity and produces that many physical assets, each
 * needing its own printed label. `createFn` receives the whole array, creates
 * the rows inside the lock and answers with `createRecords`' account, whose
 * written rows come back as they stand after the read after the write (#684) —
 * moved together and still contiguous if one of them collided. What it does with a
 * partial failure is the caller's (#338), and a gap left by one is free —
 * `nextSequence` is MAX + 1, so nothing re-issues the numbers a failed create skipped.
 *
 * THE WIDTH IS 3 AND LIVES IN `ID_KINDS`, not here: `mintDailyIds` reads
 * `kind.padLength`, and a family that declares none keeps `SEQ_PAD_LENGTH`. See
 * lib/idSequence.js for why 3 and why it is not a ceiling.
 *
 * DELETING THE HIGHEST ROW OF A DAY FREES ITS NUMBER, AND FOR THIS FAMILY THAT
 * MATTERS DIFFERENTLY. Measured on the live base (#335,
 * verify-tool-item-ids-335.mjs Part D): with `HYE-AST-260908-001..009` present,
 * destroying `-009` and minting again produced `-009`. That is MAX + 1 behaving
 * exactly as specified — every note in this repository about it discusses a gap in
 * the MIDDLE, which it steps over, and the top of the range is simply not a gap.
 * For an invoice it is the accepted behavior and #164 says so.
 *
 * FOR AN ASSET THE CONSEQUENCE IS TWO LABELS. The id is printed and glued on,
 * so a row deleted after its label was printed leaves that number free for the
 * next registration to stick on a different asset. SO THE APP TAKES NO ASSET ROW
 * OFF THE BASE: an asset leaves the count as `Retired`, and one registered by
 * mistake is deleted by the office as the status `Deleted` (#582) — both keep the
 * row and its log, so this query still counts the number as spent. What remains is
 * a hand deletion in Airtable, already forbidden by this base's standing rule that
 * nothing here is removed as tidying-up. Named rather than engineered around: a
 * high-water mark would be a schema change to a rule six families share, against a
 * hazard that needs somebody to break a standing rule first.
 */
export async function generateNextAssetIds(count, createFn) {
    return mintDailyIds(TABLES.ASSETS, ID_KINDS.ASSET, count, createFn);
}

/**
 * Generates the next child ID for a parent — `{Parent ID}-{seqPrefix}{seq}`,
 * where `seq` is the HIGHEST sequence its siblings already carry plus one — then
 * calls `createFn(childId)` to create the record, reads the siblings again, and
 * returns the record as it stands once its ID collides with no sibling's (#684).
 * `createFn` answers with the record it created.
 *
 * Example: generateChildId({
 *   parentTableName: TABLES.PURCHASE_REQUESTS,
 *   parentRecordId: prRecordId,
 *   parentLinkFieldName: "PR Items",
 *   childTableName: TABLES.PR_ITEMS,
 *   prefix: prId,          // e.g. "HYE-PR-260710-07"
 * }, (prItemId) => base(TABLES.PR_ITEMS).create({ "PR Item ID": prItemId, ... }))
 * → the created record, with ID "HYE-PR-260710-07-001"
 *
 * The ID's SHAPE is not a parameter: `padLength` and `seqPrefix` come from
 * `CHILD_KINDS` in lib/idSequence.js, keyed on `Parent Table::Link Field`, so
 * "a Quotation is {PR ID}-Q##" is stated once instead of at each call
 * site. An unregistered pair throws rather than defaulting. The key is the pair
 * and not the field name alone because 7 of the 8 field names are carried by more
 * than one table on this base — see that registry for the census.
 *
 * MAX, NOT COUNT, AND WHY THAT NEEDED A SECOND QUERY (#164 follow-up). This
 * counted the length of the parent's link array, which is the next free number
 * only while nothing has been deleted — and a child is deleted on an ordinary
 * Draft re-save, not by anyone choosing to. `persistPRFromForm` creates the new
 * generation BEFORE destroying the old one, deliberately, so a failed re-save
 * never loses saved children; the consequence is that each re-save shifts the
 * sequence upward and frees the numbers below it. Measured on the live base:
 * `HYE-PR-260722-09` held exactly one PR Item, `-002`, and exactly one
 * Quotation, `-Q02`. Under count + 1 the next child of either kind was `-002` /
 * `-Q02` — a duplicate of the row already there — and for the Quotation that was
 * reachable with a mouse, since Edit and continue creates Quotations on an
 * In Review PR.
 *
 * The array holds RECORD IDS, not child IDs, so the fix read the siblings' own ID
 * field through #19's `findByRecordIds` after finding the parent — two queries, from
 * that follow-up until #684.
 *
 * SINCE #684 THE SIBLINGS ARE READ OFF THE CHILD TABLE BY THE PARENT'S OWN ID, a
 * `prefixMatch` — the one query every daily family counts with. The follow-up weighed
 * it, measured it one query and ~2x faster (112-197ms against 289-709ms) and seeing a
 * just-created sibling in 6 of 6 rounds, and refused it on two grounds that no longer
 * hold. That it would make uniqueness rest on a formula over a text field reading its
 * own writes, "a guarantee nothing else here relies on": every daily family has rested
 * on exactly that since #164, and #684 measured it across two processes — every read
 * started after the other process's write was answered held that write, on two daily
 * tables, the asset batch and `Asset Log`. And that a sibling stranded by a parent
 * that is gone could never meet a new one, because no parent's ID is minted twice:
 * the highest row of a day IS minted again once it is deleted (#335 Part D), and the
 * test base holds `HYE-AST-261015-002-001` twice — one row with no `Asset`, the
 * `Created` row of an asset deleted and registered again a minute later under its
 * number. Read by prefix that row is a sibling; the array never named it. The prefix
 * is also what keeps the read after the write at one query, where the array costs
 * the parent's find and the siblings' read every time.
 *
 * A WRONG `idField` STILL CANNOT MINT A DUPLICATE QUIETLY. A field the child table
 * does not have fails the query; one it has that holds no ID reads no siblings, and the
 * read after the write then misses the row just written and throws
 * (`readBackAfterWrite`) — where the array's reading threw on siblings that all read
 * `undefined`.
 *
 * Still NOT the child table's "{Parent} Record ID" lookup (filterByFormula on a
 * lookup). That lookup IS computed asynchronously, so counting through it
 * undercounts when siblings are created right after the parent — reproduced
 * consistently for PO Items — which is a different and real failure from the one
 * ruled out above.
 *
 * WHY `createFn` LIVES INSIDE THIS FUNCTION: reading the siblings and creating
 * the record both have to happen inside the same per-parent lock (see withKeyLock
 * in lib/airtable/client.js) for the lock to actually prevent duplicate IDs. If
 * they were two separate locked/unlocked steps, a third caller could still read a
 * stale maximum in the gap between the second caller's read finishing and its
 * create() actually landing. Wrapping caller-provided create logic in a callback
 * is what lets the lock span the whole "read siblings -> create with that ID"
 * sequence — and, since #684, the read after it, so the ID is settled before the
 * record leaves this function.
 */
export async function generateChildId(
    { parentTableName, parentRecordId, parentLinkFieldName, childTableName, prefix },
    createFn
) {
    const kind = childKind(parentTableName, parentLinkFieldName);
    const lockKey = `${parentTableName}:${parentRecordId}:${parentLinkFieldName}`;
    // The number and its shape are `nextChildId`'s, which `generateFirstChildIds`
    // below asks over no siblings at all — one composition for both (#470).
    const nextIds = (taken) => [nextChildId(kind, prefix, taken)];

    return withKeyLock(lockKey, async () => {
        const siblings = await readIds(childTableName, kind, prefix);
        const minted = nextIds(siblings.map((row) => row.id));
        const [record] = await confirmIds(
            { tableName: childTableName, kind, prefix, minted, records: [await createFn(minted[0])] },
            nextIds
        );
        return record;
    });
}

/**
 * The first child ID of each of `parents` — records the caller has just created and
 * has shown nobody — handed to `createFn` together, which creates the children
 * (#470). `parents` is `[{ prefix, childRecordIds }]`: the parent's own ID, and its
 * link array as the create that made it answered.
 *
 * NO LOCK AND NO READ, AND THE FIRST FOLLOWS FROM THE SECOND. `generateChildId`'s lock
 * exists to make reading the siblings and creating the next one a single critical
 * section; a parent created moments ago by the same invocation has no siblings to
 * read, so there is no read for a lock to join to the write. And nothing else can be
 * writing to it: its ID has been shown to nobody — a registration names what it
 * wrote only by landing on it, after this. So the registration's `Created` rows go
 * ten to a request where `generateChildId` would have spent a find and a lock per
 * asset (`docs/notes/id-generation.md` has the figures).
 *
 * THE ID IS `nextChildId` OVER NO SIBLINGS, which is `generateChildId`'s own
 * composition with nothing read, so the first child of a new parent is the ID
 * `generateChildId` would have minted for it and there is no second formula to
 * drift. **The writer shape is kept although nothing here is locked**, so every child
 * ID this module hands out still reaches a create the moment it is minted — the shape
 * `docs/notes/id-generation.md` says no narrower helper can stand in for.
 *
 * A PARENT WITH CHILDREN IS REFUSED, read off the link array the caller holds, which
 * costs no request. That emptiness is the condition the whole shape rests on, so a
 * caller handing in an older record throws here rather than minting `-001` beside a
 * `-001` that exists.
 *
 * WHAT IS LEFT, AND NOBODY HAS SEEN IT: a person who guesses an ID just minted —
 * they are sequential — and records an event on its page in the moment between the
 * parent's create and this one. `generateChildId` mints `-001` for that event too;
 * its read after its write moves it off a `Created` row that has landed by then, and
 * one that lands later is written beside it as a second `-001`, since nothing here
 * reads after this write. Before #470 the per-parent lock made that a `Created` row
 * written second instead, within one process only, which is a wrong history of
 * another kind. A parent ID minted again after the highest row of its day was deleted
 * meets its predecessor's children here the same way — the `HYE-AST-261015-002-001`
 * pair on the test base (`docs/notes/id-generation.md`) — and the app deletes no
 * asset row, which is what keeps that from recurring.
 */
export async function generateFirstChildIds({ parentTableName, parentLinkFieldName, parents }, createFn) {
    const kind = childKind(parentTableName, parentLinkFieldName);
    const childIds = parents.map(({ prefix, childRecordIds }) => {
        if ((childRecordIds || []).length > 0) {
            throw new Error(
                `generateFirstChildIds: ${prefix} already has a child in "${parentLinkFieldName}" — ` +
                    `mint it through generateChildId`
            );
        }
        return nextChildId(kind, prefix, []);
    });
    return createFn(childIds);
}
