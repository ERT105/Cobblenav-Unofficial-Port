/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * Layout pieces shared by the Pokénav screens (Location, Fishingnav): the
 * frame's size, toggle buttons, a spawn cell (`SpawnDataWidget`) and the spawn
 * details panel (`SpawnDataDetailWidget`). Read by the layouts, so no
 * `@minecraft/server` imports: Node reads this file too. See `layout.js` for
 * the element kinds.
 */

export const GUI = "textures/cobblenav/gui";

// —— PokenavScreen ——
export const WIDTH = 350;
export const HEIGHT = 250;
export const VERTICAL_BORDER_DEPTH = 21;
export const HORIZONTAL_BORDER_DEPTH = 16;
export const SCREEN_WIDTH = WIDTH - 2 * VERTICAL_BORDER_DEPTH;
export const SCREEN_HEIGHT = HEIGHT - 2 * HORIZONTAL_BORDER_DEPTH;

/** The screen area, dimmed while something blocks it (`blockWidgets`: black at alpha 70). */
export const DIM_RECT = [VERTICAL_BORDER_DEPTH, HORIZONTAL_BORDER_DEPTH, SCREEN_WIDTH, SCREEN_HEIGHT];
export const BLACK = { texture: "textures/ui/white_background", color: [0, 0, 0], alpha: 70 / 255 };

export const rgb = (c) => (Array.isArray(c) ? c.map((v) => v / 255) : [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => v / 255));

/** A button drawn bright while its slot says `enabled` and dimmed (0.6) while `disabled`. */
export function toggle(slot, texture, rect) {
  return [
    { kind: "static", slot, when: "enabled", texture, rect },
    { kind: "static", slot, when: "disabled", texture, rect, color: [0.6, 0.6, 0.6] },
    // Tappable only while enabled: a toggle on a borrowed slot must not catch taps meant for a cell.
    { kind: "button", slot, when: "enabled", rect },
  ];
}

// —— SpawnDataWidget ——
export const CELL = 45;
const MODEL_HEIGHT = 35;
const TRACK_SIZE = 12;

/** Biome platforms (`biome_platforms/*.json`): the marker in a cell's info slot that picks each. `bubbles` is fishing's. */
export const PLATFORMS = { default: "§1", plains: "§2", sand: "§3", stone: "§4", water: "§5", lava: "§6", bubbles: "§7" };
/** Dimension plates (`dimension_plates/*.json`). */
export const PLATES = { overworld: "§8", nether: "§9" };
/** A Pokémon the player has caught: the mod draws a Poké Ball behind it. */
export const OWNED = "§b";
/** A Pokémon of this kind is near (within the mod's 128-block box): the cell shows the track button. */
export const TRACKABLE = "§a";

/**
 * One spawn cell at (x, y): the sprite in an even slot (its name has
 * `textures/`), the info in the next (platform, plate and Poké Ball markers,
 * then the chance with its `%`). Tapping it taps the sprite slot.
 */
/** In a cell's sprite slot: a herd's leader, drawn with two smaller copies behind as its followers. */
export const HERD_CELL = "~hd~";
/**
 * Sprite slot names that aren't a Pokémon's picture start with `~d~`: a
 * herd's follower in a details slot borrowed from a cell
 * (`DETAIL_HERD_LEFT/RIGHT`), and an unknown Pokémon.
 */
const NOT_A_SPRITE = "~d~";
export const HERD_FOLLOWER = `${NOT_A_SPRITE}hf~`;
/** `UnknownSpawnResultData`: Cobblemon's unknown picture, smaller, lower and tinted. */
export const UNKNOWN_RESULT = `${NOT_A_SPRITE}uk~`;
const UNKNOWN_TEXTURE = "textures/ui/dex/mod/platform_unknown";
const UNKNOWN_TINT = [0.7, 1, 0.9];
/** `UnknownSpawnResultData.drawResult`: `MODEL_HEIGHT - 16` wide, 7 below the model's top, centered. */
function unknownResult(slot, x, y, scale = 1, extra = {}) {
  const size = (MODEL_HEIGHT - 16) * scale;
  return { kind: "static", slot, when: UNKNOWN_RESULT, texture: UNKNOWN_TEXTURE, color: UNKNOWN_TINT, rect: [x - size / 2, y + 7 * scale, size, size], ...extra };
}

