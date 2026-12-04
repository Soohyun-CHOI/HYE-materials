// The one line a screen or a sentence names an item by, and a material by (#629, #722) — and what
// an item copies off the material it names, as it is picked and as its order is generated (#723).
//
// AN ITEM NAMES ITS MATERIAL BY A LINK SINCE #723. A request's item, a delivery's and a request to
// a GC each pick a row of the materials catalog (`lib/materialPick.js`) and link it, so nothing
// compares what two items are to find their material any more: the material is the row picked.
// From #356 to #723 this file held the HQ tree's identity — the category's leaf code, the size, the
// maker and the unit, compared a way each — that `upsertMaterial` found or made a material by, and
// it went with the tree.
//
// THE COPIES STAY, AND ARE THE CATALOG'S. Every item table keeps a frozen copy of what an item is —
// `Item Name`, `Size`, `Maker`, and on an order `Material Specification` and `Part Number` — which a
// screen draws and the order document prints, and which a correction to the catalog never moves.
// `materialCopy` is what an item copies as it is picked, and `orderedItemCopy` what an order copies
// as it is generated; `itemLabel` draws either, and an earlier item's typed copies, in one line.
//
// Offline-safe: every import spells its extension.

import { composeMaterialName } from "./materialCatalog.js";

/**
 * The one line an item is named by on a screen or in a sentence (#629): its name and its size, then
 * a comma and its specification, then a comma and its maker, then its part number in parentheses —
 * `Ball Valve 2"`, `Ball Valve 2", Kitz`, `Ball Valve 2", CF8M, Kitz (B-200)` — each part left out
 * where it is blank, with what stands before it. "" when all are, so a caller says its own `—` or
 * `That item`.
 *
 * THE CATALOG'S RULE, SO AN ORDERED ITEM'S LINE IS ITS MATERIAL'S NAME (#723). An order copies its
 * material's description as `Item Name` beside the size, specification, maker and part number
 * (`orderedItemCopy`), and this joins them by `lib/materialCatalog.js:composeMaterialName`, the
 * formula's twin — so a PO detail's one column reads `Material Name` as it stood when the order was
 * made. A request's item copies the name whole, its other parts blank, and reads it as it is; and
 * an item from before the catalog has no specification or part number, so it reads as it always
 * has, `{Item Name} {Size}, {Maker}`. Until #723 this joined the name, the size and the maker alone.
 *
 * THE ASSET CATALOG'S SHAPE, ONE AXIS OVER. `lib/assetCategory.js` names an item
 * `{Level 3} {Size}, {Maker} ({Part Number})`, and a reader of this app meets both.
 */
export function itemLabel(item) {
    const { itemName, size, specification, maker, partNumber } = item ?? {};
    return composeMaterialName({ description: itemName, size, specification, maker, partNumber });
}

/**
 * The one line a MATERIAL is named by (#722): a row of the materials catalog by its own
 * `Material Name`, which carries its size, its maker and its part number in the catalog's order
 * (`lib/materialCatalog.js`), and a material made before the catalog by `itemLabel` over its
 * `Item Name`, size and maker, as before. A catalog row has no `Item Name`, so `itemLabel` would
 * name it by its size and maker alone.
 */
export function materialNameOf(material) {
    return material?.materialName ? material.materialName : itemLabel(material);
}

/**
 * What an item copies off the material it names as it is picked (#722, #723): the link, its name as
 * `Item Name`, and its unit — `Size` and `Maker` blank, since the name says both. A material made
 * before the catalog, which a GC's number can still stand for (#699), copies its own `Item Name`,
 * size and maker instead, as items named it then. The one rule the request, the delivery and the
 * request to a GC write their copies by; `lib/gcMaterialCode.server.js:materialFacts` held it from
 * #722 until #723 made it every writer's.
 */
export function materialCopy(material) {
    const named = Boolean(material?.materialName);
    return {
        materialRecordId: material?.id ?? null,
        itemName: named ? material.materialName : (material?.itemName ?? ""),
        size: named ? "" : (material?.size ?? ""),
        maker: named ? "" : (material?.maker ?? ""),
        unit: material?.unit ?? "",
    };
}

/**
 * What a delivery item, an invoice item or a screen's row copies off an ORDERED item to name it
 * (#723): `Item Name`, `Size` and `Maker`, the three every item table holds. An ordered item made
 * from a catalog row keeps its specification and its part number in fields no other item table
 * has, so one carrying either copies its whole line as `Item Name` and the size and the maker
 * blank, as a request's item copies its material's name (`materialCopy`). `itemLabel` reads the
 * copy as it reads the ordered item, so the line is the same on every screen that names it.
 */
export function orderedItemText(item) {
    if (!item?.specification && !item?.partNumber) {
        return { itemName: item?.itemName ?? "", size: item?.size ?? "", maker: item?.maker ?? "" };
    }
    return { itemName: itemLabel(item), size: "", maker: "" };
}

/**
 * What an ordered item copies off its catalog material as the order is generated (#723): the
 * description as `Item Name`, and the size, specification, maker and part number, each in its own
 * field — so the order document prints them in its own columns and the order keeps what it was
 * made with, whatever the catalog says later. Null for a material made before the catalog, which
 * has no description to split: its ordered item copies the request item's copies, as before.
 */
export function orderedItemCopy(material) {
    if (!material?.materialId) return null;
    return {
        itemName: material.description ?? "",
        size: material.size ?? "",
        specification: material.specification ?? "",
        maker: material.maker ?? "",
        partNumber: material.partNumber ?? "",
    };
}
