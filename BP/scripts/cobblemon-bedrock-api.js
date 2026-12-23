// packages/api/src/index.ts
import { system as system2, world as world2 } from "@minecraft/server";

// packages/api/src/protocol.generated.ts
var API_VERSION = 31;
var ApiEvents = {
  HELLO: "cooblemon:api.hello",
  PART: "cooblemon:api.part",
  DONE: "cooblemon:api.done",
  PING: "cooblemon:api.ping",
  ACK: "cooblemon:api.ack",
  PROBE: "cooblemon:api.probe",
  ACTION: "cooblemon:api.action",
  QUERY: "cooblemon:api.query",
  RESULT: "cooblemon:api.result"
};
var EVENT_PREFIX = "cooblemon:event.";

// packages/api/src/types.ts
var TERA_TYPES = [
  "normal",
  "fire",
  "water",
  "electric",
  "grass",
  "ice",
  "fighting",
  "poison",
  "ground",
  "flying",
  "psychic",
  "bug",
  "rock",
  "ghost",
  "dragon",
  "dark",
  "steel",
  "fairy",
  "stellar"
];

// packages/api/src/chestScreen.ts
import {
  EntityInventoryComponent,
  InputMode,
  ItemStack,
  system,
  world
} from "@minecraft/server";
var ADDON_SCREEN_ENTITY = "cooblemon:addon_screen";
var CHEST_SLOT_ITEM = "cooblemon:ui_slot";
var CHEST_EMPTY_ITEM = "cooblemon:ui_empty";
var CHEST_EMPTY_NAME = "~v~";
var UI_ITEMS = /* @__PURE__ */ new Set([CHEST_SLOT_ITEM, CHEST_EMPTY_ITEM]);
var HELD_DISTANCE = 1.6;
var BLOCK_REACH = 6;
var BLOCK_FRONT_MAX = 2;
var PARK_TICKS = 20 * 10;
var PARK_HEIGHT = 20;
var REFRESH_EVERY = 20;
var MAX_IDLE_TICKS = 20 * 600;
var MIN_FRONT = 0.35;
var FRONT_MARGIN = 0.5;
var screens = [];
var anchors = /* @__PURE__ */ new Map();
var sessions = /* @__PURE__ */ new Map();
var battling = /* @__PURE__ */ new Set();
var warned = /* @__PURE__ */ new Set();
var started = false;
var ownTag = (def) => `cobblemon_api_screen:${def.addon}`;
function registerChestScreen(def) {
  if (!def.items?.length && !def.blocks?.length) {
    throw new Error("cobblemon-bedrock-api: a chest screen needs `items` or `blocks` to open it");
  }
  screens.push({ ...def, entity: def.entity ?? ADDON_SCREEN_ENTITY });
  start();
}
function hasOpenChestScreen(player) {
  return sessions.has(player.id);
}
function closeChestScreen(player) {
  endSession(player);
  removeAnchor(player.id);
}
function redrawChestScreen(player) {
  const session = sessions.get(player.id);
  const container = containerOf(anchors.get(player.id)?.entity);
  if (session && container) draw(container, session, player);
}
function containerOf(entity) {
  try {
    return entity?.getComponent(EntityInventoryComponent.componentId)?.container;
  } catch {
    return void 0;
  }
}
function stackFor(name) {
  if (!name || name === CHEST_EMPTY_NAME) return new ItemStack(CHEST_EMPTY_ITEM, 1);
  const stack = new ItemStack(CHEST_SLOT_ITEM, 1);
  stack.nameTag = name.slice(0, 250);
  return stack;
}
function holds(container, slot, name) {
  const item = container.getItem(slot);
  if (!item) return false;
  if (!name || name === CHEST_EMPTY_NAME) return item.typeId === CHEST_EMPTY_ITEM;
  return item.typeId === CHEST_SLOT_ITEM && item.nameTag === name.slice(0, 250);
}
function draw(container, session, player, all = false) {
  if (all) session.drawn.clear();
  let names;
  try {
    names = session.def.names(player, session.state);
  } catch (err) {
    console.warn(`[${session.def.addon}] chest screen: ${String(err)}`);
    return;
  }
  for (let i = 0; i < container.size; i++) {
    const name = names[i] || CHEST_EMPTY_NAME;
    if (!all && session.drawn.get(i) === name && holds(container, i, name)) continue;
    container.setItem(i, stackFor(name));
    session.drawn.set(i, name);
  }
}
function cleanPlayer(player) {
  try {
    const inv = player.getComponent(EntityInventoryComponent.componentId)?.container;
    if (inv) {
      for (let i = 0; i < inv.size; i++) {
        const id = inv.getItem(i)?.typeId;
        if (id && UI_ITEMS.has(id)) inv.setItem(i, void 0);
      }
    }
  } catch {
  }
  try {
    const cursor = player.getComponent("minecraft:cursor_inventory");
    if (cursor?.item && UI_ITEMS.has(cursor.item.typeId)) cursor.clear();
  } catch {
  }
}
function inventoryBlocked(player) {
  try {
    if (player.inputInfo.lastInputModeUsed === InputMode.KeyboardAndMouse) return false;
    const inv = player.getComponent(EntityInventoryComponent.componentId)?.container;
    return inv !== void 0 && inv.emptySlotsCount === 0;
  } catch {
    return false;
  }
}
function warnFull(player) {
  try {
    player.onScreenDisplay.setActionBar({ translate: "cooblemon.message.chest_screen.inventory_full" });
  } catch {
  }
}
function heldItemId(player) {
  try {
    return player.getComponent(EntityInventoryComponent.componentId)?.container?.getItem(
      player.selectedSlotIndex
    )?.typeId;
  } catch {
    return void 0;
  }
}
function frontOfView(player) {
  const o = player.getHeadLocation();
  const v = player.getViewDirection();
  let d = HELD_DISTANCE;
  try {
    for (const hit of player.getEntitiesFromViewDirection({ maxDistance: HELD_DISTANCE + FRONT_MARGIN })) {
      if (hit.entity.id === player.id || screens.some((s) => s.entity === hit.entity.typeId)) continue;
      d = Math.min(d, hit.distance - FRONT_MARGIN);
    }
  } catch {
  }
  d = Math.max(MIN_FRONT, d);
  return { x: o.x + v.x * d, y: o.y + v.y * d - 0.4, z: o.z + v.z * d };
}
function heldTarget(player) {
  if (player.isSneaking || battling.has(player.id)) return null;
  const id = heldItemId(player);
  if (!id) return null;
  const def = screens.find((s) => s.items?.includes(id));
  if (!def || def.enabledFor && !def.enabledFor(player)) return null;
  return { def, block: null, pos: frontOfView(player) };
}
function aimedBlock(player) {
  if (player.isSneaking || battling.has(player.id)) return null;
  const found = {};
  const hit = aimedCell(player, (block) => {
    found.def = screens.find((s) => s.blocks?.includes(block.typeId));
    return Boolean(found.def);
  });
  const def = found.def;
  if (!def || !hit) return null;
  if (def.enabledFor && !def.enabledFor(player)) return null;
  const o = player.getHeadLocation();
  const v = player.getViewDirection();
  const d = Math.max(MIN_FRONT, Math.min(cellEntry(o, v, hit.block.location) - 0.45, BLOCK_FRONT_MAX));
  return { def, block: hit.block, pos: { x: o.x + v.x * d, y: o.y + v.y * d - 0.4, z: o.z + v.z * d } };
}
function cellEntry(o, v, cell) {
  let near = 0;
  let far = Infinity;
  for (const axis of ["x", "y", "z"]) {
    const min = cell[axis];
    const max = min + 1;
    if (Math.abs(v[axis]) < 1e-9) {
      if (o[axis] < min || o[axis] > max) return BLOCK_FRONT_MAX + 0.45;
      continue;
    }
    let t1 = (min - o[axis]) / v[axis];
    let t2 = (max - o[axis]) / v[axis];
    if (t1 > t2) [t1, t2] = [t2, t1];
    near = Math.max(near, t1);
    far = Math.min(far, t2);
  }
  return near <= far ? near : BLOCK_FRONT_MAX + 0.45;
}
var CONTROL_BLOCK = /^minecraft:(lever|[a-z_]*button|(un)?powered_(repeater|comparator)|daylight_detector(_inverted)?)$/;
function aimsAtControl(player) {
  try {
    const hit = player.getBlockFromViewDirection({ maxDistance: BLOCK_REACH, includePassableBlocks: true });
    return Boolean(hit?.block && CONTROL_BLOCK.test(hit.block.typeId));
  } catch {
    return false;
  }
}
function aimedCell(player, accepts) {
  if (aimsAtControl(player)) return void 0;
  const o = player.getHeadLocation();
  const v = player.getViewDirection();
  let limit = BLOCK_REACH;
  try {
    const hit = player.getBlockFromViewDirection({ maxDistance: BLOCK_REACH, includePassableBlocks: false });
    if (hit?.block) {
      if (accepts(hit.block)) return { block: hit.block };
      limit = Math.min(limit, cellEntry(o, v, hit.block.location) + 0.01);
    }
  } catch {
  }
  const cell = { x: Math.floor(o.x), y: Math.floor(o.y), z: Math.floor(o.z) };
  const step = { x: Math.sign(v.x), y: Math.sign(v.y), z: Math.sign(v.z) };
  const next = { x: Infinity, y: Infinity, z: Infinity };
  const delta = { x: Infinity, y: Infinity, z: Infinity };
  for (const axis of ["x", "y", "z"]) {
    if (step[axis] === 0) continue;
    delta[axis] = Math.abs(1 / v[axis]);
    next[axis] = ((step[axis] > 0 ? cell[axis] + 1 : cell[axis]) - o[axis]) / v[axis];
  }
  let t = 0;
  while (t <= limit) {
    try {
      const block = player.dimension.getBlock(cell);
      if (block && accepts(block)) return { block };
    } catch {
      return void 0;
    }
    const axis = next.x <= next.y && next.x <= next.z ? "x" : next.y <= next.z ? "y" : "z";
    t = next[axis];
    next[axis] += delta[axis];
    cell[axis] += step[axis];
  }
  return void 0;
}
function removeAnchor(playerId2) {
  const anchor = anchors.get(playerId2);
  anchors.delete(playerId2);
  try {
    if (anchor?.entity.isValid) anchor.entity.remove();
  } catch {
  }
}
var moved = (a, b, limit) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) > limit;
function parkAnchor(player, anchor) {
  if (anchor.parkedSince !== void 0) {
    if (system.currentTick - anchor.parkedSince > PARK_TICKS) removeAnchor(player.id);
    return;
  }
  anchor.parkedSince = system.currentTick;
  const { x, y, z } = player.location;
  let parkY = y + PARK_HEIGHT;
  try {
    if (parkY > player.dimension.heightRange.max - 2) parkY = y - PARK_HEIGHT;
    anchor.entity.teleport({ x, y: parkY, z });
  } catch {
    removeAnchor(player.id);
  }
}
function placeAnchor(player, target) {
  let anchor = anchors.get(player.id);
  let sameDimension = true;
  try {
    sameDimension = !anchor || anchor.entity.dimension.id === player.dimension.id;
  } catch {
    sameDimension = false;
  }
  if (anchor && (anchor.def !== target.def || !anchor.entity.isValid || !sameDimension)) {
    removeAnchor(player.id);
    anchor = void 0;
  }
  if (!anchor) {
    let entity;
    try {
      entity = player.dimension.spawnEntity(target.def.entity, target.pos);
    } catch {
      return;
    }
    try {
      entity.nameTag = target.def.title;
      entity.addTag(ownTag(target.def));
      entity.addEffect("invisibility", 2e7, { showParticles: false });
    } catch {
    }
    anchor = { entity, def: target.def, block: target.block };
    anchors.set(player.id, anchor);
    const container = containerOf(entity);
    if (container) {
      draw(
        container,
        {
          def: target.def,
          state: target.def.newState(player, target.block),
          drawn: /* @__PURE__ */ new Map(),
          position: player.location,
          view: player.getViewDirection(),
          since: system.currentTick
        },
        player,
        true
      );
    }
  }
  anchor.block = target.block;
  anchor.parkedSince = void 0;
  try {
    if (moved(anchor.entity.location, target.pos, 2e-3)) anchor.entity.teleport(target.pos);
  } catch {
  }
}
function endSession(player) {
  const session = sessions.get(player.id);
  if (!session) return;
  sessions.delete(player.id);
  cleanPlayer(player);
  try {
    session.def.onClose?.(player, session.state);
  } catch (err) {
    console.warn(`[${session.def.addon}] chest screen: ${String(err)}`);
  }
}
function tickPlayer(player) {
  const session = sessions.get(player.id);
  if (!session) {
    let target = heldTarget(player) ?? aimedBlock(player);
    if (!target) warned.delete(player.id);
    else if (inventoryBlocked(player)) {
      if (!warned.has(player.id)) warnFull(player);
      warned.add(player.id);
      target = null;
    } else warned.delete(player.id);
    const anchor = anchors.get(player.id);
    if (target) placeAnchor(player, target);
    else if (anchor) parkAnchor(player, anchor);
    return;
  }
  const v = player.getViewDirection();
  const turned = v.x * session.view.x + v.y * session.view.y + v.z * session.view.z < 0.97;
  if (moved(player.location, session.position, 0.6) || turned || battling.has(player.id)) {
    closeChestScreen(player);
    return;
  }
  if (session.def.items?.length && !session.def.blocks?.length) {
    const held = heldItemId(player);
    if (!held || !session.def.items.includes(held)) {
      closeChestScreen(player);
      return;
    }
  }
  const container = containerOf(anchors.get(player.id)?.entity);
  if (!container) {
    endSession(player);
    return;
  }
  const touched = session.def.touchable(session.state).find((i) => {
    const id = container.getItem(i)?.typeId;
    return !id || !UI_ITEMS.has(id);
  });
  if (touched !== void 0) {
    cleanPlayer(player);
    session.since = system.currentTick;
    let result = void 0;
    try {
      result = session.def.action(player, session.state, touched);
    } catch (err) {
      console.warn(`[${session.def.addon}] chest screen: ${String(err)}`);
    }
    if (result === "close") {
      closeChestScreen(player);
      return;
    }
    if (inventoryBlocked(player)) {
      closeChestScreen(player);
      warnFull(player);
      return;
    }
    session.drawn.delete(touched);
    draw(container, session, player);
    return;
  }
  for (let i = 0; i < container.size; i++) {
    const id = container.getItem(i)?.typeId;
    if (!id || !UI_ITEMS.has(id)) {
      cleanPlayer(player);
      draw(container, session, player);
      return;
    }
  }
  const idle = system.currentTick - session.since;
  if (idle <= MAX_IDLE_TICKS && idle >= REFRESH_EVERY && idle % REFRESH_EVERY < 2) draw(container, session, player);
}
function start() {
  if (started) return;
  started = true;
  world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    const def = screens.find((s) => event.target.typeId === s.entity && event.target.hasTag(ownTag(s)));
    if (!def) return;
    if (anchors.get(event.player.id)?.entity.id !== event.target.id) event.cancel = true;
  });
  world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
    const anchor = anchors.get(player.id);
    if (!anchor || anchor.entity.id !== target.id) return;
    const container = containerOf(target);
    if (!container) return;
    let session = sessions.get(player.id);
    if (!session || session.def !== anchor.def) {
      session = {
        def: anchor.def,
        state: anchor.def.newState(player, anchor.block),
        drawn: /* @__PURE__ */ new Map(),
        position: player.location,
        view: player.getViewDirection(),
        since: system.currentTick
      };
      sessions.set(player.id, session);
      try {
        anchor.def.onOpen?.(player, session.state);
      } catch {
      }
    }
    session.position = player.location;
    session.view = player.getViewDirection();
    session.since = system.currentTick;
    draw(container, session, player, true);
  });
  const tapped = (player) => {
    if (sessions.has(player.id)) return;
    const target = heldTarget(player) ?? aimedBlock(player);
    if (!target) return;
    if (inventoryBlocked(player)) {
      warned.add(player.id);
      warnFull(player);
    } else placeAnchor(player, target);
  };
  world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
    if (screens.some((s) => s.items?.includes(itemStack.typeId))) tapped(source);
  });
  world.afterEvents.playerInteractWithBlock.subscribe(({ player, block }) => {
    if (screens.some((s) => s.blocks?.includes(block.typeId))) tapped(player);
  });
  system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
      try {
        tickPlayer(player);
      } catch (err) {
        console.warn(`cobblemon-bedrock-api chest screen: ${String(err)}`);
      }
    }
  }, 2);
  system.afterEvents.scriptEventReceive.subscribe((event) => {
    if (event.id !== `${EVENT_PREFIX}battle_start` && event.id !== `${EVENT_PREFIX}battle_end`) return;
    try {
      const data = JSON.parse(event.message);
      for (const p of data.players ?? []) {
        if (event.id.endsWith("battle_start")) battling.add(p.id);
        else battling.delete(p.id);
      }
    } catch {
    }
  });
  world.afterEvents.playerLeave.subscribe(({ playerId: playerId2 }) => {
    sessions.delete(playerId2);
    battling.delete(playerId2);
    warned.delete(playerId2);
    removeAnchor(playerId2);
  });
  world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (deadEntity.typeId === "minecraft:player") closeChestScreen(deadEntity);
  });
  world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (!initialSpawn) closeChestScreen(player);
  });
  world.afterEvents.worldLoad.subscribe(() => {
    for (const dim of ["overworld", "nether", "the_end"]) {
      try {
        for (const def of screens) {
          for (const e of world.getDimension(dim).getEntities({ type: def.entity, tags: [ownTag(def)] })) e.remove();
        }
      } catch {
      }
    }
  });
}

