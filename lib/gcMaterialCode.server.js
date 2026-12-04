// The reads and the one write behind a GC's numbers for materials (#699); the judgment and the words
// are `lib/gcMaterialCode.js`.
//
// A REQUEST TO GC NAMES ITS MATERIAL BY A GC'S NUMBER (`lib/gcRequest.server.js`) through
// `materialsForGcCodes`, which takes the material picked from the ones the number stands for, or names
// it through the catalog and keeps the pair. A GC-furnished delivery did too until #709, and takes no
// number now. The form's lookup (`GET /api/gc-material-codes`) is display only; this re-reads
// everything.
//
// WHAT IT COSTS. A number is found by itself, one query per 50 numbers whatever the GCs or the
// materials number (`getGcMaterialCodesByCodes`), and the materials picked are read in one query more.
// A material named through the catalog adds the catalog's naming (#694's sequence), and a new pair the
// reads around its write below. The lookup is the session, the number and its materials: three, one
// query for every material a number stands for (#725).
//
// A NEW PAIR IS KEPT UNDER A LOCK ON THE GC, AND READ AGAIN AFTER. A pair is new where its material
// holds none of the GC's numbers yet, whatever else the number stands for (#725), so what the lock
// holds apart is two numbers kept for one material.
//   1. Two in one server process: `withKeyLock` on the GC serializes the read, the write and the read
//      after it, so the second reads the first's row: the same pair it finds standing and writes
//      nothing, and another number for the material it refuses (`material-has-code`) before writing.
//   2. Two in two processes, which the lock cannot see: the writer reads the numbers and the
//      materials again after its write, and finding the material held by a row it did not write
//      takes its own rows back and refuses without naming anyone (`raced`). Both may stand down, each
//      seeing the other, which keeps nothing twice.
//   The catalog's naming runs before the lock, under the identity's own (`upsertMaterial`), since two
//   locks are never nested. NOT HELD, none of it seen: a read that misses a row written a moment
//   before, and a take-back that fails, which is logged and leaves two rows the office corrects.
//
// A PAIR KEPT FOR A RECORDING THAT THEN FAILS STAYS, as a material made for one does (#277): it is a
// fact about the GC's numbering, true whether or not the recording stood.

import { withKeyLock } from "./airtable/client";
import { getGcMaterialCodesByCodes, getGcMaterialCodesByRecordIds, createGcMaterialCodes, takeBackGcMaterialCodes } from "./airtable/gcMaterialCodes";
import { getGcsByRecordIds } from "./airtable/gcs";
import { getMaterialsByRecordIds } from "./airtable/materials";
import {
    GC_MATERIAL_CODE_COPY,
    gcCodeChoice,
    gcCodeMaterialIds,
    gcMaterialCodeConflict,
    gcMaterialCodeKey,
    gcMaterialCodeRefusalText,
    gcMaterialCodesDisagree,
    normalizeGcMaterialCode,
    pairsAtGc,
    pairsForGcCode,
} from "./gcMaterialCode";
import { materialIdentityKey, materialNameOf } from "./materialIdentity";
import { materialsNamedInCatalog } from "./materialIdentity.server";
import { CANONICAL_UNITS } from "./units";

/**
 * What a recording copies off a material: its line's parts, as the material stores them — a request to
 * GC's material here, and a GC-furnished delivery's item picked from the requests (#709,
 * `lib/gcRequest.server.js:gcFurnishedItems`), the shape `materialsNamedInCatalog` hands for one named
 * through the catalog.
 *
 * A ROW OF THE MATERIALS CATALOG IS COPIED AS ITS NAME ALONE (#722). It has no `Item Name`, and its
 * `Material Name` already carries its size and its maker, so the copy holds that name as the item's
 * name and no size or maker beside it: a line drawn from the copy (`itemLabel`) says the material's
 * name once, as its own page does (`materialNameOf`).
 */
export function materialFacts(material) {
    const named = Boolean(material.materialName);
    return {
        materialRecordId: material.id,
        itemName: named ? material.materialName : material.itemName ?? "",
        size: named ? "" : material.size ?? "",
        maker: named ? "" : material.maker ?? "",
        unit: material.unit ?? "",
    };
}

/**
 * Which materials a GC's number stands for, for the form: `{ materials: [{ materialRecordId, label,
 * partNumber, unit }] }` in the order their options read, none for a number the GC has none for — and
 * several where the GC numbers one product alike from several makers (#725), each told apart by its
 * maker in its line, its part number and its unit (`GC_MATERIAL_CODE_COPY.lookup.option`). Display only.
 */
