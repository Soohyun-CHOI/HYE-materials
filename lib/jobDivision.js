// A job's divisions (#730): whether a job has them, which of them a record may name, what may change
// about them, and every word the office's divisions page says.
//
// A JOB IS DIVIDED ONCE IT NAMES ITS FIRST LEVEL, AND A RECORD NAMES A DIVISION ON ITS LAST. A job
// gives each level the name it uses for it — one job's first level is its trades, another's its areas
// — in `Jobs."Division Level 1 Name"` and `"Division Level 2 Name"`, and the names filled, in order, are
// its levels: none, one or two. `hasDivisions` is the question #731's request, order and issue, #732's
// site request and #733's GC list ask, and `isOnLastLevel` the one their writes ask of the division
// they are handed; nothing else decides either. A job named but holding no division on its last level
// yet is divided and offers nothing to choose — the office is setting it up, and a record made then
// naming none would stay that way. A record made before the job was divided names none either, which
// is the state every record on it was in; #731 says how such a record reads.
//
// ONE TABLE, BOTH LEVELS. `Job Divisions` holds every division: one with no `Parent Division` is on
// level 1, one with a parent is on level 2 under that level-1 division of the same job, and each names
// its `Job`. A table per level was weighed and refused: the last level is the first on one job and
// the second on another, so a table that records a division would need a link to each and a rule for
// which one it fills, where one table takes one link. Rolling level 2 up to level 1 is that link's
// `Parent Division`. The level is stored nowhere — the parent is it.
//
// NOTHING A RECORD NAMES STOPS BEING A DIVISION IT MAY NAME. That is the one rule every change below
// keeps, so a record never names a division that is gone or no longer on its job's last level:
//   - a division and a level's name are renamed freely — a record links the division, so the name
//     follows it;
//   - a division is deleted only while nothing names it and no division is under it;
//   - level 2 is added only while nothing names one of the job's divisions, since every level-1
//     division then stops being on the last level;
//   - a level is removed only once it holds no division, which a named one never stops doing;
//   - a closed job's divisions are kept as they stand (`lib/closedJob.js`), and reopening it lets
//     them change again.
// WHAT NAMES A DIVISION IS EVERY LINK ON ITS ROW BUT ITS OWN THREE (`namingRecordIds`): `Job`, `Parent
// Division` and the divisions under it. #731's links land on the row as their far sides and are counted
// with no word here, and a field nobody expected counts too, so a delete it should not stop is refused
// rather than one it should stop let through.
//
// PURE AND OFFLINE-SAFE, importing nothing but `lib/typedText.js` and `lib/closedJob.js`, which import
// nothing, so `offline/job-division.mjs` calls every function here and the page's client forms can
// import it. The reads and writes are `lib/jobDivision.server.js`'s.

import { normalizeItemText, textMatchKey } from "./typedText.js";
import { closedJobRefusal } from "./closedJob.js";

/** The fields of `Job Divisions` the app reads and writes by name. */
export const JOB_DIVISION_FIELDS = Object.freeze({
    name: "Division Name",
    job: "Job",
    parent: "Parent Division",
    children: "Job Divisions (as Parent)",
});

/** `Jobs`' two names for its levels, level 1 first — two fields, so two levels at most. */
export const DIVISION_LEVEL_NAME_FIELDS = Object.freeze(["Division Level 1 Name", "Division Level 2 Name"]);

const RECORD_ID = /^rec[A-Za-z0-9]{14}$/;

/** A name as it is kept: the ends trimmed and runs of spaces made one, `""` for none. */
export function divisionNameOf(value) {
    return normalizeItemText(value);
}

/**
 * The names a job gives its levels, level 1 first, as far as they run unbroken: `[]` for a job with
 * no divisions, `["Trade"]` for one level, `["Area", "Trade"]` for two. A second name standing with no
 * first is no level — the app never writes it, and a hand edit leaving it reads as no divisions.
 */
