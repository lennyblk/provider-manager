import { expect, test } from "vitest";
import { fitCamera, pan, toScreen, toTile, zoomAt, type Camera } from "../../src/render/camera";
import { createRoom } from "../../src/sim/state";

test("screen and tile coordinates round-trip", () => {
  for (const zoom of [1, 2.3]) {
    const cam: Camera = { x: 37, y: -12, zoom };
    expect(toTile(cam, ...toScreen(cam, 7.5, 3.5))).toEqual([7, 3]);
  }
});

test("zoom is clamped between 0.4 and 3", () => {
  const cam: Camera = { x: 0, y: 0, zoom: 1 };
  expect(zoomAt(cam, 100, 100, 100).zoom).toBe(3);
  expect(zoomAt(cam, 100, 100, 0.0001).zoom).toBe(0.4);
});

test("the tile under the cursor stays put when zooming", () => {
  const cam: Camera = { x: 20, y: 30, zoom: 1 };
  const before = toTile(cam, 300, 200);
  const after = toTile(zoomAt(cam, 300, 200, 1.1), 300, 200);
  expect(after).toEqual(before);
});

test("pan moves the view", () => {
  expect(pan({ x: 1, y: 2, zoom: 1 }, 10, -5)).toEqual({ x: 11, y: -3, zoom: 1 });
});

test("fit shows the whole room", () => {
  const room = createRoom(1);
  const cam = fitCamera(1200, 800, room);
  const [x0, y0] = toScreen(cam, 0, 0);
  const [x1, y1] = toScreen(cam, room.w, room.h);
  expect(x0).toBeGreaterThanOrEqual(0);
  expect(y0).toBeGreaterThanOrEqual(0);
  expect(x1).toBeLessThanOrEqual(1200);
  expect(y1).toBeLessThanOrEqual(800);
});
