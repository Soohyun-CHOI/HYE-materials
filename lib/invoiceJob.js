// Which job's material an invoice charges for (#314).
//
// THE FOUR DOCUMENT LISTS CARRIED THIS FACT THREE WAYS. `/prs` and `/pos` folded the
// job and a second value under it into one cell, `/deliveries` carried
// `Job` alone, and `/invoices` carried neither — so the office, which #211 gave
// every invoice on the base, read that list with no way to tell which site the
// material was for. A delivery and a request each hold a `Job` link; an invoice
// charging an order holds none, which is why this module exists and the
// other three lists need nothing like it.
//
// #674 — AN INVOICE CHARGING NO ORDER HOLDS ONE. Material bought before its order is
// recorded as an invoice whose items name no ordered item, and the office picks its
// `Invoices."Job"` when it knows it; with no order to walk to, that link is the answer.
// It is read only while none of the invoice's items names an order — once a retroactive
// request's order is generated and its items attached, the walk below answers, and gives
// the same job, since the request was raised on the invoice's.
//
// THE WALK IS THE GATE'S OWN, AND THIS MODULE DOES NOT MAKE IT. `getVisibleInvoiceIds`
// already goes `Invoice Items` -> `Purchase Orders` -> `Purchase Requests` to reach
// `canViewPR`, and a request carries its `Job` link — so the answer is in the records
// that walk resolved and used to throw away.
// `lib/invoiceVisibility.js:resolveInvoiceScope` hands them back (#216's rule: a
// function that reads something and does not hand it back forces the next caller to
// read it again), and this module is the judgment over them.
//
// NO PRIVILEGE INPUT, AND THAT IS THE POINT RATHER THAN AN ECONOMY. #211 split the
// invoice list into two readers — one that walks and one that skips the walk — so a
// job resolved on each side of that split is a fact that can differ by reader on one
// row, with both halves looking right. A function with no `user` parameter cannot
// differ by reader, which is the same shape #309 left `resolveDeleteCopy` in and the
// property `offline/job-column.mjs` reads off the signature. `_shared.md` states the
// standing form of it: no table in this app drops a column by reader, and the fact is
// not what varies.
//
// SO THE COLUMN IS NOT NARROWED TO THE ORDERS THAT ADMITTED THE INVOICE, and under the
// premise below that costs nothing: an invoice charges orders on one job, so a reader
// who may see the invoice may see an order on that job and therefore the job. The
// alternative — resolving only the admitted orders' jobs — buys protection in a state
// the app has decided does not happen, and buys it by making a reader-dependent cell a
// permanent feature of the screen.
//
// ONE INVOICE, ONE JOB — HOW THE OFFICE WORKS, AND NO LONGER DERIVED FROM ANYTHING.
// It was a corollary of the one-delivery premise until #640 retired that premise (an
// invoice spanning two jobs was an invoice split across two deliveries, a delivery
// holding a single `Job`). It stands now as plain practice: a vendor invoices one
// site's material on one invoice. **Nothing on the write side enforces it** —
// `createInvoiceAction` checks only that no order is withdrawn and the PO picker
// narrows by vendor alone — so the state is reachable, and reading code has to
// survive what writing code does not produce.
//
// WHAT THIS DOES WHEN IT IS VIOLATED: it names no job, and it never picks one. A cell
// with no answer is a state `/invoices` already renders and already means — an em
// dash, which `invoices.md` distinguishes from a measurement as "the absence of one" —
// so the honest reading is borrowed rather than invented, and no arbitrary job code
// ever appears under a heading that asserts one. It is the direction
// `getVisibleInvoiceIds` already takes for an order it cannot resolve: refuse rather
// than guess. The same silence covers an invoice whose orders resolve to no job at
// all, which is one hand-emptied link away.
//
// PURE AND IMPORT-FREE, so `offline/job-column.mjs` can CALL it rather than read its
// shape, and no client bundle can reach a credentialed module through it.

/**
 * The job each invoice charges for, as `Map<invoice record id, job record id|null>`.
 *
 * `invoiceItems` are loaded `Invoice Items` carrying their own `invoice` and `po`
 * links — EVERY item of each invoice asked about, since an invoice none of whose items
 * names an order takes its own `Job` (#674); `poById` and `prById` are the orders and
 * requests the walk resolved; `invoices` the loaded invoices, for that `Job`. The
 * caller supplies them because the gate holds them already — the same
 * pass-what-you-loaded contract `canViewPR`, `getInvoiceDeliveryStatus` and
 * `getVisibleInvoiceIds` use.
 *
 * AN ENTRY FOR EVERY INVOICE THAT HAS ONE, and none at all for an invoice whose items
 * name nothing this walk resolved — a caller reading a missing key gets `undefined`
 * and renders the same dash a `null` renders, so the two need not be told apart.
 *
 * `null` IS A RESOLVED ANSWER OF "NO SINGLE JOB", which is the premise's boundary
 * above. Two orders on ONE job is not that case and is the ordinary reason an invoice
 * carries two — an item split across its order and the order of the retroactive
 * request raised for what it charged past it — so the distinguishing test is the number of distinct JOBS, never the number
 * of orders.
 */
export function jobForInvoices({ invoices, invoiceItems, poById, prById } = {}) {
    const orders = poById || new Map();
    const requests = prById || new Map();

    // One pass, gathering the distinct jobs each invoice's orders sit on. A Set per
    // invoice rather than a first-wins scalar, because "did this resolve to exactly
    // one" is the question and a scalar cannot answer it after the fact.
    const jobsByInvoice = new Map();
    for (const item of invoiceItems || []) {
        const invoiceRecordId = item?.invoice?.[0];
        const poRecordId = item?.po?.[0];
        if (!invoiceRecordId || !poRecordId) continue;

        const po = orders.get(poRecordId);
        const pr = po?.pr?.[0] ? requests.get(po.pr[0]) : null;
        // `Job` is the request's own link, so it arrives as an array of one. An
        // order whose request did not resolve contributes nothing
        // rather than a blank job — the same skip the reconciliation walks make for a
        // link emptied by hand.
        const jobRecordId = pr?.job?.[0];
        if (!jobRecordId) continue;

        if (!jobsByInvoice.has(invoiceRecordId)) jobsByInvoice.set(invoiceRecordId, new Set());
        jobsByInvoice.get(invoiceRecordId).add(jobRecordId);
    }

    const out = new Map();
    for (const [invoiceRecordId, jobRecordIds] of jobsByInvoice) {
        out.set(invoiceRecordId, jobRecordIds.size === 1 ? [...jobRecordIds][0] : null);
    }
    const onAnOrder = new Set((invoiceItems || []).filter((item) => item?.po?.[0]).map((item) => item.invoice?.[0]));
    for (const invoice of invoices || []) {
        if (invoice?.id && !onAnOrder.has(invoice.id) && invoice.job?.[0]) out.set(invoice.id, invoice.job[0]);
    }
    return out;
}
