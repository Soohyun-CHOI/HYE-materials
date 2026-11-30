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

import { base, TABLES, findByRecordIds, withKeyLock } from "./airtable/client";
import { prefixMatch } from "./airtableFormula";
import {
    ID_KINDS,
    childKind,
    dailyIdPrefix,
    formatSequentialIds,
    nextChildId,
    nextSequence,
} from "./idSequence";

/**
 * Mint `count` consecutive `{TOKEN}-{date}-{seq}` IDs for one family and hand
 * them to `createFn`, which creates the records. Every generator below is this
 * function with a different table.
 *
 * ONE LOCK, ONE QUERY, N IDS — AND THAT IS WHY IT TAKES A COUNT (#335). An asset
 * registration creates many assets at once, and minting them one at a time
 * is wrong twice over. It costs a lock acquisition and a full day-prefix query
 * PER ITEM, and that query grows with the day, so a warehouse arriving on the
 * first day of use is quadratic. Worse, it is not contiguous: two people
 * submitting together interleave, so one registration's assets come back
 * with another's numbers scattered through them. Holding the critical section
 * across the whole batch fixes both, and `withKeyLock` supports it — the lock is
 * held until the callback settles, whatever the callback does.
 *
 * WHAT IT DOES NOT FIX is the residual `withKeyLock` has everywhere: it
 * serializes within ONE process or invocation only (see client.js), so two
 * concurrent Vercel invocations can still read the same highest sequence and
 * both create. That window is the same one all seven families have lived with;
 * what differs for assets is the repair, since a duplicate there is two
 * labels already stuck to two assets. No distributed lock is built here — that
 * would be new machinery against a risk this base has hit only when two
 * processes were started at one instant on purpose (#675, docs/notes/id-generation.md)
 * — and the frontend disable-on-click guard remains the other half.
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
 * highest sequence and mint the same ID.
 */
async function mintDailyIds(tableName, kind, count, createFn) {
    const prefix = dailyIdPrefix(kind, new Date());
    const lockKey = `${tableName}:${prefix}`;

    return withKeyLock(lockKey, async () => {
        const records = await base(tableName)
            .select({
                filterByFormula: prefixMatch(kind.idField, prefix),
                fields: [kind.idField],
            })
            .all();

        const seq = nextSequence(
            records.map((record) => record.get(kind.idField)),
            prefix
        );
        return createFn(formatSequentialIds(prefix, seq, count, { padLength: kind.padLength }));
    });
}

/**
 * The singular, which is what five of the six families want: one ID, handed to a
 * `createFn` that creates one record.
 *
 * IT DELEGATES RATHER THAN DUPLICATING, and that direction is forced rather than
 * chosen. `scripts/tests/offline/id-sequence.mjs` asserts this file builds
 * EXACTLY ONE `filterByFormula` and that it is a bare `prefixMatch` call — so a
 * batch helper with a query of its own fails CI, correctly: two queries for one
 * rule is how the two drift.
 */
async function mintDailyId(tableName, kind, createFn) {
    return mintDailyIds(tableName, kind, 1, ([id]) => createFn(id));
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
 * needing its own printed label. `createFn` receives the whole array and creates
 * the rows inside the lock; what it does with a partial failure is the caller's
 * (#338), and a gap left by one is free — `nextSequence` is MAX + 1, so nothing
 * re-issues the numbers a failed create skipped.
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
 * calls `createFn(childId)` to create the record and returns whatever it returns.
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
 * The array holds RECORD IDS, not child IDs, so the highest sequence is not
 * readable from it; the siblings' own ID field has to be fetched. That is the
 * second query, batched through #19's `findByRecordIds` (one request per 50
 * siblings), and it is the whole cost of the fix.
 *
 * WHY THE PARENT'S ARRAY AND NOT A `prefixMatch` ON THE CHILD TABLE, which would
 * be ONE query and measured ~2x faster (112-197ms against 289-709ms). Not
 * because it lagged — it was measured seeing a just-created sibling in 6 of 6
 * rounds. Because of what each option makes ID uniqueness DEPEND on. Reading the
 * array depends on a link being visible on both sides immediately, which this
 * function already depended on before the change, which client.js records as
 * measured, and which `canViewPR` clauses 5-6 also rest on. Filtering the child
 * table would newly make uniqueness depend on the search index being
 * read-your-writes consistent for a plain text field — a guarantee nothing else
 * here relies on, and one that only a negative measurement of a timing window
 * supports. The one thing the filter is genuinely better at, seeing an ORPHANED
 * sibling whose parent link is gone, stopped mattering when #164 made the parent's
 * own ID no longer re-mintable: no future parent carries a dead parent's ID, so a
 * stranded child ID can never collide with a new sibling.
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
 * sequence.
 */
export async function generateChildId(
    { parentTableName, parentRecordId, parentLinkFieldName, childTableName, prefix },
    createFn
) {
    const kind = childKind(parentTableName, parentLinkFieldName);
    const lockKey = `${parentTableName}:${parentRecordId}:${parentLinkFieldName}`;

    return withKeyLock(lockKey, async () => {
        const parentRecord = await base(parentTableName).find(parentRecordId);
        const childRecordIds = parentRecord.get(parentLinkFieldName);
        const siblingRecordIds = Array.isArray(childRecordIds) ? childRecordIds : [];

        const siblings = await findByRecordIds(childTableName, siblingRecordIds, {
            fields: [kind.idField],
        });
        const siblingIds = siblings.map((record) => record.get(kind.idField));

        // A wrong `idField` reads undefined off every sibling, which would look
        // exactly like a childless parent and mint a duplicate — the defect this
        // function was just fixed for. Every child gets an ID at creation, so a
        // parent with siblings none of which has one is not a real state.
        if (siblings.length > 0 && siblingIds.every((id) => id === undefined)) {
            throw new Error(
                `generateChildId: none of ${siblings.length} sibling(s) in "${childTableName}" ` +
                    `carries a "${kind.idField}" — check CHILD_KINDS in lib/idSequence.js`
            );
        }

        // The number and its shape are `nextChildId`'s, which `generateFirstChildIds`
        // below asks over no siblings at all — one composition for both (#470).
        return createFn(nextChildId(kind, prefix, siblingIds));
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
 * parent's create and this one. `generateChildId` mints `-001` for that event too,
 * and this create would then write a second `-001`. Before #470 the per-parent lock
 * made that a `Created` row written second instead, within one process only, which
 * is a wrong history of another kind.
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
