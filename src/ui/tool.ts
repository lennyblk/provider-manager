import {
  addServer,
  checkAddServer,
  checkPlaceClim,
  checkPlaceRack,
  demolishAt,
  objectAt,
  placeClim,
  placeRack,
  type ActionResult,
  type Placed,
  type Refusal,
} from "../sim/actions";
import { pushLog } from "../sim/log";
import type { GameState, Room } from "../sim/state";
import type { ItemId } from "./catalog";

export type BuildItem = Exclude<ItemId, "grid">;
export type Tool = { kind: "select" } | { kind: "demolish" } | { kind: "build"; item: BuildItem };
export type ToolOutcome =
  | { type: "select"; target: Placed | null }
  | { type: "done"; id: number }
  | { type: "demolished" }
  | { type: "refused"; reason: Refusal }
  | { type: "nothing" };

// What the current tool would refuse on this tile, without changing anything.
export function previewTool(state: GameState, room: Room, tool: Tool, x: number, y: number): Refusal | null {
  if (tool.kind !== "build") return null;
  switch (tool.item) {
    case "rack": return checkPlaceRack(state, room, x, y);
    case "clim": return checkPlaceClim(state, room, x, y);
    default: return checkAddServer(state, room, x, y, tool.item);
  }
}

function build(state: GameState, room: Room, item: BuildItem, x: number, y: number): ActionResult {
  switch (item) {
    case "rack": return placeRack(state, room, x, y);
    case "clim": return placeClim(state, room, x, y);
    default: return addServer(state, room, x, y, item);
  }
}

export function applyTool(state: GameState, room: Room, tool: Tool, x: number, y: number): ToolOutcome {
  if (tool.kind === "select") return { type: "select", target: objectAt(room, x, y) };
  if (tool.kind === "demolish") return demolishAt(state, room, x, y) ? { type: "demolished" } : { type: "nothing" };
  const r = build(state, room, tool.item, x, y);
  if (r.ok) return { type: "done", id: r.id };
  pushLog(state, r.reason);
  return { type: "refused", reason: r.reason };
}
