import { expect, test } from "vitest";
import { cablePath, cableTree, pathPoint, pathLength } from "../../src/render/cables";

const box = (x: number, y: number, w = 2, h = 2) => ({ x, y, w, h });

test("every node is linked, each to the nearest already-linked one", () => {
  const root = box(0, 0);
  const nodes = [box(20, 0), box(10, 0), box(10, 20)];
  const edges = cableTree(root, nodes);
  expect(edges).toHaveLength(3);
  // -1 is the root; node 1 (closest) hangs on the root, node 0 on node 1, node 2 on node 1
  expect(edges).toContainEqual({ from: -1, to: 1 });
  expect(edges).toContainEqual({ from: 1, to: 0 });
  expect(edges).toContainEqual({ from: 1, to: 2 });
});

test("no nodes, no cables", () => {
  expect(cableTree(box(0, 0), [])).toEqual([]);
});

test("a cable runs centre to centre with one bend, horizontal first", () => {
  expect(cablePath(box(0, 0), box(10, 6))).toEqual([[1, 1], [11, 1], [11, 7]]);
  expect(cablePath(box(0, 0), box(10, 0))).toEqual([[1, 1], [11, 1]]);
});

test("a point along a path is found by distance", () => {
  const p: [number, number][] = [[0, 0], [10, 0], [10, 5]];
  expect(pathLength(p)).toBe(15);
  expect(pathPoint(p, 0)).toEqual([0, 0]);
  expect(pathPoint(p, 12)).toEqual([10, 2]);
  expect(pathPoint(p, 99)).toEqual([10, 5]);
});

test("the route to a node follows the tree from the root", async () => {
  const { buildNetwork } = await import("../../src/render/cables");
  const root = box(0, 0);
  const a = box(10, 0), b = box(20, 0);
  const net = buildNetwork(root, [a, b]);
  expect(net.routes[1]).toEqual([[1, 1], [11, 1], [21, 1]]);
  expect(net.segments).toHaveLength(2);
});

test("racks in a row share their source's rail, two sources never do", async () => {
  const { railPath } = await import("../../src/render/cables");
  const root = box(0, 10, 6, 8);
  const a = box(20, 30, 8, 16), b = box(40, 30, 8, 16);
  const rail = (p: [number, number][]) => p[2]![1];
  const ra = railPath(root, a, 0), rb = railPath(root, b, 0), other = railPath(root, b, 1);
  expect(rail(ra)).toBe(rail(rb));
  expect(rail(other)).not.toBe(rail(rb));
  expect(rail(ra)).toBeLessThan(a.y);
  expect(rb.at(-1)).toEqual([b.x + 4, b.y]); // plugs into the top of the rack
  for (let i = 1; i < rb.length; i++) expect(rb[i]![0] === rb[i - 1]![0] || rb[i]![1] === rb[i - 1]![1]).toBe(true);
});
