import { CONFIG } from "../data/config";
import { SERVERS } from "../data/equipment";
import { NET } from "../data/network";
import { FAULTS } from "../data/faults";
import { UPGRADES } from "../data/upgrades";
import { fmtEur, t } from "../i18n";
import type { Clim, GameState, Rack, Server } from "../sim/state";
import { soldServers } from "../sim/upgrades";

export interface Action {
  id: "reboot" | "replace" | "move" | "remove" | "repair" | "cancel" | "watchdog" | "firewall";
  label: string;
  disabled?: boolean;
}

export interface ActionSet {
  title: string; // what they apply to
  list: Action[];
}

// The rack's own investment, offered with the rack or any of its servers (a
// full rack has no bare spot to click).
function watchdog(state: GameState, rack: Rack | null): Action[] {
  if (!rack || rack.watchdog) return [];
  const u = UPGRADES.watchdog;
  const sold = soldServers(state);
  const why = !state.monitoring ? t("upg.needsMonitoring") : sold < u.unlock ? t("upg.locked", { n: u.unlock, have: sold }) : null;
  return [{ id: "watchdog", label: why ? `${t("upg.watchdog")} : ${why}` : `${t("upg.watchdog")} · ${fmtEur(u.price)}`, disabled: !!why }];
}

function firewall(rack: Rack | null): Action[] {
  if (!rack || rack.firewall) return [];
  return [{ id: "firewall", label: `${t("action.firewall")} · ${fmtEur(NET.firewallPrice)}` }];
}

// What can be ordered on the selected server or clim, shown beside the tools.
export function actionsFor(state: GameState, rack: Rack | null, server: Server | null, clim: Clim | null, carrying: boolean): Action[] {
  if (server) {
    if (carrying) return [{ id: "cancel", label: t("action.moving") }];
    const busy = !!server.fault && server.fault.until !== null;
    const list: Action[] = [{ id: "reboot", label: t("action.reboot"), disabled: busy || server.fault?.kind === "part" }];
    if (server.fault?.kind === "part" && !busy) list.push({ id: "replace", label: `${t("action.replace")} · ${fmtEur(FAULTS.partPrice[server.kind])}` });
    list.push({ id: "move", label: t("action.move"), disabled: !!server.fault });
    list.push({ id: "remove", label: `${t("card.remove")} +${fmtEur(SERVERS[server.kind].price * CONFIG.refundRatio)}` });
    return [...list, ...watchdog(state, rack), ...firewall(rack)];
  }
  if (rack) return [...watchdog(state, rack), ...firewall(rack)];
  if (clim?.fault && clim.fault.until === null) return [{ id: "repair", label: `${t("action.repair")} · ${fmtEur(FAULTS.climPrice)}` }];
  return [];
}
