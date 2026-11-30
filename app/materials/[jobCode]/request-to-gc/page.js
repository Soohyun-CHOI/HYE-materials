import Link from "next/link";
import UndrawnPage from "@/app/components/UndrawnPage";
import { requireUser } from "@/lib/authz";
import { withOpsLabel } from "@/lib/airtableOps";
import { getAllJobs } from "@/lib/airtable/jobs";
import { getCategoryTree } from "@/lib/airtable/materialCategories";
import { isClosed } from "@/lib/closedJob";
import { GC_REQUEST_COPY } from "@/lib/gcRequest";
import { INVENTORY_COPY, canAccessJobInventory, inventoryPath } from "@/lib/materialStock";
import RequestToGcForm from "./RequestToGcForm";

/**
 * Record a request to GC on a job (#693): material the GC furnishes, asked for on the GC's own site,
 * recorded here so it counts as ordered on the job. The material is named through HQ's catalog as a
 * purchase request names an item and a delivery names one recorded with no order (#277) — the four
 * levels, then the size, maker and unit — and found or made on that identity, since a material the
 * GC furnishes may be one no order on the base has ever named. Then how much, the day the GC was
 * asked, the GC's own number for the request and a note. Recording it arrives on the material's page
 * on the job, where the request stands with what it has not yet received.
 *
 * ITS OWN PAGE RATHER THAN A FORM ON THE JOB'S LIST, because the catalog is the whole tree in one
 * read (`getCategoryTree`, eight operations) and the list should not pay it on every view. Built
 * before its design, in `UndrawnPage`, as the inventory's other screens are.
 *
 * WHO: the readers the job's inventory admits (`canAccessJobInventory`), each of whom may record. A
 * job outside the reader's reach reads as one that does not exist; a closed job says so in place of
 * the form, since a closed job takes no new request, and reads no catalog.
 */
export default async function RequestToGcPage(props) {
    return withOpsLabel("/materials/[jobCode]/request-to-gc", () => renderRequestToGcPage(props));
}

async function renderRequestToGcPage({ params }) {
    const user = await requireUser();
    const { jobCode } = await params;
    const code = decodeURIComponent(jobCode);
    const job = (await getAllJobs()).find((candidate) => candidate.jobCode === code) ?? null;

    if (!job || !canAccessJobInventory(user, job.id)) {
        return (
            <UndrawnPage measure="list">
                <h1 className="text-2xl font-semibold">{INVENTORY_COPY.notFound.job}</h1>
                <Link href="/materials" className="mt-6 inline-block text-sm underline">
                    {INVENTORY_COPY.notFound.back}
                </Link>
            </UndrawnPage>
        );
    }

    const closed = isClosed(job);
    const categories = closed ? [] : await getCategoryTree();

    return (
        <UndrawnPage measure="list">
            <Link href={inventoryPath(job.jobCode)} className="text-sm underline">
                {INVENTORY_COPY.material.back(job.jobCode)}
            </Link>
            <h1 className="mt-4 text-2xl font-semibold">{GC_REQUEST_COPY.open}</h1>
            <p className="mt-1 text-sm text-zinc-600">{job.jobCode}</p>
            {closed ? (
                <p className="mt-6 text-sm">{GC_REQUEST_COPY.closedJob(job.jobCode)}</p>
            ) : (
                <>
                    <p className="mt-4 max-w-2xl text-sm text-zinc-700">{GC_REQUEST_COPY.lead(job.jobCode)}</p>
                    <RequestToGcForm jobRecordId={job.id} categories={categories} />
                </>
            )}
        </UndrawnPage>
    );
}
