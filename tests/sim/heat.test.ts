import { expect, test } from "vitest";
import { createRoom, type Rack, type Room } from "../../src/sim/state";
import { airTemp, cellTemp, isThrottled, rackTemp, stepHeat } from "../../src/sim/heat";
import type { ServerKind } from "../../src/data/equipment";
import { CLIM } from "../../src/data/equipment";
import { CONFIG } from "../../src/data/config";

let id = 1;
function addRack(room: Room, x: number, y: number, kinds: ServerKind[]): Rack {
  const r: Rack = { id: id++, no: id, x, y, servers: kinds.map((kind) => ({ id: id++, kind, contractId: null })), hot: false };
  room.racks.push(r);
  return r;
}
const clim = (room: Room, x: number, y: number) => room.clims.push({ id: id++, x, y, removedKw: 0 });
const run = (room: Room, n: number) => { for (let i = 0; i < n; i++) stepHeat(room); };
// A rack at (40, 20) is 6 × 11 dots; these clim spots sit just right and just left of it.
const RIGHT = [47, 24] as const;
const LEFT = [36, 24] as const;

test("an empty room stays at ambient", () => {
  const room = createRoom(1);
  run(room, 1000);
  for (const v of room.temp) expect(v).toBeCloseTo(24, 5);
});

test("the heat grid covers the floor in cells of heatCell dots", () => {
  const room = createRoom(1);
  expect(room.cw).toBe(Math.ceil(room.w / CONFIG.heatCell));
  expect(room.ch).toBe(Math.ceil(room.h / CONFIG.heatCell));
  expect(room.temp).toHaveLength(room.cw * room.ch);
});

test("a gpu rack without cooling overheats and throttles", () => {
  const room = createRoom(1);
  const r = addRack(room, 40, 20, ["gpu", "gpu"]);
  run(room, 600);
  expect(rackTemp(room, r)).toBeGreaterThan(35);
  expect(isThrottled(room, r)).toBe(true);
  expect(cellTemp(room, 0, 0)).toBeLessThan(rackTemp(room, r));
});

test("one clim next to a gpu rack keeps it under the throttle threshold", () => {
  const room = createRoom(1);
  const r = addRack(room, 40, 20, ["gpu", "gpu"]);
  clim(room, ...RIGHT);
  run(room, 1080);
  expect(isThrottled(room, r)).toBe(false);
});

test("a clim cannot hold more heat than its capacity", () => {
  const room = createRoom(1);
  const r = addRack(room, 40, 20, Array<ServerKind>(7).fill("gpu")); // 22.4 kW > 20 kW
  clim(room, ...RIGHT);
  run(room, 3000);
  expect(isThrottled(room, r)).toBe(true);
});

test("a clim out of range does not cool the rack", () => {
  const near = createRoom(1);
  const far = createRoom(1);
  const a = addRack(near, 40, 20, ["gpu", "gpu"]);
  const b = addRack(far, 40, 20, ["gpu", "gpu"]);
  clim(near, ...RIGHT);
  clim(far, 80, 45);
  run(near, 600);
  run(far, 600);
  expect(rackTemp(far, b)).toBeGreaterThan(35);
  expect(rackTemp(near, a)).toBeLessThan(rackTemp(far, b));
});

test("a clim never pushes a cool room below its target", () => {
  const room = createRoom(1);
  clim(room, 40, 20);
  run(room, 2000);
  for (const v of room.temp) {
    expect(Number.isNaN(v)).toBe(false);
    expect(v).toBeGreaterThanOrEqual(CONFIG.heat.climTarget);
  }
});

test("a clim removes at most its capacity per step", () => {
  const hot = () => { const r = createRoom(1); r.temp.fill(60); return r; };
  const withClim = hot();
  clim(withClim, 40, 20);
  const without = hot();
  stepHeat(withClim);
  stepHeat(without);
  let removed = 0;
  for (let i = 0; i < without.temp.length; i++) removed += without.temp[i]! - withClim.temp[i]!;
  expect(removed).toBeLessThanOrEqual(CLIM.coolKw * CONFIG.heat.src + 1e-3);
  expect(removed).toBeGreaterThan(0);
});

test("heavy load with cooling settles without oscillating", () => {
  const room = createRoom(1);
  addRack(room, 40, 20, Array<ServerKind>(10).fill("gpu"));
  addRack(room, 47, 20, Array<ServerKind>(10).fill("gpu"));
  clim(room, 36, 24); clim(room, 54, 24); clim(room, 45, 16); clim(room, 45, 32);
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
  const r = addRack(room, 40, 20, ["web"]);
  room.temp.fill(35);
  expect(isThrottled(room, r)).toBe(false);
  room.temp.fill(35.01);
  expect(isThrottled(room, r)).toBe(true);
});

test("a rack's temperature is the mean of the cells under it", () => {
  const room = createRoom(1);
  const r = addRack(room, 40, 20, ["web"]); // cells 20..22 × 10..15
  room.temp[10 * room.cw + 20] = 24 + 18;
  expect(rackTemp(room, r)).toBeCloseTo(25, 4);
});

test("air temperature is the mean of all cells", () => {
  const room = createRoom(1);
  room.temp[0] = 24 + room.temp.length;
  expect(airTemp(room)).toBeCloseTo(25, 4);
});

test("a clim reports the heat it removed, never more than its capacity", () => {
  const room = createRoom(1);
  clim(room, 10, 10);
  run(room, 10);
  const alone = room.clims[0]!.removedKw;
  expect(alone).toBeGreaterThanOrEqual(0);
  expect(alone).toBeLessThanOrEqual(CLIM.coolKw + 1e-4);

  const busy = createRoom(1);
  addRack(busy, 40, 20, ["gpu", "gpu", "gpu"]);
  clim(busy, ...RIGHT);
  run(busy, 3000);
  const c = busy.clims[0]!.removedKw;
  expect(c).toBeGreaterThan(0);
  expect(c).toBeLessThanOrEqual(CLIM.coolKw + 1e-4);
});
