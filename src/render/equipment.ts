import { CLIM, RACK, SERVERS, type ServerKind } from "../data/equipment";
import type { Refusal } from "../sim/actions";
import { isThrottled } from "../sim/heat";
import type { Clim, Rack, Room } from "../sim/state";
import type { Tool } from "../ui/tool";
import { TILE, toScreen, type Camera } from "./camera";
import { PALETTE as P } from "./palette";

const SERVER_COLOR: Record<ServerKind, string> = { web: P.txt, storage: P.dim, gpu: P.cold };

// Each server as a slice of the rack's height (0 = bottom, 1 = top), sized by its U.
export function serverBands(rack: Rack): { kind: ServerKind; from: number; to: number }[] {
  let u = 0;
  return rack.servers.map((s) => {
    const from = u / RACK.u;
    u += SERVERS[s.kind].u;
    return { kind: s.kind, from, to: u / RACK.u };
  });
}

function drawRack(ctx: CanvasRenderingContext2D, room: Room, rack: Rack, cam: Camera): void {
  const ts = TILE * cam.zoom;
  const [sx, sy] = toScreen(cam, rack.x, rack.y);
  const x = sx + ts * 0.2, w = ts * 0.6;
  const y = sy + ts * 0.08, h = ts * 0.84;
  ctx.fillStyle = P.bg;
  ctx.fillRect(x, y, w, h);
  const inner = h - 4;
  for (const b of serverBands(rack)) {
    const top = y + 2 + inner * (1 - b.to);
    const height = Math.max(1, inner * (b.to - b.from) - (ts > 30 ? 1 : 0));
    ctx.fillStyle = SERVER_COLOR[b.kind];
    ctx.fillRect(x + 2, top, w - 4, height);
  }
  ctx.strokeStyle = isThrottled(room, rack) ? P.alert : P.line2;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
}

function climCenter(c: Clim, cam: Camera): [number, number] {
  const [sx, sy] = toScreen(cam, c.x, c.y);
  const ts = TILE * cam.zoom;
  return [sx + ts / 2, sy + ts / 2];
}

function drawClim(ctx: CanvasRenderingContext2D, c: Clim, cam: Camera): void {
  const ts = TILE * cam.zoom;
  const [sx, sy] = toScreen(cam, c.x, c.y);
  const [cx, cy] = climCenter(c, cam);
  ctx.fillStyle = P.bg;
  ctx.fillRect(sx + ts * 0.12, sy + ts * 0.12, ts * 0.76, ts * 0.76);
  ctx.strokeStyle = P.cold;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(sx + ts * 0.12, sy + ts * 0.12, ts * 0.76, ts * 0.76);
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, ts * 0.06);
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * ts * 0.22, cy + Math.sin(a) * ts * 0.22);
  }
  ctx.stroke();
}

function drawRange(ctx: CanvasRenderingContext2D, cx: number, cy: number, cam: Camera): void {
  ctx.strokeStyle = P.cold;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, CLIM.range * TILE * cam.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function outline(ctx: CanvasRenderingContext2D, cam: Camera, x: number, y: number, color: string): void {
  const ts = TILE * cam.zoom;
  const [sx, sy] = toScreen(cam, x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 1, sy + 1, ts - 2, ts - 2);
}

// hoverId: equipment under the pointer, whose clim range is shown like the selection's.
export function drawEquipment(
  ctx: CanvasRenderingContext2D,
  room: Room,
  cam: Camera,
  selectedId: number | null,
  hoverId: number | null = null,
): void {
  for (const r of room.racks) drawRack(ctx, room, r, cam);
  for (const c of room.clims) drawClim(ctx, c, cam);
  for (const c of room.clims) {
    if (c.id === selectedId || c.id === hoverId) drawRange(ctx, ...climCenter(c, cam), cam);
  }
  const sel = room.racks.find((r) => r.id === selectedId) ?? room.clims.find((c) => c.id === selectedId);
  if (sel) outline(ctx, cam, sel.x, sel.y, P.hi);
}

// Where the current build tool would place, cold when allowed, alert when refused.
export function drawGhost(
  ctx: CanvasRenderingContext2D,
  room: Room,
  cam: Camera,
  tool: Tool,
  x: number,
  y: number,
  refusal: Refusal | null,
): void {
  if (tool.kind !== "build" || refusal === "outside") return;
  if (x < 0 || y < 0 || x >= room.w || y >= room.h) return;
  outline(ctx, cam, x, y, refusal === null ? P.cold : P.alert);
  if (tool.item === "clim") {
    const ts = TILE * cam.zoom;
    const [sx, sy] = toScreen(cam, x, y);
    drawRange(ctx, sx + ts / 2, sy + ts / 2, cam);
  }
}
