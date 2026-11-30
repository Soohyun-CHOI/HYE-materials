"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { focusFellFromPage } from "@/lib/dialogFrame";
import { NAVIGATION_COPY as COPY, NAVIGATION_SECTIONS, currentOf, drawsRail } from "@/lib/navigation";
import { WORDMARK } from "@/lib/productName";
import Icon from "./Icon";
import { useOpenerPress } from "./Menu";
import RailAccount from "./RailAccount";
import { canHoldFocus, focusPageHeading } from "./DialogFrame";
import { SCROLL_LANE } from "./scrollLane";
import { useTooltip } from "./Tooltip";

/*
 * The rail, and the column it holds a screen in — Claude Design's 0m, "the frame every
 * screen sits in" (#460). `docs/notes/tools.md`'s `The navigation` has what was weighed
 * and measured for it.
 *
 * THE ROOT LAYOUT CALLS IT, AND IT STANDS BESIDE EVERY SCREEN BUT THE SIGN-IN STEPS (#258).
 * Until then the assets layout called it and the materials screens were not under it,
 * since each held a width container of its own; #258 gathered those into the one box a
 * screen the design has not drawn stands in (`UndrawnPage.js`), and the call moved up.
 * A root layout cannot know which page is below it, so this reads the address for both of
 * its answers — which section is current, and whether to stand beside the screen at all:
 * on a sign-in step (`lib/navigation.js:drawsRail`) it hands back the step as it is, inside
 * the frame `app/login/layout.js` draws, with nothing of its own around it. A layout is
 * kept across navigations, so the rail goes as a reader signs out and comes as a step
 * leads on.
 *
 * THE MATERIALS SECTIONS ARE ON IT WHERE THEIR SCREENS ARE OPEN (`lib/openScreens.js`,
 * #542, #631) — every build but production's — and the office's forms stand beside it with
 * no section current until `Office` joins it with the screen it opens (#486).
 *
 * FROM THE 1280 WINDOW THE EXPANDED RAIL PUSHES THE SCREEN; BELOW IT, IT COVERS IT AS A
 * PANEL (0m). The breakpoint is Tailwind's `xl`, the design's 1280 at the default text
 * size, and the only place it is spelled is the classes below: the handlers ask how the
 * rail is laid out rather than repeating it. **Nothing lies behind a Panel** — the files
 * as Design sent them on 2026-10-01 took away the wash 0k had drawn there — so the Panel
 * is not modal: the screen beside it still answers, and the Panel goes when the reader
 * presses outside it, moves focus out of it, presses Escape or chooses a section. It
 * never stays open over the screen it took the reader to.
 *
 * BELOW THE PHONE'S EDGE THERE IS NO RAIL. The phone frame draws a top bar in its place
 * — on the asset page, 1j's, with the id and one 48 button — and no rail at any
 * width, so the two never meet: they divide at `max-sm`, the edge every phone name
 * already divides at. The top bar is `TopBar.js` (#463). Below that edge the document
 * scrolls rather than this column, which is at least the screen's height there and lays
 * its screen out down it, so a foot bar can stand at the foot of a page shorter than the
 * screen.
 *
 * THE EXPANDED STATE IS THIS COMPONENT'S, AND NOTHING STORES IT. A layout does not render
 * again on a navigation, so the rail keeps what the reader set across every move between
 * the screens beside it. A reload, a new tab and a scan start collapsed — the design's
 * resting state.
 * Storage only the browser reads would have the server draw the rail collapsed and
 * widen it after hydration, shifting the screen sideways on every load from 1280 up.
 *
 * A COLLAPSED ICON'S TOOLTIP AND ITS NAME ARE ONE STRING. A section's word is its link's
 * `aria-label`, its text — clipped out of sight while the rail is collapsed — and the
 * tooltip beside its icon, all three the one `word` below; the toggle's word is its name
 * and its tooltip alike. The label is written out rather than computed from the text
 * inside the link, so the name and the tooltip are one expression by construction, and
 * `offline/navigation.mjs` reads all three off this file. The tooltip is 0k's: after
 * 360ms, beside the icon, on hover and on keyboard focus, gone on Escape, and only while
 * the rail is collapsed. It is in the top layer, so nothing the rail clips can clip it,
 * and it is hidden from assistive tech, which has the name already. It is `Tooltip.js`'s
 * since #463, which drew a second, above the asset page's `More actions`.
 *
 * AND AT ITS FOOT, THE ACCOUNT (0m, #478) — `RailAccount`, held to the rail's bottom at
 * either width by an auto margin. The caller hands over `account`, the words the page's
 * own read gives (`accountOf`), or null, and then nothing is drawn. Its menu is a
 * popover inside the nav, so a press on the menu is a press inside a Panel and focus in
 * the menu is focus in the rail; an Escape the menu takes is marked handled, so a Panel
 * closes on the next one rather than with the menu.
 *
 * THE FRAME NEVER SCROLLS; THE COLUMN DOES (0i). The column holds the bar, the stable
 * gutter and the chain; how a column ends — its End and its give-back — is the column's,
 * and #463's.
 *
 * AND THE RAIL NEVER PRINTS. A print is a page the browser lays out once, so under
 * `print:` the rail is not drawn and the frame and its column give up the window's height
 * and their own scroll: a column held to the window would print one window of it. A
 * label prints on a page 11 mm wide, where `sm:` does not match and the frame sets no
 * `display` at all. The column does since #463 — a flex column below the phone's edge —
 * and the labels' print rule that makes a dialog's ancestors `display: contents` (#457)
 * outranks it, its selector being the more specific.
 */

