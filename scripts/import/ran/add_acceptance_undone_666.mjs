// What taking an acceptance back needs on the base (#666): one more event on
// `Invoice Variance Log."Event"`, and the descriptions it makes false rewritten.
//
// WHAT. An Admin may take back the acceptance of a Price variance at any time — right after
// accepting by mistake, or long after — and the variance reads open again, with who reopened it
// and when. Each time is a row on the log #648 made, `Acceptance undone`, apart from `Reopened`,
// which an edit writes when the figures an acceptance stood on move. This needs:
//
//   Invoice Variance Log."Event"         one option after `Declined`: Acceptance undone — A HAND
//                                        STEP, see below
//
// and rewrites the descriptions of the log table, its `Event`, `Our Figure` and `Recorded By`,
// the log's reverse links on `Invoices` and `Users`, and `Invoice Items."Price Variance
// Accepted"`, the cache the new row clears. Why it is an event of its own, takes no reason and
// brings no vendor mark back is `docs/notes/deliveries-and-invoices.md`, "Reopening an accepted
// variance (#666)".
//
// THE OPTION IS A HAND STEP ON BOTH BASES. An existing select's choices cannot be PATCHed
// (`docs/notes/airtable-access.md`), and the other route — a row written with `typecast` and
// deleted — writes a record, which this run does not. So the run prints the step, and exits 2
// until the re-read finds the seven options in order, in `EVENT_CHOICES`' colors; a list holding
// anything else stops it at 1. Soo took the step on both bases on 2026-12-04, before this run's
// first read. `add_variance_waits_672.mjs`, which checks for six, stops at 1 on either base since.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/add_acceptance_undone_666-<base>-<at>.jsonl`,
// each description it replaces with the text before, first. A description is put back by the
// same PATCH with the two sides swapped; the option is taken out by hand, which empties every row
// holding it (`airtable-access.md`), so not once a row does.
//
// AND IT LOOKS AFTERWARDS: every table's and field's id, name, type, options and description
// against the read before, the descriptions this writes set aside, and those against what it
// writes.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_acceptance_undone_666.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_acceptance_undone_666.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_acceptance_undone_666.mjs   (dry run, live)
//
// No loader flag: this file imports only built-ins and the base's module.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base reads as this run leaves it and the
// options stand, 1 something failed or a field is not the one this expects, 2 a dry run with
// something still to write, or the hand step still to take.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

/** The base this run reaches (#534), resolved at the top of main(). */
let airtable = null;

const SCRIPT = "add_acceptance_undone_666";

const API_ROOT = "https://api.airtable.com/v0";

const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

/** The tables, by the ids both bases share (#534), and the two named alike on each. */
const INVOICES = { name: "Invoices", id: "tbl2Z4wEbU64YU14o" };
const INVOICE_ITEMS = { name: "Invoice Items", id: "tblg3coc94b7odikV" };
const USERS = { name: "Users" };
const LOG = { name: "Invoice Variance Log" };

/**
 * Every option `Event` holds once the hand step is taken, in order
 * (`lib/variance.js:VARIANCE_EVENTS`): #648's three, #672's three in the colors its hand step
 * left, and this one in the color it asked for.
 */
const EVENT_CHOICES = [
    { name: "Accepted", color: "greenLight2" },
    { name: "Reopened", color: "orangeLight2" },
    { name: "Cleared", color: "grayLight2" },
    { name: "Raised with vendor", color: "blueLight2" },
    { name: "Site asked", color: "cyanLight2" },
    { name: "Declined", color: "redLight2" },
    { name: "Acceptance undone", color: "yellowLight2" },
];

/** The list as #672 left it, which the hand step adds to. */
const FORMER_EVENT_CHOICES = EVENT_CHOICES.slice(0, 6);

const ADDED = EVENT_CHOICES.slice(6);

/** What Soo does on each base, word for word. */
const HAND_STEP =
    `In ${LOG.name}, open the Event field and add one option at the end of its list, after "Declined": ` +
    ADDED.map((c) => `"${c.name}" in ${c.color}`).join(", then ") +
    ". Edit nothing else in the list.";

