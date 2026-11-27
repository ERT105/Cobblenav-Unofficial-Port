/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Fishingnav (`Fishingnav` item, `FishingnavScreen`): what can bite on
 * the player's rod, bucket by bucket, with each one's overall chance, under a
 * sky that follows the time of day.
 *
 * As in the mod, it can't be opened while something swims to the bobber,
 * and an open one closes when that starts (`CloseFishingnavPacket` on
 * `FishTravelStartedEvent`): the API's `fishing` event, `approach`, until `end`.
 */

import { system, world } from "@minecraft/server";
import { CHEST_EMPTY_NAME, closeChestScreen, onCobblemonEvent, redrawChestScreen, registerChestScreen } from "../cobblemon-bedrock-api.js";
import { ADDON, cobblemon } from "../addon.js";
import { spritesFor } from "../pokenav/sprites.js";
import { cellSprite, detailAction, detailNames, detailTouchable, openDetail } from "../pokenav/detail.js";
import { dexChecker, herdUnknown, prepareHerds } from "../pokenav/herds.js";
import { hidesUnknownPokemon } from "../settings.js";
import { chanceString } from "../pokenav/location.js";
import { GUI, PLATFORMS } from "../pokenav/widgets.js";
import { dayStep, depthStep, skyStep } from "./colors.js";
import { CELLS, cloudMarker, MAX_CLOUDS, SKY_POSITIONS, SLOT, stepMarker, TITLE, WINGULL_CHANCE } from "./layout.js";

export const FISHINGNAV_ITEM = "cobblenav:fishingnav_item";

/** `PokenavScreen` plays Cobblemon's PC sound when the item opens it. */
const OPENING_SOUND = { id: "cooblemon.pc.on", volume: 0.1, pitch: 1.25 };
/** Cobblemon's fishing buckets, in their config's order. */
const BUCKET_ORDER = ["common", "uncommon", "rare", "ultra-rare"];

/** Players something is swimming to the bobber of: they can't open it until the fishing ends. */
const blocked = new Set();
/** Players with the Fishingnav open (to close only this screen, not the Pokénav). */
const open = new Set();

/** An item id's texture in Cobblemon Bedrock's pack: `cooblemon:ultra_ball` → `textures/items/ultra_ball`. */
function itemTexture(id) {
  return id ? `textures/items/${String(id).split(":").pop()}` : null;
}

/** `/scriptevent cobblenav:debug.wingull`: Wingull every time (until the world reloads), for testing. */
let forceWingull = false;
system.afterEvents.scriptEventReceive.subscribe((e) => {
  if (e.id === "cobblenav:debug.wingull") forceWingull = !forceWingull;
});

/** `FishingContextWidget.init`: half to all of the clouds, at random. */
function pickClouds() {
  const all = Array.from({ length: MAX_CLOUDS }, (_, k) => k).sort(() => Math.random() - 0.5);
  const count = Math.trunc(MAX_CLOUDS / 2) + Math.floor(Math.random() * (MAX_CLOUDS - Math.trunc(MAX_CLOUDS / 2) + 1));
  return all.slice(0, count).map(cloudMarker).join("");
}

function newState() {
  return {
    loading: false,
    table: null,
    buckets: [],
    entries: [],
    pages: [],
    page: 0,
    detail: null,
    details: {},
    clouds: pickClouds(),
    // `displayWingull`: decided once per opening; its sprite comes later.
    wingull: forceWingull || Math.random() < WINGULL_CHANCE,
    wingullSprite: null,
  };
}

async function loadWingull(player, state) {
  if (!state.wingull) return;
  state.wingullSprite = (await spritesFor([{ species: "wingull" }]))[0];
  if (state.wingullSprite && player.isValid) redrawChestScreen(player);
}

