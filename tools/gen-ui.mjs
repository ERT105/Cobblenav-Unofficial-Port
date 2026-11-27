/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Generates the chest screen UI from the layouts in `BP/scripts/` (the same
 * modules the script reads its slot numbers from, so they can't drift apart):
 *
 * - `RP/ui/<namespace>.json`: each screen, one control per layout element.
 * - `RP/ui/chest_screen.json`: one variant per screen title, added with
 *   `modifications` so other packs' chest screens keep working.
 * - `RP/ui/_ui_defs.json`.
 *
 * Usage: `node tools/gen-ui.mjs`
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildHud } from "./gen-hud.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "RP", "ui");

/** Layout modules and the export holding each layout. */
const LAYOUTS = [
  ["BP/scripts/pokenav/layout.js", "POKENAV_LAYOUT"],
  ["BP/scripts/fishing/layout.js", "FISHINGNAV_LAYOUT"],
  ["BP/scripts/pokefinder/layout.js", "POKEFINDER_LAYOUT"],
];

/** UI units per mod GUI pixel. */
const SCALE = 1;

const s = (n) => Math.round(n * SCALE * 1000) / 1000;
const COLLECTION = "container_items";
/** The slot's name, without the formatting codes the game adds to renamed items. */
const NAME = "(#hover_text - '§o' - '§r' - '§f')";
const HOVER_TEXT = { binding_name: "#hover_text", binding_type: "collection", binding_collection_name: COLLECTION };

function placed(rect, layer) {
  return { anchor_from: "top_left", anchor_to: "top_left", offset: [s(rect[0]), s(rect[1])], size: [s(rect[2]), s(rect[3])], layer };
}

function imageExtras(el) {
  const extra = {};
  if (el.uv) Object.assign(extra, { uv: el.uv, uv_size: el.uvSize });
  if (el.color) extra.color = el.color;
  if (el.alpha !== undefined) extra.alpha = Math.round(el.alpha * 1000) / 1000;
  return extra;
}

function labelBase(el, layer) {
  return {
    type: "label",
    ...placed(el.rect, layer),
    color: el.color ?? [1, 1, 1],
    shadow: el.shadow ?? false,
    localize: el.localize ?? true,
    font_scale_factor: s(el.scale ?? 1),
    text_alignment: el.align ?? "left",
    ...(el.alpha !== undefined ? { alpha: Math.round(el.alpha * 1000) / 1000 } : {}),
  };
}

/** The text a label shows: the name without formatting codes (or `raw`) and without `strip` markers. */
function labelSource(el) {
  // One flat chain, as short as possible: Bedrock gives up on long or deeply nested expressions.
  const removed = [...(el.raw ? ["§o"] : ["§o", "§r", "§f"]), ...(el.strip ?? [])];
  return `(#hover_text${removed.map((m) => ` - '${m}'`).join("")})`;
}

/**
 * `appear: { from: [dx, dy], seconds }`: when the control shows, it slides in
 * from that far away to its place (an offset animation that plays once
 * rendered). Collected per screen by `screen()`.
 */
let appearAnims = {};

function withAppear(el, built, namespace) {
  if (!el.appear) return built;
  const to = [s(el.rect[0]), s(el.rect[1])];
  const anim = {
    anim_type: "offset",
    easing: "out_quad",
    duration: el.appear.seconds,
    from: [to[0] + s(el.appear.from[0]), to[1] + s(el.appear.from[1])],
    to,
    wait_until_rendered_to_play: true,
  };
  const key = JSON.stringify(anim);
  appearAnims[key] ??= `appear_${Object.keys(appearAnims).length}`;
  return { ...built, anims: [`@${namespace}.${appearAnims[key]}`] };
}

/**
 * `path: { steps: [{ by: [dx, dy], seconds }], loop }`: once shown, the
 * control moves from its place to each `by` (from its place) in turn,
 * linearly, then goes back to step `loop` and on forever. Each step is an
 * offset animation chained to the next.
 */
function withPath(el, built, namespace) {
  if (!el.path) return built;
  const start = [s(el.rect[0]), s(el.rect[1])];
  const point = (by) => [start[0] + s(by[0]), start[1] + s(by[1])];
  const { steps, loop } = el.path;
  const key = JSON.stringify({ start, steps, loop });
  const id = (pathIds[key] ??= `path_${Object.keys(pathIds).length}`);
  steps.forEach((step, i) => {
    pathAnims[`${id}_${i}`] = {
      anim_type: "offset",
      easing: "linear",
      duration: Math.max(0.01, Math.round(step.seconds * 100) / 100),
      from: i === 0 ? start : point(steps[i - 1].by),
      to: point(step.by),
      next: `@${namespace}.${id}_${i + 1 < steps.length ? i + 1 : loop}`,
      ...(i === 0 ? { wait_until_rendered_to_play: true } : {}),
    };
  });
  return { ...built, anims: [`@${namespace}.${id}_0`] };
}
let pathIds = {};
let pathAnims = {};

function control(el, layer, namespace) {
  return withPath(el, withAppear(el, baseControl(el, layer, namespace), namespace), namespace);
}

