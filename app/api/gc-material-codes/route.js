import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/authz";
import { withOpsLabel } from "@/lib/airtableOps";
import { lookupGcMaterialCode } from "@/lib/gcMaterialCode.server";

// Issue #699. Backs the GC's number on the request to GC's page — and a GC-furnished delivery's rows
// until #709, which ask no number: which materials a GC's number stands for — one, or several since
// #725 — so the form offers them as it is typed and asks no category. DISPLAY ONLY — the writer reads
// the number again (`lib/gcMaterialCode.server.js`). Three operations whatever the GCs or the
// materials number: the session, the number, and its materials in one query.
//
// ANY READER WITH A SESSION, AS `GET /api/deliveries/catalog` IS, AND FOR ITS REASON. The form is
// open to readers no role names — a site manager on their job — so no wrapper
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
