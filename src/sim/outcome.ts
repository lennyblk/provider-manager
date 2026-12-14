import { CONFIG } from "../data/config";
import type { GameState } from "./state";

// Why the game is lost, or null while it goes on.
export function gameOver(state: GameState): "cash" | "reputation" | null {
  if (state.cash < 0) return "cash";
  if (state.reputation <= CONFIG.lostReputation) return "reputation";
  return null;
}