export async function lookupGcMaterialCode({ gcRecordId, code }) {
    if (!gcRecordId || !gcMaterialCodeKey(code)) return { materials: [] };
    const materialIds = gcCodeMaterialIds(await getGcMaterialCodesByCodes([normalizeGcMaterialCode(code)]), gcRecordId, code);
    if (materialIds.length === 0) return { materials: [] };
    const materials = (await getMaterialsByRecordIds(materialIds)).map((material) => ({
        materialRecordId: material.id,
        label: materialNameOf(material),
        // A row of the materials catalog says its part number in its name (#722), so its option says it once.
        partNumber: material.materialName ? "" : material.partNumber ?? "",
        unit: material.unit ?? "",
    }));
    const optionOf = GC_MATERIAL_CODE_COPY.lookup.option;
    return { materials: materials.sort((a, b) => optionOf(a).localeCompare(optionOf(b), "en", { numeric: true })) };
}

/** The GC's rows holding any of `codes` or belonging to any of `materials` — as the base holds them now. */
async function gcRowsFor(gcRecordId, codes, materialRecordIds) {
    const [byCode, materials] = await Promise.all([
        getGcMaterialCodesByCodes(codes),
        materialRecordIds.length ? getMaterialsByRecordIds(materialRecordIds) : [],
    ]);
    const known = new Set(byCode.map((pair) => pair.id));
    const more = materials.flatMap((material) => material.gcMaterialCodes ?? []).filter((id) => !known.has(id));
    const ofMaterials = more.length ? await getGcMaterialCodesByRecordIds(more) : [];
    return pairsAtGc([...byCode, ...ofMaterials], gcRecordId);
}

/** A refusal with its sentence, the GC's name and the named material's line read for it. */
async function refused(conflict, gcRecordId) {
    const [gcs, materials] = await Promise.all([
        getGcsByRecordIds([gcRecordId]),
        conflict.materialRecordId ? getMaterialsByRecordIds([conflict.materialRecordId]) : [],
    ]);
    const label = materials[0] ? materialNameOf(materials[0]) : "";
    return { refusal: conflict.refusal, error: gcMaterialCodeRefusalText({ ...conflict, gcName: gcs[0]?.gcName ?? "the GC", label }) };
}

/**
 * The material each item takes under its number at the GC, picked, found or named and kept:
 * `{ materials: [{ gcMaterialCode, materialRecordId, itemName, size, maker, unit }] }`, one per item in
 * the items' order — never keyed by the number, which may stand for several materials (#725) — each
 * with the number as the GC's rows keep it. Or `{ refusal, error }`: `no-code`; `pick-material`,
 * `no-category` or `no-unit` for a material neither picked nor named (`error` null: the caller says it
 * in its own form's words); `not-its-material`, `material-has-code` or `material-twice`, each with its
 * sentence; or `raced`. Nothing is kept for a recording refused before the write. `items` are
 * `{ gcMaterialCode, materialRecordId, categoryCode, size, maker, unit }`: `materialRecordId` one of
 * the materials the number stands for, picked; the last four read only for a material named through
 * the catalog (`gcCodeChoice`).
 */
