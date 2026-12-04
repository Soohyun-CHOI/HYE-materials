import UndrawnPage from "@/app/components/UndrawnPage";
import { requireAdmin } from "@/lib/authz";
import { getAllJobs } from "@/lib/airtable/jobs";
import { offeredJobs } from "@/lib/closedJob";
import { JOB_DIVISION_COPY as COPY, divisionLevelNames, divisionTree } from "@/lib/jobDivision";
import { readJobDivisions } from "@/lib/jobDivision.server";
import { withOpsLabel } from "@/lib/airtableOps";
import { AddDivisionForm, DivisionRow, LevelNamesForm } from "./DivisionForms";

export const metadata = { title: COPY.title };

/*
 * The office's divisions page (#730): a job's levels and the divisions on each. Where it stands until
 * the office's page for its jobs (#487) takes it in — under `/admin/jobs`, beside the form that makes a
 * job, reached by its address as every office form is (`lib/navigation.js`). `/admin` is open on every
 * build, production's too (`lib/openScreens.js`), so the office keeps the live base's divisions here.
 *
 * THE JOB IS NAMED IN THE ADDRESS, `?job={Job Code}`, picked from the open jobs: a closed job's
 * divisions are kept as they stand (`lib/jobDivision.js`), so it is not offered, the shape every new
 * choice of a job has (`lib/closedJob.js`). A code no open job holds says so under the picker.
 *
 * WHAT IT READS: the reader, every job — the list the picker offers and the chosen job's row, with its
 * level names and division ids — and that job's divisions, one query per 50.
 */
export default async function JobDivisionsPage(props) {
    return withOpsLabel("/admin/jobs/divisions", () => renderJobDivisionsPage(props));
}

async function renderJobDivisionsPage({ searchParams }) {
    const { authorized } = await requireAdmin();
    if (!authorized) {
        return (
            <UndrawnPage measure="notice">
                <p>Not authorized. This page is Admin-only.</p>
            </UndrawnPage>
        );
    }

    const { job: asked } = await searchParams;
    const jobCode = typeof asked === "string" ? asked : "";
    const jobs = offeredJobs(await getAllJobs()).sort((a, b) => (a.jobCode || "").localeCompare(b.jobCode || ""));
    const job = jobCode ? (jobs.find((candidate) => candidate.jobCode === jobCode) ?? null) : null;
    const levelNames = job ? divisionLevelNames(job) : [];
    const tree = job ? divisionTree(await readJobDivisions(job)) : [];

    return (
        <UndrawnPage measure="document">
            <h1 className="text-2xl font-semibold">{COPY.title}</h1>
            <p className="mt-2 text-sm text-zinc-600">{COPY.intro}</p>

            <form method="get" className="mt-6">
                <label htmlFor="job" className="block text-sm font-medium">
                    {COPY.job}
                </label>
                <div className="mt-1 flex items-center gap-2">
                    <select id="job" name="job" defaultValue={job?.jobCode ?? ""} className="w-full rounded border border-zinc-300 px-3 py-2">
                        <option value="" disabled>
                            {COPY.chooseJob}
                        </option>
                        {jobs.map((candidate) => (
                            <option key={candidate.id} value={candidate.jobCode}>
                                {candidate.jobCode} — {candidate.jobName}
                            </option>
                        ))}
                    </select>
                    <button type="submit" className="rounded border border-zinc-300 px-3 py-1.5 text-sm">
                        {COPY.open}
                    </button>
                </div>
                {jobCode && !job ? <p className="mt-1 text-sm text-red-700">{COPY.noJob(jobCode)}</p> : null}
            </form>

            {job ? (
                <div key={job.id}>
                    <section className="mt-8 border-t border-zinc-200 pt-6">
                        <h2 className="text-lg font-semibold">{COPY.levels}</h2>
                        <LevelNamesForm jobRecordId={job.id} levelNames={levelNames} />
                    </section>

                    {levelNames.length > 0 ? (
                        <section className="mt-8 border-t border-zinc-200 pt-6">
                            <h2 className="text-lg font-semibold">{levelNames[0]}</h2>
                            {tree.length === 0 ? <p className="mt-2 text-sm text-zinc-600">{COPY.noDivisionsYet}</p> : null}
                            <ul className="mt-3 space-y-4">
                                {tree.map(({ division, children }) => (
                                    <li key={division.id}>
                                        <DivisionRow jobRecordId={job.id} division={{ id: division.id, name: division.name }} />
                                        {levelNames.length > 1 ? (
                                            <div className="mt-2 ml-6 border-l border-zinc-200 pl-4">
                                                <h3 className="text-sm font-medium">{COPY.under(levelNames[1], division.name)}</h3>
                                                {children.length === 0 ? <p className="mt-1 text-sm text-zinc-600">{COPY.noDivisionsYet}</p> : null}
                                                <ul className="mt-2 space-y-2">
                                                    {children.map((child) => (
                                                        <li key={child.id}>
                                                            <DivisionRow jobRecordId={job.id} division={{ id: child.id, name: child.name }} />
                                                        </li>
                                                    ))}
                                                </ul>
                                                <div className="mt-2">
                                                    <AddDivisionForm jobRecordId={job.id} parentId={division.id} levelName={levelNames[1]} />
                                                </div>
                                            </div>
                                        ) : null}
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-4">
                                <AddDivisionForm jobRecordId={job.id} levelName={levelNames[0]} />
                            </div>
                        </section>
                    ) : null}
                </div>
            ) : null}
        </UndrawnPage>
    );
}
