/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Pokénav screen layout (the frame and the Location screen), shared by
 * the script (slot numbers) and by `tools/gen-ui.mjs`, which turns it into
 * `RP/ui/cobblenav_pokenav.json`. This file must not import
 * `@minecraft/server`: Node reads it too.
 *
 * Coordinates are the mod's GUI pixels, relative to the top-left corner of
 * the 350×250 Pokénav (`PokenavScreen.WIDTH/HEIGHT`), so the numbers can be
 * checked against the Kotlin source. Elements are drawn in order (later on
 * top), like the mod's render order.
 *
 * Element kinds:
 * - `static`: a fixed texture. `frames` animates it as a flip book.
 * - `text`: a fixed lang key.
 * - `image`: draws the texture named by its slot.
 * - `label`: draws the text (or lang key) named by its slot. `raw` keeps the
 *   name's color codes.
 * - `button`: a tap area; only does something while the script lists its slot
 *   as touchable. It lights up while hovered or focused (so controller players
 *   see what's selected) unless `highlight: false`.
 * An element with a `slot` shows only while that slot isn't empty, and with
 * `when`/`unless` only while the slot's name contains (or doesn't contain)
 * that text: that's how one slot drives several pictures.
 */

import {
  BLACK,
  CELL,
  detailDim,
  detailElements,
  detailSlots,
  DIM_RECT,
  GUI,
  HEIGHT,
  HORIZONTAL_BORDER_DEPTH,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  spawnCell,
  toggle,
  VERTICAL_BORDER_DEPTH,
  WIDTH,
} from "./widgets.js";

export { DETAIL_ROWS, GUI, OWNED, PLATES, PLATFORMS } from "./widgets.js";

// —— RadialMenuState / OpenedRadialMenu ——
const MENU_DIAMETER = 20;
const ANIMATION_SHEET_WIDTH = 180;
const MENU_X = (WIDTH - MENU_DIAMETER) / 2;
const MENU_Y = HEIGHT - HORIZONTAL_BORDER_DEPTH - MENU_DIAMETER / 2;
/** The bottom of the scissor area: the closed menu button peeks out from under it. */
const SCISSOR_BOTTOM = HORIZONTAL_BORDER_DEPTH + SCREEN_HEIGHT + 1;
const RADIAL_ICON = 16;
const RADIAL_RADIUS = 40;

/** `OpenedRadialMenu.buttons`, in the mod's order. Map and Contacts are disabled in 2.4.2. */
export const RADIAL_BUTTONS = ["map", "location", "contacts", "switch_off"];
const RADIAL_DISABLED = new Set(["map", "contacts"]);

/** Where `OpenedRadialMenu` puts each button (half-steps around the top half). */
function radialPosition(index) {
  const angle = ((index + 0.5) / RADIAL_BUTTONS.length) * Math.PI - Math.PI / 2;
  return [Math.trunc(MENU_X + 1 - RADIAL_RADIUS * Math.sin(angle)), Math.trunc(MENU_Y - MENU_DIAMETER / 2 - RADIAL_RADIUS * Math.cos(angle))];
}

// —— StatusBarWidget ——
const STATUS_DECORATION_WIDTH = 16;
const STATUS_CLOCKS_WIDTH = 30;
const STATUS_SPACE = 4;
const STATUS_WIDTH = STATUS_DECORATION_WIDTH + STATUS_CLOCKS_WIDTH + STATUS_SPACE;
const STATUS_HEIGHT = 6;
const STATUS_X = WIDTH - VERTICAL_BORDER_DEPTH - STATUS_WIDTH - 2;
const STATUS_Y = HEIGHT - HORIZONTAL_BORDER_DEPTH - STATUS_HEIGHT;

// —— LocationScreen ——
const VIEW_X = VERTICAL_BORDER_DEPTH + 5;
const VIEW_Y = HORIZONTAL_BORDER_DEPTH + 20;
const VIEW_WIDTH = 298;
const VIEW_HEIGHT = 182;
const BUTTON_BLOCK_SPACE = 10;
const BUTTON_SPACE = 5;
const BUTTON_WIDTH = 15;
const BUTTON_HEIGHT = 16;
const CHECK_BOX_SIZE = 8;
const CHECK_BOX_OFFSET = 4;
const TABLE_MARGIN = 5;
const LOADING_FRAME = [18, 22];

