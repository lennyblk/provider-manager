import { expect, test } from "vitest";
import { placeRack } from "../../src/sim/actions";
import { gameOver } from "../../src/sim/outcome";
import { deserialize, serialize } from "../../src/sim/save";
import { createGameState } from "../../src/sim/state";
import { step } from "../../src/sim/step";

test("a saved game loads back identical and keeps simulating the same way", () => {
  const s = createGameState(7);
  placeRack(s, s.site.rooms[0]!, 50, 50);
  s.site.rooms[0]!.racks[0]!.servers.push({ id: 99, kind: "gpu", contractId: null });
  for (let i = 0; i < 300; i++) step(s);
  const back = deserialize(serialize(s))!;
  expect(back.site.rooms[0]!.temp).toBeInstanceOf(Float32Array);
  expect(back.site.rooms[0]!.scratch).toHaveLength(back.site.rooms[0]!.temp.length);
  expect(back.offers).toEqual(s.offers);
  for (let i = 0; i < 300; i++) (step(s), step(back));
  expect(serialize(back)).toBe(serialize(s));
});

test("a file that is not a save is rejected", () => {
  const good = JSON.parse(serialize(createGameState()));
  const broken = [
    "", "nope", "null", "{}", JSON.stringify({ ...good, version: 99 }),
    JSON.stringify({ ...good, game: "other" }),
    JSON.stringify({ ...good, state: { ...good.state, cash: "a lot" } }),
    JSON.stringify({ ...good, state: { ...good.state, site: { capKw: 1, rooms: [] } } }),
    JSON.stringify({ ...good, state: { ...good.state, site: { capKw: 1, rooms: [{ ...good.state.site.rooms[0], temp: [1] }] } } }),
  ];
  for (const text of broken) expect(deserialize(text), text.slice(0, 80)).toBeNull();
});

test("the game is lost on bankruptcy or on reputation zero", () => {
  const s = createGameState();
  expect(gameOver(s)).toBeNull();
  s.cash = 0;
  expect(gameOver(s)).toBeNull();
  s.cash = -0.01;
  expect(gameOver(s)).toBe("cash");
  s.cash = 10;
  s.reputation = 0;
  expect(gameOver(s)).toBe("reputation");
});
