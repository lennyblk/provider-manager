import { CONFIG } from "../data/config";
import { CLIM, GRID_UPGRADE, RACK, SERVERS, type ServerKind } from "../data/equipment";
import { climRect, contains, overlaps, rackRect, type Rect } from "./geometry";
import { canDraw, rackU } from "./power";
import type { Clim, GameState, Rack, Refusal, Room } from "./state";

export type { Refusal };
export type ActionResult = { ok: true; id: number } | { ok: false; reason: Refusal };
export type Placed = { kind: "rack"; rack: Rack } | { kind: "clim"; clim: Clim };

const refused = (reason: Refusal): ActionResult => ({ ok: false, reason });

function inside(room: Room, a: Rect): boolean {
  return Number.isInteger(a.x) && Number.isInteger(a.y) && a.x >= 0 && a.y >= 0 && a.x + a.w <= room.w && a.y + a.h <= room.h;
}

function taken(room: Room, a: Rect, ignore: Fixture | null = null): boolean {
  return (ignore !== "net" && overlaps(a, room.net)) || (ignore !== "power" && overlaps(a, room.power)) || room.racks.some((r) => overlaps(a, rackRect(r))) || room.clims.some((c) => overlaps(a, climRect(c)));
}

// Fixtures: what every room has from the start and the player can only move.
export type Fixture = "net" | "power";

export function fixtureAt(room: Room, px: number, py: number): Fixture | null {
  if (contains(room.net, px, py)) return "net";
  if (contains(room.power, px, py)) return "power";
  return null;
}

export function checkMoveFixture(room: Room, which: Fixture, x: number, y: number): Refusal | null {
  const area = { ...room[which], x, y };
  if (!inside(room, area)) return "outside";
  if (taken(room, area, which)) return "occupied";
  return null;
}

// Moves a fixture so its top-left dot is (x, y); free of charge.
export function moveFixture(room: Room, which: Fixture, x: number, y: number): Refusal | null {
  const r = checkMoveFixture(room, which, x, y);
  if (r === null) room[which] = { ...room[which], x, y };
  return r;
}

// The equipment covering a point of the floor (px, py in dots, may be fractional).
export function objectAt(room: Room, px: number, py: number): Placed | null {
  const rack = room.racks.find((r) => contains(rackRect(r), px, py));
  if (rack) return { kind: "rack", rack };
  const clim = room.clims.find((c) => contains(climRect(c), px, py));
  if (clim) return { kind: "clim", clim };
  return null;
}

// Common checks for anything that takes floor space; x, y is its top-left dot.
function checkArea(state: GameState, room: Room, a: Rect, kw: number, price: number): Refusal | null {
  if (!inside(room, a)) return "outside";
  if (taken(room, a)) return "occupied";
  if (!canDraw(state.site, kw)) return "power";
  if (state.cash < price) return "cash";
  return null;
}

export function checkPlaceRack(state: GameState, room: Room, x: number, y: number): Refusal | null {
  return checkArea(state, room, { x, y, w: RACK.w, h: RACK.h }, 0, RACK.price);
}

export function placeRack(state: GameState, room: Room, x: number, y: number): ActionResult {
  const no = checkPlaceRack(state, room, x, y);
  if (no) return refused(no);
  const id = state.nextId++;
  room.racks.push({ id, no: room.nextRackNo++, x, y, servers: [], hot: false });
  state.cash -= RACK.price;
  return { ok: true, id };
}

export function checkPlaceClim(state: GameState, room: Room, x: number, y: number): Refusal | null {
  return checkArea(state, room, { x, y, w: CLIM.w, h: CLIM.h }, CLIM.kw, CLIM.price);
}

export function placeClim(state: GameState, room: Room, x: number, y: number): ActionResult {
  const no = checkPlaceClim(state, room, x, y);
  if (no) return refused(no);
  const id = state.nextId++;
  room.clims.push({ id, x, y, removedKw: 0 });
  state.cash -= CLIM.price;
  return { ok: true, id };
}

// A server goes into the rack under the point (px, py).
export function checkAddServer(state: GameState, room: Room, px: number, py: number, kind: ServerKind): Refusal | null {
  if (px < 0 || py < 0 || px >= room.w || py >= room.h) return "outside";
  const at = objectAt(room, px, py);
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
