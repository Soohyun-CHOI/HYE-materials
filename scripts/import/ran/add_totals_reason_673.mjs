// What settling a totals difference while entering the invoice needs on the base (#673): the
// reason the person entering or editing an invoice chose for its totals differing, who chose it
// and when, and the descriptions the change makes false rewritten.
//
// WHAT. A totals difference is no longer an open item an Admin accepts afterwards. When the
// vendor's Invoice Total differs from Calculated Total, the invoice saves only once the person
// entering it corrects the figures or chooses a reason, and the invoice detail shows that reason
// under the total. This makes, on `Invoices`:
//
//   Totals Reason          singleSelect — the reason, from `TOTALS_REASON_CHOICES` below
//                          (`lib/invoiceTotals.js:TOTALS_REASONS`)
//   Totals Reason Notes    long text — what the reason is, required when it is Other
//   Totals Explained By    link → Users — who chose it; its far side renamed
//                          `Invoices (as Totals Explainer)`, the base's `(as …)` (#622)
//   Totals Explained At    dateTime, UTC — when
//
// and rewrites the descriptions of `Invoices."Totals Differ"`, `"Totals Differ Accepted"` —
// which #673 retires and Soo deletes by hand once it is deployed — and `"Calculated Total"`,
// whose own was false since #623, and of `Invoice Variance Log`, its `Variance`, `Event`,
// `Invoice Item`, `Vendor Figure` and `Our Figure`, every one of which named the totals
// difference as a variance the log records. Why the reason is kept on the invoice rather than
// on the log is `docs/notes/deliveries-and-invoices.md`, "Settling a totals difference while
// entering the invoice (#673)".
//
// THE LINK'S SINGLE-RECORD SETTING IS A HAND STEP ON BOTH BASES. The Metadata API refuses
// `prefersSingleRecordLink` on create (`docs/notes/airtable-access.md`), so the run prints the
// step and exits 2 until the re-read finds the link holding one record.
//
// THE SELECT'S CHOICES ARE MADE WITH THE FIELD. A new field carries its `options.choices` in its
// create, as #334's tables did (`airtable-access.md`); only an existing select's list cannot be
// written, which this run never asks.
//
// A LEDGER BEFORE THE WRITES: `--apply` writes `scripts/import/ledgers/add_totals_reason_673-<base>-<at>.jsonl`,
// each field it makes and each description it replaces with the text before, first. A
// description is put back by the same PATCH with the two sides swapped; a field is deleted by
// hand, since the API deletes none.
//
// AND IT LOOKS AFTERWARDS: every table's and field's id, name, type, options and description
// against the read before, the fields this writes set aside, and those against what it writes.
//
// Usage (from the repo root) — the test base unless the run names the live one (#534):
//   node --env-file=.env.local scripts/import/ran/add_totals_reason_673.mjs                      (dry run)
//   node --env-file=.env.local scripts/import/ran/add_totals_reason_673.mjs --apply
//   AIRTABLE_BASE=live node --env-file=.env.local scripts/import/ran/add_totals_reason_673.mjs   (dry run, live)
//
// No loader flag: this file imports only built-ins and the base's module.
//
// Airtable PAT scopes: schema.bases:read, schema.bases:write.
//
// Exit codes, per docs/notes/verification.md: 0 the base reads as this run leaves it and the
// link holds one record, 1 something failed or a field is not the one this expects, 2 a dry
// run with something still to write, or the hand step still to take.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describeAirtableBase, resolveAirtableBase } from "../../../lib/airtableBase.js";

/** The base this run reaches (#534), resolved at the top of main(). */
let airtable = null;

const SCRIPT = "add_totals_reason_673";

const API_ROOT = "https://api.airtable.com/v0";

const LEDGER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "ledgers");

/** The tables, `Invoices` by the id both bases share (#534) and the other two by name. */
const INVOICES = { name: "Invoices", id: "tbl2Z4wEbU64YU14o" };
const USERS = { name: "Users" };
const LOG = { name: "Invoice Variance Log" };

/** `Deliveries."Created At"`'s options, which every `X At` on this base takes. */
const DATETIME_OPTIONS = {
    dateFormat: { name: "local", format: "l" },
    timeFormat: { name: "12hour", format: "h:mma" },
    timeZone: "utc",
};

