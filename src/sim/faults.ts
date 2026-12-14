import { CONTRACTS } from "../data/contracts";
import { RACK, SERVERS } from "../data/equipment";
import { FAULTS } from "../data/faults";
import { isTidy, random } from "./contracts";
import { pushLog } from "./log";
import { rackU } from "./power";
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
            if (server.fault.kind === "freeze" || server.fault.kind === "part") pushLog(state, "server-fixed", rack.no);
            delete server.fault;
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

// What the player orders on a server: a reboot for a hang, a paid part for a
// dead one. Rebooting a healthy server just takes it down for a while.
export function repairServer(state: GameState, rack: Rack, serverId: number): Refusal | null {
  const server = rack.servers.find((s) => s.id === serverId);
  if (!server || (server.fault && server.fault.until !== null)) return null;
  const kind = server.fault?.kind ?? "reboot";
  const price = kind === "part" ? FAULTS.partPrice[server.kind] : 0;
  if (price > state.cash) return "cash";
  state.cash -= price;
  const contract = state.contracts.find((c) => c.id === server.contractId);
  const speed = contract && contract.count > 1 && isTidy(state, contract) ? FAULTS.tidyRepairFactor : 1;
  const minutes = (kind === "part" ? FAULTS.replaceMinutes : FAULTS.rebootMinutes) * speed;
  server.fault = { kind, since: server.fault?.since ?? state.minute, until: state.minute + minutes };
  return null;
}

// Moves a healthy server to another rack. Under contract it is off meanwhile.
export function moveServer(state: GameState, from: Rack, serverId: number, to: Rack): Refusal | null {
  const i = from.servers.findIndex((s) => s.id === serverId);
  const server = from.servers[i];
  if (!server || from === to) return null;
  if (server.fault) return "occupied";
  if (rackU(to) + SERVERS[server.kind].u > RACK.u) return "rack-full";
  from.servers.splice(i, 1);
  to.servers.push(server);
  if (server.contractId !== null) server.fault = { kind: "move", since: state.minute, until: state.minute + FAULTS.moveMinutes };
  return null;
}

export function repairClim(state: GameState, clim: Clim): Refusal | null {
  if (!clim.fault || clim.fault.until !== null) return null;
  if (FAULTS.climPrice > state.cash) return "cash";
  state.cash -= FAULTS.climPrice;
  clim.fault.until = state.minute + FAULTS.climRepairMinutes;
  return null;
}
