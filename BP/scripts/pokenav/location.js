/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Location screen (`LocationScreen`): what can spawn around the player,
 * one bucket at a time, with each entry's chance.
 *
 * Where the mod asks the server per bucket (`RequestSpawnMapPacket`), this
 * asks Cobblemon Bedrock once for the whole area (`spawnTable` with `area`)
 * and keeps every bucket until Refresh, as the mod keeps each bucket it
 * already loaded.
 */

import { world } from "@minecraft/server";
import { cobblemon } from "../addon.js";
import { spritesFor } from "./sprites.js";
import { biomeKey } from "./biomes.js";
import { cellSprite, detailAction, detailNames, detailTouchable, openDetail } from "./detail.js";
import { dexChecker, herdUnknown, prepareHerds } from "./herds.js";
import { hidesUnknownPokemon } from "../settings.js";
import { CELLS, GUI, OWNED, PLATES, PLATFORMS, SLOT } from "./layout.js";
import { TRACKABLE } from "./widgets.js";
import { startTracking } from "../tracking.js";
import { loadPreferences, savePreferences } from "./preferences.js";

/** `BOSS_BUCKET`: always listed last. */
const BOSS_BUCKET = "boss";
/** Cobblemon Bedrock's Poké Snack block: looking at one when opening uses its spawns. */
const POKE_SNACK = "cooblemon:poke_snack";
/** `player.blockInteractionRange()` in survival. */
const INTERACTION_RANGE = 4.5;

// —— Biome platforms ——
// The mod picks each entry's platform from the biome of the first place where
// it can spawn (`BiomePlatforms.firstFitting`), using Cobblemon's biome tags.
// The API doesn't say where each entry fits, so this uses the entry's own
// biome tag and habitat, and the player's biome when the tag is a broad one.

/** `biome_platforms/*.json`: Cobblemon biome tag → platform. */
const TAG_PLATFORMS = {
  plains: "plains",
  grassland: "plains",
  temperate: "plains",
  arid: "sand",
  mountain: "stone",
  freshwater: "water",
  river: "water",
  ocean: "water",
};
/** Habitats that spawn in water (`water_fluid_*.json`). */
const WATER_HABITATS = new Set(["water", "beach_water", "seafloor"]);
/** Bedrock biome id patterns, in the order they're tried, for the player's biome. */
const BIOME_PLATFORMS = [
  [/ocean|river/, "water"],
  [/desert|mesa|savanna/, "sand"],
  [/extreme_hills|peaks|slopes|grove|ice_mountains|stone_beach/, "stone"],
  [/plains|meadow|forest|cherry_grove|pale_garden/, "plains"],
];

/**
 * `biome_platforms/*.json`, in the order the mod loads them (by file name):
 * the first one that fits where the entry falls wins (`BiomePlatforms.firstFitting`).
 */
const PLATFORM_RULES = [
  ["lava", (p) => p.positionType === "surface" && p.fluid === "lava"],
  ["plains", (p, tags) => p.positionType === "grounded" && ["is_plains", "is_grassland", "is_temperate"].some((t) => tags.has(t))],
  ["sand", (p, tags) => p.positionType === "grounded" && tags.has("is_arid")],
  ["stone", (p, tags) => p.positionType === "grounded" && tags.has("is_mountain")],
  ["water", (_p, tags) => ["is_freshwater", "is_river", "is_ocean"].some((t) => tags.has(t))],
  ["water", (p) => p.positionType === "submerged" && p.fluid === "water"],
  ["water", (p) => p.positionType === "surface" && p.fluid === "water"],
];

