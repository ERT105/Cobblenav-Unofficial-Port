/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * The Fishingnav's colors (`dayCycleColor`, `interpolate`): the sky
 * (`FishingContextWidget`) and each bucket (`BucketViewWidget`) change with
 * the time of day, and buckets get darker with depth. Bedrock's UI can't tint
 * from a script, so `tools/gen-textures.mjs` writes one texture per step and
 * the script picks the step. No `@minecraft/server` imports: Node reads this
 * file too.
 */

const SKY_DAY = [115, 215, 255];
const SKY_NIGHT = [2, 1, 39];
const UP_DAY = [0, 104, 179];
const UP_NIGHT = [0, 51, 102];
const DOWN = [0, 0, 0];

export const SKY_STEPS = 16;
export const DAY_STEPS = 8;
export const DEPTH_STEPS = 16;

/** `interpolateChannel`: truncated and clamped, as in the mod. */
function interpolate(start, end, progress) {
  return start.map((s, i) => Math.max(0, Math.min(255, Math.trunc(s + (end[i] - s) * progress))));
}

/** How far into the night it is, 0 (day) to 1 (night), as `dayCycleColor` blends. */
export function nightProgress(time) {
  const t = ((time % 24000) + 24000) % 24000;
  if (t >= 12040 && t <= 13670) return (t - 12040) / 1630;
  if (t >= 22331 && t <= 23961) return 1 - (t - 22331) / 1630;
  if (t > 13670 && t < 22331) return 1;
  return 0;
}

export const SKY_COLOR = (step) => interpolate(SKY_DAY, SKY_NIGHT, step / (SKY_STEPS - 1));
export const BUCKET_COLOR = (dayStep, depthStep) => interpolate(interpolate(UP_DAY, UP_NIGHT, dayStep / (DAY_STEPS - 1)), DOWN, depthStep / DEPTH_STEPS);

export const skyStep = (time) => Math.round(nightProgress(time) * (SKY_STEPS - 1));
export const dayStep = (time) => Math.round(nightProgress(time) * (DAY_STEPS - 1));
/** `depthProgress = index / buckets`. */
export const depthStep = (index, count) => Math.min(DEPTH_STEPS - 1, Math.round((index / count) * DEPTH_STEPS));
