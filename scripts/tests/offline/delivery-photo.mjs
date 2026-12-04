// A delivery is recorded with or without a packing list photo (#700), and one can be attached later.
//
// WHAT THIS FILE HOLDS, each with the mutant it exists for:
//
//   1. THE ACTION RECORDS ONE WITHOUT A PHOTO. `createDeliveryAction` refuses no missing photo,
//      still holds a url that does come to our own Blob store before anything is written, hands
//      `createDelivery` no file when none came, and schedules no clean-up of an upload that never
//      happened. Mutants: the old refusal put back; the url guard asked of an empty url.
//   2. THE FORM WAITS ONLY FOR AN UPLOAD IN FLIGHT: its button is held while a photo uploads, never
//      for want of one, and its label says the photo is optional. Mutant: `photo.status === "done"`
//      put back, which would leave the button dead for a delivery with no photo.
//   3. WHAT A DELIVERY WITHOUT ONE SAYS: `none` on its page and on its edit page, where the amber
//      `not attached — if it was just uploaded, reload in a moment` stood; its edit page attaches
//      one where it would replace one. Mutant: the old sentence back.
//   4. ITS DELETE NAMES NO PHOTO IT DOES NOT HAVE, in all three voices, and a delivery recorded
//      against no order is told nothing of ordered items. Mutant: a voice naming the photo whatever.
//   5. THE LIST'S EMPTY STATE NO LONGER SAYS THE PHOTO IS WHAT MAKES A DELIVERY A RECORD.
//
// WHAT IT CANNOT SEE: the record a press writes, and what a page draws — walked in a browser on the
// test base, in the pull request.
//
// EXIT CODES, per docs/notes/verification.md: 0 all clear, 1 something failed.

import { readFileSync } from "node:fs";
import { LIST_EMPTY_COPY } from "../../../lib/listFilters.js";
import { callsTo, parseFile, repoPath, resolveFunction, walk } from "./_ast.mjs";
import { isMain, standalone } from "./_harness.mjs";

export const title = "A delivery recorded with or without a packing list photo (#700)";

const lf = (source) => source.replace(/\r\n/g, "\n");
const text = (rel) => lf(readFileSync(repoPath(rel), "utf8"));
const body = (rel, name) => {
    const { ast, source } = parseFile(rel);
    const fn = resolveFunction(ast, name);
    return fn ? lf(source.slice(fn.start, fn.end)) : "";
};

/** `removed` and `DELETE_COPY` out of `lib/deliveryDelete.js`, which reaches the base and cannot be imported here. */
function deleteCopy() {
    const source = text("lib/deliveryDelete.js");
    const start = source.indexOf("const removed = ");
    const end = source.indexOf("\n};\n", source.indexOf("const DELETE_COPY = {")) + 3;
    if (start < 0 || end < start) return null;
    return new Function(`${source.slice(start, end)}\nreturn { removed, DELETE_COPY };`)();
}