const TABLE_DESCRIPTION =
    "What has happened to an invoice item's variances (#648, #672, #666), append-only. An Admin accepts a Price variance with " +
    "a reason (Accepted), and may take the acceptance back at any time, which opens it again (Acceptance undone, #666); an " +
    "edit that changes the two figures it was accepted on while the variance still stands opens it again too (Reopened), and " +
    "one that leaves no variance clears it (Cleared). An Admin marks a Price variance or a Quantity variance as taken up with " +
    "the vendor (Raised with vendor), or asks the site for a retroactive request for a Quantity variance (Site asked), which " +
    "the site may decline with a reason (Declined). An acceptance's state is cached on its row — Invoice Items.\"Price " +
    "Variance Accepted\" — and a standing ask's moment on Invoice Items.\"Site Asked At\", each written by " +
    "lib/variance.server.js with the row that moved it, never by a formula. A totals difference was accepted here too until " +
    "#673, which settles it when the invoice is entered (Invoices.\"Totals Reason\").";

/** The descriptions rewritten, by table and field name; a reverse link is found by its link. */
const DESCRIPTIONS = [
    {
        table: LOG,
        field: "Event",
        description:
            "Accepted: an Admin accepted a Price variance, with a reason (a totals difference too until #673). Reopened: an " +
            "edit changed the two figures it was accepted on and the variance still stands. Cleared: an edit, or a retroactive " +
            "request's order, left no variance, which ends everything standing on it. Raised with vendor (#672): an Admin took " +
            "a Price variance or a Quantity variance up with the vendor, which an Accepted or Cleared row ends. Site asked " +
            "(#672): an Admin asked the site for a retroactive request for a Quantity variance, which a Declined or Cleared row " +
            "ends, as does a request raised after it being withdrawn, which writes no row. Declined (#672): the site declined " +
            "that ask, with a reason. Acceptance undone (#666): an Admin took an acceptance back, with no reason, which opens " +
            "the variance again and brings back no Raised with vendor mark the acceptance ended. lib/variance.js and " +
            "lib/varianceWait.js decide what each row ends.",
    },
    {
        table: LOG,
        field: "Our Figure",
        description:
            "The side it is held against when this row was written: the ordered item's Unit Price or its Qty — Calculated " +
            "Total on a Totals differ row, written until #673. An acceptance stands while both figures are what its Accepted " +
            "row holds, until an Admin takes it back (#666).",
    },
    {
        table: LOG,
        field: "Recorded By",
        description:
            "Who accepted it or took the acceptance back (#666), raised it with the vendor, asked the site or declined the ask " +
            "(#672), or whose edit reopened or cleared it; blank where no person did, as when a retroactive request's order is " +
            "generated (#674). One record, enforced by the app.",
    },
    {
        table: INVOICE_ITEMS,
        field: "Price Variance Accepted",
        description:
            "True while an Admin's acceptance of this item's price variance stands (#648): its latest Invoice Variance Log " +
            "row is Accepted. Written by lib/variance.server.js with that row, and cleared with a Reopened, Cleared or " +
            "Acceptance undone one (#666). Read only beside Has Price Variance.",
    },
    {
        table: INVOICES,
        reverseOf: "Invoice",
        description:
            "Reverse link of Invoice Variance Log.\"Invoice\" (#648): every row recorded against this invoice's variances. The " +
            "invoice detail reads them for who accepted each and why, who took an acceptance back (#666), who raised one with " +
            "the vendor, and who asked the site and whether it declined (#672).",
    },
    {
        table: USERS,
        reverseOf: "Recorded By",
        description:
            "Reverse link of Invoice Variance Log.\"Recorded By\" (#648): every acceptance and acceptance taken back (#666), " +
            "reopening, clearing, raising with the vendor, ask of the site and decline (#672) this person recorded.",
    },
];

let calls = 0;

function log(line = "") {
    console.log(line);
}

