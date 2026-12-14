import { expect, test } from "vitest";
import { placeRack } from "../../src/sim/actions";
import { createGameState } from "../../src/sim/state";
import { enterStep, needsButton, STEPS, tickTour } from "../../src/ui/tutorial-steps";

const rackStep = STEPS.indexOf("rack");

test("an action step moves on by itself once the player has done it", () => {
  const s = createGameState();
  const tour = enterStep(rackStep, s)!;
  expect(needsButton(tour)).toBe(false);
  expect(tickTour(tour, s)).toBe(tour);
  placeRack(s, s.site.rooms[0]!, 50, 50);
  expect(tickTour(tour, s)!.step).toBe(rackStep + 1);
});

test("a step already done, or only to read, waits for the button", () => {
  const s = createGameState();
  placeRack(s, s.site.rooms[0]!, 50, 50);
  const tour = enterStep(rackStep, s)!;
  expect(needsButton(tour)).toBe(true);
  expect(tickTour(tour, s)).toBe(tour);
  expect(needsButton(enterStep(0, s)!)).toBe(true);
});

test("the tour ends after its last step", () => {
  expect(enterStep(STEPS.length, createGameState())).toBeNull();
});
