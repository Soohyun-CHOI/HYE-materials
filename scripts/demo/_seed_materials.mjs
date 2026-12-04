// How a demo seed picks a material, and how it proves it did (#723).
//
// WHY A SHARED MODULE RATHER THAN A FEW LINES IN EACH SEED. Six scripts create
// request items today and a seventh will be written eventually; a rule copied
// into six files teaches the seventh author nothing, because there is nothing
// to notice the absence of. A helper every seed CALLS is visible by its absence,
// and `scripts/tests/offline/seed-materials.mjs` reads the call sites and fails
// on a seed that creates items without going through it. That is
// `scripts/tests/_fixtures.mjs` and `offline/fixture-cleanup.mjs` one directory
// over, deliberately: the cleanup contract had the same problem and this is the
// shape that solved it.
//
// WHAT THE HOLE ACTUALLY IS. `createItem` accepts a row with no material and
// must keep doing so — a Draft saves without per-item validation (#72), and a
// row with nothing picked yet is a legitimate state a requester can save. So
// nothing in the service layer can refuse the shape a forgetful seed produces,
// and since #723 such a row orders nothing a screen can count: generation links
// each ordered item to its request item's material, and the price cache skips
// an ordered item with none. The refusal therefore lives where the knowledge is:
// this module knows how many material-less rows a seed MEANT to make, and the
// check knows the seed has to say.
//
// EVERY MATERIAL IS A ROW OF THE CATALOG, AND NO SEED MAKES OR DELETES ONE.
// Since #723 nothing in `lib/` writes a `Materials` row: the catalog is loaded
// from Soo's file (#722), which is in no folder of this repository, so a row a
// seed deleted would come back only by reloading it. A seed orders catalog rows
// and its cleanup deletes what it wrote — its requests, its orders and the
// `Material Prices` rows its orders' generation upserted — and never a material.
//
// ONE SLICE PER SEED, WHICH MAKES THE SCENARIO BOUNDARY STRUCTURAL.
// `seed_full_demo.mjs`'s own header records why scenarios must not share a
// material: allocation matches delivery candidates on the `Material` link (#18),
// so two scenarios on one material become each other's candidates and scramble
// the allocation each is trying to show. Giving each seed its own materials,
// disjoint from every other seed's and from the credentialed tier's
// (`scripts/tests/_materials.mjs`), means no two seeds can collide either, and a
// verify run's teardown never deletes a price row a seed's order wrote.
//
// THE IDS ARE HARD-CODED RATHER THAN CHOSEN AT RUN TIME, because
// `reset_demo.mjs` is run repeatedly between rehearsals and the seed prints a
// WHERE TO LOOK guide naming records. Two runs that pick different materials
// produce two different demos. A `Material ID` is the same on both bases and
// across a reload of the catalog, where a record id is neither.
//
// NO CATALOG FILE IS COMMITTED, so nothing offline can say an id exists: the
// offline check holds each id's shape and that no two lists share one, and
// `resolveSeedMaterials` throwing on an id the base lacks is the existence check,
// before the seed writes anything.

import { getMaterialsByMaterialIds } from "../../lib/airtable/materials.js";
import { getItemsByPR } from "../../lib/airtable/prItems.js";
import { materialCopy } from "../../lib/materialIdentity.js";

/**
 * The catalog materials each seed orders, keyed by the seed's own filename, by
 * `Material ID`.
 *
 * EXACTLY THE IDS EACH SEED USES, and the offline check asserts the lists are
 * disjoint rather than trusting the comment: an id in two lists, or in a list
 * and the credentialed tier's, is a failing check rather than two seeds
 * scrambling each other's allocation on the base.
 */
