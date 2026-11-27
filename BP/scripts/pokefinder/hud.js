/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Pokéfinder radar (`PokefinderOverlay`) on the HUD: its geometry and
 * marks, shared by the script (`radar.js`) and `tools/gen-hud.mjs`. No
 * `@minecraft/server` imports: Node reads this file too.
 *
 * Through the API's HUD channel: marks in the title (`|cobblenav:<mark>|`)
 * show the radar, its side, the compass frame and the dots; lines (the
 * title's first rows, before the marks) carry the coordinates and the version.
 */

export const WIDTH = 145;
export const HEIGHT = 97;
/** `pokefinderOverlayOffsetX/Y` defaults. */
export const OFFSET = 10;
export const COMPASS = { size: 25, sheetWidth: 200, offset: 15, frames: 8 };
export const RADAR_SCALE = 0.55;
export const DOT_SIZE = 3;
/** Text at 0.4 scale, as `TEXT_SCALE`. */
export const TEXT_SCALE = 0.4;
export const COORDINATES = { x: 127, y: 6.4, gap: 6.1 };
export const SCALE_TEXT = { x: 9, y: 91, text: "1 : 2.844" };
export const VERSION_TEXT = { x: 4, y: 84 };

/** The title rows the API gives add-ons start here (`firstRow`). */
export const FIRST_ROW = 0;
/** Lines: x, y, z, version. */
export const LINES = { x: 0, y: 1, z: 2, version: 3 };

/**
 * Dots can't be placed freely on the HUD: they snap to a grid of cells, each
 * shown by its own mark. `CELL` pixels per cell, over the part of the radar a
 * dot can reach (±64 blocks × 0.55, turned, from the center).
 */
export const CELL = 5;
const CENTER_X = Math.trunc(WIDTH / 2) - Math.trunc(DOT_SIZE / 2);
const CENTER_Y = Math.trunc(HEIGHT / 2) - Math.trunc(DOT_SIZE / 2);
export const GRID = {
  x0: CENTER_X - 10 * CELL,
  y0: 0,
  columns: 21,
  rows: Math.ceil(HEIGHT / CELL),
};

export const MARKS = {
  radar: "radar",
  right: "right",
  left: "left",
  compass: (frame) => `compass_${frame}`,
  // Row first, so a row's panel can check for any dot in it (`rowPrefix`).
  dot: (column, row) => `dot_${String(row).padStart(2, "0")}_${String(column).padStart(2, "0")}`,
  /** In the title, any dot of this row: `cobblenav:dot_07_` (part of `|cobblenav:dot_07_05|`). */
  rowPrefix: (row) => `cobblenav:dot_${String(row).padStart(2, "0")}_`,
};

/** `renderPokemonDots`: a Pokémon's dot on the radar, as a grid cell (or null off the grid). */
export function dotCell(offset, yaw) {
  const angle = ((180 - yaw) * Math.PI) / 180;
  const vx = offset.x * RADAR_SCALE;
  const vz = offset.z * RADAR_SCALE;
  const x = Math.floor(CENTER_X + vx * Math.cos(angle) - vz * Math.sin(angle));
  const y = Math.floor(CENTER_Y + vx * Math.sin(angle) + vz * Math.cos(angle));
  const column = Math.floor((x - GRID.x0) / CELL);
  const row = Math.floor((y - GRID.y0) / CELL);
  if (column < 0 || column >= GRID.columns || row < 0 || row >= GRID.rows) return null;
  return [column, row];
}

/** `renderCompass`: the frame for the player's yaw. */
export function compassFrame(yaw) {
  return ((Math.round((((180 - yaw) % 360) + 360) % 360 / 45) % COMPASS.frames) + COMPASS.frames) % COMPASS.frames;
}
