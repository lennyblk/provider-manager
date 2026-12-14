import { CONTRACTS } from "../data/contracts";
import { FAULTS } from "../data/faults";
import { random } from "./contracts";
import { pushLog } from "./log";
import type { Clim, GameState, Rack, Refusal } from "./state";

// Only what a client relies on can break: servers of a contract past its grace
// period, and clims once there is such a contract. Free spares never do, and a
// new player is left alone while setting up.
export function stepFaults(state: GameState): void {
  const live = new Map(
    state.contracts.filter((c) => state.minute > c.signedAt + CONTRACTS.graceMinutes).map((c) => [c.id, c.client]),
  );
  for (const room of state.site.rooms) {
    for (const rack of room.racks) {
      for (const server of rack.servers) {
        if (server.fault) {
          if (server.fault.until !== null && state.minute >= server.fault.until) {
            delete server.fault;
            pushLog(state, "server-fixed", rack.no);
          }
          continue;
        }
        const client = server.contractId === null ? undefined : live.get(server.contractId);
        if (client === undefined) continue;
        const factor = (rack.hot ? FAULTS.hotFactor : 1) / 60;
        const roll = random(state);
        if (roll >= (FAULTS.freezePerHour + FAULTS.partPerHour) * factor) continue;
        const kind = roll < FAULTS.freezePerHour * factor ? "freeze" : "part";
        server.fault = { kind, since: state.minute, until: null };
        pushLog(state, `server-${kind}`, rack.no, client);
      }
    }
    for (const clim of room.clims) {
      if (clim.fault) {
        if (clim.fault.until !== null && state.minute >= clim.fault.until) {
          delete clim.fault;
          pushLog(state, "clim-fixed");
        }
      } else if (live.size > 0 && random(state) < FAULTS.climPerHour / 60) {
        clim.fault = { kind: "part", since: state.minute, until: null };
        pushLog(state, "clim-fault");
      }
    }
  }
}

// Starts the repair the player asked for: a reboot for a hang, a paid part otherwise.
export function repairServer(state: GameState, rack: Rack, serverId: number): Refusal | null {
  const server = rack.servers.find((s) => s.id === serverId);
  if (!server?.fault || server.fault.until !== null) return null;
  const price = server.fault.kind === "part" ? FAULTS.partPrice[server.kind] : 0;
  if (price > state.cash) return "cash";
  state.cash -= price;
  server.fault.until = state.minute + (server.fault.kind === "part" ? FAULTS.replaceMinutes : FAULTS.rebootMinutes);
  return null;
}

export function repairClim(state: GameState, clim: Clim): Refusal | null {
  if (!clim.fault || clim.fault.until !== null) return null;
  if (FAULTS.climPrice > state.cash) return "cash";
  state.cash -= FAULTS.climPrice;
  clim.fault.until = state.minute + FAULTS.climRepairMinutes;
  return null;
}
