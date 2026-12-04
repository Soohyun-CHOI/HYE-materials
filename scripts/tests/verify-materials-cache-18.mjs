// Material Prices + the item axis — credentialed (#18).
//
// The schema this covers has two axes on purpose: price is per vendor
// (Material Prices), while identity and quantity aggregate across vendors
// (Materials). So the central claims are about which table gets which row.
// Since #723 the identity half is the catalog's: a material is a row loaded with
// it (#722), named by a request item and linked by its ordered item in its own
// create, and no code path here makes or finds one by key — so what a run can
// still write on this axis is the price, and what it reads is the rest.
//
// Parts:
//   0 — the pure grouping/skip rules, no DB.
//   A — a catalog row's name, computed by the base.
//   B — price: one material, two vendors, two price rows.
//   C — withKeyLock serializes the price write, on its one key.
//   D — the production path: every ordered item linked, a price per material and
//       vendor, the last line's price kept, and the skips.
//   E — Airtable's own judgment fields, which NOTHING has ever observed with
//       real values: Ordered Qty across all three PO statuses (the
//       `& ""` lookup-to-text coercion), the Materials rollups, and
//       Uninvoiced Qty.
//   F — invoiced qty: the rollup the JS duplication was merged onto, its
//       immediacy re-measured, and the negative remainder preserved.
//
// Everything calls production functions; nothing reimplements a rule.
//
// Run from the repo root:
//   node --env-file=.env.local --experimental-loader ./scripts/esm-ext-loader.mjs scripts/tests/verify-materials-cache-18.mjs
//
// Fixtures: creates Material Prices, 3 PRs + PR Items, 3 POs + PO Items, 1
// Invoice + Invoice Items, and deletes all of them in this same run through
// scripts/tests/_fixtures.mjs (#171). Creates nothing in Vercel Blob. Reuses
// (never modifies, never deletes) two existing Vendors, one existing Job and six
// catalog materials (#723).
//
// Exit codes: 0 all clear, 1 something failed OR this run left rows on the base,
// 2 clean but incomplete.

import { getMaterialByRecordId } from "../../lib/airtable/materials.js";
import { upsertMaterialPrice, getMaterialPrice } from "../../lib/airtable/materialPrices.js";
import { collectMaterialsCacheEntries } from "../../lib/materialsCache.js";
import { materialCopy, orderedItemText } from "../../lib/materialIdentity.js";
import { createPR, updatePR, getPRByRecordId } from "../../lib/airtable/purchaseRequests.js";
import { createItem } from "../../lib/airtable/prItems.js";
import { resolveVerifyMaterials } from "./_materials.mjs";
import {
    getItemsByPO,
    getInvoicingStatusByPO,
    getInvoicedQtyForPOItem,
} from "../../lib/airtable/poItems.js";
import { updatePO, getPOByRecordId } from "../../lib/airtable/purchaseOrders.js";
import { generatePOForApprovedPR } from "../../lib/poGeneration.js";
import { createInvoice } from "../../lib/airtable/invoices.js";
import { createInvoiceItem } from "../../lib/airtable/invoiceItems.js";
import { uninvoicedQty, hasUninvoicedItems } from "../../lib/poItemQty.js";
import { getActiveUsers } from "../../lib/airtable/users.js";
import { getAllVendors } from "../../lib/airtable/vendors.js";
import { getAllJobs } from "../../lib/airtable/jobs.js";
import { base, TABLES, _debugLockKeys } from "../../lib/airtable/client.js";
import { formulaString } from "../../lib/airtableFormula.js";
import { createFixtures } from "./_fixtures.mjs";
import { printProvenance } from "./_provenance.mjs";

printProvenance({ title: "verify-materials-cache-18 — Material Prices and the item axis" });

let pass = true;
let incomplete = null;

