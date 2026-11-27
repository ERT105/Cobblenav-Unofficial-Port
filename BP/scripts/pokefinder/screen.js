/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Pokéfinder (`Pokefinder` item, `PokefinderScreen`): the radar's
 * filters, and how many Pokémon around pass them.
 *
 * Text filters can't be typed into a chest screen: tapping one closes the
 * screen and opens a form with a text field; the next tap on the item opens
 * the screen again with the new value.
 *
 * The radar itself (`PokefinderOverlay`, on the HUD while holding the item)
 * is in `radar.js`.
 */

import { system, world } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { CHEST_EMPTY_NAME, closeChestScreen, hasOpenChestScreen, redrawChestScreen, registerChestScreen } from "../cobblemon-bedrock-api.js";
import { ADDON } from "../addon.js";
import { POKEFINDER_ITEMS } from "../pokenav/items.js";
import { EV_STATS, FILTER_TYPES, ROWS, rowSlots, SLOT, TITLE, typeMarker } from "./layout.js";
import { filterText, loadFilters, matchingPokemon, newFilter, saveFilters, setFilterText, uncaughtPercent } from "./filters.js";


/** `PokefinderScreen` plays the PC sound at pitch 2. */
const OPENING_SOUND = { id: "cooblemon.pc.on", volume: 0.1, pitch: 2 };
/** How often the count is refreshed while open, in ticks. */
const COUNT_INTERVAL = 20;

/** Players with this screen open, and their state. */
const open = new Map();

function redraw(player) {
  if (player.isValid) redrawChestScreen(player);
}

async function refresh(player, state) {
  if (state.counting) return;
  state.counting = true;
  try {
    state.count = (await matchingPokemon(player, state.filters)).length;
    if (state.filters.some((f) => f.type === "uncaught")) state.uncaught = await uncaughtPercent(player);
  } catch (err) {
    console.warn(`[cobblenav] pokefinder: ${err?.message ?? err}`);
  }
  state.counting = false;
  redraw(player);
}

function pageCount(state) {
  return Math.max(1, Math.ceil(state.filters.length / ROWS));
}

function changed(player, state) {
  saveFilters(player, state.filters);
  state.page = Math.min(state.page, pageCount(state) - 1);
  void refresh(player, state);
}

/** Closes the screen and asks for a text filter's value (`TextFieldWidget`). */
function editText(player, state, filter) {
  closeChestScreen(player);
  const form = new ModalFormData()
    .title({ translate: `gui.cobblenav.pokefinder.filter.${filter.type}` })
    .textField({ translate: `gui.cobblenav.pokefinder.filter.${filter.type}` }, "", { defaultValue: filterText(filter) });
  const show = (attempt) => {
    form
      .show(player)
      .then((response) => {
        // The chest screen may still be closing: try again shortly.
        if (response.cancelationReason === "UserBusy" && attempt < 10) {
          system.runTimeout(() => show(attempt + 1), 5);
          return;
        }
        if (response.canceled || !response.formValues) return;
        const filters = loadFilters(player);
        const index = state.filters.indexOf(filter);
        if (index < 0 || !filters[index] || filters[index].type !== filter.type) return;
        setFilterText(filters[index], String(response.formValues[0] ?? ""));
        saveFilters(player, filters);
      })
      .catch((err) => console.warn(`[cobblenav] pokefinder form: ${err?.message ?? err}`));
  };
  system.runTimeout(() => show(0), 2);
}