export function divisionLevelNames(job) {
    const names = [];
    for (const name of [job?.divisionLevel1Name, job?.divisionLevel2Name]) {
        const kept = divisionNameOf(name);
        if (!kept) break;
        names.push(kept);
    }
    return names;
}

/** Whether a job's work is divided: it names its first level. The one answer to the question. */
export function hasDivisions(job) {
    return divisionLevelNames(job).length > 0;
}

/** The level a record on this job names a division on: 0 on a job with none, else 1 or 2. */
export function lastDivisionLevel(job) {
    return divisionLevelNames(job).length;
}

/** A division's level: 2 under a parent, 1 under none. */
export function divisionLevelOf(division) {
    return division?.parentId ? 2 : 1;
}

/** Whether a record on `job` may name `division`: one of the job's, on the job's last level. */
export function isOnLastLevel(job, division) {
    if (!job?.id || !division || division.jobId !== job.id) return false;
    const last = lastDivisionLevel(job);
    return last > 0 && divisionLevelOf(division) === last;
}

/**
 * The record ids naming a division, out of its row's fields as Airtable hands them: every record id
 * in every field but the division's own three — its job, its parent and the divisions under it.
 */
export function namingRecordIds(fields) {
    const own = new Set([JOB_DIVISION_FIELDS.job, JOB_DIVISION_FIELDS.parent, JOB_DIVISION_FIELDS.children]);
    const ids = [];
    for (const [name, value] of Object.entries(fields ?? {})) {
        if (own.has(name) || !Array.isArray(value)) continue;
        for (const id of value) if (typeof id === "string" && RECORD_ID.test(id)) ids.push(id);
    }
    return [...new Set(ids)];
}

/** Whether anything names this division. */
export function isNamed(division) {
    return Array.isArray(division?.namedBy) && division.namedBy.length > 0;
}

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });

/** The divisions beside one under `parentId` (null for level 1), by name. */
function siblingsOf(divisions, parentId) {
    return divisions.filter((d) => (d.parentId ?? null) === (parentId ?? null)).sort(byName);
}

/**
 * A job's divisions as the page lists them: its level-1 divisions by name, each with the level-2
 * divisions under it by name. Numbers in a name sort as numbers, so `Area 2` comes before `Area 10`.
 */
export function divisionTree(divisions) {
    const list = Array.isArray(divisions) ? divisions : [];
    return siblingsOf(list, null).map((division) => ({ division, children: siblingsOf(list, division.id) }));
}

/** Why a name may not be kept beside these siblings, or null. `selfId` is the division being renamed. */
function nameRefusal(name, siblings, selfId = null) {
    if (!name) return JOB_DIVISION_COPY.refusal.nameMissing;
    const key = textMatchKey(name);
    const taken = siblings.find((d) => d.id !== selfId && textMatchKey(d.name) === key);
    return taken ? JOB_DIVISION_COPY.refusal.nameTaken(taken.name) : null;
}

/** Why the job's divisions may not change at all, or null: it is closed. */
function jobRefusal(job) {
    return closedJobRefusal(job);
}

/**
 * Why a job may not take these names for its levels, or null. `names` is what the form sends, level 1
 * first; each is kept as `divisionNameOf` keeps it. One change covers adding a level, renaming one and
 * removing one, since each is a name set, changed or cleared.
 */
export function levelNamesRefusal(job, divisions, names) {
    const closed = jobRefusal(job);
    if (closed) return closed;
    const [first, second] = [divisionNameOf(names?.[0]), divisionNameOf(names?.[1])];
    if (!first && second) return JOB_DIVISION_COPY.refusal.secondWithoutFirst;
    const list = Array.isArray(divisions) ? divisions : [];
    const now = lastDivisionLevel(job);
    const next = first ? (second ? 2 : 1) : 0;
    if (now >= 2 && next < 2 && list.some((d) => divisionLevelOf(d) === 2)) return JOB_DIVISION_COPY.refusal.levelHolds(2);
    if (now >= 1 && next < 1 && list.some((d) => divisionLevelOf(d) === 1)) return JOB_DIVISION_COPY.refusal.levelHolds(1);
    if (now < 2 && next === 2 && list.some(isNamed)) return JOB_DIVISION_COPY.refusal.secondWhileNamed;
    return null;
}

