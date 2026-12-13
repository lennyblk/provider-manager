import { CONFIG } from "../data/config";
import type { GameState, LogCode } from "./state";

export function pushLog(state: GameState, code: LogCode, ref = 0): void {
  state.log.push({ minute: state.minute, code, ref });
  if (state.log.length > CONFIG.logMax) state.log.splice(0, state.log.length - CONFIG.logMax);
}
