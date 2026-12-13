import { CONFIG } from "../data/config";
import { CLIM } from "../data/equipment";
import { rackKw } from "./power";
import type { Clim, Rack, Room } from "./state";

const H = CONFIG.heat;

export function tileTemp(room: Room, x: number, y: number): number {
  return room.temp[y * room.w + x]!;
}

export function isThrottled(room: Room, rack: Rack): boolean {
  return tileTemp(room, rack.x, rack.y) > H.throttleC;
}

export function airTemp(room: Room): number {
  let sum = 0;
  for (const v of room.temp) sum += v;
  return sum / room.temp.length;
}

// One game minute of heat: diffusion and leak to ambient, racks inject their
// power, then each clim pulls heat from tiles in range, nearer tiles harder,
// never more than its capacity. Writes into room.scratch, then copies back.
export function stepHeat(room: Room): void {
  const { w, h, temp: T, scratch: N } = room;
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
      N[i] = t + H.diff * (sum / n - t) - H.leak * (t - H.ambient);
    }
  }
  for (const r of room.racks) N[r.y * w + r.x]! += rackKw(r) * H.src;
  for (const c of room.clims) cool(room, c);
  T.set(N);
}

function cool(room: Room, c: Clim): void {
  const { w, h, scratch: N } = room;
  const reach = Math.floor(CLIM.range);
  const x0 = Math.max(0, c.x - reach), x1 = Math.min(w - 1, c.x + reach);
  const y0 = Math.max(0, c.y - reach), y1 = Math.min(h - 1, c.y + reach);
  let total = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) total += want(N, w, c, x, y);
  }
  if (total <= 0) {
    c.removedKw = 0;
    return;
  }
  const k = Math.min(1, (CLIM.coolKw * H.src) / total);
  c.removedKw = (total * k) / H.src;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) N[y * w + x]! -= want(N, w, c, x, y) * k;
  }
}

function want(N: Float32Array, w: number, c: Clim, x: number, y: number): number {
  const d = Math.hypot(x - c.x, y - c.y);
  if (d > CLIM.range) return 0;
  const weight = 1 - d / (CLIM.range + 1);
  return Math.max(0, (N[y * w + x]! - H.climTarget) * H.pull * weight);
}
