import { CLIM, RACK } from "../data/equipment";
import { NET } from "../data/network";
import type { Clim, Rack, Switch } from "./state";

// An axis-aligned area of the floor, in dots.
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const rackRect = (r: Rack): Rect => ({ x: r.x, y: r.y, w: RACK.w, h: RACK.h });
export const switchRect = (s: Switch): Rect => ({ x: s.x, y: s.y, w: NET.switch.w, h: NET.switch.h });
export const climRect = (c: Clim): Rect => ({ x: c.x, y: c.y, w: CLIM.w, h: CLIM.h });

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function contains(r: Rect, px: number, py: number): boolean {
  return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
}

// Top-left dot that centres a footprint on the pointer, snapped to the dots.
export function snapOrigin(px: number, py: number, w: number, h: number): [number, number] {
  return [Math.round(px - w / 2), Math.round(py - h / 2)];
}
