import {
    base,
    TABLES,
    createRecords,
    findByFieldValues,
    findByRecordIds,
    findChildRecords,
    getLinkedRecords,
} from "./client";
import { changedSince, formulaString } from "../airtableFormula";
import { normalizeItemText } from "../typedText";
import { generateNextAssetIds } from "../idSequence.server";
import { ASSET_STATUS, isShownAsset } from "../assetStatus";
import { NOTE_MAX, keptNote } from "../assetNote";
import { SERIAL_MAX, keptSerial, serialKey } from "../assetSerial";
import { createAssetStatusMemory } from "../assetStatusMemory";

// `Assets."Last Event At"` (#540), a rollup of `Asset Log."Event At"` through `Asset Log`, `MAX(values)`:
// made by `scripts/import/ran/add_last_event_at_540.mjs` on the test base and by hand on the live one.
const LAST_EVENT_AT_FIELD = "Last Event At";

// `Assets."Serial Number"` (#601), a single line of text: made by `scripts/import/ran/add_serial_number_601.mjs` on both bases.
const SERIAL_NUMBER_FIELD = "Serial Number";


/**
 * One physical asset — the thing a QR label is stuck to (#334).
 *
 * `Asset ID` IS THE PRINTED IDENTITY, which is what makes this table's
 * primary field different in kind from every other minted ID on this base. A PR
 * ID is read on a screen and a PO ID is read on a document; this one is
 * encoded into a sticker, glued to a drill, and carried onto a site. Two rows
 * sharing it means two assets wearing the same label, and the repair is reprinting
 * both. #335 mints it, and gives it a wider daily sequence than the document
 * families because one registration can create many units at once.
 *
 * `Status` AND `Job` ARE BOTH CACHES OF THE LAST `Asset Log` ROW, written by this
 * app in the same operation as that row and never by an Airtable formula. They
 * are the same kind of value and they come from the same row: the status that
 * event left behind, and the job it happened on. lib/assetStatus.js holds the
 * first mapping — nine events against five statuses since #598, so it is a mapping
 * rather than a copy — and the job is carried straight across.
 *
 * `Job` SAYS WHERE THE ASSET IS, AND `Owner Job` WHICH JOB IT BELONGS TO (#598). #335 took the
 * owning out of `Job`'s meaning, when a scan could move an item; since #597 a scan moves nothing,
 * and since #598 a loan does: a lending puts `Job` on the job it goes to and a return puts it back
 * on `Owner Job`, which the registration writes with `Job` and nothing changes after but the
 * office's change of job (#583). `Owner Job` is no cache: no event writes it.
 *
 * IT IS REQUIRED, AND BY THIS APP RATHER THAN BY THE SCHEMA — Airtable cannot
 * make a link field required, the same limit `Invoice Items."PO Item"` lives with
 * (#278). Never empty, because every event carries a job and registration is an
 * event. Where each event's job COMES FROM is `lib/assetStatus.js:JOB_SOURCE_OF_EVENT`
 * — the actor's assignments for a registration alone — stored at that moment and never
 * looked up later. docs/notes/tools.md has why that snapshot matters.
 *
 * EVERY READER BELOW HANDS BACK ONLY THE ASSETS THE APP SHOWS (#582). A deleted asset keeps its row
 * so that its printed number stays taken (`lib/idSequence.server.js` mints the day's highest plus one), and the
 * app treats it as one that never existed, so each reader asks `isShownAsset` of what it read and
 * leaves a deleted one out: its page reads as a code no asset carries, and no list, count, search,
 * export or label run meets it. One question here, rather than one per screen, is what leaves no
 * screen to forget it; `offline/asset-deleted.mjs` holds every reader to it, and holds that nothing
 * outside this file and the mint reads the table. What a row of `Asset Categories` counts under it
 * is `lib/assetCategory.js:itemCountOf`'s, since the link array names a deleted asset too.
 */
