// Requests to GC (#693): what each asked for and what is left of it, what a job counts as ordered
// from them, who records and cancels, and why one is refused.
//
// WHAT IT HOLDS, from `lib/gcRequest.js` and `lib/materialStock.js`'s fold:
//   1. A REQUEST'S FIGURES: its quantity less its cancels, what the GC-furnished deliveries filled of
//      it, and what is left; a cancel whose request is not among the rows counts for nothing.
//   2. THE FILL #694 HANDS A TOTAL TO: oldest first by the day the GC was asked, then by the order
//      recorded, each request up to what it still asks for.
//   3. WHAT IS ORDERED: what the job's orders hold plus what its requests still ask for — a request
//      canceled whole counts for nothing, so a material whose every request was canceled is no row,
//      as one whose every order was withdrawn is none — and a material only requested is a row.
//   4. EACH REFUSAL, and the words a material's page and its activity say.
//   5. THE WRITES' SHAPE, by source: who is asked first; a request refuses a closed job and a cancel
//      does not; a cancel finds its request among the job's own rows, under the request's lock,
//      before and after its write, and takes its row back when the request is canceled past what it
//      had; one that ends a material's requests arrives on the job's list.
//   6. WHAT A GC-FURNISHED DELIVERY HANDS THEM (#694): what the job's GC-furnished deliveries hold of
//      each material and nothing of any other delivery; the inventory and a cancel both pour it over
//      the requests, a cancel reading the deliveries once for its two reads; and a cancel stands only
//      where it left nothing below zero AND took back nothing received, which two cancels taking more
//      than was left between them fail by the second clause alone.
//   7. TWO GCs ON ONE JOB (#699): a delivery fills only the requests to the GC that furnished it, so
//      what one GC's request has left — its cancel limit — moves with that GC's deliveries alone, and
//      a request naming no GC is filled by nothing; what the job counts as ordered is still both GCs'
//      sum. Which of a job's GCs a recording names: its one, the one picked, never another.
//   8. A DELIVERY FILLS ONLY WHAT WAS ASKED BY ITS DAY (#709, Soo's rule): a delivery fills the requests
//      made on or before the day it was received, a request made that day among them, and what it has
//      left fills no later request, ever; deliveries pour in the order they were received, so one
//      entered late fills as if entered on time. The form's rows pick from the materials with
//      something not yet received, each with the number its newest request carries, and its preview
//      is the same fill run with the new delivery and without it. Mutant: the date test dropped or
//      made strict, deliveries poured by their ID, a preview that does not subtract what was already
//      received, or a delivery reading the requests or finding its items outside their gates.
//
// WHAT IT CANNOT SEE: whether two processes race as `lib/gcRequest.server.js` says — measured on the
// test base and recorded in `docs/notes/materials.md` — and anything a page renders.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import { readFileSync } from "node:fs";
import {
    GC_FURNISHED_COPY,
    GC_REQUEST_COPY,
    GC_REQUEST_EVENTS,
    chosenGc,
    countsAsRequested,
    gcCancelRefusal,
    gcCancelStands,
    gcDeliveryPreview,
    gcFurnishedByMaterial,
    gcMaterialKey,
    gcRequestActivityWords,
    gcRequestPath,
    gcRequestRefusal,
    gcRequestsOf,
    jobGcs,
    openGcRequestMaterials,
    requestedByMaterial,
    requestedGcMaterialCode,
} from "../../../lib/gcRequest.js";
import { foldJobInventory, inventoryRows, materialActivity } from "../../../lib/materialStock.js";
import { callsTo, parseFile, repoPath, resolveFunction } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Requests to GC, counted as ordered and filled by the same GC's deliveries (#693, #694, #699)";

const E = GC_REQUEST_EVENTS;
const JOB = "recJOB";
const PIPE = "recPIPE";
const VALVE = "recVALVE";
const CAP = "recCAP";
const U = "recU1";
const GCA = "recGCA";
const GCB = "recGCB";

// A Requested row names its GC and carries the GC's number (#699); a Canceled row neither.
const row = (id, event, qty, material, extra = {}) => ({
    id,
    gcRequestLogId: `HYE-GCR-${id.slice(3)}`,
    job: [JOB],
    material: [material],
    event,
    qty,
    eventDate: "2026-11-25",
    gcRequestCode: "",
    gc: event === E.REQUESTED ? [GCA] : [],
    gcMaterialCode: event === E.REQUESTED ? "536691" : "",
    notes: "",
    recordedBy: [U],
    recordedAt: "2026-11-30T15:00:00.000Z",
    request: [],
    ...extra,
});
/** What GC A's deliveries hold of one material, as `gcFurnishedByMaterial` keys it: one delivery, received 11-30. */
const heldOf = (material, qty, gc = GCA) => new Map([[gcMaterialKey(gc, material), [{ id: "recDLHELD", deliveryId: "HYE-DL-261130-01", receivedDate: "2026-11-30", qty }]]]);

