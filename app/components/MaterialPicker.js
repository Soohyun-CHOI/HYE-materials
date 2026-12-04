"use client";

import { Fragment, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button, ChipChoice, FilterChip } from "@/app/components/Controls";
import { DialogActions, DialogBody, DialogFrame, DialogSearch } from "@/app/components/DialogFrame";
import Dot from "@/app/components/Dot";
import { unpackCatalogRow } from "@/lib/materialCatalog";
import {
    MATERIAL_PICK_COPY as COPY,
    catalogCategoryOptions,
    levelRefusals,
    materialRowsOf,
    searchCatalogDescriptions,
    walkMaterialLevels,
} from "@/lib/materialPick";
import { matchedPart } from "@/lib/assetTransition";
import { normalizeItemText } from "@/lib/typedText";

/**
 * The catalog as this page fetched it, shared by every picker on it: one request however many rows
 * a form draws, made as the first picker opens, and made again only after one fails.
 */
let catalogRequest = null;

function loadCatalog() {
    if (!catalogRequest) {
        catalogRequest = fetch("/api/material-catalog")
            .then((response) => {
                if (!response.ok) throw new Error(`material catalog: ${response.status}`);
                return response.json();
            })
            .then(({ categories, rows }) => ({ categories, rows: rows.map(unpackCatalogRow) }))
            .catch((error) => {
                catalogRequest = null;
                throw error;
            });
    }
    return catalogRequest;
}

/**
 * How a material is picked (#723), on every screen that names one: the line of the material picked,
 * and the control that opens the catalog to pick one — `Choose material` while none is, `Change`
 * beside one — over a dialog that picks as Equipment & Tools' Add items picks a kind
 * (`RegistrationDialog`). It replaced `CategoryPicker`, the HQ tree's four lists, on the same
 * screens.
 *
 * THE DIALOG IS ADD ITEMS' OWN PARTS, AND THE OPENER THE DELIVERY'S `Link to an order`. The screens
 * that pick a material are not drawn yet (`UndrawnPage`), so nothing new is drawn for them: the
 * dialog is the design's frame, which any screen may call (`offline/dialog-frame.mjs`), holding the
 * first step's search, its chip and its list and the second step's chips, as Add items holds them
 * at 480 by 490; and the opener is the underlined word `LinkOrderDialog` opens its dialog with,
 * beside the line a picked material is drawn with.
 *
 * THE FIRST STEP SEARCHES THE CATALOG'S DESCRIPTIONS under a category chip, and lists each with
 * where it stands, what found it and what picking it leads to (`searchCatalogDescriptions`).
 * Picking one goes on to the second, which asks its Size, Material Specification, Maker and Part
 * Number in turn, each only among several (`walkMaterialLevels`); a description its words leave
 * one material under is that material as it is picked, and the dialog closes on it. On the second
 * step the line under the title is the description picked, `Back` returns to the list as it was
 * left, and `Choose` takes the material, or says under each level still to choose that it is.
 *
 * INSIDE A FORM, AND SUBMITS NONE. A request's items are fields of the request's form, and the
 * frame draws what it holds in place, so the dialog stands inside that form: nothing in it has a
 * `name`, every button in it is `type="button"` and Enter in the search takes a result or nothing
 * (`DialogSearch`), so it adds nothing to the form's submission and never submits it. The frame is
 * handed no `onSubmit` for the same reason, and is no form of its own.
 *
 * THE CATALOG IS FETCHED AS THE FIRST PICKER OPENS (`GET /api/material-catalog`), and kept for the
 * page; while it is on its way the list's place says so, and if it fails, that it did, and the next
 * opening asks again. `value` is the material picked, the catalog's row or the material a page read
 * with `materialName`, and `onChange` is handed the catalog's row picked, `unpackCatalogRow`'s
 * shape. `label` names the opener for assistive tech, which the row's own column heading does on
 * screen.
 */
export default function MaterialPicker({ value, onChange, label }) {
    const [opening, setOpening] = useState(0);
    const [open, setOpen] = useState(false);
    const name = value?.materialName || "";

    return (
        <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            {name && <span className="min-w-0">{name}</span>}
            <button
                type="button"
                aria-label={label ? `${name ? COPY.change : COPY.open}: ${label}` : undefined}
                onClick={() => {
                    setOpening((count) => count + 1);
                    setOpen(true);
                }}
                className="text-sm underline"
            >
                {name ? COPY.change : COPY.open}
            </button>
            <PickerDialog
                key={opening}
                open={open}
                onClose={() => setOpen(false)}
                onPick={(material) => {
                    setOpen(false);
                    onChange(material);
                }}
            />
        </span>
    );
}

