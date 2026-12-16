import { NET } from "../data/network";
import { UPGRADES } from "../data/upgrades";
import { repairClim, repairServer } from "./faults";
import { replyMail } from "./mails";
import type { GameState, Mail, Rack, Refusal } from "./state";

export function soldServers(state: GameState): number {
  let n = 0;
  for (const room of state.site.rooms) for (const rack of room.racks) for (const s of rack.servers) if (s.contractId !== null) n++;
  return n;
}

function pay(state: GameState, item: { price: number; unlock: number }): Refusal | null {
  if (soldServers(state) < item.unlock) return "locked";
  if (state.cash < item.price) return "cash";
  state.cash -= item.price;
  return null;
}

export function buyMonitoring(state: GameState): Refusal | null {
  if (state.monitoring) return null;
  const refused = pay(state, UPGRADES.monitoring);
  if (!refused) state.monitoring = true;
  return refused;
}

export function buyWatchdog(state: GameState, rack: Rack): Refusal | null {
  if (rack.watchdog) return null;
  if (!state.monitoring) return "locked";
  const refused = pay(state, UPGRADES.watchdog);
  if (!refused) rack.watchdog = true;
  return refused;
}

export function buyAutoSupport(state: GameState): Refusal | null {
  if (state.autoSupport) return null;
  if (!state.monitoring) return "locked";
  const refused = pay(state, UPGRADES.autoSupport);
  if (!refused) state.autoSupport = true;
  return refused;
}

export function buyFirewall(state: GameState, rack: Rack): Refusal | null {
  if (rack.firewall) return null;
  if (state.cash < NET.firewallPrice) return "cash";
  state.cash -= NET.firewallPrice;
  rack.firewall = true;
  return null;
}

export function buyUps(state: GameState): Refusal | null {
  const refused = pay(state, UPGRADES.ups);
  if (!refused) state.ups += 1;
  return refused;
}

export function buyAntiDdos(state: GameState): Refusal | null {
  if (state.antiDdos) return null;
  const refused = pay(state, UPGRADES.antiDdos);
  if (!refused) state.antiDdos = true;
  return refused;
}

export function hireTech(state: GameState): Refusal | null {
  const refused = pay(state, UPGRADES.tech);
  if (!refused) {
    state.techs += 1;
    state.techBusy.push(state.minute);
  }
  return refused;
}

export function fireTech(state: GameState): void {
  if (state.techs === 0) return;
  state.techs -= 1;
  state.techBusy.pop();
}

// What the automation costs per hour.
export function upkeepPerHour(state: GameState): number {
  const dogs = state.site.rooms.reduce((n, room) => n + room.racks.filter((r) => r.watchdog).length, 0);
  return (
    (state.monitoring ? UPGRADES.monitoring.perHour : 0) +
    (state.autoSupport ? UPGRADES.autoSupport.perHour : 0) +
    (state.antiDdos ? UPGRADES.antiDdos.perHour : 0) +
    state.ups * UPGRADES.ups.perHour +
    dogs * UPGRADES.watchdog.perHour +
    state.techs * UPGRADES.tech.perHour
  );
}

export function buySpare(state: GameState): Refusal | null {
  if (state.cash < UPGRADES.sparePrice) return "cash";
  state.cash -= UPGRADES.sparePrice;
  state.spares += 1;
  return null;
}

// What monitoring says about a mail: the racks where it sees the trouble, an
// empty list when all looks fine, null without monitoring.
export function probe(state: GameState, mail: Mail): number[] | null {
  if (!state.monitoring) return null;
  const racks = new Set<number>();
  for (const room of state.site.rooms) {
    for (const rack of room.racks) {
      for (const s of rack.servers) {
        if (s.contractId !== mail.contractId) continue;
        const bad = mail.topic === "slow" ? rack.hot : s.fault?.kind === "freeze" || s.fault?.kind === "part";
        if (bad) racks.add(rack.no);
      }
    }
  }
  return [...racks].sort((a, b) => a - b);
}

function watchdogs(state: GameState): void {
  for (const room of state.site.rooms) {
    for (const rack of room.racks) {
      if (!rack.watchdog) continue;
      for (const server of rack.servers) {
        if (server.fault?.kind === "freeze" && server.fault.until === null) repairServer(state, rack, server.id);
      }
    }
  }
}

// Each technician fixes one thing at a time, the oldest breakdown first, once
// it has been waiting a while.
function technicians(state: GameState): void {
  const jobs: { since: number; start: () => number | null }[] = [];
  for (const room of state.site.rooms) {
    for (const rack of room.racks) {
      for (const server of rack.servers) {
        const f = server.fault;
        if (!f || f.until !== null) continue;
        jobs.push({ since: f.since, start: () => (repairServer(state, rack, server.id) ? null : server.fault!.until) });
      }
    }
    for (const clim of room.clims) {
      const f = clim.fault;
      if (!f || f.until !== null) continue;
      jobs.push({ since: f.since, start: () => (repairClim(state, clim) ? null : clim.fault!.until) });
    }
  }
  jobs.sort((a, b) => a.since - b.since);
  for (let i = 0; i < state.techs; i++) {
    if (state.minute < state.techBusy[i]!) continue;
    while (jobs.length > 0 && state.minute >= jobs[0]!.since + UPGRADES.tech.delayMinutes) {
      const until = jobs.shift()!.start(); // null: cannot pay the part, try the next one
      if (until === null) continue;
      state.techBusy[i] = until;
      break;
    }
  }
}

// Monitoring tells real trouble from a false alarm, so the answers are right.
function autoSupport(state: GameState): void {
  for (const m of [...state.mails]) {
    if (!m.handled && state.minute >= m.sentAt + UPGRADES.autoSupport.delayMinutes) replyMail(state, m.id, m.real ? "ack" : "deny");
  }
}

export function stepUpgrades(state: GameState): void {
  state.cash -= upkeepPerHour(state) / 60;
  watchdogs(state);
  technicians(state);
  if (state.autoSupport) autoSupport(state);
}
