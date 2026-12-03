import Link from "next/link";
import { RETROACTIVE_COPY } from "@/lib/retroactiveRequest";

// Invoices waiting for a retroactive request, above the list of requests (#674). It replaced
// the two strips that stood here — over-deliveries with no overage request (#217) and direct
// purchases with no request (#272) — because the two kinds became one, raised from the invoice
// that charges what no order covers. The selection is `lib/retroactiveRequest.server.js`'s and
// every word `lib/retroactiveRequest.js`'s, so this file is the rendering and nothing else.
//
// IT IS ON `/prs` FOR #217's REASON: the request is the site's, and the rows are the invoices
// on the jobs this reader may raise one on (`canAccessJobDeliveries`), the axis the raise
// action re-authorizes on.
//
// THE ROW OPENS THE INVOICE AND RAISES NOTHING. The invoice's page carries the control, under
// the items, unit prices and file a reader becomes the requester of — the preview #217's modal
// gave, which a button here would skip. A row whose waiting items a draft holds names its
// requester, `lib/prWait.js`'s chip, as both strips before it did.
//
// IT RENDERS NOTHING WHEN THERE IS NOTHING, #176's rule.
export default function RetroactiveStrip({ rows }) {
    if (!rows || rows.length === 0) return null;

    return (
        <section className="mt-4 rounded border border-amber-300 bg-amber-50 p-4">
            <h2 className="text-sm font-semibold">{RETROACTIVE_COPY.strip.heading(rows.length)}</h2>
            <p className="mt-1 text-sm text-zinc-700">{RETROACTIVE_COPY.strip.explain}</p>

            <ul className="mt-3 space-y-1">
                {rows.map((row) => (
                    <li key={row.id} className="flex items-center gap-3 text-sm">
                        <Link href={`/invoices/${encodeURIComponent(row.invoiceId)}`} className="shrink-0 underline">
                            {row.invoiceId}
                        </Link>
                        <span className="shrink-0 font-medium">{row.vendorName}</span>
                        {row.jobCode && <span className="shrink-0 text-zinc-500">{row.jobCode}</span>}
                        <span className="shrink-0 text-zinc-500">{RETROACTIVE_COPY.strip.items(row.waiting)}</span>
                        {row.heldBy && (
                            <span className="ml-auto shrink-0 rounded bg-zinc-200 px-2 py-0.5 text-xs text-zinc-700">
                                {row.heldBy}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
