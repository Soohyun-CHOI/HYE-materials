import { base, TABLES, findByRecordIds } from "./client";
import { formulaString } from "../airtableFormula";
import { DIVISION_LEVEL_NAME_FIELDS } from "../jobDivision";

/**
 * #730 — what a job says of its divisions: the names it gives its levels, level 1 first, and its
 * `Job Divisions` rows on both levels. Every row a select here returns already carries all three, so
 * a caller pays no query for them; what they mean is `lib/jobDivision.js`'s.
 */
function divisionsOf(record) {
    return {
        divisionLevel1Name: record.get(DIVISION_LEVEL_NAME_FIELDS[0]) ?? "",
        divisionLevel2Name: record.get(DIVISION_LEVEL_NAME_FIELDS[1]) ?? "",
        jobDivisions: record.get("Job Divisions") || [],
    };
}

/**
 * Find a job by its Job Code (human-entered, not backend-generated —
 * readability in the link-picker UI matters more than machine-uniqueness).
 * Returns null if not found.
 */
export async function getJobByCode(jobCode) {
    const records = await base(TABLES.JOBS)
        .select({
            filterByFormula: `{Job Code} = "${formulaString(jobCode)}"`,
            maxRecords: 1,
        })
        .firstPage();

    if (records.length === 0) return null;

    const record = records[0];
    return {
        id: record.id,
        jobCode: record.get("Job Code"),
        jobName: record.get("Job Name"),
        businessUnit: record.get("Business Unit"),
        pic: record.get("PIC"),
        manager: record.get("Manager"),
        deliveryAddress: record.get("Delivery Address"),
    };
}

/**
 * Find a job by its Airtable record ID — needed wherever a link only
 * surfaces the linked record ID rather than display text (e.g. Purchase
 * Requests.Job, which callers read as `pr.job[0]`), and PO generation
 * needs the Job's PIC/Manager to default Purchase Orders."Our PIC"/"Our
 * Manager". Returns null if not found.
 */
export async function getJobByRecordId(recordId) {
    const record = await base(TABLES.JOBS).find(recordId);
    if (!record) return null;

    return {
        id: record.id,
        jobCode: record.get("Job Code"),
        jobName: record.get("Job Name"),
        businessUnit: record.get("Business Unit"),
        pic: record.get("PIC"),
        picPhone: record.get("PIC Phone"),
        picEmail: record.get("PIC Email"),
        manager: record.get("Manager"),
        managerPhone: record.get("Manager Phone"),
        managerEmail: record.get("Manager Email"),
        // #384 — the job's DEFAULT delivery address, and the only address field
        // left on this table. `Alternate Delivery Address` was the second slot and
        // is gone: a job uses as many addresses as it needs and they are reached
        // from `Addresses."Jobs"`, so adding a third place to ship to no longer
        // means adding a field. `lib/jobAddresses.js:addressesOnJob` is the one
        // rule that reads both links together.
        deliveryAddress: record.get("Delivery Address"),
        // Issue #162 — reverse-links, core link data with no propagation lag
        // (see client.js:getLinkedRecords), so exposing them costs no extra
        // fetch. `purchaseRequests` (#708) is the first step of the Job -> PRs ->
        // PO Items walk that finds a Job's ordered items, since PO Items carries
        // no Job of its own; `deliveries` is what the deliveries list reads.
        purchaseRequests: record.get("Purchase Requests") || [],
        deliveries: record.get("Deliveries") || [],
        // #675 — the job's `Material Log` rows, the reverse link the inventory reads the
        // job's stock from; the issue action re-reads it here after its write.
        materialLog: record.get("Material Log") || [],
        // #677 — the Sent rows sending material to this job, which another job's rows are: what
        // is in transit to it is read from these.
        materialLogAsDestination: record.get("Material Log (as Destination)") || [],
        // #693 — the job's requests to GC and the cancels of them, which the inventory counts as
        // ordered; a cancel re-reads them here around its write.
        gcRequestLog: record.get("GC Request Log") || [],
        // #699 — the GCs the job works under, linked by the office. A request to GC and a
        // GC-furnished delivery name one of them; the writes read this row and refuse another.
        gcs: record.get("GCs") || [],
        // #488 — the day the job's work ended, or null while it is open. What a closed
        // job may still be chosen for is `lib/closedJob.js`'s: the delivery's write
        // reads this row and refuses a closed job by it.
        closedDate: record.get("Closed Date") ?? null,
    };
}

/**
 * List all Jobs — used to populate the Job picker on the PR creation form.
 */
