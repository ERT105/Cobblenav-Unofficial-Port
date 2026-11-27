/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * Tracking (`TrackArrowOverlay`): after the Location screen's track button,
 * an arrow points at the chosen wild Pokémon with its distance in blocks.
 * The mod draws a 3D arrow on the HUD; here it's an arrow character and the
 * distance in the action bar. Tracking ends when the Pokémon is gone or when
 * the player uses a Pokénav again (`OpenPokenavHandler`: re-opening it ends
 * the tracking instead of opening the screen).
 */

import { system, world } from "@minecraft/server";
import { POKENAV_ITEMS } from "./pokenav/items.js";

/** How often the arrow is updated, in ticks. */
const INTERVAL = 4;
/** Eight arrows, clockwise from "straight ahead". */
const ARROWS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];

/** player id → tracked entity id. */
const tracked = new Map();

export function isTracking(player) {
  return tracked.has(player.id);
}

/** Starts tracking an entity (the nearest of a kind, chosen by the caller). */
export function startTracking(player, entityId) {
  tracked.set(player.id, entityId);
}

export function stopTracking(player) {
  if (!tracked.delete(player.id)) return;
  try {
    player.onScreenDisplay.setActionBar("");
  } catch {
    // The player may be leaving.
  }
}

/** The arrow towards `to` for a player looking with `yaw` (Bedrock: 0 south, 90 west). */
function arrowTowards(from, to, yaw) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const targetYaw = (-Math.atan2(dx, dz) * 180) / Math.PI;
  // Positive: to the player's right.
  const relative = (((targetYaw - yaw) % 360) + 540) % 360 - 180;
  return ARROWS[(Math.round(relative / 45) + 8) % 8];
}

system.runInterval(() => {
  for (const [playerId, entityId] of tracked) {
    const player = world.getAllPlayers().find((p) => p.id === playerId);
    if (!player) {
      tracked.delete(playerId);
      continue;
    }
    let entity;
    try {
      entity = world.getEntity(entityId);
    } catch {
      entity = undefined;
    }
    if (!entity?.isValid || entity.dimension.id !== player.dimension.id) {
      stopTracking(player);
      continue;
    }
    const from = player.location;
    const to = entity.location;
    const distance = Math.trunc(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z));
    player.onScreenDisplay.setActionBar({
      rawtext: [
        { text: `${arrowTowards(from, to, player.getRotation().y)} ` },
        { translate: "gui.cobblenav.finder.distance", with: { rawtext: [{ text: String(distance) }] } },
      ],
    });
  }
}, INTERVAL);

// Using a Pokénav while tracking ends the tracking (the Pokénav screen doesn't open: see its `enabledFor`).
world.afterEvents.itemUse.subscribe((e) => {
  if (POKENAV_ITEMS.includes(e.itemStack?.typeId) && isTracking(e.source)) {
    system.run(() => stopTracking(e.source));
  }
});

world.afterEvents.playerLeave.subscribe((e) => tracked.delete(e.playerId));
