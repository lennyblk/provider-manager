import { CONFIG } from "./data/config";

const MAX_DT = 0.1;

// Turns real elapsed time into whole simulation steps (game minutes).
// A long frame (hidden tab, slow machine) is clamped and any backlog beyond
// the per-frame cap is dropped instead of replayed.
export function advanceClock(acc: number, dtSec: number, speed: number): { steps: number; acc: number } {
  let next = acc + Math.min(dtSec, MAX_DT) * speed * CONFIG.minutesPerRealSecond;
  const whole = Math.floor(next);
  const steps = Math.min(whole, CONFIG.maxStepsPerFrame);
  next -= steps;
  if (steps < whole) next = Math.min(next, 1);
  return { steps, acc: next };
}
