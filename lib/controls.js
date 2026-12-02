// The 0a controls' pure half (#456): the words they say, the step a number field takes,
// what a key does to a combobox's list and which list a typed value shows (#555), where that
// list opens (#706), and what a button is while its form waits on a submission (#469) —
// `app/components/Controls.js` and `app/components/Menu.js` are the components, and this is
// everything in them a check can hold without rendering.
//
// SPLIT FROM THE FRAME'S WORDS ON THE FRAME'S OWN EDGE. A control is not a dialog's: a
// button, a field and a choice are what #463 draws on the screens as well, so a screen
// imports the controls and never the frame, and `lib/dialogFrame.js` keeps the one word
// the frame says.
//
// THE KEYS ARE WAI-ARIA'S PATTERNS, FOLLOWED RATHER THAN APPROXIMATED. A choice among
// fixed options is the Authoring Practices' select-only combobox, a typed value with
// suggestions is its editable combobox with list autocomplete and manual selection, the
// search a dialog is built around is the same with its list always shown (#520, #522), and
// a button that opens a list of actions is its menu button (#478). The keyboard is the whole of what makes either usable without a
// pointer, so each key's effect is a pure function here and `offline/dialog-frame.mjs`
// holds it by value; the components apply the answer and own nothing about it. Where this app
// departs from the pattern it says so beside the key: Escape on an editable combobox whose
// list is already shut clears nothing — the pattern makes that optional, and inside a dialog
// it is the dialog's key — and Enter with no option under visual focus is left to the form,
// which submits; the search's two are beside `searchResultsKey`.
//
// PURE AND OFFLINE-SAFE, importing nothing, so both `"use client"` components can import
// it and `scripts/screen-strings.mjs` can read the words.

export const CONTROLS_COPY = {
    // A number field's two steps, named for what they do to the figure: the field holds
    // a count, so the step is one of them (1b).
    fewer: "One fewer",
    more: "One more",
    // The × a phone field carries at its end once it holds a value (Tools 0a Field), named
    // for what it does to the field (#473).
    clear: "Clear",
};

/**
 * A press that leaves focus where it is (#605): the `mousedown` handler of a control that acts on
 * a field holding the caret, so the field keeps it until what the control does is done.
 *
 * WHY, MEASURED ON MAIN IN THIS REPOSITORY'S BROWSER WITH A KEYBOARD STOOD IN (336 tall, 373 × 810
 * under touch). A phone's sheet stands on the keyboard its field raised (`DialogFrame.js:SHEET`,
 * #568), and the keyboard's cover is measured again on every `focusout` (`useKeyboardCover.js`).
 * A press on a control moves focus off the field as the button goes down — to the control in
 * Chrome, to nothing in Safari, which gives a tapped button none — so the cover reads 0 and the
 * sheet drops by the keyboard's height before the button comes up. The browser finds what is under
 * the finger again as it comes up, and that is now above the sheet: `mouseup` landed on the
 * `<dialog>`, and `click` went to the nearest element holding both, the `<dialog>` itself, which
 * `DialogFrame.js`'s `onBackdropPress` reads as a press behind the sheet. So the name field's ×
 * put the name sheet away with the name still in it, a recent name's row put it away with no name
 * chosen, and the note sheet's `Done` put it away with nothing saved — each, in that order, the
 * same eight events: `pointerdown` and `mousedown` on the control, `focusout` of the field,
 * `focusin` of the control, `mouseup` and `click` on the dialog.
 *
 * A `mousedown` whose default is prevented moves no focus and starts no selection (UI Events; the
 * shape `Menu`'s options and `DialogSearch`'s results already take, #522, and a number field's
 * steps since #659, whose fast presses selected the line under them), so the field keeps the
 * caret, the keyboard stays, the sheet does not move and the press lands where it began. A
 * keyboard's activation of
 * the control sends no `mousedown`, so this changes nothing for it.
 */
export function keepFocus(event) {
    event.preventDefault();
}

/**
 * What a field's clear × does (#605): `{ onMouseDown, onClick }` for the button, handed the field's
 * `onChange` and a way to focus the field.
 *
 * IT EMPTIES THAT FIELD AND NOTHING ELSE. The press keeps the field's focus (`keepFocus`); the click
 * hands the field the empty string and puts focus in it — the caret stays where it was, or arrives
 * where a keyboard's activation or a field that had let focus go left it — and goes no further up
 * the page, so a field's own click (`TextInput`'s box focuses its input) or a sheet's press behind
 * it never hears it. The sheet or dialog around it stays open, the field's placeholder shows again
 * where it has one, and `Done` or `Save` then acts on the emptied field as on any other value.
 */
