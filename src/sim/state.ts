import { CONFIG } from "../data/config";
import type { ServerKind } from "../data/equipment";
import type { Rect } from "./geometry";

// Why an action was refused, in the order the checks run.
export type Refusal = "outside" | "occupied" | "cash" | "power" | "no-rack" | "rack-full";

export interface Server {
  id: number;
  kind: ServerKind;
  contractId: number | null;
}

// x, y: top-left corner on the floor, in dots.
export interface Rack {
  id: number;
  no: number; // number shown to the player: rack 1, 2, ...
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
  w: number; // floor size in dots
  h: number;
  cw: number; // heat grid size in cells
  ch: number;
  net: Rect; // network box: requests come in here
  power: Rect; // power cabinet: the grid connection comes in here
  temp: Float32Array; // per heat cell
  scratch: Float32Array;
  racks: Rack[];
  clims: Clim[];
  nextRackNo: number;
}

export type LogCode = Refusal | "rack-hot" | "rack-ok";

export interface LogEntry {
  minute: number;
  code: LogCode;
  ref: number; // number of the object concerned as the player sees it (rack no), 0 if none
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
  const { w, h } = CONFIG.room;
  const cw = Math.ceil(w / CONFIG.heatCell);
  const ch = Math.ceil(h / CONFIG.heatCell);
  const net = CONFIG.network;
  return {
    id,
    w,
    h,
    cw,
    ch,
    net: { x: 0, y: Math.floor((h - net.h) / 2), w: net.w, h: net.h },
    power: { x: 0, y: Math.floor((h - net.h) / 2) - CONFIG.power.h - 2, w: CONFIG.power.w, h: CONFIG.power.h },
    temp: new Float32Array(cw * ch).fill(CONFIG.heat.start),
    scratch: new Float32Array(cw * ch),
    racks: [],
    clims: [],
    nextRackNo: 1,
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