/**
 * `BasicHerdSpawnResultRenderer`: followers at scale 10 against the leader's
 * 15, 10 pixels to each side (at the cell's size), standing on the same line.
 * `leader` is `[x, y, size]`.
 */
function herdFollowers(slot, leader, marker, extra = {}) {
  const [lx, ly, size] = leader;
  const small = (size * 10) / 15;
  const shift = (size * 10) / MODEL_HEIGHT;
  const center = lx + size / 2;
  return [-1, 1].map((side) => ({
    kind: "image",
    slot,
    when: marker,
    strip: [marker],
    rect: [center + side * shift - small / 2, ly + size - small, small, small],
    ...extra,
  }));
}

export function spawnCell(x, y, sprite, info) {
  const rect = [x, y, CELL, CELL];
  const model = [x + (CELL - MODEL_HEIGHT) / 2, y, MODEL_HEIGHT];
  return [
    ...Object.entries(PLATFORMS).map(([name, marker]) => ({ kind: "static", slot: info, when: marker, texture: `${GUI}/biome_platforms/${name}`, rect })),
    // `renderPokeBall`: a Poké Ball at the model's feet, left of it.
    { kind: "static", slot: info, when: OWNED, texture: "textures/items/poke_ball", rect: [x + 1, y + 19, 10, 10] },
    // A herd's followers first, behind its leader. A sprite slot can't name the
    // followers too, so a herd's cell shows its leader three times.
    ...herdFollowers(sprite, model, HERD_CELL),
    // `unless`: not a picture (an unknown Pokémon, or the slot lent to the open details' herd followers).
    { kind: "image", slot: sprite, when: "textures/", unless: NOT_A_SPRITE, strip: [HERD_CELL], rect: [model[0], model[1], MODEL_HEIGHT, MODEL_HEIGHT] },
    unknownResult(sprite, x + CELL / 2, y),
    ...Object.entries(PLATES).map(([name, marker]) => ({ kind: "static", slot: info, when: marker, texture: `${GUI}/dimension_plates/${name}`, rect })),
    { kind: "label", slot: info, when: "%", raw: true, rect: [x, y + MODEL_HEIGHT + 0.75, CELL, 9], align: "center", shadow: true, localize: false },
    { kind: "button", slot: sprite, when: "textures/", unless: HERD_FOLLOWER, rect },
    // `trackButton`: top-right, over the cell; it's the info slot's button.
    { kind: "static", slot: info, when: TRACKABLE, texture: `${GUI}/location/track`, rect: [x + CELL - TRACK_SIZE + 1, y + 1, TRACK_SIZE, TRACK_SIZE] },
    { kind: "button", slot: info, when: TRACKABLE, rect: [x + CELL - TRACK_SIZE + 1, y + 1, TRACK_SIZE, TRACK_SIZE] },
  ];
}

// —— SpawnDataDetailWidget / OpenedSpawnDataDetail / SectionWidget ——
const DETAIL_MENU = [146, 218];
const DETAIL_X = VERTICAL_BORDER_DEPTH;
const DETAIL_Y = HORIZONTAL_BORDER_DEPTH;
const DETAIL_MENU_X = DETAIL_X + SCREEN_WIDTH - DETAIL_MENU[0];
const SECTION_X = DETAIL_MENU_X + 9;
const SECTION_Y = DETAIL_Y + 7;
const SECTION_WIDTH = 133;
const SECTION_HEADER_SIDE = 6;
const DETAIL_ROW_HEIGHT = 10;
/** Rows shown at once (`SCROLLABLE_HEIGHT` 203): the mod scrolls, this port turns pages. */
export const DETAIL_ROWS = 20;
const DETAIL_BIG_BUTTON = [17, 23];
const DETAIL_LEFT_CENTER = DETAIL_X + (SCREEN_WIDTH - DETAIL_MENU[0]) / 2;
/** `OpeningSpawnDataDetail`: 2 ticks; the menu slides in from the right, the Pokémon rises from below. */
const DETAIL_OPENING = 2 / 20;
const SLIDE_IN = { appear: { from: [DETAIL_MENU[0], 0], seconds: DETAIL_OPENING } };
const RISE = { appear: { from: [0, DETAIL_MENU[1] / 2], seconds: DETAIL_OPENING } };

/** Section colors (`SectionWidget.color`), numbered as in the row markers. */
export const DETAIL_SECTIONS = { result: 1, rarity: 2, conditions: 3, anticonditions: 4 };
const SECTION_COLORS = { 1: [144, 213, 255], 2: [214, 180, 252], 3: [178, 228, 188], 4: [248, 208, 213] };

