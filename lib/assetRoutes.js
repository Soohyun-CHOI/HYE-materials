// Every address on the assets axis (#348), and the canonical form of the id two of
// them carry.
//
// WHY ONE MODULE HOLDS ALL OF THEM. This issue moved three routes, and the only
// reason that was cheap is that nothing had printed one yet. From Phase 2 onward a
// moved address means reprinting every label already glued to an asset, so the thing
// worth building on the way past is the property that made this move cheap: every
// address the axis has is in one file, and the next move is one edit rather than a
// grep. Before this, `/tools/${id}` was written into four screens and a check.
//
// THE PRINTED PATH AND THE SCREEN PATH ARE TWO THINGS, WHICH IS THE WHOLE POINT OF
// `/l/`. A QR carries the whole address, host included, and the symbol steps up a
// version as that string grows — thinner modules on a sticker of the same size,
// read through oil and wear in a gloved hand. So the label gets a path chosen for
// its length and the screen gets one chosen for its shape, and `/l/` redirects to
// the screen rather than rendering it, because one page must have one address.
// docs/notes/tools.md carries the character counts and the version arithmetic.
//
// AND THE PRINTED CODE IS A THIRD THING, WHICH IS WHAT #411 ADDED. The segment that
// path carries is no longer an `Asset ID`: `HYE-AST-` is on every asset and
// distinguishes none of them, so the label drops it and this module puts it back.
// `labelCodeFor` and `assetIdFromLabelCode` are the two halves, and they are NOT
// folded into `canonicalAssetId` — see that function for why.
//
// PURE AND OFFLINE-SAFE. It imports `./typedText.js` and `./idSequence.js` with
// the extension spelled out, which is lib/materialPriceView.js's precedent (#19):
// the offline tier runs under plain `node` with no loader. Neither reaches
// lib/airtable/ and `idSequence.js` imports nothing at all, so a category's list (#443)
// — a `"use client"` file — can still import this.
//
// THE REGISTRATION HAS NO ADDRESS SINCE #456. It was `/tools/new`, and a tool's page
// and the offer a registration that fell short makes opened it with a tool's name and a
// count in its query (#449, #451). It is a dialog over the page that opens it now, and
// each opener hands it what the address carried; nothing printed or linked ever held
// that address, so it went with no redirect, and `/tools/new` reached the tool page's
// not-found like any id no tool carried. Nothing answers under `/tools` since #513.
//
// AND THE LABELS HAVE NONE SINCE #457. They were `/tool-items/labels`, which named the
// assets it printed in its own `id`, and a tool's page and an asset's opened it.
// They are a dialog over those two pages now: a category's page opens it on what its list
// has selected — the same `id`, on that page's own address (`assetCategoryPath`) — and an
// asset's on its one label. No label carries that address, since a label carries `/l/`,
// and nothing was deployed, so it went with no redirect too; `/tool-items/labels`
// reached the tool item page's not-found, the segment taking `labels` for an id, and
// nothing answers under `/tool-items` since #513.

import { ID_KINDS, idPattern } from "./idSequence.js";
import { normalizeItemText } from "./typedText.js";

/** The category list. */
export const ASSET_CATEGORIES_PATH = "/asset-categories";

/**
 * The catalog the office keeps (#527): every row of `Asset Categories`, Admin-only. Its own first
 * segment rather than a level under the category list, whose next segment is a category's record
 * id, and `catalog` is the code's word for the table (`lib/assetCategory.js`), where the list's
 * segment is the table's own name.
 */
export const ASSET_CATALOG_PATH = "/asset-catalog";

// `LABELS_PATH` WAS HERE (#353) AND WENT WITH ITS SCREEN (#457). It was
// `/tool-items/labels`, static beside `[toolItemId]` because a `Tool Item ID` can never
// equal `labels`; the labels are a dialog over the two pages that open them now.

/**
 * The route templates of the axis's screens, which is what `app/(assets)/` must hold.
 * The address a label prints is `LABEL_ROUTE`, outside that directory since #478.
 *
 * DECLARED SO A MOVE CANNOT BE HALF DONE. `offline/asset-routes.mjs` compares this
 * list against the routes derived from the page files under `app/(assets)/`, both
 * directions — a page added without a builder here, or a builder pointing at a
 * route the app does not serve, fails. That is the failure this issue would have
 * shipped without it: a `<Link>` to an address nothing answers renders fine and is
 * a 404 only when somebody clicks it.
 */