function recordToAsset(record) {
    return {
        id: record.id,
        assetId: record.get("Asset ID"),
        // Single-record in practice, app-enforced: the Metadata API refuses
        // `prefersSingleRecordLink` on both CREATE and UPDATE (422), the same limit
        // `Invoice Items."PO Item"` lives with (and `Invoices."Delivery"` did, until
        // #640 removed it). Readers take `[0]`.
        category: record.get("Category") || [],
        status: record.get("Status"),
        job: record.get("Job") || [],
        // The job the asset belongs to (#598), single-record and app-enforced as `Job` is: the job it
        // was registered on, which it is lent from and returned to. Empty only on an asset standing
        // before #598's fill (`scripts/import/ran/fill_owner_job_598.mjs`), which nothing lends.
        ownerJob: record.get("Owner Job") || [],
        // The item's one line (#533), and the empty string where it has none: a text field
        // nobody filled is absent from the record. No reader names `fields`, so it arrives
        // with every asset read and costs none of them an operation.
        note: record.get("Note") ?? "",
        // Its maker's serial number (#601), the empty string where it has none, arriving with every
        // asset read as the note does.
        serialNumber: record.get(SERIAL_NUMBER_FIELD) ?? "",
        // Reverse-link, and the reason this record can be handed straight to
        // getAssetLogByAsset without a second parent find (#193).
        assetLog: record.get("Asset Log") || [],
        // When its latest `Asset Log` event happened (#540): a rollup Airtable keeps of the log's
        // `Event At`, so a reader has the moment without reading the log. Null for an asset with no
        // log row, which a registration whose log pass failed leaves (#449).
        lastEventAt: record.get(LAST_EVENT_AT_FIELD) ?? null,
    };
}

/**
 * One asset by its printed `Asset ID`, or null.
 *
 * THE READER A SCANNED LABEL ARRIVES AT, through `/l/[labelCode]`, which is
 * what a QR code carries and what redirects to `/assets/[assetId]` (#348),
 * putting back the `HYE-AST-` token the label drops (#411). Either way the URL
 * carries the minted id and not a record id, so the lookup is by that value —
 * nothing on the sticker knows Airtable's own identifier.
 *
 * CASE-INSENSITIVE, AND THE SECOND WAY TO THIS PAGE IS WHY (#340). The label
 * prints the id in characters a person can read alongside the QR code, which is
 * the arrangement for a symbol that has been scratched or painted over — so the
 * fallback path is somebody typing the id by hand, on a site, in gloves. This
 * lookup was a bare `=`, which #338 measured to be CASE-SENSITIVE on a text
 * field, so `hye-tl-260909-001` was a miss and the fallback amounted to asking
 * for exact capitals. `LOWER(TRIM(…))` was `getToolByName`'s comparison until #507
 * and `getMaterialByKey`'s until #723, and `normalizeItemText` collapses the internal
 * whitespace a formula cannot.
 *
 * IT DOES NOT MAKE TWO ADDRESSES FOR ONE ASSET: the page redirects a
 * non-canonical segment to the stored id, so one asset keeps one address.
 * **`/l/` canonicalizes before it hands the id over (#348)**, so traffic from a
 * label never reaches that redirect and a scan costs one hop rather than two;
 * what still reaches it is somebody typing this address directly.
 *
 * A DELETED ASSET IS NULL (#582), as a code nothing carries is, so its page and every action
 * reached by its id answer as they do for one.
 */
export async function getAssetByAssetId(assetId) {
    const records = await base(TABLES.ASSETS)
        .select({
            filterByFormula: `LOWER(TRIM({Asset ID})) = LOWER(TRIM("${formulaString(
                normalizeItemText(assetId)
            )}"))`,
            maxRecords: 1,
        })
        .firstPage();

    if (records.length === 0) return null;
    const asset = recordToAsset(records[0]);
    return isShownAsset(asset) ? asset : null;
}

