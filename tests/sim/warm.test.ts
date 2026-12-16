import { expect, test } from "vitest";
import { CONFIG } from "../../src/data/config";
import { placeRack } from "../../src/sim/actions";
import { isThrottled, isWarm } from "../../src/sim/heat";
import { createGameState } from "../../src/sim/state";
import { step } from "../../src/sim/step";

test("a rack warns before it throttles", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  placeRack(s, room, 20, 20);
  const rack = room.racks[0]!;
  const at = (temp: number) => {
    room.temp.fill(temp);
    return [isWarm(room, rack), isThrottled(room, rack)];
  };
  expect(at(CONFIG.heat.warnC - 1)).toEqual([false, false]);
  expect(at(CONFIG.heat.warnC + 1)).toEqual([true, false]);
  expect(at(CONFIG.heat.throttleC + 1)).toEqual([true, true]);
});

test("the log says once that a rack is getting warm", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  placeRack(s, room, 20, 20);
  room.temp.fill(CONFIG.heat.warnC + 2);
  step(s);
  step(s);
  expect(s.log.filter((e) => e.code === "rack-warm").length).toBe(1);
});

test("the room airs out within the hour once a heat wave is over", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  room.temp.fill(38);
  s.event = { kind: "heatwave", startsAt: s.minute - 200, endsAt: s.minute + 1, contractId: null };
  for (let i = 0; i < 61; i++) step(s);
  expect(s.event).toBeUndefined();
  expect(Math.max(...room.temp)).toBeLessThan(CONFIG.heat.warnC);
});