/** Text colors: 0 is the default (white); the rest are each collector's `color`. */
const TEXT_COLORS = [
  0xffffff, 0x2e8b57, 0x708090, 0x1e90ff, 0x4b0082, 0x00008b, 0xffd700, 0x87ceeb, 0x4682b4, 0xff8c00, 0x8b4513, 0x32cd32, 0x5f9ea0, 0x20b2aa,
  0x000080, 0xcd5c5c, 0x8a2be2, 0xa0522d, 0xd2691e,
];
/** Collector name → its index in `TEXT_COLORS`, for the row markers. */
export const DETAIL_COLORS = {
  biomes: 1,
  moon_phase: 2,
  under_open_sky: 3,
  y_height: 4,
  coordinates: 5,
  light: 6,
  sky_light: 7,
  weather: 8,
  time_range: 9,
  structures: 10,
  slime_chunk: 11,
  fluid_surface: 12,
  depth_surface: 3,
  fluid_submerged: 13,
  depth_submerged: 14,
  bait: 15,
  lure_level: 16,
  rod: 17,
  rod_type: 18,
};

/**
 * Row markers. A header row's name starts with `~h<section>~`; a text row's
 * with `~s<section>c<color>~` (color in two digits), one marker for both, so
 * each label removes a single marker: Bedrock gives up on long binding
 * expressions. No `#` in markers: it starts a binding name.
 */
export const headerMarker = (section) => `~h${section}~`;
/** `literal`: the text is shown as is, after a `§f` (a text that starts with a digit is read as a number and not shown). */
export const textMarker = (section, color, literal = false) => `~s${section}c${String(color).padStart(2, "0")}${literal ? "L" : ""}~`;

/**
 * The details' slots when they borrow the cells' slots from `base` (the first
 * cell's sprite slot). They skip `base`, `base + 2` and `base + 4` (the
 * Location support menu's) and their names never have a cell's markers
 * (`textures/` on even slots, `%` or `§` on odd ones).
 */
export function detailSlots(base) {
  return {
    /** A herd's followers, beside the sprite (cell sprite slots, free while the details are open). */
    DETAIL_HERD_LEFT: base,
    DETAIL_SPRITE: base + 1,
    DETAIL_HERD_RIGHT: base + 2,
    DETAIL_PREV: base + 3,
    DETAIL_NEXT: base + 5,
    /** The entry id, faint, in the corner; also shows the dimmed screen. */
    DETAIL_ID: base + 6,
    /** The close tab; also shows the menu background. */
    DETAIL_CLOSE: base + 7,
    DETAIL_UP: base + 8,
    DETAIL_DOWN: base + 9,
    DETAIL_FIRST_ROW: base + 12,
  };
}

/** One row of the detail panel: a section header, or a line on its section's color. */
function detailRow(slots, r) {
  return detailRowElements(slots, r).map((el) => ({ ...el, ...SLIDE_IN }));
}

function detailRowElements(slots, r) {
  const slot = slots.DETAIL_FIRST_ROW + r;
  const y = SECTION_Y + r * DETAIL_ROW_HEIGHT;
  const elements = [];
  for (const [n, color] of Object.entries(SECTION_COLORS)) {
    // The section's color behind each of its lines (`renderBody`).
    elements.push({ kind: "static", slot, when: `~s${n}c`, texture: "textures/ui/white_background", color: rgb(color), rect: [SECTION_X, y, SECTION_WIDTH, DETAIL_ROW_HEIGHT] });
    // The header, two rows tall, and its title.
    const header = { kind: "static", slot, when: headerMarker(n), color: rgb(color) };
    elements.push(
      { ...header, texture: `${GUI}/text_section_header_1`, rect: [SECTION_X, y, SECTION_HEADER_SIDE, 20] },
      { ...header, texture: `${GUI}/text_section_header_2`, rect: [SECTION_X + SECTION_HEADER_SIDE, y, SECTION_WIDTH - 2 * SECTION_HEADER_SIDE, 20] },
      { ...header, texture: `${GUI}/text_section_header_3`, rect: [SECTION_X + SECTION_WIDTH - SECTION_HEADER_SIDE, y, SECTION_HEADER_SIDE, 20] },
      { kind: "label", slot, when: headerMarker(n), strip: [headerMarker(n)], rect: [SECTION_X + 4, y + 6, SECTION_WIDTH - 8, 10] },
    );
    TEXT_COLORS.forEach((textColor, c) => {
      const marker = textMarker(n, c);
      elements.push({ kind: "label", slot, when: marker, strip: [marker], color: rgb(textColor), rect: [SECTION_X + 4, y + 1, SECTION_WIDTH - 8, 10] });
      const literal = textMarker(n, c, true);
      elements.push({ kind: "label", slot, when: literal, strip: [literal], raw: true, localize: false, color: rgb(textColor), rect: [SECTION_X + 4, y + 1, SECTION_WIDTH - 8, 10] });
    });
  }
  return elements;
}

