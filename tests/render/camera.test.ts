import { expect, test } from "vitest";
import { wheelFactor, clampCamera, fitCamera, pan, startCamera, START_ZOOM, toScreen, toWorld, zoomAt, type Camera } from "../../src/render/camera";
import { createRoom } from "../../src/sim/state";

test("screen and floor coordinates round-trip", () => {
  for (const zoom of [1, 2.3]) {
    const cam: Camera = { x: 37, y: -12, zoom };
    const [x, y] = toWorld(cam, ...toScreen(cam, 7.5, 3.25));
    expect(x).toBeCloseTo(7.5, 9);
    expect(y).toBeCloseTo(3.25, 9);
  }
});

test("zoom is clamped between 0.12 and 2.5", () => {
  const cam: Camera = { x: 0, y: 0, zoom: 1 };
  expect(zoomAt(cam, 100, 100, 100).zoom).toBe(2.5);
  expect(zoomAt(cam, 100, 100, 0.0001).zoom).toBe(0.12);
});

test("the point under the cursor stays put when zooming", () => {
  const cam: Camera = { x: 20, y: 30, zoom: 1 };
  const before = toWorld(cam, 300, 200);
  const after = toWorld(zoomAt(cam, 300, 200, 1.1), 300, 200);
  expect(after[0]).toBeCloseTo(before[0], 9);
  expect(after[1]).toBeCloseTo(before[1], 9);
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
    // at least 80 px of the room stay visible on each axis
    expect(Math.min(x1, view.w) - Math.max(x0, 0)).toBeGreaterThanOrEqual(80 - 1e-9);
    expect(Math.min(y1, view.h) - Math.max(y0, 0)).toBeGreaterThanOrEqual(80 - 1e-9);
  }
});

test("clamping leaves a camera inside bounds untouched", () => {
  const room = createRoom(1);
  const cam = fitCamera(1200, 800, room);
  expect(clampCamera(cam, 1200, 800, room)).toEqual(cam);
});

test("a game starts close enough to read a rack, with the network box on screen", () => {
  const room = createRoom(1);
  const cam = startCamera(1000, 700, room);
  expect(cam.zoom).toBe(START_ZOOM);
  const [nx, ny] = toScreen(cam, room.net.x, room.net.y);
  const [nx1, ny1] = toScreen(cam, room.net.x + room.net.w, room.net.y + room.net.h);
  expect(nx).toBeGreaterThanOrEqual(0);
  expect(ny).toBeGreaterThanOrEqual(0);
  expect(nx1).toBeLessThanOrEqual(1000);
  expect(ny1).toBeLessThanOrEqual(700);
});

test("on a screen big enough for the whole room, the start view is the fitted one", () => {
  const room = createRoom(1);
  expect(startCamera(10000, 7000, room)).toEqual(fitCamera(10000, 7000, room));
});

test("wheel zoom follows the size of the gesture, so a trackpad is not jumpy", () => {
  expect(wheelFactor(0, false)).toBe(1);
  expect(wheelFactor(-3, false)).toBeLessThan(1.01); // a light two-finger scroll barely moves
  expect(wheelFactor(-120, false)).toBeCloseTo(1.1, 1); // a mouse notch stays about 10 %
  expect(wheelFactor(-1000, false)).toBe(wheelFactor(-120, false)); // capped
  expect(wheelFactor(120, false)).toBeLessThan(1);
  expect(wheelFactor(-5, true)).toBeCloseTo(1.05, 2); // pinch sends small deltas
});
