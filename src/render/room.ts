import { CONFIG } from "../data/config";
import { GRID_UPGRADE } from "../data/equipment";
import { EVENTS } from "../data/events";
import type { Rect } from "../sim/geometry";
import { t } from "../i18n";
import type { Room } from "../sim/state";
import { DOT, toScreen, type Camera } from "./camera";
import { FONT, PALETTE as P } from "./palette";
import { roundRect } from "./shapes";

// Heat is painted on a tiny canvas, one pixel per heat cell, then stretched
// with smoothing over the floor: soft blobs instead of squares.
let heatCanvas: HTMLCanvasElement | null = null;
let heatImage: ImageData | null = null;

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const HEAT = hexRgb(P.heat);
const ALERT = hexRgb(P.alert);

function paintHeat(room: Room): HTMLCanvasElement {
  if (!heatCanvas || heatCanvas.width !== room.cw || heatCanvas.height !== room.ch) {
    heatCanvas = document.createElement("canvas");
    heatCanvas.width = room.cw;
    heatCanvas.height = room.ch;
    heatImage = heatCanvas.getContext("2d")!.createImageData(room.cw, room.ch);
  }
  const from = CONFIG.display.heatFromC;
  const throttle = CONFIG.heat.throttleC;
  const d = heatImage!.data;
  // A heat wave warms the whole room, and the air takes long to cool down after
  // it: only what stands out from the room's coldest spot is painted, so the
  // floor does not stay yellow. Throttling itself still follows the real heat.
  let coldest = Infinity;
  for (const v of room.temp) if (v < coldest) coldest = v;
  const offset = Math.min(EVENTS.heatwave.ambient, Math.max(0, coldest - CONFIG.heat.ambient));
  for (let i = 0; i < room.temp.length; i++) {
    const temp = room.temp[i]! - offset;
    const hot = temp > throttle;
    const [r, g, b] = hot ? ALERT : HEAT;
    const a = temp <= from ? 0 : hot ? 0.35 : Math.min(0.45, ((temp - from) / (throttle - from)) * 0.45);
    d[i * 4] = r;
    d[i * 4 + 1] = g;
    d[i * 4 + 2] = b;
    d[i * 4 + 3] = Math.round(a * 255);
  }
  heatCanvas.getContext("2d")!.putImageData(heatImage!, 0, 0);
  return heatCanvas;
}

export function drawRoom(ctx: CanvasRenderingContext2D, room: Room, cam: Camera): void {
  const ds = DOT * cam.zoom;
  const [x0, y0] = toScreen(cam, 0, 0);
  const w = room.w * ds;
  const h = room.h * ds;
  const radius = 12 * cam.zoom;

  roundRect(ctx, x0, y0, w, h, radius);
  ctx.fillStyle = P.floor;
  ctx.fill();

  // heat, under the dots
  ctx.save();
  roundRect(ctx, x0, y0, w, h, radius);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  const cell = CONFIG.heatCell * ds;
  ctx.drawImage(paintHeat(room), x0, y0, room.cw * cell, room.ch * cell);
  ctx.restore();

  // dots, only those on screen, thinned out when zoomed far out so they do not turn into noise
  const every = ds < 4 ? 4 : ds < 7 ? 2 : 1;
  const size = Math.max(1.2, Math.min(2.4, ds * 0.1));
  const { width: vw, height: vh } = ctx.canvas.getBoundingClientRect();
  const fromX = Math.max(every, Math.ceil(-x0 / ds / every) * every);
  const fromY = Math.max(every, Math.ceil(-y0 / ds / every) * every);
  const toX = Math.min(room.w - 1, Math.floor((vw - x0) / ds));
  const toY = Math.min(room.h - 1, Math.floor((vh - y0) / ds));
  ctx.fillStyle = P.floorDot;
  for (let y = fromY; y <= toY; y += every) {
    for (let x = fromX; x <= toX; x += every) {
      ctx.fillRect(x0 + x * ds - size / 2, y0 + y * ds - size / 2, size, size);
    }
  }

  roundRect(ctx, x0, y0, w, h, radius);
  ctx.strokeStyle = P.line2;
  ctx.lineWidth = 1;
  ctx.stroke();

}

// The network box and the power cabinet. capKw / usedKw feed the cabinet;
// flash (1 → 0) lights it up just after a grid upgrade.
export function drawFixtures(ctx: CanvasRenderingContext2D, room: Room, cam: Camera, capKw: number, usedKw: number, flash = 0): void {
  drawNetwork(ctx, room, cam);
  drawPower(ctx, room, cam, capKw, usedKw, flash);
}

// The network box on the left wall: requests come in from here.
function fixtureBox(cam: Camera, r: Rect): [number, number, number, number] {
  const ds = DOT * cam.zoom;
  const [sx, sy] = toScreen(cam, r.x, r.y);
  const pad = ds * 0.4;
  return [sx + pad, sy + pad, r.w * ds - 2 * pad, r.h * ds - 2 * pad];
}

