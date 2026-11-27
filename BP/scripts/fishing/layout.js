/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Fishingnav screen layout (`FishingnavScreen`, `FishingContextWidget`,
 * `BucketViewWidget`), shared by the script and `tools/gen-ui.mjs`. Same
 * element kinds and coordinates as the Pokénav layout (`../pokenav/layout.js`).
 *
 * The mod scrolls one long column: the sky, then each bucket deeper and
 * darker. Here each page shows one bucket (the first page with the sky above
 * it), and the up/down buttons turn pages, as the mod's jump between buckets.
 */

import {
  CELL,
  detailDim,
  detailElements,
  detailSlots,
  GUI,
  HEIGHT,
  HORIZONTAL_BORDER_DEPTH,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  spawnCell,
  toggle,
  VERTICAL_BORDER_DEPTH,
  WIDTH,
} from "../pokenav/widgets.js";

// —— FishingnavScreen ——
const PANEL_WIDTH = 20;
const DEPTH = [9, 12];
const SWITCH_OFF_SIZE = 15;
const NAV_BUTTON = [11, 8];
const BUTTON = [15, 16];
const BUTTON_GAP = 14;
const WEATHER_WIDGET_HEIGHT = 40;
const LOADING_FRAME = [18, 22];

const AREA_X = VERTICAL_BORDER_DEPTH + PANEL_WIDTH;
const AREA_Y = HORIZONTAL_BORDER_DEPTH;
const AREA_WIDTH = WIDTH - 2 * VERTICAL_BORDER_DEPTH - PANEL_WIDTH;

// —— FishingContextWidget (the sky) ——
const SKY = [AREA_X, AREA_Y, AREA_WIDTH, WEATHER_WIDGET_HEIGHT];
const SUN = [20, 21];
const HOOK = [10, 10];
/** Sun and moon positions: one every 500 ticks. */
export const SKY_POSITIONS = 48;

/** `FishingContextWidget.renderWidget`: where the sun and the moon are at `time`. */
function skyPosition(time, sun) {
  const degrees = (time / 24000) * 360 + (sun ? 180 : 0);
  const angle = (degrees * Math.PI) / 180;
  const centerX = SKY[0] + (SKY[2] - SUN[0]) / 2;
  const centerY = SKY[1] + SKY[3];
  return [centerX + (SKY[2] / 2) * Math.cos(angle), centerY + SKY[3] * Math.sin(angle)];
}

// —— BucketViewWidget ——
const COLUMNS = 5;
const ROWS = 3;
const SEPARATOR_HEIGHT = 4;
const BUCKET_PADDING = 4;
const BUCKET_LABEL_WIDTH = 60;
const DITHERING_HEIGHT = 20;
const VERTICAL_PADDING = 4;
const BUCKET_Y = AREA_Y + WEATHER_WIDGET_HEIGHT;
/** `BucketViewWidget`'s table: 5 columns in the width plus 4, centered. */
const VIEW_WIDTH = AREA_WIDTH + 4;
const COLUMN_WIDTH = Math.trunc(AREA_WIDTH / COLUMNS);
const H_GAP = (AREA_WIDTH - COLUMNS * COLUMN_WIDTH) / (COLUMNS - 1);
const TABLE_PADDING = (VIEW_WIDTH - (COLUMNS * COLUMN_WIDTH + (COLUMNS - 1) * H_GAP)) / 2;

/** Cells per page. */
export const CELLS = COLUMNS * ROWS;

export const TITLE = "§c§n§2";

export const SLOT = {
  SWITCH_OFF: 0,
  REFRESH: 1,
  UP: 2,
  DOWN: 3,
  /** The top band: the sky's color on the first page, the bucket above's on the rest. */
  BAND: 4,
  /** `~aNN~`: the sun's position step. */
  SUN: 5,
  /** `~aNN~` and the moon phase's texture. */
  MOON: 6,
  /** `stars` at night. */
  STARS: 7,
  /** The rod's Poké Ball, with the hook under it. */
  BALL: 8,
  /** The bait on the rod, tinted blue. */
  BAIT: 9,
  /** The bucket's color. */
  BUCKET: 10,
  /** The dithering into the bucket, in its color. */
  DITHER: 11,
  /** The bucket's name, with the separator line. */
  BUCKET_NAME: 12,
  /** `loading` or the empty message. */
  MESSAGE: 13,
  /** `~cK~` for each cloud shown. */
  CLOUDS: 14,
  /** Wingull's sprite, when it flies by. */
  WINGULL: 15,
  FIRST_CELL: 16,
  ...detailSlots(16),
};

const stepMarker = (k) => `~a${String(k).padStart(2, "0")}~`;

