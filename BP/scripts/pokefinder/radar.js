/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Pokéfinder radar (`PokefinderOverlay`): while a player holds a
 * Pokéfinder in either hand, a minimap in the bottom corner with a compass,
 * the coordinates and a dot for each wild Pokémon around that passes the
 * filters. Drawn by `RP/ui/cobblenav_hud.json` from what this sends through
 * the API's HUD channel, and only when it changes.
 */

import { system, world } from "@minecraft/server";
import { cobblemon, VERSION } from "../addon.js";
import { loadFilters, matchingPokemon } from "./filters.js";
import { compassFrame, dotCell, LINES, MARKS } from "./hud.js";
import { POKEFINDER_ITEMS } from "../pokenav/items.js";

/**
 * How often the radar is worked out and sent (only if it changed), in ticks.
 */
const INTERVAL = 20;
/** How often the Pokémon around are asked for (`nearby`), in ticks. Between asks, the dots turn with the player. */
const SCAN_INTERVAL = 40;
/** The API takes up to 64 marks: radar, side and compass leave 61 for dots. */
const MAX_DOTS = 61;

/** player id → what was last sent (`{ marks, lines }` as JSON), or absent when nothing is shown. */
const sent = new Map();
const busy = new Set();

/** player id → { at: tick, pokemon } from the last `nearby`. */
const scans = new Map();

function heldSide(player) {
  const main = player.getComponent("minecraft:inventory")?.container?.getItem(player.selectedSlotIndex);
  if (POKEFINDER_ITEMS.includes(main?.typeId)) return MARKS.right;
  const offhand = player.getComponent("minecraft:equippable")?.getEquipment("Offhand");
  return POKEFINDER_ITEMS.includes(offhand?.typeId) ? MARKS.left : null;
}

async function update(player) {
  const side = heldSide(player);
  if (!side) {
    scans.delete(player.id);
    if (sent.has(player.id)) {
      sent.delete(player.id);
      await cobblemon.hud(player, null);
    }
    return;
  }
  let scan = scans.get(player.id);
  if (!scan || system.currentTick - scan.at >= SCAN_INTERVAL) {
    const found = await matchingPokemon(player, loadFilters(player));
    scan = { at: system.currentTick, pokemon: found };
    scans.set(player.id, scan);
  }
  if (!player.isValid) return;
  const { pokemon } = scan;
  const at = player.location;
  const yaw = player.getRotation().y;
  const dots = new Set();
  for (const p of pokemon) {
    const cell = dotCell({ x: p.location.x - at.x, z: p.location.z - at.z }, yaw);
    if (cell) dots.add(MARKS.dot(...cell));
    if (dots.size >= MAX_DOTS) break;
  }
  const lines = [];
  lines[LINES.x] = String(Math.trunc(at.x));
  lines[LINES.y] = String(Math.trunc(at.y));
  lines[LINES.z] = String(Math.trunc(at.z));
  lines[LINES.version] = `v.${VERSION}`;
  const content = { marks: [MARKS.radar, side, MARKS.compass(compassFrame(yaw)), ...dots], lines };
  const marksJson = JSON.stringify(content.marks);
  const linesJson = JSON.stringify(content.lines);
  const last = sent.get(player.id);
  if (last && last.marks === marksJson && last.lines === linesJson) return;
  sent.set(player.id, { marks: marksJson, lines: linesJson });
  await cobblemon.hud(player, content);
}

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    if (busy.has(player.id)) continue;
    busy.add(player.id);
    update(player)
      .catch((err) => console.warn(`[cobblenav] radar: ${err?.message ?? err}`))
      .finally(() => busy.delete(player.id));
  }
}, INTERVAL);

world.afterEvents.playerLeave.subscribe((e) => {
  sent.delete(e.playerId);
  busy.delete(e.playerId);
  scans.delete(e.playerId);
});
