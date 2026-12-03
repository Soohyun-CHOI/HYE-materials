// The three links a retroactive request stands on (#674), made by this script on both bases, and
// the descriptions #674 made false rewritten. Schema alone: no row is written on either base.
// Re-run safe: each step asks the base first and does only what is still undone, so a second run
// on a finished base writes nothing.
//
// WHY. Material bought before its order reached a request two ways: an overage request raised from
// a delivery past its ordered item (#167), and a direct purchase recorded apart from the invoices
// (#272). #674 makes them one kind, the retroactive request, raised from the invoice item that
// charges what no order covers. So:
//   - `Invoices."Job"` (far side `Jobs."Invoices"`): the job of an invoice that charges no order,
//     which an order would otherwise give it;
//   - `Purchase Requests."Invoice"` (far side `Invoices."Purchase Requests"`): the invoice a
//     retroactive request was raised from, and what makes a request one (lib/prKind.js);
//   - `PR Items."Invoice Item"` (far side `Invoice Items."PR Items"`): the invoice item a request's
//     item covers, which caps its quantity and which the order's generation links to the ordered
//     item made from it.
//
// WHAT A RUN DOES, IN ORDER, each step skipped where the base already holds its result:
//   1. makes each link, described, and names and describes its far side;
//   2. rewrites each description listed in PATCHES below, and the `Direct Purchases` table's.
// A field or table PATCHES names that is no longer on the base was deleted by hand, and a run says
// so rather than failing: the overage and direct-purchase fields go once the merged code is
// deployed, and the order to delete them in is the PR's.
//
// `prefersSingleRecordLink` IS REFUSED ON CREATE (`docs/notes/airtable-access.md`), so each link is
// made allowing many records and the app writes one. Turning each single is a hand step on each
// base, which the re-read reports, and the run exits 2 until all three are done.
//
// Usage (from the repo root):
//   node --env-file=.env.local scripts/import/ran/add_retroactive_links_674.mjs            (dry run)
//   node --env-file=.env.local scripts/import/ran/add_retroactive_links_674.mjs --apply
//   AIRTABLE_BASE=live ... --apply   (the live base)
//
// A LEDGER BEFORE EACH WRITE, to `scripts/import/ledgers/add_retroactive_links_674-<base>-<instant>.jsonl`:
// each description with what it held, and each field made. A field cannot be deleted through the
// API, so the way back is the hand.
//
// THE PROTECTED-TABLE GUARD ASKS BEFORE EVERY REQUEST (#531). One description this run rewrites is
// `Asset Log."Recorded By"`'s, so it reaches that table, and on the live base
// `scripts/protectedTables.mjs:refusesBeyondDescriptions` lets through a schema read and a description
// alone. The links were made on both bases on 2026-12-03, before the guard was asked here, and the
// ledgers record that run; a run on either base since makes nothing and sends only what the guard
// lets through. The live ledger of 2026-12-03T19-09-42 ends on a far side's patch the guard refused
// before sending, since it carried the name beside the description; the next ledger's run sent the
// description alone.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base holds everything as specified, 1 something
// failed or is not as specified, 2 a dry run with something to do, or a link not yet single.

import fs from "node:fs";
import path from "node:path";
import { resolveAirtableBase } from "../../../lib/airtableBase.js";
import { refusesBeyondDescriptions } from "../../protectedTables.mjs";

const META_ROOT = "https://api.airtable.com/v0/meta";
const SCRIPT = "add_retroactive_links_674";
const MADE_BY = "Made by scripts/import/ran/add_retroactive_links_674.mjs.";