registerChestScreen({
  addon: ADDON,
  title: TITLE,
  items: POKEFINDER_ITEMS,
  newState: (player) => ({ filters: loadFilters(player), page: 0, count: 0, uncaught: 0, counting: false }),

  onOpen(player, state) {
    open.set(player.id, state);
    try {
      player.playSound(OPENING_SOUND.id, { volume: OPENING_SOUND.volume, pitch: OPENING_SOUND.pitch });
    } catch {
      // Only a sound.
    }
    void refresh(player, state);
  },

  onClose(player) {
    open.delete(player.id);
  },

  names(_player, state) {
    const names = new Array(54).fill(CHEST_EMPTY_NAME);
    names[SLOT.CLEAR] = "clear";
    names[SLOT.BACK] = "back";
    // Three digits, behind a color code: a name that starts with a digit is read as a number.
    names[SLOT.COUNT] = `§a${String(state.count).padStart(3, "0")}`;
    FILTER_TYPES.forEach((type, j) => (names[SLOT.FIRST_ADD + j] = `add_${type}`));
    const pages = pageCount(state);
    if (pages > 1) {
      names[SLOT.PAGE_UP] = state.page > 0 ? "enabled" : "disabled";
      names[SLOT.PAGE_DOWN] = state.page < pages - 1 ? "enabled" : "disabled";
    }
    state.filters.slice(state.page * ROWS, (state.page + 1) * ROWS).forEach((filter, r) => {
      const slots = rowSlots(r);
      names[slots.remove] = `remove${typeMarker(filter.type)}`;
      if (filter.type === "ev_yield") {
        names[slots.field] = "~e~";
        EV_STATS.forEach(([stat], i) => (names[slots.ev[i]] = filter.stats.includes(stat) ? "on" : "off"));
      } else if (filter.type === "uncaught") {
        names[slots.field] = "~u~gui.cobblenav.pokefinder.uncaught.prefix";
        names[slots.ev[0]] = `~n~§a${state.uncaught}%`;
      } else {
        names[slots.field] = `~f~§a${filterText(filter)}`;
      }
    });
    return names;
  },

  touchable(state) {
    const slots = [SLOT.CLEAR, SLOT.BACK, ...FILTER_TYPES.map((_, j) => SLOT.FIRST_ADD + j)];
    if (state.page > 0) slots.push(SLOT.PAGE_UP);
    if (state.page < pageCount(state) - 1) slots.push(SLOT.PAGE_DOWN);
    state.filters.slice(state.page * ROWS, (state.page + 1) * ROWS).forEach((filter, r) => {
      const row = rowSlots(r);
      slots.push(row.remove);
      if (filter.type === "ev_yield") slots.push(...row.ev);
      else if (filter.type !== "uncaught") slots.push(row.field);
    });
    return slots;
  },

  action(player, state, slot) {
    if (slot === SLOT.BACK) return "close";
    if (slot === SLOT.CLEAR) {
      state.filters = [];
      changed(player, state);
      return;
    }
    if (slot === SLOT.PAGE_UP || slot === SLOT.PAGE_DOWN) {
      state.page = Math.max(0, Math.min(pageCount(state) - 1, state.page + (slot === SLOT.PAGE_DOWN ? 1 : -1)));
      return;
    }
    if (slot >= SLOT.FIRST_ADD && slot < SLOT.FIRST_ADD + FILTER_TYPES.length) {
      // `createFilterOfType`: added at the end; show its page.
      state.filters.push(newFilter(FILTER_TYPES[slot - SLOT.FIRST_ADD]));
      state.page = pageCount(state) - 1;
      changed(player, state);
      return;
    }
    for (let r = 0; r < ROWS; r++) {
      const filter = state.filters[state.page * ROWS + r];
      if (!filter) continue;
      const row = rowSlots(r);
      if (slot === row.remove) {
        state.filters.splice(state.filters.indexOf(filter), 1);
        changed(player, state);
        return;
      }
      if (slot === row.field && filter.type !== "ev_yield" && filter.type !== "uncaught") {
        editText(player, state, filter);
        return;
      }
      const stat = row.ev.indexOf(slot);
      if (stat >= 0 && filter.type === "ev_yield") {
        const id = EV_STATS[stat][0];
        filter.stats = filter.stats.includes(id) ? filter.stats.filter((s) => s !== id) : [...filter.stats, id];
        changed(player, state);
        return;
      }
    }
  },
});

// The count follows the Pokémon around while the screen is open.
system.runInterval(() => {
  for (const [playerId, state] of open) {
    const player = world.getAllPlayers().find((p) => p.id === playerId);
    if (!player || !hasOpenChestScreen(player)) {
      open.delete(playerId);
      continue;
    }
    void refresh(player, state);
  }
}, COUNT_INTERVAL);
