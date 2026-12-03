// Sending a signed order to the vendor (#281).
//
// THE QUIET MUTANT IS A FAILED SEND RECORDED AS A SUCCESS, and it is not a
// hypothetical — `lib/email.js` wrote the trap into its own comment years before this
// issue: the Resend SDK "returns { data, error } instead of throwing on API errors …
// so this has to be checked explicitly or a failed send silently looks like a success
// to the caller." Put a record beside that and the screen claims the vendor has an
// order that never left the building, which is worse than the gap this issue closes.
// It has two shapes and both are asserted: the sender not checking `error`, and the
// action writing whether or not the send returned. Every other check in this tier
// stays green through either.
//
// THE SECOND MUTANT IS A GATE THAT LIVES ONLY ON THE BUTTON. A Server Action is
// directly callable, so a withdrawn or unsigned order has to be refused by the action
// regardless of what the page rendered — the rule #138 states for signing and
// regeneration, and mailing the order to the vendor is the strongest form of a new
// document. Asserted as "the predicate runs before the send", plus the predicate's own
// verdicts, which are behavioral because `lib/poSend.js` is pure.
//
// THE THIRD THING IS WHO MAY PRESS, and it stopped being a role in #281. Sending an
// order with its document attached IS placing the order, so `canSendPOToVendor` admits
// the requester of the purchase request as well as the office — the mixed shape
// `lib/deliveryAccess.js` already has. That also means TWO PEOPLE CAN PRESS AT ONCE,
// and the second one's answer is a NOTICE rather than a refusal: nothing went wrong,
// the vendor has the order. `already-sent` is therefore deliberately absent from the
// refusal map, and that absence is asserted rather than assumed.
//
// THE FOURTH IS #40's, AND IT IS A FAILURE THAT ISSUE MADE REACHABLE. Every quotation
// is appended to the order's document now, so a document can outgrow what Resend will
// carry — which one quotation under the 20 MiB upload ceiling never could. Past that
// the send answered `try again`, recorded nothing and left the button to fail the same
// way forever, which is #308's loop on a different button. So the size is judged
// before the press, from the attachment's own `size`; the ceiling is typed out below
// and its derivation is checked both ways — the figure fits, the next MiB up does not.
//
// WHAT THIS TIER CANNOT SEE, and it is the one thing that has to be added by hand:
// the `Sent to Vendor` option on `Purchase Orders.Status`. Airtable refuses an option
// list PATCH (measured: 422 `INVALID_REQUEST_UNKNOWN`), so the option is a UI edit,
// exactly as #138's was. Nothing here can tell whether it exists — a write of a
// missing select option fails at the Airtable call, which on this path happens AFTER
// the mail has gone. `PO_SENT_STATUS` is pinned below so the code's spelling cannot
// drift from the option's; that the option is there at all is proved only by a send.

import { readFileSync } from "node:fs";
import {
    canSendPOToVendor,
    getPOSendEligibility,
    MAX_SEND_DOCUMENT_BYTES,
    PO_SENT_STATUS,
    SEND_COPY,
    SEND_REFUSAL,
} from "../../../lib/poSend.js";
import { isPOSigned, PO_SIGNED_STATUSES } from "../../../lib/poUnsigned.js";
import { MAX_UPLOAD_BYTES } from "../../../lib/uploadLimit.js";
import { callsBefore, callsFunction, parseFile, repoPath, resolveFunction } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "Sending a signed order to the vendor (#281)";

const ACTIONS = "app/pos/[poId]/actions.js";
const EMAIL = "lib/email.js";

/** A sendable order, and the one field each case spoils. */
const SENDABLE = {
    status: "Signed",
    presidentSigned: true,
    poPdfFile: [{ url: "https://example.invalid/po.pdf", filename: "HYE-PO-260101-01.pdf" }],
    sentAt: null,
};

