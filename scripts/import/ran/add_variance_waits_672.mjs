// What settling a variance through the site or the vendor needs on the base (#672): the moment
// the office asked the site for a retroactive request, kept on the invoice item, three more
// events on `Invoice Variance Log."Event"`, and the descriptions those make false rewritten.
//
// WHAT. A quantity variance is no longer accepted. The office asks the site for a retroactive
// request (`Site asked`), and the site raises one or declines the ask with a reason
// (`Declined`); a price or quantity variance can be marked as taken up with the vendor
// (`Raised with vendor`) until a corrected invoice clears it or, for a price, an Admin accepts
// it. Each is a row on the log #648 made. This makes:
//
//   Invoice Items."Site Asked At"        new dateTime, UTC — the cache of a standing ask, so the
//                                        strip above `/prs` lists an asked item without reading
//                                        the log
//   Invoice Variance Log."Event"         three options after `Cleared`: Raised with vendor, Site
//                                        asked, Declined — A HAND STEP, see below
//
// and rewrites the descriptions of the log table, its `Event`, `Reason` and `Recorded By`, the
// log's reverse links on `Invoices` and `Users`, and `Invoice Items."Quantity Variance
// Accepted"`, which #672 retires and Soo deletes by hand once it is deployed. Why the ask is
// cached and the vendor mark is not is `docs/notes/deliveries-and-invoices.md`, "Settling a
// variance through the site or the vendor (#672)".
//
// THE OPTIONS ARE A HAND STEP ON BOTH BASES. An existing select's choices cannot be PATCHed
// (`docs/notes/airtable-access.md`), and the other route — a row written with `typecast` and
// deleted — writes a record, which this run does not. So the run prints the step, and exits 2
// until the re-read finds the six options in order, in `EVENT_CHOICES`' colors; a list holding
// anything else stops it at 1.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/add_variance_waits_672-<base>-<at>.jsonl`,
// the field it makes and each description it replaces with the text before, first. A
// description is put back by the same PATCH with the two sides swapped; the field is deleted by
// hand, since the API deletes none.
//
// AND IT LOOKS AFTERWARDS: every table's and field's id, name, type, options and description
// against the read before, the fields this writes set aside, and those against what it writes.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_variance_waits_672.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_variance_waits_672.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_variance_waits_672.mjs   (dry run, live)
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

const SCRIPT = "add_variance_waits_672";

const API_ROOT = "https://api.airtable.com/v0";

const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

/** The tables, by the ids both bases share (#534), and the two #648 made on each by name. */
const INVOICES = { name: "Invoices", id: "tbl2Z4wEbU64YU14o" };
const INVOICE_ITEMS = { name: "Invoice Items", id: "tblg3coc94b7odikV" };
const USERS = { name: "Users" };
const LOG = { name: "Invoice Variance Log" };

/** `Deliveries."Created At"`'s options, which every `X At` on this base takes. */
const DATETIME_OPTIONS = {
    dateFormat: { name: "local", format: "l" },
    timeFormat: { name: "12hour", format: "h:mma" },
    timeZone: "utc",
};

/**
 * Every option `Event` holds once the hand step is taken, in order (`lib/variance.js:VARIANCE_EVENTS`).
 * The three added are in the colors Soo's hand step gave them on both bases on 2026-12-03 — the
 * step asked for `purpleLight2` and `blueLight2` for the first two, and the UI's picks were kept,
 * since the app reads no color.
 */
const EVENT_CHOICES = [
    { name: "Accepted", color: "greenLight2" },
    { name: "Reopened", color: "orangeLight2" },
    { name: "Cleared", color: "grayLight2" },
    { name: "Raised with vendor", color: "blueLight2" },
    { name: "Site asked", color: "cyanLight2" },
    { name: "Declined", color: "redLight2" },
];

/** The list as #648 made it, which the hand step adds to. */
const FORMER_EVENT_CHOICES = EVENT_CHOICES.slice(0, 3);

const ADDED = EVENT_CHOICES.slice(3);

/** What Soo does on each base, word for word. */
const HAND_STEP =
    `In ${LOG.name}, open the Event field and add three options at the end of its list, after "Cleared", in this order: ` +
    ADDED.map((c) => `"${c.name}" in ${c.color}`).join(", then ") +
    ". Edit nothing else in the list.";

/** The one field this makes. */
const SITE_ASKED_AT = {
    table: INVOICE_ITEMS,
    name: "Site Asked At",
    type: "dateTime",
    options: DATETIME_OPTIONS,
    description:
        "When the office last asked the site for a retroactive request for this item's Quantity variance (#672), while that ask " +
        "stands: the Event At of the item's latest Site asked row on Invoice Variance Log, written with that row by " +
        "lib/variance.server.js and cleared with the Declined or Cleared row that ends it. A request raised after the ask and then " +
        "withdrawn ends it too, which the app reads off the request rather than writing here. The strip above /prs reads this so " +
        "as not to read the log. UTC instant, *At convention.",
};