export const ASSET_ROUTES = [
    ASSET_CATEGORIES_PATH,
    "/asset-categories/[categoryRecordId]",
    "/assets/[assetId]",
    ASSET_CATALOG_PATH,
];

/**
 * The address a label prints, which draws nothing and leaves for an asset's own.
 *
 * NOT ONE OF `ASSET_ROUTES` SINCE #478, because that list is what `app/(assets)/` holds
 * and this page left it: the assets layout drew the rail and its account and loaded the
 * design's faces, and a redirect has no use for any of that — which the root layout draws
 * above every page since #258, and a redirect sends none of. The address did not move —
 * a route group is a directory and not a segment — and `offline/asset-routes.mjs` holds
 * the page to this template and to having no layout but the root's above it.
 *
 * NAMED FOR WHAT IT HOLDS AND NOT FOR A FIELD (#411). The segment was `[assetId]`
 * while it carried one; it carries the printed code now, and a segment named after a
 * field the base does not have is the failure docs/notes/naming.md opens by describing —
 * somebody reads it, searches the base, and finds nothing. `[categoryRecordId]` cost one word
 * for the same reason.
 */
export const LABEL_ROUTE = "/l/[labelCode]";

/**
 * The uppercase alias of the printed path, and the rewrite that makes it resolve.
 *
 * THE LABEL PRINTS THE WHOLE URL IN UPPERCASE, and that is worth the alias. A QR
 * code's alphanumeric mode holds 45 characters — digits, A-Z and a few marks — and
 * packs them far tighter than byte mode; `HTTPS://HYEUSA.COM/L/260909-004` is
 * entirely inside that set while the lowercase form is not. The scheme and the host
 * are case-insensitive per RFC 3986, so uppercasing them changes nothing; the PATH
 * is not, which is why this exists.
 *
 * SHORTENING THE SEGMENT DID NOT MAKE THE ALIAS REDUNDANT (#411), which was worth
 * measuring rather than assuming: the 31-character lowercase form still segments
 * into `Byte + Alphanumeric` and still costs a version. The capitals are what buy
 * the mode, at any length.
 *
 * A REWRITE RATHER THAN A SECOND ROUTE, and rather than a redirect. Two directories
 * differing only in case cannot coexist — measured on this machine, `mkdir T`
 * beside `t` was refused with `File exists` — and even where they could, two pages
 * for one entry point would be two briefs and two entry points for one act. A
 * REDIRECT would cost a second hop, which is the one thing `/l/` may not do. A
 * rewrite runs the same page under the other spelling and leaves the hop count at
 * one.
 *
 * The two halves are here rather than in `next.config.mjs` so a check can compare
 * that file against them; the config carries the literals and this is what says
 * what they must be.
 */
export const LABEL_REWRITE = {
    source: "/L/:labelCode",
    destination: "/l/:labelCode",
};

/**
 * The canonical spelling of a printed `Asset ID`.
 *
 * UPPERCASE IS A FACT ABOUT THE FAMILY RATHER THAN A GUESS. Every `Asset ID` is
 * `HYE-AST-YYMMDD-###`, minted by `lib/idSequence.js:formatSequentialId` from an
 * uppercase prefix and digits, so a minted id already equals its own uppercase —
 * `offline/asset-routes.mjs` asserts exactly that against the generator, so this
 * cannot drift away from what the base holds.
 *
 * WHY `/l/` NORMALIZES AT ALL, given that the asset's own page already does. It
 * is what keeps the printed entry point at ONE redirect. A label is read by a
 * camera and, when the symbol is scratched, by a person typing; the typed spelling
 * can be any case, and handing the destination a non-canonical id would make it
 * redirect a second time. This and the destination's own lookup are two LAYERS
 * rather than two rules: this one is a cheap string transform, the destination
 * compares against the stored value and stays the authority on what exists.
 *
 * IT DOES NOT PUT THE FAMILY TOKEN BACK, AND #411 KEPT THE TWO APART DELIBERATELY.
 * Two reasons, and the second is the one that would have shipped a defect. The
 * assertion this function carries is an IDENTITY — a minted id equals its own
 * canonical form — and a function that also prepends `HYE-AST-` cannot make it. And
 * its second caller is `readAssetIds`, through which a category's own list, a
 * registration's account and the labels' read read the ids they are handed (#443,
 * #449, #457) — `/tool-items/labels` read its address that way until #457: those are
 * whole `Asset ID`s, written by a registration's landing or a category's page, so
 * folding the token in would prefix them twice.
 */