/**
 * The assets holding one serial number (#601), of every kind — compared by `serialKey`, so case and
 * the spaces around it tell no two apart — or none.
 *
 * TWO CALLERS, AND ONE QUESTION EACH ASKS. The serial number's action asks whether another item of
 * the kind holds the number, as it saves (`lib/assetSerial.js:serialHolder`); and the list's search
 * asks which items carry a number its table shows none for (`readFoundElsewhereAction`, #599's
 * shape). Either way it is one query on the number alone: a link cannot be matched against a record
 * id in a formula (CLAUDE.md), so the kind is compared on the rows that come back, which are as many
 * as hold the number — none or one, where the rule has held.
 *
 * THE BASE'S VALUE IS TRIMMED AND LOWERED IN THE FORMULA, AND THE NUMBER ASKED IS KEPT AND LOWERED
 * HERE. The app writes every number kept (`updateAssetSerialNumber`), so the formula's `TRIM` is for a
 * value typed in Airtable's own grid. One page of a hundred rows is read and no more, one request: a
 * number a hundred items hold is no question either caller has.
 *
 * A DELETED ASSET IS NOT HANDED BACK (#582), as no reader here hands one back: its number is no
 * item's, and the search finds it on no job. A retired one is, since it still holds its number.
 */
export async function getAssetsBySerialNumber(serialNumber) {
    const key = serialKey(serialNumber);
    if (key === "") return [];
    const records = await base(TABLES.ASSETS)
        .select({ filterByFormula: `LOWER(TRIM({Serial Number})) = "${formulaString(key)}"`, maxRecords: 100 })
        .firstPage();
    return records.map(recordToAsset).filter(isShownAsset);
}

/**
 * Each asset's `Status`, its `Asset ID`, its `Last Event At` and its `Serial Number`, by record id, as
 * this server keeps them between views (#560, #541, #540, #601).
 *
 * `/asset-categories` IS THE CALLER: it counts each kind by status, and finds an item by the id
 * its label prints (#541); the ids are the assets its scope stands on, off link arrays it has
 * already read. `lib/assetStatusMemory.js` is the whole judgment — what is kept, the question
 * about changes every call asks, the overlap, the bound, a read shared — and its header says
 * why; this is the base it is handed.
 *
 * ONE MEMORY FOR THE PROCESS, MADE WHEN THIS MODULE LOADS, which is what makes it a memory: one
 * made per call would meet every asset for the first time on every view, and the list would
 * read every status every time, as it did. It lives as long as the server instance does —
 * between requests on a Vercel instance, gone with a deployment.
 *
 * TWO READS, EACH OF THE FOUR FIELDS ALONE. An asset the memory has not met, or holds past its
 * bound, is read a hundred to a query — Airtable's page, one request each — and the question
 * about changes is one query: `changedSince` on the status, the id and the serial number, so an id somebody edits by
 * hand shows on the next view as a status does, and any asset whose `Last Event At` is past the
 * moment, which Airtable computes and so modifies nothing the first half sees (#540). Neither names
 * the other fields: the list takes each asset's job and kind off the link arrays, so the `Asset Log`
 * array that grows with every event does not ride along. **The `Asset ID` and the moment cost
 * neither read a request (#541, #540)**: a field more on a row is not a row more, and a hundred rows
 * are one request whatever each carries. **Nor does the serial number (#601)**, which the list finds an
 * item by on what it stands on, as it finds one by its id.
 *
 * `getAssetsByRecordIds` was this list's reader from #339 until #560: every asset in scope, every
 * field, fifty to a query on every view. The name is the export's reader since #553, a hundred to
 * a query and only on a press.
 *
 * A DELETED ASSET IS LEFT OUT OF THE ANSWER (#582), which the list counts nowhere, as it counts an
 * id the base did not resolve. The memory itself keeps its status — the question about changes
 * hands it over the moment a deletion lands — so it is not read again for being missing.
 */
export async function getAssetStatuses(recordIds) {
    const kept = await statusMemory(recordIds);
    return new Map([...kept].filter(([, facts]) => isShownAsset(facts)));
}

