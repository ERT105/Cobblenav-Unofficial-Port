/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Pokéfinder screen layout (`PokefinderScreen`, `FilterListEntryWidget`,
 * `AddFilterButton`, `EvYieldFilterWidget`, `UncaughtFilterWidget`), shared by
 * the script and `tools/gen-ui.mjs`. Element kinds as in `../pokenav/layout.js`.
 *
 * The mod scrolls the filter list with the add buttons under it; here three
 * filters show at a time (with page buttons) and the add buttons stay below.
 */

import { GUI, rgb, toggle } from "../pokenav/widgets.js";

export const WIDTH = 288;
export const HEIGHT = 192;
const BORDER_WIDTH = 5;
const BUTTON_SIZE = 18;
const LIST_X = BORDER_WIDTH + 36;
const LIST_Y = BORDER_WIDTH + 16;
const LIST_WIDTH = 238;
const ENTRY_HEIGHT = 26;
const ENTRY_GAP = 6;
const REMOVE_SIZE = 16;
const WIDGET_WIDTH = 196;
const ICON = [22, 26];
const ADD = [46, 26];
const ADD_ICON_X = 19;
const CHECK_BOX = [32, 26];
const EV_LEFT_WIDTH = 4;

/** `ColorRepository`: `pokefinder_text` and `pokefinder_background`. */
const TEXT = rgb([1, 235, 95]);
const BACKGROUND = rgb([37, 52, 47]);

/** `RadarFilterTypeRegistry`, in its order: the add buttons and the type markers (`~t<n>~`). */
export const FILTER_TYPES = ["name", "properties", "label", "ev_yield", "uncaught"];
const TYPE_ICONS = { name: "name", properties: "pokemon_properties", label: "label", ev_yield: "ev_yield", uncaught: "uncaught" };
/** `EvYieldFilterWidget.STATS`, with their showdown ids (the lang keys). */
export const EV_STATS = [
  ["hp", "hp"],
  ["attack", "atk"],
  ["defence", "def"],
  ["specialAttack", "spa"],
  ["specialDefence", "spd"],
  ["speed", "spe"],
];

/** Filters shown at once. */
export const ROWS = 3;
const ROW_SLOTS = 8;

export const TITLE = "§c§n§3";

export const SLOT = {
  CLEAR: 0,
  BACK: 1,
  /** How many Pokémon around pass the filters (three digits). */
  COUNT: 2,
  PAGE_UP: 3,
  PAGE_DOWN: 4,
  /** One add button per filter type, in `FILTER_TYPES` order. */
  FIRST_ADD: 5,
  /** Row `r`: remove (+ type icon) at `FIRST_ROW + 8r`, the field next, then six EV check boxes. */
  FIRST_ROW: 10,
};

export const rowSlots = (r) => {
  const base = SLOT.FIRST_ROW + r * ROW_SLOTS;
  return { remove: base, field: base + 1, ev: Array.from({ length: 6 }, (_, i) => base + 2 + i) };
};

export const typeMarker = (type) => `~t${FILTER_TYPES.indexOf(type) + 1}~`;

function row(r) {
  const { remove, field, ev } = rowSlots(r);
  const y = LIST_Y + r * (ENTRY_HEIGHT + ENTRY_GAP);
  const widgetX = LIST_X + REMOVE_SIZE + 4;
  const iconRect = [widgetX + WIDGET_WIDTH, y, ...ICON];
  const fieldRect = [widgetX, y, WIDGET_WIDTH, ENTRY_HEIGHT];
  const textRect = [widgetX + 5, y + 8, WIDGET_WIDTH - 10, 10];
  const fieldTexture = { texture: `${GUI}/pokefinder/text`, uv: [0, 0], uvSize: [WIDGET_WIDTH, ENTRY_HEIGHT], rect: fieldRect };
  return [
    // The remove button and the type icon (`FilterListEntryWidget`).
    { kind: "static", slot: remove, texture: `${GUI}/pokefinder/remove`, rect: [LIST_X, y + (ENTRY_HEIGHT - REMOVE_SIZE) / 2, REMOVE_SIZE, REMOVE_SIZE] },
    { kind: "button", slot: remove, rect: [LIST_X, y + (ENTRY_HEIGHT - REMOVE_SIZE) / 2, REMOVE_SIZE, REMOVE_SIZE] },
    { kind: "static", slot: remove, texture: `${GUI}/pokefinder/icon_background`, rect: iconRect },
    ...FILTER_TYPES.map((type) => ({ kind: "static", slot: remove, when: typeMarker(type), texture: `${GUI}/pokefinder/${TYPE_ICONS[type]}`, rect: iconRect })),
    // A text filter: its field, tapped to edit (`~f~`).
    { kind: "static", slot: field, when: "~f~", ...fieldTexture },
    { kind: "label", slot: field, when: "~f~", strip: ["~f~"], raw: true, localize: false, color: TEXT, rect: textRect },
    { kind: "button", slot: field, when: "~f~", rect: fieldRect },
    // Uncaught: the field with "Uncaught:" and, right-aligned, the percentage (`~n~`, in the first EV slot).
    { kind: "static", slot: field, when: "~u~", ...fieldTexture },
    { kind: "label", slot: field, when: "~u~", strip: ["~u~"], color: TEXT, rect: textRect },
    { kind: "label", slot: ev[0], when: "~n~", strip: ["~n~"], raw: true, localize: false, color: TEXT, align: "right", rect: textRect },
    // EV yield: six check boxes (`on`/`off`) with the stat names.
    { kind: "static", slot: field, when: "~e~", texture: `${GUI}/pokefinder/ev_yield_left`, rect: [widgetX, y, EV_LEFT_WIDTH, ENTRY_HEIGHT] },
    ...EV_STATS.flatMap(([, id], i) => {
      const rect = [widgetX + EV_LEFT_WIDTH + CHECK_BOX[0] * i, y, ...CHECK_BOX];
      const textRectEv = [rect[0] + 2, y + (ENTRY_HEIGHT - 9) / 2, CHECK_BOX[0] - 4, 10];
      const key = `gui.cobblenav.pokefidner.ev_yield.${id}`;
      return [
        { kind: "static", slot: ev[i], when: "off", texture: `${GUI}/pokefinder/checkbox`, uv: [0, 0], uvSize: CHECK_BOX, rect },
        { kind: "static", slot: ev[i], when: "on", texture: `${GUI}/pokefinder/checkbox`, uv: [0, CHECK_BOX[1]], uvSize: CHECK_BOX, rect },
        { kind: "text", slot: ev[i], when: "off", text: key, color: TEXT, align: "center", rect: textRectEv },
        { kind: "text", slot: ev[i], when: "on", text: key, color: BACKGROUND, align: "center", rect: textRectEv },
        { kind: "button", slot: ev[i], when: "o", rect },
      ];
    }),
  ];
}

