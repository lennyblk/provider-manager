import { CONFIG } from "../data/config";
import { stepHeat } from "./heat";
import { usedKw } from "./power";
import type { GameState } from "./state";

// Advance the game by one minute.
export function step(state: GameState): void {
  state.minute += 1;
  for (const room of state.site.rooms) stepHeat(room);
  state.cash -= (usedKw(state.site) * CONFIG.kwhPrice) / 60;
}
