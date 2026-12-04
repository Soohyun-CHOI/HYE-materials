// A retroactive request's reads and writes (#674): what each invoice item has beyond its
// order and which requests cover it, the invoices waiting for one, raising the draft from an
// invoice, refusing a save that asks for more than the invoice charges, and attaching the
// invoice items to the order the request generates — and since #672 the office asking the site
// for one and the site declining, whose row and cache `lib/variance.server.js:writeSiteAsk`
// writes. The judgment and the words are `lib/retroactiveRequest.js`'s and `lib/varianceWait.js`'s.
//
// WHAT EACH COSTS, as ceilings (`findByRecordIds` returns early on an empty list):
//
//   coverage of one invoice                   the invoices waiting (the strip above `/prs`)
//   1  PO Items      (unless handed them)     1  Invoice Items  (no order, or asked)
//   +  Invoice Items the fill needs           1  Invoices       (theirs)
//   1  Purchase Requests (raised from it)     1  Invoice Items  (every item of those)
//   1  PR Items          (theirs)             1  Purchase Orders, 1 Purchase Requests
//                                             1  PO Items, + Invoice Items the fill needs
//                                             1  PR Items
//
// So an invoice nobody has raised a request from costs its coverage nothing beyond the
// ordered items its page reads anyway, and a base with nothing on no order and nothing the
// office has asked the site for (#672) costs the strip one read.
//
// UNOBSERVED, AND SAID HERE RATHER THAN LEFT TO BE FOUND. The attach step runs once, after
// the order is generated and outside its rollback, as #167's settlement did: a failure leaves
// the order standing and the invoice items where they were, marked `No PO` or still charging
// their old order past it, while the request reads as covering them. Nothing re-runs it —
// `generatePOForApprovedPR` returns early once the order exists — so such an invoice is
// corrected in Airtable by hand, and the server log names it. Two people raising a request
// from one invoice at once can each get a draft covering the same item: the lock below holds
// one process only, and the second draft is refused on its first save or submission, which
// reads the coverage again.
//
// AN ASK AND A DECLINE TAKE NO LOCK (#672): the row each writes mints its id under the invoice's
// own, and two locks are never nested. So two offices pressing `Ask site` at once can each write
// a `Site asked` row — the cache keeps whichever write lands last, which the page then names — and
// a decline pressed while the site raises the request in another tab can land beside the draft,
// which then still covers the item and is the answer the page shows. Neither has been observed.
//
// Credentialed tier: imports lib/airtable/*, so no Client Component may import this.

import { put } from "@vercel/blob";
import { base, TABLES, withKeyLock } from "./airtable/client";
import { createPR, getPRsByRecordIds } from "./airtable/purchaseRequests";
import { createItem, getItemsByRecordIds, updateItem } from "./airtable/prItems";
import { createQuotation } from "./airtable/quotations";
import { getInvoicesByRecordIds } from "./airtable/invoices";
import {
    createInvoiceItem,
    getInvoiceItemsByRecordIds,
    getInvoiceItemsPastAnOrder,
    getItemsByInvoice,
    updateInvoiceItem,
} from "./airtable/invoiceItems";
import { getPOItemByRecordId, getPOItemsForReconciliation } from "./airtable/poItems";
import { getPOsByRecordIds } from "./airtable/purchaseOrders";
import { getDeliveryItemsByRecordIds, reattachDeliveryItemToPOItem } from "./airtable/deliveryItems";
import { getMaterialsByRecordIds } from "./airtable/materials";
import { materialCopy } from "./materialIdentity";
import { getWithinOrder } from "./deliveryStatus.server";
import { deleteBlobBestEffort } from "./blobIngest";
import { judgeInvoiceAgain, writeSiteAsk } from "./variance.server";
import { VARIANCE_EVENTS, varianceState } from "./variance";
import { siteAsk } from "./varianceWait";
import { canAccessJobDeliveries } from "./deliveryAccess";
import { jobForInvoices } from "./invoiceJob";
import { RETROACTIVE_COPY, beyondOrder, coverOf, coverState, retroactiveItemsRefusal, waitingItems } from "./retroactiveRequest";

const orderedItemOf = (row) => row?.poItem?.[0] ?? null;