/** The dialog itself, started afresh at each opening. */
function PickerDialog({ open, onClose, onPick }) {
    const [catalog, setCatalog] = useState(null);
    const [failed, setFailed] = useState(false);
    const [typed, setTyped] = useState("");
    const [category, setCategory] = useState("");
    // The description the first step picked, and what the second step chose under it.
    const [picked, setPicked] = useState(null);
    const [chosen, setChosen] = useState({});
    const [pressed, setPressed] = useState(false);
    const words = useDeferredValue(typed);

    // The catalog, asked for as the dialog opens: the page's one request, or its answer kept.
    useEffect(() => {
        if (!open) return undefined;
        let drawn = true;
        loadCatalog().then(
            (loaded) => drawn && setCatalog(loaded),
            () => drawn && setFailed(true)
        );
        return () => {
            drawn = false;
        };
    }, [open]);

    const categoryNames = useMemo(() => new Map((catalog?.categories ?? []).map((each) => [each.code, each.name])), [catalog]);
    const categories = useMemo(() => (catalog ? catalogCategoryOptions(catalog.rows, catalog.categories) : []), [catalog]);
    const results = useMemo(
        () => (catalog ? searchCatalogDescriptions(catalog.rows, { category, typed: words, categoryNames }) : []),
        [catalog, category, words, categoryNames]
    );
    const rows = useMemo(() => (catalog && picked ? materialRowsOf(catalog.rows, picked.key) : []), [catalog, picked]);
    const walk = walkMaterialLevels(rows, chosen);
    const refusals = pressed ? levelRefusals(walk.levels) : {};

    // A description picked takes the material its words leave, where they leave one, and otherwise
    // goes on to the second step opened on what they chose.
    const pick = (result) => {
        const under = materialRowsOf(catalog.rows, result.key);
        const settled = walkMaterialLevels(under, result.chosen).material;
        if (settled) {
            onPick(settled);
            return;
        }
        setPicked(result);
        setChosen(result.chosen);
        setPressed(false);
    };
    const choose = () => {
        if (walk.material) onPick(walk.material);
        else setPressed(true);
    };

    const placeOf = (parts) =>
        parts.length === 0
            ? null
            : parts.map((part, index) => (
                  <Fragment key={index}>
                      {index > 0 && <Dot />}
                      {part}
                  </Fragment>
              ));

    const sentence = (children) => (
        <p className="px-dialog-result-bleed pt-dialog-results-empty-inset-top text-center text-body-sm text-foreground-subtle">{children}</p>
    );
    const typedWords = normalizeItemText(typed);
    const empty = failed
        ? sentence(COPY.failed)
        : !catalog
          ? sentence(COPY.loading)
          : typedWords !== "" &&
            sentence(
                COPY.noneMatches(typedWords, categoryNames.get(category) ?? COPY.anyCategory).map((part) =>
                    typeof part === "string" ? (
                        part
                    ) : (
                        <span key="typed" className="text-foreground-default">
                            {part.typed}
                        </span>
                    )
                )
            );

    const subtitle = picked ? (
        <>
            {picked.description}
            {picked.beside.length > 0 && <span className="ml-gap text-foreground-subtle">{placeOf(picked.beside)}</span>}
        </>
    ) : undefined;

    return (
        <DialogFrame open={open} onClose={onClose} title={COPY.heading} subtitle={subtitle} wide fixed>
            {!picked ? (
                <DialogSearch
                    label={COPY.searchLabel}
                    value={typed}
                    onChange={setTyped}
                    clearLabel={COPY.clearSearch}
                    filters={
                        /* The one chip pulls out by its chevron's side room while it holds nothing,
                           so the chevron's ink meets the edge, as Add items' last chip does (1b). */
                        <div className={category ? "flex" : "-mr-filter-chip-inset-right flex"}>
                            <FilterChip
                                single
                                end
                                lane
                                label={COPY.categoryLabel}
                                options={categories}
                                values={category ? [category] : []}
                                onChange={([code = ""]) => setCategory(code)}
                                clearLabel={COPY.clearCategory}
                            />
                        </div>
                    }
                    results={results.map((result) => ({
                        key: result.key,
                        result,
                        label: result.description,
                        match: matchedPart(result.description, result.named),
                        place: placeOf(result.beside),
                        detail: result.offers ? COPY.offered[result.offers.level](result.offers.count) : "",
                    }))}
                    resultsLabel={COPY.resultsLabel}
                    onPick={({ result }) => pick(result)}
                    empty={empty}
                />
            ) : (
                <>
                    <DialogBody lane>
                        {walk.levels
                            .filter((level) => level.asked)
                            .map(({ level, options, value }) => (
                                <ChipChoice
                                    key={level}
                                    label={COPY.levelLabel[level]}
                                    options={options}
                                    value={value}
                                    onChange={(key) => setChosen((was) => ({ ...was, [level]: key }))}
                                    refusal={value === null ? refusals[level] : undefined}
                                />
                            ))}
                    </DialogBody>
                    <DialogActions
                        leading={
                            <Button variant="ghost" size="md" onClick={() => setPicked(null)}>
                                {COPY.back}
                            </Button>
                        }
                    >
                        <Button variant="secondary" onClick={onClose}>
                            {COPY.cancel}
                        </Button>
                        <Button onClick={choose}>{COPY.choose}</Button>
                    </DialogActions>
                </>
            )}
        </DialogFrame>
    );
}