const LINKS = [
    {
        table: "Invoices",
        name: "Job",
        to: "Jobs",
        description:
            "Issue #674 -- the job an invoice that charges no order was bought for, picked by the office on /invoices/new or " +
            "the edit screen and app-enforced single-record. Read, and written by a save, only while none of the invoice's " +
            "items names an ordered item, and left as it stands once one does: an invoice charging an order takes its job " +
            "from its orders' requests (lib/invoiceJob.js). Who may see the invoice and who may raise a retroactive " +
            "request from it follow the job (lib/invoiceVisibility.js), so an invoice with no order and no job is the " +
            "office's alone. " +
            MADE_BY,
        inverse: "Invoices",
        inverseDescription:
            'Reverse link of Invoices."Job" (#674): the invoices recorded on this job while they charged no order.',
    },
    {
        table: "Purchase Requests",
        name: "Invoice",
        to: "Invoices",
        description:
            "Issue #674 -- the invoice this retroactive request was raised from, app-enforced single-record. A request " +
            "linking an invoice IS a retroactive request (lib/prKind.js), and nothing else says so: no field on this table " +
            "names a kind. Written once, when the request is first saved from the invoice's page, and never changed; the " +
            "request's vendor and job are the invoice's. Empty on every other request. " +
            MADE_BY,
        inverse: "Purchase Requests",
        inverseDescription:
            'Reverse link of Purchase Requests."Invoice" (#674): the retroactive requests raised from this invoice, a ' +
            "withdrawn one's too. The invoice's page lists them, and who may see the invoice reaches it through them.",
    },
    {
        table: "PR Items",
        name: "Invoice Item",
        to: "Invoice Items",
        description:
            "Issue #674 -- on a retroactive request's item, the invoice item it covers, app-enforced single-record. Its Qty " +
            "may not pass what that invoice item charges beyond its ordered item, or the invoice item's whole Qty where it " +
            "names none (lib/retroactiveRequest.js). When the request's order is generated, that invoice item -- or the " +
            "part beyond its order, split off -- is linked to the ordered item made from this one. Empty on every item of " +
            "any other request. " +
            MADE_BY,
        inverse: "PR Items",
        inverseDescription:
            'Reverse link of PR Items."Invoice Item" (#674): the retroactive request items raised to cover this invoice ' +
            "item, a withdrawn request's too.",
    },
];