/**
 * Each invoice item's coverage, as `Map<invoice item record id, { id, invoiceItemId, invoice,
 * itemName, size, maker, unit, qty, unitPrice, poItem, position, siteAskedAt, beyond, covers }>`.
 *
 * `invoices` and `invoiceItems` are loaded; `orderedItems` the `getPOItemsForReconciliation`
 * rows the caller already read, if it did, so the invoice's page pays for them once, and
 * `siblings` any other invoice items it holds on them, which the fill does not read again. `requests`
 * and `requestItems`, when handed, are every request raised from these invoices and their
 * items; otherwise they are read here, and not at all when no invoice has one.
 */
export async function getCoverage({
    invoices,
    invoiceItems,
    orderedItems = null,
    siblings = [],
    requests = null,
    requestItems = null,
}) {
    const items = (invoiceItems || []).filter(Boolean);
    const ordered =
        orderedItems ?? (await getPOItemsForReconciliation([...new Set(items.map(orderedItemOf).filter(Boolean))]));
    const within = await getWithinOrder(ordered, [...items, ...(siblings || [])]);

    const raisedIds = [...new Set((invoices || []).flatMap((inv) => inv.purchaseRequests || []))];
    const prs = requests ?? (raisedIds.length ? await getPRsByRecordIds(raisedIds) : []);
    const prItems = requestItems ?? (prs.length ? await getItemsByRecordIds(prs.flatMap((pr) => pr.itemRowIds || [])) : []);
    const prById = new Map(prs.map((pr) => [pr.id, pr]));
    const coversByItem = new Map();
    for (const row of prItems) {
        const invoiceItemId = row.invoiceItem?.[0];
        const pr = prById.get(row.pr?.[0]);
        if (!invoiceItemId || !pr) continue;
        if (!coversByItem.has(invoiceItemId)) coversByItem.set(invoiceItemId, []);
        coversByItem.get(invoiceItemId).push(coverOf(pr));
    }

    const coverage = new Map();
    for (const item of items) {
        coverage.set(item.id, {
            id: item.id,
            invoiceItemId: item.invoiceItemId,
            invoice: item.invoice?.[0] ?? null,
            itemName: item.itemName,
            size: item.size,
            maker: item.maker,
            unit: item.unit || "",
            qty: item.qty || 0,
            unitPrice: item.unitPrice,
            poItem: orderedItemOf(item),
            position: item.position,
            // #672 — the office's ask, which an ordered item's excess waits on.
            siteAskedAt: item.siteAskedAt ?? null,
            beyond: beyondOrder(item, within.get(item.id)),
            covers: coversByItem.get(item.id) ?? [],
        });
    }
    return { coverage, orderedItems: ordered, requests: prs };
}

/**
 * The invoices waiting for a retroactive request on the jobs this user may raise one on, for
 * the strip above `/prs`: `{ id, invoiceId, vendorName, jobCode, waiting, offered, heldBy }`,
 * oldest invoice first. `jobs` and `vendors` are the page's own lists, so naming them costs no
 * read. An invoice with no job is the office's to complete and is not listed.
 */
