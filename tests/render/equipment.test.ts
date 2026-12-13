import { expect, test } from "vitest";
import { serverBands } from "../../src/render/equipment";
import type { Rack } from "../../src/sim/state";

test("server bands stack from the bottom, height proportional to U", () => {
  const rack: Rack = {
    id: 1, no: 1, x: 0, y: 0, hot: false,
    servers: [
      { id: 2, kind: "web", contractId: null },
      { id: 3, kind: "storage", contractId: null },
      { id: 4, kind: "gpu", contractId: null },
    ],
  };
  const bands = serverBands(rack);
  expect(bands.map((b) => b.kind)).toEqual(["web", "storage", "gpu"]);
  const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 10);
  close(bands[0]!.from, 0); close(bands[0]!.to, 1 / 42);
  close(bands[1]!.from, 1 / 42); close(bands[1]!.to, 3 / 42);
  close(bands[2]!.from, 3 / 42); close(bands[2]!.to, 7 / 42);
});

test("an empty rack has no bands", () => {
  expect(serverBands({ id: 1, no: 1, x: 0, y: 0, hot: false, servers: [] })).toEqual([]);
});
