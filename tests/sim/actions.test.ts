import { expect, test } from "vitest";
import {
  addServer,
  buyGridUpgrade,
  demolishAt,
  fixtureAt,
  movablesIn,
  movableAt,
  moveGroup,
  moveItem,
  objectAt,
  placeClim,
  placeRack,
  removeServer,
} from "../../src/sim/actions";
import { createGameState, type GameState } from "../../src/sim/state";
import type { ServerKind } from "../../src/data/equipment";

function game(cash = 25000): GameState {
  const s = createGameState();
  s.cash = cash;
  return s;
}

function fill(s: GameState, x: number, y: number, kinds: ServerKind[]): void {
  const room = s.site.rooms[0]!;
  for (const k of kinds) expect(addServer(s, room, x, y, k).ok).toBe(true);
}

const times = (n: number, k: ServerKind): ServerKind[] => Array<ServerKind>(n).fill(k);

test("a rack is placed once on a free spot and paid for once", () => {
  const s = game();
  const room = s.site.rooms[0]!;
  expect(placeRack(s, room, 3, 4).ok).toBe(true);
  expect(s.cash).toBe(25000 - 800);
  expect(objectAt(room, 3, 4)?.kind).toBe("rack");
  expect(placeRack(s, room, 3, 4)).toEqual({ ok: false, reason: "occupied" });
  expect(s.cash).toBe(25000 - 800);
  expect(room.racks).toHaveLength(1);
});

test("spots outside the room, or not on a dot, are refused", () => {
  const s = game();
  const room = s.site.rooms[0]!;
  // a footprint that would cross a wall is outside too
  for (const [x, y] of [[-1, 0], [room.w - 2, 0], [10, room.h - 2], [0.5, 10]] as const) {
    expect(placeRack(s, room, x, y)).toEqual({ ok: false, reason: "outside" });
    expect(placeClim(s, room, x, y)).toEqual({ ok: false, reason: "outside" });
  }
  expect(s.cash).toBe(25000);
});

test("a clim costs 4000 and cannot overlap a rack", () => {
  const s = game();
  const room = s.site.rooms[0]!;
  expect(placeClim(s, room, 5, 5).ok).toBe(true);
  expect(s.cash).toBe(21000);
  expect(objectAt(room, 5, 5)?.kind).toBe("clim");
  placeRack(s, room, 6, 6);
  expect(placeClim(s, room, 6, 6)).toEqual({ ok: false, reason: "occupied" });
  expect(placeRack(s, room, 5, 5)).toEqual({ ok: false, reason: "occupied" });
});

test("servers need a rack with enough free U", () => {
  const s = game(1e6);
  s.site.capKw = 1000; // only U matters here
  const room = s.site.rooms[0]!;
  expect(addServer(s, room, 1, 1, "web")).toEqual({ ok: false, reason: "no-rack" });

  placeRack(s, room, 1, 1); // 4U then a 4U gpu: exactly 8
  fill(s, 1, 1, ["gpu"]);
  expect(addServer(s, room, 1, 1, "gpu").ok).toBe(true);

  placeRack(s, room, 10, 1); // 6U: a gpu does not fit
  fill(s, 10, 1, ["storage", "storage", "storage"]);
  expect(addServer(s, room, 10, 1, "gpu")).toEqual({ ok: false, reason: "rack-full" });

  placeRack(s, room, 20, 1); // 7U: a 1U web fits, then nothing does
  fill(s, 20, 1, ["storage", ...times(5, "web")]);
  expect(addServer(s, room, 20, 1, "web").ok).toBe(true);
  expect(addServer(s, room, 20, 1, "web")).toEqual({ ok: false, reason: "rack-full" });
});

test("a new server has no contract, a fresh id and goes on top of the stack", () => {
  const s = game();
  const room = s.site.rooms[0]!;
  placeRack(s, room, 1, 1);
  const a = addServer(s, room, 1, 1, "web");
  const b = addServer(s, room, 1, 1, "storage");
  expect(a.ok && b.ok).toBe(true);
  const rack = room.racks[0]!;
  expect(rack.servers.map((x) => x.kind)).toEqual(["web", "storage"]);
  expect(rack.servers[1]!.contractId).toBeNull();
  if (a.ok && b.ok) expect(b.id).not.toBe(a.id);
  expect(s.cash).toBe(25000 - 800 - 1200 - 1900);
});