/** `Totals Reason`'s choices, in order (`lib/invoiceTotals.js:TOTALS_REASONS`). The app reads no color. */
const TOTALS_REASON_CHOICES = [
    { name: "Discount or credit", color: "blueLight2" },
    { name: "Surcharge or fee", color: "cyanLight2" },
    { name: "Rounding", color: "tealLight2" },
    { name: "Vendor's math error", color: "yellowLight2" },
    { name: "Other", color: "grayLight2" },
];

/** The far side of `Totals Explained By`, named by the base's `(as …)` (#622). */
const EXPLAINER_REVERSE = {
    name: "Invoices (as Totals Explainer)",
    description: "Reverse link of Invoices.\"Totals Explained By\" (#673): every invoice whose Totals Reason this person chose.",
};

/** The four fields this makes, in order. `linkTo` names a link's table. */
const MADE = [
    {
        name: "Totals Reason",
        type: "singleSelect",
        options: { choices: TOTALS_REASON_CHOICES },
        description:
            "Why the vendor's Invoice Total differs from Calculated Total (#673), chosen by whoever enters or edits the invoice " +
            "when the two differ, instead of correcting the figures. Surcharge or fee is a charge with no field of its own — never " +
            "shipping, tariff or sales tax, which have theirs. Other takes Totals Reason Notes. Empty while the totals agree: an " +
            "edit that makes them agree empties it, and one that changes the difference asks again. The choices are " +
            "lib/invoiceTotals.js:TOTALS_REASONS.",
    },
    {
        name: "Totals Reason Notes",
        type: "multilineText",
        description: "What the reason is, typed when Totals Reason is Other (#673), which requires it; empty for every other reason.",
    },
    {
        name: "Totals Explained By",
        type: "multipleRecordLinks",
        linkTo: USERS,
        description:
            "Who chose the Totals Reason (#673): the person whose entry or edit saved it. One record, enforced by the app and by " +
            "the field.",
    },
    {
        name: "Totals Explained At",
        type: "dateTime",
        options: DATETIME_OPTIONS,
        description:
            "When the Totals Reason was chosen (#673), written with it; an edit leaving the reason and the difference as they " +
            "were keeps it. UTC instant, *At convention.",
    },
];

const TABLE_DESCRIPTION =
    "What has happened to an invoice item's variances (#648, #672), append-only. An Admin accepts a Price variance with a " +
    "reason (Accepted); an edit that changes the two figures it was accepted on while the variance still stands opens it again " +
    "(Reopened), and one that leaves no variance clears it (Cleared). An Admin marks a Price variance or a Quantity variance as " +
    "taken up with the vendor (Raised with vendor), or asks the site for a retroactive request for a Quantity variance (Site " +
    "asked), which the site may decline with a reason (Declined). An acceptance's state is cached on its row — Invoice " +
    "Items.\"Price Variance Accepted\" — and a standing ask's moment on Invoice Items.\"Site Asked At\", each written by " +
    "lib/variance.server.js with the row that moved it, never by a formula. A totals difference was accepted here too until " +
    "#673, which settles it when the invoice is entered (Invoices.\"Totals Reason\").";

