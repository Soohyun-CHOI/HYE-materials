import Link from "next/link";
import FileViewer from "@/app/components/FileViewer";
import { requireUser } from "@/lib/authz";
import { FILE_AXIS } from "@/lib/fileLinks";
import { getDeliveryById } from "@/lib/airtable/deliveries";
import { getItemsByDelivery } from "@/lib/airtable/deliveryItems";
import { getPOItemsByRecordIds } from "@/lib/airtable/poItems";
import { getPOsByRecordIds } from "@/lib/airtable/purchaseOrders";
import { getJobByRecordId } from "@/lib/airtable/jobs";
import { getAddressByRecordId, getAllAddresses } from "@/lib/airtable/addresses";
import { getDeliveryLogEntries } from "@/lib/airtable/deliveryLog";
import { DELIVERY_ACTIVITY_COPY, deliveryActivity } from "@/lib/deliveryLog";
// #387 — the word for this fact is `/prs/new`'s, so the three screens that print
// an address link name it identically. Pure module; nothing credentialed here.
import { ADDRESS_CHOICE_COPY } from "@/lib/addressChoice";
import { deliveredElsewhere, describeDeliveredElsewhere } from "@/lib/deliveryAddress";
import { getVendorByRecordId } from "@/lib/airtable/vendors";
import { itemLabel } from "@/lib/materialIdentity";
import { getUserByRecordId, getUsersByRecordIds } from "@/lib/airtable/users";
import {
    ALLOCATION_COPY,
    describeDelivery,
    groupRowsByItem,
    groupRowsByItemAndOrder,
    summarizeDelivery,
} from "@/lib/deliveryAllocation";
import { canAccessJobDeliveries } from "@/lib/deliveryAccess";
import { canDeleteDelivery, resolveDeleteCopy } from "@/lib/deliveryDelete";
import { describeOveragePreview, tieBreakLabel } from "@/lib/overage";
import { getOverageContext } from "@/lib/overage.server";
import { LINK_COPY, NO_ORDER_COPY, itemsWithoutOrder } from "@/lib/deliveryLink";
import { GC_FURNISHED_COPY, deliveryGc, isGcFurnished } from "@/lib/gcRequest";
import { GC_MATERIAL_CODE_COPY } from "@/lib/gcMaterialCode";
import { getGcsByRecordIds } from "@/lib/airtable/gcs";
import { readLinkChoices } from "@/lib/deliveryLink.server";
import DeleteDeliveryButton from "./DeleteDeliveryButton";
import LinkOrderDialog from "./LinkOrderDialog";
import OverageButton from "./OverageButton";
import Instant from "@/app/components/Instant";
import UndrawnPage from "@/app/components/UndrawnPage";
import { withOpsLabel } from "@/lib/airtableOps";
import { userName } from "@/lib/userName";

// The route param IS the human-readable ID, so the tab names the record for
// ZERO Airtable operations (#201) — this reads the URL and nothing else.
export async function generateMetadata({ params }) {
    const { deliveryId } = await params;
    return { title: deliveryId };
}

/**
 * One recorded delivery (#162).
 *
 * Laid out like app/invoices/[invoiceId] — id and actions in the header, the
 * headline figure in its own box, then the detail rows, the delivery items, and the
 * destructive control alone at the foot behind a rule. Editing is its own page
 * rather than a form on this one, so this page reads as the record and the edit
 * page is where you go to change it.
 *
 * NO PER-ROW IDENTIFIER GATE, unlike #19's price screens, and the reason is that
 * the page gate already subsumes it. Allocation only ever picks ordered items
 * from POs on THIS delivery's Job, and canViewPR clause 4 admits anyone assigned
 * to a PR's Job — so a viewer who passes canAccessJobDeliveries here would pass
 * canViewPR for every PR behind every row. A second gate would re-derive the same
 * answer and could drift from it.
 *
 * #309 RESTS ON THAT PARAGRAPH. `getVisibleInvoiceIds` admits an invoice through the
 * request behind an order it charges, which is the clause above, so every invoice
 * reachable from this delivery's rows is one this viewer may read — which is why the
 * delete confirmation's paid voice needs no flag of its own any more.
 */