// —— Clouds and Wingull (`FishingContextWidget`) ——
const CLOUD = [40, 21];
/** `maxCloudNumber`: the clouds there are; the script shows half to all of them. */
export const MAX_CLOUDS = 8;
/** `maxCloudVelocity`: a cloud moves 1–6 / 50 pixels per game tick. */
const MAX_CLOUD_VELOCITY = 6;
export const MAX_CLOUD_OPACITY = 0.95;
export const cloudMarker = (k) => `~c${k}~`;
/** `WINGULL_CHANCE`: `Random.nextInt(100) <= 6`. */
export const WINGULL_CHANCE = 7 / 100;
const WINGULL = [20, 20];
/**
 * The mod turns Wingull's model round at each end of its flight; a sprite
 * can't turn, so it only flies the way it faces (-1: to the left), then
 * waits out of sight. 0.2 pixels per frame: about 12 per second.
 */
const WINGULL_DIRECTION = -1;
const WINGULL_SPEED = 12;
const WINGULL_WAIT = 60;

/**
 * The clouds' places and speeds, random in the mod each time the screen
 * opens; here fixed when the UI is built (a seeded sequence), and the script
 * picks which of them show. Each drifts from its place to one end of the sky
 * and then back and forth between the ends, as in `renderClouds`.
 */
function clouds() {
  let seed = 0x5eed;
  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x80000000;
  };
  const range = (min, max) => min + Math.floor(random() * (max - min + 1));
  const minX = -CLOUD[0];
  const maxX = SKY[2];
  const elements = [];
  for (let k = 0; k < MAX_CLOUDS; k++) {
    const x = range(minX, maxX);
    const y = range(0, SKY[3] - 10 - CLOUD[1]);
    const speed = (range(Math.trunc(MAX_CLOUD_VELOCITY / 4), MAX_CLOUD_VELOCITY) / 50) * 20;
    const [first, second] = random() < 0.5 ? [maxX, minX] : [minX, maxX];
    const time = (from, to) => Math.abs(to - from) / speed;
    elements.push({
      kind: "static",
      slot: SLOT.CLOUDS,
      when: cloudMarker(k),
      clip: SKY,
      texture: `${GUI}/fishing/cloud_1`,
      alpha: MAX_CLOUD_OPACITY,
      rect: [SKY[0] + x, SKY[1] + y, ...CLOUD],
      path: {
        steps: [
          { by: [first - x, 0], seconds: time(x, first) },
          { by: [second - x, 0], seconds: time(first, second) },
          { by: [first - x, 0], seconds: time(second, first) },
        ],
        loop: 1,
      },
    });
  }
  return elements;
}

/** Wingull flying by, from one side of the sky to the other. */
function wingull() {
  const start = WINGULL_DIRECTION < 0 ? SKY[2] : -WINGULL[0];
  const end = WINGULL_DIRECTION < 0 ? -WINGULL[0] : SKY[2];
  return {
    kind: "image",
    slot: SLOT.WINGULL,
    clip: SKY,
    rect: [SKY[0] + start, SKY[1] + 2, ...WINGULL],
    path: {
      steps: [
        { by: [end - start, 0], seconds: Math.abs(end - start) / WINGULL_SPEED },
        { by: [end - start, 0], seconds: WINGULL_WAIT },
      ],
      loop: 0,
    },
  };
}
export { stepMarker };

function skyBodies() {
  const sun = [];
  const moon = [];
  for (let k = 0; k < SKY_POSITIONS; k++) {
    const time = k * (24000 / SKY_POSITIONS);
    const [sx, sy] = skyPosition(time, true);
    const [mx, my] = skyPosition(time, false);
    sun.push({ kind: "static", slot: SLOT.SUN, when: stepMarker(k), clip: SKY, texture: `${GUI}/fishing/sun`, rect: [sx, sy, ...SUN] });
    moon.push({ kind: "image", slot: SLOT.MOON, when: stepMarker(k), strip: [stepMarker(k)], clip: SKY, rect: [mx, my, ...SUN] });
  }
  return [...sun, ...moon];
}

function cell(i) {
  const x = Math.trunc(TABLE_PADDING + AREA_X + (i % COLUMNS) * (COLUMN_WIDTH + H_GAP));
  const y = BUCKET_Y + VERTICAL_PADDING + Math.floor(i / COLUMNS) * (CELL + VERTICAL_PADDING);
  return spawnCell(x, y, SLOT.FIRST_CELL + 2 * i, SLOT.FIRST_CELL + 2 * i + 1);
}

const ballRect = [SKY[0] + (SKY[2] - 16) / 2, SKY[1] + SKY[3] - 14, 16, 16];
const switchOffRect = [VERTICAL_BORDER_DEPTH + 2, HORIZONTAL_BORDER_DEPTH + 2, SWITCH_OFF_SIZE, SWITCH_OFF_SIZE];

