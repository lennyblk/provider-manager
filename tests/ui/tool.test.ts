import { expect, test } from "vitest";
import { applyTool, previewTool, type Tool } from "../../src/ui/tool";
import { createGameState } from "../../src/sim/state";

const build = (item: "rack" | "web" | "storage" | "gpu" | "clim"): Tool => ({ kind: "build", item });

test("building a rack twice on one tile: done, then refused and logged", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  const first = applyTool(s, room, build("rack"), 2, 2);
  expect(first.type).toBe("done");
  expect(room.racks).toHaveLength(1);
  expect(applyTool(s, room, build("rack"), 2, 2)).toEqual({ type: "refused", reason: "occupied" });
  expect(room.racks).toHaveLength(1);
  expect(s.log.map((e) => e.code)).toEqual(["occupied"]);
});

test("preview tells the refusal without changing anything", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  expect(previewTool(s, room, build("rack"), 2, 2)).toBeNull();
  expect(previewTool(s, room, build("web"), 2, 2)).toBe("no-rack");
  expect(previewTool(s, room, { kind: "select" }, 2, 2)).toBeNull();
  expect(s.cash).toBe(25000);
  expect(room.racks).toHaveLength(0);
  expect(s.log).toHaveLength(0);
});

test("select returns what is on the tile", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  applyTool(s, room, build("rack"), 2, 2);
  const out = applyTool(s, room, { kind: "select" }, 2, 2);
  expect(out.type === "select" && out.target?.kind).toBe("rack");
  expect(applyTool(s, room, { kind: "select" }, 3, 3)).toEqual({ type: "select", target: null });
});

test("demolish removes what is there, or does nothing", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  applyTool(s, room, build("rack"), 2, 2);
  expect(applyTool(s, room, { kind: "demolish" }, 2, 2)).toEqual({ type: "demolished" });
  expect(room.racks).toHaveLength(0);
  expect(applyTool(s, room, { kind: "demolish" }, 2, 2)).toEqual({ type: "nothing" });
});

test("a server needs a rack; on a rack it is added", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  expect(applyTool(s, room, build("web"), 4, 4)).toEqual({ type: "refused", reason: "no-rack" });
  applyTool(s, room, build("rack"), 4, 4);
  expect(applyTool(s, room, build("gpu"), 4, 4).type).toBe("done");
  expect(room.racks[0]!.servers.map((x) => x.kind)).toEqual(["gpu"]);
  expect(applyTool(s, room, build("clim"), 6, 4).type).toBe("done");
});
