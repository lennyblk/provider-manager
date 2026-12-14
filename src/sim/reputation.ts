import type { GameState, RepCause } from "./state";

const MERGE_MINUTES = 6 * 60;
const KEEP = 30;

// Moves reputation and keeps why, so the player can read it. A running cause
// for the same client adds up on one line instead of one per minute.
export function changeRep(state: GameState, delta: number, cause: RepCause, client: string): void {
  if (delta === 0) return;
  state.reputation = Math.max(0, Math.min(100, state.reputation + delta));
  const list = state.repEvents;
  const i = list.findIndex((e) => e.cause === cause && e.client === client && state.minute - e.minute <= MERGE_MINUTES);
  const total = i < 0 ? delta : list.splice(i, 1)[0]!.delta + delta;
  list.push({ minute: state.minute, client, cause, delta: total });
  if (list.length > KEEP) list.splice(0, list.length - KEEP);
}