export async function getInvoicesAwaitingRequest(user, { jobs, vendors }) {
    const candidates = await getInvoiceItemsPastAnOrder();
    if (candidates.length === 0) return [];
    const invoices = await getInvoicesByRecordIds([...new Set(candidates.map((it) => it.invoice?.[0]).filter(Boolean))]);
    if (invoices.length === 0) return [];

    // EVERY ITEM OF THESE INVOICES, not the candidates alone: an invoice's job is its orders'
    // while any item names one (`lib/invoiceJob.js`), and the fill places an over-billed item
    // behind the invoice's other items on its ordered item.
    const items = await getInvoiceItemsByRecordIds(invoices.flatMap((inv) => inv.invoiceItems || []));
    const pos = await getPOsByRecordIds([...new Set(items.map((it) => it.po?.[0]).filter(Boolean))]);
    const requestIds = [
        ...new Set([...pos.map((po) => po.pr?.[0]), ...invoices.flatMap((inv) => inv.purchaseRequests || [])].filter(Boolean)),
    ];
    const prs = requestIds.length ? await getPRsByRecordIds(requestIds) : [];
    const raisedIds = new Set(invoices.flatMap((inv) => inv.purchaseRequests || []));
    const raised = prs.filter((pr) => raisedIds.has(pr.id));
    const requestItems = raised.length ? await getItemsByRecordIds(raised.flatMap((pr) => pr.itemRowIds || [])) : [];
    const { coverage } = await getCoverage({ invoices, invoiceItems: items, requests: raised, requestItems });

    const poById = new Map(pos.map((po) => [po.id, po]));
    const prById = new Map(prs.map((pr) => [pr.id, pr]));
    const jobByInvoice = jobForInvoices({ invoices, invoiceItems: items, poById, prById });
    const jobById = new Map((jobs || []).map((job) => [job.id, job]));
    const vendorById = new Map((vendors || []).map((vendor) => [vendor.id, vendor]));

    const rows = [];
    for (const invoice of invoices) {
        const own = items.filter((it) => it.invoice?.[0] === invoice.id);
        const jobId = jobByInvoice.get(invoice.id) ?? null;
        if (!jobId || !canAccessJobDeliveries(user, jobId)) continue;
        const waiting = waitingItems(new Map(own.map((it) => [it.id, coverage.get(it.id)])));
        if (waiting.length === 0) continue;
        const holder = waiting.find((w) => w.heldBy)?.heldBy ?? null;
        rows.push({
            id: invoice.id,
            invoiceId: invoice.invoiceId,
            vendorName: vendorById.get(invoice.vendor?.[0])?.vendorName ?? "—",
            jobCode: jobById.get(jobId)?.jobCode ?? null,
            waiting: waiting.length,
            offered: waiting.some((w) => w.offered),
            heldByUserId: holder?.requesterId ?? null,
            createdAt: invoice.createdAt,
        });
    }
    return rows.sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
}

/**
 * Raise the retroactive request for what an invoice charges beyond its orders: a draft whose
 * requester is `user`, on the invoice's vendor and job, quoting the invoice's own file, with an
 * item per waiting invoice item no draft holds, asking for all it has beyond its order at the
 * price the vendor charged. The requester then lowers or removes items and names signers on
 * `/prs/new`, as on any draft.
 *
 * `invoice` and `invoiceItems` are loaded and the caller has decided the reader may see the
 * invoice; `jobRecordId` is its job. Returns `{ pr, blobCleanups }`, the cleanups for the caller
 * to schedule once its own last write lands (#140), or `{ refusal }`.
 *
 * THE QUOTATION IS THE INVOICE'S FILE, RE-UPLOADED rather than re-submitted: an Airtable
 * attachment url dies at a wall-clock instant and re-submitting one empties the field (#331,
 * #142), so the file is fetched server-side and put on our Blob store afresh, as #167's draft
 * did. Rolls back everything it created on failure, children before the request.
 */
