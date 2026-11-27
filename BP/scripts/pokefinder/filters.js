/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Pokéfinder's filters (`PokefinderSettings`, `RadarFilter` and its
 * types), kept per player in a dynamic property, as the mod keeps them in the
 * client's settings. A Pokémon passes when every filter passes, or when
 * there are none (`PokefinderSettings.test`).
 *
 * What differs from the mod, because the server only has what the API gives:
 * - Name (`TranslatedNameFilter`): compared with the species id (`Mr. Mime`
 *   and `mr_mime` both match `mrmime`), not with the name in the player's
 *   language, which the server doesn't know.
 * - Properties (`PokemonPropertiesFilter`): the common part of Cobblemon's
 *   properties: a species, `shiny`, `species=`, `shiny=`, `level=` (or a
 *   `min-max` range), `form=` and `alpha=`. Anything else is ignored.
 */

import { cobblemon } from "../addon.js";

const PROPERTY = "cobblenav:pokefinder_settings";

/** @typedef {{ type: "name", names: string[] } | { type: "properties", properties: string } | { type: "label", labels: string[] } | { type: "ev_yield", stats: string[] } | { type: "uncaught" }} RadarFilter */

/** @returns {RadarFilter[]} */
export function loadFilters(player) {
  try {
    const raw = player.getDynamicProperty(PROPERTY);
    return typeof raw === "string" ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFilters(player, filters) {
  try {
    player.setDynamicProperty(PROPERTY, JSON.stringify(filters));
  } catch (err) {
    console.warn(`[cobblenav] could not save the Pokéfinder filters: ${err}`);
  }
}

/** `RadarFilterType.createFilter`. */
export function newFilter(type) {
  switch (type) {
    case "name":
      return { type, names: [] };
    case "properties":
      return { type, properties: "" };
    case "label":
      return { type, labels: [] };
    case "ev_yield":
      return { type, stats: [] };
    default:
      return { type: "uncaught" };
  }
}

/** `EditableTextFilter.asString`. */
export function filterText(filter) {
  if (filter.type === "name") return filter.names.join(", ");
  if (filter.type === "label") return filter.labels.join(", ");
  if (filter.type === "properties") return filter.properties;
  return "";
}

/** `EditableTextFilter.update`. */
export function setFilterText(filter, value) {
  const list = value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (filter.type === "name") filter.names = list;
  else if (filter.type === "label") filter.labels = list;
  else if (filter.type === "properties") filter.properties = value.trim();
}

const normalize = (s) => String(s).toLowerCase().split(":").pop().replace(/[^a-z0-9]/g, "");

function levelMatches(level, value) {
  const range = String(value).match(/^(\d+)\s*-\s*(\d+)$/);
  if (range) return level >= Number(range[1]) && level <= Number(range[2]);
  return /^\d+$/.test(String(value)) ? level === Number(value) : true;
}

const yes = (v) => ["yes", "true", "y"].includes(String(v).toLowerCase());

/** The supported part of Cobblemon's `PokemonProperties.matches`. */
function propertiesMatch(text, pokemon) {
  for (const token of text.split(/[\s,]+/).filter(Boolean)) {
    const [key, value] = token.includes("=") ? token.split("=", 2) : [null, token];
    switch (key?.toLowerCase() ?? null) {
      case null:
        if (value.toLowerCase() === "shiny") {
          if (!pokemon.shiny) return false;
        } else if (normalize(value) !== normalize(pokemon.species)) return false;
        break;
      case "species":
        if (normalize(value) !== normalize(pokemon.species)) return false;
        break;
      case "shiny":
        if (yes(value) !== pokemon.shiny) return false;
        break;
      case "level":
      case "lvl":
        if (!levelMatches(pokemon.level, value)) return false;
        break;
      case "form":
        if (normalize(value) !== normalize(pokemon.form ?? "")) return false;
        break;
      case "alpha":
        if (yes(value) !== pokemon.alpha) return false;
        break;
      default:
        // Not supported here: ignored rather than hiding everything.
        break;
    }
  }
  return true;
}

/** Species data (labels, EV yield) by species id, shared by everyone. */
const speciesCache = new Map();

async function speciesInfo(species) {
  if (!speciesCache.has(species)) {
    speciesCache.set(
      species,
      cobblemon.species(species).catch(() => null),
    );
  }
  return speciesCache.get(species);
}

/** Whether the player has caught this species and form (`PokedexEntryProgress.OWNED`). */
function caughtChecker(dex) {
  const bySpecies = new Map(dex.entries.map((e) => [String(e.species).toLowerCase(), e]));
  return (species, form) => {
    const entry = bySpecies.get(String(species).toLowerCase());
    if (!entry) return false;
    const record = entry.forms?.find((f) => (f.form ?? null) === (form ?? null));
    return (record?.status ?? entry.status) === "caught";
  };
}

/**
 * The wild Pokémon around the player that pass the filters. `RADIUS` 128 is
 * the side of the box (`AABB.ofSize(pos, 128, 128, 128)`), so ±64 blocks.
 */
export async function matchingPokemon(player, filters) {
  const HALF = 64;
  const { pokemon } = await cobblemon.nearby({ player, radius: Math.min(128, Math.ceil(HALF * Math.sqrt(3))) });
  const at = player.location;
  const around = pokemon.filter((p) => Math.abs(p.location.x - at.x) <= HALF && Math.abs(p.location.y - at.y) <= HALF && Math.abs(p.location.z - at.z) <= HALF);
  if (filters.length === 0) return around;
  const needsDex = filters.some((f) => f.type === "uncaught");
  const caught = needsDex ? caughtChecker(await cobblemon.pokedex(player)) : null;
  const result = [];
  for (const p of around) {
    let pass = true;
    for (const filter of filters) {
      if (filter.type === "name") pass = filter.names.length === 0 || filter.names.some((n) => normalize(n) === normalize(p.species));
      else if (filter.type === "properties") pass = propertiesMatch(filter.properties, p);
      else if (filter.type === "label") {
        if (filter.labels.length) {
          const labels = ((await speciesInfo(p.species))?.labels ?? []).map((l) => l.toLowerCase());
          pass = filter.labels.every((l) => labels.includes(l.toLowerCase()));
        }
      } else if (filter.type === "ev_yield") {
        if (filter.stats.length) {
          const yieldOf = (await speciesInfo(p.species))?.evYield ?? {};
          pass = filter.stats.every((stat) => (yieldOf[stat] ?? 0) > 0);
        }
      } else if (filter.type === "uncaught") pass = !caught(p.species, p.form);
      if (!pass) break;
    }
    if (pass) result.push(p);
  }
  return result;
}

/** `UncaughtFilterWidget`: 100 minus the caught percentage of the Pokédex. */
export async function uncaughtPercent(player) {
  const dex = await cobblemon.pokedex(player);
  return 100 - Math.trunc(dex.total ? (dex.caught / dex.total) * 100 : 0);
}