// packages/api/src/index.ts
var DEFAULT_CHUNK = 1500;
var REQUEST_TIMEOUT_TICKS = 600;
function send(id, payload) {
  system2.sendScriptEvent(id, JSON.stringify(payload));
}
function playerId(player) {
  if (player === void 0) return void 0;
  return typeof player === "string" ? player : player.id;
}
function registerAddon(def) {
  if (!/^[a-z0-9_]+$/.test(def.addon) || def.addon === "cooblemon" || def.addon === "minecraft") {
    throw new Error(`cobblemon-bedrock-api: "${def.addon}" is not a valid namespace (lowercase letters, digits and _)`);
  }
  let chunk = DEFAULT_CHUNK;
  const sendPacket = (kind, key, data) => {
    const text = JSON.stringify(data);
    const of = Math.max(1, Math.ceil(text.length / chunk));
    for (let seq = 0; seq < of; seq++) {
      send(ApiEvents.PART, { addon: def.addon, kind, key, seq, of, data: text.slice(seq * chunk, (seq + 1) * chunk) });
    }
  };
  const register = () => {
    send(ApiEvents.HELLO, { addon: def.addon, api: API_VERSION, version: def.version });
    if (def.moves?.length) sendPacket("moves", "moves", { moves: def.moves });
    for (const species of def.species ?? []) sendPacket("species", species.id, species);
    for (const addition of def.additions ?? []) sendPacket("additions", addition.target, addition);
    if (def.zones && Object.keys(def.zones).length) sendPacket("zones", "zones", def.zones);
    if (def.spawn?.entries.length) sendPacket("spawn", "spawn", def.spawn);
    if (def.sprites && Object.keys(def.sprites).length) sendPacket("sprites", "sprites", def.sprites);
    if (def.evolutions && Object.keys(def.evolutions).length) sendPacket("evolutions", "evolutions", def.evolutions);
    if (def.megas?.length || def.megaAnimation || def.darkMegaAccessories?.length) {
      sendPacket("megas", "megas", {
        entries: def.megas ?? [],
        accessories: def.megaAccessories ?? [],
        ...def.megaAnimation ? { animation: def.megaAnimation } : {},
        ...def.darkMegaAccessories?.length ? { darkAccessories: def.darkMegaAccessories } : {}
      });
    }
    if (def.teraAccessories?.length) {
      sendPacket("tera", "tera", {
        accessories: def.teraAccessories,
        ...def.teraAnimation ? { animation: def.teraAnimation } : {}
      });
    }
    if (def.dynamaxAccessories?.length) {
      sendPacket("dynamax", "dynamax", {
        accessories: def.dynamaxAccessories,
        ...def.dynamaxSpots ? { spots: def.dynamaxSpots } : {},
        ...def.dynamaxAnimation ? { animation: def.dynamaxAnimation } : {},
        ...def.dynamaxHeight !== void 0 ? { height: def.dynamaxHeight } : {},
        ...def.gigantamax?.length ? { gigantamax: def.gigantamax } : {}
      });
    }
    if (def.zMoveAccessories?.length) {
      sendPacket("zmoves", "zmoves", {
        accessories: def.zMoveAccessories,
        ...def.zCrystals?.length ? { crystals: def.zCrystals } : {},
        ...def.zSignatures?.length ? { signatures: def.zSignatures } : {},
        ...def.zMoveAnimation ? { animation: def.zMoveAnimation } : {}
      });
    }
    if (def.darkPokemon) sendPacket("dark", "dark", def.darkPokemon);
    if (def.partyItems?.length) sendPacket("party_items", "party_items", { items: def.partyItems });
    if (def.npcs && Object.keys(def.npcs).length) sendPacket("npcs", "npcs", def.npcs);
    if (def.buttons?.length) sendPacket("ui", "ui", { buttons: def.buttons });
    send(ApiEvents.DONE, { addon: def.addon });
  };
  let registered = false;
  const queued = [];
  const pending = /* @__PURE__ */ new Map();
  let nextId = 0;
  const request = (channel, field, name, body) => new Promise((resolve, reject) => {
    const id = `${system2.currentTick}-${++nextId}`;
    const timer = system2.runTimeout(() => {
      pending.delete(id);
      reject(new Error(`cobblemon-bedrock-api: no answer to ${field} "${name}" (is Cobblemon Bedrock installed?)`));
    }, REQUEST_TIMEOUT_TICKS);
    pending.set(id, { resolve, reject, timer });
    const go = () => send(channel, { addon: def.addon, id, [field]: name, ...body });
    if (registered) go();
    else queued.push(go);
  });
  const action = (name, body) => request(ApiEvents.ACTION, "action", name, body);
  const query = (name, body) => request(ApiEvents.QUERY, "query", name, body);
  system2.afterEvents.scriptEventReceive.subscribe((event) => {
    if (event.id === ApiEvents.PING) {
      try {
        const ping = JSON.parse(event.message);
        if (typeof ping.maxMessage === "number") {
          chunk = Math.max(500, Math.min(15e3, Math.floor((ping.maxMessage - 300) / 2)));
        }
      } catch {
      }
      register();
      return;
    }
    if (event.id === ApiEvents.RESULT) {
      let result;
      try {
        result = JSON.parse(event.message);
      } catch {
        return;
      }
      if (result.addon !== def.addon || typeof result.id !== "string") return;
      const waiting = pending.get(result.id);
      if (!waiting) return;
      pending.delete(result.id);
      system2.clearRun(waiting.timer);
      if (result.ok) waiting.resolve(result.data);
      else waiting.reject(new Error(`cobblemon-bedrock-api: ${result.error ?? "request failed"}`));
      return;
    }
    if (event.id === ApiEvents.ACK) {
      let ack;
      try {
        ack = JSON.parse(event.message);
      } catch {
        return;
      }
      if (ack.addon !== def.addon) return;
      if (!registered) {
        registered = true;
        for (const go of queued.splice(0)) go();
      }
      if (def.onAck) {
        def.onAck(ack);
        return;
      }
      if (ack.ok) console.warn(`[${def.addon}] registered in Cobblemon Bedrock (API ${ack.api}): ${def.species?.length ?? 0} species`);
      for (const e of ack.errors) console.warn(`[${def.addon}] error: ${e}`);
      for (const w of ack.warnings) console.warn(`[${def.addon}] warning: ${w}`);
    }
  });
  world2.afterEvents.worldLoad.subscribe(() => system2.run(register));
  return {
    spawn: (req) => action("spawn", {
      pokemon: req.pokemon,
      at: req.at,
      nearPlayer: playerId(req.nearPlayer),
      battle: playerId(req.battle),
      raid: req.raid
    }),
    give: (req) => action("give", { player: playerId(req.player), pokemon: req.pokemon, destination: req.destination }),
    startBattle: (player, entityId) => action("start_battle", { player: playerId(player), entity: entityId }),
    startRaid: (req) => action("start_raid", {
      ...req,
      players: req.players.map(
        (p) => typeof p === "object" && p !== null && "player" in p ? { player: playerId(p.player), pokemon: p.pokemon } : playerId(p)
      )
    }),
    endRaid: (raidId, options) => action("end_raid", { raidId, result: options?.result }),
    setRaidPokemon: (player, pokemon) => action("set_raid_pokemon", { player: playerId(player), pokemon }).then(() => void 0),
    heal: (player) => action("heal", { player: playerId(player) }).then(() => void 0),
    updatePokemon: (player, uuid, changes) => action("update_pokemon", { ...changes, player: playerId(player), uuid }),
    party: (player) => query("party", { player: playerId(player) }),
    pokemonDetails: (player, uuid) => query("pokemon_details", { player: playerId(player), uuid }),
    learnableMoves: (player, uuid) => query("learnable_moves", { player: playerId(player), uuid }),
    setMove: (player, uuid, slot, move, options) => action("set_move", { player: playerId(player), uuid, slot, move, allowAll: options?.allowAll }),
    pokedex: (player, species) => query("pokedex", { player: playerId(player), species }),
    nearby: (req) => query("nearby", { player: playerId(req.player), at: req.at, radius: req.radius }),
    species: (id) => query("species", { species: id }),
    pokedexIndex: (options) => query("pokedex_index", { offset: options?.offset, limit: options?.limit }),
    pokedexEntry: (species, form) => query("pokedex_entry", { species, form: form ?? void 0 }),
    pokedexScan: (player, entityId) => action("pokedex_scan", { player: playerId(player), entity: entityId }),
    spawnTable: (req) => {
      const r = req;
      return query("spawn_table", { player: playerId(r.player), at: r.at, snack: r.snack, bucket: r.bucket, area: r.area });
    },
    spawnDetail: (ids) => query("spawn_detail", { ids }),
    fishingTable: (player, bucket) => query("fishing_table", { player: playerId(player), bucket }),
    sprites: (pokemon) => query("sprites", { pokemon }),
    itemInfo: (ids) => query("item_info", { ids }),
    battleGimmicks: (player) => query("battle_gimmicks", { player: playerId(player) }),
    spawnEntries: async (species) => {
      const ids = [];
      let offset = 0;
      while (offset !== null) {
        const page = await query("spawn_entries", { species, offset });
        ids.push(...page.ids);
        offset = page.next;
      }
      return { ids };
    },
    hud: (player, content) => action("hud", { player: playerId(player), content: content ?? null }),
    spawnNpc: (req) => action("spawn_npc", { npc: req.npc, at: req.at, yaw: req.yaw, tag: req.tag }),
    despawnNpc: (entityId) => action("despawn_npc", { entity: entityId }).then(() => void 0),
    npcMarker: (blockId, npcs, options) => registerMarker(def.addon, "npcMarker", blockId, options?.state ?? `${def.addon}:npc`, options?.groupState, (index, at) => {
      const npc = npcs[index];
      return npc ? action("spawn_npc", { npc, at, tag: options?.tag }) : null;
    }),
    pokemonMarker: (blockId, pokemon, options) => registerMarker(def.addon, "pokemonMarker", blockId, options?.state ?? `${def.addon}:pokemon`, options?.groupState, (index, at) => {
      const request2 = pokemon[index];
      return request2 ? action("spawn", { pokemon: request2, at }) : null;
    }),
    markZone: (zone, at) => action("mark_zone", { zone, at }),
    zoneMarker: (blockId, zones, options) => registerMarker(def.addon, "zoneMarker", blockId, options?.state ?? `${def.addon}:zone`, options?.groupState, (index, at) => {
      const entry = zones[index];
      if (!entry) return null;
      const list = Array.isArray(entry) ? entry : [entry];
      return Promise.all(list.map((zone) => action("mark_zone", { zone, at })));
    })
  };
}
var startupDone = false;
system2.beforeEvents.startup.subscribe(() => {
  system2.run(() => {
    startupDone = true;
  });
});
function registerMarker(addon, method, blockId, state, groupState, onIndex) {
  if (startupDone) {
    console.warn(`[${addon}] ${method}("${blockId}") was called after startup; call it when your script loads`);
    return;
  }
  system2.beforeEvents.startup.subscribe((init) => {
    init.blockComponentRegistry.registerCustomComponent(blockId, {
      onTick(event) {
        const block = event.block;
        let index;
        try {
          const states = block.permutation.getAllStates();
          const own = Number(states[state] ?? 0);
          const group = groupState ? Number(states[groupState] ?? 0) : 0;
          index = group * 16 + own;
          block.setType(block.isWaterlogged ? "minecraft:water" : "minecraft:air");
        } catch {
          return;
        }
        const { x, y, z } = block.location;
        const dimension = block.dimension.id.replace(/^minecraft:/, "");
        const pending = onIndex(index, { dimension, x, y, z });
        if (!pending) {
          console.warn(`[${addon}] ${blockId}: nothing for number ${index}`);
          return;
        }
        pending.catch((err) => console.warn(`[${addon}] ${blockId}: ${String(err)}`));
      }
    });
  });
}
function onCobblemonEvent(name, handler) {
  const id = `${EVENT_PREFIX}${name}`;
  const callback = system2.afterEvents.scriptEventReceive.subscribe((event) => {
    if (event.id !== id) return;
    let data;
    try {
      data = JSON.parse(event.message);
    } catch {
      return;
    }
    handler(data);
  });
  return () => system2.afterEvents.scriptEventReceive.unsubscribe(callback);
}
export {
  ADDON_SCREEN_ENTITY,
  API_VERSION,
  CHEST_EMPTY_ITEM,
  CHEST_EMPTY_NAME,
  CHEST_SLOT_ITEM,
  TERA_TYPES,
  closeChestScreen,
  hasOpenChestScreen,
  onCobblemonEvent,
  redrawChestScreen,
  registerAddon,
  registerChestScreen
};
