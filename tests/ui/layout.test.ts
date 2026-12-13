import { expect, test } from "vitest";
import { CONFIG } from "../../src/data/config";
import { clampPanels, compactToolbar } from "../../src/ui/layout";

const P = CONFIG.panels;
const big = { w: 1440, h: 900 };

test("defaults are kept when they fit", () => {
  expect(clampPanels(P.default, big)).toEqual(P.default);
});

test("each panel stays between its min and max", () => {
  expect(clampPanels({ left: 10, right: 10, bottom: 5 }, big)).toEqual({ left: P.min.side, right: P.min.side, bottom: P.min.bottom });
  expect(clampPanels({ left: 5000, right: 260, bottom: 5000 }, big)).toMatchObject({ left: P.max.side, bottom: P.max.bottom });
});

test("the room keeps a minimum visible area, the dragged-out panel gives way", () => {
  const view = { w: 1000, h: 600 };
  const out = clampPanels({ left: 480, right: 480, bottom: 260 }, view);
  expect(view.w - out.left - out.right - 2 * P.gutter).toBeGreaterThanOrEqual(P.minView.w);
  expect(view.h - CONFIG.panels.top - out.bottom - P.gutter).toBeGreaterThanOrEqual(P.minView.h);
  expect(out.left).toBeGreaterThanOrEqual(P.min.side);
  expect(out.right).toBeGreaterThanOrEqual(P.min.side);
});

test("a low bottom bar shows icons only", () => {
  expect(compactToolbar(P.min.bottom)).toBe(true);
  expect(compactToolbar(P.default.bottom)).toBe(false);
});