function label(ctx: CanvasRenderingContext2D, cam: Camera, text: string, cx: number, cy: number): void {
  const size = Math.round(11 * Math.min(1.4, cam.zoom));
  if (size < 7) return;
  ctx.fillStyle = P.dim;
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

// Where a fixture being dragged would land: cold when allowed, alert when refused.
export function drawFixtureGhost(ctx: CanvasRenderingContext2D, cam: Camera, r: Rect, ok: boolean): void {
  const [x, y, w, h] = fixtureBox(cam, r);
  roundRect(ctx, x, y, w, h, 8 * cam.zoom);
  ctx.strokeStyle = ok ? P.cold : P.alert;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawNetwork(ctx: CanvasRenderingContext2D, room: Room, cam: Camera): void {
  const ds = DOT * cam.zoom;
  const [x, y, w, h] = fixtureBox(cam, room.net);
  roundRect(ctx, x, y, w, h, 8 * cam.zoom);
  ctx.fillStyle = P.panel;
  ctx.fill();
  ctx.strokeStyle = P.dim;
  ctx.lineWidth = 1;
  ctx.stroke();

  // three linked nodes
  const cx = x + w / 2;
  const top = y + h * 0.3;
  const r = Math.max(2, ds * 0.22);
  const spread = w * 0.26;
  const nodes: [number, number][] = [[cx, top], [cx - spread, top + h * 0.28], [cx + spread, top + h * 0.28]];
  ctx.strokeStyle = P.txt;
  ctx.lineWidth = Math.max(1, cam.zoom * 1.5);
  ctx.beginPath();
  ctx.moveTo(...nodes[1]!);
  ctx.lineTo(...nodes[0]!);
  ctx.lineTo(...nodes[2]!);
  ctx.stroke();
  for (const [px, py] of nodes) {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = P.panel;
    ctx.fill();
    ctx.stroke();
  }

  label(ctx, cam, t("room.entry"), cx, y + h * 0.82);
}

// The power cabinet: one module per 24 kW of grid connection, each filling up
// with the power drawn. A new connection shows up as one more module.
function drawPower(ctx: CanvasRenderingContext2D, room: Room, cam: Camera, capKw: number, usedKw: number, flash: number): void {
  const ds = DOT * cam.zoom;
  const [x, y, w, h] = fixtureBox(cam, room.power);
  roundRect(ctx, x, y, w, h, 8 * cam.zoom);
  ctx.fillStyle = P.panel;
  ctx.fill();
  ctx.strokeStyle = flash > 0 ? P.heat : P.dim;
  ctx.lineWidth = 1 + flash * 2;
  ctx.stroke();

  // bolt
  const bx = x + w / 2, by = y + ds * 0.9, s = ds * 0.45;
  ctx.fillStyle = P.heat;
  ctx.beginPath();
  ctx.moveTo(bx + s * 0.2, by - s);
  ctx.lineTo(bx - s * 0.5, by + s * 0.15);
  ctx.lineTo(bx - s * 0.05, by + s * 0.15);
  ctx.lineTo(bx - s * 0.2, by + s);
  ctx.lineTo(bx + s * 0.5, by - s * 0.15);
  ctx.lineTo(bx + s * 0.05, by - s * 0.15);
  ctx.closePath();
  ctx.fill();

  const n = Math.max(1, Math.round(capKw / GRID_UPGRADE.addKw));
  const cols = 2;
  const rows = Math.max(2, Math.ceil(n / cols));
  const top = y + ds * 1.8, bottom = y + h - ds * 1.3;
  const gap = Math.max(1, ds * 0.15);
  const mw = (w - ds * 0.6 - gap) / cols;
  const mh = (bottom - top - gap * (rows - 1)) / rows;
  const ratio = capKw > 0 ? usedKw / capKw : 0;
  const fillColor = ratio > CONFIG.display.powerAlertRatio ? P.alert : P.heat;
  let left = usedKw;
  for (let i = 0; i < n; i++) {
    const mx = x + ds * 0.3 + (i % cols) * (mw + gap);
    const my = bottom - mh - Math.floor(i / cols) * (mh + gap); // fills bottom up
    const part = Math.max(0, Math.min(1, left / GRID_UPGRADE.addKw));
    left -= GRID_UPGRADE.addKw;
    roundRect(ctx, mx, my, mw, mh, 2 * cam.zoom);
    ctx.fillStyle = P.bg;
    ctx.fill();
    if (part > 0) {
      ctx.fillStyle = fillColor;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(mx + 1, my + 1, (mw - 2) * part, mh - 2);
      ctx.globalAlpha = 1;
    }
    const isNew = flash > 0 && i === n - 1;
    ctx.strokeStyle = isNew ? P.heat : P.line2;
    ctx.lineWidth = isNew ? 1 + flash * 2 : 1;
    roundRect(ctx, mx, my, mw, mh, 2 * cam.zoom);
    ctx.stroke();
  }

  label(ctx, cam, `${Math.round(capKw)} kW`, x + w / 2, y + h - ds * 0.7);
}

// The zone being dragged with the move tool.
export function drawZone(ctx: CanvasRenderingContext2D, cam: Camera, r: Rect): void {
  const [x, y] = toScreen(cam, r.x, r.y);
  const w = r.w * DOT * cam.zoom, h = r.h * DOT * cam.zoom;
  ctx.fillStyle = P.cold;
  ctx.globalAlpha = 0.08;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = P.cold;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.setLineDash([]);
}

// Top of the floor view while a heat wave lasts.
export function drawHeatwave(ctx: CanvasRenderingContext2D, width: number): void {
  ctx.save();
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const text = t("event.heatwave.banner");
  const w = ctx.measureText(text).width + 28;
  roundRect(ctx, width / 2 - w / 2, 14, w, 28, 8);
  ctx.fillStyle = P.panel;
  ctx.fill();
  ctx.strokeStyle = P.heat;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = P.heat;
  ctx.fillText(text, width / 2, 28.5);
  ctx.restore();
}