async function request(method, path, body) {
    calls++;
    const res = await fetch(`${API_ROOT}${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${airtable.apiKey}`,
            "Content-Type": "application/json",
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
    return text === "" ? null : JSON.parse(text);
}

async function readTables(baseId) {
    return (await request("GET", `/meta/bases/${baseId}/tables`)).tables;
}

const fieldNamed = (table, name) => table?.fields.find((f) => f.name === name) ?? null;

/** The four tables as this base holds them, or the reason one is not the table this expects. */
function tablesOf(tables) {
    const byId = (id) => tables.find((t) => t.id === id) ?? null;
    const byName = (name) => tables.find((t) => t.name === name) ?? null;
    const found = {
        [INVOICES.name]: byId(INVOICES.id),
        [INVOICE_ITEMS.name]: byId(INVOICE_ITEMS.id),
        [USERS.name]: byName(USERS.name),
        [LOG.name]: byName(LOG.name),
    };
    const problems = [];
    if (found[INVOICES.name]?.name !== INVOICES.name) problems.push(`${INVOICES.id} is not ${INVOICES.name} on this base`);
    if (found[INVOICE_ITEMS.name]?.name !== INVOICE_ITEMS.name) problems.push(`${INVOICE_ITEMS.id} is not ${INVOICE_ITEMS.name} on this base`);
    if (!found[USERS.name]) problems.push("no Users table on this base");
    if (!found[LOG.name]) problems.push(`no ${LOG.name} table on this base — #648's script makes it`);
    return { found, problems };
}

/** Each description's field as it stands, or the reason it is not there. */
function describedFields(found) {
    return DESCRIPTIONS.map((spec) => {
        const table = found[spec.table.name];
        let field = null;
        if (spec.field) field = fieldNamed(table, spec.field);
        else {
            const link = fieldNamed(found[LOG.name], spec.reverseOf);
            field = table.fields.find((f) => f.id === link?.options?.inverseLinkFieldId) ?? null;
        }
        const what = `${spec.table.name}."${spec.field ?? `${LOG.name} (reverse of ${spec.reverseOf})`}"`;
        return { spec, table, field, what };
    });
}

/** `Event`'s options as `{ name, color }`, and whether they are the full list, the former one, or neither. */
function eventChoices(found) {
    const field = fieldNamed(found[LOG.name], "Event");
    const choices = (field?.options?.choices ?? []).map(({ name, color }) => ({ name, color }));
    const same = (list) => JSON.stringify(choices) === JSON.stringify(list);
    return { field, choices, state: same(EVENT_CHOICES) ? "done" : same(FORMER_EVENT_CHOICES) ? "outstanding" : "wrong" };
}

/** Every fact of the schema, with `skip`'s descriptions left out — and `Event`'s options, the hand step's. */
function shape(tables, skip, eventFieldId) {
    return JSON.stringify(
        tables.map((t) => ({
            id: t.id,
            name: t.name,
            primaryFieldId: t.primaryFieldId,
            description: skip.has(t.id) ? "" : (t.description ?? ""),
            fields: t.fields.map((f) => ({
                id: f.id,
                name: f.name,
                type: f.type,
                options: f.id === eventFieldId ? null : (f.options ?? null),
                description: skip.has(f.id) ? "" : (f.description ?? ""),
            })),
        }))
    );
}

async function main() {
    const apply = process.argv.includes("--apply");
    try {
        airtable = resolveAirtableBase();
    } catch (error) {
        log(`${error.message} — run with --env-file=.env.local`);
        return 1;
    }
    const baseId = airtable.baseId;

    log("=".repeat(72));
    log("Reopening an accepted variance (#666)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const { found, problems } = tablesOf(before);
    const described = problems.length === 0 ? describedFields(found) : [];
    const events = problems.length === 0 ? eventChoices(found) : null;
    const stops = [
        ...problems,
        ...described.filter((d) => !d.field).map((d) => `${d.what} does not stand on this base`),
        ...(events && !events.field ? [`${LOG.name}."Event" does not stand on this base`] : []),
        ...(events?.field && events.state === "wrong" ? [`${LOG.name}."Event" holds ${JSON.stringify(events.choices)} — neither #672's list nor this one`] : []),
    ];
    if (stops.length > 0) {
        for (const stop of stops) log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a field is not the one this expects");
    }

    const logTable = found[LOG.name];
    const tableMoves = (logTable.description ?? "") !== TABLE_DESCRIPTION;
    const descriptionMoves = described.filter((d) => (d.field.description ?? "") !== d.spec.description);

    log(`  ${LOG.name} ${logTable.id}: description ${tableMoves ? "-> rewritten" : "as written"}`);
    for (const d of described) log(`  ${d.what} ${d.field.id}: ${descriptionMoves.includes(d) ? "-> described" : "as written"}`);
    log(`  ${LOG.name}."Event" options: ${events.choices.map((c) => `${c.name} (${c.color})`).join(", ")}`);

    const pending = (tableMoves ? 1 : 0) + descriptionMoves.length;
    if (pending > 0 && !apply) {
        log("");
        log("=".repeat(72));
        log(`DRY RUN — ${pending} write(s) would be made and none was.`);
        log("=".repeat(72));
        return finish(2, "dry run");
    }

    if (pending > 0) {
        mkdirSync(LEDGER_DIR, { recursive: true });
        const at = new Date().toISOString();
        const where = airtable.live ? "live" : "test";
        const ledger = join(LEDGER_DIR, `${SCRIPT}-${where}-${at.replace(/[:.]/g, "-")}.jsonl`);
        // The base is named as the run named it — the live base's id is written in
        // `lib/airtableBase.js` and nowhere else (`offline/airtable-base.mjs`).
        const lines = [
            ...(tableMoves ? [{ kind: "table description", base: where, table: logTable.id, at, before: logTable.description ?? "", after: TABLE_DESCRIPTION }] : []),
            ...descriptionMoves.map((d) => ({ kind: "description", base: where, table: d.table.id, field: d.field.id, at, before: d.field.description ?? "", after: d.spec.description })),
        ];
        writeFileSync(ledger, lines.map((line) => JSON.stringify(line)).join("\n") + "\n");
        log("");
        log(`ledger: ${ledger}`);

        if (tableMoves) {
            await request("PATCH", `/meta/bases/${baseId}/tables/${logTable.id}`, { description: TABLE_DESCRIPTION });
            log(`  described: ${LOG.name}`);
        }
        for (const d of descriptionMoves) {
            await request("PATCH", `/meta/bases/${baseId}/tables/${d.table.id}/fields/${d.field.id}`, { description: d.spec.description });
            log(`  described: ${d.what}`);
        }
    }

    // The re-read: everything this writes, then everything it does not.
    const tables = await readTables(baseId);
    const after = tablesOf(tables).found;
    const wrong = [];
    if ((after[LOG.name]?.description ?? "") !== TABLE_DESCRIPTION) wrong.push(`${LOG.name}'s description is not the one this writes`);
    const nowDescribed = describedFields(after);
    for (const d of nowDescribed) {
        if (!d.field || (d.field.description ?? "") !== d.spec.description) wrong.push(`${d.what}'s description is not the one this writes`);
    }
    const nowEvents = eventChoices(after);
    if (nowEvents.state === "wrong") wrong.push(`${LOG.name}."Event" holds ${JSON.stringify(nowEvents.choices)}`);
    const skip = new Set([after[LOG.name]?.id, ...nowDescribed.map((d) => d.field?.id)].filter(Boolean));
    const eventId = nowEvents.field?.id ?? null;
    if (shape(tables, skip, eventId) !== shape(before, skip, eventId)) {
        wrong.push("the schema changed beyond the descriptions and the options this run is about");
    }

    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    log(`  ${LOG.name} and ${nowDescribed.length} fields: described as written`);
    log("  every other table and field: id, name, type, options and description unchanged");
    log(`  ${LOG.name}."Event" options: ${nowEvents.choices.map((c) => `${c.name} (${c.color})`).join(", ")}`);

    if (nowEvents.state === "outstanding") {
        log("");
        log("HAND STEP — an existing select's options cannot be PATCHed (airtable-access.md):");
        log(`  ${HAND_STEP}`);
        return finish(2, "the hand step is outstanding");
    }
    return finish(0, "the base reads as this run leaves it");
}

function finish(code, verdict) {
    log("");
    log(`${calls} Airtable API call(s). ${verdict}.`);
    return code;
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(`\nfailed: ${error.message}`);
        process.exit(1);
    },
);