export async function raiseRetroactiveRequest({ user, invoice, invoiceItems, jobRecordId }) {
    if (!jobRecordId) return { refusal: RETROACTIVE_COPY.noJob };
    if (!canAccessJobDeliveries(user, jobRecordId)) return { refusal: RETROACTIVE_COPY.refusal.job };

    return withKeyLock(`retroactive:${invoice.id}`, async () => {
        const { coverage, orderedItems } = await getCoverage({ invoices: [invoice], invoiceItems });
        const offered = waitingItems(coverage).filter((w) => w.offered);
        if (offered.length === 0) return { refusal: RETROACTIVE_COPY.refusal.nothingWaiting };

        // The material an item on an order already names, off its ordered item's link, so the
        // requester meets it picked (#723) — where it is a row of the catalog, the one kind a request
        // names. An item on no order, or whose order names a material made before the catalog, is
        // picked on the form.
        const orderedById = new Map(orderedItems.map((p) => [p.id, p]));
        const materialIds = [...new Set(offered.map((w) => orderedById.get(w.poItem)?.material?.[0]).filter(Boolean))];
        const materials = materialIds.length ? await getMaterialsByRecordIds(materialIds) : [];
        const catalogMaterial = new Map(materials.filter((m) => m.materialId).map((m) => [m.id, m]));

        const pr = await createPR({
            requesterId: user.id,
            jobId: jobRecordId,
            vendorId: invoice.vendor?.[0] ?? null,
            invoiceRecordId: invoice.id,
        });
        const createdItemIds = [];
        const createdQuotationIds = [];
        const blobCleanups = [];
        try {
            const source = invoice.file?.[0];
            if (!source?.url) throw new Error("the invoice has no file to quote from");
            const res = await fetch(source.url);
            if (!res.ok) throw new Error(`could not read the invoice file (${res.status})`);
            const filename = source.filename || `${invoice.invoiceId}.pdf`;
            const blob = await put(filename, Buffer.from(await res.arrayBuffer()), {
                access: "public",
                contentType: source.type || "application/pdf",
                addRandomSuffix: true,
            });
            let quotation;
            try {
                quotation = await createQuotation({
                    prRecordId: pr.id,
                    prId: pr.prId,
                    vendorId: invoice.vendor?.[0] ?? null,
                    vendorQuotationCode: invoice.vendorInvoiceCode || invoice.invoiceId || "",
                    file: [{ url: blob.url, filename }],
                });
            } catch (err) {
                await deleteBlobBestEffort(blob.url, `retroactive quotation for ${pr.prId}`);
                throw err;
            }
            createdQuotationIds.push(quotation.id);
            blobCleanups.push({
                table: TABLES.QUOTATIONS,
                recordId: quotation.id,
                field: "File",
                blobUrl: blob.url,
                attachmentId: quotation.file?.[0]?.id,
                label: `retroactive quotation ${quotation.quotationId}`,
            });

            for (const w of offered) {
                // The material's copies where it is the catalog's, and the invoice item's where it
                // is not; the unit is the invoice item's either way, since the row asks for what
                // was charged in the unit it was charged in.
                const material = catalogMaterial.get(orderedById.get(w.poItem)?.material?.[0]);
                const copy = material ? materialCopy(material) : { materialRecordId: null, itemName: w.itemName, size: w.size, maker: w.maker };
                const item = await createItem({
                    prRecordId: pr.id,
                    prId: pr.prId,
                    itemName: copy.itemName,
                    size: copy.size,
                    maker: copy.maker,
                    unit: w.unit,
                    qty: w.beyond,
                    unitPrice: w.unitPrice,
                    remark: "",
                    quotationRecordId: quotation.id,
                    materialRecordId: copy.materialRecordId,
                    invoiceItemRecordId: w.id,
                });
                createdItemIds.push(item.id);
            }
            return { pr, blobCleanups };
        } catch (err) {
            await Promise.allSettled(createdItemIds.map((id) => base(TABLES.PR_ITEMS).destroy([id])));
            await Promise.allSettled(createdQuotationIds.map((id) => base(TABLES.QUOTATIONS).destroy([id])));
            await base(TABLES.PURCHASE_REQUESTS).destroy([pr.id]).catch(() => {});
            throw err;
        }
    });
}

/**
 * What the request form shows of a retroactive draft (#674): `{ draftRecordId, invoiceId,
 * covers }`, `covers` keyed by each invoice item one of its rows covers — that item's ID, what
 * it charges beyond an order and its unit. `draft` is `loadPRDraft`'s. The coverage counts
 * this draft as nobody's, so a row reads what it may ask for. Null when the invoice is gone.
 */
export async function getRetroactiveFormFacts(draft) {
    const [invoice] = draft?.invoiceRecordId ? await getInvoicesByRecordIds([draft.invoiceRecordId]) : [];
    if (!invoice) return null;
    const invoiceItems = await getItemsByInvoice(invoice.id, { rowIds: invoice.invoiceItems });
    const { coverage } = await getCoverage({ invoices: [invoice], invoiceItems, requests: [], requestItems: [] });
    const covers = {};
    for (const item of draft.items || []) {
        const covered = coverage.get(item.invoiceItemRecordId);
        if (covered) covers[covered.id] = { invoiceItemId: covered.invoiceItemId, beyond: covered.beyond, unit: covered.unit };
    }
    return { draftRecordId: draft.recordId, invoiceId: invoice.invoiceId, covers };
}

/**
 * Why a retroactive request's items cannot be written as `items` say, or null — for a save,
 * a submission and a signer's edit turn alike. `request` is the stored request, whose
 * `invoice` names what its items cover. Reads the invoice, its items and their coverage afresh
 * (#674's ceilings above), since another invoice or request may have moved them while the form
 * was open.
 */
export async function retroactiveSaveRefusal({ request, items }) {
    const invoiceRecordId = request?.invoice?.[0];
    if (!invoiceRecordId) return null;
    const [invoice] = await getInvoicesByRecordIds([invoiceRecordId]);
    if (!invoice) return RETROACTIVE_COPY.refusal.notOnInvoice(null);
    const invoiceItems = await getItemsByInvoice(invoice.id, { rowIds: invoice.invoiceItems });
    const { coverage } = await getCoverage({ invoices: [invoice], invoiceItems });
    return retroactiveItemsRefusal({ items, coverage, invoiceId: invoice.invoiceId, requestRecordId: request.id });
}

