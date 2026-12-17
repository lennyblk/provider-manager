import { expect, test } from "vitest";
import { CONFIG } from "../../src/data/config";
import { applyTool, previewTool, toolOrigin, type Tool } from "../../src/ui/tool";
import { createGameState } from "../../src/sim/state";

const build = (item: "rack" | "web" | "storage" | "gpu" | "clim"): Tool => ({ kind: "build", item });

// Tools take the pointer position in dots; a rack (6 × 11) is centred on it and snapped to a dot.
test("a rack or clim is centred on the pointer and snapped to the nearest dot", () => {
  expect(toolOrigin(build("rack"), 20.4, 20.4)).toEqual([17, 15]);
  expect(toolOrigin(build("clim"), 20.4, 20.4)).toEqual([19, 19]);
  expect(toolOrigin(build("web"), 20.4, 20.4)).toEqual([20.4, 20.4]);
});

test("building a rack twice on one spot: done, then refused and logged", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  const first = applyTool(s, room, build("rack"), 20, 20);
  expect(first.type).toBe("done");
  expect(room.racks).toHaveLength(1);
  expect(applyTool(s, room, build("rack"), 20, 20)).toEqual({ type: "refused", reason: "occupied" });
  expect(room.racks).toHaveLength(1);
  expect(s.log.map((e) => e.code)).toEqual(["offer-new", "occupied"]);
});

test("preview tells the refusal without changing anything", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  expect(previewTool(s, room, build("rack"), 20, 20)).toBeNull();
  expect(previewTool(s, room, build("web"), 20, 20)).toBe("no-rack");
  expect(previewTool(s, room, { kind: "select" }, 20, 20)).toBeNull();
  expect(s.cash).toBe(CONFIG.startCash);
  expect(room.racks).toHaveLength(0);
  expect(s.log).toHaveLength(0);
});

test("select returns what is under the pointer", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  applyTool(s, room, build("rack"), 20, 20);
  const out = applyTool(s, room, { kind: "select" }, 20, 20);
  expect(out.type === "select" && out.target?.kind).toBe("rack");
  expect(applyTool(s, room, { kind: "select" }, 40, 40)).toEqual({ type: "select", target: null });
});

test("demolish removes what is there, or does nothing", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  applyTool(s, room, build("rack"), 20, 20);
  expect(applyTool(s, room, { kind: "demolish" }, 20, 20)).toEqual({ type: "demolished" });
  expect(room.racks).toHaveLength(0);
  expect(applyTool(s, room, { kind: "demolish" }, 20, 20)).toEqual({ type: "nothing" });
});

test("a server needs a rack; on a rack it is added", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  expect(applyTool(s, room, build("web"), 30, 30)).toEqual({ type: "refused", reason: "no-rack" });
  applyTool(s, room, build("rack"), 30, 30);
  expect(applyTool(s, room, build("gpu"), 30, 30).type).toBe("done");
  expect(room.racks[0]!.servers.map((x) => x.kind)).toEqual(["gpu"]);
  expect(applyTool(s, room, build("clim"), 36, 30).type).toBe("done");
});