export function canonicalAssetId(raw) {
    return normalizeItemText(raw).toUpperCase();
}

/**
 * Everything an `Asset ID` has in common with every other one.
 *
 * Read off the generator rather than spelled again, so the family's token and the
 * printed code cannot drift apart: `dailyIdPrefix` joins the token to the stamp
 * with this same separator, which is what makes the tail a clean slice.
 */
const ASSET_TOKEN = `${ID_KINDS.ASSET.token}-`;

/**
 * What a label PRINTS and what its QR's path carries — the id less its token (#411).
 *
 * ONE STRING FOR BOTH, BECAUSE THE FALLBACK IS A PERSON READING ONE AND TYPING THE
 * OTHER. The readable code under the symbol exists for a sticker that has been
 * scratched or painted over, and what that person does with it is type it into the
 * address. Printing one form and routing another would break that path at the only
 * point it is used.
 *
 * `HYE-AST-` IS EIGHT CHARACTERS THAT DISTINGUISH NOTHING. Every asset carries
 * it, so it confirms nothing when a person holds a sticker against this app's
 * screen and it buys nothing in the symbol. Dropping it — `HYE-TL-` then, seven
 * characters — took the encoded address from 38 characters to 31 against a version-2
 * capacity of 38 (#411); with today's token it would be 39. See
 * `lib/assetLabelQR.js:QR_VERSION` for what that headroom is now for.
 *
 * IT THROWS ON A STRING THAT IS NOT ONE, rather than passing it through. The input
 * is always a stored `Asset ID` — both callers read it off a record — so this is
 * a tripwire on an invariant rather than a reachable branch, and the alternative is
 * worse than a throw: a pass-through prints a sticker whose QR resolves to nothing,
 * which is the one failure a printed id family exists to prevent.
 */
export function labelCodeFor(assetId) {
    const canonical = canonicalAssetId(assetId);
    if (!canonical.startsWith(ASSET_TOKEN)) {
        throw new Error(
            `assetRoutes: a label code comes from an Asset ID, and ${canonical} does not open with ${ASSET_TOKEN}`
        );
    }
    return canonical.slice(ASSET_TOKEN.length);
}

/**
 * How the labels' dialog names an id it found on no asset (#457): the code a label
 * would print for it when it is shaped like an `Asset ID`, and the string as named
 * when it is not.
 *
 * NOT `labelCodeFor`, WHICH THROWS ON THE SECOND. That throw is a tripwire for a stored
 * id, and these are not stored: they are whatever an address carried — a category's page
 * reads its selection off its own address and does not ask the base about it (#443) —
 * so a hand-typed `foo` reaches here, and the dialog says it was not found rather than
 * taking the page down. 1e names them by their codes, `260909-098`, which is what a
 * shaped one becomes; the slice is the one `labelCodeFor` makes.
 */
export function namedCode(assetId) {
    const canonical = canonicalAssetId(assetId);
    return canonical.startsWith(ASSET_TOKEN) ? labelCodeFor(canonical) : canonical;
}

/**
 * The inverse, which is what `/l/` does on the way in (#411).
 *
 * IT CANONICALIZES AS IT REATTACHES, so the destination is handed a spelling the
 * base already holds and the asset's own page has nothing to redirect. That is
 * #348's one-hop rule unchanged; what moved is that the transform now changes the
 * string's KIND as well as its case.
 *
 * A WHOLE `Asset ID` ARRIVING HERE IS NOT ACCEPTED, and the reason is that no
 * artifact carries one. Nothing in this app links to `/l/`, every symbol is built
 * at render time, and no label has been printed — so the old form exists nowhere a
 * scanner or a reader could have picked it up, and a branch admitting it would have
 * no caller at all. #340 refused a comparison on exactly that ground and #352
 * deleted an endpoint for it. Typing one reaches `Item not found`, which is what
 * the asset's page says of any code it does not hold.
 */