const STATUS_FIELD = "Status";
const ASSET_ID_FIELD = "Asset ID";
// What the memory asks about by its modification: the status the list counts by and the id and the
// serial number it finds by (#541, #601).
const MODIFIED_FIELDS = [STATUS_FIELD, ASSET_ID_FIELD, SERIAL_NUMBER_FIELD];
// What it reads: those, and the moment the list sorts by (#540), which Airtable computes and the
// question therefore asks by its value (`changedSince`'s `momentsAfter`).
const KEPT_FIELDS = [...MODIFIED_FIELDS, LAST_EVENT_AT_FIELD];

function recordToStatus(record) {
    return {
        id: record.id,
        status: record.get(STATUS_FIELD),
        assetId: record.get(ASSET_ID_FIELD),
        lastEventAt: record.get(LAST_EVENT_AT_FIELD) ?? null,
        serialNumber: record.get(SERIAL_NUMBER_FIELD) ?? "",
    };
}

// The process's one memory (see `getAssetStatuses`), handed the base.
const statusMemory = createAssetStatusMemory({
    readByIds: async (recordIds) =>
        (await findByRecordIds(TABLES.ASSETS, recordIds, { fields: KEPT_FIELDS, perQuery: 100 })).map(recordToStatus),
    readChangedSince: async (moment) =>
        (
            await base(TABLES.ASSETS)
                .select({ filterByFormula: changedSince(MODIFIED_FIELDS, moment, { momentsAfter: [LAST_EVENT_AT_FIELD] }), fields: KEPT_FIELDS })
                .all()
        ).map(recordToStatus),
});

/**
 * Many assets by record id, whole — a hundred to a query, each query when `pace` lets it go
 * (#553).
 *
 * THE TOOLS & EQUIPMENT EXPORT IS A CALLER, and it reads every asset on what the list stands
 * on: the second sheet needs each one's printed id, note and `Asset Log` array, and the `Status`
 * that comes with them is what both sheets count by, so the status memory's question would be a
 * request more for nothing (`lib/assetListExport.js`). A hundred is Airtable's page, so a query
 * of more would pay a second request; 643 assets are seven. Whole, since no reader of an asset
 * names its fields and the note arrives with every one (#533). The order is the table's, and
 * an id that does not resolve is no row — the export counts what it read, as the list counts
 * what the memory holds.
 *
 * AND A KIND'S PAGE SINCE #540, which reads every item of the kind on what it stands on, sorts
 * them and draws one page: a sort by their latest event or their printed id needs each one's
 * moment and id before the page is cut. A hundred to a query keeps the page at one asset read up
 * to a hundred items on the scope, where `findChildRecords`' fifty would read twice from fifty-one;
 * the page counts and pages what was read. A deleted asset is not handed back (#582), so neither
 * caller counts, draws or exports one.
 */
export async function getAssetsByRecordIds(recordIds, { pace } = {}) {
    return (await findByRecordIds(TABLES.ASSETS, recordIds, { perQuery: 100, pace })).map(recordToAsset).filter(isShownAsset);
}

/**
 * Many assets by PRINTED id, batched — one query per 50 (#353).
 *
 * THE LABELS' READ IS THE CALLER (#457), `/tool-items/labels` UNTIL THEN, AND THE
 * PRINTED ID IS WHAT IT HAS. A label run is named by the ids a registration minted or
 * a person read off a sticker, so the reader beside this one —
 * `getAssetByAssetId` — would be one query per label, which is exactly the
 * per-record shape #193 forbids. There is no parent
 * whose reverse-link would serve instead, since a printed id names no parent, so
 * this is `findByFieldValues`' second call site on the same reasoning CLAUDE.md
 * records for `getMaterialPrice`.
 *
 * **IT DOES NOT PRESERVE THE ARGUMENT'S ORDER AND IT DOES NOT THROW ON A MISS**,
 * which is where it parts from `findChildRecords`. A `filterByFormula` `OR` returns
 * rows in the table's own order, and a printed id that resolves to nothing is a
 * reachable state rather than a bug: somebody typed one, or a link was edited. The
 * caller matches the rows back onto its own list and says which ids it could not
 * find — the labels' dialog names them rather than printing a short run in silence.
 * A deleted asset is one of those (#582): no label is drawn for a number the app treats as
 * carried by nothing.
 */
