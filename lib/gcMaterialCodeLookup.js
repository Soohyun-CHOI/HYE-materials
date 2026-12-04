// What a form knows of the GC's numbers it carries (#699) — the request to GC's, since #709 took the
// GC-furnished delivery's rows off numbers: each looked up as it is typed, through
// `GET /api/gc-material-codes`, so a number the GC has offers its materials on the screen — one or
// several (#725) — and asks no category. DISPLAY ONLY — `lib/gcMaterialCode.server.js` reads every
// number again when the form is sent, so an answer gone stale is refused there with its reason
// rather than trusted here.
//
// ONE HOOK FOR EVERY ROW, since a hook cannot be called once per row of a list: the form hands it all
// the numbers it shows and reads each one's answer back. A number is asked once a pause in typing has
// passed (`LOOKUP_PAUSE_MS`) and asked once per GC — the answer is kept for the page's life, which a
// pair the office corrects meanwhile is what the server's re-read is for.
//
// Imports React and the pure module alone, so a Client Component may import it.

import { useEffect, useState } from "react";
import { gcMaterialCodeKey, normalizeGcMaterialCode } from "./gcMaterialCode.js";

/** How long typing pauses before a number is looked up. */
const LOOKUP_PAUSE_MS = 400;

/** Where a GC's number is looked up. */
function gcMaterialCodeLookupPath(gcRecordId, code) {
    return `/api/gc-material-codes?gc=${encodeURIComponent(gcRecordId)}&code=${encodeURIComponent(normalizeGcMaterialCode(code))}`;
}

/**
 * Every number's answer at `gcRecordId`: returns `answerFor(code)` — `{ status }`, `idle` with no GC or
 * no number, `looking` until it is answered, `known` with `materials` (`[{ materialRecordId, label,
 * partNumber, unit }]`, one or more — `lib/gcMaterialCode.server.js:lookupGcMaterialCode`), `unknown`,
 * or `failed` where the lookup could not be made.
 */
export function useGcMaterialCodeLookups({ gcRecordId, codes }) {
    const [answers, setAnswers] = useState(() => new Map());
    const wanted = [...new Set((codes ?? []).map(normalizeGcMaterialCode).filter(Boolean))];
    const wantedKey = wanted.map(gcMaterialCodeKey).sort().join("\n");
    const slot = (code) => `${gcRecordId}|${gcMaterialCodeKey(code)}`;

    useEffect(() => {
        if (!gcRecordId) return undefined;
        const missing = wanted.filter((code) => !answers.has(slot(code)));
        if (missing.length === 0) return undefined;
        const timer = setTimeout(() => {
            for (const code of missing) {
                setAnswers((prev) => new Map(prev).set(slot(code), { status: "looking" }));
                fetch(gcMaterialCodeLookupPath(gcRecordId, code))
                    .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
                    .then((body) => {
                        const answer = body.materials?.length > 0 ? { status: "known", materials: body.materials } : { status: "unknown" };
                        setAnswers((prev) => new Map(prev).set(slot(code), answer));
                    })
                    .catch(() => setAnswers((prev) => new Map(prev).set(slot(code), { status: "failed" })));
            }
        }, LOOKUP_PAUSE_MS);
        return () => clearTimeout(timer);
        // `wantedKey` stands for `wanted`, and `answers` is read for what is missing, not watched.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [gcRecordId, wantedKey]);

    return function answerFor(code) {
        if (!gcRecordId || !gcMaterialCodeKey(code)) return { status: "idle" };
        return answers.get(slot(code)) ?? { status: "looking" };
    };
}
