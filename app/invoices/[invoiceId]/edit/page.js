import Link from "next/link";
import UndrawnPage from "@/app/components/UndrawnPage";
import { requireAdmin } from "@/lib/authz";
import { getInvoiceById } from "@/lib/airtable/invoices";
import { getItemsByInvoice } from "@/lib/airtable/invoiceItems";
import { getPOByRecordId } from "@/lib/airtable/purchaseOrders";
import { getAllVendors } from "@/lib/airtable/vendors";
import { getAllJobs } from "@/lib/airtable/jobs";
import { offeredJobs } from "@/lib/closedJob";
import { apartFromInvoice, invoicePositions, positionCandidates } from "@/lib/invoiceSpread";
import { getSpreadOrderedItems } from "@/lib/invoiceSpread.server";
import EditInvoiceForm from "./EditInvoiceForm";
import { withOpsLabel } from "@/lib/airtableOps";

export const metadata = { title: "Edit Invoice" };

// Admin-only (issue #117) — editing is back-office data entry, same category
// as creating an invoice and the Admin-only Paid toggle. VIEWING the invoice is
// row-scoped since #211 and reading its payment status is President-or-Admin;
// neither widened this page, which is unchanged and still Admin-only, and
// updateInvoiceAction re-checks server-side.
// Labeled for #190 by #224, the sweep across every entry point that opened no
// scope. An outer wrapper, so the page's own logic keeps its indentation, and
// the route TEMPLATE, so repeated loads aggregate into one row.
export default async function EditInvoicePage(props) {
    return withOpsLabel("/invoices/[invoiceId]/edit", () => renderEditInvoicePage(props));
}

async function renderEditInvoicePage({ params }) {
    const { authorized } = await requireAdmin();
    if (!authorized) {
        return (
            <UndrawnPage measure="notice">
                <p>Not authorized. Editing an invoice is Admin-only.</p>
            </UndrawnPage>
        );
    }

    const { invoiceId } = await params;
    const invoice = await getInvoiceById(invoiceId);
    if (!invoice) {
        return <div className="p-8">Invoice not found.</div>;
    }

    // #660 — the items off the ids the invoice already carries (#640's shape), which pays for
    // the one read this page adds: its orders' ordered items, for the split by PO (#665).
    const [items, vendors] = await Promise.all([
        getItemsByInvoice(invoice.id, { rowIds: invoice.invoiceItems || [] }),
        getAllVendors(),
    ]);

    // The invoice's orders, from its items — the one record of which orders it charges — and
    // their ordered items in one query per fifty. An item is the vendor's as it was written
    // (`Position`), with the ordered items it may be on (`positionCandidates`) and its saved
    // split over them (`lib/invoiceSpread.js`).
    //
    // #665 — THE FORM SPREADS AND JUDGES AN ITEM AS THE ENTRY FORM DOES, so it is handed the
    // ordered items as other invoices left them: this invoice's own rows taken off their
    // `Invoiced Qty` (`apartFromInvoice`). Those are the figures; what the reader changes is the
    // form's state, so a save refused for figures that moved refreshes this page and keeps it.
    const poRecordIds = [...new Set(items.map((it) => it.po?.[0]).filter(Boolean))];
    const poRecords = await Promise.all(poRecordIds.map((id) => getPOByRecordId(id)));
    const orderedItems = await getSpreadOrderedItems(poRecords);
    const orderedItemById = new Map(orderedItems.map((o) => [o.id, o]));
    const positions = invoicePositions({ items, orderedItemById }).map((position) => ({
        key: position.key,
        // #674 — an item on no order, whose name, size, maker, unit and quantity are edited as
        // typed. One of its own has one invoice item; a row a hand edit added beside it is kept.
        notOnPO: position.notOnPO && position.shares.length === 1,
        itemName: position.itemName,
        size: position.size,
        maker: position.maker,
        unit: position.unit,
        unitPrice: position.unitPrice,
        remark: position.remark,
        within: positionCandidates({ position, orderedItems }).map((o) => o.id),
        // Every share the item has, in fill order. One whose ordered item no order of this
        // invoice holds — only a hand edit in Airtable makes one — is drawn and kept as it is.
        saved: position.shares.map((s) => ({
            invoiceItemId: s.id,
            orderedItemId: s.orderedItem?.id ?? null,
            onOrder: s.onOrder,
            poId: s.poId,
            qty: s.qty,
            priceVariance: s.priceVariance,
            quantityVariance: s.quantityVariance,
        })),
    }));

    // #674 — THE JOB OF AN INVOICE CHARGING NO ORDER, which this screen can add or change. The
    // jobs are read only for such an invoice, so every other one costs this page what it did;
    // the open ones are offered, and the one it holds even once closed (#488).
    const chargesNoOrder = items.every((it) => !it.poItem?.[0]);
    const jobs = chargesNoOrder
        ? offeredJobs(await getAllJobs(), invoice.job || []).map((job) => ({
              id: job.id,
              jobCode: job.jobCode,
              jobName: job.jobName,
          }))
        : null;

    return (
        <UndrawnPage measure="document">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold">Edit {invoice.invoiceId}</h1>
                <Link href={`/invoices/${invoice.invoiceId}`} className="text-sm underline">
                    ← Back to invoice
                </Link>
            </div>

            <EditInvoiceForm
                invoice={invoice}
                positions={positions}
                orderedItems={apartFromInvoice({ orderedItems, items })}
                vendors={vendors}
                jobs={jobs}
            />
        </UndrawnPage>
    );
}