function baseControl(el, layer, namespace) {
  switch (el.kind) {
    case "static":
      return {
        type: "image",
        texture: el.texture,
        ...placed(el.rect, layer),
        bilinear: false,
        keep_ratio: false,
        ...imageExtras(el),
        ...(el.frames ? { uv: `@${namespace}.${el.frames.name}_0`, uv_size: el.uvSize } : {}),
      };
    case "text":
      return { ...labelBase(el, layer), text: el.text };
    case "image":
      return {
        type: "image",
        ...placed(el.rect, layer),
        bilinear: false,
        keep_ratio: false,
        ...imageExtras(el),
        // `strip`: the name also carries a marker (which step of an animation), not part of the path.
        bindings: [HOVER_TEXT, { binding_type: "view", source_property_name: el.strip ? labelSource(el) : NAME, target_property_name: "#texture" }],
      };
    case "label":
      return {
        ...labelBase(el, layer),
        text: "#text",
        // `raw`: keep the name's own color codes (only the game's italics go).
        bindings: [HOVER_TEXT, { binding_type: "view", source_property_name: labelSource(el), target_property_name: "#text" }],
      };
    case "button": {
      const light = (alpha) =>
        el.highlight === false ? { type: "panel" } : { type: "image", texture: "textures/ui/white_background", alpha, size: ["100%", "100%"], keep_ratio: false };
      // `hoverText`: a lang key shown elsewhere while hovered or focused (`{ text, rect, ... }`, rect in screen coordinates).
      const hint = el.hoverText
        ? [
            {
              hint: {
                ...labelBase({ ...el.hoverText, rect: [el.hoverText.rect[0] - el.rect[0], el.hoverText.rect[1] - el.rect[1], el.hoverText.rect[2], el.hoverText.rect[3]] }, 1),
                text: el.hoverText.text,
              },
            },
          ]
        : [];
      const highlight = (alpha) => (hint.length ? { type: "panel", size: ["100%", "100%"], controls: [{ light: light(alpha) }, ...hint] } : light(alpha));
      return {
        "$pressed_button_name|default": "button.container_take_all_place_all",
        variables: [{ requires: "$touch", $pressed_button_name: "button.container_auto_place" }],
        ...placed(el.rect, layer),
        default_control: "default",
        hover_control: "hover",
        pressed_control: "pressed",
        bindings: [{ binding_type: "collection_details", binding_collection_name: COLLECTION, binding_condition: "once" }],
        controls: [{ default: { type: "panel" } }, { hover: highlight(0.15) }, { pressed: highlight(0.3) }],
      };
    }
    default:
      throw new Error(`unknown element kind "${el.kind}"`);
  }
}

/** Visible only while the slot's name contains (`when`) or lacks (`unless`) a marker. */
function markerBound(inner, { when, unless }) {
  const has = (marker) => `(not ((#hover_text - '${marker}') = #hover_text))`;
  const lacks = (marker) => `((#hover_text - '${marker}') = #hover_text)`;
  const condition = when && unless ? `(${has(when)} and ${lacks(unless)})` : when ? has(when) : lacks(unless);
  return {
    ...inner,
    bindings: [...(inner.bindings ?? []), HOVER_TEXT, { binding_type: "view", source_property_name: condition, target_property_name: "#visible" }],
  };
}

/**
 * A run of consecutive elements bound to the same slot, as the controls inside
 * that slot's panel: positions relative to the run's top-left corner and
 * layers relative to its first element, so identical runs (the cells, the
 * detail rows) can share one template.
 */
function runChildren(run, namespace) {
  // A run with a `clip` is placed (and cut) at that rectangle.
  const clip = run.items[0].el.clip;
  const ox = clip ? clip[0] : Math.min(...run.items.map(({ el }) => el.rect[0]));
  const oy = clip ? clip[1] : Math.min(...run.items.map(({ el }) => el.rect[1]));
  const children = run.items.map(({ el, index }, k) => {
    const local = { ...el, rect: [el.rect[0] - ox, el.rect[1] - oy, el.rect[2], el.rect[3]] };
    let inner = control(local, index - run.first + 1, namespace);
    if (el.when || el.unless) inner = markerBound(inner, el);
    return { [el.kind === "button" ? `b${k}@common.button` : `e${k}`]: inner };
  });
  return { origin: [s(ox), s(oy)], children, clip: clip ? [s(clip[2]), s(clip[3])] : null };
}

/**
 * A slot's panel (hidden while the slot is empty) holding a run's controls,
 * inline or through a template. An element with a `slot` is drawn only while
 * that slot is in use (and, with `when`/`unless`, while its name has or lacks
 * that marker).
 */
function slotPanel(run, content) {
  return {
    [`s${run.first}`]: {
      type: "stack_panel",
      size: [0, 0],
      anchor_from: "top_left",
      anchor_to: "top_left",
      collection_name: COLLECTION,
      controls: [
        {
          [`i${run.first}`]: {
            type: "panel",
            size: [0, 0],
            anchor_from: "top_left",
            anchor_to: "top_left",
            clips_children: false,
            collection_index: run.slot,
            bindings: [
              { binding_type: "collection_details", binding_collection_name: COLLECTION },
              HOVER_TEXT,
              { binding_type: "view", source_property_name: "((not (#hover_text = '')) and ((#hover_text - '~v~') = #hover_text))", target_property_name: "#visible" },
            ],
            controls: [content],
          },
        },
      ],
    },
  };
}

