import { CONFIG } from "../data/config";
import type { ServerKind } from "../data/equipment";

// Why an action was refused, in the order the checks run.
export type Refusal = "outside" | "occupied" | "cash" | "power" | "no-rack" | "rack-full";

export interface Server {
  id: number;
  kind: ServerKind;
  contractId: number | null;
}

export interface Rack {
  id: number;
  x: number;
  y: number;
  servers: Server[];
  hot: boolean; // last known throttled state, to log only changes
}

export interface Clim {
  id: number;
  x: number;
  y: number;
  removedKw: number; // heat removed during the last step, in kW
}

export interface Room {
  id: number;
  w: number;
  h: number;
  entry: { x: number; y: number };
  temp: Float32Array;
  scratch: Float32Array;
  racks: Rack[];
  clims: Clim[];
}

export type LogCode = Refusal | "rack-hot" | "rack-ok";

export interface LogEntry {
  minute: number;
  code: LogCode;
  ref: number; // id of the object concerned, 0 if none
}

export interface Site {
  capKw: number;
  rooms: Room[];
}

export interface GameState {
  minute: number;
  cash: number;
  reputation: number;
  site: Site;
  nextId: number;
  log: LogEntry[];
}

export function createRoom(id: number): Room {
  const { w, h } = CONFIG.grid;
  return {
    id,
    w,
    h,
    entry: { x: 0, y: Math.floor(h / 2) },
    temp: new Float32Array(w * h).fill(CONFIG.heat.start),
    scratch: new Float32Array(w * h),
    racks: [],
    clims: [],
  };
}

export function createGameState(): GameState {
  return {
    minute: CONFIG.startMinute,
    cash: CONFIG.startCash,
    reputation: CONFIG.startReputation,
    site: { capKw: CONFIG.startCapKw, rooms: [createRoom(1)] },
    nextId: 2,
    log: [],
  };
}
