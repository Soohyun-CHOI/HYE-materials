// A GC's own number for a material (#699) — the judgment and every word; `.server.js` holds the reads
// and the one write.
//
// WHAT A NUMBER IS. Each GC numbers the materials it furnishes in its own way, and the site asks the
// GC for one on the GC's site by that number. So a request to GC carries the GC's number for the
// material it names — required — and the app keeps which material each of a GC's numbers stands for
// in `GC Material Codes`. A number the app knows names its material: the screen fills it and asks no
// category. A number it does not know is named through the catalog as before (#693), and the pair is
// kept for that GC. A GC-furnished delivery asks no number since #709: its row picks what the GC was
// asked for, and its item copies the number those requests carry, or holds none for material nobody
// requested (`lib/gcRequest.server.js:gcFurnishedItems`).
//
// ONE TO ONE WITHIN A GC, SOO'S DECISION. A GC's number names one material and a material holds one
// of a GC's numbers; another GC may number the same material otherwise. So a recording is refused —
// nothing written, the reason said — when its number already stands for another material at the GC
// (`code-taken`), or when the material it names already holds another of the GC's numbers
// (`material-has-code`), which is how a mistyped number is caught. The material's identity is the
// app's, category + size + maker + unit (#356, #629): a GC numbering two parts that identity calls one
// material is the catalog issue's to settle, not this one's.
//
// A NUMBER IS TEXT, COMPARED AS TYPED TEXT IS: spaces trimmed and collapsed, case ignored
// (`lib/typedText.js:textMatchKey`), and kept as first recorded. A pair corrected in Airtable by the
// office changes what the next recording finds; the requests and deliveries recorded before keep the
// number they were recorded with, a copy on their own row, and the material they named.
//
// PURE AND OFFLINE-SAFE: every import spells its extension, nothing here reaches the base, and the
// forms, the route, the pages and the offline tier import it alike.

import { normalizeItemText, textMatchKey } from "./typedText.js";

/** Every word a GC's number for a material says: the request to GC's page, and `mark` wherever one is shown. */
export const GC_MATERIAL_CODE_COPY = Object.freeze({
    /** The field's label, beside #693's `GC request #`. */
    field: "GC material #",
    /** What a request, an item and an activity row say of the number they were recorded with. */
    mark: (code) => `GC material #${code}`,
    /** What the form says once the number is looked up. */
    lookup: Object.freeze({
        looking: "Looking up the number…",
        known: (gcName) => `${gcName}'s number for`,
        unknown: (gcName) => `A number new to ${gcName}. Name the material it stands for, and it is kept for ${gcName}.`,
        failed: "The number could not be looked up. It is checked when you record.",
        ambiguous: (gcName) => `This number stands for more than one material at ${gcName}. Ask the office to correct it.`,
    }),
    refusals: Object.freeze({
        "no-code": "Enter the GC material # for every item. Nothing was recorded.",
        "code-taken": (code, gcName, label) => `GC material #${code} is already ${gcName}'s number for ${label}. Nothing was recorded.`,
        "material-has-code": (label, gcName, code) =>
            `${gcName} already numbers ${label} as GC material #${code} — check the number. Nothing was recorded.`,
        "code-twice": (code) => `GC material #${code} is on two items naming different materials. Nothing was recorded.`,
        "material-twice": (label) => `${label} is on two items with different GC material #s. Nothing was recorded.`,
        ambiguous: (code, gcName) =>
            `GC material #${code} stands for more than one material at ${gcName}; the office has to correct it. Nothing was recorded.`,
        raced: "The same number or material was kept by another recording at the same moment. Nothing was recorded — please try again.",
    }),
});

/** A number as it is kept: spaces trimmed and collapsed, case as typed. */
export function normalizeGcMaterialCode(value) {
    return normalizeItemText(value ?? "");
}

/** What two numbers are compared by: `normalizeGcMaterialCode`, case ignored. */
export function gcMaterialCodeKey(value) {
    return textMatchKey(value ?? "");
}

/** The `GC Material Codes` rows of one GC, out of rows read for several. */
export function pairsAtGc(pairs, gcRecordId) {
    return (pairs ?? []).filter((pair) => (pair.gc ?? [])[0] === gcRecordId);
}

/**
 * Why one number naming one material may not be kept at a GC, or null: `{ refusal, code,
 * materialRecordId }`, the code and the material the refusal's sentence names. `pairs` are the GC's
 * rows holding the number or the material, as read before the write.
 *   ambiguous           the number stands for two materials already — a hand edit; the office corrects it
 *   code-taken          the number stands for another material
 *   material-has-code   the material holds another of the GC's numbers
 */
export function gcMaterialCodeConflict({ gcRecordId, code, materialRecordId, pairs }) {
    const key = gcMaterialCodeKey(code);
    const atGc = pairsAtGc(pairs, gcRecordId);
    const forCode = atGc.filter((pair) => gcMaterialCodeKey(pair.gcMaterialCode) === key);
    if (new Set(forCode.map((pair) => (pair.material ?? [])[0])).size > 1) return { refusal: "ambiguous", code, materialRecordId: null };
    const otherMaterial = forCode.find((pair) => (pair.material ?? [])[0] !== materialRecordId);
    if (otherMaterial) return { refusal: "code-taken", code, materialRecordId: (otherMaterial.material ?? [])[0] ?? null };
    const otherCode = atGc.find((pair) => (pair.material ?? [])[0] === materialRecordId && gcMaterialCodeKey(pair.gcMaterialCode) !== key);
    if (otherCode) return { refusal: "material-has-code", code: otherCode.gcMaterialCode, materialRecordId };
    return null;
}

/**
 * Why the numbers of one recording disagree among themselves, or null — before anything is kept:
 * `entries` are `{ code, materialRecordId }`, one per item. One number on two items naming two
 * materials is `code-twice`; one material on two items with two numbers is `material-twice`.
 * NEITHER IS REACHED SINCE #709: the one caller left, a request to GC, names one item, and the
 * delivery that named several takes no number. Kept with `materialsForGcCodes`, which takes a list.
 */
export function gcMaterialCodesDisagree(entries) {
    const materialOf = new Map();
    const codeOf = new Map();
    for (const { code, materialRecordId } of entries) {
        const key = gcMaterialCodeKey(code);
        if (materialOf.has(key) && materialOf.get(key) !== materialRecordId) return { refusal: "code-twice", code, materialRecordId: null };
        if (codeOf.has(materialRecordId) && codeOf.get(materialRecordId) !== key) return { refusal: "material-twice", code, materialRecordId };
        materialOf.set(key, materialRecordId);
        codeOf.set(materialRecordId, key);
    }
    return null;
}

/** The sentence for a refusal of this module's, given the GC's name and the named material's line. */
export function gcMaterialCodeRefusalText({ refusal, code, gcName, label }) {
    const words = GC_MATERIAL_CODE_COPY.refusals;
    if (refusal === "code-taken") return words["code-taken"](code, gcName, label);
    if (refusal === "material-has-code") return words["material-has-code"](label, gcName, code);
    if (refusal === "code-twice") return words["code-twice"](code);
    if (refusal === "material-twice") return words["material-twice"](label);
    if (refusal === "ambiguous") return words.ambiguous(code, gcName);
    return words[refusal] ?? words.raced;
}
