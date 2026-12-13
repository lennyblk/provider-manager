import { CONFIG } from "../data/config";
import type { GameState, LogCode } from "./state";

export function pushLog(state: GameState, code: LogCode, ref = 0, name?: string): void {
  state.log.push(name === undefined ? { minute: state.minute, code, ref } : { minute: state.minute, code, ref, name });
  if (state.log.length > CONFIG.logMax) state.log.splice(0, state.log.length - CONFIG.logMax);
}
