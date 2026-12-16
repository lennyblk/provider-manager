import {
  addServer,
  checkAddServer,
  checkPlaceClim,
  checkPlaceRack,
  checkPlaceSwitch,
  placeSwitch,
  demolishAt,
  objectAt,
  placeClim,
  placeRack,
  type ActionResult,
  type Placed,
  type Refusal,
} from "../sim/actions";
import { CLIM, RACK } from "../data/equipment";
import { NET } from "../data/network";
import { snapOrigin } from "../sim/geometry";
import { pushLog } from "../sim/log";
import type { GameState, Room } from "../sim/state";
import type { ItemId } from "./catalog";

export type BuildItem = Exclude<ItemId, "grid">;
export type Tool = { kind: "select" } | { kind: "demolish" } | { kind: "move" } | { kind: "cable" } | { kind: "build"; item: BuildItem };
export type ToolOutcome =
  | { type: "select"; target: Placed | null }
  | { type: "done"; id: number }
  | { type: "demolished" }
  | { type: "refused"; reason: Refusal }
  | { type: "nothing" };

// Where the tool acts for a pointer at (px, py) in dots: racks and clims are
// centred on the pointer and snapped to a dot; anything else acts at the pointer.
export function toolOrigin(tool: Tool, px: number, py: number): [number, number] {
  if (tool.kind === "build" && tool.item === "rack") return snapOrigin(px, py, RACK.w, RACK.h);
  if (tool.kind === "build" && tool.item === "clim") return snapOrigin(px, py, CLIM.w, CLIM.h);
  if (tool.kind === "build" && tool.item === "switch") return snapOrigin(px, py, NET.switch.w, NET.switch.h);
  return [px, py];
}

// What the current tool would refuse at the pointer, without changing anything.
export function previewTool(state: GameState, room: Room, tool: Tool, px: number, py: number): Refusal | null {
  if (tool.kind !== "build") return null;
  const [x, y] = toolOrigin(tool, px, py);
  switch (tool.item) {
    case "rack": return checkPlaceRack(state, room, x, y);
    case "clim": return checkPlaceClim(state, room, x, y);
    case "switch": return checkPlaceSwitch(state, room, x, y);
    default: return checkAddServer(state, room, x, y, tool.item);
  }
}

function build(state: GameState, room: Room, item: BuildItem, x: number, y: number): ActionResult {
  switch (item) {
    case "rack": return placeRack(state, room, x, y);
    case "clim": return placeClim(state, room, x, y);
    case "switch": return placeSwitch(state, room, x, y);
    default: return addServer(state, room, x, y, item);
  }
}

export function applyTool(state: GameState, room: Room, tool: Tool, px: number, py: number): ToolOutcome {
  if (tool.kind === "select") return { type: "select", target: objectAt(room, px, py) };
  if (tool.kind === "move" || tool.kind === "cable") return { type: "nothing" }; // handled by the view
  if (tool.kind === "demolish") return demolishAt(state, room, px, py) ? { type: "demolished" } : { type: "nothing" };
  const r = build(state, room, tool.item, ...toolOrigin(tool, px, py));
  if (r.ok) return { type: "done", id: r.id };
  pushLog(state, r.reason);
  return { type: "refused", reason: r.reason };
}