/**
 * Attach the invoice items a retroactive request covers to the order it generated: each
 * covered invoice item, or the part of it the request's item asked for, now charges the
 * ordered item made from that request item. `pairs` are `{ poItem, prItemRecordId,
 * invoiceItemRecordId, qty }` — the ordered item made and the request item it was made from,
 * which order generation holds together in one loop, so no read pairs them.
 *
 * WHAT MOVES. An invoice item whose whole quantity is what the request item asked for is
 * re-pointed: its `PO` and `PO Item` become the new order's. One that charges more — an item
 * the requester lowered, or one whose order covers part of it — keeps the rest where it was and
 * the asked-for part is split off onto a new invoice item on the new ordered item, at the same
 * price and the same place on the invoice. Its quantity is never more than what the item still
 * has beyond its order, read afresh here. The request item then covers the part split off,
 * so what it did not ask for, still beyond an order, waits for a request again. NOTHING ON
 * THE INVOICE HEADER MOVES: the quantities and prices sum to what they did, so a paid invoice
 * is attached the same as an unpaid one.
 *
 * AND THE DELIVERY ROWS THAT BROUGHT THE EXCESS, on an item charging an order past it: the
 * rows marked over-delivered on that ordered item move onto the new one, whole rows up to what
 * was attached, through #167's three-field write, so the order now covering the material has
 * it delivered. Stock is not touched: it counts deliveries by material, not by order.
 *
 * IDEMPOTENT AND PER PAIR, #167's shape: an invoice item already on the new ordered item is
 * skipped, and one failure does not cost the others theirs. Returns a summary rather than
 * throwing, for the caller to log; the variance flags are judged again with the same function
 * an edit uses, naming nobody, since an approval generates the order.
 */
export async function attachRetroactiveItems({ pr, poRecordId, pairs }) {
    const wanted = (pairs || []).filter((p) => p.invoiceItemRecordId && p.poItem?.id);
    const summary = { attempted: wanted.length, attached: 0, skipped: [], failed: [] };
    if (wanted.length === 0 || !pr?.invoice?.[0]) return summary;

    const [invoice] = await getInvoicesByRecordIds([pr.invoice[0]]);
    if (!invoice) return { ...summary, skipped: [{ reason: "the invoice is gone" }] };
    const invoiceItems = await getItemsByInvoice(invoice.id, { rowIds: invoice.invoiceItems });
    const { coverage, orderedItems } = await getCoverage({ invoices: [invoice], invoiceItems, requests: [], requestItems: [] });
    const orderedById = new Map(orderedItems.map((p) => [p.id, p]));
    const touched = new Set();

    for (const pair of wanted) {
        const covered = coverage.get(pair.invoiceItemRecordId);
        try {
            if (!covered) {
                summary.skipped.push({ invoiceItem: pair.invoiceItemRecordId, reason: "not on the invoice" });
                continue;
            }
            if (covered.poItem === pair.poItem.id) {
                summary.skipped.push({ invoiceItem: covered.invoiceItemId, reason: "already attached" });
                continue;
            }
            const take = Math.min(Number(pair.qty) || 0, covered.beyond);
            if (take <= 0) {
                summary.skipped.push({ invoiceItem: covered.invoiceItemId, reason: "nothing beyond its order now" });
                continue;
            }
            if (take === covered.qty) {
                await updateInvoiceItem(covered.id, { poRecordId, poItemRecordId: pair.poItem.id });
                touched.add(covered.id);
            } else {
                await updateInvoiceItem(covered.id, { qty: covered.qty - take });
                const made = await createInvoiceItem({
                    invoiceRecordId: invoice.id,
                    invoiceId: invoice.invoiceId,
                    poRecordId,
                    poItemRecordId: pair.poItem.id,
                    itemName: covered.itemName,
                    size: covered.size,
                    maker: covered.maker,
                    unit: covered.unit,
                    qty: take,
                    unitPrice: covered.unitPrice,
                    position: covered.position,
                });
                touched.add(covered.id).add(made.id);
                await updateItem(pair.prItemRecordId, { invoiceItemRecordId: made.id });
            }

            const former = covered.poItem ? orderedById.get(covered.poItem) : null;
            if (former) {
                const rows = await getDeliveryItemsByRecordIds(former.deliveryItems || []);
                let room = take;
                for (const row of rows.filter((r) => r.overDelivered)) {
                    const qty = Number(row.qty) || 0;
                    if (qty > room) continue;
                    await reattachDeliveryItemToPOItem(row.id, { poItemRecordId: pair.poItem.id, formerPOItemRecordId: former.id });
                    room -= qty;
                }
            }
            summary.attached++;
        } catch (err) {
            summary.failed.push({ invoiceItem: covered?.invoiceItemId ?? pair.invoiceItemRecordId, message: err?.message || String(err) });
        }
    }

    if (touched.size > 0) {
        await judgeInvoiceAgain({ invoiceRecordId: invoice.id, itemRecordIds: [...touched], totals: false });
    }
    return summary;
}

