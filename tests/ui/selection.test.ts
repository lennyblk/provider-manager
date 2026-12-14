import { expect, test } from "vitest";
import { CONFIG } from "../../src/data/config";
import { addServer, demolishAt, placeClim, placeRack } from "../../src/sim/actions";
import { createGameState } from "../../src/sim/state";
import { resolveSelection, roomSummary } from "../../src/ui/selection";

test("a selection that no longer exists resolves to nothing", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  const r = placeRack(s, room, 2, 2);
  if (!r.ok) throw new Error("setup");
  expect(resolveSelection(room, r.id)?.kind).toBe("rack");
  demolishAt(s, room, 2, 2);
  expect(resolveSelection(room, r.id)).toBeNull();
  expect(resolveSelection(room, null)).toBeNull();

  const c = placeClim(s, room, 5, 5);
  if (!c.ok) throw new Error("setup");
  expect(resolveSelection(room, c.id)?.kind).toBe("clim");
});

test("the room summary counts equipment, power and cooling", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  placeRack(s, room, 2, 2);
  for (const k of ["web", "web", "gpu"] as const) addServer(s, room, 2, 2, k);
  placeClim(s, room, 9, 2);
  room.clims[0]!.removedKw = 3.5;
  const sum = roomSummary(s, room);
  expect(sum.racks).toBe(1);
  expect(sum.servers).toEqual({ web: 2, storage: 0, gpu: 1 });
  expect(sum.clims).toBe(1);
  expect(sum.coolingKw).toBeCloseTo(3.5);
  expect(sum.coolingCapKw).toBe(20);
  expect(sum.usedKw).toBeCloseTo(8.9);
  expect(sum.capKw).toBe(48);
  expect(sum.elecPerHour).toBeCloseTo(8.9 * CONFIG.kwhPrice);
});