/** Loads the fishing table and the sprites, then lays out the pages. */
async function load(player, state) {
  const redraw = () => player.isValid && redrawChestScreen(player);
  state.loading = true;
  redraw();
  try {
    const table = await cobblemon.fishingTable(player);
    const chances = Object.fromEntries(table.buckets.map((b) => [b.bucket, b.chance]));
    const buckets = [...table.buckets.map((b) => b.bucket)].sort((a, b) => {
      const ia = BUCKET_ORDER.indexOf(a);
      const ib = BUCKET_ORDER.indexOf(b);
      return (ia < 0 ? BUCKET_ORDER.length : ia) - (ib < 0 ? BUCKET_ORDER.length : ib);
    });
    const sprites = await spritesFor(table.entries);
    // `hide_unknown_pokemon`: species and forms not in the player's Pokédex at all.
    const status = dexChecker(await cobblemon.pokedex(player));
    const list = table.entries.map((e, i) => ({ ...e, sprite: sprites[i] }));
    await prepareHerds(list, status);
    if (!player.isValid) return;
    // `checkFishingSpawns`: chance × Pokémon chance × bucket chance, highest first per bucket.
    const withChance = list.map((e) => ({
      ...e,
      unknown: e.herdView ? herdUnknown(player, e) : hidesUnknownPokemon(player) && !status(e.species, e.form),
      percent: e.chance * 100 * table.pokemonChance * (chances[e.bucket] ?? 1),
    }));
    state.table = table;
    state.buckets = buckets;
    state.entries = [];
    state.pages = [];
    buckets.forEach((bucket, index) => {
      const list = withChance.filter((e) => e.bucket === bucket).sort((a, b) => b.percent - a.percent);
      const start = state.entries.length;
      state.entries.push(...list);
      const chunks = Math.max(1, Math.ceil(list.length / CELLS));
      for (let chunk = 0; chunk < chunks; chunk++) state.pages.push({ bucket, index, chunk, start: start + chunk * CELLS, count: Math.min(CELLS, list.length - chunk * CELLS) });
    });
  } catch (err) {
    console.warn(`[cobblenav] fishingnav: ${err?.message ?? err}`);
    state.table = null;
    state.pages = [];
    state.entries = [];
  }
  state.loading = false;
  state.page = Math.min(state.page, Math.max(0, state.pages.length - 1));
  redraw();
}

export function names(player, state) {
  const names = new Array(54).fill(CHEST_EMPTY_NAME);
  names[SLOT.SWITCH_OFF] = "switch_off";
  names[SLOT.REFRESH] = state.loading ? "disabled" : "enabled";
  names[SLOT.UP] = state.page > 0 ? "enabled" : "disabled";
  names[SLOT.DOWN] = state.page < state.pages.length - 1 ? "enabled" : "disabled";

  const time = world.getTimeOfDay();
  const day = dayStep(time);
  const page = state.pages[state.page];
  const count = state.buckets.length || 1;
  const bucketTexture = (index) => `${GUI}/generated/fishing/bucket_${day}_${depthStep(index, count)}`;

  if (!page || (page.index === 0 && page.chunk === 0)) {
    // The sky (`FishingContextWidget`).
    names[SLOT.BAND] = `${GUI}/generated/fishing/sky_${skyStep(time)}`;
    const step = Math.round(time / (24000 / SKY_POSITIONS)) % SKY_POSITIONS;
    names[SLOT.SUN] = stepMarker(step);
    names[SLOT.MOON] = `${stepMarker(step)}${GUI}/generated/fishing/moon_${world.getMoonPhase()}`;
    // The stars come out from dusk to dawn; the clouds fade away at dusk and come back at dawn.
    if (time >= 11834 || time <= 167) names[SLOT.STARS] = "stars";
    if (time >= 23000 || time < 13702) names[SLOT.CLOUDS] = state.clouds;
    if (state.wingullSprite) names[SLOT.WINGULL] = state.wingullSprite;
    // The icons Cobblemon Bedrock gives (`ballIcon`, `bait.icon`); the usual path if missing.
    const ball = state.table?.rod ? (state.table.rod.ballIcon ?? itemTexture(state.table.rod.ball)) : null;
    if (ball) names[SLOT.BALL] = ball;
    const bait = state.table?.bait ? (state.table.bait.icon ?? itemTexture(state.table.bait.item)) : null;
    if (bait) names[SLOT.BAIT] = bait;
  } else {
    // The bucket above: the same one, or the previous one at a bucket's start.
    names[SLOT.BAND] = bucketTexture(page.chunk > 0 ? page.index : page.index - 1);
  }

  if (page) {
    names[SLOT.BUCKET] = bucketTexture(page.index);
    if (page.chunk === 0) {
      names[SLOT.BUCKET_NAME] = `bucket.cobblenav.${page.bucket}`;
      if (page.index > 0) names[SLOT.DITHER] = `${GUI}/generated/fishing/dither_${day}_${depthStep(page.index, count)}`;
    }
  }

  if (state.loading) {
    names[SLOT.MESSAGE] = "loading";
    return names;
  }
  if (state.detail) {
    detailNames(state, state.entries, SLOT, names);
    return names;
  }
  if (page) {
    // Fishing results have no platform but the bubbles, no plate and no Poké Ball (`FishingSpawnResultRenderer`).
    state.entries.slice(page.start, page.start + page.count).forEach((entry, i) => {
      const sprite = SLOT.FIRST_CELL + 2 * i;
      names[sprite] = cellSprite(entry);
      names[sprite + 1] = `${PLATFORMS.bubbles}§f${chanceString(entry.percent)}`;
    });
  }
  return names;
}