export async function materialsForGcCodes({ gcRecordId, items }) {
    if (!gcRecordId) throw new Error("materialsForGcCodes: a GC is named, and none was");
    if (items.some((item) => !gcMaterialCodeKey(item.gcMaterialCode))) return { refusal: "no-code", error: gcMaterialCodeRefusalText({ refusal: "no-code" }) };
    const codes = [...new Set(items.map((item) => normalizeGcMaterialCode(item.gcMaterialCode)))];

    // ── the numbers the GC has, and which material each item takes under its own ──
    const pairs = pairsAtGc(await getGcMaterialCodesByCodes(codes), gcRecordId);
    // The number as the GC's rows keep it, where it has any — a pair kept beside them keeps it alike.
    const codeAsKept = (code) => pairsForGcCode(pairs, gcRecordId, code)[0]?.gcMaterialCode ?? normalizeGcMaterialCode(code);
    const choices = items.map((item) =>
        gcCodeChoice({ materialIds: gcCodeMaterialIds(pairs, gcRecordId, item.gcMaterialCode), materialRecordId: item.materialRecordId, categoryCode: item.categoryCode })
    );
    const refusedAt = choices.findIndex((choice) => choice.refusal);
    if (refusedAt >= 0) {
        const { refusal } = choices[refusedAt];
        if (refusal !== "not-its-material") return { refusal, error: null };
        return refused({ refusal, code: codeAsKept(items[refusedAt].gcMaterialCode), materialRecordId: null }, gcRecordId);
    }
    const pickedIds = [...new Set(choices.map((choice) => choice.materialRecordId).filter(Boolean))];
    const picked = new Map((await getMaterialsByRecordIds(pickedIds)).map((m) => [m.id, m]));

    // ── the materials named through the catalog ───────────────────────────
    const unnamed = items.filter((_, at) => choices[at].name);
    if (unnamed.some((item) => !CANONICAL_UNITS.includes(item.unit))) return { refusal: "no-unit", error: null };
    let named = new Map();
    if (unnamed.length > 0) {
        const result = await materialsNamedInCatalog(unnamed.map(({ categoryCode, size, maker, unit }) => ({ categoryCode, size, maker, unit })));
        if (result.missing !== undefined) return { refusal: "no-category", error: null };
        named = result.materials;
    }

    // ── what each item takes, and whether the items agree ─────────────────
    const entries = [];
    for (const [at, item] of items.entries()) {
        const code = codeAsKept(item.gcMaterialCode);
        if (choices[at].materialRecordId) {
            const material = picked.get(choices[at].materialRecordId);
            if (!material) return refused({ refusal: "not-its-material", code, materialRecordId: null }, gcRecordId);
            entries.push({ code, materialRecordId: material.id, known: true, facts: materialFacts(material) });
            continue;
        }
        // Named through the catalog: a material the number stands for already, or one it is kept for beside them.
        const material = named.get(materialIdentityKey(item));
        const standing = gcCodeMaterialIds(pairs, gcRecordId, item.gcMaterialCode).includes(material.materialRecordId);
        entries.push({ code, materialRecordId: material.materialRecordId, known: standing, facts: material });
    }
    const disagree = gcMaterialCodesDisagree(entries);
    if (disagree) return refused(disagree, gcRecordId);

    // ── a material named may already hold another of the GC's numbers; keep the new pairs ──
    const fresh = [...new Map(entries.filter((e) => !e.known).map((e) => [`${gcMaterialCodeKey(e.code)}|${e.materialRecordId}`, e])).values()];
    if (fresh.length > 0) {
        const kept = await withKeyLock(`gc-material-codes::${gcRecordId}`, () => keepPairs(gcRecordId, fresh));
        if (kept.refusal) return kept;
    }

    return { materials: entries.map((entry) => ({ gcMaterialCode: entry.code, ...entry.facts })) };
}

/**
 * Under the GC's lock: refuse a material the base now numbers otherwise, write the rest, and read
 * again. The number standing for other materials is in no pair's way (#725).
 */
async function keepPairs(gcRecordId, fresh) {
    const codes = fresh.map((e) => e.code);
    const materialIds = fresh.map((e) => e.materialRecordId);
    const before = await gcRowsFor(gcRecordId, codes, materialIds);
    const standing = [];
    for (const entry of fresh) {
        const conflict = gcMaterialCodeConflict({ gcRecordId, code: entry.code, materialRecordId: entry.materialRecordId, pairs: before });
        if (conflict) return refused(conflict, gcRecordId);
        // Kept by another recording since this one first read it, for the same material: nothing to write.
        if (gcCodeMaterialIds(before, gcRecordId, entry.code).includes(entry.materialRecordId)) standing.push(entry);
    }
    const toWrite = fresh.filter((entry) => !standing.includes(entry));
    if (toWrite.length === 0) return { ok: true };
    const made = await createGcMaterialCodes(toWrite.map((e) => ({ gcRecordId, materialRecordId: e.materialRecordId, gcMaterialCode: e.code })));

    const after = await gcRowsFor(gcRecordId, codes, materialIds);
    const mine = made.map((row) => row.id);
    // A row another writer made for the same material, with this number or another, is a clash; one
    // for another material under this number is not.
    const others = after.filter((pair) => !mine.includes(pair.id));
    const clash = toWrite.some((entry) => others.some((pair) => (pair.material ?? [])[0] === entry.materialRecordId));
    if (!clash) return { ok: true };
    try {
        await takeBackGcMaterialCodes(mine);
    } catch (error) {
        console.error(`keepPairs: ${mine.join(", ")} met another writer's row at the same moment and could not be taken back`, error);
    }
    return { refusal: "raced", error: gcMaterialCodeRefusalText({ refusal: "raced" }) };
}