/**
 * Where one invoice item stands with the site, read afresh (#672): the item and its ordered item,
 * what it has beyond its order, the ask, and whether a request — a draft or one submitted — still
 * covers it. `invoice` is loaded; an item that is not one of its own is null.
 */
async function askFacts(invoice, itemRecordId) {
    if (!itemRecordId || !(invoice.invoiceItems || []).includes(itemRecordId)) return null;
    const items = await getInvoiceItemsByRecordIds(invoice.invoiceItems);
    const item = items.find((it) => it.id === itemRecordId);
    if (!item) return null;
    const { coverage, orderedItems } = await getCoverage({ invoices: [invoice], invoiceItems: items });
    const entry = coverage.get(item.id);
    const orderedItem =
        orderedItems.find((o) => o.id === item.poItem?.[0]) ?? (item.poItem?.[0] ? await getPOItemByRecordId(item.poItem[0]) : null);
    const { taken, heldBy } = coverState(entry?.covers);
    return {
        item,
        orderedItem,
        beyond: entry?.beyond ?? 0,
        ask: siteAsk({ siteAskedAt: item.siteAskedAt, covers: entry?.covers }),
        covered: Boolean(taken || heldBy),
    };
}

/**
 * The office asks the site for a retroactive request for one invoice item's quantity variance
 * (#672): a `Site asked` row and the item's `Site Asked At`, written together by `writeSiteAsk`.
 * The item then waits on the strip above `/prs` and under the invoice's `Raise retroactive
 * request`. `{ stale: true }` where there is nothing to ask for any more — no open quantity
 * variance, nothing beyond its order, an ask already standing, or a request already covering it.
 */
export async function askSiteForRequest({ invoice, itemRecordId, recordedByUserId }) {
    const facts = await askFacts(invoice, itemRecordId);
    if (!facts || varianceState(facts.item, "quantity") !== "open") return { stale: true };
    if (facts.beyond <= 0 || facts.ask.standing || facts.covered) return { stale: true };
    const entry = await writeSiteAsk({
        invoice,
        item: facts.item,
        orderedItem: facts.orderedItem,
        event: VARIANCE_EVENTS.siteAsked,
        recordedByUserId,
    });
    return { asked: entry };
}

/**
 * The site declines the office's ask, with a reason (#672): a `Declined` row, and `Site Asked At`
 * emptied with it by `writeSiteAsk`, so the item leaves the strip. `invoice` is loaded and the
 * caller has decided the reader may see it; who may decline is who may raise the request, asked
 * here on the invoice's job. `{ stale: true }` where no ask stands, or a request covers the item,
 * which is the site's answer already; `{ refusal }` for a reader off the job.
 */
export async function declineSiteAsk({ user, invoice, jobRecordId, itemRecordId, reason }) {
    if (!canAccessJobDeliveries(user, jobRecordId)) return { refusal: RETROACTIVE_COPY.refusal.job };
    const facts = await askFacts(invoice, itemRecordId);
    if (!facts || varianceState(facts.item, "quantity") !== "open") return { stale: true };
    if (!facts.ask.standing || facts.covered) return { stale: true };
    const entry = await writeSiteAsk({
        invoice,
        item: facts.item,
        orderedItem: facts.orderedItem,
        event: VARIANCE_EVENTS.declined,
        reason,
        recordedByUserId: user.id,
    });
    return { declined: entry };
}
