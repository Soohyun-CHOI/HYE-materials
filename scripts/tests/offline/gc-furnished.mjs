// A GC-furnished delivery (#694): material the GC furnishes under the contract, delivered with no
// vendor and no order, counted as stock where it was delivered and filling the job's requests to GC.
// Since #699 it names the GC that furnished it — `Deliveries."GC"`, a link that took over from #694's
// `GC Furnished` checkbox.
//
// WHAT THIS FILE HOLDS, each with the mutant it exists for:
//
//   1. ONE READING OF THE FACT. Under `app/` and `lib/`, the retired checkbox's name is written
//      nowhere, the mapper maps `Deliveries."GC"` to `gc`, and `gc` is read in an enumerated set of
//      functions — on a delivery in `lib/gcRequest.js:deliveryGc` alone, the others reading a
//      request's or a number's row — so the field can change shape in those places.
//      Mutant: a page reading `delivery.gc`, or a module still naming `GC Furnished`.
//   2. NONE OF ITS ITEMS WAITS FOR THE OFFICE. An item with no order on a GC-furnished delivery is
//      not `No order, office to check`, offers no link, and a link pointed at one is refused before
//      the job's orders are read. Mutant: the list's mark asked of the items alone, or the link's
//      refusal after the orders' read.
//   3. WHAT IT WRITES AND READS. The action takes no vendor and no PO for one and plans nothing, so
//      it reads no order; each row is picked from the requests to GC or named through the catalog
//      (#709), and one that is neither is refused; it names one of the job's GCs through `chosenGc`,
//      after the job is read;
//      `createDelivery` writes the GC and refuses a vendor or a PO beside it. Mutant: the action
//      reading the job's orders for it, taking the GC the form sent unasked, or `createDelivery`
//      writing a vendor beside it.
//   4. WHERE IT SAYS SO: the list's row and the delivery's two pages ask `isGcFurnished`, the
//      `Vendor` cell and line carry the GC's name (#699) — the word where none is read — the list
//      filters by the word, and a material's activity says it with the GC's name. Mutant: a screen
//      deciding by an empty vendor.
//   5. ONE SEQUENCE NAMES A MATERIAL THROUGH THE CATALOG (#694's consolidation): the delivery action,
//      `lib/gcMaterialCode.server.js:materialsForGcCodes` — which a request to GC goes through since
//      #699 — and `lib/gcRequest.server.js:gcFurnishedItems`, a GC-furnished delivery's since #709,
//      each call `materialsNamedInCatalog`, and
//      neither calls the four functions it is made of; it finds the categories once, then refuses or
//      finds-or-makes item by item, in that order. Mutant: a caller composing it again, or the helper
//      making a material before it knows the category.
//
// WHAT IT CANNOT SEE: anything the base holds or a page draws — whether the GC is written, whether a
// request's received figure moves on the page, what the form shows. Those were walked in a browser on
// the test base, in the pull request; `offline/gc-request.mjs` holds the fill and the cancel's guard,
// and `offline/gc-material-code.mjs` the GC's numbers.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { GC_FURNISHED_COPY, deliveryGc, isGcFurnished } from "../../../lib/gcRequest.js";
import { LINK_COPY, holdsItemWithoutOrder, itemsWithoutOrder } from "../../../lib/deliveryLink.js";
import { LIST_AXES, ROW_KEY } from "../../../lib/listFilters.js";
import { callsTo, listJsFiles, parseFile, repoPath, resolveFunction, toPosix, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A GC-furnished delivery: one reading, its GC, no vendor, no order, nobody waiting (#694, #699)";

/** #694's checkbox, retired by #699: no file under `app/` or `lib/` names it. */
const RETIRED_FIELD = "GC Furnished";
const KEY = "gc";
const MAPPER = "lib/airtable/deliveries.js";
const READER = "lib/gcRequest.js";
/**
 * Every function that reads a `gc` key, and whose row it is. A delivery's is read in `deliveryGc` alone;
 * the others read a `GC Request Log` row's (#699) or a `GC Material Codes` row's.
 */
const GC_READERS = [
    `${READER}:deliveryGc`, // a delivery's — the one reading
    `${READER}:gcRequestsOf`, // a request's
    "lib/gcMaterialCode.js:pairsAtGc", // a GC's number's
    "lib/materialStock.js:materialActivity", // a request's, as an activity row
    "app/materials/[jobCode]/[materialId]/page.js:renderJobMaterialPage", // an activity row's mark that it is a request's (#693)
];

/** Every file under `app/` and `lib/`, repo-relative. */
function sources() {
    const out = [];
    for (const dir of ["app", "lib"]) for (const full of listJsFiles(repoPath(dir))) out.push(toPosix(relative(repoPath("."), full)));
    return out;
}

/** Each place a file reads `X.gcFurnished` or `X?.gcFurnished`, named by the function it stands in. */
function keyReads(rel) {
    const { ast } = parseFile(rel);
    const found = [];
    walk(ast, (node) => {
        if (node.type === "MemberExpression" && !node.computed && node.property?.name === KEY) found.push(node);
    });
    // Name the enclosing function of each read, by position.
    const fns = [];
    walk(ast, (node) => {
        if (node.type === "FunctionDeclaration" && node.id?.name) fns.push({ name: node.id.name, start: node.start, end: node.end });
    });
    return found.map((read) => fns.filter((f) => f.start <= read.start && read.end <= f.end).map((f) => f.name).pop() ?? "<top level>");
}

// Line endings as git stores them, so a pattern reads alike on a CRLF checkout.
const lf = (source) => source.replace(/\r\n/g, "\n");
const text = (rel) => lf(readFileSync(repoPath(rel), "utf8"));
const body = (rel, name) => {
    const { ast, source } = parseFile(rel);
    const fn = resolveFunction(ast, name);
    return fn ? lf(source.slice(fn.start, fn.end)) : "";
};
const order = (haystack, ...marks) => marks.map((m) => haystack.indexOf(m)).every((at, i, all) => at > 0 && (i === 0 || at > all[i - 1]));

export function run({ check, assert, log }) {
    const files = sources();

    // ── 1: one reading of the fact ───────────────────────────────────────────
    log("one reading of the fact:");
    const naming = files.filter((rel) => text(rel).includes(`"${RETIRED_FIELD}"`));
    check(`the retired checkbox's name is written nowhere`, naming.join(" "), "");
    const reads = [...new Set(files.flatMap((rel) => keyReads(rel).map((fn) => `${rel}:${fn}`)))].sort();
    check(`its key is read in the functions named, a delivery's in ${READER}:deliveryGc alone`, reads.join(" "), [...GC_READERS].sort().join(" "));
    check(
        "a delivery is GC-furnished when it names a GC, and only then",
        [{ gc: ["recGC"] }, { gc: [] }, {}, null, { gcFurnished: true }].map((d) => isGcFurnished(d)).join(" "),
        "true false false false false"
    );
    check("  and the GC is the first the link names", `${deliveryGc({ gc: ["recGC", "recOther"] })} ${deliveryGc({ gc: [] })}`, "recGC null");
    check("the mapper reads the link as its ids or none", /gc: record\.get\("GC"\) \|\| \[\],/.test(text(MAPPER)), true);

    // ── 2: none of its items waits for the office ────────────────────────────
    log("");
    log("none of its items waits for the office:");
    const items = [
        { id: "recI2", deliveryItemId: "HYE-DL-261130-09-002", poItem: [] },
        { id: "recI1", deliveryItemId: "HYE-DL-261130-09-001", poItem: [] },
    ];
    check("a vendor's delivery with an item on no order waits", holdsItemWithoutOrder(items, { gc: [] }), true);
    check("  and lists its items in the order entered", itemsWithoutOrder(items, { gc: [] }).map((i) => i.id).join(" "), "recI1 recI2");
    check("a GC-furnished delivery's items, on no order alike, do not", `${holdsItemWithoutOrder(items, { gc: ["recGC"] })} ${itemsWithoutOrder(items, { gc: ["recGC"] }).length}`, "false 0");
    const callSites = files.flatMap((rel) => {
        const { ast } = parseFile(rel);
        return ["holdsItemWithoutOrder", "itemsWithoutOrder"].flatMap((name) => callsTo(ast, name).map((call) => `${rel}:${name}/${call.arguments.length}`));
    });
    check("every screen asking it hands over the delivery", callSites.filter((site) => !site.endsWith("/2")).join(" "), "");
    assert("  and the screens asking it were found", callSites.length >= 2);
    const link = body("lib/deliveryLink.server.js", "linkDeliveryItemToOrder");
    check("a link pointed at one is refused before the job's orders are read", order(link, 'if (isGcFurnished(delivery)) return refuse("gc-furnished")', "getDeliveryCandidates("), true);
    check("  in words of its own", LINK_COPY.refusals["gc-furnished"], "A GC-furnished delivery has no order to link.");

    // ── 3: what it writes and reads ──────────────────────────────────────────
    log("");
    log("what it writes and reads:");
    const action = body("app/deliveries/new/actions.js", "createDeliveryAction");
    check("the action reads the choice from the form", /const gcFurnished = formData\.get\("gcFurnished"\) === "1";/.test(action), true);
    check(
        "  refuses a vendor or a PO on one, and asks a vendor of every other",
        /if \(gcFurnished\) \{\s*if \(vendorRecordId \|\| poIdTyped\) return \{ error: GC_FURNISHED_COPY\.refusals\["vendor-or-order"\] \};\s*\} else if \(!vendorRecordId\) \{/.test(action),
        true
    );
    check(
        "  takes each item from the requests to GC or the catalog, and refuses one that is neither",
        /if \(row\.requested\) \{[\s\S]*?continue;\s*\}\s*if \(!row\.noOrder\) return \{ error: GC_FURNISHED_COPY\.refusals\["not-requested"\] \};/.test(action),
        true
    );
    check("  reads no order for one", /const candidates = gcFurnished \? null : await getDeliveryCandidates\(\[job\]\);/.test(action), true);
    check(
        "  names one of the job's GCs, asked of the job it read and before the orders",
        order(action, "const job = await getJobByRecordId(jobRecordId)", "chosenGc({ jobGcIds: job.gcs, gcRecordId: gcRecordIdSent || null })", "getDeliveryCandidates("),
        true
    );
    check("  and hands createDelivery the GC it named", /\n\s*gcRecordId,\n\s*\}\);/.test(action), true);
    const create = body(MAPPER, "createDelivery");
    check("createDelivery writes the GC", /\.\.\.\(gcRecordId \? \{ GC: \[gcRecordId\] \} : \{\}\),/.test(create), true);
    check("  and refuses a vendor or a PO beside it, before the id is minted", order(create, "if (gcRecordId && (vendorRecordId || packingListPORecordId))", "generateNextDeliveryId("), true);
    check("the words the action refuses with", Object.keys(GC_FURNISHED_COPY.refusals).join(" "), "vendor-or-order not-requested no-gc pick-gc not-the-jobs-gc");

    // ── 4: where it says so ──────────────────────────────────────────────────
    log("");
    log("where it says so:");
    check("the word", GC_FURNISHED_COPY.mark, "GC-furnished");
    const list = text("app/deliveries/page.js");
    check("the list's row asks the one reading", /const fromGc = isGcFurnished\(d\);/.test(list), true);
    check("  and its vendor cell says the GC's name where no vendor delivered, the word where none is read", /vendorName: fromGc \? gcNameById\.get\(deliveryGc\(d\)\) \|\| GC_FURNISHED_COPY\.mark :/.test(list), true);
    check("  drawn gray", /<td className=\{row\.fromGc \? "py-2 text-zinc-500" : "py-2"\}>\{row\.vendorName\}<\/td>/.test(text("app/deliveries/DeliveriesListClient.js")), true);
    const axis = LIST_AXES["/deliveries"].find((a) => a.param === "gc");
    check("the list filters by it, a toggle under the word, on the row's key", `${axis?.control} ${axis?.label} ${ROW_KEY.gc}`, "toggle GC-furnished fromGc");
    for (const page of ["app/deliveries/[deliveryId]/page.js", "app/deliveries/[deliveryId]/edit/page.js"]) {
        const source = text(page);
        check(
            `${page} asks the one reading and says the GC's name on the Vendor line`,
            /const fromGc = isGcFurnished\(delivery\);/.test(source) &&
                /getGcsByRecordIds\(\[deliveryGc\(delivery\)\]\)/.test(source) &&
                /\{fromGc \? <span className="text-zinc-500">\{gc\?\.gcName \|\| GC_FURNISHED_COPY\.mark\}<\/span> : vendor\?\.vendorName \?\? "—"\}/.test(source),
            true
        );
    }
    check("the delivery's page draws no PO line on one", /\{!fromGc && \(\s*<p>\s*<span className="text-zinc-500">PO on packing list:<\/span>/.test(text("app/deliveries/[deliveryId]/page.js")), true);
    const material = text("app/materials/[jobCode]/[materialId]/page.js");
    check(
        "a material's activity says it after the quantity, with the GC's name",
        /read\.deliveries\.filter\(isGcFurnished\)/.test(material) &&
            /`\$\{activityWords\(row, unit\)\} · \$\{GC_FURNISHED_COPY\.furnishedBy\(gcNameById\.get\(gcOfDelivery\.get\(row\.deliveryRecordId\)\)\)\}`/.test(material),
        true
    );
    check("  in words that name it", `${GC_FURNISHED_COPY.furnishedBy("Test GC")} | ${GC_FURNISHED_COPY.furnishedBy("")}`, "GC-furnished by Test GC | GC-furnished");

    // ── 5: one sequence names a material through the catalog ──────────────────
    log("");
    log("one sequence names a material through the catalog:");
    const PARTS = ["getCategoriesByLeafCode", "categoryItemFields", "materialIdentityParts", "upsertMaterial"];
    for (const [rel, fn] of [
        ["app/deliveries/new/actions.js", "createDeliveryAction"],
        ["lib/gcMaterialCode.server.js", "materialsForGcCodes"],
        ["lib/gcRequest.server.js", "gcFurnishedItems"],
    ]) {
        const { ast } = parseFile(rel);
        const node = resolveFunction(ast, fn);
        check(`${rel}:${fn} calls the helper`, callsTo(node ?? {}, "materialsNamedInCatalog").length, 1);
        check(`  and none of the four it is made of`, PARTS.filter((name) => callsTo(ast, name).length > 0).join(" "), "");
    }
    const helper = body("lib/materialIdentity.server.js", "materialsNamedInCatalog");
    check(
        "the helper finds the categories once, then per item refuses a code naming none before it finds or makes",
        order(helper, "getCategoriesByLeafCode(", "for (const item of items)", "if (!category) return { missing: item.categoryCode };", "categoryItemFields(category)", "upsertMaterial("),
        true
    );
    check("  and makes two items of one identity once", /if \(materials\.has\(key\)\) continue;/.test(helper), true);

    // ── anti-vacuity ─────────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — this check is seen to be able to fail:");
    assert("the walk reads every app and lib file", files.length > 300 && files.includes(MAPPER) && files.includes(READER));
    assert("a read of the key is seen where one is", keyReads(READER).includes("deliveryGc"));
    assert("the bodies it reads were found", [link, action, create, helper].every((b) => b.length > 100));
    assert("the ordering reader is seen to say no", order("b a", "a", "b") === false);
}

if (isMain(import.meta.url)) standalone(title, run);
