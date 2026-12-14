import { expect, test } from "vitest";
import { CONFIG } from "../../src/data/config";
import { createGameState } from "../../src/sim/state";
import { step } from "../../src/sim/step";

test("one game hour advances the clock and bills electricity", () => {
  const s = createGameState();
  s.site.rooms[0]!.racks.push({
    id: 99, no: 1, x: 10, y: 10,
    servers: [1, 2, 3].map((id) => ({ id, kind: "web" as const, contractId: null })),
    hot: false,
  });
  for (let i = 0; i < 60; i++) step(s);
  expect(s.minute).toBe(540);
  expect(s.cash).toBeCloseTo(CONFIG.startCash - 1.05 * CONFIG.kwhPrice, 4);
});

test("a step heats the room", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  room.racks.push({ id: 99, no: 1, x: 10, y: 10, servers: [{ id: 1, kind: "gpu", contractId: null }], hot: false });
  step(s);
  expect(room.temp[5 * room.cw + 5]).toBeGreaterThan(24);
});