// 0m's icons, 16 in a 32 box: each section's shape, by its Lucide name (#502).
const SECTION_ICONS = {
    "purchase-requests": "file-text",
    "purchase-orders": "clipboard-list",
    invoices: "receipt",
    deliveries: "truck",
    // #675 — the design has drawn no Inventory yet; a ledger's book stands in until it does.
    inventory: "book-open",
    assets: "wrench",
    "material-prices": "tag",
};

// The column a screen sits in (0i): it scrolls from the phone's edge up and its lane is
// reserved whether or not the bar shows, the bar drawn `scrollLane.js`'s way. Below the
// phone's edge the document scrolls instead, and the column is at least the screen's height
// and lays out down it, so a screen's foot bar can stand at the foot of a short page (#463).
//
// A LIST IS A SCROLL OF ITS OWN, SO THE COLUMN STEPS ASIDE FOR ONE (#463). 1a and 1d scroll
// in a lane of their own, the whole list with its head held at the top since #519, and pin the
// pager at its foot outside it (`ListFrame.js`) — which the column's own scroll would carry
// away. So a column holding one scrolls nothing and reserves no lane — the list's is the one
// at the window's edge. It is the column's to decide because only the column scrolls itself;
// the list marks its root, and this reads the mark.
//
// WHAT IT SCROLLS STAYS IN IT, SO IT IS WHERE AN ABSOLUTE BOX STANDS (#617). A box placed
// `absolute` with no placed box above it stands against the window's, and the window's
// overflow is not the column's: on an item whose Activity ran past the window, each Activity
// entry's `to` for assistive tech (`sr-only`) stood at its row's place below the fold, out of
// the column's reach, so the document grew to 1774 at 900 and took the browser's own 15 bar,
// moving the screen 7.5 left, which 1f does not draw. Placed, the column holds them.
const COLUMN = [
    "min-w-0 flex-1 sm:relative sm:overflow-y-auto sm:overscroll-y-contain sm:[scrollbar-gutter:stable] print:overflow-visible max-sm:flex max-sm:min-h-dvh max-sm:flex-col",
    "sm:has-[>[data-list-frame]]:overflow-y-hidden sm:has-[>[data-list-frame]]:[scrollbar-gutter:auto]",
    SCROLL_LANE,
].join(" ");

/**
 * FOCUS A SCREEN TAKES AWAY GOES TO ITS HEADING (#519). A press refused on a page drawn while
 * the reader could act comes back as the page drawn for who they are now (#506), and the
 * control pressed — the phone's foot bar, the selection bar's `Print labels`, a row's box — is
 * not on it; a cleared selection makes its bar inert, its clear with it. The browser lets focus
 * fall to the document as it goes, with no event, so the column watches what it holds change —
 * its children, and an element turning disabled, hidden or inert — and asks
 * `lib/dialogFrame.js:focusFellFromPage`, and puts focus where the page begins — what a screen
 * reader names as it lands, and where a dialog's closing puts it (#459). An open dialog keeps
 * its own rule (#469), and a new address is a navigation's to place.
 *
 * A SCREEN THE DESIGN HAS NOT DRAWN IS LEFT AS IT WAS (#258). Focus held inside the box such a
 * screen stands in — the mark `UndrawnPage.js` sets — is not watched, so where it falls is the
 * browser's, as it was before those screens stood in this column: the heading is scrolled to
 * as it takes focus, and a request form whose item row went with its own button would jump to
 * its top.
 *
 * `drawn` is whether the column is on the page: a reader who came in through a sign-in step met
 * the rail with no column, and the watch starts when one is drawn.
 */
