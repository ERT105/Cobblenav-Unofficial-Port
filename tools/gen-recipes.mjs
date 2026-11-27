/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Converts Cobblenav's recipes (`data/mod/recipe/`) to Bedrock
 * (`BP/recipes/`), and exposes its item tags (`data/mod/tags/`) for
 * `gen-items.mjs`.
 *
 * - `cobblemon:` items → Cobblemon Bedrock's `cooblemon:` ids.
 * - `*_mirrored` recipes are dropped: Bedrock tries shaped recipes mirrored.
 * - Tag ingredients (`#cobblenav:pokenav`) stay tags; the items carry them.
 * - Unlocked (1.20+ recipes need it) by holding any ingredient, as the mod's
 *   recipe book.
 *
 * Usage: `node tools/gen-recipes.mjs`
 */

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(ROOT, "data", "mod");

const itemId = (id) => String(id).replace(/^cobblemon:/, "cooblemon:");

function ingredient(entry) {
  if (entry.tag) return { tag: entry.tag };
  return { item: itemId(entry.item) };
}

/** Item → the Cobblenav tags it has (`data/mod/tags/<name>.json` is `cobblenav:<name>`). */
export function itemTags() {
  const tags = {};
  for (const file of readdirSync(join(SOURCE, "tags")).filter((f) => f.endsWith(".json"))) {
    const tag = `cobblenav:${file.slice(0, -5)}`;
    for (const item of JSON.parse(readFileSync(join(SOURCE, "tags", file), "utf8")).values) (tags[item] ??= []).push(tag);
  }
  return tags;
}

export function genRecipes() {
  const out = join(ROOT, "BP", "recipes");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  // Tag → its items, for the unlock lists.
  const tagItems = {};
  for (const [item, tags] of Object.entries(itemTags())) for (const tag of tags) (tagItems[tag] ??= []).push(item);
  let count = 0;
  for (const file of readdirSync(join(SOURCE, "recipe")).filter((f) => f.endsWith(".json"))) {
    const name = file.slice(0, -5);
    if (name.endsWith("_mirrored")) continue;
    const recipe = JSON.parse(readFileSync(join(SOURCE, "recipe", file), "utf8"));
    const description = { identifier: `cobblenav:${name}` };
    const result = { item: itemId(recipe.result.id), count: recipe.result.count ?? 1 };
    // 1.20+ recipes need unlock data. As the mod's recipe book: unlocked by
    // holding any of the ingredients (a tag counts as each of its items).
    const ingredients = recipe.type === "minecraft:crafting_shaped" ? Object.values(recipe.key) : recipe.ingredients;
    const unlockItems = new Set(ingredients.flatMap((entry) => (entry.tag ? (tagItems[entry.tag] ?? []) : [itemId(entry.item)])));
    const unlock = [...unlockItems].map((item) => ({ item }));
    let bedrock;
    if (recipe.type === "minecraft:crafting_shaped") {
      bedrock = {
        format_version: "1.20.10",
        "minecraft:recipe_shaped": {
          description,
          tags: ["crafting_table"],
          pattern: recipe.pattern,
          key: Object.fromEntries(Object.entries(recipe.key).map(([k, v]) => [k, ingredient(v)])),
          unlock,
          result,
        },
      };
    } else if (recipe.type === "minecraft:crafting_shapeless") {
      bedrock = {
        format_version: "1.20.10",
        "minecraft:recipe_shapeless": { description, tags: ["crafting_table"], ingredients: recipe.ingredients.map(ingredient), unlock, result },
      };
    } else {
      throw new Error(`${file}: unsupported recipe type ${recipe.type}`);
    }
    writeFileSync(join(out, file), JSON.stringify(bedrock, null, 2) + "\n", "utf8");
    count++;
  }
  console.log(`recipes: ${count}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) genRecipes();