export function fieldClearPress({ onChange, focus }) {
    return {
        onMouseDown: keepFocus,
        onClick: (event) => {
            event.stopPropagation();
            onChange("");
            focus();
        },
    };
}

/**
 * The figure a number field shows after one of its steps.
 *
 * THE DESIGN'S ARITHMETIC, INCLUDING WHAT IT DOES TO A FIGURE OUT OF RANGE. A step down
 * never goes under `min` and a step up never over `max`, and a field holding nothing or
 * something that is not a whole number steps from the bottom: up to `min`, down to `min`.
 * A figure already past `max` steps DOWN by one rather than jumping back into range, so a
 * reader who typed 140 and pressed the step sees 139 and is still refused — the step is a
 * step and not a correction, and the refusal is the field's to say (1b, `Refused`).
 */
export function stepNumber(text, delta, { min, max }) {
    const trimmed = String(text ?? "").trim();
    const figure = /^\d+$/.test(trimmed) ? Number(trimmed) : 0;
    if (delta < 0) return String(Math.max(min, (figure || min) - 1));
    return String(Math.min(max, (figure || min - 1) + 1));
}

/**
 * What a number field keeps of what was typed: its digits, and one more of them than the
 * ceiling has — so a figure past the ceiling can still be typed and refused, which is the
 * state the design draws (1b, `Refused`), where a field clamped as you typed could not
 * show why a count was too many.
 */
export function numberFieldText(raw, max) {
    return String(raw ?? "")
        .replace(/[^0-9]/g, "")
        .slice(0, String(max).length + 1);
}

/**
 * What a button is while the form it stands in waits on its submission (0f Working,
 * #469): `"working"` for the one doing the work, `"locked"` for every other button of
 * that form, and null for one with nothing to wait on.
 *
 * THE ONE THAT SUBMITS IS THE WORK BEING DONE. A dialog hands its frame `busy` while its
 * submission is in flight and the frame hands it to everything it holds, so the form's
 * submit draws 0f's Working — whatever was pressed to send it, the submit or Enter in a
 * field — and every other control locks with it. A button outside such a form is what its
 * own `busy` says, which is how the sign-in steps have it (#473). A disabled button is
 * neither: it cannot act, and it does not hold focus to keep.
 *
 * NEITHER STATE IS DISABLED, AND THAT IS THE POINT OF THEM. A control disabled under the
 * reader's press gives up the focus it holds, which left focus on the document when the
 * dialogs' commitments were disabled while they sent (#458); a working or a locked button
 * keeps it, and turns the press away instead.
 *
 * A DIALOG CAN WAIT ON AN ACTION THAT IS NOT ITS SUBMIT (1l, #527): an edit's `Discontinue`
 * writes the row as it stands and closes. Then `formBusy` is `"action"`, the action says it is
 * working with its own `busy`, and every other button locks — the submit too, which did
 * nothing and so draws no Working.
 */
export function buttonBusyState({ busy = false, formBusy = false, submits = false, disabled = false }) {
    if (disabled) return null;
    if (busy || (formBusy === true && submits)) return "working";
    if (formBusy) return "locked";
    return null;
}

/** How far PageUp and PageDown move through a select-only combobox's options. */
const PAGE_STEP = 10;

/**
 * What a key does to a select-only combobox, as the Authoring Practices' action names —
 * or null when the key is not the combobox's.
 *
 * CLOSED, the four that open it are the arrows, Enter and Space; Home and End open it and
 * move; a printable character opens it and searches. OPEN, the arrows and the page keys
 * move, Enter, Space and Alt+Up choose and close, and Escape closes and chooses nothing.
 * Tab is not here: the component closes and chooses on blur, which is what the pattern
 * does with it, so Tab leaves as it always does.
 */
