import type { Room } from "../sim/state";

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export const TILE = 40;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 3;
const MARGIN = 40;

// Fits the room plus the network entry drawn one tile outside the left wall.
export function fitCamera(viewW: number, viewH: number, room: Room): Camera {
  const cols = room.w + 1;
  const zoom = clampZoom(Math.min((viewW - 2 * MARGIN) / (cols * TILE), (viewH - 2 * MARGIN) / (room.h * TILE)));
  const contentW = cols * TILE * zoom;
  const contentH = room.h * TILE * zoom;
  return {
    x: (viewW - contentW) / 2 + TILE * zoom,
    y: (viewH - contentH) / 2,
    zoom,
  };
}

// Keeps at least two tiles of the room on screen on each axis, so the player
// can never drag it out of sight.
export function clampCamera(cam: Camera, viewW: number, viewH: number, room: Room): Camera {
  const ts = TILE * cam.zoom;
  const keep = 2 * ts;
  const x = Math.min(viewW - keep, Math.max(keep - room.w * ts, cam.x));
  const y = Math.min(viewH - keep, Math.max(keep - room.h * ts, cam.y));
  return x === cam.x && y === cam.y ? cam : { x, y, zoom: cam.zoom };
}

export function toScreen(cam: Camera, tx: number, ty: number): [number, number] {
  return [cam.x + tx * TILE * cam.zoom, cam.y + ty * TILE * cam.zoom];
}

export function toTile(cam: Camera, sx: number, sy: number): [number, number] {
  return [Math.floor((sx - cam.x) / (TILE * cam.zoom)), Math.floor((sy - cam.y) / (TILE * cam.zoom))];
}

export function zoomAt(cam: Camera, sx: number, sy: number, factor: number): Camera {
  const zoom = clampZoom(cam.zoom * factor);
  const r = zoom / cam.zoom;
  return { x: sx - (sx - cam.x) * r, y: sy - (sy - cam.y) * r, zoom };
}

export function pan(cam: Camera, dx: number, dy: number): Camera {
  return { x: cam.x + dx, y: cam.y + dy, zoom: cam.zoom };
}

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}
