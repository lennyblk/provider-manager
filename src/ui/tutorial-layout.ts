export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Which side of its target the card is on.
export type Side = "above" | "below" | "left" | "right";

const GAP = 16;
const EDGE = 8;

// Puts the card next to the target, inside the window. `arrow` is where the
// arrow sits along the card's edge facing the target.
export function placeCard(
  target: Box,
  card: { w: number; h: number },
  view: { w: number; h: number },
): { x: number; y: number; side: Side; arrow: number } {
  const cx = target.x + target.w / 2;
  const cy = target.y + target.h / 2;
  const fits: Record<Side, boolean> = {
    above: target.y - GAP - card.h >= EDGE,
    below: target.y + target.h + GAP + card.h <= view.h - EDGE,
    left: target.x - GAP - card.w >= EDGE,
    right: target.x + target.w + GAP + card.w <= view.w - EDGE,
  };
  // toolbar: above; top bar: below; otherwise on the side with the most room
  const wanted: Side = cy > view.h * 0.75 ? "above" : cy < view.h * 0.1 ? "below" : cx > view.w / 2 ? "left" : "right";
  const side = [wanted, "right", "left", "below", "above"].find((s) => fits[s as Side]) as Side | undefined ?? wanted;
  const clamp = (v: number, max: number) => Math.min(Math.max(v, EDGE), Math.max(EDGE, max));
  const vertical = side === "above" || side === "below";
  const x = clamp(vertical ? cx - card.w / 2 : side === "left" ? target.x - GAP - card.w : target.x + target.w + GAP, view.w - card.w - EDGE);
  const y = clamp(vertical ? (side === "above" ? target.y - GAP - card.h : target.y + target.h + GAP) : cy - card.h / 2, view.h - card.h - EDGE);
  const along = vertical ? cx - x : cy - y;
  return { x, y, side, arrow: Math.min(Math.max(along, 16), (vertical ? card.w : card.h) - 16) };
}

// "[web|web server]" in a text is a word shown in that colour.
export function segments(text: string): { text: string; accent?: string }[] {
  const out: { text: string; accent?: string }[] = [];
  let at = 0;
  for (const m of text.matchAll(/\[(\w+)\|([^\]]+)\]/g)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[2]!, accent: m[1]! });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