// —— BucketSelectorWidget ——
const BUCKET_WIDTH = 80;
const BUCKET_HEIGHT = 16;
const BUCKET_BUTTON = [12, 10];
const BUCKET_X = VIEW_X;
const BUCKET_Y = VIEW_Y - BUCKET_HEIGHT;
/** The bucket name between the arrows. The mod shrinks a long one to fit; Bedrock can't, so it's a bit smaller. */
const BUCKET_LABEL = [BUCKET_X + BUCKET_BUTTON[0] + 2, BUCKET_Y + 4, BUCKET_WIDTH - 2 * BUCKET_BUTTON[0] - 2, 10];
const BUCKET_SCALE = 0.85;

// —— LocationInfoWidget ——
const SYMBOL = [13, 14];
const INFO_SPACE = 5;
const BIOME_WIDTH = 140;
const INFO_WIDTH = SYMBOL[0] + INFO_SPACE + BIOME_WIDTH;
const INFO_HEIGHT = 14;
const INFO_X = VIEW_X + VIEW_WIDTH - INFO_WIDTH;
const INFO_Y = VIEW_Y - INFO_HEIGHT;

// —— TableView / SpawnDataWidget ——
const COLUMNS = 6;
const H_GAP = 3;
const V_GAP = 4;
const TABLE_X = VIEW_X + TABLE_MARGIN;
const TABLE_Y = VIEW_Y + 1;
const TABLE_WIDTH = VIEW_WIDTH - 2 * TABLE_MARGIN;
const TABLE_PADDING = (TABLE_WIDTH - (COLUMNS * CELL + (COLUMNS - 1) * H_GAP)) / 2;
/** Rows shown at once: the mod scrolls, this port turns pages of this many rows. */
const ROWS = 3;

// —— ContextMenuWidget (the support menu) ——
const MENU_WIDTH = 220;
const MENU_TOP_HEIGHT = 9;
const MENU_BOTTOM_HEIGHT = 8;
/** The mod sizes the menu to its wrapped text; Bedrock can't measure it, so it's fixed. */
const HELP_HEIGHT = 170;
const HELP_X = (WIDTH - MENU_WIDTH) / 2;
const HELP_Y = HEIGHT / 2 - HELP_HEIGHT / 2;
const HELP_TEXT_SCALE = 0.8;

// —— Settings (this port): the camera drawn at the top of `pokenav_details` ——
const CAMERA_RECT = [164, 0, 22, 20];

/** What each slot of the Pokénav chest screen draws. */
export const SLOT = {
  CLOCK: 0,
  /**
   * The camera opens the settings. Every slot is taken, so its button shares
   * the clock's slot: always filled, and nothing else taps it.
   */
  SETTINGS: 0,
  /** The closed radial menu button. */
  RADIAL: 1,
  /** The dimmed screen behind the open radial menu; tapping it closes the menu. */
  DIM: 2,
  /** The open radial menu's center (closes it), with the disabled buttons. */
  RADIAL_CLOSE: 3,
  LOCATION: 4,
  SWITCH_OFF: 5,
  /** The bucket's lang key. */
  BUCKET: 6,
  /** Toggles: `enabled` or `disabled`. */
  PREV: 7,
  NEXT: 8,
  /** The sort button's texture. */
  SORT: 9,
  REFRESH: 10,
  /** The biome's lang key (or `gui.cobblenav.unknown_biome`). */
  BIOME: 11,
  /** The day or night symbol. */
  DAYTIME: 12,
  /** `box_on` or `box_off`. */
  CHECKBOX: 13,
  SUPPORT: 14,
  PAGE_UP: 15,
  PAGE_DOWN: 16,
  /** `loading` (animation) or a lang key (the empty message). */
  MESSAGE: 17,
  /** Cell `i`: its sprite in `FIRST_CELL + 2i`, its info (platform, plate, Poké Ball, chance) in the next. */
  FIRST_CELL: 18,
  /** While the support menu is open, the cells' slots hold it. */
  HELP_TEXT: 18,
  HELP_TEXT_2: 20,
  HELP_CANCEL: 22,
  /** While the spawn details are open, they borrow the cells' slots too (see `detailSlots`). */
  ...detailSlots(18),
};

const DETAIL_ELEMENTS = detailElements(SLOT);

export const CELLS = COLUMNS * ROWS;
export const COLUMN_COUNT = COLUMNS;

/** The chest title that marks this screen (an invisible, unique mark). */
export const TITLE = "§c§n§1";

function cell(i) {
  const x = Math.trunc(TABLE_PADDING + TABLE_X + (i % COLUMNS) * (CELL + H_GAP));
  const y = TABLE_Y + Math.floor(i / COLUMNS) * (CELL + V_GAP);
  return spawnCell(x, y, SLOT.FIRST_CELL + 2 * i, SLOT.FIRST_CELL + 2 * i + 1);
}

