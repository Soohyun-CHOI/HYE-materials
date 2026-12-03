import Link from "next/link";
import UndrawnPage from "@/app/components/UndrawnPage";
import { requireUser } from "@/lib/authz";
import { getAllJobs } from "@/lib/airtable/jobs";
import { accessibleJobs } from "@/lib/deliveryAccess";
import { CLOSED_JOB_COPY, noOpenJob, offeredJobs } from "@/lib/closedJob";
import { getAllVendors } from "@/lib/airtable/vendors";
import { getActiveUsers } from "@/lib/airtable/users";
import { getCategoryTree } from "@/lib/airtable/materialCategories";
import { getAllAddresses } from "@/lib/airtable/addresses";
import { getDraftsByRequester } from "@/lib/airtable/purchaseRequests";
import { loadPRDraft } from "@/lib/prDraft";
import { getRetroactiveFormFacts } from "@/lib/retroactiveRequest.server";
import PRForm from "./PRForm";
import { withOpsLabel } from "@/lib/airtableOps";

export const metadata = { title: "New Purchase Request" };

// Labeled for #190 by #224, the sweep across every entry point that opened no
// scope. An outer wrapper, so the page's own logic keeps its indentation, and
// the route TEMPLATE, so repeated loads aggregate into one row.
export default async function NewPRPage(props) {
    return withOpsLabel("/prs/new", () => renderNewPRPage(props));
}

