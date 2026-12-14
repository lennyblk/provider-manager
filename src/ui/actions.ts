import { CONFIG } from "../data/config";
import { SERVERS } from "../data/equipment";
import { FAULTS } from "../data/faults";
import { fmtEur, t } from "../i18n";
import type { Clim, Server } from "../sim/state";

export interface Action {
  id: "reboot" | "replace" | "move" | "remove" | "repair" | "cancel";
  label: string;
  disabled?: boolean;
}

export interface ActionSet {
  title: string; // what they apply to
  list: Action[];
}

// What can be ordered on the selected server or clim, shown beside the tools.
export function actionsFor(server: Server | null, clim: Clim | null, carrying: boolean): Action[] {
  if (server) {
    if (carrying) return [{ id: "cancel", label: t("action.moving") }];
    const busy = !!server.fault && server.fault.until !== null;
    const list: Action[] = [{ id: "reboot", label: t("action.reboot"), disabled: busy || server.fault?.kind === "part" }];
    if (server.fault?.kind === "part" && !busy) list.push({ id: "replace", label: `${t("action.replace")} · ${fmtEur(FAULTS.partPrice[server.kind])}` });
    list.push({ id: "move", label: t("action.move"), disabled: !!server.fault });
    list.push({ id: "remove", label: `${t("card.remove")} +${fmtEur(SERVERS[server.kind].price * CONFIG.refundRatio)}` });
    return list;
  }
  if (clim?.fault && clim.fault.until === null) return [{ id: "repair", label: `${t("action.repair")} · ${fmtEur(FAULTS.climPrice)}` }];
  return [];
}