export function run({ check, assert, log }) {
    // ── 1: the action records one without a photo ─────────────────────────────
    log("the action:");
    const actionFile = parseFile("app/deliveries/new/actions.js");
    const actionNode = resolveFunction(actionFile.ast, "createDeliveryAction");
    const action = body("app/deliveries/new/actions.js", "createDeliveryAction");
    let refusesMissing = 0;
    walk(actionNode ?? {}, (node) => {
        if (node.type !== "IfStatement") return;
        const test = node.test;
        if (test?.type === "UnaryExpression" && test.operator === "!" && test.argument?.name === "fileUrl") refusesMissing += 1;
    });
    check("refuses no missing photo", refusesMissing, 0);
    check("  holds a url that does come to our own store", /if \(fileUrl && !isOurBlobUrl\(fileUrl\)\) \{/.test(action), true);
    const guard = callsTo(actionNode ?? {}, "isOurBlobUrl")[0];
    // The delivery row is the first write since #723, which took away the material a catalog item
    // named before it.
    const firstWrite = callsTo(actionNode ?? {}, "createDelivery")[0];
    check("  before anything is written", Boolean(guard && firstWrite && guard.start < firstWrite.start), true);
    check("  hands createDelivery no file when none came", /file: fileUrl \? \[\{ url: fileUrl, filename: fileName \|\| undefined \}\] : \[\],/.test(action), true);
    check("  and cleans up only an upload that happened", /if \(fileUrl\) \{\s*after\(\(\) =>\s*confirmIngestThenDelete\(/.test(action), true);

    // ── 2: the form waits only for an upload in flight ───────────────────────
    log("");
    log("the form:");
    const form = text("app/deliveries/new/DeliveryForm.js");
    const canSubmit = form.slice(form.indexOf("const canSubmit ="), form.indexOf("Boolean(chosenAddressId);", form.indexOf("const canSubmit =")));
    check("its button waits for an upload in flight", canSubmit.includes('photo.status !== "uploading"'), true);
    check("  and never for want of a photo", /photo\.status === "done"/.test(canSubmit), false);
    check("its label says the photo is optional", /Packing list photo <span className="font-normal text-zinc-500">\(optional\)<\/span>/.test(form), true);

    // ── 3: what a delivery without one says ──────────────────────────────────
    log("");
    log("a delivery without one:");
    const detail = text("app/deliveries/[deliveryId]/page.js");
    const edit = text("app/deliveries/[deliveryId]/edit/page.js");
    const editForm = text("app/deliveries/[deliveryId]/edit/DeliveryEditForm.js");
    const fallback = /<span className="text-zinc-500">(Packing list|Current packing list):<\/span>\{" "\}\s*\{photo \? \([\s\S]*?<\/FileViewer>\s*\) : \(\s*"none"\s*\)\}/;
    check("its page says none", fallback.test(detail), true);
    check("  and so does its edit page", fallback.test(edit), true);
    check("  neither says it may still be on its way", [detail, edit].some((source) => /not attached/.test(source)), false);
    check("its edit page knows whether one is held", /hasPhoto=\{Boolean\(photo\)\}/.test(edit), true);
    check(
        "  and attaches one where it would replace one",
        /\{hasPhoto \? "Replace the packing list photo" : "Attach a packing list photo"\}/.test(editForm) &&
            /\{hasPhoto \? \(savingPhoto \? "Replacing…" : "Replace photo"\) : savingPhoto \? "Attaching…" : "Attach photo"\}/.test(editForm),
        true
    );
    check(
        "  saying which it was doing when it fails",
        /const verb = \(loaded\.delivery\.packingListFile \?\? \[\]\)\.length > 0 \? "replacing" : "attaching";/.test(body("app/deliveries/[deliveryId]/actions.js", "replaceDeliveryPhotoAction")),
        true
    );

    // ── 4: its delete names no photo it does not have ────────────────────────
    log("");
    log("its delete:");
    const copy = deleteCopy();
    const voices = copy ? Object.entries(copy.DELETE_COPY) : [];
    check(
        "every voice names the photo of a delivery holding one",
        voices.map(([, v]) => v.body("HYE-DL-261130-09", 1, true).startsWith("HYE-DL-261130-09 and its packing list photo are removed for good")).join(" "),
        "true true true"
    );
    check(
        "  and none names one of a delivery holding none",
        voices.map(([, v]) => v.body("HYE-DL-261130-09", 2, false).includes("photo")).join(" "),
        "false false false"
    );
    check(
        "a delivery recorded against no order is told nothing of ordered items",
        copy?.DELETE_COPY.plain.body("HYE-DL-261130-09", 0, false),
        "HYE-DL-261130-09 is removed for good. Enter it again if you are correcting it. This cannot be undone."
    );
    check(
        "the voice is handed whether the delivery holds one",
        /const hasPhoto = \(delivery\.packingListFile \?\? \[\]\)\.length > 0;/.test(body("lib/deliveryDelete.js", "resolveDeleteCopy")),
        true
    );

    // ── 5: the list's empty state ────────────────────────────────────────────
    log("");
    log("the list's empty state:");
    check("says when a delivery is recorded, and nothing of a photo", LIST_EMPTY_COPY["/deliveries"].none, "No deliveries recorded yet. Record one as material is delivered.");

    // ── anti-vacuity ─────────────────────────────────────────────────────────
    log("");
    log("anti-vacuity — this check is seen to be able to fail:");
    assert("the delete's three voices were read", voices.length === 3);
    let ifs = 0;
    walk(actionNode ?? {}, (node) => {
        if (node.type === "IfStatement") ifs += 1;
    });
    assert("the action's refusals were walked", ifs > 10);
    assert("the form's button expression was found", canSubmit.length > 100);
}

if (isMain(import.meta.url)) standalone(title, run);
