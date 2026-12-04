// A GC's own number for a material (#699) — the judgment and every word; `.server.js` holds the reads
// and the one write.
//
// WHAT A NUMBER IS. Each GC numbers the materials it furnishes in its own way, and the site asks the
// GC for one on the GC's site by that number. So a request to GC carries the GC's number for the
// material it names — required — and the app keeps which material each of a GC's numbers stands for
// in `GC Material Codes`. A number the app knows names its materials: the screen offers them and asks
// no category. A number it does not know is named through the catalog as before (#693), and the pair
// is kept for that GC. A GC-furnished delivery asks no number since #709: its row picks what the GC
// was asked for, and its item copies the number those requests carry, or holds none for material
// nobody requested (`lib/gcRequest.server.js:gcFurnishedItems`).
//
// A MATERIAL HOLDS ONE OF A GC'S NUMBERS, AND A NUMBER MAY STAND FOR SEVERAL MATERIALS (#725). A GC
// gives one number to the same product from different makers, which the app keeps as separate
// materials since the maker is part of a material's identity (#629); the GC's site still lists each
// maker on its own line, so the site orders a maker and that maker arrives. So a number found
// standing for several materials offers each to pick (`gcCodeChoice`), and a number may be kept for a
// material beside the ones it stands for already. What stays refused — nothing written, the reason
// said — is a material that already holds another of the GC's numbers (`material-has-code`), which is
// how a mistyped number is caught; another GC may number the same material otherwise. #699 held a
// number to one material too, Soo's decision before Samsung C&T's numbering was read, and refused a
// number standing for another material (`code-taken`) or for two (`ambiguous`). The material's
// identity is the app's, category + size + maker + unit (#356, #629): a GC numbering two parts that
// identity calls one material is the catalog issue's to settle, not this one's.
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
        /** The label of the list of materials a number the GC has stands for (#725). */
        known: (gcName) => `${gcName}'s number for`,
        /** The list's first option where the number stands for several materials, so none is picked for the reader. */
        pick: "Select a material…",
        /**
         * An option: the material's line — its maker after the comma — its part number where it has one,
         * and its unit, which is what tells apart the materials one number stands for.
         */
        option: ({ label, partNumber, unit }) => [label, partNumber ? `Part # ${partNumber}` : "", unit].filter(Boolean).join(" · "),
        /** The list's last option: a material the number does not stand for yet, named through the catalog. */
        another: "Another material…",
        anotherHint: (gcName) => `Name the material below, and this number is kept for it at ${gcName} too.`,
        unknown: (gcName) => `A number new to ${gcName}. Name the material it stands for, and it is kept for ${gcName}.`,
        failed: "The number could not be looked up. It is checked when you record.",
    }),
    refusals: Object.freeze({
        "no-code": "Enter the GC material # for every item. Nothing was recorded.",
        "material-has-code": (label, gcName, code) =>
            `${gcName} already numbers ${label} as GC material #${code} — check the number. Nothing was recorded.`,
        "material-twice": (label) => `${label} is on two items with different GC material #s. Nothing was recorded.`,
        /** A material picked from the list that the number no longer stands for: the office corrected the pair since. */
        "not-its-material": (code, gcName) =>
            `GC material #${code} no longer stands for that material at ${gcName}. Reload the page to see what it stands for now. Nothing was recorded.`,
        raced: "Another recording gave the same material a GC material # at the same moment. Nothing was recorded — please try again.",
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

/** The GC's rows for one number, out of rows read for several numbers and GCs. */
export function pairsForGcCode(pairs, gcRecordId, code) {
    const key = gcMaterialCodeKey(code);
    return pairsAtGc(pairs, gcRecordId).filter((pair) => gcMaterialCodeKey(pair.gcMaterialCode) === key);
}

/**
 * Every material one number stands for at a GC (#725), each once, in the order of its rows: none for a
 * number the GC has none for, several for one product the GC numbers alike from several makers.
 */
export function gcCodeMaterialIds(pairs, gcRecordId, code) {
    return [...new Set(pairsForGcCode(pairs, gcRecordId, code).map((pair) => (pair.material ?? [])[0]).filter(Boolean))];
}

/**
 * Which material one item takes under its number at the GC (#725), before anything is read but the
 * number's rows: `{ materialRecordId }`, one the number stands for — picked, or the one alone where
 * nothing was picked or named; `{ name: true }`, named through the catalog, which is either a material
 * the number stands for already or one it is kept for beside them; or `{ refusal }`:
 *   not-its-material   a material picked that the number does not stand for — the office corrected
 *                      the pair since the form looked it up, or a press made by hand
 *   pick-material      none picked where the number stands for several
 *   no-category        none named for a number the GC has none for
 * `materialIds` are `gcCodeMaterialIds`'; a pick wins over a category sent beside it.
 */
export function gcCodeChoice({ materialIds, materialRecordId, categoryCode }) {
    if (materialRecordId) return materialIds.includes(materialRecordId) ? { materialRecordId } : { refusal: "not-its-material" };
    if (categoryCode) return { name: true };
    if (materialIds.length === 1) return { materialRecordId: materialIds[0] };
    return { refusal: materialIds.length === 0 ? "no-category" : "pick-material" };
}

/**
 * Why one number naming one material may not be kept at a GC, or null: `{ refusal, code,
 * materialRecordId }`, the code and the material the refusal's sentence names. `pairs` are the GC's
 * rows holding the number or the material, as read before the write.
 *   material-has-code   the material holds another of the GC's numbers
 * The number standing for other materials is no conflict since #725.
 */
export function gcMaterialCodeConflict({ gcRecordId, code, materialRecordId, pairs }) {
    const key = gcMaterialCodeKey(code);
    const otherCode = pairsAtGc(pairs, gcRecordId).find(
        (pair) => (pair.material ?? [])[0] === materialRecordId && gcMaterialCodeKey(pair.gcMaterialCode) !== key
    );
    if (otherCode) return { refusal: "material-has-code", code: otherCode.gcMaterialCode, materialRecordId };
    return null;
}

/**
 * Why the numbers of one recording disagree among themselves, or null — before anything is kept:
 * `entries` are `{ code, materialRecordId }`, one per item. One material on two items with two numbers
 * is `material-twice`; one number on two items naming two materials is no disagreement since #725,
 * which lifted #699's `code-twice`. NOT REACHED SINCE #709: the one caller left, a request to GC, names
 * one item, and the delivery that named several takes no number. Kept with `materialsForGcCodes`,
 * which takes a list.
 */
export function gcMaterialCodesDisagree(entries) {
    const codeOf = new Map();
    for (const { code, materialRecordId } of entries) {
        const key = gcMaterialCodeKey(code);
        if (codeOf.has(materialRecordId) && codeOf.get(materialRecordId) !== key) return { refusal: "material-twice", code, materialRecordId };
        codeOf.set(materialRecordId, key);
    }
    return null;
}

/** The sentence for a refusal of this module's, given the GC's name and the named material's line. */
export function gcMaterialCodeRefusalText({ refusal, code, gcName, label }) {
    const words = GC_MATERIAL_CODE_COPY.refusals;
    if (refusal === "material-has-code") return words["material-has-code"](label, gcName, code);
    if (refusal === "material-twice") return words["material-twice"](label);
    if (refusal === "not-its-material") return words["not-its-material"](code, gcName);
    return words[refusal] ?? words.raced;
}