const closedVisible = SCISSOR_BOTTOM - MENU_Y;
const radialCloseRect = [MENU_X, MENU_Y - MENU_DIAMETER / 2, MENU_DIAMETER, MENU_DIAMETER];
/** `OpeningRadialMenu`: 3 ticks; the center rises half its size, the buttons fly out from it. */
const RADIAL_OPENING = 3 / 20;
const radialAppear = (rect) => ({ appear: { from: [MENU_X + 1 - rect[0], MENU_Y - rect[1]], seconds: RADIAL_OPENING } });
const centerAppear = { appear: { from: [0, MENU_DIAMETER / 2], seconds: RADIAL_OPENING } };

/** The Pokénav layout, read by `tools/gen-ui.mjs`. */
export const POKENAV_LAYOUT = {
  namespace: "cobblenav_pokenav",
  title: TITLE,
  size: [WIDTH, HEIGHT],
  elements: [
    // —— Frame ——
    { kind: "static", texture: `${GUI}/pokenav_borders`, rect: [0, 0, WIDTH, HEIGHT] },
    { kind: "static", texture: `${GUI}/generated/screen_location`, rect: [VERTICAL_BORDER_DEPTH, HORIZONTAL_BORDER_DEPTH - 1, SCREEN_WIDTH, SCREEN_HEIGHT + 2] },

    // —— Location: header ——
    { kind: "static", texture: `${GUI}/location/view_bg`, rect: [VIEW_X, VIEW_Y - BUCKET_HEIGHT, VIEW_WIDTH, VIEW_HEIGHT + BUCKET_HEIGHT] },
    ...toggle(SLOT.PREV, `${GUI}/button/prev_button`, [BUCKET_X + 2, BUCKET_Y + (BUCKET_HEIGHT - BUCKET_BUTTON[1]) / 2, ...BUCKET_BUTTON]),
    { kind: "label", slot: SLOT.BUCKET, unless: "boss", rect: BUCKET_LABEL, scale: BUCKET_SCALE, align: "center" },
    // `BOSS_BUCKET` is written in red.
    { kind: "label", slot: SLOT.BUCKET, when: "boss", rect: BUCKET_LABEL, scale: BUCKET_SCALE, align: "center", color: [1, 0.333, 0.333] },
    ...toggle(SLOT.NEXT, `${GUI}/button/next_button`, [BUCKET_X + BUCKET_WIDTH - BUCKET_BUTTON[0], BUCKET_Y + (BUCKET_HEIGHT - BUCKET_BUTTON[1]) / 2, ...BUCKET_BUTTON]),
    { kind: "image", slot: SLOT.SORT, rect: [VIEW_X + BUCKET_WIDTH + BUTTON_BLOCK_SPACE, VIEW_Y - (BUCKET_HEIGHT + BUTTON_HEIGHT) / 2, BUTTON_WIDTH, BUTTON_HEIGHT] },
    { kind: "button", slot: SLOT.SORT, rect: [VIEW_X + BUCKET_WIDTH + BUTTON_BLOCK_SPACE, VIEW_Y - (BUCKET_HEIGHT + BUTTON_HEIGHT) / 2, BUTTON_WIDTH, BUTTON_HEIGHT] },
    ...toggle(SLOT.REFRESH, `${GUI}/button/refresh_button`, [VIEW_X + BUCKET_WIDTH + BUTTON_BLOCK_SPACE + BUTTON_WIDTH + BUTTON_SPACE, VIEW_Y - (BUCKET_HEIGHT + BUTTON_HEIGHT) / 2, BUTTON_WIDTH, BUTTON_HEIGHT]),
    // Biome, right-aligned; an unknown one is red with a symbol, shifted left.
    { kind: "label", slot: SLOT.BIOME, unless: "unknown_biome", rect: [INFO_X, INFO_Y + 3, BIOME_WIDTH, 10], align: "right" },
    { kind: "label", slot: SLOT.BIOME, when: "unknown_biome", rect: [INFO_X, INFO_Y + 3, BIOME_WIDTH - SYMBOL[0] - INFO_SPACE, 10], align: "right", color: [1, 0.333, 0.333] },
    { kind: "static", slot: SLOT.BIOME, when: "unknown_biome", texture: `${GUI}/location/unknown_biome`, rect: [INFO_X + BIOME_WIDTH - SYMBOL[0], INFO_Y + (INFO_HEIGHT - SYMBOL[1]) / 2, ...SYMBOL] },
    { kind: "image", slot: SLOT.DAYTIME, rect: [INFO_X + BIOME_WIDTH + INFO_SPACE, INFO_Y + (INFO_HEIGHT - SYMBOL[1]) / 2, ...SYMBOL] },
    // Bottom: support button and the "apply bucket" check box.
    { kind: "static", slot: SLOT.SUPPORT, texture: `${GUI}/button/support_button`, rect: [VIEW_X, VIEW_Y + VIEW_HEIGHT, BUTTON_WIDTH, BUTTON_HEIGHT] },
    { kind: "button", slot: SLOT.SUPPORT, rect: [VIEW_X, VIEW_Y + VIEW_HEIGHT, BUTTON_WIDTH, BUTTON_HEIGHT] },
    { kind: "static", slot: SLOT.CHECKBOX, when: "box_off", texture: `${GUI}/button/default_checkbox`, uv: [0, 0], uvSize: [8, 8], rect: [VIEW_X + BUTTON_WIDTH + BUTTON_SPACE, VIEW_Y + VIEW_HEIGHT + CHECK_BOX_OFFSET, CHECK_BOX_SIZE, CHECK_BOX_SIZE] },
    { kind: "static", slot: SLOT.CHECKBOX, when: "box_on", texture: `${GUI}/button/default_checkbox`, uv: [0, 8], uvSize: [8, 8], rect: [VIEW_X + BUTTON_WIDTH + BUTTON_SPACE, VIEW_Y + VIEW_HEIGHT + CHECK_BOX_OFFSET, CHECK_BOX_SIZE, CHECK_BOX_SIZE] },
    { kind: "text", slot: SLOT.CHECKBOX, text: "gui.cobblenav.apply_bucket", rect: [VIEW_X + BUTTON_WIDTH + BUTTON_SPACE + CHECK_BOX_SIZE + 2, VIEW_Y + VIEW_HEIGHT + CHECK_BOX_OFFSET + 0.9, 160, 9], scale: 8 / 9 },
    { kind: "button", slot: SLOT.CHECKBOX, rect: [VIEW_X + BUTTON_WIDTH + BUTTON_SPACE, VIEW_Y + VIEW_HEIGHT + CHECK_BOX_OFFSET - 1, CHECK_BOX_SIZE + 2 + 160, CHECK_BOX_SIZE + 2] },
    // Pages (the mod scrolls the table instead).
    ...toggle(SLOT.PAGE_UP, `${GUI}/button/up_button`, [236, VIEW_Y + VIEW_HEIGHT + 5, 11, 8]),
    ...toggle(SLOT.PAGE_DOWN, `${GUI}/button/down_button`, [250, VIEW_Y + VIEW_HEIGHT + 5, 11, 8]),

    // —— Location: the spawns ——
    ...Array.from({ length: COLUMNS * ROWS }, (_, i) => cell(i)).flat(),
    {
      kind: "static",
      slot: SLOT.MESSAGE,
      when: "loading",
      texture: `${GUI}/location/loading_animation`,
      rect: [(WIDTH - LOADING_FRAME[0]) / 2, (HEIGHT - LOADING_FRAME[1]) / 2, ...LOADING_FRAME],
      uvSize: LOADING_FRAME,
      // `LOADING_LOOP_DURATION` is 10 ticks; the last of the 8 frames only shows at the very end.
      frames: { name: "loading", count: 7, step: LOADING_FRAME[0], seconds: 0.5 },
    },
    { kind: "label", slot: SLOT.MESSAGE, unless: "loading", rect: [VERTICAL_BORDER_DEPTH, HEIGHT / 2 - 4, SCREEN_WIDTH, 10], align: "center" },

    // The open spawn details block the screen as well.
    ...detailDim(SLOT),

    // —— Radial menu ——
    // The open radial menu blocks the screen: `blockWidgets` draws black at alpha 70.
    { kind: "static", slot: SLOT.DIM, ...BLACK, rect: DIM_RECT },
    // No highlight: it covers the whole screen.
    { kind: "button", slot: SLOT.DIM, rect: DIM_RECT, highlight: false },
    // Status bar: decoration and clock (text at 0.7 scale).
    { kind: "static", texture: `${GUI}/status_bar`, rect: [STATUS_X, STATUS_Y, STATUS_DECORATION_WIDTH, STATUS_HEIGHT] },
    { kind: "label", slot: SLOT.CLOCK, rect: [STATUS_X + STATUS_DECORATION_WIDTH + STATUS_SPACE, STATUS_Y, STATUS_CLOCKS_WIDTH + 10, 9], scale: 0.7, localize: false, raw: true },
    // Closed: frame 0 of the sheet at 0.6 alpha, cut by the scissor.
    { kind: "static", slot: SLOT.RADIAL, texture: `${GUI}/radialmenu/radial_menu`, rect: [MENU_X, MENU_Y, MENU_DIAMETER, closedVisible], uv: [0, 0], uvSize: [MENU_DIAMETER, closedVisible], alpha: 0.6 },
    { kind: "button", slot: SLOT.RADIAL, rect: [MENU_X, MENU_Y, MENU_DIAMETER, closedVisible] },
    // Open: the last frame of the sheet as the close button, and the four buttons.
    { kind: "static", slot: SLOT.RADIAL_CLOSE, texture: `${GUI}/radialmenu/radial_menu`, rect: radialCloseRect, uv: [ANIMATION_SHEET_WIDTH - MENU_DIAMETER, 0], uvSize: [MENU_DIAMETER, MENU_DIAMETER], ...centerAppear },
    { kind: "button", slot: SLOT.RADIAL_CLOSE, rect: radialCloseRect, ...centerAppear },
    ...RADIAL_BUTTONS.flatMap((name, i) => {
      const [x, y] = radialPosition(i);
      const rect = [x, y, RADIAL_ICON, RADIAL_ICON];
      const texture = `${GUI}/radialmenu/${name}`;
      if (RADIAL_DISABLED.has(name)) return [{ kind: "static", slot: SLOT.RADIAL_CLOSE, texture, rect, color: [0.6, 0.6, 0.6], ...radialAppear(rect) }];
      const slot = name === "location" ? SLOT.LOCATION : SLOT.SWITCH_OFF;
      return [
        { kind: "static", slot, texture, rect, ...radialAppear(rect) },
        { kind: "button", slot, rect, ...radialAppear(rect) },
      ];
    }),

    // —— Spawn details ——
    ...DETAIL_ELEMENTS,

    // —— Support menu (over the cells, whose slots it borrows) ——
    { kind: "static", slot: SLOT.HELP_TEXT, unless: "textures/", ...BLACK, rect: DIM_RECT },
    { kind: "static", slot: SLOT.HELP_TEXT, unless: "textures/", texture: "textures/ui/white_background", color: [132 / 255, 195 / 255, 219 / 255], alpha: 225 / 255, rect: [HELP_X, HELP_Y + 3, MENU_WIDTH, HELP_HEIGHT - 6] },
    { kind: "static", slot: SLOT.HELP_TEXT, unless: "textures/", texture: `${GUI}/context_menu_top`, rect: [HELP_X, HELP_Y, MENU_WIDTH, MENU_TOP_HEIGHT] },
    { kind: "static", slot: SLOT.HELP_TEXT, unless: "textures/", texture: `${GUI}/context_menu_bottom`, rect: [HELP_X, HELP_Y + HELP_HEIGHT - MENU_BOTTOM_HEIGHT, MENU_WIDTH, MENU_BOTTOM_HEIGHT] },
    { kind: "label", slot: SLOT.HELP_TEXT, unless: "textures/", rect: [HELP_X + 10, HELP_Y + MENU_TOP_HEIGHT, MENU_WIDTH - 20, 68], scale: HELP_TEXT_SCALE },
    { kind: "label", slot: SLOT.HELP_TEXT_2, unless: "textures/", rect: [HELP_X + 10, HELP_Y + MENU_TOP_HEIGHT + 74, MENU_WIDTH - 20, 76], scale: HELP_TEXT_SCALE },
    { kind: "static", slot: SLOT.HELP_CANCEL, unless: "textures/", texture: `${GUI}/button/cancel_button`, rect: [HELP_X + MENU_WIDTH - BUTTON_WIDTH + 1, HELP_Y + HELP_HEIGHT - BUTTON_HEIGHT + 5, BUTTON_WIDTH, BUTTON_HEIGHT] },
    { kind: "button", slot: SLOT.HELP_CANCEL, unless: "textures/", rect: [HELP_X + MENU_WIDTH - BUTTON_WIDTH + 1, HELP_Y + HELP_HEIGHT - BUTTON_HEIGHT + 5, BUTTON_WIDTH, BUTTON_HEIGHT] },

    // —— Overlay: the tinted glow and the details, over everything ——
    { kind: "static", texture: `${GUI}/generated/glow_location`, rect: [0, 0, WIDTH, HEIGHT] },
    { kind: "static", texture: `${GUI}/pokenav_details`, rect: [0, 0, WIDTH, HEIGHT] },
    // The camera, over the frame: opens the settings (`settings.js`).
    { kind: "button", slot: SLOT.SETTINGS, rect: CAMERA_RECT },
  ],
};