export function assetIdFromLabelCode(raw) {
    return `${ASSET_TOKEN}${canonicalAssetId(raw)}`;
}

/** A whole `Asset ID` and nothing round it, its widths the family's own (`idPattern`). */
const WHOLE_ASSET_ID = new RegExp(`^${idPattern(ID_KINDS.ASSET).source}$`);

/**
 * The `Asset ID` a search names, or null when it names none (#541): the id whole, or the code
 * its label prints, in any case and with the spaces round it as typed — `canonicalAssetId`'s
 * reading, which every id a person types on this axis gets.
 *
 * NOTHING SHORTER IS AN ID. A day's six figures, a sequence alone and a day with part of a
 * sequence each stand in many ids — `430` is on every day that reached it — so the list
 * searches the names for them, as it did before this. The sequence is three figures or more,
 * since a day's thousandth asset is `-1000` (`ID_KINDS.ASSET`).
 */
export function searchedAssetId(raw) {
    const canonical = canonicalAssetId(raw);
    if (WHOLE_ASSET_ID.test(canonical)) return canonical;
    const fromCode = assetIdFromLabelCode(canonical);
    return WHOLE_ASSET_ID.test(fromCode) ? fromCode : null;
}

/**
 * Where one category's screen is, which page of its assets, which of them are selected
 * for a label run, and — on the address a registration lands on — its account (#449).
 *
 * The first page carries no parameter — an address a reader copies should be the
 * plain one — and `offline/url-parameters.mjs` holds `page` in its inventory.
 * Moved here from `lib/toolListView.js` in #348, which is where the paging rule
 * still lives; this is only the address it lands on.
 *
 * THE SELECTION RIDES HERE AS `id` (#443), which was the label screen's own parameter
 * until #457 took that screen into a dialog. It is the printed ids of the assets
 * the list has selected, in the list's own order (`lib/assetListView.js` keeps it so),
 * and the print control opens the labels' dialog on them unchanged, so the dialog
 * needs no second way of naming a run. It is carried on every page of the list, which
 * is what lets a selection outlive a page turn and a copied link name a run; an empty
 * one carries nothing. `readAssetIds` is the other half.
 *
 * THE FOURTH ARGUMENT IS A REGISTRATION'S ACCOUNT, AND ONLY A REGISTRATION PASSES IT
 * (#449). `unwritten` is how many it was asked for and did not write, and `unlogged`
 * names the assets it wrote whose first log row it could not — the things its
 * landing does not otherwise show, the way `/invoices/[invoiceId]?paired=` says how a
 * pairing was reached. `asked` rides with `unwritten` and only with it (#455): the
 * fork's `3 of 5 tools added` needs how many were asked for, and a registration that
 * wrote everything has no fork to say it. They are written here rather than beside the
 * call because this is the scope that names the route, which is how
 * `offline/url-parameters.mjs` places a key. The list's own writes pass three
 * arguments, so a press of a box or a step to another page writes the selection
 * alone: the account lives on the address a registration lands on and is left behind
 * by the reader's first move, while what is already drawn stays until the next render.
 * None unwritten and none unlogged carry nothing, so a registration that wrote
 * everything lands on the plain selection. `lib/assetRegistration.js:readRegistrationAccount`
 * is the other half.
 *
 * THE JOB THE LIST STANDS ON RIDES IN THE SAME ARGUMENT AS `job` (#509, #520), a Job
 * record id — the document lists' name and value for the same narrowing. The list's own
 * writes pass it, so a box, a step and the sort keep it — and the job's choice did, a level of
 * the breadcrumb until #710 — as an item's way back to it does, and a registration's landing
 * passes the job it wrote to, where what it wrote is drawn; it passed none until #520, when
 * a list with no job stood on all of the reader's jobs at once. **Since #548 it may be
 * `ALL_JOBS`**, a list on all jobs, which the same writes keep.
 *
 * THE ORDER THE LIST IS SORTED IN RIDES AS `sort` (#540), and only an order that is not the list's
 * start (`LIST_SORTS.items`): a step, a box and the job's choice keep it, and a registration's
 * landing passes none, so it lands where a kind's page starts, newest first.
 *
 * `URLSearchParams` BUILDS THE QUERY rather than a template, because several keys, two
 * of them repeated, is what it is for — and `offline/url-parameters.mjs` reads its
 * `set` and `append` calls as the writes they are.
 */