export async function getAssetsByAssetIds(assetIds) {
    const records = await findByFieldValues(TABLES.ASSETS, "Asset ID", assetIds);
    return records.map(recordToAsset).filter(isShownAsset);
}

/**
 * The assets of one category, via the parent's reverse-link (#339).
 *
 * `rowIds` — the parent's link array, when the caller already holds the `Asset Categories`
 * record; omitting it costs one extra operation and behaves identically. A slice of that array
 * is a legitimate argument too. `findChildRecords` keeps the array's order and throws on an id
 * that does not resolve, and both hold for a slice.
 *
 * `scripts/tests/verify-tools-schema-334.mjs` IS THE CALLER. A category's page read its page of
 * assets through this, a slice of the link array cut before anything was fetched, from #339 until
 * #540, which sorts every item of the kind before cutting the page and so reads them all through
 * `getAssetsByRecordIds`, a hundred to a query. A deleted asset is left out of the answer (#582),
 * as every reader here leaves one.
 */
export async function getAssetsByCategory(categoryRecordId, { rowIds } = {}) {
    const records = rowIds
        ? await findChildRecords(TABLES.ASSETS, rowIds)
        : await getLinkedRecords(TABLES.ASSET_CATEGORIES, categoryRecordId, "Assets", TABLES.ASSETS);
    return records.map(recordToAsset).filter(isShownAsset);
}

/**
 * Register `count` physical assets of one kind (#335).
 *
 * THE MINT AND THE CREATE ARE ONE FUNCTION, which is structural rather than a
 * choice. `generateNextAssetIds` calls its callback INSIDE the per-prefix
 * lock, because reading the highest sequence and writing the rows that claim it
 * have to be one critical section — a helper that returned ids for the caller to
 * use would hand them out with the lock already released. So there is no "issue
 * an id" function to be had, here or anywhere else in lib/idSequence.server.js.
 *
 * ONE QUERY FOR THE WHOLE BATCH, and the ids are contiguous. That is what the
 * plural generator buys: minting one at a time would re-read the day's rows per
 * asset, and two people registering at once would interleave their numbers. The
 * read after the write is one more query for the whole batch too (#684), and a
 * batch it moves moves whole, so the ids stay contiguous.
 *
 * TEN TO A REQUEST, ONE REQUEST AT A TIME, AND ALL OF IT INSIDE THE LOCK (#470).
 * `createRecords` writes the rows in Airtable's batches and returns only once
 * nothing it sent is still in flight, a failed request's read-back included — so
 * the day-prefix lock is held until every row this registration will ever write has
 * landed or been counted out, and a second registration in this process reads the
 * day's ids after them. **It was one row per request until #470**, when the shape
 * that was obviously correct was also the one that cost a registration of ten
 * thirty-four requests; `lib/airtableBatch.js` keeps what made it correct — the
 * rows in id order, a failure stopping the rest — and says why the batches cannot
 * be sent together.
 *
 * NOTHING ROLLS BACK, AND THE RETURN SHAPE SAYS SO. A request that fails leaves
 * the rows before it standing, because undoing them would delete ids the daily
 * counter has already spent and a later registration would then re-issue them
 * — `nextSequence` is MAX + 1, so the gap a failure leaves costs nothing while a
 * reused number costs two labels on two assets. **A failed request is read back by
 * its minted ids before it is counted**, so `created` is every asset the base
 * holds, a lost answer's included, in id order; `failure` is what stopped it, or
 * null. #338 decides what to say about the rest, which is the count less these.
 *
 * `Status` COMES FROM lib/assetStatus.js AND NEVER FROM A LITERAL: registration is
 * the `Created` event, and `statusAfterEvent` says that leaves the asset
 * `In stock`. The first `Asset Log` row is #338's to write, in the same action —
 * `lib/airtable/assetLog.js:createFirstAssetLogEntries` since #470.
 */
