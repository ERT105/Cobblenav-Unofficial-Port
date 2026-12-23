/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Unofficial Bedrock port of Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The registration with Cobblemon Bedrock. Every feature talks to Cobblemon
 * Bedrock only through the client exported here and `onCobblemonEvent`.
 */

import { registerAddon } from "./cobblemon-bedrock-api.js";

/** The add-on's namespace: its items, lang keys and dynamic properties. */
export const ADDON = "cobblenav";

/** Keep in sync with `package.json` and both manifests (the build checks it). */
export const VERSION = "0.10.0";

/**
 * The client for queries and actions (`spawnTable`, `nearby`, `sprites`…).
 * Requests made before Cobblemon Bedrock accepts the registration wait for it.
 * The registration result goes to the content log:
 * `[cobblenav] registered in Cobblemon Bedrock (API 31)…`.
 */
export const cobblemon = registerAddon({ addon: ADDON, version: VERSION });
