import { RACK, SERVERS, type ServerKind } from "../data/equipment";
import { checkPlaceClim, checkPlaceRack } from "../sim/actions";
import { contractStatus } from "../sim/contracts";
import { rackRect, type Rect } from "../sim/geometry";
import { rackU } from "../sim/power";
import type { GameState, Rack } from "../sim/state";
import type { Tool } from "./tool";

export const STEPS = ["goal", "rack", "server", "clim", "temp", "power", "network", "cabling", "offer", "sign", "serve", "place", "latency", "mails", "events", "attack", "invest", "tools", "end"] as const;
export type Step = (typeof STEPS)[number];

const room = (s: GameState) => s.site.rooms[0]!;
// Steps the player completes by playing; the others are only read.
const DONE: Partial<Record<Step, (s: GameState) => boolean>> = {
  rack: (s) => room(s).racks.length > 0,
  server: (s) => room(s).racks.some((r) => r.servers.length > 0),
  clim: (s) => room(s).clims.length > 0,
  sign: (s) => s.contracts.length > 0,
  serve: (s) => s.contracts.some((c) => contractStatus(s, c).assigned >= c.count),
};

export interface Tour {
  step: number; // index in STEPS
  already: boolean; // was done before the step was shown
}

export function enterStep(step: number, state: GameState): Tour | null {
  const name = STEPS[step];
  return name ? { step, already: DONE[name]?.(state) ?? false } : null;
}

export function needsButton(tour: Tour): boolean {
  return tour.already || !DONE[STEPS[tour.step]!];
}

export function tickTour(tour: Tour, state: GameState): Tour | null {
  if (needsButton(tour) || !DONE[STEPS[tour.step]!]!(state)) return tour;
  return enterStep(tour.step + 1, state);
}

export type Accent = "hi" | "web" | "storage" | "gpu" | "cold" | "heat";
// What to point at: an element (the first selector found), or a spot on the floor in dots.
export type Target = ({ dom: string[] } | { rect: Rect }) & { accent: Accent };

type BuildItem = Extract<Tool, { kind: "build" }>["item"];

// First free place for a footprint, tried near a point of the floor.
function freeSpot(x: number, y: number, ok: (x: number, y: number) => boolean): { x: number; y: number } {
  for (const [dx, dy] of [[0, 0], [8, 0], [-16, 0], [0, 16], [0, -16], [16, 0], [8, 16], [-16, 16]] as const) {
    if (ok(x + dx, y + dy)) return { x: x + dx, y: y + dy };
  }
  return { x, y };
}

// Where to click for a step, given what the player has in hand.
export function targetOf(step: Step, state: GameState, tool: Tool): Target | null {
  const r = room(state);
  const holding = (item: BuildItem) => tool.kind === "build" && tool.item === item;
  // first the toolbar button, then where on the floor
  const build = (item: BuildItem, accent: Accent, rect: () => Rect): Target =>
    holding(item) ? { rect: rect(), accent } : { dom: [`#bottom [data-item="${item}"]`], accent };
  const newRack = () =>
    build("rack", "hi", () => ({
      ...freeSpot(r.net.x + 10, r.net.y - 3, (x, y) => checkPlaceRack(state, r, x, y) === null),
      w: RACK.w,
      h: RACK.h,
    }));
  const server = (kind: ServerKind): Target => {
    const rack: Rack | undefined = r.racks.find((k) => rackU(k) + SERVERS[kind].u <= RACK.u);
    return rack ? build(kind, kind, () => rackRect(rack)) : newRack();
  };

  switch (step) {
    case "rack":
      return newRack();
    case "server":
      return server("web");
    case "clim": {
      const beside = r.racks[0] ? { x: r.racks[0].x + RACK.w + 2, y: r.racks[0].y + 4 } : { x: r.net.x + 10, y: r.net.y };
      return build("clim", "cold", () => ({
        ...freeSpot(beside.x, beside.y, (x, y) => checkPlaceClim(state, r, x, y) === null),
        w: 3,
        h: 3,
      }));
    }
    case "power":
      return { dom: ['[data-stat="power"]'], accent: "heat" };
    case "sign":
      return { dom: ["#right [data-sign]", "#right .offers"], accent: "cold" };
    case "serve": {
      const waiting = state.contracts.find((c) => contractStatus(state, c).assigned < c.count);
      return waiting ? server(waiting.kind) : null;
    }
    case "place":
      return r.racks[0] ? { rect: rackRect(r.racks[0]), accent: "cold" } : null;
    case "temp":
      return r.racks[0] ? { rect: rackRect(r.racks[0]), accent: "heat" } : null;
    case "cabling":
      return { dom: ['#bottom .group.tools'], accent: "hi" };
    case "offer":
      return { dom: ["#right .offers"], accent: "cold" };
    case "mails":
    case "events":
      return { dom: ["#right .messages", "#right"], accent: "heat" };
    case "network":
      return { dom: ['#bottom [data-item="switch"]'], accent: "hi" };
    case "latency":
      return { dom: ["#right .offers"], accent: "heat" };
    case "attack":
      return { dom: ["#left .invest"], accent: "heat" };
    case "invest":
      return { dom: ["#left .invest"], accent: "cold" };
    case "tools":
      return { dom: ["#bottom .group.tools"], accent: "hi" };
    case "end":
      return { dom: [".menubtn"], accent: "hi" };
    default:
      return null;
  }
}
