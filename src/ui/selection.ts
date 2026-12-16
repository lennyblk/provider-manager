import { CONFIG } from "../data/config";
import { CLIM, type ServerKind } from "../data/equipment";
import { objectAt, type Placed } from "../sim/actions";
import { usedKw } from "../sim/power";
import type { GameState, Room } from "../sim/state";

// The selected equipment if it still exists, else null (it may have been demolished).
export function resolveSelection(room: Room, id: number | null): Placed | null {
  if (id === null) return null;
  const rack = room.racks.find((r) => r.id === id);
  if (rack) return objectAt(room, rack.x, rack.y);
  const clim = room.clims.find((c) => c.id === id);
  if (clim) return objectAt(room, clim.x, clim.y);
  const sw = room.switches.find((s) => s.id === id);
  return sw ? objectAt(room, sw.x, sw.y) : null;
}

export interface RoomSummary {
  racks: number;
  servers: Record<ServerKind, number>;
  clims: number;
  coolingKw: number;
  coolingCapKw: number;
  usedKw: number;
  capKw: number;
  elecPerHour: number;
}

export function roomSummary(state: GameState, room: Room): RoomSummary {
  const servers: Record<ServerKind, number> = { web: 0, storage: 0, gpu: 0 };
  for (const r of room.racks) for (const s of r.servers) servers[s.kind]++;
  let coolingKw = 0;
  for (const c of room.clims) coolingKw += c.removedKw;
  const used = usedKw(state.site);
  return {
    racks: room.racks.length,
    servers,
    clims: room.clims.length,
    coolingKw,
    coolingCapKw: room.clims.length * CLIM.coolKw,
    usedKw: used,
    capKw: state.site.capKw,
    elecPerHour: used * CONFIG.kwhPrice,
  };
}