function useHeadingWhenFocusFalls(columnRef, drawn) {
    useEffect(() => {
        const column = columnRef.current;
        if (!column) return undefined;
        let held = null;
        let heldAt = null;
        const onFocusIn = (event) => {
            held = event.target.closest?.("[data-undrawn-page]") ? null : event.target;
            heldAt = window.location.pathname;
        };
        // Asked on the frame after what the column holds changed, once for the lot of them.
        let frame = 0;
        const ask = () => {
            frame = 0;
            const fell = focusFellFromPage({
                held: Boolean(held),
                heldCanHold: Boolean(held && canHoldFocus(held)),
                // On the document, or still on the control that can no longer hold it: the
                // browser may report focus there until its own fix-up moves it.
                onDocument: document.activeElement === null || document.activeElement === document.body || document.activeElement === held,
                samePage: heldAt === window.location.pathname,
                dialogOpen: Boolean(document.querySelector("dialog[open]")),
            });
            if (!fell) return;
            held = null;
            focusPageHeading();
        };
        const observer = new MutationObserver(() => {
            if (!frame) frame = window.requestAnimationFrame(ask);
        });
        document.addEventListener("focusin", onFocusIn);
        observer.observe(column, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden", "inert"] });
        return () => {
            document.removeEventListener("focusin", onFocusIn);
            observer.disconnect();
            window.cancelAnimationFrame(frame);
        };
    }, [columnRef, drawn]);
}

/**
 * The rail beside the column `children` render in, or on a sign-in step `children` alone.
 * Whether the reader has it expanded is kept here, so it lasts as long as the layout that
 * holds it.
 */
export default function Rail({ account, children }) {
    const pathname = usePathname();
    const drawn = drawsRail(pathname);
    const columnRef = useRef(null);
    useHeadingWhenFocusFalls(columnRef, drawn);
    const [expanded, setExpanded] = useState(false);
    const navRef = useRef(null);
    const toggleRef = useRef(null);
    const press = useOpenerPress(expanded);
    const tip = useTooltip({ enabled: !expanded });
    const toggleWord = expanded ? COPY.collapse : COPY.expand;

    // A Panel is the expanded rail below the 1280 window, which the classes lay out over
    // the screen rather than beside it — asked of the layout rather than of a breakpoint
    // written a second time.
    const isPanel = useCallback(() => {
        const nav = navRef.current;
        return Boolean(nav) && getComputedStyle(nav).position === "absolute";
    }, []);

    const closePanel = useCallback(() => {
        if (isPanel()) setExpanded(false);
    }, [isPanel]);

    // A Panel goes on a press outside it and on Escape, which hands focus back to the
    // toggle that opened it. From 1280 up the rail is part of the layout and stays. A press
    // on the toggle while the rail is expanded collapses it, in Safari too, where the press
    // takes focus out of a Panel holding it and the Panel goes first (`useOpenerPress`, #607).
    useEffect(() => {
        if (!expanded) return undefined;
        const onPointerDown = (event) => {
            if (!navRef.current?.contains(event.target)) closePanel();
        };
        const onKeyDown = (event) => {
            if (event.key !== "Escape" || event.defaultPrevented || !isPanel()) return;
            setExpanded(false);
            toggleRef.current?.focus();
        };
        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [expanded, closePanel, isPanel]);

    // A sign-in step is drawn whole by its own layout, so it stands where the rail's frame
    // would, directly under `<body>`.
    if (!drawn) return children;

    return (
        <div className="sm:flex sm:h-dvh print:h-auto">
            <div className="relative w-rail shrink-0 max-sm:hidden xl:w-auto print:hidden">
                <nav
                    ref={navRef}
                    aria-label={COPY.rail}
                    data-expanded={expanded ? "" : undefined}
                    // Focus leaving a Panel takes the Panel with it.
                    onBlur={(event) => {
                        if (!navRef.current?.contains(event.relatedTarget)) closePanel();
                    }}
                    className="group absolute inset-y-0 left-0 z-20 flex w-rail flex-col overflow-hidden bg-white p-rail-inset font-ui transition-[width] duration-rail ease-rail after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-divider data-expanded:w-rail-expanded max-xl:data-expanded:shadow-drawer xl:relative xl:h-full"
                >
                    {/* The head stands 4 above the rail's 12, so the toggle's center meets the
                        breadcrumb bar's, and gives the 4 back under it, so the sections keep their
                        place (Invoices 0m.4, #696): the 12 less half of what the bar is taller. The
                        expanded wordmark moves with it. */}
                    <div className="-mt-[calc(var(--spacing-rail-inset)-(var(--height-breadcrumb)-var(--height-control))/2)] mb-[calc(var(--spacing-rail-inset)-(var(--height-breadcrumb)-var(--height-control))/2)] flex shrink-0 items-center gap-[calc(var(--spacing-nav-gap)-(var(--height-control)-var(--size-icon))/2)]">
                        <button
                            ref={toggleRef}
                            type="button"
                            aria-expanded={expanded}
                            aria-label={toggleWord}
                            onPointerDown={press.onPointerDown}
                            onClick={(event) => setExpanded(!press.closes(event))}
                            {...tip.targetProps(toggleWord)}
                            className="flex h-control aspect-square shrink-0 items-center justify-center rounded-control text-foreground-default hover:bg-hover"
                        >
                            <Icon name="panel-left" kind="words" className="size-icon" />
                        </button>
                        {/* The wordmark stays drawn until the rail has closed over it, and is
                            not drawn at all while it is collapsed (0h, 0m). Its first word is
                            set at 700 and the rest at 500 in Ink 2, split where
                            `lib/productName.js` splits it. */}
                        <span className="invisible whitespace-nowrap font-brand text-brand tracking-brand text-foreground-default transition-[visibility] delay-(--transition-duration-rail) duration-0 group-data-expanded:visible group-data-expanded:delay-0">
                            <span className="font-bold">{WORDMARK.lead}</span>
                            <span className="text-foreground-muted">{WORDMARK.rest}</span>
                        </span>
                    </div>
                    {/* The head and the sections part by room alone — 16 and no rule, as the
                        design's final files draw the rail collapsed and expanded alike (0m,
                        #501). */}
                    <ul className="mt-rail-header-stack flex flex-col gap-rail-stack">
                        {NAVIGATION_SECTIONS.map((section) => {
                            const word = COPY.sections[section.key];
                            const current = currentOf(section, pathname);
                            return (
                                <li key={section.key}>
                                    {/* The row is clipped at its own edge, so a collapsed rail shows the
                                        icon and keeps the word as the link's name; the current section
                                        sits on the Face, its icon in Accent and, expanded, its word in
                                        Ink at every row's 500, as the files of 2026-10-27 set it (0c,
                                        #584). Every other row rests at Ink 2, collapsed as expanded,
                                        its icon a rail item's and so its word's ink, which the files
                                        of 2026-11-05 draw where earlier ones set a collapsed row's icon
                                        in Ink 3 (0a Icon box, #614). */}
                                    <Link
                                        href={section.href}
                                        aria-label={word}
                                        aria-current={current}
                                        data-current={current ? "" : undefined}
                                        onClick={() => {
                                            tip.hide();
                                            closePanel();
                                        }}
                                        {...tip.targetProps(word)}
                                        className="group/row flex h-control items-center gap-nav-gap overflow-hidden rounded-control pr-control-inset-x pl-[calc((var(--height-control)-var(--size-icon))/2)] text-body font-medium text-foreground-muted data-current:bg-selected data-current:text-foreground-default not-data-current:hover:bg-hover not-data-current:hover:text-foreground-default"
                                    >
                                        <Icon name={SECTION_ICONS[section.key]} kind={current ? "current" : "words"} className="size-icon shrink-0" />
                                        <span className="whitespace-nowrap">{word}</span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                    {account ? <RailAccount account={account} expanded={expanded} tip={tip} /> : null}
                </nav>
                {tip.element}
            </div>
            <div ref={columnRef} className={COLUMN}>
                {children}
            </div>
        </div>
    );
}
