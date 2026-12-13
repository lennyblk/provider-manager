import { expect, test } from "vitest";
import { createRoom, type Rack, type Room } from "../../src/sim/state";
import { airTemp, isThrottled, stepHeat, tileTemp } from "../../src/sim/heat";
import type { ServerKind } from "../../src/data/equipment";
import { CLIM } from "../../src/data/equipment";
import { CONFIG } from "../../src/data/config";

let id = 1;
function addRack(room: Room, x: number, y: number, kinds: ServerKind[]): Rack {
  const r: Rack = { id: id++, x, y, servers: kinds.map((kind) => ({ id: id++, kind, contractId: null })), hot: false };
  room.racks.push(r);
  return r;
}
const run = (room: Room, n: number) => { for (let i = 0; i < n; i++) stepHeat(room); };

test("an empty room stays at ambient", () => {
  const room = createRoom(1);
  run(room, 1000);
  for (const v of room.temp) expect(v).toBeCloseTo(24, 5);
});

test("a gpu rack without cooling overheats and throttles", () => {
  const room = createRoom(1);
  const r = addRack(room, 10, 6, ["gpu", "gpu"]);
  run(room, 600);
  expect(tileTemp(room, 10, 6)).toBeGreaterThan(35);
  expect(isThrottled(room, r)).toBe(true);
  expect(tileTemp(room, 0, 0)).toBeLessThan(tileTemp(room, 10, 6));
});

test("two clims keep the same rack under the throttle threshold", () => {
  const room = createRoom(1);
  const r = addRack(room, 10, 6, ["gpu", "gpu"]);
  room.clims.push({ id: id++, x: 9, y: 6, removedKw: 0 }, { id: id++, x: 12, y: 6, removedKw: 0 });
  run(room, 1080);
  expect(isThrottled(room, r)).toBe(false);
});

test("a clim never pushes a cool room below its target", () => {
  const room = createRoom(1);
  room.clims.push({ id: id++, x: 10, y: 6, removedKw: 0 });
  run(room, 2000);
  for (const v of room.temp) {
    expect(Number.isNaN(v)).toBe(false);
    expect(v).toBeGreaterThanOrEqual(CONFIG.heat.climTarget);
  }
});

test("a clim removes at most its capacity per step", () => {
  const hot = () => { const r = createRoom(1); r.temp.fill(60); return r; };
  const withClim = hot();
  withClim.clims.push({ id: id++, x: 10, y: 6, removedKw: 0 });
  const without = hot();
  stepHeat(withClim);
  stepHeat(without);
  let removed = 0;
  for (let i = 0; i < without.temp.length; i++) removed += without.temp[i]! - withClim.temp[i]!;
  expect(removed).toBeLessThanOrEqual(CLIM.coolKw * CONFIG.heat.src + 1e-4);
  expect(removed).toBeGreaterThan(0);
});

test("heavy load with cooling settles without oscillating", () => {
  const room = createRoom(1);
  addRack(room, 9, 6, Array<ServerKind>(10).fill("gpu"));
  addRack(room, 10, 6, Array<ServerKind>(10).fill("gpu"));
  room.clims.push({ id: id++, x: 8, y: 6, removedKw: 0 }, { id: id++, x: 11, y: 6, removedKw: 0 }, { id: id++, x: 9, y: 4, removedKw: 0 }, { id: id++, x: 10, y: 8, removedKw: 0 });
  run(room, 9999);
  const before = Math.max(...room.temp);
  stepHeat(room);
  const after = Math.max(...room.temp);
  for (const v of room.temp) {
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBeGreaterThanOrEqual(18);
  }
  expect(Math.abs(after - before)).toBeLessThan(0.01);
});

test("exactly 35 °C is not throttled", () => {
  const room = createRoom(1);
  const r = addRack(room, 3, 3, ["web"]);
  room.temp[3 * room.w + 3] = 35;
  expect(isThrottled(room, r)).toBe(false);
  room.temp[3 * room.w + 3] = 35.01;
  expect(isThrottled(room, r)).toBe(true);
});

test("air temperature is the mean of all tiles", () => {
  const room = createRoom(1);
  room.temp[0] = 24 + 240;
  expect(airTemp(room)).toBeCloseTo(25, 5);
});

test("a clim reports the heat it removed, never more than its capacity", () => {
  const room = createRoom(1);
  room.clims.push({ id: id++, x: 3, y: 3, removedKw: 0 });
  run(room, 10);
  const alone = room.clims[0]!.removedKw;
  expect(alone).toBeGreaterThanOrEqual(0);
  expect(alone).toBeLessThanOrEqual(CLIM.coolKw + 1e-4);

  const busy = createRoom(1);
  addRack(busy, 10, 6, ["gpu", "gpu", "gpu"]);
  busy.clims.push({ id: id++, x: 11, y: 6, removedKw: 0 });
  run(busy, 3000);
  const c = busy.clims[0]!.removedKw;
  expect(c).toBeGreaterThan(0);
  expect(c).toBeLessThanOrEqual(CLIM.coolKw + 1e-4);
});
