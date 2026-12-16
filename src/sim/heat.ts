import { CONFIG } from "../data/config";
import { CLIM } from "../data/equipment";
import { EVENTS } from "../data/events";
import { climRect, rackRect, type Rect } from "./geometry";
import { rackKw } from "./power";
import type { Clim, Rack, Room } from "./state";

const H = CONFIG.heat;
const C = CONFIG.heatCell;

export function cellTemp(room: Room, cx: number, cy: number): number {
  return room.temp[cy * room.cw + cx]!;
}

// Heat cells under an area of the floor, as an inclusive range.
function cellSpan(room: Room, r: Rect): [number, number, number, number] {
  return [
    Math.max(0, Math.floor(r.x / C)),
    Math.min(room.cw - 1, Math.ceil((r.x + r.w) / C) - 1),
    Math.max(0, Math.floor(r.y / C)),
    Math.min(room.ch - 1, Math.ceil((r.y + r.h) / C) - 1),
  ];
}

// Mean temperature of the cells under an area.
export function areaTemp(room: Room, r: Rect): number {
  const [x0, x1, y0, y1] = cellSpan(room, r);
  let sum = 0;
  let n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { sum += room.temp[y * room.cw + x]!; n++; }
  return n ? sum / n : H.ambient;
}

export const rackTemp = (room: Room, rack: Rack): number => areaTemp(room, rackRect(rack));

export function isWarm(room: Room, rack: Rack): boolean {
  return rackTemp(room, rack) > H.warnC;
}

export function isThrottled(room: Room, rack: Rack): boolean {
  return rackTemp(room, rack) > H.throttleC;
}

export function airTemp(room: Room): number {
  let sum = 0;
  for (const v of room.temp) sum += v;
  return sum / room.temp.length;
}

// One game minute of heat: diffusion and leak to ambient, racks spread their
// power over the cells they stand on, then each clim pulls heat from cells in
// range, nearer cells harder, never more than its capacity.
export function stepHeat(room: Room, heatwave = false, power = true, vented = false): void {
  const ambient = H.ambient + (heatwave ? EVENTS.heatwave.ambient : 0);
  const leak = H.leak * (heatwave ? EVENTS.heatwave.leak : vented ? EVENTS.heatwave.airing.leak : 1);
  const { cw: w, ch: h, temp: T, scratch: N } = room;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let sum = 0;
      let n = 0;
      if (x > 0) { sum += T[i - 1]!; n++; }
      if (x < w - 1) { sum += T[i + 1]!; n++; }
      if (y > 0) { sum += T[i - w]!; n++; }
      if (y < h - 1) { sum += T[i + w]!; n++; }
      const t = T[i]!;
      N[i] = t + H.diff * (sum / n - t) - leak * (t - ambient);
    }
  }
  for (const r of power ? room.racks : []) {
    const [x0, x1, y0, y1] = cellSpan(room, rackRect(r));
    const each = (rackKw(r) * H.src) / ((x1 - x0 + 1) * (y1 - y0 + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) N[y * w + x]! += each;
  }
  for (const c of room.clims) {
    if (c.fault || !power) c.removedKw = 0;
    else cool(room, c);
  }
  T.set(N);
}

function cool(room: Room, c: Clim): void {
  const { cw: w, ch: h, scratch: N } = room;
  const r = climRect(c);
  const cx = (r.x + r.w / 2) / C - 0.5; // centre in cell coordinates
  const cy = (r.y + r.h / 2) / C - 0.5;
  const range = CLIM.range / C;
  const x0 = Math.max(0, Math.ceil(cx - range)), x1 = Math.min(w - 1, Math.floor(cx + range));
  const y0 = Math.max(0, Math.ceil(cy - range)), y1 = Math.min(h - 1, Math.floor(cy + range));
  let total = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) total += want(N, w, cx, cy, range, x, y);
  if (total <= 0) {
    c.removedKw = 0;
    return;
  }
  const k = Math.min(1, (CLIM.coolKw * H.src) / total);
  c.removedKw = (total * k) / H.src;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) N[y * w + x]! -= want(N, w, cx, cy, range, x, y) * k;
}

function want(N: Float32Array, w: number, cx: number, cy: number, range: number, x: number, y: number): number {
  const d = Math.hypot(x - cx, y - cy);
  if (d > range) return 0;
  const weight = 1 - d / (range + 1);
  return Math.max(0, (N[y * w + x]! - H.climTarget) * H.pull * weight);
}