/** Why a division may not be added under `parentId` (null for level 1) with this name, or null. */
export function addDivisionRefusal(job, divisions, { parentId = null, name } = {}) {
    const closed = jobRefusal(job);
    if (closed) return closed;
    const list = Array.isArray(divisions) ? divisions : [];
    const level = parentId ? 2 : 1;
    if (lastDivisionLevel(job) < level) return JOB_DIVISION_COPY.refusal.levelNotNamed(level);
    if (parentId) {
        const parent = list.find((d) => d.id === parentId);
        if (!parent) return JOB_DIVISION_COPY.refusal.gone;
        if (divisionLevelOf(parent) !== 1) return JOB_DIVISION_COPY.refusal.gone;
    }
    return nameRefusal(divisionNameOf(name), siblingsOf(list, parentId));
}

/** Why a division may not be renamed to this name, or null. */
export function renameDivisionRefusal(job, divisions, { divisionId, name } = {}) {
    const closed = jobRefusal(job);
    if (closed) return closed;
    const list = Array.isArray(divisions) ? divisions : [];
    const division = list.find((d) => d.id === divisionId);
    if (!division) return JOB_DIVISION_COPY.refusal.gone;
    return nameRefusal(divisionNameOf(name), siblingsOf(list, division.parentId ?? null), division.id);
}

/** Why a division may not be deleted, or null. */
export function deleteDivisionRefusal(job, divisions, { divisionId } = {}) {
    const closed = jobRefusal(job);
    if (closed) return closed;
    const list = Array.isArray(divisions) ? divisions : [];
    const division = list.find((d) => d.id === divisionId);
    if (!division) return JOB_DIVISION_COPY.refusal.gone;
    if (list.some((d) => d.parentId === division.id)) return JOB_DIVISION_COPY.refusal.holdsDivisions(division.name);
    if (isNamed(division)) return JOB_DIVISION_COPY.refusal.named(division.name);
    return null;
}

/**
 * Every word the office's divisions page says. A level is said by the name the job gives it wherever
 * the page has one, and by its number where it is the level's name being asked for.
 */
export const JOB_DIVISION_COPY = {
    title: "Job divisions",
    intro: "Split a job's work into up to two levels, and name each level the way the job does, such as Trade or Area.",
    job: "Job",
    chooseJob: "Choose a job",
    open: "Open",
    noJob: (jobCode) => `No open job has the code ${jobCode}.`,
    levels: "Levels",
    levelName: (level) => `Level ${level} name`,
    levelsHint: "Leave level 2 empty to use one level, or both empty for no divisions.",
    saveLevels: "Save levels",
    noDivisionsYet: "None yet.",
    under: (levelName, parentName) => `${levelName} under ${parentName}`,
    newDivision: (levelName) => `New ${levelName}`,
    add: "Add",
    save: "Save",
    delete: "Delete",
    divisionName: "Name",
    notAuthorized: "Not authorized.",
    notSaved: "Couldn't save. Try again.",
    jobGone: "That job no longer exists.",
    refusal: {
        nameMissing: "Enter a name.",
        nameTaken: (name) => `${name} already exists here.`,
        secondWithoutFirst: "Name level 1 before level 2.",
        levelHolds: (level) => `Level ${level} still has divisions. Delete them before removing the level.`,
        secondWhileNamed: "Level 2 can't be added while this job's divisions are in use.",
        levelNotNamed: (level) => `Name level ${level} before adding to it.`,
        holdsDivisions: (name) => `${name} has divisions under it. Delete those first.`,
        named: (name) => `${name} is in use, so it can't be deleted.`,
        gone: "That division no longer exists.",
    },
};