export async function createAssets({ categoryRecordId, jobRecordId, count }) {
    if (!categoryRecordId) throw new Error("createAssets: a Category is required");
    // App-enforced, since Airtable cannot make a link field required. Refused here
    // rather than at the form alone: an asset with no job reaches no screen.
    if (!jobRecordId) throw new Error("createAssets: a Job is required");

    // The rows go back to the mint as they landed, and become assets only once it has
    // returned them (#684): it reads the day again after the write and moves a batch
    // another registration's collided with, so an id read off a row before then could
    // be one no row carries.
    const { written, failure } = await generateNextAssetIds(count, (assetIds) =>
        createRecords(TABLES.ASSETS, "Asset ID", assetIds, (assetId) => ({
            "Asset ID": assetId,
            Category: [categoryRecordId],
            Status: ASSET_STATUS.IN_STOCK,
            Job: [jobRecordId],
            // The job it is registered on is the job it belongs to (#598).
            "Owner Job": [jobRecordId],
        }))
    );
    return { created: written.map(({ record }) => recordToAsset(record)), failure };
}

/**
 * Move the two cached fields onto the `Asset Log` row that was just written (#362).
 *
 * ONE CACHE OF ONE ROW, WHICH IS WHY THIS IS ONE FUNCTION AND NOT TWO. `Status`
 * and `Job` are both the last log row's — the status that event left behind and
 * the job it happened on — so writing one without the other is an asset
 * describing two different moments. They go in one update, which is also one
 * operation.
 *
 * IT DOES NOT WRITE THE LOG ROW AND MUST NOT. `createAssetLogEntry`'s own header
 * carries the argument from the other side: Airtable has no cross-table
 * transaction, so the row and the cache are two writes whichever way they are
 * arranged, and hiding one inside the other would make a pair that can half-fail
 * look atomic. The caller owns the ordering, and #338 and #362 are the two
 * callers that have one.
 *
 * THE STATUS COMES FROM `statusAfterEvent` AND NEVER FROM A LITERAL, the rule
 * `createAssetLogEntry` already has for `Event` and `createEditLogEntry` for
 * `Field`. `Status` is a singleSelect written with no `typecast`, so a value
 * outside the option list fails the write rather than minting another choice
 * off the color palette — and the Metadata API cannot repair an option list
 * afterwards (422, measured), so failing loudly is the only recovery there is.
 *
 * IT TAKES A JOB RECORD ID RATHER THAN DEFAULTING, because `Job` is required and
 * app-enforced: every event carries one, so an update with none is a caller bug
 * and not a blank to write.
 */
export async function updateAssetCache({ assetRecordId, status, jobRecordId }) {
    if (!assetRecordId) throw new Error("updateAssetCache: an Asset is required");
    if (!status) throw new Error("updateAssetCache: a Status is required");
    if (!jobRecordId) throw new Error("updateAssetCache: a Job is required");

    const [record] = await base(TABLES.ASSETS).update([
        {
            id: assetRecordId,
            fields: {
                Status: status,
                Job: [jobRecordId],
            },
        },
    ]);
    return recordToAsset(record);
}

/**
 * Move an asset to another job (#583), its `Job` and its `Owner Job` together (#598) — the office's
 * change of an asset nothing has happened to, whose `Created` entry `assetLog.js:updateCreatedEntryJob`
 * moves first.
 *
 * BOTH, BECAUSE THE CHANGE PUTS A REGISTRATION RIGHT. An asset whose history holds its `Created`
 * entry alone was registered on the wrong job, so the job it belongs to was wrong with it; one write
 * moves the two, and they cannot part here. Nothing else writes `Owner Job` but the registration.
 *
 * NOT `updateAssetCache`, WHICH WRITES THE STATUS TOO. The change records no event, so nothing
 * moves the status, and an asset whose status does not read as its one entry would have it (an
 * `Out` beside a lone `Created` row is on the test base) keeps it as it stands: putting that right
 * is no part of moving a job. Like the cache, it takes a job rather than defaulting one.
 */
