import { climRect, rackRect } from "../sim/geometry";
import type { GameState, Rack, Room } from "../sim/state";
import { buildDirect, buildNetwork, pathLength, pathPoint, type CableNet, type Pt } from "./cables";
import { DOT, toScreen, type Camera } from "./camera";
import { SERVER_COLOR } from "./equipment";
import { PALETTE as P } from "./palette";

// Every rack has its own network cable from the network box; power cables are
// chained from the cabinet to every rack and clim. Both are laid automatically.
export interface Links {
  net: CableNet; // routes indexed like room.racks
  power: CableNet;
}

export function buildLinks(room: Room): Links {
  return {
    net: buildDirect(room.net, room.racks.map(rackRect)),
    power: buildNetwork(room.power, [...room.racks.map(rackRect), ...room.clims.map(climRect)]),
  };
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
  ctx.strokeStyle = P.line2;
  ctx.lineWidth = Math.max(1.5, 2.5 * cam.zoom);
  for (const s of links.net.segments) stroke(ctx, cam, s, 0);
  ctx.globalAlpha = 1;
}

// Requests: dots running from the network box to the servers that answer them.
// Purely visual; the money is counted by the simulation.
interface Packet {
  path: Pt[];
  len: number;
  d: number;
  color: string;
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
    for (const p of this.packets) p.d += DOTS_PER_SECOND * pace * dt;
    this.packets = this.packets.filter((p) => p.d < p.len);
    this.dropped = Math.max(0, this.dropped - dt);

    const rackIndex = new Map<Rack, number>(room.racks.map((r, i) => [r, i]));
    const chance = PER_SERVER_PER_SECOND * speed * dt;
    for (const rack of room.racks) {
      const route = links.net.routes[rackIndex.get(rack)!];
      if (!route) continue;
      for (const s of rack.servers) {
        if (s.contractId === null || this.packets.length >= MAX_PACKETS) continue;
        if (Math.random() < chance) {
          this.packets.push({ path: route, len: pathLength(route), d: 0, color: rack.hot ? P.alert : SERVER_COLOR[s.kind] });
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
