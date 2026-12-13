import { CONFIG } from "../data/config";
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
  for (let i = 0; i < room.temp.length; i++) {
    const temp = room.temp[i]!;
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

  drawNetwork(ctx, room, cam);
}

// The network box on the left wall: requests come in from here.
function drawNetwork(ctx: CanvasRenderingContext2D, room: Room, cam: Camera): void {
  const ds = DOT * cam.zoom;
  const n = room.net;
  const [sx, sy] = toScreen(cam, n.x, n.y);
  const pad = ds * 0.4;
  const x = sx + pad, y = sy + pad, w = n.w * ds - 2 * pad, h = n.h * ds - 2 * pad;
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

  const size = Math.round(11 * Math.min(1.4, cam.zoom));
  if (size >= 7) {
    ctx.fillStyle = P.dim;
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t("room.entry"), cx, y + h * 0.82);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
}