export function assetCategoryPath(categoryRecordId, page = 1, selected = [], { job = null, sort = null, asked = 0, unwritten = 0, unlogged = [] } = {}) {
    const base = `${ASSET_CATEGORIES_PATH}/${encodeURIComponent(categoryRecordId)}`;
    const query = new URLSearchParams();
    if (job) query.set("job", job);
    if (sort && sort !== LIST_SORTS.items.start) query.set(ASSET_LIST_PARAMS.sort, sort);
    if (page > 1) query.set("page", String(page));
    for (const assetId of selected) query.append("id", assetId);
    if (unwritten > 0) {
        query.set("asked", String(asked));
        query.set("unwritten", String(unwritten));
    }
    for (const assetId of unlogged) query.append("unlogged", assetId);
    const search = query.toString();
    return search ? `${base}?${search}` : base;
}

/**
 * The names the category list's band rides in the address under (#520): the search as `q`,
 * the name `/prices` and the document lists give a typed query, and each facet by the word
 * its chip says — `type` and `category`, each repeated for as many values as it holds. Keyed by
 * what each holds, as `lib/assetListView.js:ASSET_LIST_FACETS` names a facet. `class` rode
 * here from #520 until #552, and an address still carrying it is read past and written without it.
 */
export const ASSET_LIST_PARAMS = Object.freeze({ q: "q", level1: "type", level2: "category", sort: "sort" });

/**
 * What `sort` says (#540): the three orders the axis's lists offer — by name, by most recent
 * change, and by the id an item's label prints.
 */
export const ASSET_SORT = Object.freeze({ NAME: "name", UPDATED: "updated", ITEM_ID: "id" });

/**
 * Which orders each list offers, in its control's order, and the one it starts on (#540): the
 * category list and the catalog — `kinds`, a row each kind — by name or by most recent change,
 * starting by name; a kind's page — `items`, a row each item — by printed id or by most recent
 * change, starting by the change, which is the newest first a kind's page has started on since
 * #463 and where a registration lands. An address carries `sort` only for an order that is not
 * its list's start, so a list opened afresh — the rail, a row's way into a kind, a landing —
 * starts on it.
 */
export const LIST_SORTS = Object.freeze({
    kinds: Object.freeze({ options: Object.freeze([ASSET_SORT.NAME, ASSET_SORT.UPDATED]), start: ASSET_SORT.NAME }),
    items: Object.freeze({ options: Object.freeze([ASSET_SORT.ITEM_ID, ASSET_SORT.UPDATED]), start: ASSET_SORT.UPDATED }),
});

/**
 * The order an address asks a list for (#540): `raw` is `sort` as a reader hands it — a string,
 * Next's array for a repeated key, or nothing — and `list` one of `LIST_SORTS`. A request rather
 * than a promise, as `?page=` is: a value the list does not offer, the first of several, and none
 * are answered with its start.
 */
export function readSort(raw, list) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    return list.options.includes(value) ? value : list.start;
}

/**
 * What `job` says when a list stands on all jobs at once (#548) — every job the reader may
 * choose between, which is every job for every reader since #593.
 *
 * WRITTEN, BECAUSE NO `job` ALREADY SAYS SOMETHING ELSE. The document lists encode no "all":
 * there a bare address is the whole list (`lib/listFilters.js:parseFilters`). Here a bare
 * address stands on the first of the reader's own jobs (#520), so the whole of them needs a
 * value of its own — and on all of them only for a reader assigned to none (#593) and for the
 * office (#656). No record id is `all`, so it cannot name a job, and an address naming one
 * job, as every address did before this, still stands on that job.
 *
 * THE BAND'S `Job` CHIP RIDES BESIDE IT AS MORE `job` VALUES, each a Job record id — the
 * document lists' name and value for the same narrowing, and the word the chip says, which is
 * how the band names its parameters (`ASSET_LIST_PARAMS`). They are written only beside this
 * value, since a list on one job draws no chip. `lib/assetListView.js:assetListScope` reads
 * whether the address holds it, and the list the chip's values.
 */
