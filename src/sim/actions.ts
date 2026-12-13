import { CONFIG } from "../data/config";
import { CLIM, GRID_UPGRADE, RACK, SERVERS, type ServerKind } from "../data/equipment";
import { canDraw, rackU } from "./power";
import type { Clim, GameState, Rack, Refusal, Room } from "./state";

export type { Refusal };
export type ActionResult = { ok: true; id: number } | { ok: false; reason: Refusal };
export type Placed = { kind: "rack"; rack: Rack } | { kind: "clim"; clim: Clim };

const refused = (reason: Refusal): ActionResult => ({ ok: false, reason });

function inside(room: Room, x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < room.w && y < room.h;
}

export function objectAt(room: Room, x: number, y: number): Placed | null {
  const rack = room.racks.find((r) => r.x === x && r.y === y);
  if (rack) return { kind: "rack", rack };
  const clim = room.clims.find((c) => c.x === x && c.y === y);
  if (clim) return { kind: "clim", clim };
  return null;
}

// Common checks for anything that takes a whole tile.
function checkTile(state: GameState, room: Room, x: number, y: number, kw: number, price: number): Refusal | null {
  if (!inside(room, x, y)) return "outside";
  if (objectAt(room, x, y)) return "occupied";
  if (!canDraw(state.site, kw)) return "power";
  if (state.cash < price) return "cash";
  return null;
}

export function checkPlaceRack(state: GameState, room: Room, x: number, y: number): Refusal | null {
  return checkTile(state, room, x, y, 0, RACK.price);
}

export function placeRack(state: GameState, room: Room, x: number, y: number): ActionResult {
  const no = checkPlaceRack(state, room, x, y);
  if (no) return refused(no);
  const id = state.nextId++;
  room.racks.push({ id, x, y, servers: [], hot: false });
  state.cash -= RACK.price;
  return { ok: true, id };
}

export function checkPlaceClim(state: GameState, room: Room, x: number, y: number): Refusal | null {
  return checkTile(state, room, x, y, CLIM.kw, CLIM.price);
}

export function placeClim(state: GameState, room: Room, x: number, y: number): ActionResult {
  const no = checkPlaceClim(state, room, x, y);
  if (no) return refused(no);
  const id = state.nextId++;
  room.clims.push({ id, x, y, removedKw: 0 });
  state.cash -= CLIM.price;
  return { ok: true, id };
}

export function checkAddServer(state: GameState, room: Room, x: number, y: number, kind: ServerKind): Refusal | null {
  if (!inside(room, x, y)) return "outside";
  const at = objectAt(room, x, y);
  if (!at || at.kind !== "rack") return "no-rack";
  const spec = SERVERS[kind];
  if (rackU(at.rack) + spec.u > RACK.u) return "rack-full";
  if (!canDraw(state.site, spec.kw)) return "power";
  if (state.cash < spec.price) return "cash";
  return null;
}

export function addServer(state: GameState, room: Room, x: number, y: number, kind: ServerKind): ActionResult {
  const no = checkAddServer(state, room, x, y, kind);
  if (no) return refused(no);
  const rack = (objectAt(room, x, y) as { kind: "rack"; rack: Rack }).rack;
  const id = state.nextId++;
  rack.servers.push({ id, kind, contractId: null });
  state.cash -= SERVERS[kind].price;
  return { ok: true, id };
}

export function removeServer(state: GameState, rack: Rack, serverId: number): boolean {
  const i = rack.servers.findIndex((s) => s.id === serverId);
  if (i < 0) return false;
  const [s] = rack.servers.splice(i, 1);
  state.cash += SERVERS[s!.kind].price * CONFIG.refundRatio;
  return true;
}

export function buyGridUpgrade(state: GameState): ActionResult {
  if (state.cash < GRID_UPGRADE.price) return refused("cash");
  state.cash -= GRID_UPGRADE.price;
  state.site.capKw += GRID_UPGRADE.addKw;
  return { ok: true, id: 0 };
}

export function refundOf(p: Placed): number {
  if (p.kind === "clim") return CLIM.price * CONFIG.refundRatio;
  let price = RACK.price;
  for (const s of p.rack.servers) price += SERVERS[s.kind].price;
  return price * CONFIG.refundRatio;
}

export function demolishAt(state: GameState, room: Room, x: number, y: number): boolean {
  const at = objectAt(room, x, y);
  if (!at) return false;
  state.cash += refundOf(at);
  if (at.kind === "rack") room.racks.splice(room.racks.indexOf(at.rack), 1);
  else room.clims.splice(room.clims.indexOf(at.clim), 1);
  return true;
}