function touchable(state) {
  if (state.detail) return detailTouchable(state, state.entries, SLOT);
  const slots = [SLOT.SWITCH_OFF];
  if (!state.loading) slots.push(SLOT.REFRESH);
  if (state.page > 0) slots.push(SLOT.UP);
  if (state.page < state.pages.length - 1) slots.push(SLOT.DOWN);
  const page = state.pages[state.page];
  if (page && !state.loading) for (let i = 0; i < page.count; i++) slots.push(SLOT.FIRST_CELL + 2 * i);
  return slots;
}

function action(player, state, slot) {
  const redraw = () => player.isValid && redrawChestScreen(player);
  if (state.detail) {
    detailAction(player, state, state.entries, SLOT, slot, redraw);
    return;
  }
  switch (slot) {
    case SLOT.SWITCH_OFF:
      return "close";
    case SLOT.REFRESH:
      void load(player, state);
      return;
    case SLOT.UP:
      state.page = Math.max(0, state.page - 1);
      return;
    case SLOT.DOWN:
      state.page = Math.min(state.pages.length - 1, state.page + 1);
      return;
  }
  const page = state.pages[state.page];
  if (page && slot >= SLOT.FIRST_CELL && slot < SLOT.FIRST_CELL + 2 * page.count && (slot - SLOT.FIRST_CELL) % 2 === 0) {
    openDetail(player, state, state.entries, page.start + (slot - SLOT.FIRST_CELL) / 2, redraw);
  }
}

registerChestScreen({
  addon: ADDON,
  title: TITLE,
  items: [FISHINGNAV_ITEM],
  // `Fishingnav.use` fails while the bobber's catch is traveling.
  enabledFor: (player) => !blocked.has(player.id),
  newState,
  onOpen(player, state) {
    open.add(player.id);
    try {
      player.playSound(OPENING_SOUND.id, { volume: OPENING_SOUND.volume, pitch: OPENING_SOUND.pitch });
    } catch {
      // Only a sound.
    }
    void load(player, state);
    void loadWingull(player, state).catch((err) => console.warn(`[cobblenav] fishingnav wingull: ${err?.message ?? err}`));
  },
  onClose(player) {
    open.delete(player.id);
  },
  names,
  touchable,
  action,
});

onCobblemonEvent("fishing", (e) => {
  if (e.stage === "approach") {
    blocked.add(e.player.id);
    if (!open.has(e.player.id)) return;
    const player = world.getAllPlayers().find((p) => p.id === e.player.id);
    if (player) closeChestScreen(player);
  } else if (e.stage === "end" || e.stage === "cast") {
    blocked.delete(e.player.id);
  }
});

world.afterEvents.playerLeave.subscribe((e) => {
  blocked.delete(e.playerId);
  open.delete(e.playerId);
});
