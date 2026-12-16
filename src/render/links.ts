import { NET } from "../data/network";
import { climRect, rackRect, switchRect, type Rect } from "../sim/geometry";
import { floodGbps } from "../sim/events";
import { linkOf, uplinkGbps } from "../sim/network";
import type { GameState, Rack, Room } from "../sim/state";
import { buildDirect, buildNetwork, pathLength, pathPoint, type CableNet, type Pt } from "./cables";
import { DOT, toScreen, type Camera } from "./camera";
import { SERVER_COLOR } from "./equipment";
import { PALETTE as P } from "./palette";

// Every rack has its own network cable, from the network box or from its switch
// (itself cabled to the box); power cables are chained from the cabinet to every
// rack and clim.
export interface Links {
  cables: { path: Pt[]; slow: boolean }[]; // network cables to draw
  routes: (Pt[] | null)[]; // indexed like room.racks: from the box to the rack, null when unplugged
  power: CableNet;
}

export function buildLinks(state: GameState, room: Room): Links {
  const cables: Links["cables"] = [];
  const uplinks = new Map<number, Pt[]>();
  room.switches.forEach((sw, i) => {
    const path = buildDirect(room.net, [switchRect(sw)], [i]).routes[0]!;
    uplinks.set(sw.id, path);
    cables.push({ path, slow: uplinkGbps(state, room, sw.id) > NET.uplink });
  });
  const routes = room.racks.map((rack, i) => {
    const link = linkOf(rack);
    if (link === null) return null;
    const sw = room.switches.find((s) => s.id === link);
    const path = buildDirect(sw ? switchRect(sw) : room.net, [rackRect(rack)], [i]).routes[0]!;
    cables.push({ path, slow: !!rack.slow });
    return sw ? [...uplinks.get(sw.id)!, ...path] : path;
  });
  return { cables, routes, power: buildNetwork(room.power, [...room.racks.map(rackRect), ...room.clims.map(climRect)]) };
}

// The cable being laid, from the held end to the pointer.
export function drawCableHint(ctx: CanvasRenderingContext2D, cam: Camera, from: Rect, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = P.cold;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  stroke(ctx, cam, [[from.x + from.w / 2, from.y + from.h / 2], [x, y]], 0);
  ctx.restore();
}

function stroke(ctx: CanvasRenderingContext2D, cam: Camera, path: Pt[], shift: number): void {
  ctx.beginPath();
  path.forEach(([x, y], i) => {
    const [sx, sy] = toScreen(cam, x + shift, y + shift);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.stroke();
}

// Drawn under the equipment, so cables seem to run below the cards.
export function drawLinks(ctx: CanvasRenderingContext2D, cam: Camera, links: Links): void {
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1, 1.5 * cam.zoom);
  ctx.strokeStyle = P.heat;
  ctx.globalAlpha = 0.35;
  for (const s of links.power.segments) stroke(ctx, cam, s, 0.6); // power runs beside the network
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = Math.max(1.5, 2.5 * cam.zoom);
  for (const c of links.cables) {
    ctx.strokeStyle = c.slow ? P.alert : P.line2;
    stroke(ctx, cam, c.path, 0);
  }
  ctx.globalAlpha = 1;
}

// Requests: dots running from the network box to the servers that answer them.
// Purely visual; the money is counted by the simulation.
interface Packet {
  path: Pt[];
  len: number;
  d: number;
  color: string;
  pace: number; // below 1 on a saturated cable
}

const PER_SERVER_PER_SECOND = 0.5; // packets per contracted server, per real second at ×1
const DOTS_PER_SECOND = 30;
const MAX_PACKETS = 600;

export class Requests {
  private packets: Packet[] = [];
  private dropped = 0; // seconds left of the "requests lost" pulse at the network box

  update(dt: number, speed: number, state: GameState, room: Room, links: Links): void {
    if (speed === 0) return;
    const pace = Math.sqrt(speed);
    for (const p of this.packets) p.d += DOTS_PER_SECOND * p.pace * pace * dt;
    this.packets = this.packets.filter((p) => p.d < p.len);
    this.dropped = Math.max(0, this.dropped - dt);

    const rackIndex = new Map<Rack, number>(room.racks.map((r, i) => [r, i]));
    const chance = PER_SERVER_PER_SECOND * speed * dt;
    for (const rack of room.racks) {
      const route = links.routes[rackIndex.get(rack)!];
      if (!route) continue;
      // an attack: a torrent of red dots down the cable
      const flood = floodGbps(state, rack);
      if (flood > 0 && this.packets.length < MAX_PACKETS && Math.random() < flood * 0.6 * speed * dt) {
        this.packets.push({ path: route, len: pathLength(route), d: 0, color: P.alert, pace: 1.5 });
      }
      for (const s of rack.servers) {
        if (s.contractId === null || this.packets.length >= MAX_PACKETS) continue;
        if (Math.random() < chance) {
          this.packets.push({ path: route, len: pathLength(route), d: 0, color: rack.hot ? P.alert : SERVER_COLOR[s.kind], pace: rack.slow ? 0.35 : 1 });
        }
      }
    }
    // requests for servers a late contract is still missing get nowhere
    for (const c of state.contracts) {
      if (!c.late) continue;
      if (Math.random() < chance * c.count) this.dropped = 0.6;
    }
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera, room: Room): void {
    const r = Math.max(1.5, 0.3 * DOT * cam.zoom);
    for (const p of this.packets) {
      const [x, y] = pathPoint(p.path, p.d);
      const [sx, sy] = toScreen(cam, x, y);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.dropped > 0) {
      const n = room.net;
      const [cx, cy] = toScreen(cam, n.x + n.w / 2, n.y + n.h / 2);
      ctx.strokeStyle = P.alert;
      ctx.globalAlpha = this.dropped / 0.6;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, (n.h / 2 + 1 + (0.6 - this.dropped) * 3) * DOT * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
