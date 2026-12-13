import { expect, test } from "vitest";
import { clampCamera, fitCamera, pan, toScreen, toTile, zoomAt, type Camera } from "../../src/render/camera";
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

test("the room can never be dragged fully off screen", () => {
  const room = createRoom(1);
  const view = { w: 1200, h: 800 };
  for (const [dx, dy] of [[1e5, 0], [-1e5, 0], [0, 1e5], [0, -1e5]] as const) {
    const cam = clampCamera(pan(fitCamera(view.w, view.h, room), dx, dy), view.w, view.h, room);
    const [x0, y0] = toScreen(cam, 0, 0);
    const [x1, y1] = toScreen(cam, room.w, room.h);
    expect(x1).toBeGreaterThan(0);
    expect(y1).toBeGreaterThan(0);
    expect(x0).toBeLessThan(view.w);
    expect(y0).toBeLessThan(view.h);
    // at least two tiles of the room stay visible on each axis
    expect(Math.min(x1, view.w) - Math.max(x0, 0)).toBeGreaterThanOrEqual(2 * 40 * cam.zoom - 1e-9);
    expect(Math.min(y1, view.h) - Math.max(y0, 0)).toBeGreaterThanOrEqual(2 * 40 * cam.zoom - 1e-9);
  }
});

test("clamping leaves a camera inside bounds untouched", () => {
  const room = createRoom(1);
  const cam = fitCamera(1200, 800, room);
  expect(clampCamera(cam, 1200, 800, room)).toEqual(cam);
});