export function selectOnlyKey({ key, altKey = false, ctrlKey = false, metaKey = false }, open) {
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) return "open";
    if (key === "Home") return "first";
    if (key === "End") return "last";
    if (key === "Backspace" || key === "Clear" || (key.length === 1 && key !== " " && !altKey && !ctrlKey && !metaKey)) {
        return "type";
    }
    if (!open) return null;
    if (key === "ArrowUp" && altKey) return "closeSelect";
    if (key === "ArrowDown" && !altKey) return "next";
    if (key === "ArrowUp") return "previous";
    if (key === "PageUp") return "pageUp";
    if (key === "PageDown") return "pageDown";
    if (key === "Escape") return "close";
    if (key === "Enter" || key === " ") return "closeSelect";
    return null;
}

/**
 * What a key does to a select-only combobox whose list takes several values (#520) — a
 * filter chip over the category list (1a). The pattern's keys but where it chooses: Enter and
 * Space take or give back the option under visual focus and leave the list open, since
 * several may be taken, where a one-value choice chooses and closes; Alt+Up closes and takes
 * nothing. The Authoring Practices have no multi-value select-only combobox, so this is the
 * one departure, and it is the listbox's own multi-select key moved onto the combobox.
 */
export function multiSelectKey(event, open) {
    const action = selectOnlyKey(event, open);
    if (action !== "closeSelect") return action;
    return event.key === "ArrowUp" ? "close" : "toggle";
}

/**
 * The option a movement lands on, out of `last + 1` of them, from `current` — which is
 * -1 while nothing holds visual focus, and then the first step down reaches the first.
 * The select-only pattern stops at the ends rather than wrapping.
 */
export function movedIndex(current, last, action) {
    switch (action) {
        case "first":
            return 0;
        case "last":
            return last;
        case "previous":
            return Math.max(0, current - 1);
        case "next":
            return Math.min(last, current + 1);
        case "pageUp":
            return Math.max(0, current - PAGE_STEP);
        case "pageDown":
            return Math.min(last, current + PAGE_STEP);
        default:
            return current;
    }
}

/**
 * Which option a typed search lands on: the first label beginning with it, searching
 * from `start` and wrapping round — or, for a search that is one letter pressed again
 * and again, the next label beginning with that letter, which is how pressing `P` twice
 * reaches the second job that starts with P. -1 when nothing matches.
 */
export function typeaheadIndex(labels, search, start = 0) {
    const from = Math.max(0, Math.min(start, labels.length));
    const ordered = [...labels.slice(from), ...labels.slice(0, from)];
    const begins = (text) => ordered.find((label) => String(label).toLowerCase().startsWith(text.toLowerCase()));
    const found = begins(search);
    if (found !== undefined) return labels.indexOf(found);
    const letters = search.split("");
    if (letters.length > 0 && letters.every((letter) => letter === letters[0])) {
        const again = begins(letters[0]);
        if (again !== undefined) return labels.indexOf(again);
    }
    return -1;
}

/**
 * Which list an editable combobox shows (#555). A field handed `every`, the whole of what it
 * offers, shows that from the moment its list opens until something is typed, and again once
 * what is typed is emptied, since nothing is left to narrow by; otherwise, and in a field with
 * no whole list, the `suggestions` for what is typed. `narrowing` is whether something has been
 * typed since the list last opened, and `value` what the field holds.
 */
export function comboboxList({ every, suggestions, narrowing, value }) {
    return every && !(narrowing && value !== "") ? every : suggestions;
}

/**
 * What a key does to an editable combobox with list autocomplete and manual selection,
 * or null when the key belongs to the textbox — and then its default runs.
 *
 * `shown` is whether the list is on screen, `active` the option holding visual focus (-1
 * while the textbox holds it) and `count` how many options there are. The answer says
 * whether the list shows, which option is active, which one is accepted into the textbox,
 * and whether the key's own default is stopped. Down enters the list at its first option
 * and Up at its last, and both wrap once inside it; Alt with either shows the list and
 * moves nothing. Enter and Tab accept the active option, Enter keeping it from submitting
 * the form and Tab still leaving. Escape shuts a list that is showing. Home, End and the
 * side arrows hand visual focus back to the textbox and move its caret as they always do.
 */