const detailCloseRect = [DETAIL_MENU_X, DETAIL_Y + (SCREEN_HEIGHT - 18) / 2, 6, 18];
const detailPrevRect = [DETAIL_LEFT_CENTER - 75, DETAIL_Y + (SCREEN_HEIGHT - DETAIL_BIG_BUTTON[1]) / 2, ...DETAIL_BIG_BUTTON];
const detailNextRect = [DETAIL_LEFT_CENTER + 75 - DETAIL_BIG_BUTTON[0], DETAIL_Y + (SCREEN_HEIGHT - DETAIL_BIG_BUTTON[1]) / 2, ...DETAIL_BIG_BUTTON];

/** The dimmed screen behind the open details: put it under whatever stays bright (the radial menu). */
export function detailDim(slots) {
  return [{ kind: "static", slot: slots.DETAIL_ID, unless: "textures/", ...BLACK, rect: DIM_RECT }];
}

/** The open spawn details. */
export function detailElements(slots) {
  return [
    { kind: "static", slot: slots.DETAIL_CLOSE, when: "close", texture: `${GUI}/spawndata/menu`, rect: [DETAIL_MENU_X, DETAIL_Y, ...DETAIL_MENU], ...SLIDE_IN },
    { kind: "static", slot: slots.DETAIL_CLOSE, when: "close", texture: `${GUI}/spawndata/close`, rect: detailCloseRect, ...SLIDE_IN },
    { kind: "button", slot: slots.DETAIL_CLOSE, when: "close", rect: detailCloseRect, ...SLIDE_IN },
    // `drawResult` at scale 5, centered left of the menu.
    herdFollowers(slots.DETAIL_HERD_LEFT, [DETAIL_LEFT_CENTER - 45, DETAIL_Y + 36, 90], HERD_FOLLOWER, RISE)[0],
    herdFollowers(slots.DETAIL_HERD_RIGHT, [DETAIL_LEFT_CENTER - 45, DETAIL_Y + 36, 90], HERD_FOLLOWER, RISE)[1],
    { kind: "image", slot: slots.DETAIL_SPRITE, when: "textures/", unless: NOT_A_SPRITE, rect: [DETAIL_LEFT_CENTER - 45, DETAIL_Y + 36, 90, 90], ...RISE },
    // `drawResult` at scale 5 from 20 below the top: the unknown picture's place.
    unknownResult(slots.DETAIL_SPRITE, DETAIL_LEFT_CENTER, DETAIL_Y + 20, 5, RISE),
    ...toggle(slots.DETAIL_PREV, `${GUI}/button/prev_button_big`, detailPrevRect),
    ...toggle(slots.DETAIL_NEXT, `${GUI}/button/next_button_big`, detailNextRect),
    ...Array.from({ length: DETAIL_ROWS }, (_, r) => detailRow(slots, r)).flat(),
    ...toggle(slots.DETAIL_UP, `${GUI}/button/up_button`, [SECTION_X, DETAIL_Y + DETAIL_MENU[1] - 9, 11, 8]),
    ...toggle(slots.DETAIL_DOWN, `${GUI}/button/down_button`, [SECTION_X + 14, DETAIL_Y + DETAIL_MENU[1] - 9, 11, 8]),
    // The id, faint, right-aligned at the menu's bottom.
    { kind: "label", slot: slots.DETAIL_ID, unless: "textures/", localize: false, rect: [DETAIL_MENU_X, DETAIL_Y + SCREEN_HEIGHT - 8, DETAIL_MENU[0] - 1, 6], scale: 0.5, align: "right", color: rgb([99, 125, 138]), alpha: 40 / 255 },
  ];
}
