import { expect, test } from "vitest";
import { advanceClock } from "../src/loop";
import { CONFIG } from "../src/data/config";

test("one real second at ×1 is four game minutes", () => {
  let acc = 0;
  let steps = 0;
  for (let i = 0; i < 60; i++) {
    const r = advanceClock(acc, 1 / 60, 1);
    acc = r.acc;
    steps += r.steps;
  }
  // float accumulation may leave the 4th minute a hair short, carried in acc
  expect(steps + acc).toBeCloseTo(4, 6);
  expect(steps).toBeGreaterThanOrEqual(3);
});

test("fractional minutes carry over to the next frame", () => {
  const r = advanceClock(0, 0.05, 16);
  expect(r.steps).toBe(3);
  expect(r.acc).toBeCloseTo(0.2, 10);
});

test("a long frame (tab hidden for 30 s) does not replay the backlog", () => {
  const r = advanceClock(0, 30, 16);
  expect(r.steps).toBe(6);
  expect(r.steps).toBeLessThanOrEqual(CONFIG.maxStepsPerFrame);
});

test("pause advances nothing and keeps the remainder", () => {
  expect(advanceClock(0.5, 1, 0)).toEqual({ steps: 0, acc: 0.5 });
});

test("steps per frame never exceed the cap and the excess is dropped", () => {
  const r = advanceClock(1000, 0.1, 16);
  expect(r.steps).toBe(CONFIG.maxStepsPerFrame);
  expect(r.acc).toBeLessThanOrEqual(1);
});