function platformOf(entry, playerBiome) {
  // Where the entry falls (`place`, from Cobblemon Bedrock): the mod's own rules.
  if (entry.place) {
    const tags = new Set((entry.place.biomeTags ?? []).map((t) => String(t).split(":").pop()));
    return PLATFORM_RULES.find(([, fits]) => fits(entry.place, tags))?.[0] ?? "default";
  }
  // Without it (an older Cobblemon Bedrock): a guess from the entry's own biome tag and habitat.
  const conditions = entry.conditions ?? {};
  if (WATER_HABITATS.has(conditions.habitat)) return "water";
  const tag = String(conditions.biome ?? "").replace(/^#?(cobblemon:)?(is_)?/, "");
  if (TAG_PLATFORMS[tag]) return TAG_PLATFORMS[tag];
  const id = String(playerBiome ?? "").replace(/^minecraft:/, "");
  return BIOME_PLATFORMS.find(([pattern]) => pattern.test(id))?.[1] ?? "default";
}

/** `DimensionPlateRepository`: a plate for the overworld and the nether, none elsewhere. */
function plateOf(dimensionId) {
  const id = dimensionId.replace(/^minecraft:/, "");
  return PLATES[id] ?? "";
}

/** `SpawnDataWidget.getChanceString`: `#.##` percent, `<0.01%` for tiny chances. */
export function chanceString(percent) {
  if (percent <= 0.005) return "<0.01%";
  return `${Number((Math.round(percent * 100) / 100).toFixed(2))}%`;
}

/**
 * `checkNearbyPokemon`: wild Pokémon in a 128-block box around the player
 * (`AABB.ofSize(pos, 128, 128, 128)`), nearest first. `nearby` searches a
 * sphere, so it asks for the box's corners and keeps the box.
 */
async function nearbyPokemon(player) {
  const HALF = 64;
  try {
    const { pokemon } = await cobblemon.nearby({ player, radius: Math.min(128, Math.ceil(HALF * Math.sqrt(3))) });
    const at = player.location;
    return pokemon.filter((p) => Math.abs(p.location.x - at.x) <= HALF && Math.abs(p.location.y - at.y) <= HALF && Math.abs(p.location.z - at.z) <= HALF);
  } catch (err) {
    console.warn(`[cobblenav] nearby: ${err?.message ?? err}`);
    return [];
  }
}

// —— State ——

/** A fresh Location screen. `snack`: the Poké Snack the player looked at, if any. */
export function newLocationState(player, snack = null) {
  const preferences = loadPreferences(player);
  return {
    snack,
    loading: false,
    /** Bucket names, most likely first (boss last), and each one's chance. */
    buckets: [],
    bucketChance: {},
    bucketIndex: preferences.bucketIndex,
    sorting: preferences.sorting,
    applyBucketChecked: preferences.applyBucketChecked,
    /** Entries per bucket, with `sprite`, `owned` and `platform`. */
    entries: {},
    biome: null,
    page: 0,
    help: false,
    /** The open spawn details: `{ index, page, rows }` (`rows` null while loading). */
    detail: null,
    /** `spawnDetail` answers by entry id. */
    details: {},
  };
}

export function saveLocationPreferences(player, loc) {
  savePreferences(player, { bucketIndex: loc.bucketIndex, sorting: loc.sorting, applyBucketChecked: loc.applyBucketChecked });
}

function currentBucket(loc) {
  return loc.buckets[loc.bucketIndex] ?? null;
}

/** The current bucket's entries, sorted as chosen. */
function sortedEntries(loc) {
  const list = [...(loc.entries[currentBucket(loc)] ?? [])];
  const direction = loc.sorting === "descending" ? -1 : 1;
  return list.sort((a, b) => (a.chance - b.chance) * direction);
}

function pageCount(loc) {
  return Math.max(1, Math.ceil(sortedEntries(loc).length / CELLS));
}

/** Loads the spawn table (all buckets), the sprites and the Pokédex, then redraws. */
export async function loadLocation(player, loc, redraw) {
  loc.loading = true;
  redraw();
  try {
    const table = await cobblemon.spawnTable(loc.snack ? { snack: loc.snack } : { player, area: true });
    if (!player.isValid) return;
    loc.biome = table.biome;
    const buckets = [...table.buckets].sort(
      (a, b) => Number(a.bucket.toLowerCase() === BOSS_BUCKET) - Number(b.bucket.toLowerCase() === BOSS_BUCKET) || b.chance - a.chance,
    );
    loc.buckets = buckets.map((b) => b.bucket);
    loc.bucketChance = Object.fromEntries(buckets.map((b) => [b.bucket, b.chance]));
    loc.bucketIndex = Math.max(0, Math.min(loc.bucketIndex, loc.buckets.length - 1));

    const sprites = await spritesFor(table.entries);
    const owned = dexChecker(await cobblemon.pokedex(player));
    const nearby = await nearbyPokemon(player);
    const list = table.entries.map((e, i) => ({ ...e, sprite: sprites[i] }));
    await prepareHerds(list, owned);

    const entries = {};
    for (const e of list) {
      const herd = Boolean(e.herdView);
      (entries[e.bucket] ??= []).push({
        ...e,
        // A herd shows the Poké Ball only when every member is caught.
        owned: herd ? e.herdView.allCaught : owned(e.species, e.form) === "caught",
        // `hide_unknown_pokemon`: not in the player's Pokédex at all (`PokedexEntryProgress.UNREGISTERED`).
        unknown: herd ? herdUnknown(player, e) : hidesUnknownPokemon(player) && !owned(e.species, e.form),
        platform: platformOf(e, table.biome),
        // `checkNearbyPokemon`: the wild Pokémon of this species and form around the player, nearest first.
        // A herd can't be tracked (`canBeTracked`).
        nearby: herd ? [] : nearby.filter((p) => p.species === e.species && (p.form ?? null) === (e.form ?? null)),
      });
    }
    loc.entries = entries;
  } catch (err) {
    // Also in chat: an empty screen would otherwise hide what went wrong.
    console.warn(`[cobblenav] location: ${err?.message ?? err}`);
    if (player.isValid) player.sendMessage({ rawtext: [{ text: "§c[cobblenav]§r " }, { text: String(err?.message ?? err) }] });
    loc.entries = {};
  }
  loc.loading = false;
  loc.page = 0;
  if (player.isValid) redraw();
}

// —— Drawing ——

/** Writes the Location screen into `names` (the frame is drawn by the caller). */
export function locationNames(player, loc, names) {
  const bucket = currentBucket(loc);
  const loaded = loc.buckets.length > 0;

  // Header.
  if (loaded) {
    names[SLOT.BUCKET] = `bucket.cobblenav.${bucket}`;
    names[SLOT.PREV] = loc.bucketIndex > 0 ? "enabled" : "disabled";
    names[SLOT.NEXT] = loc.bucketIndex < loc.buckets.length - 1 ? "enabled" : "disabled";
    names[SLOT.BIOME] = biomeKey(loc.biome) ?? "gui.cobblenav.unknown_biome";
  }
  names[SLOT.SORT] = `${GUI}/button/sort_button_${loc.sorting}`;
  names[SLOT.REFRESH] = loc.loading ? "disabled" : "enabled";
  // `LocationInfoWidget`: day from 0 to 12999.
  names[SLOT.DAYTIME] = `${GUI}/location/${world.getTimeOfDay() % 24000 <= 12999 ? "day" : "night"}_symbol`;
  names[SLOT.CHECKBOX] = loc.applyBucketChecked ? "box_on" : "box_off";
  names[SLOT.SUPPORT] = "support";

  if (loc.help) {
    names[SLOT.HELP_TEXT] = "gui.cobblenav.menu.location.screen";
    names[SLOT.HELP_TEXT_2] = "gui.cobblenav.menu.location.bucket_checkbox";
    names[SLOT.HELP_CANCEL] = "cancel";
    return;
  }

  if (loc.detail) {
    detailNames(loc, sortedEntries(loc), SLOT, names);
    return;
  }

  if (loc.loading) {
    names[SLOT.MESSAGE] = "loading";
    return;
  }

  const entries = sortedEntries(loc);
  if (entries.length === 0) {
    names[SLOT.MESSAGE] = "gui.cobblenav.empty_spawns_message";
    return;
  }
  const pages = pageCount(loc);
  names[SLOT.PAGE_UP] = loc.page > 0 ? "enabled" : "disabled";
  names[SLOT.PAGE_DOWN] = loc.page < pages - 1 ? "enabled" : "disabled";

  const multiplier = loc.applyBucketChecked ? (loc.bucketChance[bucket] ?? 1) : 1;
  const plate = plateOf(player.dimension.id);
  entries.slice(loc.page * CELLS, (loc.page + 1) * CELLS).forEach((entry, i) => {
    const sprite = SLOT.FIRST_CELL + 2 * i;
    names[sprite] = cellSprite(entry);
    // Markers first (platform, plate, Poké Ball), then white text: the chance.
    names[sprite + 1] = `${PLATFORMS[entry.platform]}${plate}${entry.owned ? OWNED : ""}${entry.nearby?.length && !entry.unknown ? TRACKABLE : ""}§f${chanceString(entry.chance * 100 * multiplier)}`;
  });
}

/** Whether something covers the Location screen (the support menu or the details): the closed radial button hides. */
export function locationBlocked(loc) {
  return Boolean(loc?.help || loc?.detail);
}

/** The Location screen's buttons right now. */
export function locationTouchable(loc) {
  if (loc.help) return [SLOT.HELP_CANCEL];
  if (loc.detail) return detailTouchable(loc, sortedEntries(loc), SLOT);
  const slots = [SLOT.SUPPORT, SLOT.CHECKBOX, SLOT.SORT];
  if (!loc.loading) {
    const shown = Math.min(CELLS, sortedEntries(loc).length - loc.page * CELLS);
    for (let i = 0; i < shown; i++) {
      slots.push(SLOT.FIRST_CELL + 2 * i);
      const shownEntry = sortedEntries(loc)[loc.page * CELLS + i];
      if (shownEntry?.nearby?.length && !shownEntry.unknown) slots.push(SLOT.FIRST_CELL + 2 * i + 1);
    }
  }
  if (!loc.loading) slots.push(SLOT.REFRESH);
  if (loc.buckets.length > 0) {
    if (loc.bucketIndex > 0) slots.push(SLOT.PREV);
    if (loc.bucketIndex < loc.buckets.length - 1) slots.push(SLOT.NEXT);
  }
  if (!loc.loading) {
    if (loc.page > 0) slots.push(SLOT.PAGE_UP);
    if (loc.page < pageCount(loc) - 1) slots.push(SLOT.PAGE_DOWN);
  }
  return slots;
}

/** A Location button was tapped. Returns true if it was one of its slots. */
export function locationAction(player, loc, slot, redraw) {
  if (loc.detail) return detailAction(player, loc, sortedEntries(loc), SLOT, slot, redraw);
  // A cell's track button (its info slot): track the nearest one and close (`trackButton`).
  if (!loc.help && slot > SLOT.FIRST_CELL && slot < SLOT.FIRST_CELL + 2 * CELLS && (slot - SLOT.FIRST_CELL) % 2 === 1) {
    const entry = sortedEntries(loc)[loc.page * CELLS + (slot - SLOT.FIRST_CELL - 1) / 2];
    const target = entry?.nearby?.[0];
    if (!target) return true;
    startTracking(player, target.entityId);
    return "close";
  }
  // A cell: its sprite slot (`SpawnDataWidget.mouseClicked` selects the data).
  if (!loc.help && slot >= SLOT.FIRST_CELL && slot < SLOT.FIRST_CELL + 2 * CELLS && (slot - SLOT.FIRST_CELL) % 2 === 0) {
    openDetail(player, loc, sortedEntries(loc), loc.page * CELLS + (slot - SLOT.FIRST_CELL) / 2, redraw);
    return true;
  }
  switch (slot) {
    case SLOT.HELP_CANCEL:
      loc.help = false;
      return true;
    case SLOT.SUPPORT:
      loc.help = true;
      return true;
    case SLOT.CHECKBOX:
      loc.applyBucketChecked = !loc.applyBucketChecked;
      saveLocationPreferences(player, loc);
      return true;
    case SLOT.SORT:
      loc.sorting = loc.sorting === "ascending" ? "descending" : "ascending";
      loc.page = 0;
      saveLocationPreferences(player, loc);
      return true;
    case SLOT.REFRESH:
      void loadLocation(player, loc, redraw);
      return true;
    case SLOT.PREV:
    case SLOT.NEXT:
      loc.bucketIndex = Math.max(0, Math.min(loc.bucketIndex + (slot === SLOT.NEXT ? 1 : -1), loc.buckets.length - 1));
      loc.page = 0;
      saveLocationPreferences(player, loc);
      return true;
    case SLOT.PAGE_UP:
      loc.page = Math.max(0, loc.page - 1);
      return true;
    case SLOT.PAGE_DOWN:
      loc.page = Math.min(pageCount(loc) - 1, loc.page + 1);
      return true;
    default:
      return false;
  }
}

/** The Poké Snack the player is looking at (`Pokenav.use`), as an API place, or `null`. */
export function snackInView(player) {
  try {
    const hit = player.getBlockFromViewDirection({ maxDistance: INTERACTION_RANGE });
    const block = hit?.block;
    if (block?.typeId !== POKE_SNACK) return null;
    return { dimension: block.dimension.id.replace(/^minecraft:/, ""), x: block.location.x, y: block.location.y, z: block.location.z };
  } catch {
    return null;
  }
}
