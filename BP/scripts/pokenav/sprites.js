/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Sprites for spawn entries, asked in batches (`sprites` takes up to 64). One
 * Pokémon the API refuses (a form it doesn't know) must not leave the whole
 * screen empty: a failed batch is asked one by one, a failed one again
 * without its form, and one that still fails gets no sprite (the cell then
 * shows the broken model, as the mod does when a model can't be drawn).
 */

import { cobblemon } from "../addon.js";

const BATCH = 64;

async function one(entry) {
  try {
    return (await cobblemon.sprites([{ species: entry.species, form: entry.form ?? undefined }])).sprites[0]?.sprite ?? null;
  } catch {
    if (!entry.form) return null;
    try {
      return (await cobblemon.sprites([{ species: entry.species }])).sprites[0]?.sprite ?? null;
    } catch {
      return null;
    }
  }
}

/** The sprite path of each entry (`{ species, form }`), in order; `null` where there's none. */
export async function spritesFor(entries) {
  const result = [];
  for (let i = 0; i < entries.length; i += BATCH) {
    const batch = entries.slice(i, i + BATCH);
    try {
      const { sprites } = await cobblemon.sprites(batch.map((e) => ({ species: e.species, form: e.form ?? undefined })));
      result.push(...batch.map((_, k) => sprites[k]?.sprite ?? null));
    } catch (err) {
      console.warn(`[cobblenav] sprites: ${err?.message ?? err}; asking one by one`);
      for (const entry of batch) result.push(await one(entry));
    }
  }
  return result;
}