export const SEED_MATERIALS = Object.freeze({
    // One per scenario item, each of the kind its scenario's story names.
    "seed_full_demo.mjs": Object.freeze([
        "HYE-MAT-VLV-00101", // Gate Valve 3/4" 800#, A105
        "HYE-MAT-FST-00303", // Wedge Anchor 1/2" x 4-1/4"
        "HYE-MAT-SUP-00216", // Strut Channel 1-5/8" x 1-5/8" x 20 ft
        "HYE-MAT-FST-00176", // Hex Bolt 3/4"-10 x 4", SS304
        "HYE-MAT-FST-00090", // Flat Washer 1/2"
        "HYE-MAT-VLV-00049", // Butterfly Valve 6" 150#
        "HYE-MAT-VLV-00072", // Check Valve 2" 150#
        "HYE-MAT-VLV-00033", // Ball Valve 2" 150#
        "HYE-MAT-VLV-00106", // Globe Valve 2" 150#
        "HYE-MAT-SUP-00136", // Pipe Shoe / Saddle 4" x 2"
        "HYE-MAT-SUP-00201", // Square Washer 1/2"
        "HYE-MAT-GSK-00084", // RF Gasket 8" 150#, EPDM
        "HYE-MAT-FST-00289", // U-Bolt 4" x 1/2"
        "HYE-MAT-PIP-00113", // Pipe 3" SCH10, A53 Gr.B (FT)
        "HYE-MAT-FTG-00115", // 90 Elbow 3" 150#
        "HYE-MAT-FTG-00691", // Reducing Tee 3" x 1-1/2" SCH10S
        "HYE-MAT-IST-00020", // Pressure Gauge
        "HYE-MAT-DCT-00416", // Spiral Duct Pipe 8" (FT)
        "HYE-MAT-SUP-00144", // Plate / Sheet 12" x 12" x 3/8", SS304
        "HYE-MAT-ELE-00001", // Conduit Hub Connector 1-1/2"
        "HYE-MAT-VLV-00029", // Ball Valve 2", A351 CF8M (Cast SS316)
        "HYE-MAT-ELE-00004", // Hook-Up Wire 18 AWG (FT)
        "HYE-MAT-ELE-00015", // Terminal Lug
        "HYE-MAT-ELE-00008", // Junction Box 910 x 610 x 255 mm
        "HYE-MAT-FST-00211", // Nut 3/8"-16
        "HYE-MAT-FTG-00424", // Coupling 2" 3000#
        "HYE-MAT-SUP-00168", // Rigid Pipe Clamp 4"
        "HYE-MAT-FST-00273", // Threaded Rod 1/2"-13 x 10 ft
        "HYE-MAT-SUP-00038", // Clevis Hanger 3"
        "HYE-MAT-FLG-00065", // Blind RF Flange 6" 150#
        "HYE-MAT-FLG-00191", // Weld Neck RF Flange 4" 150#
        "HYE-MAT-FLG-00145", // Slip-On RF Flange 6" 150#
        "HYE-MAT-CIV-00027", // Insulation Sheet / Roll 48" x 18 ft x 2" (ROLL)
        "HYE-MAT-SUP-00205", // Structural Steel 2-1/2" x 2-1/2" x 3/8" (FT)
        "HYE-MAT-SUP-00166", // Post Base 1-5/8" x 1-5/8"
        "HYE-MAT-FST-00260", // Stud Bolt 5/8"-11 x 2-1/2", A193 B7
        "HYE-MAT-FST-00082", // Drop-In Anchor 1/2"
        "HYE-MAT-PIP-00221", // Tube 3/4", Copper (Type M) (FT)
    ]),
    // Ten fittings of one line, one per order the delivery-status chips need.
    "seed_delivery_status_166.mjs": Object.freeze([
        "HYE-MAT-FLG-00136", // Slip-On RF Flange 3" 150#
        "HYE-MAT-GSK-00076", // RF Gasket 3" 150#, PTFE
        "HYE-MAT-FTG-00146", // 90 LR Elbow 3" SCH10S
        "HYE-MAT-FTG-00869", // Tee 3" SCH10S
        "HYE-MAT-FTG-00423", // Coupling 2" 150#
        "HYE-MAT-FTG-00581", // Nipple 3/4" x 4" SCH40S
        "HYE-MAT-FTG-00929", // Union 3" 3000#
        "HYE-MAT-FTG-00218", // Bushing 3" x 1-1/2" 150#
        "HYE-MAT-FTG-00255", // Cap 2" SCH10S
        "HYE-MAT-FTG-00634", // Plug 1/4"
    ]),
    // Three PVC fittings of one size, one per order on the job.
    "seed_order_breakdown_237.mjs": Object.freeze([
        "HYE-MAT-FTG-00118", // 90 Elbow 3" SCH80, PVC
        "HYE-MAT-FTG-00871", // Tee 3" SCH80, PVC
        "HYE-MAT-FTG-00259", // Cap 3" SCH80, PVC
    ]),
    // A pipe sold by the foot and an elbow sold each.
    "seed_over_delivery_165.mjs": Object.freeze([
        "HYE-MAT-PIP-00094", // Pipe 2" SCH40, A53 Gr.B Galvanized (FT)
        "HYE-MAT-FTG-00147", // 90 LR Elbow 3" STD, Carbon Steel
    ]),
    // A pipe, a valve and a hanger, each searched for by its own word.
    "seed_material_prices.mjs": Object.freeze([
        "HYE-MAT-PIP-00098", // Pipe 2" SCH40, PVC (FT)
        "HYE-MAT-VLV-00035", // Ball Valve 2" SCH80, PVC
        "HYE-MAT-SUP-00037", // Clevis Hanger 3/4"
    ]),
    // Anchoring hardware for the backlog's two orders.
    "seed_po_backlog_176.mjs": Object.freeze([
        "HYE-MAT-FST-00076", // Bolt & Nut Set 1"-8 x 8-1/2", SS 18-8 (SET)
        "HYE-MAT-FST-00003", // Anchor Rod 1-1/4" x 23"
    ]),
});