function check(label, actual, expected) {
    const ok = actual === expected;
    if (!ok) pass = false;
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
    return ok;
}
function assert(label, ok) {
    if (!ok) pass = false;
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}`);
    return Boolean(ok);
}

/**
 * Poll until a computed field settles. Airtable computes rollups/lookups/
 * formulas server-side, so "did it recompute" is a measurement, not an
 * assumption — and a value read too early would make a passing check
 * meaningless.
 *
 * Reports `reads` as well as `ms`, because ms alone is ambiguous: elapsed time
 * includes the reads themselves, so "279ms" could mean one round trip with the
 * value already correct, or two polls of a value that was briefly wrong. Only
 * reads === 1 says the field was already settled before anything looked.
 */
async function waitFor(read, predicate, { ceilingMs = 15000, pollMs = 200 } = {}) {
    const t0 = Date.now();
    let reads = 1;
    let value = await read();
    while (!predicate(value) && Date.now() - t0 < ceilingMs) {
        await new Promise((r) => setTimeout(r, pollMs));
        value = await read();
        reads++;
    }
    return { value, ms: Date.now() - t0, reads, settled: predicate(value) };
}

/** Label suffix that makes a settle measurement unambiguous. */
const settleNote = (w) => `${w.reads === 1 ? "already settled on the first read" : `settled after ${w.reads} reads`}, ${w.ms}ms`;

// Fixtures (#171) — see scripts/tests/_fixtures.mjs. Bucket order IS deletion
// order, children before parents throughout.
const fixtures = createFixtures({
    tag: "V18",
    buckets: [
        // Each carries the run's tag as its Remark, which this script writes —
        // its words are its ordered item's, the catalog's since #723, and carry
        // none. Deleted before the Invoice, which also lists them as children — by
        // then that link is empty, and the pair is deliberate: the tracked ids get
        // a tag-query residue check of their own, and anything untracked is still
        // swept as a discovered child.
        { name: "invoiceItems", table: TABLES.INVOICE_ITEMS, label: "Invoice Item", tagField: "Remark" },
        {
            name: "invoices",
            table: TABLES.INVOICES,
            label: "Invoice",
            tagField: "Vendor Invoice Code",
            children: [
                { link: "Invoice Items", table: TABLES.INVOICE_ITEMS, label: "Invoice Item" },
            ],
        },
        // No tagField: written by generatePOForApprovedPR, and this script sets
        // no text field on it. Tracked, so a tracked-id re-read is the residue
        // check. This is the case where declining IS right — contrast the PRs
        // below, which this script creates itself.
        //
        // ITS PRICE ROWS ARE ITS CHILDREN (#723). Generation upserts one per
        // material and vendor and points its `Latest PO` at the order (#18), so
        // every row Part D and E's orders priced hangs off the last of them to
        // price it by the time teardown reads it.
        {
            name: "pos",
            table: TABLES.PURCHASE_ORDERS,
            label: "PO",
            children: [
                { link: "PO Items", table: TABLES.PO_ITEMS, label: "PO Item" },
                { link: "Material Prices", table: TABLES.MATERIAL_PRICES, label: "Material Price" },
            ],
        },
        // Tagged, under the rule's second clause (#171): this script calls
        // createPR, so `notes` is one argument away and declining the tag would
        // give up a check for nothing.
        {
            name: "prs",
            table: TABLES.PURCHASE_REQUESTS,
            label: "PR",
            tagField: "Notes",
            children: [{ link: "PR Items", table: TABLES.PR_ITEMS, label: "PR Item" }],
        },
        // The price rows Parts B and C upsert directly, with no order behind them,
        // so no `Latest PO` reaches them: tracked by id as each is returned. No
        // tagField, since a price row holds no text this run writes. There is no
        // Materials bucket and no Makers bucket since #723 — a material is a
        // catalog row, which no run makes or deletes.
        { name: "materialPrices", table: TABLES.MATERIAL_PRICES, label: "Material Price" },
    ],
});
const TAG = fixtures.TAG;
// #723 — six catalog materials, each with one role, read once and guarded by
// `resolveVerifyMaterials` against any price row already standing on one.
// Verify materials no seed orders, and none of the six is another verify
// script's, so the rollups Parts E and F read move only by this run's orders —
// measured from what each read before the first of them anyway.
const VERIFY_MATERIALS = await resolveVerifyMaterials();
const PRICED = VERIFY_MATERIALS[2]; // Part B's two vendors
const RACED = VERIFY_MATERIALS[11]; // Part C's three concurrent writes
const MATERIAL_X = VERIFY_MATERIALS[9]; // Parts D to F: ordered twice, by two vendors, then withdrawn
const SECOND = VERIFY_MATERIALS[8]; // Part D: a second material on the same order
const UNITLESS = VERIFY_MATERIALS[10]; // Part D: named with no unit
const OTHER_UNIT = VERIFY_MATERIALS[7]; // Part D: named in a unit that is not its own
const track = fixtures.track;

/** Price rows for one material, however many vendors. */
async function countPriceRows(materialRecordId) {
    const records = await base(TABLES.MATERIAL_PRICES)
        .select({ filterByFormula: `{Material Record ID} = "${formulaString(materialRecordId)}"` })
        .all();
    return records.length;
}

// ---------------------------------------------------------------------------
console.log("\nPart 0 — collectMaterialsCacheEntries (grouping + skips, no DB):");
{
    // #723 — the grouping key is the `Material` link each ordered item took in its
    // own create, and `materialUnit` is the material's own unit, which
    // `lib/poGeneration.js` hands over in memory. What is checked here is the
    // grouping and the skips built on top of them.
    const grouped = collectMaterialsCacheEntries([
        { id: "recA", poItemId: "P-001", itemName: "Pipe", material: ["matPipe"], unit: "FT", materialUnit: "FT", unitPrice: 10 },
        { id: "recB", poItemId: "P-002", itemName: "Pipe", material: ["matPipe"], unit: "FT", materialUnit: "FT", unitPrice: 25 },
    ]);
    check("two lines of one material make ONE price entry", grouped.entries.length, 1);
    check("the LAST line's price is the one cached", grouped.entries[0].item.unitPrice, 25);
    check("and the entry carries the material it was grouped by", grouped.entries[0].materialRecordId, "matPipe");

    // ANTI-VACUITY for the lines above: a grouping that always grouped would pass
    // them. Two materials are two entries.
    check(
        "two materials are two keys",
        collectMaterialsCacheEntries([
            { id: "r1", itemName: "x", material: ["matPipe"], unit: "EA", materialUnit: "EA", unitPrice: 1 },
            { id: "r2", itemName: "y", material: ["matElbow"], unit: "EA", materialUnit: "EA", unitPrice: 2 },
        ]).entries.length,
        2
    );

    const skips = collectMaterialsCacheEntries([
        { id: "s1", poItemId: "P-1", itemName: "No material", material: [], unit: "EA", unitPrice: 10 },
        { id: "s2", poItemId: "P-2", itemName: "No unit", material: ["matPipe"], unit: "", materialUnit: "FT", unitPrice: 10 },
        { id: "s3", poItemId: "P-3", itemName: "Another unit", material: ["matPipe"], unit: "EA", materialUnit: "FT", unitPrice: 10 },
        { id: "s4", poItemId: "P-4", itemName: "No price", material: ["matPipe"], unit: "FT", materialUnit: "FT", unitPrice: undefined },
        { id: "s5", poItemId: "P-5", itemName: "Zero qty is fine", material: ["matPipe"], unit: "FT", materialUnit: "FT", qty: 0, unitPrice: 5 },
    ]);
    check("a line naming no material is skipped (#723)", skips.skipped.filter((s) => s.reason === "no Material").length, 1);
    check("a UNIT-LESS line is skipped (#18)", skips.skipped.filter((s) => s.reason === "no Unit").length, 1);
    check("so is a line in a unit that is not its material's (#723)", skips.skipped.filter((s) => s.reason === "Unit is not the material's").length, 1);
    check("a priceless line is skipped", skips.skipped.filter((s) => s.reason === "no numeric Unit Price").length, 1);
    check("only the valid line remains", skips.entries.length, 1);
    check("and every skip names its PO Item", skips.skipped.every((s) => Boolean(s.poItemId)), true);

    check('a double quote is escaped for the formula', formulaString('2"'), '2\\"');
    check("a backslash is escaped first", formulaString("a\\b"), "a\\\\b");
}

let complete = false;
// ---------------------------------------------------------------------------
const [users, vendors, jobs] = await Promise.all([getActiveUsers(), getAllVendors(), getAllJobs()]);
const requester = users[0];
const [vendorA, vendorB] = vendors;
const job = jobs[0];

if (!requester || !vendorA || !vendorB || !job) {
    incomplete = "need one active User, TWO Vendors and one Job in the base";
    console.log(`\n  SKIP  ${incomplete}`);
} else {
  // EVERY FIXTURE THIS RUN CREATES IS DELETED BELOW, so an unexpected throw in
  // here must not skip that — and until #171 it did. There was no `try` around
  // this body at all, and the cleanup began at line 422 of 450, which a throw
  // walks straight past. MEASURED ON THIS FILE rather than argued — a throw
  // planted immediately after its first write printed a stack trace, no cleanup
  // section, no verdict of any kind, and left the row on the base. A failing
  // CHECK was always survivable, since check()/assert() only lower `pass`; a
  // THROW was not. The cleanup sits outside this block precisely so it always
  // runs.
  try {
    console.log(`\nFixture context: vendors "${vendorA.vendorName}" / "${vendorB.vendorName}", job "${job.jobCode}" (reused, not modified)`);

    // -----------------------------------------------------------------------
    // THE NAME COMES FROM THE BASE, AND ONLY A CREDENTIALED RUN CAN SEE IT.
    // `Material Label` is a formula, and on a catalog row its branch is the
    // row's `Material Name` (#722) — itself a formula over the catalog's own
    // columns — so both are Airtable's answers rather than this repository's:
    // `docs/notes/verification.md`'s third tier exactly. The label is what the
    // price screen searches and sorts by (`lib/airtable/materials.js`), so a label
    // that stopped being the name would leave a priced material unfindable by
    // the words it is shown with.
    console.log("\nPart A — a catalog row's name, computed by the base:");
    const named = await getMaterialByRecordId(MATERIAL_X.id);
    // ASSERTED ON A NON-EMPTY STRING FIRST, so the equality below cannot be
    // satisfied by there being no name and no label at all.
    assert(
        `the catalog row has a name — ${JSON.stringify(named.materialName)}`,
        typeof named.materialName === "string" && named.materialName.length > 0
    );
    check("its Material Label is that name", named.materialLabel, named.materialName);
    assert(
        "  rendering bare, with no array brackets",
        typeof named.materialLabel === "string" && !named.materialLabel.includes("[")
    );

    // -----------------------------------------------------------------------
    console.log("\nPart B — Material Prices: one material, two vendors:");
    const pA = await upsertMaterialPrice({ materialRecordId: PRICED.id, vendorRecordId: vendorA.id, unitPrice: 30, latestDate: "2026-07-01" });
    track("materialPrices", pA.id);
    const pB = await upsertMaterialPrice({ materialRecordId: PRICED.id, vendorRecordId: vendorB.id, unitPrice: 41, latestDate: "2026-07-02" });
    track("materialPrices", pB.id);

    assert("the two vendors get two DIFFERENT price rows", pA.id !== pB.id);
    check("two price rows for the material", await countPriceRows(PRICED.id), 2);
    check("vendor A's price", pA.unitPrice, 30);
    check("vendor B's price", pB.unitPrice, 41);

    const pA2 = await upsertMaterialPrice({ materialRecordId: PRICED.id, vendorRecordId: vendorA.id, unitPrice: 33, latestDate: "2026-07-03" });
    if (pA2.id !== pA.id) track("materialPrices", pA2.id);
    check("re-upserting vendor A updates in place", pA2.id, pA.id);
    check("with the new price", pA2.unitPrice, 33);
    check("vendor B is untouched", (await getMaterialPrice({ materialRecordId: PRICED.id, vendorRecordId: vendorB.id })).unitPrice, 41);
    check("still two price rows", await countPriceRows(PRICED.id), 2);

    // -----------------------------------------------------------------------
    console.log("\nPart C — withKeyLock serializes the price write:");
    // NOTE on the `_debugLockKeys().length === 1` assertion below: that is a
    // PROCESS-GLOBAL count, not this pair's lock. It holds because this script is
    // the only thing holding a lock while it runs, and it would break if these
    // checks ever ran alongside anything else concurrent — it would be counting
    // the other caller's key too. Read it as "exactly one lock exists right now",
    // not as "the lock for this key exists".
    //
    // ONE KEY SINCE #723, the material and vendor pair's. The material's own lock
    // went with `upsertMaterial`; a refresh writes a price and nothing else.
    // Three concurrent calls on a fresh pair: without the lock each reads "nothing
    // yet" and each creates a row.
    const racingPrice = Promise.all(
        [7, 8, 9].map((p) => upsertMaterialPrice({ materialRecordId: RACED.id, vendorRecordId: vendorA.id, unitPrice: p, latestDate: "2026-07-01" }))
    );
    check("one lock key is queued while the three price calls fly", _debugLockKeys().length, 1);
    const racedPrices = await racingPrice;
    for (const id of new Set(racedPrices.map((r) => r.id))) track("materialPrices", id);
    check("all three resolved to ONE price row", new Set(racedPrices.map((r) => r.id)).size, 1);
    check("and one price row exists", await countPriceRows(RACED.id), 1);
    check("the lock queue drains with no leaked entry", _debugLockKeys().length, 0);

    // -----------------------------------------------------------------------
    console.log("\nPart D — the production path: generatePOForApprovedPR:");
    // WHAT THE MATERIAL CARRIED BEFORE THIS RUN ORDERED IT, which Parts D to F
    // measure from: its reverse link and its three rollups. A verify material no
    // seed orders reads zero on all four on a clean base; one a crashed run left
    // ordered items on does not, and the claims are about what this run's orders
    // added rather than about the base being clean.
    const before = await getMaterialByRecordId(MATERIAL_X.id);
    const beforeOrdered = before.orderedQty || 0;
    const beforeInvoiced = before.invoicedQty || 0;
    const beforeUninvoiced = before.uninvoicedQty || 0;

    // Vendor A. MATERIAL_X twice (the last price kept, both linked), a second
    // material, and two lines the cache skips with a material each — so each skip
    // is about one thing alone, and the link is shown to be the create's rather
    // than the cache's.
    const pr1 = await createPR({
        requesterId: requester.id, jobId: job.id, vendorId: vendorA.id,
        notes: `${TAG} vendor A`,
    });
    track("prs", pr1.id);
    // A UNIT THAT IS NOT THE MATERIAL'S, which a request's form cannot send since
    // #723 and a retroactive request's row keeps (#674): one of the canonical
    // units, so the write is accepted and the skip is the cache's.
    const otherUnit = OTHER_UNIT.unit === "FT" ? "EA" : "FT";
    for (const it of [
        { ...materialCopy(MATERIAL_X), qty: 10, unitPrice: 30 },
        { ...materialCopy(MATERIAL_X), qty: 5, unitPrice: 44 },
        { ...materialCopy(UNITLESS), unit: "", qty: 1, unitPrice: 9 },
        { ...materialCopy(OTHER_UNIT), unit: otherUnit, qty: 2, unitPrice: 3 },
        { ...materialCopy(SECOND), qty: 4, unitPrice: 2 },
    ]) {
        await createItem({ prRecordId: pr1.id, prId: pr1.prId, remark: "", ...it });
    }
    await updatePR(pr1.id, { status: "Approved" });
    const gen1 = await generatePOForApprovedPR(await getPRByRecordId(pr1.id));
    track("pos", gen1.poRecordId);
    const po1Items = await getItemsByPO(gen1.poRecordId);
    check("the PO snapshot has all five lines", po1Items.length, 5);
    const linkedTo = (material) => po1Items.filter((i) => i.material.includes(material.id));

    const priceX = await getMaterialPrice({ materialRecordId: MATERIAL_X.id, vendorRecordId: vendorA.id });
    assert("a price row exists for this vendor", Boolean(priceX));
    if (priceX) {
        check("the cached price is the LAST line's", priceX.unitPrice, 44);
        assert("Latest PO points at the PO just generated", priceX.latestPO.includes(gen1.poRecordId));
        check("Latest Date is the PO's Created Date", priceX.latestDate, (await base(TABLES.PURCHASE_ORDERS).find(gen1.poRecordId)).get("Created Date"));
    }
    check("ONE price row despite two PO lines", await countPriceRows(MATERIAL_X.id), 1);

    const xItems = linkedTo(MATERIAL_X);
    check("both PO lines of that material carry the Material link", xItems.length, 2);
    // THE LINK IS THE CREATE'S SINCE #723, so a line the cache skips still has it:
    // until then the cache wrote the link, and a skipped line was left unlinked.
    check("the unit-less line still links its material", linkedTo(UNITLESS).length, 1);
    check("  and no price row was written for it", await countPriceRows(UNITLESS.id), 0);
    check("the line in another unit still links its material", linkedTo(OTHER_UNIT).length, 1);
    check("  and no price row was written for it either (#723)", await countPriceRows(OTHER_UNIT.id), 0);

    // The reverse side of the link, which is what the rollups traverse.
    const matXFresh = await getMaterialByRecordId(MATERIAL_X.id);
    check("Materials.PO Items shows both lines (reverse link)", matXFresh.poItems.length, before.poItems.length + 2);

    const priceSecond = await getMaterialPrice({ materialRecordId: SECOND.id, vendorRecordId: vendorA.id });
    assert("a second material on the same order gets its own price row", Boolean(priceSecond));
    assert("and it is a different row from the repeated one's", priceSecond?.id !== priceX?.id);
    check("  at its own price", priceSecond?.unitPrice, 2);

    // Vendor B buys the same material: a second price.
    const pr2 = await createPR({
        requesterId: requester.id, jobId: job.id, vendorId: vendorB.id,
        notes: `${TAG} vendor B`,
    });
    track("prs", pr2.id);
    await createItem({ prRecordId: pr2.id, prId: pr2.prId, remark: "", ...materialCopy(MATERIAL_X), qty: 7, unitPrice: 51 });
    await updatePR(pr2.id, { status: "Approved" });
    const gen2 = await generatePOForApprovedPR(await getPRByRecordId(pr2.id));
    track("pos", gen2.poRecordId);

    check("a second vendor adds a second price row", await countPriceRows(MATERIAL_X.id), 2);
    const priceXB = await getMaterialPrice({ materialRecordId: MATERIAL_X.id, vendorRecordId: vendorB.id });
    check("vendor B's price is its own", priceXB.unitPrice, 51);
    check("vendor A's price is unchanged by it", (await getMaterialPrice({ materialRecordId: MATERIAL_X.id, vendorRecordId: vendorA.id })).unitPrice, 44);

    // -----------------------------------------------------------------------
    console.log("\nPart E — Airtable's own judgment fields, on real values:");
    // PO1 stays Awaiting Signature. PO2 -> Signed. PO3 -> Withdrawn.
    // These three exercise the `& ""` coercion in PO Items.Ordered Qty (`Signed Qty`
    // goes with #675, read by nothing once a job's ordered quantity took this one),
    // which had never been observed with a value: if coercing the PO Status
    // LOOKUP (an array) to text silently produced "", a withdrawn PO's qty would
    // be counted as ordered.
    await updatePO(gen2.poRecordId, { status: "Signed", presidentSigned: true, presidentSignedAt: new Date().toISOString() });

    const pr3 = await createPR({
        requesterId: requester.id, jobId: job.id, vendorId: vendorA.id,
        notes: `${TAG} withdrawn`,
    });
    track("prs", pr3.id);
    await createItem({ prRecordId: pr3.id, prId: pr3.prId, remark: "", ...materialCopy(MATERIAL_X), qty: 100, unitPrice: 60 });
    await updatePR(pr3.id, { status: "Approved" });
    const gen3 = await generatePOForApprovedPR(await getPRByRecordId(pr3.id));
    track("pos", gen3.poRecordId);
    await updatePO(gen3.poRecordId, { status: "Withdrawn", withdrawnAt: new Date().toISOString() });

    // The first ordered item of each order, which on PO1 is MATERIAL_X's qty-10 line:
    // ordered items are created in their request items' order.
    const poItemOf = async (poRecordId) => (await base(TABLES.PO_ITEMS).find((await base(TABLES.PURCHASE_ORDERS).find(poRecordId)).get("PO Items")[0]));

    const awaiting = await waitFor(() => poItemOf(gen1.poRecordId), (r) => r.get("Ordered Qty") === 10);
    check(`Awaiting Signature: Ordered Qty = Qty (${settleNote(awaiting)})`, awaiting.value.get("Ordered Qty"), 10);

    const signed = await waitFor(() => poItemOf(gen2.poRecordId), (r) => r.get("Ordered Qty") === 7);
    check(`Signed: Ordered Qty = Qty (${settleNote(signed)})`, signed.value.get("Ordered Qty"), 7);

    const withdrawn = await waitFor(() => poItemOf(gen3.poRecordId), (r) => (r.get("Ordered Qty") || 0) === 0);
    check(`Withdrawn: Ordered Qty = 0, NOT the ordered item's 100 (${settleNote(withdrawn)})`, withdrawn.value.get("Ordered Qty") || 0, 0);
    check("the lookup really coerced to text (else this would be the qty)", withdrawn.value.get("Ordered Qty") || 0, 0);
    check("PO Status lookup reads as the status", (withdrawn.value.get("PO Status") || []).join(","), "Withdrawn");

    // Materials rollups: 10 + 5 (PO1, awaiting) + 7 (PO2, signed) + 0 (PO3,
    // withdrawn) = 22 ordered, on top of what the material carried before.
    const rolled = await waitFor(() => getMaterialByRecordId(MATERIAL_X.id), (m) => m.orderedQty === beforeOrdered + 22);
    check(`Materials.Ordered Qty sums the ordered items not withdrawn (${settleNote(rolled)})`, rolled.value.orderedQty, beforeOrdered + 22);
    check("Materials.Invoiced Qty is unchanged before any invoice", rolled.value.invoicedQty || 0, beforeInvoiced);
    check("Uninvoiced Qty = Ordered - Invoiced", rolled.value.uninvoicedQty, beforeUninvoiced + 22);

    // -----------------------------------------------------------------------
    console.log("\nPart F — invoiced qty: the merged rollup:");
    const invoice = await createInvoice({
        vendorId: vendorA.id, vendorInvoiceCode: `${TAG}-INV`,
        issueDate: "2026-07-29", dueDate: "2026-08-29", invoiceTotal: 90, shippingFee: 0,
    });
    track("invoices", invoice.id);

    const targetOrderedItem = xItems.find((i) => i.qty === 10);
    // Copied off the ordered item as an entered invoice item copies it (#723), with
    // the run's tag as its Remark, which is what the census finds it by.
    const invoiceItemWords = { ...orderedItemText(targetOrderedItem), unit: targetOrderedItem.unit, remark: TAG };
    const ii = await createInvoiceItem({
        invoiceRecordId: invoice.id, invoiceId: invoice.invoiceId,
        poRecordId: gen1.poRecordId, poItemRecordId: targetOrderedItem.id,
        ...invoiceItemWords, qty: 3, unitPrice: 30,
    });
    track("invoiceItems", ii.id);

    // The merge's premise, re-measured every run rather than trusted: the
    // rollup must be correct on the FIRST read after the link is created,
    // because that is exactly when the invoice actions read it.
    const firstRead = await getInvoicedQtyForPOItem(targetOrderedItem.id);
    check("the rollup is correct on the first read after linking", firstRead, 3);

    const statuses = await getInvoicingStatusByPO(gen1.poRecordId);
    const enriched = statuses.find((i) => i.id === targetOrderedItem.id);
    check("getInvoicingStatusByPO reports the same figure", enriched.invoicedQty, 3);
    check("uninvoicedQty follows the shared rule", enriched.uninvoicedQty, uninvoicedQty({ qty: 10, invoicedQty: 3 }));
    check("and equals 7", enriched.uninvoicedQty, 7);
    // THIS ASSERTED THE OPPOSITE UNTIL #356 FOUND IT FAILING, AND IT HAD BEEN
    // FAILING SINCE #235. The line read "the employee path still omits
    // invoicedQty (#132)" and expected the key to be absent; #235 put
    // `Invoiced Qty` on `recordToPOItem` deliberately, on #211's ground that
    // what a vendor invoiced is readable by anyone who may read the order behind
    // it, and said so in a paragraph on the field itself. So the check has
    // contradicted the code it checks for eleven issues, in a script nobody runs
    // without a reason — which is `docs/notes/verification.md`'s own #152
    // precedent happening again, one tier over. Corrected per #181 rather than
    // filed: it states what the mapper now carries.
    const employeeItem = (await getItemsByPO(gen1.poRecordId))[0];
    check("the employee path carries invoicedQty (#235 retired #132's rule)", "invoicedQty" in employeeItem, true);
    check("  and still omits the Invoice Items array, which no caller of this mapper needs", "invoiceItems" in employeeItem, false);
    // #244 — was `await isPoOpen(gen1.poRecordId)`, a re-read of this PO plus a
    // walk of its ordered items. Same assertion, read off the order's own record:
    // `Uninvoiced Items` counts the items passing hasUninvoicedQty, and one of
    // this order's does. That the rollup agrees with the JS at all is
    // verify-open-orders-244.mjs's to prove, not this file's.
    check(
        "the order still has something to invoice",
        hasUninvoicedItems(await getPOByRecordId(gen1.poRecordId)),
        true
    );

    // Over-invoicing must stay negative rather than clamp.
    const ii2 = await createInvoiceItem({
        invoiceRecordId: invoice.id, invoiceId: invoice.invoiceId,
        poRecordId: gen1.poRecordId, poItemRecordId: targetOrderedItem.id,
        ...invoiceItemWords, qty: 12, unitPrice: 30,
    });
    track("invoiceItems", ii2.id);
    const over = await getInvoicingStatusByPO(gen1.poRecordId);
    const overOrderedItem = over.find((i) => i.id === targetOrderedItem.id);
    check("invoiced total accumulates", overOrderedItem.invoicedQty, 15);
    check("OVER-invoiced remainder stays negative", overOrderedItem.uninvoicedQty, -5);

    // And it propagates up the two-level rollup chain to the material.
    const invRolled = await waitFor(() => getMaterialByRecordId(MATERIAL_X.id), (m) => m.invoicedQty === beforeInvoiced + 15);
    check(`Materials.Invoiced Qty follows the chain (${settleNote(invRolled)})`, invRolled.value.invoicedQty, beforeInvoiced + 15);
    check("Uninvoiced Qty drops by the invoiced amount", invRolled.value.uninvoicedQty, beforeUninvoiced + 22 - 15);
    complete = true;
  } catch (err) {
    // `pass`, not `incomplete`: an abort here is a check that did not get to run,
    // which is not the same as one that ran and passed. The cleanup below still
    // runs either way, which is the whole point of the block.
    pass = false;
    console.error(`\n  ABORTED — ${err.message}`);
    console.error(err.stack);
  }
}

// ---------------------------------------------------------------------------
console.log("\nCleaning up fixtures:");
const teardown = await fixtures.teardown({ complete });

console.log("\n" + "=".repeat(60));
// TWO VERDICTS, TWO SENTENCES (#171). `pass` is about the item axis; a leak is
// about this run's effect on a shared base. Until now the cleanup reported per
// record — and swallowed a failed child delete on its way to deleting the parent
// — while reaching no verdict at all, so a run that left rows behind would still
// have printed ALL CHECKS PASS had it got as far as its own cleanup.
if (!pass) console.log("SOME CHECKS FAILED");
else if (incomplete) console.log(`INCOMPLETE — no failures, but: ${incomplete}`);
else console.log("ALL CHECKS PASS");
console.log(fixtures.describe(teardown));
process.exit(!pass || teardown.leaked.length > 0 ? 1 : incomplete ? 2 : 0);