/** Descriptions #674 made false. `deletable` marks a field that goes by hand once the code is deployed. */
const PATCHES = [
    {
        table: "Jobs",
        field: "Closed Date",
        description:
            "Issue #488 -- the day this job's work ended. A day here closes the job, whichever day it is, and an empty cell " +
            "is an open job: clear it to reopen one. A closed job is offered nowhere a job is newly chosen -- a purchase " +
            "request, a delivery, an invoice that charges no order, an asset's registration, lending and change of job, a " +
            "user's jobs at sign-in, a new address -- and a write naming it there is refused, while every record already " +
            "naming it keeps it, the Equipment & Tools list still offers it and its assets are still recorded. Typed here " +
            "by the office until the job's page (#487) closes and reopens a job. Judged by lib/closedJob.js alone. Made by " +
            "scripts/import/ran/add_closed_date_488.mjs.",
    },
    {
        table: "Purchase Requests",
        field: "Overage Delivery Items",
        deletable: true,
        description:
            'Issue #167 -- the reverse of Delivery Items."Overage PR". Read and written by no code since #674, which ' +
            "raises a retroactive request from an invoice item instead of an overage request from a delivery; deleted by " +
            'hand with Delivery Items."Overage PR" once the merged code is deployed.',
    },
    {
        table: "Delivery Items",
        field: "Overage PR",
        deletable: true,
        description:
            "Issue #167 -- the overage request raised for this row's over-delivery. Read and written by no code since #674, " +
            "which raises a retroactive request from an invoice item instead; deleted by hand, with its far side " +
            'Purchase Requests."Overage Delivery Items", once the merged code is deployed.',
    },
    {
        table: "Delivery Items",
        field: "Over Delivered",
        description:
            "Issue #162 — backend-set: this row's quantity was delivered beyond what was ordered. Over-delivery is flagged, " +
            "never refused; the vendor shipped what it shipped.\n\n" +
            "Kept as its own row rather than swelling the last allocated row, so the flagged quantity IS the excess and " +
            "needs no arithmetic to recover, and every unflagged row remains a within-order fact. Set either when the " +
            "entered quantity exceeded everything undelivered, or when a packing list named a PO with nothing undelivered " +
            "left on it.\n\n" +
            "Cleared when the order of a retroactive request covering the same excess is generated (#674) and the row is " +
            "re-attached to that order's own ordered item.",
    },
    {
        table: "Delivery Items",
        field: "Former PO Item",
        description:
            "Issue #167 — the ordered item this row was allocated against BEFORE it was re-attached. Written in the same " +
            "update() that re-points PO Item and clears Over Delivered, so it appears exactly when the row moves: since " +
            "#674, when the order of a retroactive request covering the same excess is generated.\n\n" +
            "Always a past value: empty on a row that never moved, the previous ordered item on one that did. A row moves " +
            "at most once, since only a row marked Over Delivered moves and the move clears the mark.",
    },
    {
        table: "PO Items",
        field: "Former Delivery Items",
        description:
            'Issue #167 — the reverse of Delivery Items."Former PO Item": the delivery rows that used to be allocated ' +
            "against this ordered item and have since been re-attached elsewhere. Nothing writes this side, and since #674 " +
            "removed the overage banner that read it, nothing reads it.",
    },
    {
        table: "Invoices",
        field: "Recorded By",
        description:
            "Who entered this invoice (#382). Written from the session by createInvoiceAction and by nothing else — " +
            "updateInvoice has no parameter for it, because an edit does not change who typed the record in. App-enforced " +
            "single-record. Audit only, unlike Deliveries', which also decides who may delete. Empty on every invoice " +
            "entered before this field existed: nothing backfills them, since the base records no fact that would say who.",
    },
    {
        table: "Invoice Items",
        field: "PO Item",
        description:
            "Issue #278 — the exact ordered item this invoice item reconciles against, chosen from the invoice's orders on " +
            "entry and edit, single-record in practice (app-enforced).\n\n" +
            "EMPTY ON MATERIAL NO ORDER STANDS BEHIND (#674). The office records it from the vendor's invoice by choosing " +
            "Not on a PO, with Item Name, Unit, Qty and Unit Price typed, and it reconciles against nothing until a " +
            "retroactive request raised from it is approved: when that request's order is generated, the ordered item made " +
            "for it is written here (lib/retroactiveRequest.server.js). From #278 to #674 the app refused an empty one.",
    },
    {
        table: "Invoice Items",
        field: "Has Price Variance",
        description:
            "Price variance (#623): true when this item's Unit Price differs from its ordered item's by more than a cent " +
            "(lib/variance.js:checkPriceVariance), and false on an item that names no ordered item (#674). Variance Flag " +
            "until #623, when it held a quantity over the order as well; that half is Has Quantity Variance. Backend-set by " +
            "createInvoiceAction, updateInvoiceAction and the generation of a retroactive request's order (#674), which " +
            "links the invoice item it covers.",
    },
    {
        table: "Invoice Items",
        field: "Position",
        description:
            "Issue #660 -- where this item stands on the vendor's invoice: 1 for the first item the vendor wrote, then in " +
            "the order written. One item the vendor wrote is spread over the ordered items of the invoice's orders that " +
            "hold its material at its ordered price, oldest order first (lib/invoiceSpread.js), and every invoice item it " +
            "was spread into holds the same number, so the invoice's page reads them back as one item with a share per " +
            "order. Written by createInvoiceAction; copied by the edit screen onto a share it adds and by a retroactive " +
            "request's order (#674) onto the invoice item it splits off. A row with none -- made by hand -- reads as an " +
            "item of its own. Made by scripts/import/ran/add_invoice_item_position_660.mjs, which numbered the test base's " +
            "rows standing then by the fold the page drew them with: one number per Material and Unit Price, in Invoice " +
            "Item ID order.",
    },
    {
        table: "Invoice Variance Log",
        field: "Recorded By",
        description:
            "Who accepted it, or whose edit reopened or cleared it; blank where no person did, as when a retroactive " +
            "request's order is generated (#674). One record, enforced by the app.",
    },
    {
        table: "Asset Log",
        field: "Recorded By",
        description:
            'Issue #334 -- who performed the scan or set the status, read from the session. Same word as Deliveries."Recorded ' +
            'By" for the same relationship. Everyone who scans therefore needs an account, which is why the asset pages ' +
            "open to every signed-in user (#337). Single-record, app-enforced.",
    },
];

const TABLE_PATCHES = [
    {
        table: "Direct Purchases",
        deletable: true,
        description:
            "Issue #272's direct purchases. Read and written by no code since #674, which records material bought before " +
            "its order as an invoice that charges no order and raises a retroactive request from it; deleted by hand once " +
            "the merged code is deployed, with the links to it on Users, Jobs, Vendors and Purchase Requests. Neither base " +
            "held a row when #674 measured them, on 2026-12-03. Its fields' descriptions say what it was.",
    },
];

let airtable = null;
let which = null;
let calls = 0;
let ledgerPath = null;

