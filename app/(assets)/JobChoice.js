"use client";

import { useRouter } from "next/navigation";
import { Choice, Field } from "@/app/components/Controls";
import { FILTERED_LISTS, axesFor } from "@/lib/listFilters";
import { ASSET_LIST_COPY as COPY } from "@/lib/assetListView";
import { ALL_JOBS, assetCategoriesPath } from "@/lib/assetRoutes";

// `All jobs` is the document lists' job picker's own word for the whole of a reader's jobs,
// read where it is built, as #509 read it: every document list carries the one job axis, so any
// of them answers. `offline/list-filters.mjs` holds that word to `lib/listFilters.js`.
const ALL_JOBS_LABEL = axesFor(FILTERED_LISTS[0]).find((axis) => axis.param === "job").words.all;

// The job an asset list stands on (#509, #520), chosen on the list alone and only where there is
// more than one job to choose between — the page asks that, and since #593 every reader chooses
// between every job. It is 1a's chip at the start of the band, the job behind a pin, since the
// files of 2026-10-23 (#566), where #519 drew `Job` and the job in the head beside `Add items`:
// `Choice`, 0l's select-only combobox, named by the field's `Job`, which it does not show. A
// category's page and an asset's drew it too, from #519 until #710, as a level of the breadcrumb
// after `Equipment & Tools`; a change there mostly landed on a kind with nothing on the new job,
// and the path names no job since (Invoices 0m.14) — the line under each title does.
//
// IT OFFERS `All jobs` FIRST AND THEN THE JOBS (#548), as the files draw it. A list starts on the
// first of the reader's own jobs by its code, and `All jobs` is every job the reader may choose
// between at once, which the address carries as `ALL_JOBS`, and which the chip says as it says a
// job. From #509 to #520 `All jobs` stood first as where every list started, and #520 took it
// away; it is back as a choice, and as the start for a reader assigned to none (#593) and for the
// office (#656).
//
// WHAT IT OFFERS AND WHAT IT HOLDS ARE THE PAGE'S, from `lib/assetListView.js:assetListScope`,
// the one judgment the page read its rows by. This file only turns a choice into an address.
//
// A CHOICE IS A NAVIGATION, AND IT ADDS A HISTORY ENTRY. The page reads only the job's assets,
// so a new job is a new read, and Back returns to the job before it. The page goes back to its
// first, since a page of one job is no page of another, and keeps what the band holds (#520),
// which the list hands it as `filters` — the search and the chips narrow whichever job the list
// stands on, and the `Job` chip's jobs only all of them (#548), so a move to one job leaves those
// behind; a list drawn with no band hands none, and this file reads nothing off the address. The
// order the list is sorted in (#540) rides in `filters` with its band. A choice of what the
// control already holds goes nowhere, which is also what keeps a blur with the list open from
// leaving the page: the pattern chooses what is under visual focus as focus leaves, and that is
// the held option until the reader moves.
export default function JobChoice({ jobs, job, filters = {} }) {
    const router = useRouter();
    const options = [{ value: ALL_JOBS, label: ALL_JOBS_LABEL }, ...jobs.map(({ id, jobCode }) => ({ value: id, label: jobCode }))];

    const choose = (next) => {
        if (!next || next === job) return;
        router.push(assetCategoriesPath(1, next, filters));
    };

    return (
        <Field label={COPY.jobLabel} labelAs="span" labelHidden>
            {/* The jobs can grow past seven, so the list stops at a lane (Invoices 0a.43, #706). */}
            <Choice look="chip" options={options} value={job ?? ""} onChange={choose} lane />
        </Field>
    );
}