/** The descriptions rewritten, by table and field name. */
const DESCRIPTIONS = [
    {
        table: INVOICES,
        field: "Totals Differ",
        description:
            "Totals differ (#623; Variance Flag until then): true when Invoice Total and Calculated Total differ by more than half " +
            "a cent (lib/variance.js:checkTotalsDiffer, #254). Backend-set: createInvoiceAction sets it once the invoice items are " +
            "linked and Calculated Total has caught up, and an edit sets it again (lib/variance.server.js:judgeInvoiceAgain). Not " +
            "an open item since #673: an invoice saves with its totals differing only with a Totals Reason, which the invoice " +
            "detail shows under the Invoice Total while this is set.",
    },
    {
        table: INVOICES,
        field: "Totals Differ Accepted",
        description:
            "Retired by #673, which ends accepting a totals difference: the person entering or editing the invoice corrects the " +
            "figures or chooses a Totals Reason before it saves. It held no true value on either base when retired; from #673's " +
            "deployment nothing writes or reads it, and it is deleted by hand then.",
    },
    {
        table: INVOICES,
        field: "Calculated Total",
        description:
            "Items Subtotal + Shipping Fee + Tariff + Sales Tax, blank treated as 0 (#78, #283). What Invoice Total is compared " +
            "against for Totals Differ (lib/variance.js:checkTotalsDiffer); both invoice forms show the same sum as they are " +
            "filled in.",
    },
    {
        table: LOG,
        field: "Variance",
        description:
            "Which variance: Price variance (Invoice Items.\"Has Price Variance\") or Quantity variance (\"Has Quantity " +
            "Variance\") — the screen's words (lib/variance.js:VARIANCE_KINDS). Totals differ was a third until #673, which " +
            "settles a totals difference when the invoice is entered (Invoices.\"Totals Reason\"); no row holds it, and the " +
            "option is deleted by hand once #673 is deployed.",
    },
    {
        table: LOG,
        field: "Event",
        description:
            "Accepted: an Admin accepted a Price variance, with a reason (a totals difference too until #673). Reopened: an edit " +
            "changed the two figures it was accepted on and the variance still stands. Cleared: an edit, or a retroactive " +
            "request's order, left no variance, which ends everything standing on it. Raised with vendor (#672): an Admin took a " +
            "Price variance or a Quantity variance up with the vendor, which an Accepted or Cleared row ends. Site asked (#672): " +
            "an Admin asked the site for a retroactive request for a Quantity variance, which a Declined or Cleared row ends, as " +
            "does a request raised after it being withdrawn, which writes no row. Declined (#672): the site declined that ask, " +
            "with a reason. lib/variance.js and lib/varianceWait.js decide what each row ends.",
    },
    {
        table: LOG,
        field: "Invoice Item",
        description:
            "The invoice item the row is about. One record, enforced by the app. Blank only on a Totals differ row, which was the " +
            "invoice's own and is written no longer (#673).",
    },
    {
        table: LOG,
        field: "Vendor Figure",
        description:
            "The invoice's side of the comparison when this row was written: the item's Unit Price (Price variance) or the item's " +
            "own Qty (Quantity variance) — Invoice Total on a Totals differ row, written until #673.",
    },
    {
        table: LOG,
        field: "Our Figure",
        description:
            "The side it is held against when this row was written: the ordered item's Unit Price or its Qty — Calculated Total " +
            "on a Totals differ row, written until #673. An acceptance stands while both figures are what its Accepted row holds.",
    },
];

/** What Soo does on each base, word for word. */
const HAND_STEP =
    `In ${INVOICES.name}, open the "Totals Explained By" field and turn off "Allow linking to multiple records". Edit nothing else.`;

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

/** The three tables as this base holds them, or the reason one is not the table this expects. */
function tablesOf(tables) {
    const found = {
        [INVOICES.name]: tables.find((t) => t.id === INVOICES.id) ?? null,
        [USERS.name]: tables.find((t) => t.name === USERS.name) ?? null,
        [LOG.name]: tables.find((t) => t.name === LOG.name) ?? null,
    };
    const problems = [];
    if (found[INVOICES.name]?.name !== INVOICES.name) problems.push(`${INVOICES.id} is not ${INVOICES.name} on this base`);
    if (!found[USERS.name]) problems.push("no Users table on this base");
    if (!found[LOG.name]) problems.push(`no ${LOG.name} table on this base — #648's script makes it`);
    return { found, problems };
}

/** Each description's field as it stands, or the reason it is not there. */
function describedFields(found) {
    return DESCRIPTIONS.map((spec) => {
        const table = found[spec.table.name];
        const field = fieldNamed(table, spec.field);
        return { spec, table, field, what: `${spec.table.name}."${spec.field}"` };
    });
}

/**
 * One field this makes, as it stands: absent, or standing with the problem it has when it is
 * not the field this makes — its type, its options, and for the link its table and its far side.
 */
function madeState(found, spec) {
    const field = fieldNamed(found[INVOICES.name], spec.name);
    if (!field) return { spec, field: null, problem: null };
    if (field.type !== spec.type) return { spec, field, problem: `is a ${field.type}, not a ${spec.type}` };
    if (spec.linkTo) {
        if (field.options?.linkedTableId !== found[spec.linkTo.name].id) return { spec, field, problem: `links to ${field.options?.linkedTableId}, not ${spec.linkTo.name}` };
        return { spec, field, problem: null };
    }
    const options = spec.type === "singleSelect"
        ? { choices: (field.options?.choices ?? []).map(({ name, color }) => ({ name, color })) }
        : (field.options ?? null);
    if (JSON.stringify(options) !== JSON.stringify(spec.options ?? null)) return { spec, field, problem: `holds ${JSON.stringify(options)}` };
    return { spec, field, problem: null };
}

/** The link's far side on `Users`, found by the link's own `inverseLinkFieldId`. */
function reverseOf(found, link) {
    return found[USERS.name].fields.find((f) => f.id === link?.options?.inverseLinkFieldId) ?? null;
}