// Labeled for #190 by #224, the sweep across every entry point that opened no
// scope. An outer wrapper, so the page's own logic keeps its indentation, and
// the route TEMPLATE, so repeated loads aggregate into one row.
export default async function DeliveryDetailPage(props) {
    return withOpsLabel("/deliveries/[deliveryId]", () => renderDeliveryDetailPage(props));
}

async function renderDeliveryDetailPage({ params }) {
    const user = await requireUser();
    const { deliveryId } = await params;

    const delivery = await getDeliveryById(decodeURIComponent(deliveryId));

    // A delivery outside the viewer's Jobs is indistinguishable from one that
    // does not exist. Both render the ordinary not-found text.
    if (!delivery || !canAccessJobDeliveries(user, delivery.job?.[0])) {
        return (
            <UndrawnPage measure="delivery">
                <h1 className="text-2xl font-semibold">Delivery not found</h1>
                <Link href="/deliveries" className="mt-6 inline-block text-sm underline">
                    ← All deliveries
                </Link>
            </UndrawnPage>
        );
    }

    // Issue #193 — the delivery's rows come from the ids `delivery` already carries,
    // so this neither re-finds the delivery nor fetches its rows one at a time.
    // Every level below it was already batched (#166, #210); this was the one level
    // still paying per row, which is why it read three finds on a three-row delivery.
    //
    // #680 — A DELIVERY WITH ACTIVITY READS ITS `Delivery Log` rows off the ids it carries,
    // here beside its items since #277: an `Order attached` row names an order, which joins
    // the one read of orders below.
    const logged = (delivery.deliveryLog ?? []).length > 0;
    const [items, logEntries] = await Promise.all([
        getItemsByDelivery(delivery.id, { rowIds: delivery.deliveryItems }),
        logged ? getDeliveryLogEntries(delivery.deliveryLog) : [],
    ]);

    // Resolve each delivery item's PO through its PO Item, one level at a time. The
    // packing list's PO and the orders the activity names come in the same read of
    // orders (#277); the packing list's was a read of its own until then.
    const poItems = await getPOItemsByRecordIds(items.map((i) => i.poItem?.[0]).filter(Boolean));
    const poItemById = new Map(poItems.map((pi) => [pi.id, pi]));
    const pos = await getPOsByRecordIds([
        ...new Set([
            ...poItems.flatMap((pi) => pi.po),
            ...(delivery.packingListPO ?? []),
            ...logEntries.flatMap((entry) => entry.po ?? []),
        ]),
    ]);
    const poById = new Map(pos.map((po) => [po.id, po]));
    const packingListPO = (delivery.packingListPO ?? []).map((id) => poById.get(id)).filter(Boolean);

    // #277 — WHAT THE OFFICE IS OFFERED FOR AN ITEM RECORDED WITH NO ORDER: the orders it may
    // be linked to, read only for an Admin on a delivery holding one, so every other page
    // reads what it did. The ship-to labels come from the whole address table, which such a
    // page reads in place of its one address — one operation either way.
    //
    // #694 — A GC-FURNISHED DELIVERY HOLDS NONE THAT WAITS: no order stands behind what the GC
    // furnished, so it draws no line for the office and offers no link.
    const fromGc = isGcFurnished(delivery);
    const withoutOrder = itemsWithoutOrder(items, delivery);
    const offersLink = user.isAdmin && withoutOrder.length > 0;

    // #679 — THE ORDERS THIS DELIVERY FILLS THAT SHIP ELSEWHERE, off the orders just read and the
    // delivery's own address: a packing list's PO, a recorder's choice or the office's link may
    // each name one. Read, never stored, so a corrected address (#680) or a new link moves it.
    const elsewhere = deliveredElsewhere(
        items.map((item) => {
            const poItem = item.poItem?.[0] ? poItemById.get(item.poItem[0]) : null;
            const po = poItem?.po?.[0] ? poById.get(poItem.po[0]) : null;
            return { poRecordId: po?.id ?? null, poId: po?.poId ?? null, addressRecordId: po?.deliveryAddress?.[0] ?? null };
        }),
        delivery.deliveryAddress?.[0] ?? null
    );

    // #387 — THE ADDRESS JOINS THE BATCH AND COSTS ONE OPERATION, not none: the
    // field is a link, so it arrives as a record id and the `Addresses` row still
    // has to be read for its label — the same measurement #314 made for a
    // discipline and #386 for an order's.
    //
    // #680 — A CORRECTED DELIVERY READS ITS ACTIVITY AND PAYS ONE OPERATION MORE. Its
    // `Delivery Log` rows are read off the ids the delivery carries, and the labels of
    // the addresses they name and the people who made them come in the reads this
    // page makes anyway: the address table whole in place of its one row, and the
    // people in one batch in place of the recorder alone. A delivery with no activity
    // reads what it did, less the packing list's own read of its PO (#277, above).
    //
    // #679 — A DELIVERY STANDING ELSEWHERE NAMES WHERE ITS ORDER SHIPS, so it reads the address
    // table whole in place of its one row too: one operation either way.
    // #699 — the GC that furnished it, read where a vendor's delivery reads its vendor.
    const [job, vendor, gc, addressRows] = await Promise.all([
        delivery.job?.[0] ? getJobByRecordId(delivery.job[0]) : null,
        delivery.vendor?.[0] ? getVendorByRecordId(delivery.vendor[0]) : null,
        fromGc ? getGcsByRecordIds([deliveryGc(delivery)]).then((gcs) => gcs[0] ?? null) : null,
        logged || offersLink || elsewhere.length > 0
            ? getAllAddresses()
            : delivery.deliveryAddress?.[0]
              ? getAddressByRecordId(delivery.deliveryAddress[0]).then((address) => (address ? [address] : []))
              : [],
    ]);
    const linkChoices = offersLink ? await readLinkChoices({ job, delivery, items: withoutOrder }) : new Map();
    const addressLabelById = new Map(addressRows.map((address) => [address.id, address.addressLabel]));
    const deliveryAddress = delivery.deliveryAddress?.[0]
        ? { addressLabel: addressLabelById.get(delivery.deliveryAddress[0]) }
        : null;
    const peopleIds = [...new Set([delivery.recordedBy?.[0], ...logEntries.flatMap((entry) => entry.recordedBy)].filter(Boolean))];
    const people =
        peopleIds.length === 0 ? [] : peopleIds.length === 1 ? [await getUserByRecordId(peopleIds[0])].filter(Boolean) : await getUsersByRecordIds(peopleIds);
    const personById = new Map(people.map((person) => [person.id, person]));
    const recorder = delivery.recordedBy?.[0] ? personById.get(delivery.recordedBy[0]) ?? null : null;
    const activity = deliveryActivity(logEntries, addressLabelById, {
        poIdById: new Map(pos.map((po) => [po.id, po.poId])),
        materialLabelById: new Map(items.map((item) => [(item.material ?? [])[0], itemLabel(item)])),
    });

    const rows = items.map((item) => {
        const poItem = item.poItem?.[0] ? poItemById.get(item.poItem[0]) : null;
        const po = poItem?.po?.[0] ? poById.get(poItem.po[0]) : null;
        return {
            id: item.id,
            deliveryItemId: item.deliveryItemId,
            materialRecordId: item.material?.[0] ?? null,
            itemName: item.itemName,
            size: item.size,
            maker: item.maker,
            unit: item.unit,
            qty: item.qty,
            over: item.overDelivered,
            // #238 — the order half of the table's fold key. The printed `poId` is
            // what the cell shows and the record id is what the key is made of, so
            // two orders cannot merge on a label they happen to share.
            poRecordId: po?.id ?? null,
            poId: po?.poId ?? null,
            poItemId: poItem?.poItemId ?? null,
            // #699 — the GC's number the item was recorded with, on a GC-furnished delivery.
            gcMaterialCode: item.gcMaterialCode ?? "",
        };
    });

    // #679 — with the line the form showed before it was saved, in the same words.
    const banners = [
        ...describeDelivery(rows),
        ...describeDeliveredElsewhere(elsewhere, delivery.deliveryAddress?.[0] ?? null, (id) => addressLabelById.get(id)),
    ];

    // #277 — one line per item recorded with no order, naming the item once the delivery holds
    // more than one (`describeDelivery`'s rule), and the office's link beneath it.
    const severalItems = groupRowsByItem(rows).length > 1;
    const noOrderItems = withoutOrder.map((item) => {
        const label = itemLabel(item);
        const choice = linkChoices.get(item.id) ?? null;
        return {
            id: item.id,
            banner: NO_ORDER_COPY.banner({
                qty: item.qty,
                unit: item.unit,
                label: severalItems ? label : null,
                addressLabel: deliveryAddress?.addressLabel,
                canLink: user.isAdmin,
            }),
            link:
                choice && choice.options.length > 0
                    ? {
                          context: LINK_COPY.context(delivery.deliveryId, label, item.qty, item.unit),
                          heading: LINK_COPY.heading(job?.jobCode ?? "", label),
                          options: choice.options.map((option) => ({
                              value: option.poRecordId,
                              label: option.poId,
                              note: LINK_COPY.optionNote({
                                  vendorName: option.vendorName,
                                  addressLabel: addressLabelById.get(option.addressRecordId) ?? null,
                                  undelivered: option.undelivered,
                                  unit: item.unit,
                              }),
                          })),
                      }
                    : null,
            // No order on the job holds it at all — the design's first sentence, which is false
            // where another vendor's order does.
            none: choice && choice.options.length === 0 && !choice.ordered ? LINK_COPY.none(job?.jobCode ?? "", label) : null,
        };
    });

    // Issue #167 — the overage-request affordance, one entry per over-delivered row.
    // Costs no query on an ordinary delivery: getOverageContext returns immediately
    // when no row is flagged and none carries a request already. Job-scoped
    // rather than office-gated, per the issue — raising the request is site work,
    // which narrows what #166 withheld on the deliveries LIST. See
    // createOverageDraftAction on what that reveals and what it does not.
    const overageByRow = await getOverageContext(items, {
        // #217 — a map, because getOverageContext now takes rows spanning deliveries
        // so the strip above /prs can walk them all at once. One entry here.
        deliveryIds: new Map([[delivery.id, delivery.deliveryId]]),
    });
    const overages = items
        .filter((item) => overageByRow.has(item.id))
        .map((item) => {
            const context = overageByRow.get(item.id);
            return {
                id: item.id,
                label: itemLabel(item),
                eligible: context.eligibility.eligible,
                // #265 — the marker is the TIE-BREAK now, not an inference: #219's
                // tiers are gone and a request is offered only where the excess is
                // invoiced, so what the `!` reports is that several invoices could have
                // supplied the quotation at the same price. #217 put the lookup in
                // lib/overage.js because the strip renders the same marker.
                tieBreakLabel: tieBreakLabel(context.eligibility),
                // `signersDropped: 0` WAS FORCED HERE AND IS NOT ANY MORE (#217). It
                // made the one message that reports a dropped signer unreachable on
                // the only screen that shows the preview, while getOverageContext paid
                // to compute the count — measured at 14 of the 19 operations that walk
                // cost, for a fact no render could reach. Nothing else about the box
                // changes: the count is 0 on every row of this base today.
                messages: describeOveragePreview(context.eligibility, context.facts),
            };
        });

    const mayDelete = canDeleteDelivery(user, delivery);
    // #309 — the third voice names the vendor as already paid, and it is offered to
    // whoever may delete. It rode on `seesEveryInvoice(user)` while payment was
    // President-or-Admin (#211); with that line reversed the flag would be a gate on
    // payment of payment's own. The reader reaches those invoices anyway — this
    // page's own header records why — so nothing here needs to ask.
    const deleteCopy = mayDelete ? await resolveDeleteCopy(delivery, items) : null;
    const photo = delivery.packingListFile?.[0] ?? null;

    // The headline is what was delivered, in the same shape the list uses — one summary
    // rule, so the row a reader clicked and the page they land on cannot describe
    // the same delivery differently. There is no single figure to show instead:
    // a delivery can hold several items with different units, so the invoice's
    // Invoice Total has no counterpart here.
    const summary = summarizeDelivery(rows);
    const grouped = groupRowsByItem(rows);

    // Issue #238 — the table below reads one row per material AND order, so an
    // delivery split into a within piece and an excess against one order is one row
    // rather than two differing only by a tag. A pure regrouping of the rows above:
    // no query, and nothing here reaches the flag, the banners or `summarizeDelivery`
    // — those judge, and this only reads. The rule is lib/deliveryAllocation.js.
    const tableRows = groupRowsByItemAndOrder(rows);

    return (
        <UndrawnPage measure="delivery">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold">{delivery.deliveryId}</h1>
                <div className="flex items-center gap-4">
                    {/* Editing is open to the same set that may view — Job
                        membership — because what it changes (the received date,
                        the note, the photo) is a correction to the record rather
                        than to what the delivery was allocated against. */}
                    <Link
                        href={`/deliveries/${encodeURIComponent(delivery.deliveryId)}/edit`}
                        className="text-sm underline"
                    >
                        Edit
                    </Link>
                    <Link href="/deliveries" className="text-sm underline">
                        ← All deliveries
                    </Link>
                </div>
            </div>

            <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3">
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Received{summary ? ` — ${summary.itemCount} item${summary.itemCount === 1 ? "" : "s"}` : ""}
                </p>
                <ul className="mt-1 space-y-0.5">
                    {grouped.map((item) => (
                        <li key={item.key} className="flex items-baseline gap-2 text-lg font-semibold">
                            <span className="tabular-nums">{item.qty}</span>
                            <span>{item.unit}</span>
                            <span className="text-base font-normal text-zinc-600">
                                {itemLabel(item)}
                            </span>
                            {item.over && (
                                <span className="whitespace-nowrap rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">
                                    Over-delivered
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            </div>

            {/* Keyed by index: with several items the same branch can fire more
                than once, so `key` is the semantic branch, not a unique id. */}
            {banners.map((b, i) => (
                <p
                    key={`${b.key}-${i}`}
                    className="mt-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
                >
                    {b.text}
                </p>
            ))}

            {/* #277 — AN ITEM RECORDED WITH NO ORDER, where a reader has just read what was
                delivered: the line says where it went into stock, and the office's link sits
                under it. A reader who may not link reads the fact without the instruction. */}
            {noOrderItems.map((item) => (
                <div
                    key={item.id}
                    className="mt-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
                >
                    <p>{item.banner}</p>
                    {item.link && (
                        <div className="mt-2">
                            <LinkOrderDialog
                                deliveryId={delivery.deliveryId}
                                deliveryItemRecordId={item.id}
                                context={item.link.context}
                                heading={item.link.heading}
                                options={item.link.options}
                            />
                        </div>
                    )}
                    {item.none && <p className="mt-1">{item.none}</p>}
                </div>
            ))}

            {/* Issue #167 — the overage request, right under the banner that reports the
                over-delivery, because that is where a reader has just been told
                there is one. An INELIGIBLE row still says why rather than showing
                nothing: "there is no invoice yet" and "the excess spans two
                invoices" are both answers, and a missing button is not. */}
            {overages.map((overage) => (
                <div
                    key={overage.id}
                    className="mt-2 rounded border border-zinc-200 px-3 py-2 text-sm"
                >
                    <p className="font-medium">Overage — {overage.label}</p>
                    {/* #217 — a message that names a request arrives in parts so the
                        id can be a link: copy stays a pure module with no JSX in it,
                        and this is the one site that can render one. Everything else
                        is the flattened sentence, which is also what the Server
                        Action returns as its refusal. */}
                    {overage.messages.map((message, i) => (
                        <p key={i} className="mt-1 text-zinc-600">
                            {message.prId ? (
                                <>
                                    {message.prefix}
                                    <Link
                                        href={`/prs/${encodeURIComponent(message.prId)}`}
                                        className="underline"
                                    >
                                        {message.prId}
                                    </Link>
                                    {message.suffix}
                                </>
                            ) : (
                                message.text
                            )}
                        </p>
                    ))}
                    {overage.eligible && (
                        <div className="mt-2">
                            <OverageButton
                                deliveryItemId={overage.id}
                                messages={overage.messages.map((m) => m.text)}
                                tieBreakLabel={overage.tieBreakLabel}
                            />
                        </div>
                    )}
                </div>
            ))}

            <div className="mt-4 space-y-1 text-sm">
                <p>
                    <span className="text-zinc-500">Job:</span>{" "}
                    {job ? `${job.jobCode} — ${job.jobName}` : "—"}
                </p>
                {/* #694 — where no vendor delivered, the GC did: its name stands where the
                    vendor's would, gray, as the list's `Vendor` column says it (#699). */}
                <p>
                    <span className="text-zinc-500">Vendor:</span>{" "}
                    {fromGc ? <span className="text-zinc-500">{gc?.gcName || GC_FURNISHED_COPY.mark}</span> : vendor?.vendorName ?? "—"}
                </p>
                <p>
                    <span className="text-zinc-500">Received Date:</span>{" "}
                    {delivery.receivedDate || "—"}
                </p>
                {/* #387 — WHERE IT ARRIVED, WHICH IS NOT WHERE IT WAS ORDERED TO.
                    The order's own address is on `/pos/[poId]` and says where the
                    material was meant to go; this says where it turned up, and the
                    two are allowed to differ. It is the address LABEL, which is what
                    `/prs/[prId]` and `/pos/[poId]` both render for the same link —
                    the street belongs to the purchase order document, where a vendor
                    reads it. Every delivery holds one since #675, so the em dash is
                    for a row emptied by hand. It is corrected on the edit page (#680),
                    and the activity below says who moved it from where. */}
                <p>
                    <span className="text-zinc-500">{ADDRESS_CHOICE_COPY.label}:</span>{" "}
                    {deliveryAddress?.addressLabel || "—"}
                </p>
                {/* #694 — not on a GC-furnished delivery, which no order stands behind. */}
                {!fromGc && (
                    <p>
                        <span className="text-zinc-500">PO on packing list:</span>{" "}
                        {packingListPO?.[0] ? (
                            <Link
                                href={`/pos/${encodeURIComponent(packingListPO[0].poId)}`}
                                className="underline"
                            >
                                {packingListPO[0].poId}
                            </Link>
                        ) : (
                            "none"
                        )}
                    </p>
                )}
                {/* #210's `Invoices:` line stood here — the invoices paired with this
                    delivery, with `attach one from Edit` when there were none — and went
                    with the pairing (#640). Which invoices charge what this delivery
                    brought is the ordered items' fact: each row below names its order,
                    and the order's own page lists the invoices charging it and the
                    deliveries filling it (#233). */}
                <p>
                    <span className="text-zinc-500">Recorded by:</span> {userName(recorder) || "—"}{" "}
                    {delivery.createdAt && (
                        <span className="text-zinc-500">
                            on <Instant at={delivery.createdAt} />
                        </span>
                    )}
                </p>
                {/* #700 — A DELIVERY RECORDED WITHOUT A PHOTO SAYS `none`, as the line above it
                    says of a packing list naming no PO: a fact of the record, and not the amber
                    sentence telling the reader to reload that stood here while a photo was
                    required and its absence could only mean one still on its way. A photo is on the record from its create — its attachment
                    id is what #140's clean-up polls by — so only seeded deliveries met that
                    sentence. One is attached on Edit. */}
                <p>
                    <span className="text-zinc-500">Packing list:</span>{" "}
                    {photo ? (
                        <FileViewer
                            axis={FILE_AXIS.delivery}
                            documentId={delivery.deliveryId}
                            filename={photo.filename}
                            contentType={photo.type}
                        >
                            {photo.filename || "Open"}
                        </FileViewer>
                    ) : (
                        "none"
                    )}
                </p>
                {delivery.notes && (
                    <p>
                        <span className="text-zinc-500">Notes:</span> {delivery.notes}
                    </p>
                )}
            </div>

            <div className="mt-8">
                <h2 className="text-lg font-semibold">Recorded against</h2>
                <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[32rem] table-fixed text-sm">
                        <colgroup>
                            <col style={{ width: "13rem" }} />
                            <col style={{ width: "11rem" }} />
                            <col style={{ width: "8rem" }} />
                        </colgroup>
                        <thead>
                            <tr className="border-b border-zinc-200 text-left">
                                <th className="py-2 font-medium">Item</th>
                                <th className="py-2 font-medium">Order</th>
                                <th className="py-2 text-right font-medium">Qty</th>
                            </tr>
                        </thead>
                        <tbody>
                            {/* ONE ROW PER MATERIAL AND ORDER (#238). A stored row is
                                one allocated slice, so a delivery that filled an order
                                and then exceeded it is two of them — the same name, the
                                same order, differing only in a tag and a quantity. What
                                is real there is the split, not two deliveries, and this
                                table is where a reader meets the delivery first.

                                THE `Over-delivered` TAG WENT WITH THE FOLD rather than
                                moving onto the folded row: that row holds the within
                                piece and the excess together, so a tag on it would say
                                the whole quantity was excess. The figure beside the
                                total says which part, which the tag could not, and the
                                word itself is still on this page twice — the headline
                                item above and the banner that reports the excess in a
                                sentence naming the order.

                                Nothing below this fold judges. `Over Delivered` is
                                stored per row, the banners read the raw rows, and
                                `summarizeDelivery` — shared with `/deliveries` and the
                                strip on `/invoices` — reads them too, so no screen can
                                describe this delivery differently because its table
                                regrouped. */}
                            {tableRows.map((row) => (
                                <tr
                                    key={row.key}
                                    className="border-b border-zinc-100 last:border-0"
                                >
                                    <td className="py-2">
                                        {itemLabel(row)}
                                        {/* #699 — the GC's number the item was recorded with, under it. */}
                                        {row.gcMaterialCode ? (
                                            <span className="block text-xs text-zinc-500">{GC_MATERIAL_CODE_COPY.mark(row.gcMaterialCode)}</span>
                                        ) : null}
                                    </td>
                                    {/* A `not against any order` cell stood in the
                                        else branch here and #278 removed it, for a row
                                        whose `PO Item` somebody had emptied in Airtable.
                                        #277 made the state the app's own — an item
                                        recorded with no order — and the cell says the
                                        design's `No order`, which a hand-emptied row
                                        now reads as too. */}
                                    <td className="py-2">
                                        {row.poId ? (
                                            <Link
                                                href={`/pos/${encodeURIComponent(row.poId)}`}
                                                className="underline"
                                            >
                                                {row.poId}
                                            </Link>
                                        ) : (
                                            NO_ORDER_COPY.orderCell
                                        )}
                                    </td>
                                    {/* COLOR ON THE EXCESS ALONE, which is #241's rule
                                        at its other half. There an entry was wholly an
                                        exception, so its name took the tone; here the
                                        row is partly one, and coloring the total would
                                        say the 10 delivered inside the order is a
                                        problem too. Amber rather than the red
                                        `/pos/[poId]` gives the same word — see the
                                        notes for why the two differ. */}
                                    <td className="py-2 text-right tabular-nums">
                                        {row.qty}
                                        {row.unit ? ` ${row.unit}` : ""}
                                        {row.overQty > 0 && (
                                            <span className="ml-1 whitespace-nowrap text-amber-700">
                                                {ALLOCATION_COPY.table.overPortion(row.overQty).text}
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {/* `these lines` stood here until #219 and was the rule #227 swept
                    for, surviving because that check reads *_COPY constants and this
                    is rendered text. Since #280 `line` names no row of any table, and
                    #303's rule is what keeps it off an item row. */}
                {/* #277 — the first sentence is about rows the app allocated, so a delivery
                    recorded wholly with no order leaves it out. #679 — it said `oldest order
                    first` alone, which a delivery skipping an older order shipped elsewhere made
                    false. */}
                {/* #694 — a GC-furnished delivery's rows were allocated by nothing, and it has no
                    vendor or PO to edit. */}
                <p className="mt-2 text-xs text-zinc-500">
                    {!fromGc &&
                        withoutOrder.length < items.length &&
                        "The app allocated these rows — to the order named, or else oldest order first among those shipping to this address, skipping ones already fully delivered. "}
                    {fromGc
                        ? "The item and the quantity cannot be edited; correcting one means deleting this delivery and entering it again."
                        : "The item, the quantity, the vendor and the PO cannot be edited; correcting one means deleting this delivery and entering it again."}
                </p>
            </div>

            {/* #680 — WHAT HAS HAPPENED TO IT SINCE IT WAS RECORDED, newest first: its
                `Delivery Log` rows, which today are address corrections. Absent on a
                delivery never corrected — the recording itself is the `Recorded by` line
                above, and a heading over nothing would say it twice. */}
            {activity.length > 0 && (
                <div className="mt-8">
                    <h2 className="text-lg font-semibold">{DELIVERY_ACTIVITY_COPY.heading}</h2>
                    <ul className="mt-2 space-y-1 text-sm">
                        {activity.map((row) => (
                            <li key={row.key}>
                                {row.text}
                                <span className="text-zinc-500">
                                    {" "}
                                    {DELIVERY_ACTIVITY_COPY.by(userName(personById.get(row.by)) || "—")}
                                    {row.at ? (
                                        <>
                                            {" · "}
                                            <Instant at={row.at} />
                                        </>
                                    ) : null}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {mayDelete && (
                <div className="mt-8 border-t border-zinc-200 pt-6">
                    <DeleteDeliveryButton
                        deliveryId={delivery.deliveryId}
                        title={deleteCopy.title}
                        body={deleteCopy.body}
                    />
                </div>
            )}
        </UndrawnPage>
    );
}
