import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/authz";
import { getCategoryTree } from "@/lib/airtable/materialCategories";
import { getMaterialKeys } from "@/lib/airtable/materials";
import { withOpsLabel } from "@/lib/airtableOps";

// Issue #277. Backs the delivery form's `Record without an order`: the catalog an item recorded
// with no order is named through, as `/prs/new` names one, and every material's identity key, so
// the form says the design's first sentence — no order on the job has the item — only where it is
// true. It exists so that choice costs the PAGE nothing: most deliveries are recorded against an
// order and never reach it, and the tree alone is eight operations (`getCategoryTree`). The same
// shape and reason as `GET /api/jobs` (#272), and the label puts the cost in its own row.
//
// ANY READER WITH A SESSION, AS THE FORM IS. Whoever may record a delivery is anyone assigned to a
// job, and nothing here is a job's: the catalog is HQ's and the keys are of materials `/prices`
// lists to every reader. So the gate is the session alone, which no wrapper is — `withAdminApi`
// would refuse the site staff the form exists for — and the export is an exemption in
// `offline/authz-structure.mjs`.
export async function GET() {
    return withOpsLabel("GET /api/deliveries/catalog", async () => {
        const user = await getActiveUser();
        if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
        const [categories, materials] = await Promise.all([getCategoryTree(), getMaterialKeys()]);
        return NextResponse.json({ categories, materials });
    });
}