test("power cap: an exact fit is allowed, one kW more is not", () => {
  const s = game(1e6);
  const room = s.site.rooms[0]!;
  for (let i = 0; i < 6; i++) { placeRack(s, room, 10 * i, 1); fill(s, 10 * i, 1, ["gpu", "gpu"]); } // 38.4 kW
  placeRack(s, room, 60, 1);
  fill(s, 60, 1, ["gpu", ...times(4, "web")]); // 3.2 + 1.4 = 43 kW total
  expect(placeClim(s, room, 30, 30).ok).toBe(true); // 48 on a 48 cap
  expect(placeClim(s, room, 40, 30)).toEqual({ ok: false, reason: "power" });
  placeRack(s, room, 70, 1);
  expect(addServer(s, room, 70, 1, "web")).toEqual({ ok: false, reason: "power" });
});

test("cash: spending exactly the balance is allowed, a euro short is not", () => {
  const s = game(800);
  const room = s.site.rooms[0]!;
  expect(placeRack(s, room, 1, 1).ok).toBe(true);
  expect(s.cash).toBe(0);
  const t = game(799);
  expect(placeRack(t, t.site.rooms[0]!, 1, 1)).toEqual({ ok: false, reason: "cash" });
  expect(t.cash).toBe(799);
});

test("the grid upgrade adds 24 kW for 6000", () => {
  const s = game();
  expect(buyGridUpgrade(s).ok).toBe(true);
  expect(s.site.capKw).toBe(72);
  expect(s.cash).toBe(19000);
  const t = game(5999);
  expect(buyGridUpgrade(t)).toEqual({ ok: false, reason: "cash" });
  expect(t.site.capKw).toBe(48);
});

test("demolishing a rack refunds half of the rack and its servers", () => {
  const s = game();
  const room = s.site.rooms[0]!;
  placeRack(s, room, 4, 4);
  fill(s, 4, 4, ["web", "web"]);
  const before = s.cash;
  expect(demolishAt(s, room, 4, 4)).toBe(true);
  expect(s.cash).toBe(before + (800 + 2 * 1200) * 0.5);
  expect(objectAt(room, 4, 4)).toBeNull();
  expect(demolishAt(s, room, 4, 4)).toBe(false);
  expect(s.cash).toBe(before + 1600);
});

test("demolishing a clim refunds half of it", () => {
  const s = game();
  const room = s.site.rooms[0]!;
  placeClim(s, room, 7, 7);
  expect(demolishAt(s, room, 7, 7)).toBe(true);
  expect(s.cash).toBe(25000 - 4000 + 2000);
  expect(room.clims).toHaveLength(0);
});

test("removing one server refunds half and keeps the others in order", () => {
  const s = game();
  const room = s.site.rooms[0]!;
  placeRack(s, room, 1, 1);
  fill(s, 1, 1, ["web", "storage", "web"]);
  const rack = room.racks[0]!;
  const [a, b, c] = rack.servers.map((x) => x.id);
  const before = s.cash;
  expect(removeServer(s, rack, b!)).toBe(true);
  expect(s.cash).toBe(before + 950);
  expect(rack.servers.map((x) => x.id)).toEqual([a, c]);
  expect(removeServer(s, rack, b!)).toBe(false);
  expect(s.cash).toBe(before + 950);
});

test("footprints may touch but not overlap, and nothing goes on the network box", () => {
  const s = game(1e6);
  const room = s.site.rooms[0]!;
  expect(placeRack(s, room, 20, 10).ok).toBe(true); // 20..26 × 10..21
  expect(placeRack(s, room, 26, 10).ok).toBe(true); // touches on the right
  expect(placeRack(s, room, 25, 15)).toEqual({ ok: false, reason: "occupied" });
  expect(placeClim(s, room, 20, 21).ok).toBe(true); // touches below
  expect(placeClim(s, room, room.net.x + 1, room.net.y + 1)).toEqual({ ok: false, reason: "occupied" });
  expect(objectAt(room, 22.5, 15.2)?.kind).toBe("rack");
  expect(objectAt(room, 19.9, 15)).toBeNull();
});

test("racks are numbered in order and numbers are not reused", () => {
  const s = game(1e6);
  const room = s.site.rooms[0]!;
  placeRack(s, room, 10, 10);
  placeRack(s, room, 20, 10);
  expect(room.racks.map((r) => r.no)).toEqual([1, 2]);
  demolishAt(s, room, 21, 11);
  placeRack(s, room, 30, 10);
  expect(room.racks.map((r) => r.no)).toEqual([1, 3]);
});

test("the network box and the power cabinet stand inside the room, apart", () => {
  const room = game().site.rooms[0]!;
  for (const f of [room.net, room.power]) {
    expect(f.x).toBeGreaterThanOrEqual(0);
    expect(f.y + f.h).toBeLessThanOrEqual(room.h);
  }
  expect(fixtureAt(room, room.power.x + 1, room.power.y + 1)).toBe("power");
  expect(fixtureAt(room, room.net.x + 1, room.net.y + 1)).toBe("net");
  expect(fixtureAt(room, 100, 100)).toBeNull();
});

