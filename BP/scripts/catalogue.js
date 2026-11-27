/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * `SpawnDataCatalogue`: the spawn entries each player has come across. An
 * entry is catalogued when a wild Pokémon from it spawns for the player
 * (`POKEMON_ENTITY_SPAWN`, `BOBBER_SPAWN_POKEMON_POST`: the API's
 * `wild_spawned`) or when the player encounters one (`POKEMON_ENCOUNTERED`:
 * battle, throw, scan). With `hideConditionsOfUnknownSpawns` (on by default)
 * the spawn details only show the conditions of catalogued entries.
 *
 * Kept per player in a dynamic property, as the mod keeps it in the player's
 * saved data.
 */

import { system, world } from "@minecraft/server";
import { onCobblemonEvent } from "./cobblemon-bedrock-api.js";
import { cobblemon } from "./addon.js";

const PROPERTY = "cobblenav:spawn_catalogue";

/** player id → catalogued entry ids. */
const cache = new Map();

/**
 * A dynamic property holds about 32 KB, and every entry (`grant all`) is more:
 * the ids are saved comma-separated in chunks, `cobblenav:spawn_catalogue`
 * then `_1`, `_2`… (ids have no commas).
 */
const CHUNK = 30000;
const chunkKey = (i) => (i === 0 ? PROPERTY : `${PROPERTY}_${i}`);

function load(player) {
  let ids = cache.get(player.id);
  if (ids) return ids;
  ids = new Set();
  try {
    const chunks = [];
    for (let i = 0; ; i++) {
      const raw = player.getDynamicProperty(chunkKey(i));
      if (typeof raw !== "string") break;
      chunks.push(raw);
    }
    // Joined before splitting: an id can be cut between two chunks. The first
    // versions saved a JSON array in the first key.
    const text = chunks.join("");
    const list = text.startsWith("[") ? JSON.parse(text) : text.split(",");
    for (const id of list) if (id) ids.add(id);
  } catch {
    // Unreadable: start over.
  }
  cache.set(player.id, ids);
  return ids;
}

function save(player, ids) {
  try {
    const text = [...ids].join(",");
    let i = 0;
    for (let at = 0; at < text.length; at += CHUNK, i++) player.setDynamicProperty(chunkKey(i), text.slice(at, at + CHUNK));
    if (i === 0) player.setDynamicProperty(chunkKey(i++), "");
    // Drop chunks left over from a longer catalogue.
    while (typeof player.getDynamicProperty(chunkKey(i)) === "string") player.setDynamicProperty(chunkKey(i++), undefined);
  } catch (err) {
    console.warn(`[cobblenav] could not save the catalogue: ${err}`);
  }
}

/** Whether the player has catalogued this spawn entry. */
export function isCatalogued(player, entryId) {
  return load(player).has(entryId);
}

/** Catalogues entries for the player. Returns true if any is new. */
export function catalogue(player, ...entryIds) {
  const ids = load(player);
  const before = ids.size;
  for (const id of entryIds) if (id) ids.add(id);
  if (ids.size === before) return false;
  save(player, ids);
  return true;
}

function playerById(id) {
  return world.getAllPlayers().find((p) => p.id === id);
}

onCobblemonEvent("wild_spawned", (e) => {
  const player = e.player && playerById(e.player.id);
  if (player) catalogue(player, e.pokemon.entryId);
});

onCobblemonEvent("pokemon_encountered", (e) => {
  const player = playerById(e.player.id);
  if (player) catalogue(player, e.pokemon.entryId);
});

world.afterEvents.playerLeave.subscribe((e) => cache.delete(e.playerId));

/** Removes one entry, or every entry with `null`. Returns true if something changed. */
export function revoke(player, entryId) {
  const ids = load(player);
  const changed = entryId == null ? ids.size > 0 : ids.delete(entryId);
  if (entryId == null) ids.clear();
  if (changed) {
    save(player, ids);
  }
  return changed;
}

/** The player's catalogued entry ids. */
export function catalogued(player) {
  return [...load(player)];
}

// —— `/pokenav catalogue` (CatalogueCommand), as a script event ——
//
// `/scriptevent cobblenav:catalogue <args>` acts on whoever runs it; for
// another player, `/execute as <player> run scriptevent cobblenav:catalogue …`.
//   grant id <entry id>   revoke id <entry id>   revoke all   list
// `grant id` only takes entries that exist; `grant species <species>` and
// `grant all` catalogue every entry of a species or every entry (`spawnEntries`).
system.afterEvents.scriptEventReceive.subscribe((e) => {
  if (e.id !== "cobblenav:catalogue") return;
  const player = e.sourceEntity;
  if (player?.typeId !== "minecraft:player") return;
  const [action, kind, value] = e.message.trim().split(/\s+/);
  if (action === "list") {
    // As the mod: the name, a rule, the ids, a rule.
    player.sendMessage(player.name);
    player.sendMessage("------");
    player.sendMessage(catalogued(player).join(", ") || " ");
    player.sendMessage("------");
  } else if (action === "grant" && kind === "id" && value) {
    // `grantById`: only an entry that exists.
    void cobblemon.spawnEntries().then(({ ids }) => ids.includes(value) && catalogue(player, value));
  } else if (action === "revoke" && kind === "id" && value) {
    revoke(player, value);
  } else if (action === "revoke" && kind === "all") {
    revoke(player, null);
  } else if (action === "grant" && kind === "species" && value) {
    void cobblemon.spawnEntries(value.toLowerCase()).then(({ ids }) => catalogue(player, ...ids));
  } else if (action === "grant" && kind === "all") {
    void cobblemon.spawnEntries().then(({ ids }) => catalogue(player, ...ids));
  }
});