/** Flip-book animations: one `uv` step per frame, looping. */
function animations(layout) {
  const anims = {};
  for (const el of layout.elements) {
    if (!el.frames) continue;
    const { name, count, step, seconds } = el.frames;
    for (let i = 0; i < count; i++) {
      anims[`${name}_${i}`] = {
        anim_type: "uv",
        easing: "linear",
        duration: Math.round((seconds / count) * 10000) / 10000,
        from: [i * step, 0],
        to: [i * step, 0],
        next: `@${layout.namespace}.${name}_${(i + 1) % count}`,
      };
    }
  }
  return anims;
}

function screen(layout) {
  const ns = layout.namespace;
  appearAnims = {};
  pathIds = {};
  pathAnims = {};

  // Split the elements into fixed ones and runs of the same slot, in order.
  const parts = [];
  layout.elements.forEach((el, index) => {
    if (el.slot === undefined) {
      parts.push({ fixed: el, index });
      return;
    }
    const last = parts.at(-1);
    if (last?.run && last.run.slot === el.slot) last.run.items.push({ el, index });
    else parts.push({ run: { slot: el.slot, first: index, items: [{ el, index }] } });
  });

  // Runs with the same controls share a template.
  const built = parts.map((part) => (part.run ? { ...part, ...runChildren(part.run, ns) } : part));
  const counts = new Map();
  for (const part of built) if (part.run) counts.set(JSON.stringify(part.children), (counts.get(JSON.stringify(part.children)) ?? 0) + 1);
  const templates = {};
  const templateOf = new Map();
  const controls = built.map((part) => {
    if (part.fixed) return { [`e${part.index}`]: control(part.fixed, part.index + 1, ns) };
    const placement = { anchor_from: "top_left", anchor_to: "top_left", offset: part.origin, layer: part.run.first, ...(part.clip ? { size: part.clip, clips_children: true } : {}) };
    const signature = JSON.stringify(part.children);
    if (counts.get(signature) < 2) return slotPanel(part.run, { c: { type: "panel", size: [0, 0], ...placement, controls: part.children } });
    if (!templateOf.has(signature)) {
      const name = `t${templateOf.size}`;
      templateOf.set(signature, name);
      templates[name] = { type: "panel", size: [0, 0], controls: part.children };
    }
    return slotPanel(part.run, { [`c@${ns}.${templateOf.get(signature)}`]: placement });
  });

  return {
    namespace: layout.namespace,
    ...animations(layout),
    ...Object.fromEntries(Object.entries(appearAnims).map(([anim, name]) => [name, JSON.parse(anim)])),
    ...pathAnims,
    ...templates,
    bg: { type: "image", texture: "textures/ui/white_background", size: ["100%", "100%"], keep_ratio: false, color: [0, 0, 0], alpha: 0.45 },
    root: {
      type: "collection_panel",
      collection_name: COLLECTION,
      size: ["100%", "100%"],
      layer: 1,
      controls: [{ [`frame@${layout.namespace}.frame`]: {} }],
    },
    frame: { type: "panel", anchor_from: "center", anchor_to: "center", size: layout.size.map(s), layer: 2, controls },
  };
}

export async function genUi() {
  mkdirSync(OUT, { recursive: true });
  const layouts = [];
  for (const [file, name] of LAYOUTS) layouts.push((await import(pathToFileURL(join(ROOT, file)).href))[name]);

  const defs = [];
  for (const layout of layouts) {
    writeFileSync(join(OUT, `${layout.namespace}.json`), JSON.stringify(screen(layout)) + "\n", "utf8");
    defs.push(`ui/${layout.namespace}.json`);
  }
  const chest = {
    namespace: "chest",
    small_chest_screen: {
      "$cobblenav_title|default": "$container_title",
      modifications: layouts.map((layout) => ({
        array_name: "variables",
        operation: "insert_back",
        value: {
          requires: `($cobblenav_title = '${layout.title}')`,
          $screen_content: `${layout.namespace}.root`,
          $screen_bg_content: `${layout.namespace}.bg`,
          $default_button_mappings: [],
        },
      })),
    },
  };
  writeFileSync(join(OUT, "chest_screen.json"), JSON.stringify(chest, null, 2) + "\n", "utf8");
  // The Pokéfinder radar on the HUD (`gen-hud.mjs`).
  const hud = buildHud();
  writeFileSync(join(OUT, hud.file), JSON.stringify(hud.json) + "\n", "utf8");
  writeFileSync(join(OUT, "hud_screen.json"), JSON.stringify(hud.hudScreen, null, 2) + "\n", "utf8");
  defs.push(`ui/${hud.file}`);
  writeFileSync(join(OUT, "_ui_defs.json"), JSON.stringify({ ui_defs: defs }, null, 2) + "\n", "utf8");
  console.log(`ui: ${defs.join(", ")}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await genUi();
