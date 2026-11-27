/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Derived from Cobblenav (https://github.com/gatekeep06/Cobblenav),
 * Copyright (c) 2024 gatekeep06.
 */

/**
 * Generates the textures Java draws with a runtime tint, which Bedrock's UI
 * can't do from a script:
 *
 * - `screen_<theme>.png`: the screen's solid color (`PokenavScreen.color`,
 *   drawn with `fill`).
 * - `glow_<theme>.png`: `pokenav_screen_glow.png` tinted with
 *   `color / 128` per channel and clamped, as `PokenavScreen.renderOverlay`
 *   does.
 *
 * Output: `RP/textures/cobblenav/gui/generated/`. Usage: `node tools/gen-textures.mjs`
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng } from "./png.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GUI = join(ROOT, "RP", "textures", "cobblenav", "gui");
const OUT = join(GUI, "generated");

/** Each screen's `color` in the mod (RGB). */
export const THEMES = {
  main: [79, 189, 201], // MainScreen
  location: [63, 126, 101], // LocationScreen
  map: [0, 0, 0], // MapScreen #000000
  contacts: [0xc3, 0xbe, 0xa6], // ContactsScreen #C3BEA6
  // FishingnavScreen: the deepest bucket's color (by day, with the usual 4 buckets).
  fishing: [0, 26, 44],
};

// —— Fishingnav (FishingContextWidget, BucketViewWidget) ——
// Their colors follow the time of day (`dayCycleColor`) and, for buckets, the
// depth. These are the steps the script picks from (`BP/scripts/fishing/colors.js`).
import { BUCKET_COLOR, DAY_STEPS, DEPTH_STEPS, SKY_COLOR, SKY_STEPS } from "../BP/scripts/fishing/colors.js";

export function genTextures() {
  mkdirSync(OUT, { recursive: true });
  const glow = decodePng(readFileSync(join(GUI, "pokenav_screen_glow.png")));
  for (const [theme, rgb] of Object.entries(THEMES)) {
    const solid = { width: 4, height: 4, data: Buffer.alloc(64) };
    for (let p = 0; p < 16; p++) solid.data.set([...rgb, 255], p * 4);
    writeFileSync(join(OUT, `screen_${theme}.png`), encodePng(solid));

    const tint = rgb.map((c) => c / 128);
    const tinted = { width: glow.width, height: glow.height, data: Buffer.from(glow.data) };
    for (let i = 0; i < tinted.data.length; i += 4) {
      for (let c = 0; c < 3; c++) tinted.data[i + c] = Math.min(255, Math.round(glow.data[i + c] * tint[c]));
    }
    writeFileSync(join(OUT, `glow_${theme}.png`), encodePng(tinted));
  }
  // Fishingnav: sky colors, bucket colors and the tinted dithering above each
  // bucket, and the moon's phases cut from its sheet.
  const solidPng = (rgbColor) => {
    const img = { width: 4, height: 4, data: Buffer.alloc(64) };
    for (let p = 0; p < 16; p++) img.data.set([...rgbColor, 255], p * 4);
    return encodePng(img);
  };
  const dithering = decodePng(readFileSync(join(GUI, "fishing", "dithering.png")));
  const fishing = join(OUT, "fishing");
  mkdirSync(fishing, { recursive: true });
  for (let k = 0; k < SKY_STEPS; k++) writeFileSync(join(fishing, `sky_${k}.png`), solidPng(SKY_COLOR(k)));
  for (let k = 0; k < DAY_STEPS; k++) {
    for (let d = 0; d < DEPTH_STEPS; d++) {
      const color = BUCKET_COLOR(k, d);
      writeFileSync(join(fishing, `bucket_${k}_${d}.png`), solidPng(color));
      // `blitk(DITHERING, red = color.red()…)`: the pattern times the color.
      const tinted = { width: dithering.width, height: dithering.height, data: Buffer.from(dithering.data) };
      for (let i = 0; i < tinted.data.length; i += 4) {
        for (let c = 0; c < 3; c++) tinted.data[i + c] = Math.round((dithering.data[i + c] * color[c]) / 255);
      }
      writeFileSync(join(fishing, `dither_${k}_${d}.png`), encodePng(tinted));
    }
  }
  const moon = decodePng(readFileSync(join(GUI, "fishing", "moon.png")));
  const frame = moon.width / 8;
  for (let phase = 0; phase < 8; phase++) {
    const cut = { width: frame, height: moon.height, data: Buffer.alloc(frame * moon.height * 4) };
    for (let y = 0; y < moon.height; y++) moon.data.copy(cut.data, y * frame * 4, (y * moon.width + phase * frame) * 4, (y * moon.width + (phase + 1) * frame) * 4);
    writeFileSync(join(fishing, `moon_${phase}.png`), encodePng(cut));
  }
  console.log(`textures: ${Object.keys(THEMES).length} themes, Fishingnav colors → RP/textures/cobblenav/gui/generated`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) genTextures();
