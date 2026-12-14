import { CONFIG } from "../data/config";
import { stepContracts } from "./contracts";
import { stepFaults } from "./faults";
import { isThrottled, stepHeat } from "./heat";
import { pushLog } from "./log";
import { stepMails } from "./mails";
import { usedKw } from "./power";
import type { GameState } from "./state";
import { stepUpgrades } from "./upgrades";

// Advance the game by one minute.
export function step(state: GameState): void {
  state.minute += 1;
  for (const room of state.site.rooms) {
    stepHeat(room);
    for (const rack of room.racks) {
      const hot = isThrottled(room, rack);
      if (hot !== rack.hot) {
        rack.hot = hot;
        pushLog(state, hot ? "rack-hot" : "rack-ok", rack.no);
      }
    }
  }
  state.cash -= (usedKw(state.site) * CONFIG.kwhPrice) / 60;
  stepFaults(state);
  stepUpgrades(state);
  stepContracts(state);
  stepMails(state);
}
