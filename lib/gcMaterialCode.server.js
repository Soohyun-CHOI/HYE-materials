// The reads and the one write behind a GC's numbers for materials (#699); the judgment and the words
// are `lib/gcMaterialCode.js`.
//
// A REQUEST TO GC NAMES ITS MATERIAL BY A GC'S NUMBER (`lib/gcRequest.server.js`) through
// `materialsForGcCodes`, which finds the number's material or names it through the catalog and keeps
// the pair. A GC-furnished delivery did too until #709, and takes no number now. The form's lookup
// (`GET /api/gc-material-codes`) is display only; this re-reads everything.
//
// WHAT IT COSTS. A number is found by itself, one query per 50 numbers whatever the GCs or the
// materials number (`getGcMaterialCodesByCodes`), and the materials a known number names are read in
// one query more. A number the app does not know adds the catalog's naming (#694's sequence), and the
// reads around its write below. The lookup is the session, the number and its material: three.
//
// A NEW PAIR IS KEPT UNDER A LOCK ON THE GC, AND READ AGAIN AFTER.
//   1. Two in one server process: `withKeyLock` on the GC serializes the read, the write and the read
//      after it, so the second reads the first's row and is refused before writing.
//   2. Two in two processes, which the lock cannot see: the writer reads the numbers and the
//      materials again after its write, and finding the number or the material held by a row it did
//      not write takes its own rows back and refuses without naming anyone (`raced`). Both may stand
//      down, each seeing the other, which keeps nothing twice.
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
    gcMaterialCodeConflict,
    gcMaterialCodeKey,
    gcMaterialCodeRefusalText,
    gcMaterialCodesDisagree,
    normalizeGcMaterialCode,
    pairsAtGc,
} from "./gcMaterialCode";
import { itemLabel, materialIdentityKey } from "./materialIdentity";
import { materialsNamedInCatalog } from "./materialIdentity.server";
import { CANONICAL_UNITS } from "./units";

/**
 * What a recording copies off a material: its line's parts, as the material stores them — a request to
 * GC's material here, and a GC-furnished delivery's item picked from the requests (#709,
 * `lib/gcRequest.server.js:gcFurnishedItems`), the shape `materialsNamedInCatalog` hands for one named
 * through the catalog.
 */
export function materialFacts(material) {
    return {
        materialRecordId: material.id,
        itemName: material.itemName ?? "",
        size: material.size ?? "",
        maker: material.maker ?? "",
        unit: material.unit ?? "",
    };
}

/**
 * Which material a GC's number stands for, for the form: `{ material: { materialRecordId, label,
 * categoryCode, size, maker, unit } }`, `{ material: null }` for a number the GC has none for, or
 * `{ ambiguous: true }` where a hand edit left it standing for two. Display only.
 */
export async function lookupGcMaterialCode({ gcRecordId, code }) {
    const key = gcMaterialCodeKey(code);
    if (!gcRecordId || !key) return { material: null };
    const pairs = pairsAtGc(await getGcMaterialCodesByCodes([normalizeGcMaterialCode(code)]), gcRecordId).filter(
        (pair) => gcMaterialCodeKey(pair.gcMaterialCode) === key
    );
    const materialIds = [...new Set(pairs.map((pair) => (pair.material ?? [])[0]).filter(Boolean))];
    if (materialIds.length === 0) return { material: null };
    if (materialIds.length > 1) return { ambiguous: true };
    const [material] = await getMaterialsByRecordIds(materialIds);
    if (!material) return { material: null };
    return {
        material: {
            materialRecordId: material.id,
            label: itemLabel(material),
            categoryCode: material.categoryCode ?? "",
            size: material.size ?? "",
            maker: material.maker ?? "",
            unit: material.unit ?? "",
        },
    };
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
    const label = materials[0] ? itemLabel(materials[0]) : "";
    return { refusal: conflict.refusal, error: gcMaterialCodeRefusalText({ ...conflict, gcName: gcs[0]?.gcName ?? "the GC", label }) };
}

/**
 * The material each item's number stands for at the GC, found or named and kept:
 * `{ materials: Map(numberKey → { gcMaterialCode, materialRecordId, itemName, size, maker, unit }) }`,
 * the number as the GC's row keeps it — or `{ refusal, error }`: `no-code`, `no-category` or `no-unit`
 * for a new number with no material named (`error` null: the caller says it in its own form's words),
 * one of `lib/gcMaterialCode.js`'s conflicts, or `raced`. Nothing is
 * kept for a recording refused before the write. `items` are `{ gcMaterialCode, categoryCode, size,
 * maker, unit }`; the last four are read only for a number the GC has none for.
 */