export function editableComboboxKey({ key, altKey = false }, { shown, active, count }) {
    switch (key) {
        case "ArrowDown":
            if (count === 0) return null;
            if (altKey) return { shown: true, active, stop: true };
            return { shown: true, active: active < 0 || active >= count - 1 ? 0 : active + 1, stop: true };
        case "ArrowUp":
            if (count === 0) return null;
            if (active >= 0) return { shown: true, active: active === 0 ? count - 1 : active - 1, stop: true };
            return { shown: true, active: altKey ? -1 : count - 1, stop: true };
        case "Enter":
            if (shown && active >= 0) return { shown: false, active: -1, accept: active, stop: true };
            return shown ? { shown: false, active: -1, stop: false } : null;
        case "Tab":
            if (!shown) return null;
            return active >= 0
                ? { shown: false, active: -1, accept: active, stop: false }
                : { shown: false, active: -1, stop: false };
        case "Escape":
            return shown ? { shown: false, active: -1, stop: true } : null;
        case "Home":
        case "End":
        case "ArrowLeft":
        case "ArrowRight":
            return active >= 0 ? { shown, active: -1, stop: false } : null;
        default:
            return null;
    }
}

/**
 * What a key does in the search a dialog is built around (0f Field, #520) — the registration's
 * first step (1b) — or null when the key belongs to the textbox.
 *
 * THE EDITABLE COMBOBOX WITH LIST AUTOCOMPLETE AND MANUAL SELECTION, ITS LIST ALWAYS SHOWN.
 * The results stand under the field the whole time, so nothing opens or shuts them, and none
 * holds visual focus until Down or Up puts it on one — the component's to say, as `active` —
 * moving through them and wrapping, entering at the first and the last from the field. Enter
 * takes the one held, or the one result left when none is (#522): 1b draws a typed search
 * with no result shaded, so the first no longer holds visual focus by itself as it did from
 * #520, and Enter over several with none held takes nothing. Enter is stopped either way,
 * since a search submits nothing. Two keys are left alone where the pattern would take them:
 * Escape is the dialog's, which closes it, and Tab never takes a result, because the filters
 * after the field in the row are where Tab goes next.
 */
export function searchResultsKey({ key }, { active, count }) {
    switch (key) {
        case "ArrowDown":
            if (count === 0) return null;
            return { active: active < 0 || active >= count - 1 ? 0 : active + 1 };
        case "ArrowUp":
            if (count === 0) return null;
            return { active: active <= 0 ? count - 1 : active - 1 };
        case "Enter":
            if (active >= 0 && active < count) return { accept: active };
            return { accept: count === 1 ? 0 : null };
        default:
            return null;
    }
}

/**
 * What a key does on a chip of a group of chips taking one value (0l, 1b; #520) — the Authoring
 * Practices' radio group — or null when the key is not the group's. Every arrow moves to the
 * next chip or the previous one, wrapping at the ends, and chooses it as it arrives; Space
 * chooses the chip that holds focus, which matters only for a group nothing is chosen in yet.
 * Tab is not here: the group is one stop, on the chip chosen, or on the first while none is.
 */
export function radioKey({ key }) {
    if (key === "ArrowDown" || key === "ArrowRight") return "next";
    if (key === "ArrowUp" || key === "ArrowLeft") return "previous";
    if (key === " ") return "check";
    return null;
}

/**
 * What a key does on a menu button while its menu is shut — the item the menu opens on —
 * or null when the key is not the pattern's (#478).
 *
 * Down opens it on the first item and Up on the last. Enter and Space are not here: they
 * are the button's own click, which opens the menu on its first item as a press does, and
 * says it came from the keys (`clickFromKeys`, below).
 */
export function menuButtonKey({ key }) {
    if (key === "ArrowDown") return "first";
    if (key === "ArrowUp") return "last";
    return null;
}

/**
 * Whether the click that opened a menu came from the keys (#578). Enter and Space are the
 * button's own click (above), and no press stands behind it, so it counts none: `detail` is 0
 * for it and the number of presses for a press, a tap among them. The menu shows where focus
 * is under a finger only when this says so, or a key moved it (`Menu.js`). A screen reader's
 * activation may reach the button as a click of 0 too, and then opens the menu showing focus as
 * a key does; none has been seen to.
 */
export function clickFromKeys({ detail }) {
    return detail === 0;
}

