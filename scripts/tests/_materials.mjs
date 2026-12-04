// The catalog materials a verification fixture orders (#723).
//
// WHY THE CREDENTIALED TIER NEEDS ANY. Since #723 a request item names a
// catalog material: `createPRAction` refuses a row with none, PO generation
// copies each ordered item off its request item's material and links it, and the
// price cache skips an ordered item with no `Material`. A fixture without one
// therefore orders something the item axis never sees, and the script's own
// subject still passes while the material it was asserting about is simply not
// there.
//
// A RUN ORDERS CATALOG ROWS AND NEVER MAKES OR DELETES ONE. Nothing in `lib/`
// writes a `Materials` row since #723, and the catalog is reference data loaded
// from Soo's file (#722), which is in no folder of this repository — a row a
// teardown deleted would come back only by reloading the catalog. What a run
// writes on the item axis is `Material Prices`: generation upserts one per
// material and vendor of an order. Every script whose orders could write one
// declares `Purchase Orders."Material Prices"` — the far side of a price row's
// `Latest PO` — as a child of its orders' bucket, so the rows its orders priced
// go with the orders; a price row a script upserts directly is tracked in a
// bucket of its own.
//
// DISJOINT FROM EVERY DEMO SEED'S MATERIALS (`scripts/demo/_seed_materials.mjs`),
// held by `offline/seed-materials.mjs`. A seed's rows are permanent, and a verify
// run deletes the price rows its orders wrote — so a verify script ordering a
// seed's material from the seed's vendor would overwrite the demo's price row and
// then delete it. Nothing would say it had gone.
//
// HARD-CODED FOR THE SAME REASON THE SEEDS' ARE: a `Material ID` is the same on
// both bases and across a reload, so a script taking "the first two" means the
// same two every run. No catalog file is committed, so nothing offline can say
// an id exists; `resolveVerifyMaterials` throwing on one the base lacks is that
// check, before the run writes anything.

import { getMaterialsByMaterialIds } from "../../lib/airtable/materials.js";
import { getPricesForMaterials } from "../../lib/airtable/materialPrices.js";

/**
 * Twelve instrument-tubing materials, in a fixed order so a script can take
 * "the first two" and mean the same two every run.
 *
 * Twelve is more than any one script uses. They are shared rather than
 * partitioned per script: the tier is human-initiated and one run at a time, and
 * every run deletes what it made, so two scripts ordering the same material are
 * never on the base together — which is not true of the demo seeds, whose rows
 * are permanent and coexist. A script that reads what is on a material rather
 * than what it made itself either reads its own orders' ordered items or
 * measures from what it read before it wrote.
 */
export const VERIFY_MATERIAL_IDS = Object.freeze([
    "HYE-MAT-TBF-00360", // LOK Tee 1/4", SS304
    "HYE-MAT-TBF-00414", // LOK Union 1/4", SS316
    "HYE-MAT-TBF-00257", // LOK Male Connector 1/4" x 1/4", SS316L
    "HYE-MAT-TBF-00152", // LOK 90 Elbow 1/4", SS316
    "HYE-MAT-PIP-00188", // Tube 1/4", SS316L BA (FT)
    "HYE-MAT-VLV-00109", // Metering Valve 1/4"
    "HYE-MAT-TBF-00294", // LOK Nut 1/2", SS316
    "HYE-MAT-TBF-01014", // VCR Gasket 1/2"
    "HYE-MAT-TBF-00228", // LOK Ferrule Set 1/4", PTFE (SET)
    "HYE-MAT-PIP-00185", // Tube 1/4", SS304 (FT)
    "HYE-MAT-TBF-00174", // LOK End Cap 1/2", SS316L
    "HYE-MAT-TBF-00338", // LOK Reducer 1/2" x 1/4", SS304
]);

/**
 * The materials above, read in one query and one more for their prices, in
 * declared order.
 *
 * Throws on an id the catalog does not have, which is what makes hard-coding
 * safe. THROWS TOO WHEN ANY OF THEM ALREADY HAS A PRICE ROW: a run's order
 * generation would overwrite that row and its teardown then delete it, and a
 * row this run did not make is not its to delete. On a base where every run
 * cleaned up after itself there is none; one that is there is a run's leak or
 * somebody's order, and either way a person decides.
 */
export async function resolveVerifyMaterials() {
    const byId = await getMaterialsByMaterialIds([...VERIFY_MATERIAL_IDS]);

    const missing = VERIFY_MATERIAL_IDS.filter((id) => !byId.has(id));
    if (missing.length > 0) {
        throw new Error(
            `Materials: ${missing.length} Material ID(s) this fixture names are not in the ` +
            `catalog (${missing.join(", ")}). The catalog is loaded by ` +
            `scripts/import/ran/load_material_catalog_722.mjs; or fix the ids in ` +
            `scripts/tests/_materials.mjs.`
        );
    }

    const materials = VERIFY_MATERIAL_IDS.map((id) => byId.get(id));
    const priced = await getPricesForMaterials(materials.map((m) => m.id));
    if (priced.length > 0) {
        const named = priced.map((p) => `${p.id} (Latest PO ${p.latestPO[0] ?? "none"})`);
        throw new Error(
            `Material Prices: ${priced.length} row(s) already price a material this tier orders — ` +
            `${named.join(", ")}. A run would overwrite and then delete them; remove them by hand ` +
            `if they are a run's leftovers, or change the ids in scripts/tests/_materials.mjs.`
        );
    }
    return materials;
}