async function renderNewPRPage({ searchParams }) {
    const user = await requireUser();

    // The whole category tree, once (#355). It joins this Promise.all rather
    // than being fetched per level: Airtable pages at 100 so 777 rows is 8 list
    // operations, and a per-level shape cannot beat that because the first level
    // needs 39 distinct values and Airtable has no DISTINCT — see
    // getCategoryTree for the measurement. What the cost is bounded by is the
    // catalog, never the number of requests this base has seen.
    // #385 — ONE MORE LIST, AND IT IS THE WHOLE COST OF THE ADDRESS CONTROL.
    // `getAllAddresses` is the table in one query, bounded by this company's
    // sites and its suppliers rather than by activity — the `Vendors` and `Asset Categories`
    // shape — so the picker's two groups and the job's own default both come out
    // of memory. The job's default itself costs nothing at all: `getAllJobs`
    // already carries `deliveryAddress` (#384). Measured on this render: 14
    // operations before, 15 after.
    const [jobs, vendors, users, categories, addresses] = await Promise.all([
        getAllJobs(),
        getAllVendors(),
        getActiveUsers(),
        getCategoryTree(),
        getAllAddresses(),
    ]);

    const { draft: draftParam } = await searchParams;

    // The Requester's own saved Drafts, most-recent first (Created At, #105):
    // the base's Drafts, narrowed by getDraftsByRequester to the ones this
    // reader requested and never anyone else's (#248). Fetched on every load:
    // #74's "Open a saved draft" list needs the full set, and #73's resume
    // prompt needs the most recent.
    const drafts = await getDraftsByRequester(user.id);

    // Issue #74 — lightweight row labels for the list modal, built entirely
    // from getDraftsByRequester's fields (Job code and Vendor name resolved from the
    // already-loaded lists) so listing costs no extra per-draft fetches.
    const draftList = drafts.map((d) => ({
        prId: d.prId,
        createdAt: d.createdAt,
        jobCode: jobs.find((j) => j.id === d.job?.[0])?.jobCode || null,
        vendorName: vendors.find((v) => v.id === d.vendor?.[0])?.vendorName || null,
        total: d.totalAmount ?? d.itemsSubtotal ?? 0,
    }));

    // Which Draft (if any) to hydrate into the form:
    //  - ?draft=<prId>: an explicit pick from the #74 list. Resolve it from
    //    the user's OWN drafts (a forged id for someone else's PR simply
    //    won't match) and auto-hydrate without the resume prompt — the user
    //    already chose it.
    //  - otherwise, on a genuine re-entry: offer the most-recent Draft via
    //    the #73 resume prompt. (Submitting no longer bounces back here — it
    //    redirects to the new PR's detail page, #121 — so there's no
    //    post-submit reload of this page to suppress.)
    const chosenDraft = draftParam
        ? drafts.find((d) => d.prId === draftParam) || null
        : drafts[0] || null;
    const autoResume = Boolean(draftParam && chosenDraft);

    // loadPRDraft (#72) hydrates the full form-state shape — the single load
    // path shared by #73's resume and #74's list pick alike.
    const initialDraft = chosenDraft ? await loadPRDraft(chosenDraft.prId) : null;
    const draftLabel = initialDraft
        ? {
              prId: initialDraft.prId,
              createdAt: chosenDraft.createdAt,
              jobCode: jobs.find((j) => j.id === initialDraft.jobId)?.jobCode || null,
              vendorName: vendors.find((v) => v.id === initialDraft.vendorId)?.vendorName || null,
              itemCount: initialDraft.items.length,
          }
        : null;

    // #639 — THE JOBS A REQUEST MAY GO ON ARE `canAccessJobDeliveries`'S, through
    // `accessibleJobs`: a requester's own `Assigned Jobs`, and every job for the office
    // and the President. That function is the app's one "may this person act on this
    // job" — a retroactive request is raised from an invoice on it too (#674) — and
    // `docs/notes/naming.md` records why its name still says deliveries. The
    // actions ask the same of the job a save or a submission names, so this list
    // is what the screen offers and not what the server trusts.
    //
    // THE READER'S OWN COME FIRST, AND FOR A REQUESTER THEY ARE ALL THERE IS: the office
    // keeps the grouping it had, its own jobs above the rest, and a requester's
    // `otherJobs` is empty, which the form draws as one ungrouped list. Nothing here costs
    // a query — `getAllJobs` is the read the page already made, and `requireUser()` has
    // returned the record `assignedJobs` and the two flags sit on.
    //
    // #488 — AND THE OPEN ONES AMONG THEM (`lib/closedJob.js`), with a line saying why when
    // every job the reader may use has closed.
    const reachableJobs = accessibleJobs(user, jobs);
    const offered = offeredJobs(reachableJobs);
    const noOpenJobAs = noOpenJob(jobs, reachableJobs);
    const assignedJobIds = new Set(user.assignedJobs || []);
    const myJobs = offered.filter((j) => assignedJobIds.has(j.id));
    const otherJobs = offered.filter((j) => !assignedJobIds.has(j.id));
    // A DRAFT OPENED HERE CAN HOLD A JOB THE READER IS NO LONGER OFFERED — written before
    // #639 on any job, or on one the office has since taken them off. The form shows it,
    // as a choice that cannot be picked again, because a control showing some other job
    // over the draft's own would be a screen contradicting its draft; saving
    // or submitting it is refused, in words saying to pick one of their own.
    const unofferedJob = initialDraft?.jobId
        ? (jobs.find((j) => j.id === initialDraft.jobId && !reachableJobs.includes(j)) ?? null)
        : null;
    // #488 — THE DRAFT OPENED HERE KEEPS THE JOB IT STANDS ON ONCE THAT JOB HAS CLOSED. The
    // form offers it while it edits that draft and no other — a reader who declines the
    // resume prompt is writing a new request, which a closed job is not offered to — and
    // the actions ask the same of the draft a save re-targets.
    const heldJobId = initialDraft?.jobId || null;
    const heldClosed = reachableJobs.find((j) => j.id === heldJobId && !offered.includes(j)) ?? null;
    const heldJob = heldClosed
        ? { ...heldClosed, mine: assignedJobIds.has(heldClosed.id), draftRecordId: initialDraft.recordId }
        : null;

    // #674 — A RETROACTIVE DRAFT'S INVOICE, and what each invoice item its rows cover charges
    // beyond an order, for the form's line under each row. Read only for such a draft: its
    // invoice, the invoice's items and their coverage (`lib/retroactiveRequest.server.js`), so
    // every other load of this page costs what it did.
    const retroactive = initialDraft?.invoiceRecordId ? await getRetroactiveFormFacts(initialDraft) : null;

    return (
        <UndrawnPage measure="document">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold">New Purchase Request</h1>
                <Link href="/prs" className="text-sm underline">
                    View all PRs
                </Link>
            </div>

            <PRForm
                // Remount when the opened Draft changes: a query-only
                // navigation (?draft=<prId>) reconciles the same client
                // component in place, so without a changing key its useState
                // seed initializers wouldn't re-run for the newly picked draft.
                key={autoResume ? `draft-${chosenDraft.prId}` : "new"}
                myJobs={myJobs}
                otherJobs={otherJobs}
                unofferedJob={unofferedJob}
                heldJob={heldJob}
                noOpenJobNotice={noOpenJobAs ? CLOSED_JOB_COPY.noOpenJob.request[noOpenJobAs] : null}
                vendors={vendors}
                users={users}
                categories={categories}
                addresses={addresses}
                initialDraft={initialDraft}
                draftLabel={draftLabel}
                autoResume={autoResume}
                draftList={draftList}
                retroactive={retroactive}
            />
        </UndrawnPage>
    );
}
