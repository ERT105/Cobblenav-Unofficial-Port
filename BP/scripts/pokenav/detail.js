/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The spawn details (`SpawnDataDetailWidget`, `SpawnData.dataWidgets` and the
 * condition collectors): the sections Result, Rarity, Conditions and
 * Anti-Conditions of one spawn entry, built from Cobblemon's own conditions
 * (`spawnDetail`).
 *
 * The mod writes "Light: 0 - 7" on one line. A chest screen label shows one
 * lang key or one literal, never both, so each condition takes a line with its
 * name and a line per value. Keys with a `%s` use their `.prefix` variant,
 * which `tools/build-lang.mjs` derives for every language.
 */

import { isCatalogued } from "../catalogue.js";
import { config } from "../config.js";
import { hidesConditionsOfUnknownSpawns } from "../settings.js";
import { cobblemon } from "../addon.js";
import { DETAIL_COLORS, DETAIL_ROWS, DETAIL_SECTIONS, GUI, HERD_CELL, HERD_FOLLOWER, headerMarker, textMarker, UNKNOWN_RESULT } from "./widgets.js";

/** A lang key (`biome.cobblenav.is_plains`, `entity.cooblemon:gastly.name`), as opposed to a literal value. */
const LANG_KEY = /^[a-z][a-z0-9_]*(\.[a-z0-9_:-]+)+$/i;

const NATURAL = "#cobblemon:natural";

/** Cobblemon's `TimeRange.timeRanges`. */
const TIME_RANGES = {
  any: [[0, 23999]],
  day: [[23460, 23999], [0, 12541]],
  night: [[12542, 23459]],
  morning: [[23000, 23999], [0, 4999]],
  noon: [[5000, 6999]],
  afternoon: [[7000, 12999]],
  evening: [[13000, 16999]],
  midnight: [[17000, 18999]],
  predawn: [[19000, 22999]],
  dawn: [[22300, 23999], [0, 166]],
  dusk: [[11834, 13701]],
  twilight: [[11834, 13701], [22300, 23999], [0, 166]],
};

/** Cobblemon's `MoonPhase`, in order. */
const MOON_PHASES = ["full_moon", "waning_gibbous", "third_quarter", "waning_crescent", "new_moon", "waxing_crescent", "first_quarter", "waxing_gibbous"];

/** `getTimeString`, as in the status bar. */
function timeString(time) {
  const adjusted = (time + 6000) % 24000;
  const hours24 = Math.floor(adjusted / 1000);
  const minutes = Math.floor(((adjusted % 1000) * 60) / 1000);
  const hours12 = hours24 === 0 ? 12 : hours24 > 12 ? hours24 - 12 : hours24;
  return `${String(hours12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${hours24 < 12 ? "AM" : "PM"}`;
}

/** `ConditionCollector.formatValueRange`. */
function valueRange(min, max) {
  if (min != null && max != null) return `${min} - ${max}`;
  if (min != null) return `≥${min}`;
  if (max != null) return `≤${max}`;
  return null;
}

/** A Kotlin `Float` printed with `%s`: `72.0`, `0.5`. */
function kotlinFloat(n) {
  return Number.isInteger(n) ? `${n}.0` : String(n);
}

