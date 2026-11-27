/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Bedrock's biome ids and their English names, for the Location screen. In
 * Java the names come from Minecraft's own lang files (`biome.minecraft.*`);
 * Bedrock has no such keys, so this port ships them: `tools/build-lang.mjs`
 * writes `cobblenav.biome.<id>` from this list, and the translations from
 * `lang/biomes/<code>.json`. A biome missing here shows as
 * "Unknown Biome", as in the mod. No `@minecraft/server` imports: Node reads
 * this file too.
 */
export const BIOME_NAMES = {
  bamboo_jungle: "Bamboo Jungle",
  bamboo_jungle_hills: "Bamboo Jungle Hills",
  basalt_deltas: "Basalt Deltas",
  beach: "Beach",
  birch_forest: "Birch Forest",
  birch_forest_hills: "Birch Forest Hills",
  birch_forest_hills_mutated: "Tall Birch Hills",
  birch_forest_mutated: "Old Growth Birch Forest",
  cherry_grove: "Cherry Grove",
  cold_beach: "Snowy Beach",
  cold_ocean: "Cold Ocean",
  cold_taiga: "Snowy Taiga",
  cold_taiga_hills: "Snowy Taiga Hills",
  cold_taiga_mutated: "Snowy Taiga Mountains",
  crimson_forest: "Crimson Forest",
  deep_cold_ocean: "Deep Cold Ocean",
  deep_dark: "Deep Dark",
  deep_frozen_ocean: "Deep Frozen Ocean",
  deep_lukewarm_ocean: "Deep Lukewarm Ocean",
  deep_ocean: "Deep Ocean",
  deep_warm_ocean: "Deep Warm Ocean",
  desert: "Desert",
  desert_hills: "Desert Hills",
  desert_mutated: "Desert Lakes",
  dripstone_caves: "Dripstone Caves",
  extreme_hills: "Windswept Hills",
  extreme_hills_edge: "Mountain Edge",
  extreme_hills_mutated: "Windswept Gravelly Hills",
  extreme_hills_plus_trees: "Windswept Forest",
  extreme_hills_plus_trees_mutated: "Gravelly Mountains+",
  flower_forest: "Flower Forest",
  forest: "Forest",
  forest_hills: "Wooded Hills",
  frozen_ocean: "Frozen Ocean",
  frozen_peaks: "Frozen Peaks",
  frozen_river: "Frozen River",
  grove: "Grove",
  hell: "Nether Wastes",
  ice_mountains: "Snowy Mountains",
  ice_plains: "Snowy Plains",
  ice_plains_spikes: "Ice Spikes",
  jagged_peaks: "Jagged Peaks",
  jungle: "Jungle",
  jungle_edge: "Sparse Jungle",
  jungle_edge_mutated: "Modified Jungle Edge",
  jungle_hills: "Jungle Hills",
  jungle_mutated: "Modified Jungle",
  legacy_frozen_ocean: "Legacy Frozen Ocean",
  lukewarm_ocean: "Lukewarm Ocean",
  lush_caves: "Lush Caves",
  mangrove_swamp: "Mangrove Swamp",
  meadow: "Meadow",
  mega_taiga: "Old Growth Pine Taiga",
  mega_taiga_hills: "Giant Tree Taiga Hills",
  mesa: "Badlands",
  mesa_bryce: "Eroded Badlands",
  mesa_plateau: "Badlands Plateau",
  mesa_plateau_mutated: "Modified Badlands Plateau",
  mesa_plateau_stone: "Wooded Badlands",
  mesa_plateau_stone_mutated: "Modified Wooded Badlands Plateau",
  mushroom_island: "Mushroom Fields",
  mushroom_island_shore: "Mushroom Field Shore",
  ocean: "Ocean",
  pale_garden: "Pale Garden",
  plains: "Plains",
  redwood_taiga_hills_mutated: "Giant Spruce Taiga Hills",
  redwood_taiga_mutated: "Old Growth Spruce Taiga",
  river: "River",
  roofed_forest: "Dark Forest",
  roofed_forest_mutated: "Dark Forest Hills",
  savanna: "Savanna",
  savanna_mutated: "Windswept Savanna",
  savanna_plateau: "Savanna Plateau",
  savanna_plateau_mutated: "Shattered Savanna Plateau",
  snowy_slopes: "Snowy Slopes",
  soulsand_valley: "Soul Sand Valley",
  stone_beach: "Stony Shore",
  stony_peaks: "Stony Peaks",
  sunflower_plains: "Sunflower Plains",
  swampland: "Swamp",
  swampland_mutated: "Swamp Hills",
  taiga: "Taiga",
  taiga_hills: "Taiga Hills",
  taiga_mutated: "Taiga Mountains",
  the_end: "The End",
  warm_ocean: "Warm Ocean",
  warped_forest: "Warped Forest",
};

/** The lang key of a biome id (`minecraft:plains` or `plains`), or `null` if unknown. */
export function biomeKey(biome) {
  const id = String(biome ?? "").replace(/^minecraft:/, "");
  return Object.hasOwn(BIOME_NAMES, id) ? `cobblenav.biome.${id}` : null;
}
