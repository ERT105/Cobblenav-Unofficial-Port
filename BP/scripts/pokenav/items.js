/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The add-on's items, shared by the script and `tools/gen-items.mjs` (which
 * writes `BP/items/` and `RP/textures/item_texture.json`). No
 * `@minecraft/server` imports: Node reads this file too.
 */

/** `PokenavModelType`, in the mod's order. */
export const POKENAV_MODELS = [
  "base",
  "white",
  "light_gray",
  "gray",
  "black",
  "brown",
  "red",
  "orange",
  "yellow",
  "lime",
  "green",
  "cyan",
  "light_blue",
  "blue",
  "purple",
  "magenta",
  "pink",
  "gholdengo",
  "wanderer",
];

/** `Pokenav.BASE_REGISTRY_KEY` + model. */
export const POKENAV_ITEMS = POKENAV_MODELS.map((model) => `cobblenav:pokenav_item_${model}`);

/** `Pokefinder` colors, in the mod's order. */
export const POKEFINDER_COLORS = ["black", "blue", "green", "pink", "red", "white", "yellow"];
export const POKEFINDER_ITEMS = POKEFINDER_COLORS.map((color) => `cobblenav:pokefinder_item_${color}`);

/**
 * Creative inventory groups (`item_catalog/crafting_item_catalog.json`): the
 * group's name is also its lang key, and its first item is its icon.
 */
export const ITEM_GROUPS = {
  pokenav: "cobblenav:itemGroup.name.pokenav",
  pokefinder: "cobblenav:itemGroup.name.pokefinder",
};

/** Every item: id, texture (in `textures/cobblenav/items/`), name key, stack size, creative category and group. */
export const ITEMS = [
  // `Pokenav`: stacks to 1, named `item.cobblenav.pokenav_item` whatever the model.
  ...POKENAV_MODELS.map((model) => ({
    id: `cobblenav:pokenav_item_${model}`,
    texture: `pokenav_item_${model}`,
    name: "item.cobblenav.pokenav_item",
    stack: 1,
    category: "equipment",
    group: ITEM_GROUPS.pokenav,
  })),
  // `OLD_POKENAV`: a plain item that stacks to 16 (a crafting ingredient).
  { id: "cobblenav:pokenav_item_old", texture: "pokenav_item_old", name: "item.cobblenav.pokenav_item_old", stack: 16, category: "items" },
  // `Pokefinder`: stacks to 1, named `item.cobblenav.pokefinder_item` whatever the color.
  // Its radar shows with it in either hand, so it can go in the off hand.
  ...POKEFINDER_COLORS.map((color) => ({
    id: `cobblenav:pokefinder_item_${color}`,
    texture: `pokefinder_item_${color}`,
    name: "item.cobblenav.pokefinder_item",
    stack: 1,
    category: "equipment",
    group: ITEM_GROUPS.pokefinder,
    offhand: true,
  })),
  // `Fishingnav`: stacks to 1.
  { id: "cobblenav:fishingnav_item", texture: "fishingnav_item", name: "item.cobblenav.fishingnav_item", stack: 1, category: "equipment" },
];
