import { CONFIG } from "../data/config";

export interface PanelSizes {
  left: number;
  right: number;
  bottom: number;
}

const P = CONFIG.panels;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Keeps every panel within its bounds and leaves the room a minimum visible area;
// when space runs short the larger side panel gives way first.
export function clampPanels(s: PanelSizes, view: { w: number; h: number }): PanelSizes {
  let left = clamp(s.left, P.min.side, P.max.side);
  let right = clamp(s.right, P.min.side, P.max.side);
  let bottom = clamp(s.bottom, P.min.bottom, P.max.bottom);

  let excess = left + right + 2 * P.gutter + P.minView.w - view.w;
  while (excess > 0) {
    const bigLeft = left >= right;
    const room = (bigLeft ? left : right) - P.min.side;
    if (room <= 0) break;
    const cut = Math.min(excess, room);
    if (bigLeft) left -= cut;
    else right -= cut;
    excess -= cut;
  }
  const over = P.top + bottom + P.gutter + P.minView.h - view.h;
  if (over > 0) bottom = Math.max(P.min.bottom, bottom - over);
  return { left, right, bottom };
}

export function compactToolbar(bottom: number): boolean {
  return bottom < P.compactBelow;
}
