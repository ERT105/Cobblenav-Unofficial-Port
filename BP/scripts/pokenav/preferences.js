/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * `PokenavPreferences`: what the Location screen remembers between uses (the
 * bucket, the sorting and the "apply bucket" check box). The mod keeps them
 * in the client's settings; here they're a dynamic property of the player.
 */

const PROPERTY = "cobblenav:pokenav_preferences";

/** @typedef {{ bucketIndex: number, sorting: "ascending" | "descending", applyBucketChecked: boolean }} PokenavPreferences */

/** @type {PokenavPreferences} */
const DEFAULTS = { bucketIndex: 0, sorting: "ascending", applyBucketChecked: false };

/** @returns {PokenavPreferences} */
export function loadPreferences(player) {
  try {
    const raw = player.getDynamicProperty(PROPERTY);
    return typeof raw === "string" ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

/** @param {PokenavPreferences} preferences */
export function savePreferences(player, preferences) {
  try {
    player.setDynamicProperty(PROPERTY, JSON.stringify(preferences));
  } catch (err) {
    console.warn(`[cobblenav] could not save preferences: ${err}`);
  }
}
