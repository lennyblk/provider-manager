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

// Is an area taken? `ignore` lists the items being moved, which may overlap where they stood.
function taken(room: Room, a: Rect, ignore: Movable[] = []): boolean {
  const skip = (kind: Movable["kind"], key: number | Fixture) =>
    ignore.some((m) => m.kind === kind && (m.kind === "fixture" ? m.which : m.id) === key);
  return (
    (!skip("fixture", "net") && overlaps(a, room.net)) ||
    (!skip("fixture", "power") && overlaps(a, room.power)) ||
    room.racks.some((r) => !skip("rack", r.id) && overlaps(a, rackRect(r))) ||
    room.clims.some((c) => !skip("clim", c.id) && overlaps(a, climRect(c)))
  );
}

// Fixtures: what every room has from the start and the player can only move.
export type Fixture = "net" | "power";

export function fixtureAt(room: Room, px: number, py: number): Fixture | null {
  if (contains(room.net, px, py)) return "net";
  if (contains(room.power, px, py)) return "power";
  return null;
}

// Anything on the floor the move tool can pick up.
export type Movable = { kind: "fixture"; which: Fixture } | { kind: "rack"; id: number } | { kind: "clim"; id: number };

export function movableAt(room: Room, px: number, py: number): Movable | null {
  const f = fixtureAt(room, px, py);
  if (f) return { kind: "fixture", which: f };
  const o = objectAt(room, px, py);
  if (!o) return null;
  return o.kind === "rack" ? { kind: "rack", id: o.rack.id } : { kind: "clim", id: o.clim.id };
}

export function movableRect(room: Room, m: Movable): Rect | null {
  if (m.kind === "fixture") return room[m.which];
  if (m.kind === "rack") { const r = room.racks.find((x) => x.id === m.id); return r ? rackRect(r) : null; }
  const c = room.clims.find((x) => x.id === m.id);
  return c ? climRect(c) : null;
}

export function checkMove(room: Room, m: Movable, x: number, y: number): Refusal | null {
  const from = movableRect(room, m);
  if (!from) return "outside";
  const area = { ...from, x, y };
  if (!inside(room, area)) return "outside";
  if (taken(room, area, [m])) return "occupied";
  return null;
}

// Every item touching a zone of the floor: fixtures, then racks, then clims.
export function movablesIn(room: Room, zone: Rect): Movable[] {
  const out: Movable[] = [];
  for (const which of ["net", "power"] as const) if (overlaps(zone, room[which])) out.push({ kind: "fixture", which });
  for (const r of room.racks) if (overlaps(zone, rackRect(r))) out.push({ kind: "rack", id: r.id });
  for (const c of room.clims) if (overlaps(zone, climRect(c))) out.push({ kind: "clim", id: c.id });
  return out;
}

// Can a group shift by (dx, dy) together? Each item may land where any of them stood.
export function checkMoveGroup(room: Room, group: Movable[], dx: number, dy: number): Refusal | null {
  for (const m of group) {
    const from = movableRect(room, m);
    if (!from) return "outside";
    const area = { ...from, x: from.x + dx, y: from.y + dy };
    if (!inside(room, area)) return "outside";
    if (taken(room, area, group)) return "occupied";
  }
  return null;
}

export function moveGroup(room: Room, group: Movable[], dx: number, dy: number): Refusal | null {
  const r = checkMoveGroup(room, group, dx, dy);
  if (r !== null) return r;
  for (const m of group) {
    const from = movableRect(room, m)!;
    place(room, m, from.x + dx, from.y + dy);
  }
  return null;
}

function place(room: Room, m: Movable, x: number, y: number): void {
  if (m.kind === "fixture") room[m.which] = { ...room[m.which], x, y };
  else {
    const it = (m.kind === "rack" ? room.racks : room.clims).find((o) => o.id === m.id)!;
    it.x = x;
    it.y = y;
  }
}

// Moves an item so its top-left dot is (x, y); free of charge.
export function moveItem(room: Room, m: Movable, x: number, y: number): Refusal | null {
  const r = checkMove(room, m, x, y);
  if (r !== null) return r;
  place(room, m, x, y);
  return null;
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
