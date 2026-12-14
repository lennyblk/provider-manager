import { contractStatus } from "../sim/contracts";
import type { GameState } from "../sim/state";

export const STEPS = ["goal", "rack", "server", "clim", "power", "sign", "serve", "tools", "end"] as const;
export type Step = (typeof STEPS)[number];

const room = (s: GameState) => s.site.rooms[0]!;
// Steps the player completes by playing; the others are only read.
const DONE: Partial<Record<Step, (s: GameState) => boolean>> = {
  rack: (s) => room(s).racks.length > 0,
  server: (s) => room(s).racks.some((r) => r.servers.length > 0),
  clim: (s) => room(s).clims.length > 0,
  sign: (s) => s.contracts.length > 0,
  serve: (s) => s.contracts.some((c) => contractStatus(s, c).assigned >= c.count),
};

export interface Tour {
  step: number; // index in STEPS
  already: boolean; // was done before the step was shown
}

export function enterStep(step: number, state: GameState): Tour | null {
  const name = STEPS[step];
  return name ? { step, already: DONE[name]?.(state) ?? false } : null;
}

export function needsButton(tour: Tour): boolean {
  return tour.already || !DONE[STEPS[tour.step]!];
}

export function tickTour(tour: Tour, state: GameState): Tour | null {
  if (needsButton(tour) || !DONE[STEPS[tour.step]!]!(state)) return tour;
  return enterStep(tour.step + 1, state);
}
