import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/authz";
import { getMaterialCatalog } from "@/lib/materialCatalog.server";
import { withOpsLabel } from "@/lib/airtableOps";

// Issue #723. Backs every material picker (`app/components/MaterialPicker.js`): the whole
// materials catalog, its rows and its categories, fetched as a picker first opens, so a screen
// that names no material costs nothing for it. Kept by `lib/materialCatalog.server.js`, so a
// request reads the session alone unless the catalog has gone from the cache. It took the place of
// `GET /api/deliveries/catalog` (#277), which handed the delivery form the HQ tree #723 retired.
//
// ANY READER WITH A SESSION, AS EVERY FORM THAT PICKS A MATERIAL IS. Whoever raises a request or
// records a delivery is anyone assigned to a job, and nothing here is a job's: the catalog is the
// company's and every material in it is one `/prices` may list to every reader. So the gate is the
// session alone, which no wrapper is — `withAdminApi` would refuse the site staff the pickers exist
// for — and the export is an exemption in `offline/authz-structure.mjs`.
export async function GET() {
    return withOpsLabel("GET /api/material-catalog", async () => {
        const user = await getActiveUser();
        if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
        return NextResponse.json(await getMaterialCatalog());
    });
}