export const ALL_JOBS = "all";

/**
 * Where page `page` of the category list is (#463), 1-based: `/asset-categories` itself for the
 * first, so the rail's link is the first page of the list where a reader starts and nothing else spells it.
 * `job` is the job it stands on (#509, #520), or `ALL_JOBS` (#548), as on `assetCategoryPath`;
 * the pager's steps, a category's breadcrumb, an asset's (#581) and the job's choice carry it, and
 * the rail does not.
 *
 * `filters` IS WHAT THE BAND HOLDS (#520), as `filterAssetCategoryRows` hands it back: the search
 * and each facet's values, written after the job and before the page in that order, nothing
 * for what holds nothing — and since #540 the order the list is sorted in, `sort`, written only
 * when it is not the list's start (`LIST_SORTS.kinds`). The list writes it on every change, and the job's choice carries it
 * to the job chosen; a row's way into a category does not, since the band is the list's.
 * **The `Job` chip's jobs follow `ALL_JOBS` straight after it (#548)**, and only after it.
 */
export function assetCategoriesPath(page = 1, job = null, filters = {}) {
    const query = new URLSearchParams();
    if (job) query.set("job", job);
    if (job === ALL_JOBS) for (const value of filters.jobs ?? []) query.append("job", value);
    const typed = String(filters.q ?? "").trim();
    if (typed) query.set(ASSET_LIST_PARAMS.q, typed);
    // Each name spelled through the constant, one write each, so `offline/url-parameters.mjs`
    // reads which key this writes rather than a loop's variable.
    for (const value of filters.level1 ?? []) query.append(ASSET_LIST_PARAMS.level1, value);
    for (const value of filters.level2 ?? []) query.append(ASSET_LIST_PARAMS.level2, value);
    if (filters.sort && filters.sort !== LIST_SORTS.kinds.start) query.set(ASSET_LIST_PARAMS.sort, filters.sort);
    if (page > 1) query.set("page", String(page));
    const search = query.toString();
    return search ? `${ASSET_CATEGORIES_PATH}?${search}` : ASSET_CATEGORIES_PATH;
}

/**
 * Where page `page` of the catalog is under what its band holds (#527): the category list's band
 * under the same names — the search, the type and the category, `ASSET_LIST_PARAMS` —
 * and `discontinued`, the literal `1` while the band shows the discontinued rows alone, the
 * document lists' shape for a toggle (`lib/listFilters.js`). No job: the catalog is the company's,
 * whatever job a list stands on. And `sort` as the category list writes it (#540).
 */
export function assetCatalogPath(page = 1, filters = {}) {
    const query = new URLSearchParams();
    const typed = String(filters.q ?? "").trim();
    if (typed) query.set(ASSET_LIST_PARAMS.q, typed);
    for (const value of filters.level1 ?? []) query.append(ASSET_LIST_PARAMS.level1, value);
    for (const value of filters.level2 ?? []) query.append(ASSET_LIST_PARAMS.level2, value);
    if (filters.discontinued === true) query.set("discontinued", "1");
    if (filters.sort && filters.sort !== LIST_SORTS.kinds.start) query.set(ASSET_LIST_PARAMS.sort, filters.sort);
    if (page > 1) query.set("page", String(page));
    const search = query.toString();
    return search ? `${ASSET_CATALOG_PATH}?${search}` : ASSET_CATALOG_PATH;
}