/**
 * What a click on the button that opened a menu does (#607): `"close"` where the menu was open as
 * the press began or is open still, and `"open"` where it was not. The rail's toggle asks it of its
 * Panel too.
 *
 * A PRESS THAT BEGINS ON AN OPEN MENU'S BUTTON CLOSES IT, WHATEVER THE BROWSER DID WITH FOCUS ON THE
 * WAY. A menu closes as focus leaves it for anything but itself and its button (`ActionMenu`), and a
 * press moves focus as the button goes down, before its `click`. Chrome moves it to the button,
 * which the menu lets through, so the click found the menu open and closed it. Safari gives a
 * pressed button no focus: it takes focus off the menu's item and puts it nowhere, so the menu
 * closed as the button went down, and the same press's click found it shut and opened it again —
 * `More actions` on Soo's phone, and every menu button at a desk in Safari. So the button notes
 * whether its menu was open as the press begins (`pointerdown`, which comes before focus moves),
 * and its click closes what was open then. `byKeys` is the click's word that no press stands behind
 * it (`clickFromKeys`): Enter and Space reach the button only while its menu is shut, since an open
 * menu holds the keys, so what a press that never clicked left noted is not theirs to read.
 */
export function openerPress({ open, openAtPress, byKeys }) {
    return open || (openAtPress && !byKeys) ? "close" : "open";
}

/**
 * What a key does inside an open menu, which holds DOM focus on one of its items, as
 * the pattern's action names — or null when the key is not the menu's (#478).
 *
 * Down and Up move and wrap, Home and End jump to the ends, and a printable character
 * searches. Escape closes the menu and hands focus back to its button. Tab is `leave`:
 * the menu closes and focus goes on as Tab sends it, which is the pattern's rule for a
 * menu outside a menubar — the component lets the key run and closes as focus leaves.
 * Enter and Space are not here, because each item is a button and activates itself.
 */
export function menuKey({ key, altKey = false, ctrlKey = false, metaKey = false }) {
    switch (key) {
        case "ArrowDown":
            return "next";
        case "ArrowUp":
            return "previous";
        case "Home":
            return "first";
        case "End":
            return "last";
        case "Escape":
            return "close";
        case "Tab":
            return "leave";
        default:
            return key.length === 1 && key !== " " && !altKey && !ctrlKey && !metaKey ? "type" : null;
    }
}

/** The item a movement lands on, out of `count` of them: a menu wraps at both ends. */
export function menuIndex(current, count, action) {
    switch (action) {
        case "first":
            return 0;
        case "last":
            return count - 1;
        case "next":
            return (current + 1) % count;
        case "previous":
            return (current - 1 + count) % count;
        default:
            return current;
    }
}

/**
 * Where a list opens from what opened it (Invoices 0a.29 to 0a.33 and 0a.44, #706): the side it
 * stands on, whether it opens upward, and the room it may take there. `opener` is the opener's box
 * and `list` the list's own width and height as it shows, the lane it stops at counted; `screen` is
 * the viewport's, never a dialog's, whose edge is no limit either way (0a.33, 0a.44); `offset` is
 * the 6 between the two.
 *
 * ACROSS, BY WHERE THE OPENER SITS IN ITS ROW (0a.32). A list from a field takes the field's width
 * and stands under it (`field`, 0a.29, 0a.30); one from a button stands on the button's left edge
 * (`start`), and one from a button gathered at the right end of its row lines its right edge up with
 * the button's (`end`) — the sort's, and 1b's `Type` and `Category`. A `start` list turns to the
 * button's right end only where its own width would carry it past the screen's right edge (0a.33),
 * which is judged as it opens and never fixed per button, since a list's width follows the options
 * a base holds. An `end` list never turns. Until #706 a filter chip's list turned at the edge of a
 * dialog holding it as well, and a picker's never turned.
 *
 * DOWN, OR UP WHERE DOWN RUNS PAST THE SCREEN'S FOOT (0a.44), 6 above the opener as below it. Where
 * it fits on neither side it opens on the side with more room and stops there, scrolling in it —
 * the spec draws no such list, and this keeps one under its opener whenever under has the room, as
 * every list stood until #706, when it stopped at the room under its opener whatever was above.
 */
export function listPlacement({ opener, list, screen, align, offset }) {
    const fromEnd = align === "end" || (align === "start" && opener.left + list.width > screen.width);
    // An opener reaching past the foot leaves nothing under it; over it, a list opens only into
    // more room than that, so never into less than nothing.
    const below = Math.max(0, screen.height - opener.bottom - offset);
    const above = opener.top - offset;
    const upward = list.height > below && above > below;
    return { fromEnd, upward, room: upward ? above : below };
}