const TABLE_DESCRIPTION =
    "What has happened to an invoice's variances (#648, #672), append-only. An Admin accepts a Price variance or Totals differ " +
    "with a reason (Accepted); an edit that changes the two figures it was accepted on while the variance still stands opens it " +
    "again (Reopened), and one that leaves no variance clears it (Cleared). An Admin marks a Price variance or a Quantity " +
    "variance as taken up with the vendor (Raised with vendor), or asks the site for a retroactive request for a Quantity " +
    "variance (Site asked), which the site may decline with a reason (Declined). Each acceptance's state is cached on its row — " +
    "Invoice Items.\"Price Variance Accepted\", Invoices.\"Totals Differ Accepted\" — and a standing ask's moment on Invoice " +
    "Items.\"Site Asked At\", each written by lib/variance.server.js with the row that moved it, never by a formula.";

/** The descriptions rewritten, by table and field name; a reverse link is found by its link. */
const DESCRIPTIONS = [
    {
        table: LOG,
        field: "Event",
        description:
            "Accepted: an Admin accepted a Price variance or Totals differ, with a reason. Reopened: an edit changed the two figures " +
            "it was accepted on and the variance still stands. Cleared: an edit, or a retroactive request's order, left no " +
            "variance, which ends everything standing on it. Raised with vendor (#672): an Admin took a Price variance or a " +
            "Quantity variance up with the vendor, which an Accepted or Cleared row ends. Site asked (#672): an Admin asked the " +
            "site for a retroactive request for a Quantity variance, which a Declined or Cleared row ends, as does a request " +
            "raised after it being withdrawn, which writes no row. Declined (#672): the site declined that ask, with a reason. " +
            "lib/variance.js and lib/varianceWait.js decide what each row ends.",
    },
    {
        table: LOG,
        field: "Reason",
        description:
            "Why, as the person typed it: the office's reason on an Accepted row, the site's on a Declined row (#672). Required " +
            "on both; blank on the others.",
    },
    {
        table: LOG,
        field: "Recorded By",
        description:
            "Who accepted it, raised it with the vendor, asked the site or declined the ask (#672), or whose edit reopened or " +
            "cleared it; blank where no person did, as when a retroactive request's order is generated (#674). One record, " +
            "enforced by the app.",
    },
    {
        table: INVOICE_ITEMS,
        field: "Quantity Variance Accepted",
        description:
            "Retired by #672, which ends accepting a Quantity variance: a quantity billed beyond its order is settled by a " +
            "retroactive request or a corrected invoice instead. It held no true value on either base when retired; from #672's " +
            "deployment nothing writes or reads it, and it is deleted by hand then.",
    },
    {
        table: INVOICES,
        reverseOf: "Invoice",
        description:
            "Reverse link of Invoice Variance Log.\"Invoice\" (#648): every row recorded against this invoice's variances. The " +
            "invoice detail reads them for who accepted each and why, who raised one with the vendor, and who asked the site and " +
            "whether it declined (#672).",
    },
    {
        table: USERS,
        reverseOf: "Recorded By",
        description:
            "Reverse link of Invoice Variance Log.\"Recorded By\" (#648): every acceptance, reopening, clearing, raising with the " +
            "vendor, ask of the site and decline (#672) this person recorded.",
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

/** The new field as it stands, and a problem when one stands that is not it. */
function siteAskedAtState(found) {
    const field = fieldNamed(found[SITE_ASKED_AT.table.name], SITE_ASKED_AT.name);
    if (!field) return { field: null, problem: null };
    const same = field.type === SITE_ASKED_AT.type && JSON.stringify(field.options) === JSON.stringify(SITE_ASKED_AT.options);
    return {
        field,
        problem: same ? null : `${SITE_ASKED_AT.table.name}."${SITE_ASKED_AT.name}" is a ${field.type} ${JSON.stringify(field.options)}, not the ${SITE_ASKED_AT.type} this makes`,
    };
}

/** Every fact of the schema, with `skip`'s fields left out — and `Event`'s options, the hand step's. */
function shape(tables, skip, eventFieldId) {
    return JSON.stringify(
        tables.map((t) => ({
            id: t.id,
            name: t.name,
            primaryFieldId: t.primaryFieldId,
            description: skip.has(t.id) ? "" : (t.description ?? ""),
            fields: t.fields
                .filter((f) => !skip.has(f.id))
                .map((f) => ({
                    id: f.id,
                    name: f.name,
                    type: f.type,
                    options: f.id === eventFieldId ? null : (f.options ?? null),
                    description: f.description ?? "",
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
    log("Settling a variance through the site or the vendor (#672)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const { found, problems } = tablesOf(before);
    const described = problems.length === 0 ? describedFields(found) : [];
    const events = problems.length === 0 ? eventChoices(found) : null;
    const asked = problems.length === 0 ? siteAskedAtState(found) : null;
    const stops = [
        ...problems,
        ...described.filter((d) => !d.field).map((d) => `${d.what} does not stand on this base`),
        ...(events && !events.field ? [`${LOG.name}."Event" does not stand on this base`] : []),
        ...(events?.field && events.state === "wrong" ? [`${LOG.name}."Event" holds ${JSON.stringify(events.choices)} — neither #648's list nor this one`] : []),
        ...(asked?.problem ? [asked.problem] : []),
    ];
    if (stops.length > 0) {
        for (const stop of stops) log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a field is not the one this expects");
    }

    const logTable = found[LOG.name];
    const tableMoves = (logTable.description ?? "") !== TABLE_DESCRIPTION;
    const descriptionMoves = described.filter((d) => (d.field.description ?? "") !== d.spec.description);
    const fieldDescribeMoves = asked.field && (asked.field.description ?? "") !== SITE_ASKED_AT.description;

    log(`  ${SITE_ASKED_AT.table.name}."${SITE_ASKED_AT.name}" ${asked.field ? `stands, ${asked.field.id}${fieldDescribeMoves ? ", -> described" : ""}` : "-> made, dateTime"}`);
    log(`  ${LOG.name} ${logTable.id}: description ${tableMoves ? "-> rewritten" : "as written"}`);
    for (const d of described) log(`  ${d.what} ${d.field.id}: ${descriptionMoves.includes(d) ? "-> described" : "as written"}`);
    log(`  ${LOG.name}."Event" options: ${events.choices.map((c) => `${c.name} (${c.color})`).join(", ")}`);

    const pending = (asked.field ? (fieldDescribeMoves ? 1 : 0) : 1) + (tableMoves ? 1 : 0) + descriptionMoves.length;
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
            ...(asked.field ? [] : [{ kind: "field", base: where, table: SITE_ASKED_AT.table.id, at, name: SITE_ASKED_AT.name, type: SITE_ASKED_AT.type, options: SITE_ASKED_AT.options }]),
            ...(fieldDescribeMoves ? [{ kind: "description", base: where, table: SITE_ASKED_AT.table.id, field: asked.field.id, at, before: asked.field.description ?? "", after: SITE_ASKED_AT.description }] : []),
            ...(tableMoves ? [{ kind: "table description", base: where, table: logTable.id, at, before: logTable.description ?? "", after: TABLE_DESCRIPTION }] : []),
            ...descriptionMoves.map((d) => ({ kind: "description", base: where, table: d.table.id, field: d.field.id, at, before: d.field.description ?? "", after: d.spec.description })),
        ];
        writeFileSync(ledger, lines.map((line) => JSON.stringify(line)).join("\n") + "\n");
        log("");
        log(`ledger: ${ledger}`);

        if (!asked.field) {
            const field = await request("POST", `/meta/bases/${baseId}/tables/${SITE_ASKED_AT.table.id}/fields`, {
                name: SITE_ASKED_AT.name,
                type: SITE_ASKED_AT.type,
                options: SITE_ASKED_AT.options,
                description: SITE_ASKED_AT.description,
            });
            log(`  made: ${SITE_ASKED_AT.table.name}."${SITE_ASKED_AT.name}" ${field.id}`);
        } else if (fieldDescribeMoves) {
            await request("PATCH", `/meta/bases/${baseId}/tables/${SITE_ASKED_AT.table.id}/fields/${asked.field.id}`, { description: SITE_ASKED_AT.description });
            log(`  described: ${SITE_ASKED_AT.table.name}."${SITE_ASKED_AT.name}"`);
        }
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
    const nowAsked = siteAskedAtState(after);
    if (!nowAsked.field || nowAsked.problem || (nowAsked.field.description ?? "") !== SITE_ASKED_AT.description) {
        wrong.push(`${SITE_ASKED_AT.table.name}."${SITE_ASKED_AT.name}" is not the field this makes`);
    }
    if ((after[LOG.name]?.description ?? "") !== TABLE_DESCRIPTION) wrong.push(`${LOG.name}'s description is not the one this writes`);
    const nowDescribed = describedFields(after);
    for (const d of nowDescribed) {
        if (!d.field || (d.field.description ?? "") !== d.spec.description) wrong.push(`${d.what}'s description is not the one this writes`);
    }
    const nowEvents = eventChoices(after);
    if (nowEvents.state === "wrong") wrong.push(`${LOG.name}."Event" holds ${JSON.stringify(nowEvents.choices)}`);
    const skip = new Set([
        after[LOG.name]?.id,
        nowAsked.field?.id,
        ...nowDescribed.map((d) => d.field?.id),
    ].filter(Boolean));
    const eventId = nowEvents.field?.id ?? null;
    if (shape(tables, skip, eventId) !== shape(before, skip, eventId)) {
        wrong.push("the schema changed beyond the field, the descriptions and the options this run is about");
    }

    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    log(`  ${SITE_ASKED_AT.table.name}."${SITE_ASKED_AT.name}" ${nowAsked.field.id}: a dateTime, UTC, described as written`);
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