export async function materialsForGcCodes({ gcRecordId, items }) {
    if (!gcRecordId) throw new Error("materialsForGcCodes: a GC is named, and none was");
    if (items.some((item) => !gcMaterialCodeKey(item.gcMaterialCode))) return { refusal: "no-code", error: gcMaterialCodeRefusalText({ refusal: "no-code" }) };
    const codes = [...new Set(items.map((item) => normalizeGcMaterialCode(item.gcMaterialCode)))];

    // ── the numbers the GC has, and the materials they stand for ──────────
    const pairs = pairsAtGc(await getGcMaterialCodesByCodes(codes), gcRecordId);
    const pairsFor = (code) => pairs.filter((pair) => gcMaterialCodeKey(pair.gcMaterialCode) === gcMaterialCodeKey(code));
    for (const code of codes) {
        if (new Set(pairsFor(code).map((pair) => (pair.material ?? [])[0])).size > 1) return refused({ refusal: "ambiguous", code, materialRecordId: null }, gcRecordId);
    }
    const knownMaterialIds = [...new Set(pairs.map((pair) => (pair.material ?? [])[0]).filter(Boolean))];
    const knownMaterials = new Map((await getMaterialsByRecordIds(knownMaterialIds)).map((m) => [m.id, m]));

    // ── the new numbers' materials, named through the catalog ─────────────
    const unknown = items.filter((item) => pairsFor(item.gcMaterialCode).length === 0);
    if (unknown.some((item) => !item.categoryCode)) return { refusal: "no-category", error: null };
    if (unknown.some((item) => !CANONICAL_UNITS.includes(item.unit))) return { refusal: "no-unit", error: null };
    let named = new Map();
    if (unknown.length > 0) {
        const result = await materialsNamedInCatalog(unknown.map(({ categoryCode, size, maker, unit }) => ({ categoryCode, size, maker, unit })));
        if (result.missing !== undefined) return { refusal: "no-category", error: null };
        named = result.materials;
    }

    // ── what each item's number stands for, and whether the items agree ───
    const entries = [];
    for (const item of items) {
        const known = pairsFor(item.gcMaterialCode)[0];
        if (known) {
            const materialRecordId = (known.material ?? [])[0];
            // A number new when the form looked it up and kept since, for this or another material.
            if (item.categoryCode && materialIdentityKey(item) !== materialIdentityKey(knownMaterials.get(materialRecordId) ?? {})) {
                return refused({ refusal: "code-taken", code: known.gcMaterialCode, materialRecordId }, gcRecordId);
            }
            entries.push({ code: known.gcMaterialCode, materialRecordId, known: true });
        } else {
            const material = named.get(materialIdentityKey(item));
            entries.push({ code: normalizeGcMaterialCode(item.gcMaterialCode), materialRecordId: material.materialRecordId, known: false, facts: material });
        }
    }
    const disagree = gcMaterialCodesDisagree(entries);
    if (disagree) return refused(disagree, gcRecordId);

    // ── a material named anew may already hold another of the GC's numbers; keep the new pairs ──
    const fresh = [...new Map(entries.filter((e) => !e.known).map((e) => [gcMaterialCodeKey(e.code), e])).values()];
    if (fresh.length > 0) {
        const kept = await withKeyLock(`gc-material-codes::${gcRecordId}`, () => keepPairs(gcRecordId, fresh));
        if (kept.refusal) return kept;
    }

    const materials = new Map();
    for (const entry of entries) {
        const facts = entry.known ? materialFacts(knownMaterials.get(entry.materialRecordId)) : entry.facts;
        materials.set(gcMaterialCodeKey(entry.code), { gcMaterialCode: entry.code, ...facts });
    }
    return { materials };
}

/** Under the GC's lock: refuse a pair the base now holds otherwise, write the rest, and read again. */
async function keepPairs(gcRecordId, fresh) {
    const codes = fresh.map((e) => e.code);
    const materialIds = fresh.map((e) => e.materialRecordId);
    const before = await gcRowsFor(gcRecordId, codes, materialIds);
    const standing = [];
    for (const entry of fresh) {
        const conflict = gcMaterialCodeConflict({ gcRecordId, code: entry.code, materialRecordId: entry.materialRecordId, pairs: before });
        if (conflict) return refused(conflict, gcRecordId);
        // Kept by another recording since this one first read it, for the same material: nothing to write.
        if (before.some((pair) => gcMaterialCodeKey(pair.gcMaterialCode) === gcMaterialCodeKey(entry.code))) standing.push(entry);
    }
    const toWrite = fresh.filter((entry) => !standing.includes(entry));
    if (toWrite.length === 0) return { ok: true };
    const made = await createGcMaterialCodes(toWrite.map((e) => ({ gcRecordId, materialRecordId: e.materialRecordId, gcMaterialCode: e.code })));

    const after = await gcRowsFor(gcRecordId, codes, materialIds);
    const mine = made.map((row) => row.id);
    const clash = toWrite.some((entry) => {
        const others = after.filter((pair) => !mine.includes(pair.id));
        const sameCode = others.some((pair) => gcMaterialCodeKey(pair.gcMaterialCode) === gcMaterialCodeKey(entry.code));
        const sameMaterial = others.some((pair) => (pair.material ?? [])[0] === entry.materialRecordId);
        return sameCode || sameMaterial;
    });
    if (!clash) return { ok: true };
    try {
        await takeBackGcMaterialCodes(mine);
    } catch (error) {
        console.error(`keepPairs: ${mine.join(", ")} met another writer's row at the same moment and could not be taken back`, error);
    }
    return { refusal: "raced", error: gcMaterialCodeRefusalText({ refusal: "raced" }) };
}
