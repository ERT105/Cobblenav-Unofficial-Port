/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The items' tooltips (`appendHoverText`), in gray: a Pokénav's model name,
 * and how to use the Fishingnav. Bedrock has no tooltip hook, so they go in
 * the stack's lore, written when the item lands in a player's inventory.
 * Lore set as lang keys shows in each player's language.
 */

import { system, world } from "@minecraft/server";
import { POKENAV_MODELS } from "./pokenav/items.js";
import { FISHINGNAV_ITEM } from "./fishing/screen.js";

const gray = (key) => ({ rawtext: [{ text: "§7" }, { translate: key }] });

/** item id → its lore. */
const LORE = new Map([
  ...POKENAV_MODELS.map((model) => [`cobblenav:pokenav_item_${model}`, [gray(`item.cobblenav.pokenav_item.${model}`)]]),
  // The mod's text is about Shift + right click with a rod in the other hand;
  // here the Fishingnav reads the cast rod, or the rod carried and the water looked at.
  [FISHINGNAV_ITEM, [gray("item.cobblenav.fishingnav_item.tooltip.bedrock")]],
]);

/** Whether a stack already has its lore (compared by the lang key, as the game may store the message its own way). */
function hasLore(slot, lore) {
  const raw = slot.getRawLore();
  const key = lore[0].rawtext[1].translate;
  return raw.length === lore.length && JSON.stringify(raw).includes(`"${key}"`);
}

/** Gives every stack of these items in the player's inventory its lore, if it hasn't it yet. */
function applyLore(player) {
  const container = player.getComponent("minecraft:inventory")?.container;
  if (!container) return;
  for (let i = 0; i < container.size; i++) {
    const slot = container.getSlot(i);
    if (!slot.hasItem()) continue;
    const lore = LORE.get(slot.typeId);
    if (!lore) continue;
    try {
      if (hasLore(slot, lore)) continue;
      slot.setLore(lore);
    } catch {
      // Only a tooltip.
    }
  }
}

/** Players to check on the next tick: several changes at once make one pass. */
const pending = new Set();

function schedule(player) {
  if (pending.has(player.id)) return;
  pending.add(player.id);
  system.run(() => {
    pending.delete(player.id);
    if (player.isValid) applyLore(player);
  });
}

world.afterEvents.playerInventoryItemChange.subscribe((e) => schedule(e.player), { includeItems: [...LORE.keys()], ignoreQuantityChange: true });
world.afterEvents.playerSpawn.subscribe((e) => schedule(e.player));
