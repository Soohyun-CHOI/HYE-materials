"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/authz";
import { withOpsLabel } from "@/lib/airtableOps";
import { GC_REQUEST_COPY } from "@/lib/gcRequest";
import { recordGcRequest } from "@/lib/gcRequest.server";
import { inventoryPath, readQty } from "@/lib/materialStock";
import { todayIn } from "@/lib/materialTransit";

const REFUSALS = GC_REQUEST_COPY.refusals;

/**
 * Record a request to GC on a job (#693). A `requireUser()` exemption, `issueMaterialsAction`'s: who
 * may is `canAccessJobInventory` for the job the form names — an Admin on every job, a site manager on
 * their own — asked by `recordGcRequest` per record, which no role wrapper covers; it also refuses a
 * job closed since the page was drawn, and a GC that is not the job's (#699). The reader's today is
 * their own zone's, sent with the press, so a day requested can't be later than theirs.
 *
 * EVERY CALL SITE BINDS THE RETURN (`useActionState`), so a refusal returns `{ error }`. A request that
 * stood arrives on its material's page on the job (#321). A job closed since the form was drawn is said
 * over a fresh render, which draws the page without its form (#378).
 */
export async function recordGcRequestAction(prevState, formData) {
    return withOpsLabel("recordGcRequestAction", async () => {
        const user = await requireUser();
        let result;
        try {
            result = await recordGcRequest({
                user,
                jobRecordId: String(formData.get("jobRecordId") ?? ""),
                gcRecordId: String(formData.get("gcRecordId") ?? ""),
                gcMaterialCode: String(formData.get("gcMaterialCode") ?? ""),
                materialRecordId: String(formData.get("materialRecordId") ?? ""),
                categoryCode: String(formData.get("categoryCode") ?? ""),
                size: String(formData.get("size") ?? ""),
                maker: String(formData.get("maker") ?? ""),
                unit: String(formData.get("unit") ?? ""),
                qty: readQty(formData.get("qty")),
                requestedDate: String(formData.get("requestedDate") ?? ""),
                today: todayIn(String(formData.get("timeZone") ?? "")),
                gcRequestCode: String(formData.get("gcRequestCode") ?? ""),
                notes: String(formData.get("notes") ?? ""),
            });
        } catch (error) {
            console.error("recordGcRequestAction failed", error);
            return { error: REFUSALS.failed };
        }
        // Outside the try, since a redirect is thrown.
        if (result.ok) redirect(inventoryPath(result.job.jobCode, result.materialRecordId));
        if (result.refusal === "closed") {
            refresh();
            return { error: REFUSALS.closed(result.job?.jobCode) };
        }
        // #699 — the job's GCs changed since the page was drawn: drawn again with them, or without
        // the form where none is left (#378). The form keeps what was typed.
        if (result.refusal === "no-gc" || result.refusal === "not-the-jobs-gc") {
            refresh();
            const words = REFUSALS[result.refusal];
            return { error: typeof words === "function" ? words(result.job?.jobCode) : words };
        }
        // A GC's number refused carries its own sentence (`lib/gcMaterialCode.server.js`).
        if (result.error) return { error: result.error };
        return { error: REFUSALS[result.refusal] ?? REFUSALS.failed };
    });
}
