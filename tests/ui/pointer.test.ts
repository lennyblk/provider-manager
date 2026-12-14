import { expect, test } from "vitest";
import { placeCard, segments } from "../../src/ui/tutorial-layout";
import { placeRack } from "../../src/sim/actions";
import { createGameState } from "../../src/sim/state";
import { targetOf } from "../../src/ui/tutorial-steps";

const select = { kind: "select" } as const;

test("a build step points at the toolbar button, then at a free spot on the floor", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  expect(targetOf("rack", s, select)).toMatchObject({ dom: ['#bottom [data-item="rack"]'] });
  const spot = targetOf("rack", s, { kind: "build", item: "rack" })!;
  if (!("rect" in spot)) throw new Error("expected a floor spot");
  expect(placeRack(s, room, spot.rect.x, spot.rect.y).ok).toBe(true);
  // the server goes into that rack, the clim beside it
  expect(targetOf("server", s, { kind: "build", item: "web" })).toMatchObject({ rect: spot.rect });
  expect(targetOf("clim", s, { kind: "build", item: "clim" })).toHaveProperty("rect");
});

test("serving a contract points at the kind of server it asks for", () => {
  const s = createGameState();
  placeRack(s, s.site.rooms[0]!, 50, 50);
  s.contracts.push({ id: 5, no: 1, client: "x", kind: "storage", count: 1, perHour: 1, days: 1, signedAt: 0, endsAt: 99999, late: false, satisfaction: 100 });
  expect(targetOf("serve", s, select)).toMatchObject({ dom: ['#bottom [data-item="storage"]'], accent: "storage" });
  s.site.rooms[0]!.racks[0]!.servers.push({ id: 9, kind: "storage", contractId: 5 });
  expect(targetOf("serve", s, select)).toBeNull();
});

test("the card sits beside its target, inside the window, arrow towards it", () => {
  const view = { w: 1200, h: 800 };
  const card = { w: 300, h: 160 };
  const inside = (p: { x: number; y: number }) => p.x >= 0 && p.y >= 0 && p.x + card.w <= view.w && p.y + card.h <= view.h;
  const toolbar = placeCard({ x: 200, y: 740, w: 150, h: 40 }, card, view);
  expect(toolbar.side).toBe("above");
  const top = placeCard({ x: 500, y: 8, w: 100, h: 20 }, card, view);
  expect(top.side).toBe("below");
  const right = placeCard({ x: 1000, y: 300, w: 80, h: 30 }, card, view);
  expect(right.side).toBe("left");
  const floor = placeCard({ x: 400, y: 300, w: 120, h: 200 }, card, view);
  expect(floor.side).toBe("right");
  for (const p of [toolbar, top, right, floor]) expect(inside(p)).toBe(true);
  expect(toolbar.arrow).toBeCloseTo(200 + 75 - toolbar.x);
});

test("text marks become coloured words", () => {
  expect(segments("pick [web|web server] then click")).toEqual([
    { text: "pick " }, { text: "web server", accent: "web" }, { text: " then click" },
  ]);
  expect(segments("plain")).toEqual([{ text: "plain" }]);
});
