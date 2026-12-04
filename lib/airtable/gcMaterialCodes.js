import { base, TABLES, findByFieldValues, findByRecordIds } from "./client";

/**
 * `GC Material Codes` (#699): one GC's number for one material. Within a GC a material holds one
 * number, and a number may stand for several materials — one product from several makers (#725) —
 * held by `lib/gcMaterialCode.server.js`, which is the one writer here and asks before and after it
 * writes. The office corrects a row in Airtable; the
 * requests and deliveries that used a number keep their own copy of it, so a correction moves none.
 *
 * `GC` AND `Material` ARE SINGLE BY THE APP AND BY THE HAND TOGGLE — the Metadata API refuses
 * `prefersSingleRecordLink` (`scripts/import/ran/add_gcs_699.mjs`) — so each is read as the raw array
 * every link here is, and written as a one-element one.
 */
function recordToGcMaterialCode(record) {
    return {
        id: record.id,
        gcMaterialCode: record.get("GC Material Code") ?? "",
        gc: record.get("GC") || [],
        material: record.get("Material") || [],
    };
}

/**
 * Every row holding one of these numbers, at any GC, compared ignoring case — one query per 50
 * numbers whatever the GCs or the materials number, none for none. The caller narrows to its GC: a
 * link cannot be matched to a record id in a formula, and a number is shared by few GCs at most.
 */
export async function getGcMaterialCodesByCodes(codes) {
    return (await findByFieldValues(TABLES.GC_MATERIAL_CODES, "GC Material Code", codes, { ignoringCase: true })).map(recordToGcMaterialCode);
}

/** The rows these ids name — a material's, off its own `GC Material Codes` link: one query per 50, none for none. */
export async function getGcMaterialCodesByRecordIds(recordIds) {
    return (await findByRecordIds(TABLES.GC_MATERIAL_CODES, recordIds)).map(recordToGcMaterialCode);
}

/**
 * Keep a GC's numbers for materials: one row per `{ gcRecordId, materialRecordId, gcMaterialCode }`,
 * ten to a request. Decides nothing — `lib/gcMaterialCode.server.js` has asked that the material
 * holds no other number at the GC — and refuses a row missing a part.
 */
export async function createGcMaterialCodes(rows) {
    for (const row of rows) {
        if (!row.gcRecordId || !row.materialRecordId || !String(row.gcMaterialCode ?? "").trim()) {
            throw new Error(`createGcMaterialCodes: a row names a GC, a material and a number, not ${JSON.stringify(row)}`);
        }
    }
    const created = [];
    for (let i = 0; i < rows.length; i += 10) {
        const chunk = rows.slice(i, i + 10);
        const records = await base(TABLES.GC_MATERIAL_CODES).create(
            chunk.map((row) => ({
                fields: { "GC Material Code": row.gcMaterialCode, GC: [row.gcRecordId], Material: [row.materialRecordId] },
            }))
        );
        created.push(...records.map(recordToGcMaterialCode));
    }
    return created;
}

/**
 * Take back the rows a writer made moments before, when the read after its write found the material
 * given a number at the GC by another writer at the same moment. The one delete on this table by
 * the app: a row that stood is corrected by the office, never removed by the app.
 */
export async function takeBackGcMaterialCodes(recordIds) {
    for (let i = 0; i < recordIds.length; i += 10) await base(TABLES.GC_MATERIAL_CODES).destroy([...recordIds.slice(i, i + 10)]);
}
