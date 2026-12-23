/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Generates `BP/items/*.json`, `BP/item_catalog/crafting_item_catalog.json`
 * (the creative inventory groups) and `RP/textures/item_texture.json` from the
 * item list in `BP/scripts/pokenav/items.js`.
 *
 * Usage: `node tools/gen-items.mjs`
 */

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ITEMS } from "../BP/scripts/pokenav/items.js";
import { itemTags } from "./gen-recipes.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function genItems() {
  const dir = join(ROOT, "BP", "items");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const atlas = {};
  const tags = itemTags();
  for (const item of ITEMS) {
    const icon = item.id.replace(":", "_");
    atlas[icon] = { textures: `textures/cobblenav/items/${item.texture}` };
    const def = {
      format_version: "1.21.60",
      "minecraft:item": {
        description: { identifier: item.id, menu_category: { category: item.category, ...(item.group ? { group: item.group } : {}) } },
        components: {
          "minecraft:icon": icon,
          "minecraft:max_stack_size": item.stack,
          "minecraft:display_name": { value: `%${item.name}` },
          ...(item.offhand ? { "minecraft:allow_off_hand": true } : {}),
          // The mod's item tags, used by the recipes.
          ...(tags[item.id] ? { "minecraft:tags": { tags: tags[item.id] } } : {}),
        },
      },
    };
    writeFileSync(join(dir, `${item.id.split(":")[1]}.json`), JSON.stringify(def, null, 2) + "\n", "utf8");
  }
  writeCatalog();
  const textures = { resource_pack_name: "cobblenav", texture_name: "atlas.items", texture_data: atlas };
  writeFileSync(join(ROOT, "RP", "textures", "item_texture.json"), JSON.stringify(textures, null, 2) + "\n", "utf8");
  console.log(`items: ${ITEMS.length}`);
}

/** The creative inventory groups: each item with a `group`, grouped by category and group, the first item as the icon. */
function writeCatalog() {
  const categories = new Map();
  for (const item of ITEMS.filter((i) => i.group)) {
    const groups = categories.get(item.category) ?? new Map();
    categories.set(item.category, groups);
    groups.set(item.group, [...(groups.get(item.group) ?? []), item.id]);
  }
  const catalog = {
    format_version: "1.21.60",
    "minecraft:crafting_items_catalog": {
      categories: [...categories].map(([category, groups]) => ({
        category_name: category,
        groups: [...groups].map(([name, ids]) => ({ group_identifier: { icon: ids[0], name }, items: ids })),
      })),
    },
  };
  const dir = join(ROOT, "BP", "item_catalog");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "crafting_item_catalog.json"), JSON.stringify(catalog, null, 2) + "\n", "utf8");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) genItems();