export async function updateAssetJob({ assetRecordId, jobRecordId }) {
    if (!assetRecordId) throw new Error("updateAssetJob: an Asset is required");
    if (!jobRecordId) throw new Error("updateAssetJob: a Job is required");

    const [record] = await base(TABLES.ASSETS).update([{ id: assetRecordId, fields: { Job: [jobRecordId], "Owner Job": [jobRecordId] } }]);
    return recordToAsset(record);
}

/**
 * Write an asset's note (#533), or clear it with the empty string.
 *
 * ONE OF THE TWO FIELDS OF `Assets` NO EVENT WRITES, `updateAssetSerialNumber`'s the other (#601).
 * It is not a cache of the log — a note is no event, so no `Asset Log` row comes with it and
 * `Status` and `Job` are left as they are — which is why this is a writer of its own rather than a
 * third field in `updateAssetCache`.
 *
 * IT REFUSES A NOTE THE ACTION SHOULD NOT HAVE HANDED IT: one longer than `NOTE_MAX` or not
 * tidied the way `keptNote` keeps one. The dialog asks first and the action asks again, and
 * this is where a value that reaches the base is held, `createAssetLogEntry`'s posture toward a
 * blank job (#363).
 *
 * A CLEARED NOTE IS WRITTEN AS NULL, which empties the field; the empty string is what the
 * mapper reads back for it.
 */
export async function updateAssetNote({ assetRecordId, note }) {
    if (!assetRecordId) throw new Error("updateAssetNote: an Asset is required");
    if (typeof note !== "string" || note !== keptNote(note) || note.length > NOTE_MAX) {
        throw new Error(`updateAssetNote: ${JSON.stringify(note)} is not a note this app keeps — see lib/assetNote.js`);
    }

    const [record] = await base(TABLES.ASSETS).update([
        {
            id: assetRecordId,
            fields: { Note: note === "" ? null : note },
        },
    ]);
    return recordToAsset(record);
}

/**
 * Write an asset's serial number (#601), or clear it with the empty string.
 *
 * THE OTHER FIELD OF `Assets` NO EVENT WRITES, beside the note's, and a writer of its own for the
 * note's reason: no `Asset Log` row comes with it, and `Status` and `Job` are left as they are.
 *
 * IT REFUSES A NUMBER THE ACTION SHOULD NOT HAVE HANDED IT: one longer than `SERIAL_MAX` or not kept
 * the way `keptSerial` keeps one, `updateAssetNote`'s posture. Whether another item of the kind
 * holds it is the action's question, asked under its lock just before this (`serialHolder`), since
 * a writer that read again would be a second read the action has already made.
 *
 * A CLEARED NUMBER IS WRITTEN AS NULL, which empties the field; the empty string is what the mapper
 * reads back for it.
 */
export async function updateAssetSerialNumber({ assetRecordId, serialNumber }) {
    if (!assetRecordId) throw new Error("updateAssetSerialNumber: an Asset is required");
    if (typeof serialNumber !== "string" || serialNumber !== keptSerial(serialNumber) || serialNumber.length > SERIAL_MAX) {
        throw new Error(`updateAssetSerialNumber: ${JSON.stringify(serialNumber)} is not a serial number this app keeps — see lib/assetSerial.js`);
    }

    const [record] = await base(TABLES.ASSETS).update([
        {
            id: assetRecordId,
            fields: { [SERIAL_NUMBER_FIELD]: serialNumber === "" ? null : serialNumber },
        },
    ]);
    return recordToAsset(record);
}
