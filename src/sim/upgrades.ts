import { UPGRADES } from "../data/upgrades";
import { repairClim, repairServer } from "./faults";
import type { GameState, Mail, Refusal } from "./state";

export function buyMonitoring(state: GameState): Refusal | null {
  if (state.monitoring) return null;
  if (state.cash < UPGRADES.monitoringPrice) return "cash";
  state.cash -= UPGRADES.monitoringPrice;
  state.monitoring = true;
  return null;
}

export function buySpare(state: GameState): Refusal | null {
  if (state.cash < UPGRADES.sparePrice) return "cash";
  state.cash -= UPGRADES.sparePrice;
  state.spares += 1;
  return null;
}

export function toggleTech(state: GameState): void {
  state.tech = !state.tech;
  state.techBusyUntil = state.minute;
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

// The hired technician: costs by the hour, fixes one thing at a time, the
// oldest breakdown first, once it has been waiting a while.
export function stepTech(state: GameState): void {
  if (!state.tech) return;
  state.cash -= UPGRADES.tech.perHour / 60;
  if (state.minute < state.techBusyUntil) return;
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
  for (const job of jobs.sort((a, b) => a.since - b.since)) {
    if (state.minute < job.since + UPGRADES.tech.delayMinutes) return;
    const until = job.start(); // null: cannot pay the part, try the next one
    if (until !== null) {
      state.techBusyUntil = until;
      return;
    }
  }
}