const R1 = row("rec261130-01", E.REQUESTED, 40, PIPE, { gcRequestCode: "GC-1001", notes: "South header." });
const C1 = row("rec261130-02", E.CANCELED, -10, PIPE, { eventDate: "2026-11-30", request: [R1.id] });
const R2 = row("rec261130-03", E.REQUESTED, 12, VALVE, { eventDate: "2026-11-26" });
const R3 = row("rec261130-04", E.REQUESTED, 5, CAP, { eventDate: "2026-11-27" });
const C3 = row("rec261130-05", E.CANCELED, -5, CAP, { eventDate: "2026-11-30", request: [R3.id] });
const ORPHAN = row("rec261130-06", E.CANCELED, -7, PIPE, { eventDate: "2026-11-28", request: ["recGONE"] });
const ENTRIES = [R1, C1, R2, R3, C3, ORPHAN];

/** One request out of `gcRequestsOf`'s. */
const of709 = (requests, id) => requests.find((r) => r.id === id);

const ordered = (id, materialRecordId, qty, poStatus = "Signed") => ({ id, materialRecordId, qty, orderedQty: poStatus === "Withdrawn" ? 0 : qty, poStatus });

export function run({ check, assert, log }) {
    // ── 1: a request's figures ───────────────────────────────────────────────
    log("a request's figures:");
    const requests = gcRequestsOf(ENTRIES);
    const of = (id) => requests.find((r) => r.id === id);
    check("one per Requested row, oldest first", requests.map((r) => r.id).join(" "), `${R1.id} ${R2.id} ${R3.id}`);
    check(
        "a request less its cancels, nothing received, the rest left",
        ["qty", "canceled", "received", "remaining"].map((k) => of(R1.id)[k]).join(" "),
        "40 10 0 30"
    );
    check("  a cancel naming a request not among the rows counts for nothing", of(R1.id).canceled, 10);
    check("  one canceled whole has nothing left", of(R3.id).remaining, 0);
    check("whether each counts as ordered", requests.map((r) => countsAsRequested(r)).join(" "), "true true false");
    check(
        "what the job has requested of each material, less its cancels, a request canceled whole left out",
        JSON.stringify([...requestedByMaterial(requests)]),
        JSON.stringify([
            [PIPE, 30],
            [VALVE, 12],
        ])
    );

    // ── 2: the fill #694 hands a total to ────────────────────────────────────
    log("");
    log("what GC-furnished deliveries fill, oldest first:");
    const OLDER = row("rec261130-07", E.REQUESTED, 8, PIPE, { eventDate: "2026-11-20" });
    const SAME_DAY = row("rec261130-08", E.REQUESTED, 6, PIPE, { eventDate: "2026-11-25" });
    const filled = gcRequestsOf([R1, C1, OLDER, SAME_DAY], heldOf(PIPE, 20));
    const at = (id) => filled.find((r) => r.id === id);
    check(
        "the request asked first is filled first, a request recorded later but asked earlier among them",
        [OLDER.id, R1.id, SAME_DAY.id].map((id) => `${at(id).received}/${at(id).remaining}`).join(" "),
        "8/0 12/18 0/6"
    );
    check("  on one day, the one recorded first", filled.map((r) => r.id).join(" "), `${OLDER.id} ${R1.id} ${SAME_DAY.id}`);
    const flooded = gcRequestsOf([R1, C1], heldOf(PIPE, 100));
    check("  each up to what it still asks for, never past it", `${flooded[0].received}/${flooded[0].remaining}`, "30/0");
    check("  and another material's total fills none of these", gcRequestsOf([R1, C1], heldOf(VALVE, 100))[0].received, 0);

    // ── 3: what is ordered ───────────────────────────────────────────────────
    log("");
    log("what a job counts as ordered:");
    const orderedItems = [ordered("recPOI1", PIPE, 80), ordered("recPOI2", CAP, 9, "Withdrawn")];
    const inventory = foldJobInventory({ orderedItems, requestedFromGc: requestedByMaterial(requests) });
    const figures = (m) => ["ordered", "poOrdered", "gcRequested"].map((k) => inventory.get(m)?.[k]).join(" ");
    check("ordered is what the orders hold plus what is still requested", figures(PIPE), "110 80 30");
    check("  a material only requested is a row, with nothing on orders", figures(VALVE), "12 0 12");
    check("  one whose request was canceled whole and whose order was withdrawn is none", inventory.has(CAP), false);
    const materialById = new Map([
        [PIPE, { itemName: "Pipe", size: '4"', unit: "EA" }],
        [VALVE, { itemName: "Valve", size: '2"', unit: "EA" }],
    ]);
    check(
        "the list carries both, by label, with their ordered figures",
        inventoryRows({ inventory, materialById, addressLabelById: new Map() })
            .rows.map((r) => `${r.label}=${r.ordered}`)
            .join(" | "),
        'Pipe 4"=110 | Valve 2"=12'
    );
    const onlyCanceled = foldJobInventory({ requestedFromGc: requestedByMaterial(gcRequestsOf([R3, C3])) });
    check("  a job whose one request was canceled whole lists nothing", onlyCanceled.size, 0);

    // ── 4: refusals and words ────────────────────────────────────────────────
    log("");
    log("refusals and words:");
    // #699 — the GC's number is asked first; the material only of a number the GC has none
    // for (#723: picked from the catalog), by the writer once it has read the number.
    const asked = { gcMaterialCode: " 536691 ", qty: 40, requestedDate: "2026-11-25", today: "2026-11-30" };
    check(
        "a request is refused for each field, in order",
        [
            gcRequestRefusal(asked),
            gcRequestRefusal({ ...asked, gcMaterialCode: "" }),
            gcRequestRefusal({ ...asked, gcMaterialCode: "   " }),
            gcRequestRefusal({ ...asked, qty: 2.5 }),
            gcRequestRefusal({ ...asked, qty: 0 }),
            gcRequestRefusal({ ...asked, requestedDate: "" }),
            gcRequestRefusal({ ...asked, requestedDate: "2026-12-01" }),
            gcRequestRefusal({ ...asked, requestedDate: "2026-11-30" }),
        ]
            .map(String)
            .join(" "),
        "null no-code no-code not-a-quantity not-a-quantity no-date future-date null"
    );
    check(
        "a cancel takes no more than is left",
        [
            gcCancelRefusal({ qty: 30, remaining: 30 }),
            gcCancelRefusal({ qty: 31, remaining: 30 }),
            gcCancelRefusal({ qty: 1, remaining: 0 }),
            gcCancelRefusal({ qty: 0, remaining: 30 }),
            gcCancelRefusal({ qty: Number.NaN, remaining: 30 }),
        ]
            .map(String)
            .join(" "),
        "null more-than-remaining nothing-left not-a-quantity not-a-quantity"
    );
    check(
        "every refusal key has words",
        ["no-material", "no-code", "pick-gc", "not-the-jobs-gc", "not-a-quantity", "no-date", "future-date", "not-allowed", "failed"].every((k) => typeof GC_REQUEST_COPY.refusals[k] === "string"),
        true
    );
    check("  a job with no GC names the job and who links one", GC_REQUEST_COPY.refusals["no-gc"]("26-DEMO-10"), "26-DEMO-10 has no GC linked yet. Ask the office to link the job's GC. Nothing was recorded.");
    check("  and the page says it in place of the form", GC_REQUEST_COPY.noGc("26-DEMO-10"), "26-DEMO-10 has no GC linked yet, so no request to GC can be recorded on it. Ask the office to link the job's GC.");
    check("  a closed job's says so with its code", GC_REQUEST_COPY.refusals.closed("26-DEMO-08"), "26-DEMO-08 is closed. Nothing was recorded.");
    check("  and one for more than is left names what is", GC_REQUEST_COPY.cancel.refusals["more-than-remaining"](30, "EA"), "Only 30 EA of this request is not yet received. Nothing was canceled.");
    check(
        "a material's page says what is ordered and how much is requested from GC",
        `${GC_REQUEST_COPY.ordered(110, "EA")} · ${GC_REQUEST_COPY.orderedSplit(80, 30)}`,
        "Ordered 110 EA · PO 80 + requested from GC 30"
    );
    check("  each request's figures, its cancels only where there are some", `${GC_REQUEST_COPY.figures(of(R1.id), "EA")} | ${GC_REQUEST_COPY.figures(of(R2.id), "EA")}`, "40 EA requested · 10 EA canceled · 0 EA received · 30 EA not yet received | 12 EA requested · 0 EA received · 12 EA not yet received");
    const activity = materialActivity({ materialRecordId: PIPE, gcRequestEntries: ENTRIES });
    check("the activity holds the material's rows from the log, marked, at no address", activity.map((r) => `${r.kind}:${r.gc}:${r.addressRecordId}`).join(" "), "Canceled:true:null Canceled:true:null Requested:true:null");
    const requestById = new Map(requests.map((r) => [r.id, r]));
    check(
        "a request says the GC it is to and the GC's two numbers, and a cancel the day its request was made",
        activity.map((r) => gcRequestActivityWords(r, "EA", requestById, new Map([[GCA, "Test GC"]]))).join(" | "),
        "Canceled 10 EA of a request to GC, requested 2026-11-25 | Canceled 7 EA of a request to GC | Recorded a request to GC for 40 EA · Test GC · GC material #536691 · GC request #GC-1001"
    );
    check(
        "  and a request recorded before #699 says neither GC nor number",
        gcRequestActivityWords({ ...activity.find((r) => r.kind === E.REQUESTED), gcRecordId: null, gcMaterialCode: "" }, "EA", requestById, new Map()),
        "Recorded a request to GC for 40 EA · GC request #GC-1001"
    );
    check(
        "a request's line on a material's page names the GC and its number for the material",
        GC_REQUEST_COPY.requested({ requestedDate: "2026-11-25", gcName: "Test GC", gcMaterialCode: "536691", gcRequestCode: "GC-1001" }, "Soo"),
        "Requested 2026-11-25 · Test GC · GC material #536691 · GC request #GC-1001 · Soo"
    );
    check("  and keeps a request's notes", activity.find((r) => r.kind === E.REQUESTED).notes, "South header.");
    check("where a request is recorded", gcRequestPath("26-DEMO-08"), "/materials/26-DEMO-08/request-to-gc");

    // ── 5: the writes' shape, by source ──────────────────────────────────────
    log("");
    log("the writes' shape:");
    const server = parseFile("lib/gcRequest.server.js");
    const fn = (name) => resolveFunction(server.ast, name) ?? { type: "Program", body: [] };
    const text = (node) => server.source.slice(node.start ?? 0, node.end ?? 0);
    const record = text(fn("recordGcRequest"));
    const order = (body, ...marks) => marks.map((m) => body.indexOf(m)).every((at, i, all) => at > 0 && (i === 0 || at > all[i - 1]));
    check(
        "a request asks who, then its fields, reads the job, refuses it closed, names one of its GCs, finds the material by the GC's number and writes",
        order(record, "canAccessJobInventory(", "gcRequestRefusal(", "getJobByRecordId(", "closedJobRefusal(", "chosenGc({ jobGcIds: job.gcs", "materialsForGcCodes(", "createGcRequestLogEntry("),
        true
    );
    check("  writing the GC it named and the number as the GC's row keeps it", /gcRecordId: gc\.gcRecordId,\s*gcMaterialCode: material\.gcMaterialCode,/.test(record), true);
    const cancel = text(fn("recordGcRequestCancel"));
    check("a cancel asks who first, and nothing of a closed job", [cancel.indexOf("canAccessJobInventory(") > 0, cancel.includes("closedJobRefusal") || cancel.includes("isClosed")].join(" "), "true false");
    const create = cancel.indexOf("createGcRequestLogEntry(");
    check(
        "  under the request's lock it reads the request, writes, and reads it again",
        [/withKeyLock\(requestLockKey\(requestRecordId\)/.test(cancel), cancel.indexOf("readRequest(") > 0 && cancel.indexOf("readRequest(") < create, cancel.indexOf("readRequest(", create) > create].join(" "),
        "true true true"
    );
    check(
        "  and takes its row back when the request is canceled past what it had, saying no figure",
        [/after && gcCancelStands\(request, after\)/.test(cancel), cancel.indexOf("takeBackGcRequestLogEntry(entry.id)", create) > create, /after \? "raced" : "request-gone"/.test(cancel)].join(" "),
        "true true true"
    );
    const read = text(fn("readRequest"));
    check("a request is found among the job's own rows, read fresh", [read.indexOf("getJobByRecordId(jobRecordId)") > 0, read.indexOf("readJobGcRequestEntries(job)") > 0].join(" "), "true true");
    const writer = readFileSync(repoPath("lib/airtable/gcRequestLog.js"), "utf8");
    check(
        "the writer refuses a row whose sign, request, GC or number does not fit its event",
        [
            /Math\.sign\(qty\) !== \(requested \? 1 : -1\)/.test(writer),
            /requested === Boolean\(requestRecordId\)/.test(writer),
            /requested !== Boolean\(gcRecordId\) \|\| requested !== \(materialCode !== ""\)/.test(writer),
        ].join(" "),
        "true true true"
    );
    const stock = parseFile("lib/materialStock.server.js");
    const inventoryFn = resolveFunction(stock.ast, "readJobInventory");
    const readInventory = stock.source.slice(inventoryFn?.start ?? 0, inventoryFn?.end ?? 0);
    const roundStart = readInventory.indexOf("await Promise.all([");
    const round = roundStart < 0 ? "" : readInventory.slice(roundStart, readInventory.indexOf("]);", roundStart));
    check("the inventory reads the job's requests beside its stock, in one round", round.includes("readJobGcRequestEntries(job)") && round.includes("readJobStock("), true);
    check("  and hands the fold what they still ask for", /requestedFromGc: requestedByMaterial\(gcRequests\)/.test(readInventory), true);
    const actions = parseFile("app/materials/[jobCode]/[materialId]/actions.js");
    const cancelAction = resolveFunction(actions.ast, "cancelGcRequestAction");
    const asks = callsTo(cancelAction ?? {}, "canAccessJobInventory")[0];
    const cancels = callsTo(cancelAction ?? {}, "recordGcRequestCancel")[0];
    check("the cancel action asks who before it cancels", Boolean(asks && cancels && asks.start < cancels.start), true);
    check(
        "  and a cancel ending the material's requests arrives on the job's list",
        /if \(result\.ok && !result\.stillRequested\) redirect\(inventoryPath\(result\.job\.jobCode\)\)/.test(actions.source.slice(cancelAction?.start ?? 0, cancelAction?.end ?? 0)),
        true
    );
    const listPage = readFileSync(repoPath("app/materials/[jobCode]/page.js"), "utf8");
    check("the job's list offers a request only on an open job", /\{isClosed\(job\) \? null : \(\s*<Link href=\{gcRequestPath\(job\.jobCode\)\}/.test(listPage), true);
    const zone = (file) =>
        `${(readFileSync(repoPath(file), "utf8").match(/name="timeZone" value=\{timeZone\}/g) || []).length}/${(readFileSync(repoPath(file), "utf8").match(/const timeZone = useReaderTimeZone\(\);/g) || []).length}`;
    check(
        "both forms send the zone their browser is in",
        `${zone("app/materials/[jobCode]/request-to-gc/RequestToGcForm.js")} ${zone("app/materials/[jobCode]/[materialId]/CancelGcRequestForm.js")}`,
        "1/1 1/1"
    );

    // ── 6: what a GC-furnished delivery hands them (#694) ─────────────────────
    log("");
    log("what GC-furnished deliveries hand the requests (#694):");
    const GC = { id: "recDLGC", deliveryId: "HYE-DL-261130-01", receivedDate: "2026-11-30", gc: [GCA] };
    const VENDOR = { id: "recDLV", deliveryId: "HYE-DL-261130-02", receivedDate: "2026-11-30", gc: [] };
    const item = (id, delivery, material, qty) => ({ id, delivery: [delivery], material: [material], qty });
    const held = gcFurnishedByMaterial({
        deliveries: [GC, VENDOR],
        deliveryItems: [item("recI1", GC.id, PIPE, 6), item("recI2", GC.id, PIPE, 4), item("recI3", VENDOR.id, PIPE, 50), item("recI4", GC.id, VALVE, 3), item("recI5", "recDLELSE", VALVE, 9)],
    });
    const heldBy = (qty) => ({ id: GC.id, deliveryId: GC.deliveryId, receivedDate: GC.receivedDate, qty });
    check(
        "what each material's GC-furnished deliveries hold from their GC, delivery by delivery, a vendor's and an unlisted delivery's left out",
        JSON.stringify([...held]),
        JSON.stringify([
            [gcMaterialKey(GCA, PIPE), [heldBy(10)]],
            [gcMaterialKey(GCA, VALVE), [heldBy(3)]],
        ])
    );
    check("  and nothing where no delivery is GC-furnished", gcFurnishedByMaterial({ deliveries: [VENDOR], deliveryItems: [item("recI3", VENDOR.id, PIPE, 50)] }).size, 0);
    // R1 asks 40, 10 canceled, so 30; 4 received leaves 26. Two cancels of 15 read 26 each, together 30.
    const before = gcRequestsOf([R1, C1], heldOf(PIPE, 4)).find((r) => r.id === R1.id);
    const cancelOf = (id, qty) => row(id, E.CANCELED, -qty, PIPE, { eventDate: "2026-11-30", request: [R1.id] });
    const afterOf = (...cancels) => gcRequestsOf([R1, C1, ...cancels], heldOf(PIPE, 4)).find((r) => r.id === R1.id);
    check("a request's figures with 4 received", ["received", "remaining"].map((k) => before[k]).join(" "), "4 26");
    const both = afterOf(cancelOf("recC15a", 15), cancelOf("recC15b", 15));
    check(
        "two cancels of 15 against 26 left: nothing below zero, what was received cut to fit",
        `${both.remaining} ${both.received}`,
        "0 0"
    );
    check("  so the cancel does not stand, by what it took back alone", gcCancelStands(before, both), false);
    check("  one of 26 stands", gcCancelStands(before, afterOf(cancelOf("recC26", 26))), true);
    check("  two that fit beside each other stand", gcCancelStands(before, afterOf(cancelOf("recC10", 10), cancelOf("recC16", 16))), true);
    check("  and one past what was asked fails by what is left", gcCancelStands({ received: 0 }, { remaining: -2, received: 0 }), false);
    check("the inventory pours what the job's GC-furnished deliveries hold over its requests", /gcRequestsOf\(gcRequestEntries, gcFurnishedByMaterial\(stock\)\)/.test(readInventory), true);
    check(
        "a cancel reads them before its write and hands the same reading to the read after it",
        [/held \?\? readJobGcFurnished\(job\)/.test(read), cancel.indexOf("readRequest(jobRecordId, requestRecordId);") > 0, cancel.indexOf("readRequest(jobRecordId, requestRecordId, received)", create) > create].join(" "),
        "true true true"
    );
    const readGc = text(fn("readJobGcFurnished"));
    check(
        "  reading the items of the GC-furnished deliveries alone",
        readGc.indexOf(".filter(isGcFurnished)") > 0 && readGc.indexOf(".filter(isGcFurnished)") < readGc.indexOf("getDeliveryItemsByRecordIds("),
        true
    );

    // ── 7: two GCs on one job (#699) ─────────────────────────────────────────
    log("");
    log("two GCs on one job (#699):");
    // A asked 10 of the pipe on 11-20, B asked 8 on 11-21; B delivered 12, A delivered 3.
    const RA = row("rec261201-01", E.REQUESTED, 10, PIPE, { eventDate: "2026-11-20", gc: [GCA] });
    const RB = row("rec261201-02", E.REQUESTED, 8, PIPE, { eventDate: "2026-11-21", gc: [GCB] });
    const fromB = { id: "recDLB", deliveryId: "HYE-DL-261130-03", receivedDate: "2026-11-30", gc: [GCB] };
    const fromA = { id: "recDLA", deliveryId: "HYE-DL-261130-04", receivedDate: "2026-11-30", gc: [GCA] };
    const twoGcs = gcFurnishedByMaterial({ deliveries: [fromB, fromA], deliveryItems: [item("recIB", fromB.id, PIPE, 12), item("recIA", fromA.id, PIPE, 3)] });
    const split = gcRequestsOf([RA, RB], twoGcs);
    const by = (id) => split.find((r) => r.id === id);
    check(
        "each GC's deliveries fill its own requests alone, the older request of the other GC passed over",
        [RA.id, RB.id].map((id) => `${by(id).received}/${by(id).remaining}`).join(" "),
        "3/7 8/0"
    );
    check("  so A's request can be canceled by 7 and no more, B's by none", [gcCancelRefusal({ qty: 7, remaining: by(RA.id).remaining }), gcCancelRefusal({ qty: 8, remaining: by(RA.id).remaining }), gcCancelRefusal({ qty: 1, remaining: by(RB.id).remaining })].map(String).join(" "), "null more-than-remaining nothing-left");
    const cancelA = row("rec261201-03", E.CANCELED, -7, PIPE, { eventDate: "2026-12-01", request: [RA.id] });
    const afterA = gcRequestsOf([RA, RB, cancelA], twoGcs);
    check("  and A's cancel of 7 stands, leaving B's request as it was", `${gcCancelStands(by(RA.id), afterA.find((r) => r.id === RA.id))} ${afterA.find((r) => r.id === RB.id).received}`, "true 8");
    check("what the job counts as ordered is both GCs' requests still asked for", requestedByMaterial(split).get(PIPE), 18);
    check(
        "a request naming no GC — recorded before #699 — is filled by nothing",
        gcRequestsOf([row("rec261201-04", E.REQUESTED, 5, PIPE, { gc: [] })], twoGcs)[0].received,
        0
    );
    check(
        "which of a job's GCs a recording names",
        [
            chosenGc({ jobGcIds: [], gcRecordId: null }).refusal,
            chosenGc({ jobGcIds: [GCA], gcRecordId: null }).gcRecordId,
            chosenGc({ jobGcIds: [GCA, GCB], gcRecordId: null }).refusal,
            chosenGc({ jobGcIds: [GCA, GCB], gcRecordId: GCB }).gcRecordId,
            chosenGc({ jobGcIds: [GCA], gcRecordId: GCB }).refusal,
        ].join(" "),
        `no-gc ${GCA} pick-gc ${GCB} not-the-jobs-gc`
    );
    check(
        "a job's GCs as a form offers them, by name, another job's left out",
        JSON.stringify(jobGcs({ gcs: [GCB, GCA] }, [{ id: GCA, gcName: "Test GC" }, { id: GCB, gcName: "Another GC" }, { id: "recGCC", gcName: "Not this job's" }])),
        JSON.stringify([
            { id: GCB, gcName: "Another GC" },
            { id: GCA, gcName: "Test GC" },
        ])
    );

    // ── 8: a delivery fills only what was asked by its day (#709) ────────────
    log("");
    log("a delivery fills only what was asked by its day (#709):");
    // GC A was asked for 10 of the pipe on 11-20 and 6 more on 11-25, the second carrying a corrected number.
    const P1 = row("rec261120-01", E.REQUESTED, 10, PIPE, { eventDate: "2026-11-20", gcRequestCode: "GC-2001" });
    const P2 = row("rec261125-01", E.REQUESTED, 6, PIPE, { eventDate: "2026-11-25", gcMaterialCode: "536691-R" });
    const delivery = (deliveryId, receivedDate, qty) => ({ id: `rec${deliveryId.slice(7)}`, deliveryId, receivedDate, qty });
    const pour = (...deliveries) => {
        const out = gcRequestsOf([P1, P2], new Map([[gcMaterialKey(GCA, PIPE), deliveries]]));
        return [P1.id, P2.id].map((id) => out.find((r) => r.id === id)).map((r) => `${r.received}/${r.remaining}`).join(" ");
    };
    check("12 received 11-22 fill the request of 11-20 and leave the request of 11-25 alone", pour(delivery("HYE-DL-261122-01", "2026-11-22", 12)), "10/0 0/6");
    check("  and the 2 left over fill it no later either, when another delivery comes", pour(delivery("HYE-DL-261122-01", "2026-11-22", 12), delivery("HYE-DL-261130-01", "2026-11-30", 1)), "10/0 1/5");
    check("16 received 11-25 fill both, a request made that day among them", pour(delivery("HYE-DL-261125-01", "2026-11-25", 16)), "10/0 6/0");
    check(
        "a delivery entered late fills by the day it was received, not by its ID",
        pour(delivery("HYE-DL-261130-02", "2026-11-22", 10), delivery("HYE-DL-261126-01", "2026-11-26", 6)),
        "10/0 6/0"
    );

    const V1 = row("rec261118-01", E.REQUESTED, 2, VALVE, { eventDate: "2026-11-18", gcMaterialCode: "V-77" });
    const C9 = row("rec261121-01", E.REQUESTED, 3, CAP, { eventDate: "2026-11-21", gc: [GCB], gcMaterialCode: "B-9" });
    const asked709 = gcRequestsOf([P1, P2, V1, C9], new Map([[gcMaterialKey(GCA, PIPE), [delivery("HYE-DL-261122-01", "2026-11-22", 4)]]]));
    check(
        "the rows pick from A's materials with something not yet received, oldest open first, each with its newest request's number",
        JSON.stringify(openGcRequestMaterials(asked709, GCA)),
        JSON.stringify([
            { materialRecordId: VALVE, remaining: 2, gcMaterialCode: "V-77" },
            { materialRecordId: PIPE, remaining: 12, gcMaterialCode: "536691-R" },
        ])
    );
    check("  a material received in full is not among them", openGcRequestMaterials(gcRequestsOf([V1], new Map([[gcMaterialKey(GCA, VALVE), [delivery("HYE-DL-261118-01", "2026-11-18", 2)]]])), GCA).length, 0);
    check(
        "an item copies the newest request's number, and none for material nobody requested from the GC",
        [requestedGcMaterialCode(asked709, GCA, PIPE), requestedGcMaterialCode(asked709, GCA, CAP) || "none", requestedGcMaterialCode(asked709, GCB, CAP)].join(" "),
        "536691-R none B-9"
    );
    const preview = (receivedDate, qty, material = PIPE) => {
        const { fills, beyond, later } = gcDeliveryPreview({
            requests: asked709.filter((r) => r.gcRecordId === GCA),
            delivered: material === PIPE ? [delivery("HYE-DL-261122-01", "2026-11-22", 4)] : [],
            materialRecordId: material,
            receivedDate,
            qty,
        });
        return `${fills.map((f) => `${f.request.requestedDate}:${f.qty}`).join(",") || "-"} beyond ${beyond}${later ? " later" : ""}`;
    };
    check("the preview of 15 received 11-30: what each request still asked for, then the rest", preview("2026-11-30", 15), "2026-11-20:6,2026-11-25:6 beyond 3");
    check("  of 9 received 11-23: the request of 11-25 not filled, and said why", preview("2026-11-23", 9), "2026-11-20:6 beyond 3 later");
    check("  of material nobody requested: all of it beyond", preview("2026-11-30", 5, CAP), "- beyond 5");

    const words = GC_FURNISHED_COPY.requests;
    check(
        "an option names the material, the GC's number and what is not yet received",
        `${words.option({ label: 'Pipe 4"', gcMaterialCode: "536691-R", remaining: 12, unit: "EA" })} | ${words.option({ label: 'Pipe 4"', gcMaterialCode: "", remaining: 12, unit: "EA" })}`,
        'Pipe 4" · GC material #536691-R — 12 EA not yet received | Pipe 4" — 12 EA not yet received'
    );
    check("  a request the preview fills, by its day and the GC's request #", `${words.fills(of709(asked709, P1.id))} | ${words.fills(of709(asked709, P2.id))}`, "Requested 2026-11-20 · GC request #GC-2001 | Requested 2026-11-25");
    check("  and what goes beyond", words.beyond(3, "EA"), "3 EA is more than was requested from GC by the received date, so it goes into stock without a request to GC.");

    const reader = text(fn("readGcRequestsForDelivery"));
    check(
        "the form's read asks the delivery's rule, then reads the job, then holds the GC to the job's before reading its requests",
        order(reader, "canAccessJobDeliveries(user, jobRecordId)", "getJobByRecordId(jobRecordId)", "(job.gcs ?? []).includes(gcRecordId)", "readJobGcRequestEntries(job)"),
        true
    );
    const route = readFileSync(repoPath("app/api/deliveries/gc-requests/route.js"), "utf8");
    check(
        "  behind a session, a refusal answered as not found",
        order(route, "getActiveUser()", "readGcRequestsForDelivery(", 'if (result.refusal) return NextResponse.json({ error: "Not found." }, { status: 404 });'),
        true
    );
    const furnished = text(fn("gcFurnishedItems"));
    check(
        "the action's items, read in one query: a pick the job never requested from the GC refused, then a catalog pick that is no row of it (#723)",
        order(furnished, "getMaterialsByRecordIds([...new Set([...pickedIds, ...namedIds])])", 'return { refusal: "not-requested" }', 'return { refusal: "no-material" }', "materialCopy("),
        true
    );
    const form = readFileSync(repoPath("app/deliveries/new/DeliveryForm.js"), "utf8");
    check("the form previews by the same fill, never a second", /gcDeliveryPreview\(\{ requests: gcList\.requests, delivered: gcList\.delivered\[materialRecordId\] \?\? \[\], materialRecordId, receivedDate, qty \}\)/.test(form), true);

    // ── anti-vacuity ─────────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — this check is seen to be able to fail:");
    assert("a delivery is seen to fill a request made after its day once its day is later", pour(delivery("HYE-DL-261130-01", "2026-11-30", 16)) === "10/0 6/0");
    assert("the #709 bodies were found", [reader, furnished].every((body) => body.length > 100) && route.length > 100);
    assert("the fixture's rows are read as requests and cancels, not passed over", requests.length === 3 && of(R1.id).canceled > 0);
    assert("a fold handed no requests is seen to differ", foldJobInventory({ orderedItems }).get(PIPE)?.ordered === 80 && !foldJobInventory({ orderedItems }).has(VALVE));
    assert("the ordering reader is seen to say no", order("b a", "a", "b") === false);
    assert("the source reader found the functions it reads", [record, cancel, read, readInventory, readGc].every((body) => body.length > 100));
    assert("a GC-furnished delivery's total is seen to fill a request", gcRequestsOf([R1, C1], held).find((r) => r.id === R1.id).received === 10);
}

if (isMain(import.meta.url)) standalone(title, run);