export async function getAllJobs() {
    const records = await base(TABLES.JOBS).select().all();

    return records.map((record) => ({
        id: record.id,
        jobCode: record.get("Job Code"),
        jobName: record.get("Job Name"),
        // #488 — the day the job's work ended, or null while it is open, on the same
        // terms as the arrays below: this select passes no `fields`, so it is already on
        // every record and costs no query. Every choice of a job asks it through
        // `lib/closedJob.js`, and nothing else reads it.
        closedDate: record.get("Closed Date") ?? null,
        // Issue #162 — two reverse-links the delivery surfaces read. This select
        // passes no `fields`, so Airtable already returns both on every record:
        // exposing them costs no query and saves one per Job, which is what the
        // callers would otherwise have paid to find the same ids. `purchaseRequests`
        // (#708) is the first step of the Job -> PRs -> POs -> PO Items walk, and
        // having it here is what lets that walk batch across every accessible Job
        // at once instead of per Job. The duplicate warning on /prs/new reads it too.
        purchaseRequests: record.get("Purchase Requests") || [],
        deliveries: record.get("Deliveries") || [],
        // #675 — the job's `Material Log` rows, on the same terms: the inventory screens read a
        // job's stock from these and its deliveries, so the job's own row hands both over.
        materialLog: record.get("Material Log") || [],
        // #677 — the Sent rows sending material to this job, on the same terms: what is in
        // transit to the job is read from these, with no query to find them.
        materialLogAsDestination: record.get("Material Log (as Destination)") || [],
        // #693 — the job's requests to GC and the cancels of them, on the same terms: the inventory
        // counts what is requested as ordered, with no query to find the rows.
        gcRequestLog: record.get("GC Request Log") || [],
        // #699 — the GCs the job works under, on the same terms: the request to GC's page and the
        // delivery form offer them with no query to find them.
        gcs: record.get("GCs") || [],
        // #384 — the job's default address, on the same terms: this select passes
        // no `fields`, so the link array is already on every record and exposing it
        // costs no query. `/addresses/new` reads it beside `Addresses."Jobs"` to
        // list what a job already ships to, which is the pair `addressesOnJob`
        // takes the union of.
        deliveryAddress: record.get("Delivery Address") || [],
        // #509 — the assets on the job, on the same terms: the reverse link of
        // `Assets."Job"`, which is where an asset IS now, so the asset lists take a
        // reader's scope off these arrays before reading a single asset
        // (`lib/assetListView.js:assetListScope`).
        assets: record.get("Assets") || [],
        // #598 — the assets the job owns, on the same terms: the reverse link of `Assets."Owner Job"`.
        // One it owns that is not among `assets` stands on another job, lent, which the owner's kind
        // pages and export show as on loan with no read of its own, and which keeps its kind's row on
        // the owner's list (`lib/assetListView.js:assetListScope`).
        ownedAssets: record.get("Assets (as Owner)") || [],
        // #730 — the job's divisions and its levels' names, on the same terms: the divisions page
        // takes the job it opens from this list, with no read of its own.
        ...divisionsOf(record),
    }));
}

/**
 * #730 — the job whose divisions a write changes, by the record id its form sends, or null for an id
 * that is no `Jobs` row. A select scoped to the table, not `find`, which hands back another table's row
 * for its id (#440): the id comes from the browser.
 */
export async function getJobForDivisions(recordId) {
    const [record] = await findByRecordIds(TABLES.JOBS, [recordId]);
    if (!record) return null;
    return {
        id: record.id,
        jobCode: record.get("Job Code"),
        closedDate: record.get("Closed Date") ?? null,
        ...divisionsOf(record),
    };
}

/**
 * #730 — writes the names a job gives its levels, `fields` keyed by the two field names; an empty name
 * clears the level. The batch form, so an id of another table is refused (#444).
 */
export async function setJobDivisionLevelNames(jobRecordId, fields) {
    await base(TABLES.JOBS).update([{ id: jobRecordId, fields }]);
}

/**
 * Create a new Job record. PIC/Manager Phone/Email are Lookups via
 * PIC/Manager — never set them directly, they're read-only.
 */
export async function createJob({
                                     jobCode,
                                     jobName,
                                     businessUnit,
                                     picUserId,
                                     managerUserId,
                                     deliveryAddressId,
                                 }) {
    const record = await base(TABLES.JOBS).create({
        "Job Code": jobCode,
        "Job Name": jobName,
        "Business Unit": businessUnit,
        PIC: picUserId ? [picUserId] : [],
        Manager: managerUserId ? [managerUserId] : [],
        "Delivery Address": deliveryAddressId ? [deliveryAddressId] : [],
    });

    return { id: record.id, jobCode: record.get("Job Code") };
}
