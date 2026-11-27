/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Diagnostics for testing, not part of Cobblenav: what Cobblemon Bedrock's API
 * answers where the player stands, in chat and in the content log (raw data,
 * so no lang keys).
 *
 * `/scriptevent cobblenav:debug.spawns` — the Location screen's spawn table:
 * biome, sampled area, buckets and entries per bucket.
 */

import { system } from "@minecraft/server";
import { cobblemon } from "./addon.js";

function say(player, text) {
  player.sendMessage(`§7[cobblenav]§r ${text}`);
  console.warn(`[cobblenav] ${text}`);
}

async function spawns(player) {
  say(player, "spawnTable({ player, area: true })…");
  const table = await cobblemon.spawnTable({ player, area: true });
  say(player, `biome: ${table.biome} | day: ${table.isDay} | at: ${table.at.x} ${table.at.y} ${table.at.z} (${table.at.dimension})`);
  say(player, `area: ${table.area?.positions ?? "-"} places, biomes: ${(table.area?.biomes ?? []).join(", ") || "-"}`);
  for (const { bucket, chance } of table.buckets) {
    const entries = table.entries.filter((e) => e.bucket === bucket);
    say(player, `${bucket} (${(chance * 100).toFixed(1)}%): ${entries.length} entries ${entries.slice(0, 5).map((e) => e.id).join(", ")}`);
  }
  say(player, `total entries: ${table.entries.length}; with place: ${table.entries.filter((e) => e.place).length}`);
  const one = await cobblemon.spawnTable({ player });
  say(player, `same spot without area: ${one.entries.length} entries in ${one.biome}`);
}

system.afterEvents.scriptEventReceive.subscribe((e) => {
  if (e.id !== "cobblenav:debug.spawns" || e.sourceEntity?.typeId !== "minecraft:player") return;
  const player = e.sourceEntity;
  spawns(player).catch((err) => say(player, `error: ${err?.message ?? err}`));
});
