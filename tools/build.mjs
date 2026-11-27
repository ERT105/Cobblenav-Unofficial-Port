/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Builds `dist/Cobblenav-<version>.mcaddon`: checks that every version
 * number matches `package.json`, regenerates the generated files (lang,
 * tinted textures, items, chest screen UI), and zips `BP` and `RP` (plus
 * LICENSE) into one archive.
 *
 * Usage: `node tools/build.mjs` (or `npm run build`). No dependencies.
 */

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import { buildLang } from "./build-lang.mjs";
import { genItems } from "./gen-items.mjs";
import { genRecipes } from "./gen-recipes.mjs";
import { genTextures } from "./gen-textures.mjs";
import { genUi } from "./gen-ui.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

// —— Version check ——

const errors = [];
const triple = version.split(".").map(Number).join(",");
const manifests = Object.fromEntries(["BP", "RP"].map((pack) => [pack, JSON.parse(readFileSync(join(ROOT, pack, "manifest.json"), "utf8"))]));
const ownUuids = new Set(Object.values(manifests).map((m) => m.header.uuid));
for (const [pack, manifest] of Object.entries(manifests)) {
  // The header, the modules, and the dependency on the other pack of this add-on.
  const found = [
    manifest.header.version,
    ...manifest.modules.map((m) => m.version),
    ...manifest.dependencies.filter((d) => ownUuids.has(d.uuid)).map((d) => d.version),
  ];
  for (const v of found) if (v.join(",") !== triple) errors.push(`${pack}/manifest.json: version ${v.join(".")}, expected ${version}`);
}
const addonJs = readFileSync(join(ROOT, "BP", "scripts", "addon.js"), "utf8");
if (!addonJs.includes(`VERSION = "${version}"`)) errors.push(`BP/scripts/addon.js: VERSION is not "${version}"`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

// —— Generated files ——

buildLang();
genTextures();
genItems();
genRecipes();
await genUi();

// —— Zip ——

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

/** A minimal zip writer (deflate, no zip64): enough for a pack. */
function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const packed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(0, 10); // time/date
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(0, 12);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, packed);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + packed.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

const entries = [];
for (const [pack, folder] of [["BP", "Cobblenav_BP"], ["RP", "Cobblenav_RP"]]) {
  for (const file of listFiles(join(ROOT, pack))) {
    entries.push({ name: `${folder}/${relative(join(ROOT, pack), file).replaceAll("\\", "/")}`, data: readFileSync(file) });
  }
  entries.push({ name: `${folder}/LICENSE`, data: readFileSync(join(ROOT, "LICENSE")) });
}

mkdirSync(join(ROOT, "dist"), { recursive: true });
const out = join(ROOT, "dist", `Cobblenav-${version}.mcaddon`);
writeFileSync(out, zip(entries));
console.log(`built ${relative(ROOT, out)} (${entries.length} files)`);