/**
 * The printed ids an address names, canonical, each once, in the address's order.
 *
 * ONE READING FOR THE ONE RUN TWO PLACES NAME (#443, #457). `id` on
 * `/asset-categories/[categoryRecordId]` is what the list has selected, and the labels'
 * dialog reads the assets its run names — the same values for the same act, so both read
 * them through this, the dialog's read on the server as well as the list on the client.
 * `/tool-items/labels` was the first reader, of its own address, until #457. **A
 * registration's `unlogged` is read through it too (#449)**: it names printed ids as
 * well, and one reading means a landing cannot spell one asset two ways.
 *
 * A REPEATED ID IS DROPPED, because in a run it would print one asset twice — two
 * stickers for one drill, the failure the whole id family exists to prevent — and on
 * the list it would count one selection twice. The first occurrence keeps its place,
 * so the order is still the address's, which for a registration's landing is the order
 * the ids were minted in.
 *
 * IT DOES NOT ASK WHETHER A STRING NAMES AN ASSET. That is a read, and the labels'
 * read makes it anyway and names every id it cannot find; a shape test here would be a
 * second and weaker answer to the question that read already answers.
 *
 * It takes what any reader has: a Server Component's `searchParams` value — a string,
 * an array, or nothing — or `URLSearchParams#getAll`'s array, or the array an action
 * is handed.
 */
export function readAssetIds(raw) {
    const values = Array.isArray(raw) ? raw : raw == null ? [] : [raw];
    return [...new Set(values.map((value) => canonicalAssetId(value)).filter(Boolean))];
}

/**
 * Where one asset's screen is — the canonical address, and the only page.
 *
 * `job` IS THE JOB OF THE LIST THE ITEM WAS OPENED FROM (0m.14, #710): a Job record id, or
 * `ALL_JOBS`, as `assetCategoryPath` carries it, and the page's breadcrumb leads back to that list.
 * A kind's row and the list's found item write it, and so does every action on the page that lands
 * back on it, so a check-out leaves the way back where it was; a label's address writes none, and
 * the page then leads back to the item's own job (`lib/assetListView.js:listJobFromAsset`).
 */
export function assetPath(assetId, job = null) {
    const base = `/assets/${encodeURIComponent(assetId)}`;
    if (!job) return base;
    const query = new URLSearchParams();
    query.set("job", job);
    return `${base}?${query}`;
}

/**
 * The list job an item's address or a form on its page names (#710): its one value, or null for
 * none, an empty one or a repeated one. Whether a list may stand there is not this function's to
 * say (`lib/assetListView.js:listJobAsked`); it reads what was written, a `FormData` value or a
 * page's `searchParams` value alike.
 */
export function readListJob(raw) {
    return typeof raw === "string" && raw !== "" ? raw : null;
}

/**
 * What a label encodes. The labels' dialog is what prints one (#457), as
 * `/tool-items/labels` was from #353.
 *
 * It takes the id rather than a whole URL because the host is not this module's:
 * the app is reached at `app.hyeusa.com`, at a Vercel preview domain and at the test
 * deployment's `test.hyeusa.com` (#681), and the printed length is measured against
 * the first — see
 * `docs/notes/tools.md`, which also records that a label may not be printed from a
 * preview host. `lib/assetLabelQR.js:labelURL` is what puts a host in front of this.
 *
 * IT STILL TAKES THE ID AND NOT THE CODE (#411), so the one conversion happens in
 * one place. Every caller holds an `Asset ID` — a record's own value — and none
 * holds a label code until this function makes one, which is what keeps the printed
 * form from being spelled anywhere else.
 */
export function labelPath(assetId) {
    return LABEL_ROUTE.replace("[labelCode]", encodeURIComponent(labelCodeFor(assetId)));
}

// `QR_ROUTE` AND `toolItemQRPath` WERE HERE AND WENT WITH THEIR ROUTE (#352).
// `/api/tool-items/[toolItemId]/qr` served one asset's symbol as an image, and
// #351 built it expecting the asset's own page to be the caller. That page
// renders the symbol inline instead: it has just read the record the endpoint would
// have read again, and the endpoint's second operation existed to refuse an id with
// no row — which the page has already refused. So the address had no caller and no
// foreseeable one, and this axis deletes those rather than keeping them (#340's
// `getToolItemByRecordId`). `docs/notes/tools.md` records what of #351 that
// invalidated and what it left standing.

// `toolItemLabelsPath` WAS HERE (#353) AND WENT WITH ITS SCREEN (#457). It built the
// label screen's address for a set of printed ids, which both of that screen's openers
// arrived through. The two pages open the labels' dialog instead: a category's page on what
// its own address already carries as `id`, so a copied link is still a request to
// print those labels again rather than a confirmation (#321), and an asset's page on
// its own label, which needs no address at all.
