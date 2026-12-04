import { base, TABLES, findByFieldValues, withKeyLock } from "./client";
import { MAKER_NAME_FIELD } from "../maker";
import { normalizeItemText, textMatchKey } from "../typedText";

/**
 * `Makers` (#714): one row per maker, which a material and a catalog row link through `Maker`
 * (`lib/maker.js`). Rows are made by the app when a writer names a maker the table does not hold
 * — the asset catalog page's save, and `upsertMaterial` until #723 took the making of materials
 * away — and by the materials catalog's load (#722); the office corrects a spelling here in
 * Airtable, and every row linking the maker follows.
 */
function recordToMaker(record) {
    return { id: record.id, makerName: record.get(MAKER_NAME_FIELD) ?? "" };
}

/**
 * The rows holding the maker `key` names, compared as `LOWER({Maker Name})` against it — one query.
 * Every writer here stores the name normalized (`normalizeItemText`), so the lowered name is the key;
 * a name the office types in Airtable with a doubled space is one this does not find, and a writer
 * naming it makes a second row. Nobody has typed one.
 */
async function makersOfKey(key) {
    return (await findByFieldValues(TABLES.MAKERS, MAKER_NAME_FIELD, [key], { ignoringCase: true }))
        .map(recordToMaker)
        .filter((maker) => textMatchKey(maker.makerName) === key);
}

/**
 * Of several rows holding one maker, the one every writer keeps: the lowest record id. Ids are not
 * in the order rows were made, and need not be — what matters is that two writers who each made a row
 * in the same moment both read both and agree which stands.
 */
function keptOf(makers) {
    return [...makers].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0] ?? null;
}

/**
 * The maker a writer names, `{ id, makerName }`, found or made — `null` for no name.
 *
 * FOUND BY ITS NAME UNDER `textMatchKey`, SO `KITZ ` FINDS `Kitz` AND KEEPS ITS SPELLING. A name
 * the table does not hold is made as typed, normalized.
 *
 * READ, MADE, READ AGAIN, UNDER THE MAKER'S LOCK. The lock holds two writes in one process apart,
 * which take turns. Two processes may each find the name free and each make a row: the read after
 * the write sees both, every writer keeps the one `keptOf` names, and one whose own row is not that
 * one takes it back — so one maker stands, and every writer hands back the same one. Not raced on
 * the base; a take-back that fails leaves the second row standing, logged, for the office to merge.
 *
 * TAKE IT BEFORE ANY OTHER LOCK, NEVER INSIDE ONE. Two locks are never nested (CLAUDE.md), so a
 * writer that also locks a material's key or a catalog path names its maker first and then takes
 * its own lock.
 */
export async function findOrMakeMaker(name) {
    const makerName = normalizeItemText(name);
    if (!makerName) return null;
    const key = textMatchKey(makerName);
    return withKeyLock(`maker::${key}`, async () => {
        const standing = await makersOfKey(key);
        if (standing.length > 0) return keptOf(standing);
        const [made] = await base(TABLES.MAKERS).create([{ fields: { [MAKER_NAME_FIELD]: makerName } }]);
        const kept = keptOf(await makersOfKey(key)) ?? recordToMaker(made);
        if (kept.id !== made.id) {
            try {
                await base(TABLES.MAKERS).destroy([made.id]);
            } catch (error) {
                console.error(`findOrMakeMaker: ${made.id} doubles ${kept.id} (${makerName}) and could not be taken back: ${error.message}`);
            }
        }
        return kept;
    });
}