export function run({ check, assert, log }) {
    // ── 1. the send has to fail loudly ──────────────────────────────────────
    log("THE QUIET MUTANT — a failed send that the record calls a success:");
    const email = parseFile(EMAIL);
    const sender = resolveFunction(email.ast, "sendPOToVendorEmail");
    assert("lib/email.js exports sendPOToVendorEmail", sender !== null);
    // The SDK resolves with an error rather than rejecting, so the only thing that
    // turns a failed send into a failed call is this throw.
    let throwsOnError = false;
    if (sender) {
        const src = readFileSync(repoPath(EMAIL), "utf8").slice(sender.start, sender.end);
        throwsOnError = /if\s*\(\s*error\s*\)\s*\{[\s\S]*?throw\b/.test(src);
    }
    assert("  and throws when the SDK hands back an error", throwsOnError);
    // ANTI-VACUITY: the matcher has to be seen to reject a sender that ignores it,
    // which is the mutation this assertion exists for.
    assert(
        "  the matcher rejects a sender that drops the check",
        !/if\s*\(\s*error\s*\)\s*\{[\s\S]*?throw\b/.test(
            "const { error } = await resend.emails.send({});\nreturn;"
        )
    );
    // And every sibling still does it, so this is the file's contract rather than one
    // function's habit.
    for (const fn of [
        "sendMagicLinkEmail",
        "sendSignerTurnEmail",
        "sendPOAwaitingSignatureEmail",
        "sendPOSignedEmail",
    ]) {
        const node = resolveFunction(email.ast, fn);
        const src = node ? readFileSync(repoPath(EMAIL), "utf8").slice(node.start, node.end) : "";
        check(`  ${fn} checks it too`, /if\s*\(\s*error\s*\)\s*\{[\s\S]*?throw\b/.test(src), true);
    }

    // ── 2. and the record has to come after it ──────────────────────────────
    log("");
    log("the record is written after the send, never beside it:");
    const actions = parseFile(ACTIONS);
    const handler = resolveFunction(actions.ast, "sendPOToVendorAction");
    assert("sendPOToVendorAction resolves", handler !== null);
    if (handler) {
        assert(
            "the send precedes the write — a send that throws never reaches updatePO",
            callsBefore(handler, "sendPOToVendorEmail", "updatePO")
        );
        // ANTI-VACUITY for the ordering test: it must be seen to say no in the other
        // direction, or "A before B" is what it reports for any pair it can find.
        assert(
            "  and the ordering test is not symmetric",
            !callsBefore(handler, "updatePO", "sendPOToVendorEmail")
        );
        // The status and the three facts go in one write, so a crash cannot leave a
        // sent order with no timestamp or a timestamp with no status.
        const src = readFileSync(repoPath(ACTIONS), "utf8").slice(handler.start, handler.end);
        const writes = (src.match(/updatePO\(/g) || []).length;
        check("one write, not one per field", writes, 1);
        for (const key of ["status", "sentAt", "sentBy", "sentTo"]) {
            check(`  it carries ${key}`, new RegExp(`\\b${key}:`).test(src), true);
        }
    }

    // ── 3. the gate is in the action, not on the button ─────────────────────
    log("");
    log("THE SECOND MUTANT — a gate the page has and the action does not:");
    if (handler) {
        assert(
            "the eligibility predicate runs before the send",
            callsBefore(handler, "getPOSendEligibility", "sendPOToVendorEmail")
        );
        check(
            "  and the action re-derives no rule of its own",
            callsFunction(handler, "isPOWithdrawn"),
            false
        );
    }
    // The predicate's own refusals, behavioral because the module is pure.
    check("a sendable order is sendable", getPOSendEligibility({ po: SENDABLE, vendorEmail: "a@b.co" }).eligible, true);
    check(
        "  and so is one whose request links no invoice (#674)",
        getPOSendEligibility({ po: SENDABLE, vendorEmail: "a@b.co", pr: { invoice: [] } }).eligible,
        true
    );
    const withSize = (size) => ({ ...SENDABLE, poPdfFile: [{ ...SENDABLE.poPdfFile[0], size }] });
    const cases = [
        ["withdrawn", { ...SENDABLE, status: "Withdrawn" }, "a@b.co"],
        ["unsigned", { ...SENDABLE, presidentSigned: false }, "a@b.co"],
        ["no-document", { ...SENDABLE, poPdfFile: [] }, "a@b.co"],
        ["too-large", withSize(MAX_SEND_DOCUMENT_BYTES + 1), "a@b.co"],
        ["no-address", SENDABLE, ""],
        ["already-sent", { ...SENDABLE, sentAt: "2026-08-25T10:00:00.000Z" }, "a@b.co"],
        // #674 — an order generated from a retroactive request, whose request links an invoice.
        ["retroactive", SENDABLE, "a@b.co", { invoice: ["recInvoice"] }],
    ];
    for (const [reason, po, vendorEmail, pr] of cases) {
        const verdict = getPOSendEligibility({ po, vendorEmail, pr });
        check(`  refused: ${reason}`, verdict.reason, reason);
        assert(`    and not eligible`, verdict.eligible === false);
    }
    // A withdrawn order that is ALSO unsigned reports withdrawn — the narrower fact,
    // the same ordering rule getPOWithdrawEligibility states for its own two tests.
    check(
        "  withdrawn wins over unsigned, which is the order a reader would fix them in",
        getPOSendEligibility({ po: { ...SENDABLE, status: "Withdrawn", presidentSigned: false }, vendorEmail: "a@b.co" }).reason,
        "withdrawn"
    );
    // `already-sent` reads the timestamp and not the status, so a hand edit to one
    // cannot re-open a send.
    check(
        "  a sent order stays refused even if its status was edited back",
        getPOSendEligibility({ po: { ...SENDABLE, status: "Signed", sentAt: "2026-08-25T10:00:00.000Z" }, vendorEmail: "a@b.co" }).reason,
        "already-sent"
    );

    // ── 3a. the size a mail can carry (#40) ─────────────────────────────────
    log("");
    log("a document larger than an email can carry is refused before the press (#40):");
    // TYPED OUT, per #353's rule for a figure: an assertion written in terms of the
    // constant would hold for any value it took.
    check("the ceiling is 27 MiB", MAX_SEND_DOCUMENT_BYTES, 28311552);
    // THE DERIVATION, BOTH WAYS. Resend refuses a mail over 40MB with its attachments
    // base64-encoded; on the strictest reading that is 40,000,000 bytes, and a MIME
    // part writes 78 bytes (76 characters and a line break) for every 57 of document.
    const encoded = (bytes) => Math.ceil((bytes * 78) / 57);
    check("  it encodes under 40,000,000 bytes", encoded(MAX_SEND_DOCUMENT_BYTES) < 40_000_000, true);
    check("  and the next whole MiB up would not", encoded(28 * 1024 * 1024) > 40_000_000, true);
    // WHY THE CHECK EXISTS AT ALL, stated as arithmetic: one quotation at the upload
    // ceiling behind the order's own pages — all a document could carry before #40 —
    // is under this ceiling, so no order the app could send before is refused now.
    check("  one quotation at the upload ceiling still sends", MAX_UPLOAD_BYTES + 64 * 1024 < MAX_SEND_DOCUMENT_BYTES, true);
    check("  two of them could not", 2 * MAX_UPLOAD_BYTES > MAX_SEND_DOCUMENT_BYTES, true);
    // STRICTLY GREATER, uploadLimit.js's convention: the ceiling itself is sent.
    check("a document of exactly the ceiling is sent", getPOSendEligibility({ po: withSize(MAX_SEND_DOCUMENT_BYTES), vendorEmail: "a@b.co" }).eligible, true);
    check("  one byte more is refused", getPOSendEligibility({ po: withSize(MAX_SEND_DOCUMENT_BYTES + 1), vendorEmail: "a@b.co" }).reason, "too-large");
    // A `size` Airtable has not filled in refuses nothing — the send finds out.
    check("  and a document whose size is not known yet is not refused", getPOSendEligibility({ po: SENDABLE, vendorEmail: "a@b.co" }).eligible, true);
    // Ahead of the address, since nobody should add one only to be told this.
    check(
        "  it is said before a missing address is",
        getPOSendEligibility({ po: withSize(MAX_SEND_DOCUMENT_BYTES + 1), vendorEmail: "" }).reason,
        "too-large"
    );
    // The action re-asks it before it reads the document, so an oversized one is never
    // fetched only to be refused.
    if (handler) {
        assert("the action asks before it fetches the document", callsBefore(handler, "getPOSendEligibility", "fetch"));
    }

    // ── 3b. WHO may press, which stopped being a role ───────────────────────
    log("");
    log("the requester or the office, and nobody else:");
    const pr = { requester: ["recREQ"] };
    const requester = { id: "recREQ", role: "Employee", isAdmin: false };
    const office = { id: "recADMIN", role: "Employee", isAdmin: true };
    const president = { id: "recPRES", role: "President", isAdmin: false };
    const stranger = { id: "recOTHER", role: "Employee", isAdmin: false };
    assert("the requester of the request behind it may send", canSendPOToVendor(requester, pr));
    assert("  the office may too", canSendPOToVendor(office, pr));
    assert("  and the President, as canAccessJobDeliveries admits them", canSendPOToVendor(president, pr));
    assert("  another site employee may not", !canSendPOToVendor(stranger, pr));
    // ANTI-VACUITY on the identity half: the office short-circuit must not be what
    // admits the requester, or the per-record comparison is untested.
    assert(
        "  the requester passes on identity rather than on being the office",
        requester.isAdmin === false && requester.role !== "President"
    );
    // A request with no requester admits nobody but the office.
    assert("a request with no requester admits no site reader", !canSendPOToVendor(requester, { requester: [] }));
    assert("  but still admits the office", canSendPOToVendor(office, { requester: [] }));
    // Missing arguments are a refusal, not a throw — the page calls this before it
    // knows whether the PR resolved.
    assert("no user is a refusal", !canSendPOToVendor(null, pr));
    assert("  no request is a refusal", !canSendPOToVendor(requester, null));

    // ── 4. the copy ─────────────────────────────────────────────────────────
    log("");
    log("every refusal the predicate can return has words:");
    // `already-sent` IS DELIBERATELY NOT IN THE REFUSAL MAP (#281). It is not a
    // failure — the vendor has the order, which is what the presser wanted — so it has
    // its own voice and its own rendering. Six refusals, seven reasons.
    const reasons = new Set(cases.map(([r]) => r));
    for (const r of reasons) {
        const isRefusal = r !== "already-sent";
        check(
            `  ${r} ${isRefusal ? "has a sentence" : "is NOT a refusal"}`,
            typeof SEND_REFUSAL[r] === "string",
            isRefusal
        );
    }
    check("and no sentence for a reason nothing returns", Object.keys(SEND_REFUSAL).length, reasons.size - 1);
    // THE SIZE REFUSAL SAYS WHAT TO DO, because nothing on the page cures it: the
    // document is what it is, and #281 refuses to replace one that exists.
    const tooLarge = SEND_REFUSAL["too-large"];
    assert("the size refusal names the ceiling", tooLarge.includes("27 MB"));
    assert("  says where the document is and that it has to go another way", /download it above/i.test(tooLarge) && /another way/i.test(tooLarge));
    assert("  says the order will still read as not sent", /still show as not sent/i.test(tooLarge));
    assert("  and never says to try again", !/try again/i.test(tooLarge));
    // THE TWO FAILURE MESSAGES SAY OPPOSITE THINGS AND MUST NOT BE SWAPPED. One says
    // nothing was sent; the other says the vendor has it. A reader acting on the wrong
    // one either sends twice or never sends at all.
    assert(
        "the send failure says nothing was sent",
        /nothing was sent/i.test(SEND_COPY.sendFailed)
    );
    assert(
        "the record failure says the vendor has it, and not to send again",
        /the vendor has it/i.test(SEND_COPY.recordFailed) &&
            /do not send it again/i.test(SEND_COPY.recordFailed)
    );
    assert("  so the two cannot be confused", SEND_COPY.sendFailed !== SEND_COPY.recordFailed);
    // The record of the send names all three fields it reads.
    const sent = SEND_COPY.sent({ address: "alex@example.com", when: "8/25/2026, 10:00 AM", by: "Soo Choi" });
    assert("the sent line names the address", sent.includes("alex@example.com"));
    assert("  and when", sent.includes("8/25/2026, 10:00 AM"));
    assert("  and who", sent.includes("Soo Choi"));
    // ONE SEND, SO NO `last`. A resend is refused, which is what lets this sentence
    // name the send rather than the most recent one — the wording would be a promise
    // the field cannot keep if resending were ever allowed without a history.
    assert("  and does not call itself the last one", !/\blast\b/i.test(sent));
    // A missing actor drops the clause rather than printing an em dash.
    assert(
        "a send with no actor on record still reads",
        !SEND_COPY.sent({ address: "a@b.co", when: "now", by: null }).includes("by ")
    );

    // #281 — the second presser's answer, and the guidance beside the document
    // control. Neither is a refusal.
    const already = SEND_COPY.alreadySent({ address: "a@b.co", when: "8/25/2026, 1:33 PM", by: "Soo Choi" });
    assert("the already-sent notice names who, when and where", 
        already.includes("Soo Choi") && already.includes("8/25/2026, 1:33 PM") && already.includes("a@b.co"));
    assert("  and says nothing was sent again", /nothing was sent again/i.test(already));
    assert("  and does not read as a failure", !/(couldn't|failed|error|wrong)/i.test(already));
    assert(
        "  a send with no recorded actor still reads",
        !SEND_COPY.alreadySent({ address: "a@b.co", when: "now", by: null }).includes("by ")
    );
    // The guidance says all three things a reader who did not create the state needs.
    assert("the guidance says it should have existed", /should have been created/i.test(SEND_COPY.documentMissing));
    assert("  that pressing makes it", /generating it here/i.test(SEND_COPY.documentMissing));
    assert("  and that sending follows", /sent to the vendor once it exists/i.test(SEND_COPY.documentMissing));
    // The two the document control needs, and neither names a role — the axis is not one.
    for (const [label, text] of [["notYours", SEND_COPY.notYours], ["documentExists", SEND_COPY.documentExists]]) {
        assert(`${label} has words`, typeof text === "string" && text.length > 0);
    }
    assert("notYours names the two who may act rather than a role", /purchase request/i.test(SEND_COPY.notYours) && /office/i.test(SEND_COPY.notYours));
    assert("documentExists reads as nothing-to-do", /nothing to generate/i.test(SEND_COPY.documentExists));

    log("");
    log("the mail says what a vendor needs and no more:");
    const subject = SEND_COPY.mail.subject({ poId: "HYE-PO-260101-01", buyerName: "HANYANGENG USA INC." });
    assert("the subject names the order", subject.includes("HYE-PO-260101-01"));
    assert("  and the buyer, since From carries the product instead", subject.includes("HANYANGENG USA INC."));
    const html = SEND_COPY.mail.html({
        poId: "HYE-PO-260101-01",
        buyerName: "HANYANGENG USA INC.",
        vendorName: "Lone Star Pipe & Supply",
        // A NUMBER SINCE #292 — the builder formats it. See offline/mail-money.mjs
        // for the rule over all five senders.
        totalAmount: 1234,
        senderName: "Soo Choi",
    });
    // THE BUYER NAME ENDS IN ITS OWN ABBREVIATING PERIOD, AND THE FIRST SEND WENT OUT
    // SAYING `HANYANGENG USA INC..` — the name's period plus the sentence's. It is the
    // sentence's subject now, so the word after it is always a lowercase verb.
    assert("the buyer name is never followed by a period", !html.includes("HANYANGENG USA INC.."));
    assert("  and nothing else doubles one either", !/\.\./.test(html) && !/\.\./.test(subject));
    // THE TEMPLATE MUST NOT INSPECT THE NAME, which is what the two easier fixes would
    // have done — stripping a trailing period, or appending one conditionally. A name
    // that does NOT end in a period has to read just as well, and that is what proves
    // no branch is in there.
    const plainBuyer = SEND_COPY.mail.html({
        poId: "HYE-PO-260101-01",
        buyerName: "ACME SUPPLY CO",
        vendorName: "Lone Star Pipe & Supply",
        // A NUMBER SINCE #292 — the builder formats it. See offline/mail-money.mjs
        // for the rule over all five senders.
        totalAmount: 1234,
        senderName: "Soo Choi",
    });
    assert("a buyer name with no trailing period reads the same way", plainBuyer.includes("ACME SUPPLY CO has issued"));
    assert("  and gains no period of its own", !plainBuyer.includes("ACME SUPPLY CO."));
    assert("  and doubles nothing", !/\.\./.test(plainBuyer));
    // ANTI-VACUITY: the double-period matcher has to be seen to catch the sentence
    // that actually shipped.
    assert(
        "the matcher would have caught the sentence that went out",
        /\.\./.test("Attached is purchase order X from HANYANGENG USA INC.. The order total is $1.00.")
    );
    assert("the body greets the vendor by name", html.includes("Lone Star Pipe & Supply"));
    assert("  names the order and its total once each", html.includes("HYE-PO-260101-01") && html.includes("$1,234.00"));
    // THE LAST LINE IS WHAT Reply-To IS FOR, SAID OUT LOUD. A vendor who does not know
    // a reply reaches a person will look up a phone number instead.
    assert("  and says a reply reaches the sender", /repl/i.test(html) && html.includes("Soo Choi"));
    // IT MUST NOT RESTATE THE ORDER. The attachment is the order; a mail that listed
    // the items would be a second version of the same figures.
    assert("  it does not itemize", !/qty|unit price|<table|<li>/i.test(html));
    // The vocabulary rules the check for copy constants cannot reach into HTML for.
    for (const barred of [/\bshipment/i, /\barrival/i, /\bbill(s|ed|ing)?\b/i, /\blines?\b/i]) {
        assert(`  and carries no barred word (${barred})`, !barred.test(html) && !barred.test(subject));
    }
    // US English, which `offline/us-english.mjs` covers for app/ and lib/ but which is
    // worth pinning where a vendor reads it.
    for (const brit of ["cancelling", "organisation", "authorised", "despatch"]) {
        assert(`  and no British spelling (${brit})`, !html.includes(brit) && !subject.includes(brit));
    }

    // ── 5. the status name, and the signature axis it joins ─────────────────
    log("");
    log("the status this writes, and what now counts as signed:");
    // PINNED BY VALUE because the Airtable option is a hand edit — Airtable refuses an
    // option-list PATCH — so this string and the option have no shared source. A typo
    // here is a write that fails after the mail has already gone.
    check("the status a send writes", PO_SENT_STATUS, "Sent to Vendor");
    check("the signed set is signed-and-beyond", PO_SIGNED_STATUSES.join("|"), "Signed|Sent to Vendor");
    assert("a sent order counts as signed", isPOSigned("Sent to Vendor"));
    assert("  as does a signed one", isPOSigned("Signed"));
    assert("  and an unsigned one does not", !isPOSigned("Awaiting Signature"));
    assert("  nor a withdrawn one", !isPOSigned("Withdrawn"));
    // AN ALLOWLIST, so a status option added later does not silently count as signed.
    assert("  nor an option nobody has added yet", !isPOSigned("Late Delivery"));
}

if (isMain(import.meta.url)) standalone(title, run);
