import { expect, test } from "vitest";
import { addServer, placeClim, placeRack } from "../../src/sim/actions";
import { pushLog } from "../../src/sim/log";
import { createGameState } from "../../src/sim/state";
import { step } from "../../src/sim/step";

test("the log keeps only the last logMax entries", () => {
  const s = createGameState();
  for (let i = 0; i < 150; i++) pushLog(s, "cash", i);
  expect(s.log).toHaveLength(100);
  expect(s.log[0]!.ref).toBe(50);
  expect(s.log[99]!.ref).toBe(149);
});

test("an entry records the game minute, the code and the ref (0 by default)", () => {
  const s = createGameState();
  pushLog(s, "occupied");
  expect(s.log).toEqual([{ minute: s.minute, code: "occupied", ref: 0 }]);
});

test("a rack crossing 35 °C is logged once, and once again when it cools down", () => {
  const s = createGameState();
  s.cash = 1e6;
  const room = s.site.rooms[0]!;
  const r = placeRack(s, room, 10, 6);
  for (let i = 0; i < 3; i++) addServer(s, room, 10, 6, "gpu");
  const hot = () => s.log.filter((e) => e.code === "rack-hot");
  for (let i = 0; i < 600 && hot().length === 0; i++) step(s);
  expect(hot()).toHaveLength(1);
  expect(r.ok && hot()[0]!.ref === r.id).toBe(true);
  expect(room.racks[0]!.hot).toBe(true);

  for (let i = 0; i < 1000; i++) step(s);
  expect(hot()).toHaveLength(1);

  placeClim(s, room, 9, 6);
  placeClim(s, room, 11, 6);
  for (let i = 0; i < 2000; i++) step(s);
  expect(s.log.filter((e) => e.code === "rack-ok")).toHaveLength(1);
  expect(room.racks[0]!.hot).toBe(false);
});