function addButton(j) {
  const type = FILTER_TYPES[j];
  // `TableView` with 5 columns: whole-pixel columns, the rest spread as gaps.
  const columns = FILTER_TYPES.length;
  const columnWidth = Math.trunc(LIST_WIDTH / columns);
  const gap = (LIST_WIDTH - columns * columnWidth) / (columns - 1);
  const x = Math.trunc(LIST_X + j * (columnWidth + gap));
  const y = LIST_Y + ROWS * (ENTRY_HEIGHT + ENTRY_GAP);
  const slot = SLOT.FIRST_ADD + j;
  return [
    { kind: "static", slot, texture: `${GUI}/pokefinder/add`, rect: [x, y, ...ADD] },
    { kind: "static", slot, texture: `${GUI}/pokefinder/${TYPE_ICONS[type]}`, rect: [x + ADD_ICON_X, y, ...ICON] },
    // While hovered (or focused with a controller), the type's name at the bottom, as the mod does.
    { kind: "button", slot, rect: [x, y, ...ADD], hoverText: { text: `gui.cobblenav.pokefinder.filter.${type}`, color: TEXT, rect: [BORDER_WIDTH + 87, BORDER_WIDTH + 171, 186, 10] } },
  ];
}

const backRect = [BORDER_WIDTH + 1, HEIGHT - BORDER_WIDTH - 1 - BUTTON_SIZE, BUTTON_SIZE, BUTTON_SIZE];
const clearRect = [BORDER_WIDTH + 1, BORDER_WIDTH + 1, BUTTON_SIZE, BUTTON_SIZE];

export const POKEFINDER_LAYOUT = {
  namespace: "cobblenav_pokefinder",
  title: TITLE,
  size: [WIDTH, HEIGHT],
  elements: [
    { kind: "static", texture: `${GUI}/pokefinder/background`, rect: [0, 0, WIDTH, HEIGHT] },
    { kind: "static", slot: SLOT.CLEAR, texture: `${GUI}/pokefinder/clear`, rect: clearRect },
    { kind: "button", slot: SLOT.CLEAR, rect: clearRect },
    { kind: "static", slot: SLOT.BACK, texture: `${GUI}/pokefinder/back`, rect: backRect },
    { kind: "button", slot: SLOT.BACK, rect: backRect },
    { kind: "label", slot: SLOT.COUNT, raw: true, localize: false, color: TEXT, align: "center", rect: [BORDER_WIDTH + 14 - 10, 86 + 7, 20, 10] },
    ...Array.from({ length: ROWS }, (_, r) => row(r)).flat(),
    ...FILTER_TYPES.flatMap((_, j) => addButton(j)),
    ...toggle(SLOT.PAGE_UP, `${GUI}/button/up_button`, [252, LIST_Y + ROWS * (ENTRY_HEIGHT + ENTRY_GAP) + ADD[1] + 6, 11, 8]),
    ...toggle(SLOT.PAGE_DOWN, `${GUI}/button/down_button`, [266, LIST_Y + ROWS * (ENTRY_HEIGHT + ENTRY_GAP) + ADD[1] + 6, 11, 8]),
  ],
};