export const FISHINGNAV_LAYOUT = {
  namespace: "cobblenav_fishingnav",
  title: TITLE,
  size: [WIDTH, HEIGHT],
  elements: [
    { kind: "static", texture: `${GUI}/pokenav_borders`, rect: [0, 0, WIDTH, HEIGHT] },
    { kind: "static", texture: `${GUI}/generated/screen_fishing`, rect: [VERTICAL_BORDER_DEPTH, HORIZONTAL_BORDER_DEPTH - 1, SCREEN_WIDTH, SCREEN_HEIGHT + 2] },
    // `renderOnBackLayer`: the side panel and the depth symbol.
    { kind: "static", texture: `${GUI}/fishing/panel`, rect: [VERTICAL_BORDER_DEPTH, HORIZONTAL_BORDER_DEPTH, PANEL_WIDTH, SCREEN_HEIGHT] },
    { kind: "static", texture: `${GUI}/fishing/depth_symbol`, alpha: 0.6, rect: [VERTICAL_BORDER_DEPTH + (PANEL_WIDTH - DEPTH[0]) / 2, (HEIGHT - DEPTH[1]) / 2, ...DEPTH] },

    // —— The sky (first page) or the bucket above ——
    { kind: "image", slot: SLOT.BAND, rect: SKY },
    // Stars: 308×70 texture, the top-left 288×40 of it.
    { kind: "static", slot: SLOT.STARS, texture: `${GUI}/fishing/stars`, uv: [0, 0], uvSize: [SKY[2], SKY[3]], rect: SKY },
    ...skyBodies(),
    { kind: "image", slot: SLOT.BALL, rect: ballRect },

    // —— The bucket ——
    { kind: "image", slot: SLOT.BUCKET, rect: [AREA_X, BUCKET_Y, AREA_WIDTH, HEIGHT - HORIZONTAL_BORDER_DEPTH - BUCKET_Y] },
    { kind: "image", slot: SLOT.DITHER, rect: [AREA_X, BUCKET_Y - DITHERING_HEIGHT, AREA_WIDTH, DITHERING_HEIGHT] },
    { kind: "static", slot: SLOT.BUCKET_NAME, texture: "textures/ui/white_background", color: [225 / 255, 225 / 255, 225 / 255], alpha: 225 / 255, rect: [AREA_X, BUCKET_Y - SEPARATOR_HEIGHT / 2, VIEW_WIDTH - BUCKET_LABEL_WIDTH - BUCKET_PADDING, SEPARATOR_HEIGHT] },
    { kind: "label", slot: SLOT.BUCKET_NAME, shadow: true, rect: [AREA_X + VIEW_WIDTH - BUCKET_LABEL_WIDTH, BUCKET_Y - SEPARATOR_HEIGHT - 0.4, BUCKET_LABEL_WIDTH, 10] },
    ...Array.from({ length: CELLS }, (_, i) => cell(i)).flat(),

    // The bait (drawn outside the sky's scissor, at 0.6 scale, tinted blue) and the hook.
    { kind: "image", slot: SLOT.BAIT, color: [0.4, 0.4, 1], rect: [SKY[0] + (SKY[2] - 9.6) / 2, SKY[1] + SKY[3] + 3, 9.6, 9.6] },
    { kind: "static", slot: SLOT.BALL, texture: `${GUI}/fishing/hook`, rect: [SKY[0] + (SKY[2] - HOOK[0]) / 2, SKY[1] + SKY[3] - 1, ...HOOK] },
    ...clouds(),
    wingull(),

    // —— Side buttons ——
    { kind: "static", slot: SLOT.SWITCH_OFF, texture: `${GUI}/radialmenu/switch_off`, rect: switchOffRect },
    { kind: "button", slot: SLOT.SWITCH_OFF, rect: switchOffRect },
    ...toggle(SLOT.REFRESH, `${GUI}/button/refresh_button`, [VERTICAL_BORDER_DEPTH + 2, HEIGHT / 2 - 2 * BUTTON_GAP - NAV_BUTTON[1] - BUTTON[1], ...BUTTON]),
    ...toggle(SLOT.UP, `${GUI}/button/up_button`, [VERTICAL_BORDER_DEPTH + 4, HEIGHT / 2 - BUTTON_GAP - NAV_BUTTON[1], ...NAV_BUTTON]),
    ...toggle(SLOT.DOWN, `${GUI}/button/down_button`, [VERTICAL_BORDER_DEPTH + 4, HEIGHT / 2 + BUTTON_GAP, ...NAV_BUTTON]),

    {
      kind: "static",
      slot: SLOT.MESSAGE,
      when: "loading",
      texture: `${GUI}/location/loading_animation`,
      rect: [(WIDTH - LOADING_FRAME[0]) / 2, (HEIGHT - LOADING_FRAME[1]) / 2, ...LOADING_FRAME],
      uvSize: LOADING_FRAME,
      frames: { name: "loading", count: 7, step: LOADING_FRAME[0], seconds: 0.5 },
    },

    // —— Spawn details ——
    ...detailDim(SLOT),
    ...detailElements(SLOT),

    { kind: "static", texture: `${GUI}/generated/glow_fishing`, rect: [0, 0, WIDTH, HEIGHT] },
    { kind: "static", texture: `${GUI}/pokenav_details`, rect: [0, 0, WIDTH, HEIGHT] },
  ],
};
