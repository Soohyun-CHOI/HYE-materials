// The materials catalog as every picker reads it (#723): its rows and its categories, read once
// and kept, rather than forty reads each time a picker opens.
//
// WHY THE WHOLE CATALOG, AND WHY KEPT. A material is picked as Add items picks a kind — a search
// over every description, a category chip narrowing it (`lib/materialPick.js`) — so the browser
// needs every row before it lists one, and the catalog is 3,955 rows at a hundred to a read. Read
// per request that is forty operations each time a picker opens; kept, it is none. Next's data
// cache keeps it across requests and deployments (`unstable_cache`, still Next 16's without Cache
// Components), keyed by the base — the test base's catalog is never the live one's — and by
// `SHAPE`, so a deployment changing what a row holds never reads a row kept by the one before. On
// Vercel that cache is one per region, shared by every instance in it, and production's is apart
// from a preview's.
//
// HOW LONG IT IS KEPT. Nothing in the app writes the catalog yet: it changes when somebody edits a
// row in Airtable, and once #724 lets the office add a material. So it is fresh for an hour, and
// #724's writer clears it at once with `updateTag(MATERIAL_CATALOG_TAG)` — Next 16 deprecates
// `revalidateTag` without a profile, and with one it hands out the old catalog once more. Past the
// hour, Next hands the next request the kept catalog and reads it again behind it
// (`unstable_cache`'s stale entry), so a hand edit reaches the picker opened after that one. The
// dev log prints such a request as 3 operations — the session and the first page of each read —
// where a request with nothing kept prints 42; both took 5.9 s on 2026-12-04, which is how long
// the first picker opened with nothing kept says it is loading the catalog. What a request saves
// is never read from here: its writer reads each material it names by id when it saves
// (`lib/airtable/materials.js:getMaterialsByRecordIds`), so what is kept decides only what a
// picker offers.
//
// HOW BIG. The rows travel as lists of values (`lib/materialCatalog.js:packCatalogRow`), 514 KB
// for the test base's 3,955 rows measured as JSON, under the 2 MB the data cache keeps an entry to.
//
// Credentialed: it imports the Airtable client, which throws at load without a key.

import { unstable_cache } from "next/cache";
import { resolveAirtableBase } from "./airtableBase";
import { readCatalogCategories, readCatalogRows } from "./airtable/materials";
import { packCatalogRow } from "./materialCatalog";

/** The tag every kept catalog carries — what #724's writer clears, exporting it then. */
const MATERIAL_CATALOG_TAG = "material-catalog";

/** What a kept row holds, by version: a change to `CATALOG_ROW_KEYS` or to the reads moves it. */
const SHAPE = "1";

/** How long a kept catalog stays fresh, in seconds: an hour. */
const KEPT_FOR = 3600;

const keptCatalog = unstable_cache(
    async () => {
        const [rows, categories] = await Promise.all([readCatalogRows(), readCatalogCategories()]);
        return { categories, rows: rows.map(packCatalogRow) };
    },
    ["material-catalog", resolveAirtableBase(process.env).baseId, SHAPE],
    { tags: [MATERIAL_CATALOG_TAG], revalidate: KEPT_FOR }
);

/** The catalog, `{ categories, rows }`: the categories `{ code, name }` each and the rows packed. */
export async function getMaterialCatalog() {
    return keptCatalog();
}
