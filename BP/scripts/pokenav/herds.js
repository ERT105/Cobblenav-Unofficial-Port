/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * Herd entries (`PokemonHerdSpawnResultData`), shared by the Location screen
 * and the Fishingnav. A herd entry (`entry.herd` from the API) is drawn as a
 * leader with two followers behind it, lists every possible member in its
 * details, can't be tracked, and counts as unknown while less than
 * `percentageForKnownHerd` of its members are in the player's Pokédex.
 */

import { config } from "../config.js";
import { hidesUnknownPokemon } from "../settings.js";
import { spritesFor } from "./sprites.js";

/** The player's Pokédex status of a species and form: `caught`, `seen` or null. */
export function dexChecker(dex) {
  const bySpecies = new Map(dex.entries.map((e) => [String(e.species).toLowerCase(), e]));
  return (species, form) => {
    const entry = bySpecies.get(String(species).toLowerCase());
    if (!entry) return null;
    const record = entry.forms?.find((f) => (f.form ?? null) === (form ?? null));
    return record?.status ?? entry.status ?? null;
  };
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/** `randomNoCopy(n)`: up to `n` different elements, at random. */
function pickDistinct(list, n) {
  const pool = [...list];
  const result = [];
  while (pool.length && result.length < n) result.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return result;
}

/** The members as the mod keys them (`allPokemon`): one per species and form, in order. */
function distinctMembers(members) {
  const seen = new Set();
  return members.filter((m) => {
    const key = `${m.species}|${m.form ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * `PokemonHerdSpawnResultData.transform`: picks the leader (any leader, or
 * any member) and two followers (non-leaders, or any member), and works out
 * what the player knows of the herd. `status` is a `dexChecker`.
 *
 * @returns {{ leader, followers, members, known: number, allCaught: boolean }}
 */
function herdView(herd, status) {
  const members = herd.members ?? [];
  const leaders = members.filter((m) => m.leader);
  const others = members.filter((m) => !m.leader);
  const all = distinctMembers(members);
  const statuses = all.map((m) => status(m.species, m.form));
  return {
    leader: pick(leaders.length ? leaders : members),
    followers: pickDistinct(others.length ? others : members, 2),
    members: all,
    known: statuses.length ? statuses.filter(Boolean).length / statuses.length : 0,
    allCaught: statuses.length > 0 && statuses.every((s) => s === "caught"),
  };
}

/**
 * Fills in the herd entries of a loaded table: `herdView` in `entry.herdView`,
 * the leader's sprite in `entry.sprite` and the followers' in
 * `entry.herdView.followerSprites`. Other entries are left as they are.
 */
export async function prepareHerds(entries, status) {
  const herds = entries.filter((e) => e.herd?.members?.length);
  if (!herds.length) return;
  const requests = [];
  for (const entry of herds) {
    entry.herdView = herdView(entry.herd, status);
    requests.push(entry.herdView.leader, ...entry.herdView.followers);
  }
  const sprites = await spritesFor(requests);
  let i = 0;
  for (const entry of herds) {
    entry.sprite = sprites[i++] ?? entry.sprite;
    entry.herdView.followerSprites = entry.herdView.followers.map(() => sprites[i++]).filter(Boolean);
  }
}

/** `isUnknown`: less than `percentageForKnownHerd` of the members registered (only with `hide_unknown_pokemon`; see `settings.js`). */
export function herdUnknown(player, entry) {
  return hidesUnknownPokemon(player) && entry.herdView.known < config().percentageForKnownHerd;
}
