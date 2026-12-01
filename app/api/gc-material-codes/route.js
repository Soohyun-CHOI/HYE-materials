import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/authz";
import { withOpsLabel } from "@/lib/airtableOps";
import { lookupGcMaterialCode } from "@/lib/gcMaterialCode.server";

// Issue #699. Backs the GC's number on the request to GC's page and on a GC-furnished delivery's rows:
// which material a GC's number stands for, so the form names it as it is typed and asks no category.
// DISPLAY ONLY — the two writers read the number again (`lib/gcMaterialCode.server.js`). Three
// operations whatever the GCs or the materials number: the session, the number, and its material.
//
// ANY READER WITH A SESSION, AS `GET /api/deliveries/catalog` IS, AND FOR ITS REASON. Both forms are
// open to readers no role names — a site manager on their job, anyone assigned to one — so no wrapper
// fits, and nothing returned is a job's: a GC's number is the GC's, and the material it names is one
// `/prices` lists to every reader. So the session is the whole gate, and the export is an exemption in
// `offline/authz-structure.mjs`.
export async function GET(request) {
    return withOpsLabel("GET /api/gc-material-codes", async () => {
        const user = await getActiveUser();
        if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
        const { searchParams } = new URL(request.url);
        return NextResponse.json(await lookupGcMaterialCode({ gcRecordId: searchParams.get("gc") ?? "", code: searchParams.get("code") ?? "" }));
    });
}
