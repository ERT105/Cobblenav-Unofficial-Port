/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Generates the Pokéfinder radar on the HUD (`RP/ui/cobblenav_hud.json`) and
 * adds it to the HUD with `modifications` (`RP/ui/hud_screen.json`), as the
 * API's HUD channel asks: never redefining `hud_title_text`. Geometry from
 * `BP/scripts/pokefinder/hud.js`. Called by `gen-ui.mjs`.
 */

import { COMPASS, COORDINATES, DOT_SIZE, CELL, FIRST_ROW, GRID, HEIGHT, LINES, MARKS, OFFSET, SCALE_TEXT, TEXT_SCALE, VERSION_TEXT, WIDTH } from "../BP/scripts/pokefinder/hud.js";

const NS = "cobblenav_hud";
const GUI = "textures/cobblenav/gui/pokefinder";
/** `pokefinder_text`. */
const TEXT = [1 / 255, 235 / 255, 95 / 255];
/** The title's line height at scale 1. */
const LINE_HEIGHT = 10;

const TITLE = { binding_name: "#hud_title_text_string", binding_type: "global" };
const shownWith = (mark) => [TITLE, { binding_type: "view", source_property_name: `(not ((#hud_title_text_string - '|cobblenav:${mark}|') = #hud_title_text_string))`, target_property_name: "#visible" }];
const at = (x, y, w, h) => ({ anchor_from: "top_left", anchor_to: "top_left", offset: [x, y], size: [w, h] });

/** One title row, cut out of the whole title by a clipping panel. */
function line(row, x, y, width) {
  const height = LINE_HEIGHT * TEXT_SCALE;
  return {
    type: "panel",
    ...at(x, y, width, height),
    clips_children: true,
    controls: [
      {
        text: {
          type: "label",
          ...at(0, -(FIRST_ROW + row) * height, 400, 400),
          text: "#text",
          color: TEXT,
          localize: false,
          font_scale_factor: TEXT_SCALE,
          bindings: [{ binding_name: "#hud_title_text_string", binding_name_override: "#text", binding_type: "global" }],
        },
      },
    ],
  };
}

export function buildHud() {
  const radar = [];
  radar.push({ bg: { type: "image", texture: `${GUI}/overlay`, ...at(0, 0, WIDTH, HEIGHT), layer: 1 } });
  // `renderCompass`: one frame of the 8 in the sheet.
  const compassXY = COMPASS.offset - Math.trunc(COMPASS.size / 2);
  for (let frame = 0; frame < COMPASS.frames; frame++) {
    radar.push({
      [`compass_${frame}`]: {
        type: "image",
        texture: `${GUI}/compass`,
        ...at(compassXY, compassXY, COMPASS.size, COMPASS.size),
        uv: [COMPASS.size * frame, 0],
        uv_size: [COMPASS.size, COMPASS.size],
        layer: 2,
        bindings: shownWith(MARKS.compass(frame)),
      },
    });
  }
  // The dots, one per grid cell, in a panel per row that only shows while the
  // title has a dot in that row: the empty rows' dots stay hidden.
  for (let row = 0; row < GRID.rows; row++) {
    const y = GRID.y0 + row * CELL + (CELL - DOT_SIZE) / 2;
    if (y < 0 || y + DOT_SIZE > HEIGHT) continue;
    const dots = [];
    for (let column = 0; column < GRID.columns; column++) {
      const x = GRID.x0 + column * CELL + (CELL - DOT_SIZE) / 2;
      if (x < 0 || x + DOT_SIZE > WIDTH) continue;
      dots.push({ [`d${column}`]: { type: "image", texture: `${GUI}/dot`, ...at(x, 0, DOT_SIZE, DOT_SIZE), bindings: shownWith(MARKS.dot(column, row)) } });
    }
    radar.push({
      [`row${row}`]: {
        type: "panel",
        ...at(0, y, WIDTH, DOT_SIZE),
        layer: 3,
        bindings: [TITLE, { binding_type: "view", source_property_name: `(not ((#hud_title_text_string - '${MARKS.rowPrefix(row)}') = #hud_title_text_string))`, target_property_name: "#visible" }],
        controls: dots,
      },
    });
  }
  // Coordinates, the scale and the version.
  for (const [i, axis] of ["x", "y", "z"].entries()) {
    radar.push({ [`coord_${axis}`]: { ...line(LINES[axis], COORDINATES.x, COORDINATES.y + COORDINATES.gap * i, 16), layer: 4 } });
  }
  radar.push({ version: { ...line(LINES.version, VERSION_TEXT.x, VERSION_TEXT.y, 23), layer: 4 } });
  radar.push({
    scale: {
      type: "label",
      ...at(SCALE_TEXT.x, SCALE_TEXT.y, 60, 5),
      text: SCALE_TEXT.text,
      color: TEXT,
      localize: false,
      font_scale_factor: TEXT_SCALE,
      layer: 4,
    },
  });

  // The radar once, placed twice.
  const placement = (anchor, offset, mark) => ({ anchor_from: anchor, anchor_to: anchor, offset, bindings: shownWith(mark) });

  const json = {
    namespace: NS,
    radar: { type: "panel", size: [WIDTH, HEIGHT], controls: radar },
    root: {
      type: "panel",
      size: ["100%", "100%"],
      layer: 30,
      bindings: shownWith(MARKS.radar),
      // `PokefinderOverlay`: bottom right when the Pokéfinder is in the main hand, bottom left otherwise.
      controls: [{ [`right@${NS}.radar`]: placement("bottom_right", [-OFFSET, -OFFSET], MARKS.right) }, { [`left@${NS}.radar`]: placement("bottom_left", [OFFSET, -OFFSET], MARKS.left) }],
    },
  };
  const hudScreen = {
    namespace: "hud",
    root_panel: {
      modifications: [{ array_name: "controls", operation: "insert_back", value: [{ [`cobblenav_hud@${NS}.root`]: {} }] }],
    },
  };
  return { file: `${NS}.json`, json, hudScreen };
}