const EVERY_SEED_ID = new Set(Object.values(SEED_MATERIALS).flat());

/**
 * The catalog rows a seed's ids name, keyed by `Material ID`, in one query.
 *
 * Throws on an id no seed's list holds, which keeps a seed from ordering a
 * material outside its slice, and on one the catalog lacks — which is what makes
 * hard-coding safe. A row deleted or renumbered in Airtable stops the seed before
 * it writes rather than after.
 */
export async function resolveSeedMaterials(materialIds) {
    const wanted = Array.from(new Set(materialIds));
    const unlisted = wanted.filter((id) => !EVERY_SEED_ID.has(id));
    if (unlisted.length > 0) {
        throw new Error(
            `${unlisted.join(", ")}: in no list of scripts/demo/_seed_materials.mjs — a seed ` +
            `orders only the materials its own slice names.`
        );
    }

    const byId = await getMaterialsByMaterialIds(wanted);
    const missing = wanted.filter((id) => !byId.has(id));
    if (missing.length > 0) {
        throw new Error(
            `Materials: ${missing.length} Material ID(s) this seed names are not in the ` +
            `catalog (${missing.join(", ")}). The catalog is loaded by ` +
            `scripts/import/ran/load_material_catalog_722.mjs; or fix the ids in ` +
            `scripts/demo/_seed_materials.mjs.`
        );
    }
    return byId;
}

/**
 * One seed item, in the shape a request form's row has: the material's link,
 * its name as the frozen `Item Name`, and its `Unit` — the copy
 * `lib/materialIdentity.js:materialCopy` makes when a requester picks the row —
 * plus whatever the scenario adds (`qty`, `unitPrice`, `remark`).
 *
 * THE UNIT IS THE MATERIAL'S AND A SCENARIO DOES NOT PASS ONE. The cache skips an
 * ordered item whose unit is not its material's (#723), so a row carrying another
 * would order a material `/prices` never shows; and the request form offers no
 * unit to change.
 */
export function itemForMaterial(material, rest = {}) {
    return { ...materialCopy(material), ...rest };
}

/**
 * Whether a seed has run before, asked of a material its first request orders.
 *
 * A REQUEST ITEM NAMING THE MATERIAL IS THE MARK, because the material row is
 * the catalog's and exists whether or not the seed ever ran. Since the slices
 * are disjoint, a request item on one of a seed's own materials is one that
 * seed wrote, unless somebody ordered it by hand during a rehearsal — which is
 * this seed's record too, by the same skip-if-exists logic the seeds had when
 * the mark was a `Materials` row they made.
 */
export function hasBeenOrdered(material) {
    return (material?.prItems?.length ?? 0) > 0;
}

/**
 * Prove the requests this seed made carry the materials it meant them to.
 *
 * THE COUNT IS THE ASSERTION AND `allowMissing` IS NOT AN ESCAPE HATCH. A seed
 * that means every row to have a material passes 0, which reads as a claim
 * rather than a waiver. A seed demonstrating a Draft row saved with nothing
 * picked passes the number it meant to leave and says why in `why`. Anything
 * else is the forgetful case this module exists to catch, and the run fails
 * before somebody reads the base and believes it.
 *
 * Reads each request and its items through `getItemsByPR`, two reads a request,
 * at the end of a run that has already spent hundreds of operations.
 */
export async function assertItemsHaveMaterials({ prRecordIds, allowMissing = 0, why = "" }) {
    const withoutMaterial = [];
    for (const prRecordId of prRecordIds) {
        for (const item of await getItemsByPR(prRecordId)) {
            if (!item.material || item.material.length === 0) {
                withoutMaterial.push(item.prItemId ?? item.id);
            }
        }
    }

    if (withoutMaterial.length === allowMissing) {
        const note = allowMissing === 0 ? "" : ` (${allowMissing} deliberate: ${why})`;
        console.log(`  materials: every request item names one${note}`);
        return;
    }

    throw new Error(
        `${withoutMaterial.length} request item(s) have no Material and this seed allows ` +
        `${allowMissing}${why ? ` (${why})` : ""}: ${withoutMaterial.join(", ")}. ` +
        `A row with no material orders nothing the item axis counts (#723) — build it with ` +
        `itemForMaterial, or say why it is deliberate.`
    );
}