test("nothing can be built on the power cabinet", () => {
  const s = game(1e6);
  const room = s.site.rooms[0]!;
  expect(placeClim(s, room, room.power.x + 1, room.power.y + 1)).toEqual({ ok: false, reason: "occupied" });
});

test("the network box and the power cabinet can be moved to a free spot, for free", () => {
  const s = game(1e6);
  const room = s.site.rooms[0]!;
  placeRack(s, room, 50, 50); // 50..56 × 50..61
  expect(moveItem(room, { kind: "fixture", which: "net" }, 100, 20)).toBeNull();
  expect(room.net).toMatchObject({ x: 100, y: 20 });
  expect(moveItem(room, { kind: "fixture", which: "net" }, 52, 52)).toBe("occupied");
  expect(moveItem(room, { kind: "fixture", which: "net" }, room.w - 1, 0)).toBe("outside");
  expect(moveItem(room, { kind: "fixture", which: "power" }, room.net.x + 1, room.net.y + 1)).toBe("occupied");
  expect(moveItem(room, { kind: "fixture", which: "power" }, room.power.x + 1, room.power.y)).toBeNull(); // may overlap where it stood
  expect(room.net).toMatchObject({ x: 100, y: 20 });
  expect(s.cash).toBe(1e6 - 800);
});

test("placed racks and clims can be moved, servers and all, for free", () => {
  const s = game(1e6);
  const room = s.site.rooms[0]!;
  placeRack(s, room, 50, 50);
  addServer(s, room, 51, 51, "gpu");
  placeClim(s, room, 60, 50);
  const cash = s.cash;
  const rack = movableAt(room, 52, 55)!;
  expect(rack).toEqual({ kind: "rack", id: room.racks[0]!.id });
  expect(moveItem(room, rack, 51, 50)).toBeNull(); // may overlap where it stood
  expect(room.racks[0]).toMatchObject({ x: 51, y: 50 });
  expect(room.racks[0]!.servers).toHaveLength(1);
  expect(moveItem(room, rack, 58, 50)).toBe("occupied"); // onto the clim
  const clim = movableAt(room, 61, 51)!;
  expect(clim.kind).toBe("clim");
  expect(moveItem(room, clim, 100, 100)).toBeNull();
  expect(room.clims[0]).toMatchObject({ x: 100, y: 100 });
  expect(movableAt(room, room.net.x + 1, room.net.y + 1)).toEqual({ kind: "fixture", which: "net" });
  expect(movableAt(room, 150, 10)).toBeNull();
  expect(s.cash).toBe(cash);
});

test("a zone picks every item it touches", () => {
  const s = game(1e6);
  const room = s.site.rooms[0]!;
  placeRack(s, room, 50, 50); // 50..56 × 50..61
  placeRack(s, room, 56, 50);
  placeClim(s, room, 70, 50);
  const picked = movablesIn(room, { x: 55, y: 40, w: 3, h: 15 });
  expect(picked.map((m) => m.kind)).toEqual(["rack", "rack"]);
  expect(movablesIn(room, { x: 0, y: 0, w: 5, h: 5 })).toEqual([]);
});

test("a group moves together by the same offset, or not at all", () => {
  const s = game(1e6);
  const room = s.site.rooms[0]!;
  placeRack(s, room, 50, 50);
  placeRack(s, room, 56, 50); // touching neighbours
  placeRack(s, room, 80, 50);
  const group = movablesIn(room, { x: 50, y: 50, w: 12, h: 1 });
  expect(group).toHaveLength(2);
  expect(moveGroup(room, group, 4, 0)).toBeNull(); // they may slide over each other's old spots
  expect(room.racks.slice(0, 2).map((r) => r.x)).toEqual([54, 60]);
  expect(moveGroup(room, group, 16, 0)).toBe("occupied"); // the second would land on the third rack
  expect(room.racks.slice(0, 2).map((r) => r.x)).toEqual([54, 60]);
  expect(moveGroup(room, group, -100, 0)).toBe("outside");
});

test("the first rack brings a small offer, so a game without the tutorial can start", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  expect(s.offers).toHaveLength(0);
  placeRack(s, room, 3, 4);
  expect(s.offers).toMatchObject([{ kind: "web", count: 2 }]);
  s.offers = [];
  placeRack(s, room, 20, 4); // only the first one
  expect(s.offers).toHaveLength(0);
});
