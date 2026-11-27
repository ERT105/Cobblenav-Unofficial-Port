/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Unofficial Bedrock port of Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Pokénav settings: per-player options kept in a dynamic property of the
 * player, opened from the camera at the top of the Pokénav. Not in the mod
 * (its settings screen is the Java config screen); added by this port.
 *
 * - `revealAllPokemon`: the player sees every Pokémon as if it were in their
 *   Pokédex: no unknown Pokémon or herds (`hide_unknown_pokemon`), the spawn
 *   conditions of every spawn (`hide_conditions_of_unknown_spawns`), and the
 *   track button for any nearby Pokémon.
 */

import { system } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { closeChestScreen } from "./cobblemon-bedrock-api.js";
import { config } from "./config.js";

const PROPERTY = "cobblenav:settings";

/** @typedef {{ revealAllPokemon: boolean }} PokenavSettings */

/** @type {PokenavSettings} */
const DEFAULTS = { revealAllPokemon: false };

/** Option → its lang key (`gui.cobblenav.settings.option.*`). */
const OPTIONS = { revealAllPokemon: "reveal_all_pokemon" };

/** @returns {PokenavSettings} */
export function settings(player) {
  try {
    const raw = player.getDynamicProperty(PROPERTY);
    return typeof raw === "string" ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

function save(player, values) {
  try {
    player.setDynamicProperty(PROPERTY, JSON.stringify({ ...DEFAULTS, ...values }));
  } catch (err) {
    console.warn(`[cobblenav] could not save settings: ${err}`);
  }
}

/** `hide_unknown_pokemon` for this player: off while they reveal all Pokémon. */
export function hidesUnknownPokemon(player) {
  return config().hideUnknownPokemon && !settings(player).revealAllPokemon;
}

/** `hide_conditions_of_unknown_spawns` for this player: off while they reveal all Pokémon. */
export function hidesConditionsOfUnknownSpawns(player) {
  return config().hideConditionsOfUnknownSpawns && !settings(player).revealAllPokemon;
}

/** Closes the Pokénav and shows the settings form. They apply the next time the Pokénav opens. */
export function openSettings(player) {
  closeChestScreen(player);
  const current = settings(player);
  const keys = Object.keys(OPTIONS);
  const form = new ModalFormData().title({ translate: "gui.cobblenav.settings.title" });
  for (const key of keys) {
    form.toggle({ translate: `gui.cobblenav.settings.option.${OPTIONS[key]}` }, {
      defaultValue: current[key],
      tooltip: { translate: `gui.cobblenav.settings.option.${OPTIONS[key]}.tooltip` },
    });
  }
  const show = (attempt) => {
    form
      .show(player)
      .then((response) => {
        // The chest screen may still be closing: try again shortly.
        if (response.cancelationReason === "UserBusy" && attempt < 10) {
          system.runTimeout(() => show(attempt + 1), 5);
          return;
        }
        if (response.canceled || !response.formValues || !player.isValid) return;
        save(player, Object.fromEntries(keys.map((key, i) => [key, Boolean(response.formValues[i])])));
        player.sendMessage({ translate: "gui.cobblenav.settings.saved" });
      })
      .catch((err) => console.warn(`[cobblenav] settings form: ${err?.message ?? err}`));
  };
  system.runTimeout(() => show(0), 2);
}