/** The path of an id or tag: `#cobblemon:is_plains` → `is_plains`. */
function path(id) {
  return String(id).replace(/^#/, "").split(":").pop();
}

/** Cobblemon's `IntRanges` as JSON: a number, `"a-b"`, a name, or a list of them. */
function intRanges(value, named = {}) {
  const parts = Array.isArray(value) ? value : String(value).split(",");
  return parts.flatMap((part) => {
    if (typeof part === "number") return [[part, part]];
    const text = String(part).trim().toLowerCase();
    if (named[text]) return named[text];
    const match = text.match(/^(-?\d+)\s*-\s*(-?\d+)$/);
    if (match) return [[Number(match[1]), Number(match[2])]];
    return /^-?\d+$/.test(text) ? [[Number(text), Number(text)]] : [];
  });
}

/** A species' name key, Cobblemon Bedrock's or an add-on's. */
export function speciesNameKey(species) {
  const id = String(species).toLowerCase();
  return id.includes(":") ? `entity.${id}.name` : `entity.cooblemon:${id}.name`;
}

/** An id as words, for blocks and items with no icon or name here: `minecraft:moss_block` → `Moss Block`. */
function blockWords(id) {
  return path(id)
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// —— Condition collectors (`ConditionCollectors.init`, in its order) ——

/** Each returns its values (lang keys or literals), or null when the condition doesn't say. */
const GENERAL = [
  ["biomes", (c) => (c.biomes?.length ? [...new Set(c.biomes.map((b) => `biome.cobblenav.${path(b)}`))] : null)],
  [
    "moon_phase",
    (c) => {
      if (c.moonPhase == null) return null;
      const named = Object.fromEntries(MOON_PHASES.map((name, i) => [name, [[i, i]]]));
      const phases = intRanges(c.moonPhase, named).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
      return [...new Set(phases.map((p) => MOON_PHASES[p]).filter(Boolean).map((p) => `moon.cobblenav.${p}`))];
    },
  ],
  ["under_open_sky", (c) => (c.canSeeSky == null ? null : [`gui.cobblenav.${c.canSeeSky}`])],
  ["y_height", (c) => wrap(valueRange(c.minY, c.maxY))],
  [
    "coordinates",
    (c) => {
      const values = [];
      const x = valueRange(c.minX, c.maxX);
      const z = valueRange(c.minZ, c.maxZ);
      if (x) values.push("gui.cobblenav.spawn_data.coordinates.x.prefix", x);
      if (z) values.push("gui.cobblenav.spawn_data.coordinates.z.prefix", z);
      return values.length ? values : null;
    },
  ],
  ["light", (c) => wrap(valueRange(c.minLight, c.maxLight))],
  ["sky_light", (c) => wrap(valueRange(c.minSkyLight, c.maxSkyLight))],
  [
    "weather",
    (c) => {
      const values = [];
      if (c.isThundering === true) values.push("weather.cobblenav.thunder");
      if (c.isRaining === true) values.push("weather.cobblenav.rain");
      if (c.isRaining === false) values.push("weather.cobblenav.clear");
      return values.length ? values : null;
    },
  ],
  [
    "time_range",
    (c) => (c.timeRange == null ? null : intRanges(c.timeRange, TIME_RANGES).map(([a, b]) => `${timeString(a)} - ${timeString(b)}`)),
  ],
  ["structures", (c) => (c.structures?.length ? [...new Set(c.structures.map((s) => `structure.cobblenav.${path(s)}`))] : null)],
  ["slime_chunk", (c) => (c.isSlimeChunk == null ? null : [`gui.cobblenav.${c.isSlimeChunk}`])],
];

/** The special collectors, by the spawn's position type. */
const SPECIAL = {
  surface: [
    ["fluid_surface", (c) => (c.fluid ? [`tag.cobblenav.fluid.c.${path(c.fluid)}`] : null)],
    ["depth_surface", (c) => wrap(valueRange(c.minDepth, c.maxDepth))],
  ],
  submerged: [
    ["fluid_submerged", (c) => (c.fluid ? [`tag.cobblenav.fluid.c.${path(c.fluid)}`] : null)],
    ["depth_submerged", (c) => wrap(valueRange(c.minDepth, c.maxDepth))],
  ],
  // `BaitCollector`, `LureLevelCollector`, `RodCollector`, `RodTypeCollector`: the items' names.
  fishing: [
    ["bait", (c, ctx) => (c.bait ? [ctx.itemName(c.bait)] : null)],
    ["lure_level", (c) => wrap(valueRange(c.minLureLevel, c.maxLureLevel))],
    ["rod", (c, ctx) => (c.rod ? [ctx.itemName(c.rod)] : null)],
    ["rod_type", (c, ctx) => (c.rodType ? [ctx.itemName(c.rodType)] : null)],
  ],
};

function wrap(value) {
  return value == null ? null : [value];
}

/** One section's lines from Cobblemon conditions (`collectConditions` + block collectors). */
function conditionLines(conditions, positionType, ctx) {
  const lines = [];
  const blocks = new Set();
  const collectors = [...GENERAL, ...(SPECIAL[positionType] ?? [])];
  for (const condition of conditions ?? []) {
    for (const [name, collect] of collectors) {
      const values = collect(condition, ctx);
      if (!values?.length) continue;
      const color = DETAIL_COLORS[name] ?? 0;
      lines.push({ color, text: `gui.cobblenav.spawn_data.${name}` });
      for (const value of values) lines.push({ color, text: value });
    }
    for (const block of [...(condition.neededBaseBlocks ?? []), ...(condition.neededNearbyBlocks ?? [])]) {
      if (config().hideNaturalBlockConditions && block === NATURAL) continue;
      blocks.add(block);
    }
  }
  // The mod draws the blocks as item icons (a tag as each of its blocks); here, their names.
  const names = new Set([...blocks].flatMap((block) => ctx.blockNames(block)));
  for (const name of names) lines.push({ color: 0, text: name });
  return lines;
}

/**
 * The rows of the detail panel. A section starts with a header (two rows
 * tall); each line is one row.
 *
 * @returns {{ section: number, header?: boolean, color?: number, text: string }[]}
 */
/**
 * Names for the condition values, from `spawnDetail` (blocks) and `itemInfo`
 * (bait and rods): lang keys, or the ids as words when there's none.
 */
function namesContext(info) {
  return {
    blockNames(block) {
      const keys = (info?.blocks?.[block] ?? []).map((id) => info?.blockInfo?.[id]?.nameKey).filter(Boolean);
      return keys.length ? keys : [blockWords(block)];
    },
    itemName(id) {
      return info?.items?.[bedrockItem(id)] ?? blockWords(id);
    },
  };
}

/** A Cobblemon item id as Cobblemon Bedrock's (`cobblemon:love_sweet` → `cooblemon:love_sweet`). */
function bedrockItem(id) {
  const [namespace, path] = String(id).includes(":") ? String(id).split(":") : ["cobblemon", String(id)];
  return `${namespace === "cobblemon" ? "cooblemon" : namespace}:${path}`;
}

/** `info`: `{ detail, blocks, blockInfo, items }` (`spawnDetail` and `itemInfo` answers). */
export function detailRows(player, entry, info) {
  const detail = info?.detail;
  const ctx = namesContext(info);
  const rows = [];
  const section = (name, title, lines) => {
    if (!lines.length) return;
    const id = DETAIL_SECTIONS[name];
    rows.push({ section: id, header: true, text: title }, null);
    for (const line of lines) rows.push({ section: id, ...line });
  };

  // `PokemonSpawnResultData.dataWidgets`; a herd's (`PokemonHerdSpawnResultData`) lists every possible member.
  const result = entry.herdView
    ? [{ color: 0, text: "gui.cobblenav.spawn_data.pokemon_herd" }, ...entry.herdView.members.map((m) => ({ color: 0, text: speciesNameKey(m.species) }))]
    : [{ color: 0, text: "gui.cobblenav.spawn_data.pokemon" }, { color: 0, text: speciesNameKey(entry.species) }];
  if (entry.levels && !entry.herdView) result.push({ color: 0, text: "gui.cobblenav.spawn_data.level.prefix" }, { color: 0, text: `${entry.levels.min} - ${entry.levels.max}` });
  // An unknown Pokémon (`hide_unknown_pokemon`) has no result section (`UnknownSpawnResultData.dataWidgets` is null).
  if (!entry.unknown) section("result", "gui.cobblenav.spawn_data.title.result", result);

  section("rarity", "gui.cobblenav.spawn_data.title.rarity", [
    { color: 0, text: "gui.cobblenav.spawn_data.bucket" },
    { color: 0, text: `bucket.cobblenav.${entry.bucket}` },
    { color: 0, text: "gui.cobblenav.spawn_data.weight.prefix" },
    { color: 0, text: kotlinFloat(detail?.weight ?? entry.baseWeight) },
  ]);

  // `SpawnDataHelper.collect`: unknown spawns show "Not Enough Knowledge".
  const known = !hidesConditionsOfUnknownSpawns(player) || isCatalogued(player, entry.id);
  const unknown = [{ color: 0, text: "gui.cobblenav.spawn_data.unknown" }];
  const positionType = detail?.positionType;
  section("conditions", "gui.cobblenav.spawn_data.title.conditions", known ? conditionLines(detail?.conditions, positionType, ctx) : unknown);
  section("anticonditions", "gui.cobblenav.spawn_data.title.anticonditions", known ? conditionLines(detail?.anticonditions, positionType, ctx) : unknown);
  return rows;
}

/** A row as a slot name: the marker the UI reads (`~h1~` or `~s1c00~`), then the text. */
export function rowName(row) {
  if (!row) return null;
  if (row.header) return `${headerMarker(row.section)}${row.text}`;
  // A literal (a number, a range, a time) is shown as is, behind `§f`.
  const literal = !LANG_KEY.test(row.text);
  return `${textMarker(row.section, row.color, literal)}${literal ? "§f" : ""}${row.text}`;
}

/** A cell's or the details' picture: the sprite, or a placeholder for an unknown or broken one. */
export function spriteOf(entry) {
  // `UnknownSpawnResultData`: Cobblemon's unknown picture, drawn by the layout (`unknownResult`).
  if (entry.unknown) return `${UNKNOWN_RESULT}textures/ui/dex/mod/platform_unknown`;
  return entry.sprite ?? `${GUI}/location/broken_model`;
}

/** A cell's sprite slot: the picture, marked when it's a herd's leader (its followers are drawn from it too). */
export function cellSprite(entry) {
  return entry.herdView && !entry.unknown ? `${HERD_CELL}${spriteOf(entry)}` : spriteOf(entry);
}

// —— The open details, for any screen that lists spawns ——
//
// `state` holds `detail` (`{ index, page, rows }`, `rows` null while loading)
// and `details` (`spawnDetail` answers by entry id). `entries` is the list the
// details step through (`SpawnDataDisplayer.displayedData`), `slots` the
// screen's detail slots (`detailSlots`).

function detailPages(detail) {
  return Math.max(1, Math.ceil((detail.rows?.length ?? 0) / DETAIL_ROWS));
}

/** Writes the open details into `names`. */
export function detailNames(state, entries, slots, names) {
  const { detail } = state;
  const entry = entries[detail.index];
  if (!entry) return;
  // `SpawnDataHelper.collect`: an unknown Pokémon's id is hidden too.
  names[slots.DETAIL_ID] = entry.unknown ? "???" : entry.id;
  names[slots.DETAIL_CLOSE] = "close";
  names[slots.DETAIL_SPRITE] = spriteOf(entry);
  // `drawResult`: a herd's two followers, behind the leader.
  if (entry.herdView && !entry.unknown) {
    const [left, right] = entry.herdView.followerSprites ?? [];
    if (left) names[slots.DETAIL_HERD_LEFT] = `${HERD_FOLLOWER}${left}`;
    if (right) names[slots.DETAIL_HERD_RIGHT] = `${HERD_FOLLOWER}${right}`;
  }
  names[slots.DETAIL_PREV] = detail.index > 0 ? "enabled" : "disabled";
  names[slots.DETAIL_NEXT] = detail.index < entries.length - 1 ? "enabled" : "disabled";
  if (!detail.rows) return;
  const pages = detailPages(detail);
  if (pages > 1) {
    names[slots.DETAIL_UP] = detail.page > 0 ? "enabled" : "disabled";
    names[slots.DETAIL_DOWN] = detail.page < pages - 1 ? "enabled" : "disabled";
  }
  detail.rows.slice(detail.page * DETAIL_ROWS, (detail.page + 1) * DETAIL_ROWS).forEach((row, r) => {
    const name = rowName(row);
    if (name) names[slots.DETAIL_FIRST_ROW + r] = name;
  });
}

/** Opens (or switches) the details to `entries[index]` and loads its conditions. */
export function openDetail(player, state, entries, index, redraw) {
  const entry = entries[index];
  if (!entry) return;
  const detail = { index, page: 0, rows: null };
  state.detail = detail;
  const show = (info) => {
    if (state.detail !== detail) return;
    detail.rows = detailRows(player, entry, info);
    redraw();
  };
  if (entry.id in state.details) {
    show(state.details[entry.id]);
    return;
  }
  loadDetail(entry.id)
    .then((info) => {
      state.details[entry.id] = info;
      if (player.isValid) show(info);
    })
    .catch((err) => {
      console.warn(`[cobblenav] spawn detail ${entry.id}: ${err?.message ?? err}`);
      state.details[entry.id] = null;
      if (player.isValid) show(null);
    });
}

/** One entry's `spawnDetail`, with the names of the items its fishing conditions mention. */
async function loadDetail(id) {
  const { details, blocks, blockInfo } = await cobblemon.spawnDetail([id]);
  const detail = details[0] ?? null;
  const items = {};
  const itemIds = [...new Set((detail?.conditions ?? []).concat(detail?.anticonditions ?? []).flatMap((c) => [c.bait, c.rod, c.rodType]).filter(Boolean).map(bedrockItem))];
  if (itemIds.length) {
    try {
      for (const item of (await cobblemon.itemInfo(itemIds)).items) if (item.nameKey) items[item.id] = item.nameKey;
    } catch (err) {
      console.warn(`[cobblenav] item info: ${err?.message ?? err}`);
    }
  }
  return { detail, blocks, blockInfo, items };
}

/** The details' buttons right now. */
export function detailTouchable(state, entries, slots) {
  const { detail } = state;
  const result = [slots.DETAIL_CLOSE];
  if (detail.index > 0) result.push(slots.DETAIL_PREV);
  if (detail.index < entries.length - 1) result.push(slots.DETAIL_NEXT);
  if (detail.rows) {
    if (detail.page > 0) result.push(slots.DETAIL_UP);
    if (detail.page < detailPages(detail) - 1) result.push(slots.DETAIL_DOWN);
  }
  return result;
}

/** A details button was tapped. Returns true if it was one. */
export function detailAction(player, state, entries, slots, slot, redraw) {
  const { detail } = state;
  switch (slot) {
    case slots.DETAIL_CLOSE:
      state.detail = null;
      return true;
    case slots.DETAIL_PREV:
    case slots.DETAIL_NEXT:
      // `switchData`: the previous or next of the displayed entries.
      openDetail(player, state, entries, detail.index + (slot === slots.DETAIL_NEXT ? 1 : -1), redraw);
      return true;
    case slots.DETAIL_UP:
      detail.page = Math.max(0, detail.page - 1);
      return true;
    case slots.DETAIL_DOWN:
      detail.page = Math.min(detailPages(detail) - 1, detail.page + 1);
      return true;
    default:
      return false;
  }
}