const log = (line = "") => console.log(line);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(method, url, body) {
    if (refusesBeyondDescriptions({ script: SCRIPT, method, url, body })) {
        throw new Error(`${SCRIPT}: the protected-table guard refused ${method} ${url}`);
    }
    calls++;
    await sleep(220); // five a second at most (#553)
    const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${airtable.apiKey}`, "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${text}`);
    return text === "" ? null : JSON.parse(text);
}

function openLedger(kind) {
    if (ledgerPath) return;
    const dir = path.join("scripts", "import", "ledgers");
    fs.mkdirSync(dir, { recursive: true });
    ledgerPath = path.join(dir, `${SCRIPT}-${kind}-${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`);
    fs.appendFileSync(ledgerPath, `${JSON.stringify({ at: new Date().toISOString(), type: "run", script: SCRIPT, base: which, kind })}\n`);
}

function ledger(entry) {
    fs.appendFileSync(ledgerPath, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);
}

function finish(code, why) {
    log("");
    log(`${calls} Airtable call(s). Exit ${code}${why ? ` — ${why}` : ""}.`);
    if (ledgerPath) log(`ledger: ${ledgerPath}  (commit it)`);
    return code;
}

async function readTables() {
    const json = await request("GET", `${META_ROOT}/bases/${airtable.baseId}/tables`);
    return json.tables;
}

const tableNamed = (tables, name) => tables.find((t) => t.name === name) ?? null;
const fieldNamed = (table, name) => table?.fields.find((f) => f.name === name) ?? null;

function mustTable(tables, name) {
    const table = tableNamed(tables, name);
    if (!table) throw new Error(`the base holds no ${name}`);
    return table;
}

/** A link as it stands: `{ table, target, field, inverse }`, `field` null where it is not made. */
function readLink(tables, spec) {
    const table = mustTable(tables, spec.table);
    const target = mustTable(tables, spec.to);
    const field = fieldNamed(table, spec.name);
    if (field && (field.type !== "multipleRecordLinks" || field.options.linkedTableId !== target.id)) {
        throw new Error(`${spec.table}."${spec.name}" stands as a ${field.type} that is not a link to ${spec.to}`);
    }
    const inverse = field ? target.fields.find((f) => f.id === field.options.inverseLinkFieldId) ?? null : null;
    return { table, target, field, inverse };
}

const fieldUrl = (table, field) => `${META_ROOT}/bases/${airtable.baseId}/tables/${table.id}/fields/${field.id}`;

async function patchField(table, field, patch) {
    ledger({ act: "patch-field", table: table.id, field: field.id, before: { name: field.name, description: field.description ?? null }, after: patch });
    await request("PATCH", fieldUrl(table, field), patch);
}

