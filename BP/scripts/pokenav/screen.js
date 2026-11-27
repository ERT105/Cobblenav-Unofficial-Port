/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Pokénav screen (`PokenavScreen` and the `Pokenav` item), as a chest
 * screen: hold a Pokénav and tap to open it.
 *
 * Like the mod's 2.4.2, the Pokénav opens straight on the Location screen
 * (`OpenPokenavHandler`); its back button to `MainScreen` is commented out
 * in the mod, so the main screen isn't reachable. The frame drawn here is
 * every screen's: the status bar clock and the radial menu (Map and
 * Contacts disabled, Location, Switch off). The camera at the top opens the
 * settings (`settings.js`), which this port adds.
 */

import { system, world } from "@minecraft/server";
import { CHEST_EMPTY_NAME, hasOpenChestScreen, redrawChestScreen, registerChestScreen } from "../cobblemon-bedrock-api.js";
import { ADDON } from "../addon.js";
import { openSettings } from "../settings.js";
import { isTracking } from "../tracking.js";
import { POKENAV_ITEMS } from "./items.js";
import { SLOT, TITLE } from "./layout.js";
import {
  loadLocation,
  locationBlocked,
  locationAction,
  locationNames,
  locationTouchable,
  newLocationState,
  saveLocationPreferences,
  snackInView,
} from "./location.js";

/** `PokenavScreen` plays Cobblemon's PC sound when the item opens it. */
const OPENING_SOUND = { id: "cooblemon.pc.on", volume: 0.1, pitch: 1.25 };

/** Redraw interval for the clock and the day symbol, in ticks (an in-game minute is ~17 ticks). */
const CLOCK_INTERVAL = 20;

/** `getTimeString`: the time of day as `hh:mm AM/PM`, 0 ticks being 6:00 AM. */
export function timeString(time) {
  const adjusted = (time + 6000) % 24000;
  const hours24 = Math.floor(adjusted / 1000);
  const minutes = Math.floor(((adjusted % 1000) * 60) / 1000);
  const period = hours24 < 12 ? "AM" : "PM";
  const hours12 = hours24 === 0 ? 12 : hours24 > 12 ? hours24 - 12 : hours24;
  return `${String(hours12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
}

/** (Re)starts the Location screen, as `changeScreen(LocationScreen(os))` does. */
function openLocation(player, state, snack = null) {
  state.location = newLocationState(player, snack);
  void loadLocation(player, state.location, () => player.isValid && redrawChestScreen(player));
  if (snack) player.sendMessage({ translate: "gui.cobblenav.notification.pokesnack" });
}

registerChestScreen({
  addon: ADDON,
  title: TITLE,
  items: POKENAV_ITEMS,
  // While tracking, using a Pokénav ends the tracking instead (`OpenPokenavHandler`; see `tracking.js`).
  enabledFor: (player) => !isTracking(player),
  newState: () => ({ menuOpen: false, location: null }),

  onOpen(player, state) {
    try {
      player.playSound(OPENING_SOUND.id, { volume: OPENING_SOUND.volume, pitch: OPENING_SOUND.pitch });
    } catch {
      // Only a sound: not worth failing the screen for.
    }
    openLocation(player, state, snackInView(player));
  },

  onClose(player, state) {
    // `onScreenChange`: the preferences are saved when leaving.
    if (state.location && player.isValid) saveLocationPreferences(player, state.location);
  },

  names(player, state) {
    const names = new Array(54).fill(CHEST_EMPTY_NAME);
    // `§f` first: a name that starts with digits is read as a number by JSON UI.
    names[SLOT.CLOCK] = `§f${timeString(world.getTimeOfDay())}`;
    if (state.location) locationNames(player, state.location, names);
    // The open radial menu and the support menu block the screen; the closed
    // radial button hides while anything blocks it (`ClosedRadialMenu`).
    if (state.menuOpen) {
      names[SLOT.DIM] = "dim";
      names[SLOT.RADIAL_CLOSE] = "close";
      names[SLOT.LOCATION] = "location";
      names[SLOT.SWITCH_OFF] = "switch_off";
    } else if (!locationBlocked(state.location)) {
      names[SLOT.RADIAL] = "radial";
    }
    return names;
  },

  touchable(state) {
    // `OpenedRadialMenu.mouseClicked`: a click anywhere else closes the menu.
    if (state.menuOpen) return [SLOT.DIM, SLOT.RADIAL_CLOSE, SLOT.LOCATION, SLOT.SWITCH_OFF];
    const screen = state.location ? locationTouchable(state.location) : [];
    return locationBlocked(state.location) ? screen : [SLOT.RADIAL, SLOT.SETTINGS, ...screen];
  },

  action(player, state, slot) {
    if (state.menuOpen) {
      state.menuOpen = false;
      if (slot === SLOT.SWITCH_OFF) return "close";
      if (slot === SLOT.LOCATION) {
        if (state.location) saveLocationPreferences(player, state.location);
        openLocation(player, state);
      }
      return;
    }
    if (slot === SLOT.RADIAL) {
      state.menuOpen = true;
      return;
    }
    // The camera: the settings form takes the screen's place (`onClose` saves the preferences).
    if (slot === SLOT.SETTINGS) {
      openSettings(player);
      return;
    }
    // The track button closes the screen (the arrow takes over).
    if (state.location && locationAction(player, state.location, slot, () => player.isValid && redrawChestScreen(player)) === "close") return "close";
  },
});

// The clock and the day symbol follow the time of day while the screen is open.
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    if (hasOpenChestScreen(player)) redrawChestScreen(player);
  }
}, CLOCK_INTERVAL);
