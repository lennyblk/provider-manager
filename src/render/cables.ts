import type { Rect } from "../sim/geometry";

export type Pt = [number, number];

const centre = (r: Rect): Pt => [r.x + r.w / 2, r.y + r.h / 2];

// Links every node to a growing tree started at root (index -1): each new node
// hangs on the nearest node already linked, so cables stay short and tidy.
export function cableTree(root: Rect, nodes: Rect[]): { from: number; to: number }[] {
  const pts = nodes.map(centre);
  const linked: { i: number; p: Pt }[] = [{ i: -1, p: centre(root) }];
  const left = new Set(nodes.map((_, i) => i));
  const edges: { from: number; to: number }[] = [];
  while (left.size > 0) {
    let best = { d: Infinity, from: -1, to: -1 };
    for (const i of left) {
      for (const l of linked) {
        const d = Math.abs(pts[i]![0] - l.p[0]) + Math.abs(pts[i]![1] - l.p[1]);
        if (d < best.d) best = { d, from: l.i, to: i };
      }
    }
    edges.push({ from: best.from, to: best.to });
    linked.push({ i: best.to, p: pts[best.to]! });
    left.delete(best.to);
  }
  return edges;
}

// Centre to centre, horizontal then vertical.
export function cablePath(a: Rect, b: Rect): Pt[] {
  const [ax, ay] = centre(a);
  const [bx, by] = centre(b);
  const out: Pt[] = [[ax, ay], [bx, ay]];
  if (by !== ay) out.push([bx, by]);
  return out;
}

export function pathLength(p: Pt[]): number {
  let len = 0;
  for (let i = 1; i < p.length; i++) len += Math.abs(p[i]![0] - p[i - 1]![0]) + Math.abs(p[i]![1] - p[i - 1]![1]);
  return len;
}

// The point d dots along an axis-aligned path, clamped to its ends.
export function pathPoint(p: Pt[], d: number): Pt {
  let left = Math.max(0, d);
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1]!;
    const [x1, y1] = p[i]!;
    const seg = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    if (left <= seg) {
      const k = seg === 0 ? 0 : left / seg;
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
    }
    left -= seg;
  }
  return p[p.length - 1]!;
}

// Cables of one kind (network or power): the segments to draw, and for each
// node the route from the root, to send requests along.
export interface CableNet {
  segments: Pt[][];
  routes: Pt[][]; // by node index
}

export function buildNetwork(root: Rect, nodes: Rect[]): CableNet {
  const edges = cableTree(root, nodes);
  const rectOf = (i: number) => (i === -1 ? root : nodes[i]!);
  const segments = edges.map((e) => cablePath(rectOf(e.from), rectOf(e.to)));
  const parent = new Map(edges.map((e, k) => [e.to, { from: e.from, seg: segments[k]! }]));
  const routes = nodes.map((_, i) => {
    const chain: Pt[][] = [];
    for (let at = i; at !== -1; ) {
      const p = parent.get(at)!;
      chain.unshift(p.seg);
      at = p.from;
    }
    const out: Pt[] = [];
    for (const seg of chain) for (const pt of seg) {
      const last = out[out.length - 1];
      if (!last || last[0] !== pt[0] || last[1] !== pt[1]) out.push(pt);
    }
    return out;
  });
  return { segments, routes };
}

const LANES = 8;
const LANE_GAP = 0.4;

// One cable per node, straight from the root: out of the side of the root facing
// the node, along its own lane just above the node, then down into it. Nothing
// is relayed, so a request only ever travels its destination's cable.
export function buildDirect(root: Rect, nodes: Rect[], lanes?: number[]): CableNet {
  const routes = nodes.map((node, i): Pt[] => {
    const k = (lanes?.[i] ?? i) % LANES;
    const [cx, cy] = centre(node);
    const side = cx >= root.x + root.w / 2 ? 1 : -1;
    const x0 = side > 0 ? root.x + root.w : root.x;
    const y0 = root.y + ((k + 0.5) * root.h) / LANES;
    const trunk = x0 + side * (0.6 + k * LANE_GAP);
    const lane = node.y - 0.8 - k * LANE_GAP;
    return [[x0, y0], [trunk, y0], [trunk, lane], [cx, lane], [cx, cy]];
  });
  return { segments: routes, routes };
}
