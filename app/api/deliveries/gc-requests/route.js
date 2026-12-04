import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/authz";
import { withOpsLabel } from "@/lib/airtableOps";
import { readGcRequestsForDelivery } from "@/lib/gcRequest.server";

// Issue #709. Backs a GC-furnished delivery's rows: what one job asked one of its GCs for, what each
// request has received and what the GC's deliveries already hold, so a row picks a material the GC
// still owes and the form previews which requests it fills by the fill the screens read. Read once
// the delivery is marked GC-furnished and its GC is known, never as the page loads, so recording a
// vendor's delivery costs what it did — the reason #277 read the HQ tree only as a row needed it.
//
// A JOB'S, SO ASKED PER JOB: `canAccessJobDeliveries`, the rule recording the delivery answers to, inside
// `lib/gcRequest.server.js:readGcRequestsForDelivery` and before the job is read. No wrapper fits — the
// form is open to anyone assigned to the job — so the session is asked here and the job there, and the
// export is an exemption in `offline/authz-structure.mjs`. A job outside the reader's reach and a GC
// that is not the job's answer alike, as not found.
export async function GET(request) {
    return withOpsLabel("GET /api/deliveries/gc-requests", async () => {
        const user = await getActiveUser();
        if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
        const { searchParams } = new URL(request.url);
        const result = await readGcRequestsForDelivery({ user, jobRecordId: searchParams.get("job") ?? "", gcRecordId: searchParams.get("gc") ?? "" });
        if (result.refusal) return NextResponse.json({ error: "Not found." }, { status: 404 });
        return NextResponse.json(result);
    });
}
