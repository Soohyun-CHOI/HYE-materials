import Link from "next/link";
import UndrawnPage from "@/app/components/UndrawnPage";
import { requireUser } from "@/lib/authz";
import { getAllJobs } from "@/lib/airtable/jobs";
import { getGcsByRecordIds } from "@/lib/airtable/gcs";
import { jobGcs } from "@/lib/gcRequest";
import { getAllAddresses } from "@/lib/airtable/addresses";
import { getDeliveryCandidates } from "@/lib/deliveryAllocation.server";
import { accessibleJobs as jobsFor } from "@/lib/deliveryAccess";
import { CLOSED_JOB_COPY, noOpenJob, offeredJobs } from "@/lib/closedJob";
import { withOpsLabel } from "@/lib/airtableOps";
import DeliveryForm from "./DeliveryForm";

export const metadata = { title: "Record a delivery" };

/**
 * Record a delivery (#162).
 *
 * ONE PAGE. The job is a dropdown alongside the vendor and the item rather than a
 * step you navigate through first — the same shape as the invoice form, where
 * vendor and PO are selects on the one page. Everything narrows from the job:
 * the vendor picker holds only vendors that job ordered from, and the item
 * dropdown only what that vendor supplied.
 *
 * That works because getDeliveryCandidates batches ACROSS jobs — the walk down to
 * PO Items costs ~5 queries whether the viewer is on one job or all 36 — so the
 * page can hand the form every candidate ordered item at once and let it filter
 * client-side. Fetching per job would have been ~6 queries each, over 200 for an
 * Admin, which is what forced the first version to navigate.
 *
 * The candidate ordered items go to the client on purpose. lib/deliveryAllocation.js is
 * pure, so the form imports the very function the Server Action re-runs and draws
 * an accurate preview with no extra endpoint to authorize. Nothing in the payload
 * is privileged: it is the ordered items of jobs the viewer is already scoped to.
 */
// Labeled for #190 — see the note in app/prs/page.js. Measured because
// lib/deliveryAllocation.server.js's header makes a specific claim about it (~5 queries
// for all 36 jobs, batched across jobs rather than per job), and confirming or
// falsifying a written claim is worth more than a fresh number.
export default async function NewDeliveryPage() {
    return withOpsLabel("/deliveries/new", () => renderNewDeliveryPage());
}

async function renderNewDeliveryPage() {
    const user = await requireUser();

    // Entry is open to anyone assigned to the Job, plus the office — narrowed
    // through the same predicate createDeliveryAction re-checks per record, so the
    // dropdown cannot offer a job the action would then refuse. #488 — and to the
    // open jobs among them, the action asking the same of the job it is sent.
    const allJobs = await getAllJobs();
    const reachable = jobsFor(user, allJobs);
    const jobs = offeredJobs(reachable);

    if (jobs.length === 0) {
        // #488 — A READER WHOSE EVERY JOB HAS CLOSED IS ASSIGNED, so the sentence below
        // would be false for them; they are told their jobs are closed instead, and the
        // office, which may use every job, that every job is.
        const closed = noOpenJob(allJobs, reachable);
        return (
            <UndrawnPage measure="delivery">
                <h1 className="text-2xl font-semibold">Record a delivery</h1>
                <p className="mt-4 text-sm text-zinc-600">
                    {closed
                        ? CLOSED_JOB_COPY.noOpenJob.delivery[closed]
                        : "You are not assigned to any job yet, so there is nothing to record a delivery against. An Admin can add you to a job in Airtable."}
                </p>
                <Link href="/deliveries" className="mt-6 inline-block text-sm underline">
                    All deliveries
                </Link>
            </UndrawnPage>
        );
    }

    // #387 — ONE `list` FOR BOTH HALVES OF THE ADDRESS CONTROL: the label the
    // default renders under, and every option the picker offers — since #680 the
    // picked job's addresses alone, which `addressesOnJob` reads off this same list.
    // The whole table in one query is `getAllAddresses`'s own shape — the places a
    // company ships to are bounded by its sites and its suppliers — and it is what
    // `/prs/new` already pays for the same control. The DEFAULT itself costs
    // nothing: each candidate ordered item carries its order's address id already
    // (lib/deliveryAllocation.server.js), so what this buys is the words, not the answer.
    // #699 — the GCs the offered jobs work under, by the ids their rows already carry: one query
    // for every job's, none where no job is linked to a GC.
    const [{ orderedItems, vendorNameById }, addresses, gcs] = await Promise.all([
        getDeliveryCandidates(jobs),
        getAllAddresses(),
        getGcsByRecordIds(jobs.flatMap((j) => j.gcs ?? [])),
    ]);

    // #210's INVOICE CANDIDATES WERE READ HERE, for a dropdown pairing the new delivery
    // with an invoice, and went with the pairing (#640): a delivery meets an invoice
    // only through the ordered items both name, so recording one asks about no invoice.

    return (
        <UndrawnPage measure="delivery">
            <h1 className="text-2xl font-semibold">Record a delivery</h1>
            <p className="mt-1 text-sm text-zinc-600">
                What was delivered, and on which job. The app works out which order it belongs to.
            </p>

            <DeliveryForm
                // #387 — `deliveryAddress` rides along, because the picker offers
                // the addresses a JOB uses (`addressesOnJob`, #680) and that is a
                // union of `Addresses."Jobs"` and the job's own default link.
                jobs={jobs.map((j) => ({
                    id: j.id,
                    jobCode: j.jobCode,
                    jobName: j.jobName,
                    deliveryAddress: j.deliveryAddress || [],
                    gcs: jobGcs(j, gcs),
                }))}
                orderedItems={orderedItems}
                addresses={addresses}
                // A Map cannot cross the server/client boundary; a plain object can.
                vendorNames={Object.fromEntries(vendorNameById)}
            />

            <Link href="/deliveries" className="mt-8 inline-block text-sm underline">
                All deliveries
            </Link>
        </UndrawnPage>
    );
}