/** Every step a run takes, as text; a dry run on each base prints the same list when they agree. */
async function steps(apply) {
    const would = apply ? "" : "would ";
    let due = 0;

    for (const spec of LINKS) {
        let tables = await readTables();
        let link = readLink(tables, spec);
        const label = `${spec.table}."${spec.name}"`;
        if (!link.field) {
            due++;
            log(`  1. ${would}make ${label}, a link to ${spec.to}, described`);
            if (apply) {
                ledger({ act: "create-field", table: link.table.id, name: spec.name });
                const made = await request("POST", `${META_ROOT}/bases/${airtable.baseId}/tables/${link.table.id}/fields`, {
                    name: spec.name,
                    type: "multipleRecordLinks",
                    options: { linkedTableId: link.target.id },
                    description: spec.description,
                });
                ledger({ act: "created-field", table: link.table.id, field: made.id, inverse: made.options?.inverseLinkFieldId ?? null });
                log(`     made ${made.id}`);
                tables = await readTables();
                link = readLink(tables, spec);
            }
        } else if (link.field.description !== spec.description) {
            due++;
            log(`  1. ${would}rewrite ${label}'s description`);
            if (apply) await patchField(link.table, link.field, { description: spec.description });
        } else log(`  1. ${label} stands`);

        const inverseLabel = `${spec.to}."${spec.inverse}"`;
        if (link.inverse && (link.inverse.name !== spec.inverse || link.inverse.description !== spec.inverseDescription)) {
            due++;
            log(`  1. ${would}name the far side ${inverseLabel}, described`);
            // Only what differs: a name sent beside a description is refused on the live base,
            // where the guard lets descriptions alone through (#531), and the name stands there.
            const patch = {};
            if (link.inverse.name !== spec.inverse) patch.name = spec.inverse;
            if (link.inverse.description !== spec.inverseDescription) patch.description = spec.inverseDescription;
            if (apply) await patchField(link.target, link.inverse, patch);
        } else if (link.inverse) log(`  1. ${inverseLabel} stands`);
        else if (!apply) {
            due++;
            log(`  1. ${would}name the far side ${inverseLabel}, described`);
        }
    }

    const tables = await readTables();
    for (const spec of PATCHES) {
        const label = `${spec.table}."${spec.field}"`;
        const table = mustTable(tables, spec.table);
        const field = fieldNamed(table, spec.field);
        if (!field) {
            if (!spec.deletable) throw new Error(`the base holds no ${label}`);
            log(`  2. no ${label} on the base — deleted by hand`);
        } else if (field.description !== spec.description) {
            due++;
            log(`  2. ${would}rewrite ${label}'s description`);
            if (apply) await patchField(table, field, { description: spec.description });
        } else log(`  2. ${label} described as specified`);
    }
    for (const spec of TABLE_PATCHES) {
        const table = tableNamed(tables, spec.table);
        if (!table) {
            if (!spec.deletable) throw new Error(`the base holds no ${spec.table}`);
            log(`  2. no ${spec.table} table on the base — deleted by hand`);
        } else if (table.description !== spec.description) {
            due++;
            log(`  2. ${would}rewrite the ${spec.table} table's description`);
            if (apply) {
                ledger({ act: "patch-table", table: table.id, before: { description: table.description ?? null }, after: { description: spec.description } });
                await request("PATCH", `${META_ROOT}/bases/${airtable.baseId}/tables/${table.id}`, { description: spec.description });
            }
        } else log(`  2. the ${spec.table} table described as specified`);
    }
    return due;
}

async function main() {
    const apply = process.argv.slice(2).includes("--apply");
    try {
        airtable = resolveAirtableBase();
    } catch (error) {
        log(`${error.message} — run with --env-file=.env.local`);
        return 1;
    }
    which = airtable.live ? "live" : "test";
    log("=".repeat(72));
    log("The links a retroactive request stands on (#674)");
    log(`base ${airtable.baseId} (${which})${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    if (apply) openLedger(which);
    const due = await steps(apply);
    if (!apply) return finish(due === 0 ? 0 : 2, due === 0 ? "nothing to do" : `a dry run — ${due} to do`);

    // ── the re-read ──────────────────────────────────────────────────────────
    const tables = await readTables();
    const faults = [];
    const multiple = [];
    for (const spec of LINKS) {
        const link = readLink(tables, spec);
        const label = `${spec.table}."${spec.name}"`;
        if (!link.field) {
            faults.push(`${label} is not made`);
            continue;
        }
        if (link.field.description !== spec.description) faults.push(`${label}'s description reads otherwise`);
        if (!link.inverse || link.inverse.name !== spec.inverse || link.inverse.description !== spec.inverseDescription) {
            faults.push(`${spec.to}."${spec.inverse}" is not as specified`);
        }
        log(`  re-read: ${label} (${link.field.id}) → ${spec.to}, far side ${spec.to}."${link.inverse?.name}" (${link.inverse?.id})`);
        if (!link.field.options.prefersSingleRecordLink) multiple.push(label);
    }
    for (const spec of PATCHES) {
        const field = fieldNamed(tableNamed(tables, spec.table), spec.field);
        if (field && field.description !== spec.description) faults.push(`${spec.table}."${spec.field}"'s description reads otherwise`);
    }
    for (const spec of TABLE_PATCHES) {
        const table = tableNamed(tables, spec.table);
        if (table && table.description !== spec.description) faults.push(`the ${spec.table} table's description reads otherwise`);
    }
    for (const fault of faults) log(`  [FAULT] ${fault}`);
    if (faults.length) return finish(1, "not as specified");
    if (multiple.length) {
        log("");
        for (const label of multiple) log(`  HAND STEP: in Airtable, ${label} → turn off "Allow linking to multiple records".`);
        return finish(2, `${multiple.length} link(s) allow several records until the hand step`);
    }
    return finish(0);
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(error);
        process.exit(1);
    }
);
