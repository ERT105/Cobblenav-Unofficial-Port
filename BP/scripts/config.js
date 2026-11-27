/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The server config (`CobblenavConfig`), kept in a world dynamic property.
 * `/scriptevent cobblenav:config` opens a form to change it (scriptevent
 * needs operator rights).
 *
 * Only the options that change something here: the mod's
 * `percentage_for_known_herd` (herds), `sync_*` (client sync) and
 * `search_area_*` (its unused finder screen) don't apply, and its client
 * config is about its Java screens.
 */

import { system, world } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";

const PROPERTY = "cobblenav:config";

/**
 * `CobblenavConfig` defaults, except `hideUnknownPokemon`: on in this port
 * (off in the mod), so Pokémon the player hasn't seen or caught show as unknown.
 */
const DEFAULTS = {
  hideUnknownPokemon: true,
  hideConditionsOfUnknownSpawns: true,
  hideNaturalBlockConditions: true,
  /** A herd is unknown while less than this share of its members are registered. */
  percentageForKnownHerd: 0.5,
};

/** Option → its lang key in the mod (`gui.cobblenav.server_config.option.*`). */
const OPTIONS = {
  hideUnknownPokemon: "hide_unknown_pokemon",
  hideConditionsOfUnknownSpawns: "hide_conditions_of_unknown_spawns",
  hideNaturalBlockConditions: "hide_natural_block_conditions",
};

let cached = null;

/** @returns {typeof DEFAULTS} */
export function config() {
  if (cached) return cached;
  try {
    const raw = world.getDynamicProperty(PROPERTY);
    cached = { ...DEFAULTS, ...(typeof raw === "string" ? JSON.parse(raw) : {}) };
  } catch {
    cached = { ...DEFAULTS };
  }
  return cached;
}

function save(values) {
  cached = { ...DEFAULTS, ...values };
  world.setDynamicProperty(PROPERTY, JSON.stringify(cached));
}

function openForm(player) {
  const current = config();
  const form = new ModalFormData().title({ translate: "gui.cobblenav.config.title" });
  const keys = Object.keys(OPTIONS);
  for (const key of keys) form.toggle({ translate: `gui.cobblenav.server_config.option.${OPTIONS[key]}` }, { defaultValue: current[key] });
  // `percentage_for_known_herd` (0 to 1 in the mod), as a percentage.
  form.slider({ translate: "gui.cobblenav.server_config.option.percentage_for_known_herd" }, 0, 100, { valueStep: 5, defaultValue: Math.round(current.percentageForKnownHerd * 100) });
  form
    .show(player)
    .then((response) => {
      if (response.canceled || !response.formValues) return;
      const values = Object.fromEntries(keys.map((key, i) => [key, Boolean(response.formValues[i])]));
      values.percentageForKnownHerd = Math.min(1, Math.max(0, Number(response.formValues[keys.length] ?? 50) / 100));
      save(values);
    })
    .catch((err) => console.warn(`[cobblenav] config form: ${err?.message ?? err}`));
}

system.afterEvents.scriptEventReceive.subscribe((e) => {
  if (e.id !== "cobblenav:config" || e.sourceEntity?.typeId !== "minecraft:player") return;
  // After the command closes the chat.
  system.runTimeout(() => openForm(e.sourceEntity), 10);
});