/** Every fact of the schema, with `skip`'s fields left out — and the link's single-record setting, the hand step's. */
function shape(tables, skip, linkId) {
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
                    options: f.id === linkId ? null : (f.options ?? null),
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
    log("Settling a totals difference while entering the invoice (#673)");
    log(`${describeAirtableBase(airtable)}${apply ? "" : "   [DRY RUN — nothing is written]"}`);
    log("=".repeat(72));

    const before = await readTables(baseId);
    const { found, problems } = tablesOf(before);
    const described = problems.length === 0 ? describedFields(found) : [];
    const made = problems.length === 0 ? MADE.map((spec) => madeState(found, spec)) : [];
    const stops = [
        ...problems,
        ...described.filter((d) => !d.field).map((d) => `${d.what} does not stand on this base`),
        ...made.filter((m) => m.problem).map((m) => `${INVOICES.name}."${m.spec.name}" ${m.problem}`),
    ];
    if (stops.length > 0) {
        for (const stop of stops) log(`  STOPPED: ${stop}`);
        log("  Nothing was written.");
        return finish(1, "a field is not the one this expects");
    }

    const logTable = found[LOG.name];
    const tableMoves = (logTable.description ?? "") !== TABLE_DESCRIPTION;
    const descriptionMoves = described.filter((d) => (d.field.description ?? "") !== d.spec.description);
    const toMake = made.filter((m) => !m.field);
    const madeDescribeMoves = made.filter((m) => m.field && (m.field.description ?? "") !== m.spec.description);
    const linkState = made.find((m) => m.spec.linkTo);
    const reverse = linkState.field ? reverseOf(found, linkState.field) : null;
    const reverseMoves =
        reverse && (reverse.name !== EXPLAINER_REVERSE.name || (reverse.description ?? "") !== EXPLAINER_REVERSE.description);

    for (const m of made) {
        log(`  ${INVOICES.name}."${m.spec.name}" ${m.field ? `stands, ${m.field.id}${madeDescribeMoves.includes(m) ? ", -> described" : ""}` : `-> made, ${m.spec.type}`}`);
    }
    if (reverse) log(`  ${USERS.name}."${reverse.name}" ${reverse.id}: ${reverseMoves ? `-> named "${EXPLAINER_REVERSE.name}" and described` : "as written"}`);
    log(`  ${LOG.name} ${logTable.id}: description ${tableMoves ? "-> rewritten" : "as written"}`);
    for (const d of described) log(`  ${d.what} ${d.field.id}: ${descriptionMoves.includes(d) ? "-> described" : "as written"}`);

    // A link made in this run has its far side named in the same run: one write more.
    const pending =
        toMake.length +
        (linkState.field ? 0 : 1) +
        madeDescribeMoves.length +
        (reverseMoves ? 1 : 0) +
        (tableMoves ? 1 : 0) +
        descriptionMoves.length;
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
            ...toMake.map((m) => ({ kind: "field", base: where, table: INVOICES.id, at, name: m.spec.name, type: m.spec.type, options: m.spec.options ?? null, linkTo: m.spec.linkTo?.name ?? null })),
            ...madeDescribeMoves.map((m) => ({ kind: "description", base: where, table: INVOICES.id, field: m.field.id, at, before: m.field.description ?? "", after: m.spec.description })),
            ...(reverseMoves ? [{ kind: "reverse link", base: where, table: found[USERS.name].id, field: reverse.id, at, before: { name: reverse.name, description: reverse.description ?? "" }, after: EXPLAINER_REVERSE }] : []),
            ...(tableMoves ? [{ kind: "table description", base: where, table: logTable.id, at, before: logTable.description ?? "", after: TABLE_DESCRIPTION }] : []),
            ...descriptionMoves.map((d) => ({ kind: "description", base: where, table: d.table.id, field: d.field.id, at, before: d.field.description ?? "", after: d.spec.description })),
        ];
        writeFileSync(ledger, lines.map((line) => JSON.stringify(line)).join("\n") + "\n");
        log("");
        log(`ledger: ${ledger}`);

        for (const m of toMake) {
            const body = {
                name: m.spec.name,
                type: m.spec.type,
                description: m.spec.description,
                ...(m.spec.linkTo ? { options: { linkedTableId: found[m.spec.linkTo.name].id } } : m.spec.options ? { options: m.spec.options } : {}),
            };
            const field = await request("POST", `/meta/bases/${baseId}/tables/${INVOICES.id}/fields`, body);
            log(`  made: ${INVOICES.name}."${m.spec.name}" ${field.id}`);
            if (m.spec.linkTo) {
                // The far side Airtable named after this table; renamed by id, and the ledger line
                // for it written now that it exists.
                const inverseId = field.options?.inverseLinkFieldId;
                const usersId = found[USERS.name].id;
                const fresh = (await readTables(baseId)).find((t) => t.id === usersId).fields.find((f) => f.id === inverseId);
                writeFileSync(ledger, JSON.stringify({ kind: "reverse link", base: where, table: usersId, field: inverseId, at, before: { name: fresh?.name ?? null, description: fresh?.description ?? "" }, after: EXPLAINER_REVERSE }) + "\n", { flag: "a" });
                await request("PATCH", `/meta/bases/${baseId}/tables/${usersId}/fields/${inverseId}`, EXPLAINER_REVERSE);
                log(`  named: ${USERS.name}."${EXPLAINER_REVERSE.name}" ${inverseId}`);
            }
        }
        for (const m of madeDescribeMoves) {
            await request("PATCH", `/meta/bases/${baseId}/tables/${INVOICES.id}/fields/${m.field.id}`, { description: m.spec.description });
            log(`  described: ${INVOICES.name}."${m.spec.name}"`);
        }
        if (reverseMoves) {
            await request("PATCH", `/meta/bases/${baseId}/tables/${found[USERS.name].id}/fields/${reverse.id}`, EXPLAINER_REVERSE);
            log(`  named: ${USERS.name}."${EXPLAINER_REVERSE.name}"`);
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
    const nowMade = MADE.map((spec) => madeState(after, spec));
    for (const m of nowMade) {
        if (!m.field || m.problem || (m.field.description ?? "") !== m.spec.description) {
            wrong.push(`${INVOICES.name}."${m.spec.name}" is not the field this makes${m.problem ? ` — it ${m.problem}` : ""}`);
        }
    }
    const nowLink = nowMade.find((m) => m.spec.linkTo).field;
    const nowReverse = nowLink ? reverseOf(after, nowLink) : null;
    if (!nowReverse || nowReverse.name !== EXPLAINER_REVERSE.name || (nowReverse.description ?? "") !== EXPLAINER_REVERSE.description) {
        wrong.push(`${USERS.name}'s far side of "Totals Explained By" is not "${EXPLAINER_REVERSE.name}" as this writes it`);
    }
    if ((after[LOG.name]?.description ?? "") !== TABLE_DESCRIPTION) wrong.push(`${LOG.name}'s description is not the one this writes`);
    const nowDescribed = describedFields(after);
    for (const d of nowDescribed) {
        if (!d.field || (d.field.description ?? "") !== d.spec.description) wrong.push(`${d.what}'s description is not the one this writes`);
    }
    const skip = new Set([
        after[LOG.name]?.id,
        ...nowMade.map((m) => m.field?.id),
        nowReverse?.id,
        ...nowDescribed.map((d) => d.field?.id),
    ].filter(Boolean));
    if (shape(tables, skip, null) !== shape(before, skip, null)) {
        wrong.push("the schema changed beyond the fields and the descriptions this run is about");
    }

    log("");
    log("re-read from the base:");
    if (wrong.length > 0) {
        for (const p of wrong) log(`  WRONG: ${p}`);
        return finish(1, `${wrong.length} problem(s)`);
    }
    for (const m of nowMade) log(`  ${INVOICES.name}."${m.spec.name}" ${m.field.id}: a ${m.spec.type}, as made, described as written`);
    log(`  ${INVOICES.name}."Totals Reason" choices: ${nowMade[0].field.options.choices.map((c) => `${c.name} (${c.color})`).join(", ")}`);
    log(`  ${USERS.name}."${nowReverse.name}" ${nowReverse.id}: named and described as written`);
    log(`  ${LOG.name} and ${nowDescribed.length} fields: described as written`);
    log("  every other table and field: id, name, type, options and description unchanged");

    if (nowLink.options?.prefersSingleRecordLink !== true) {
        log("");
        log("HAND STEP — the Metadata API refuses prefersSingleRecordLink on create (airtable-access.md):");
        log(`  ${HAND_STEP}`);
        return finish(2, "the hand step is outstanding");
    }
    log(`  ${INVOICES.name}."Totals Explained By": one record`);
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
