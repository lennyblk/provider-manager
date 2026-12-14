import { expect, test } from "vitest";
import { CONTRACTS } from "../../src/data/contracts";
import { FAULTS } from "../../src/data/faults";
import { UPGRADES } from "../../src/data/upgrades";
import { addServer, placeRack } from "../../src/sim/actions";
import { contractStatus, makeOffer, signOffer } from "../../src/sim/contracts";
import { repairServer } from "../../src/sim/faults";
import { buyMonitoring, buySpare, probe, stepTech, toggleTech } from "../../src/sim/upgrades";
import { createGameState, type GameState } from "../../src/sim/state";

function game(sla = false): GameState {
  const s = createGameState(2);
  const room = s.site.rooms[0]!;
  placeRack(s, room, 20, 20);
  addServer(s, room, 21, 21, "web");
  s.offers.push({ id: 500, client: "veloce", kind: "web", count: 1, perHour: 30, days: 30, expiresAt: s.minute + 60, sla });
  signOffer(s, 500);
  s.minute += CONTRACTS.graceMinutes + 1;
  return s;
}
const rack = (s: GameState) => s.site.rooms[0]!.racks[0]!;
const broke = (s: GameState, kind: "freeze" | "part", since = s.minute) => (rack(s).servers[0]!.fault = { kind, since, until: null });

test("a stocked part is used first and fitted faster", () => {
  const s = game();
  expect(buySpare(s)).toBeNull();
  expect(s.spares).toBe(1);
  broke(s, "part");
  const cash = s.cash;
  expect(repairServer(s, rack(s), rack(s).servers[0]!.id)).toBeNull();
  expect(s.cash).toBe(cash);
  expect(s.spares).toBe(0);
  expect(rack(s).servers[0]!.fault!.until).toBe(s.minute + UPGRADES.spareReplaceMinutes);
});

test("monitoring is bought once and tells where the trouble is", () => {
  const s = game();
  broke(s, "freeze");
  const mail = { id: 900, contractId: 500, topic: "freeze" as const, serverId: null, real: false, sentAt: s.minute, handled: false };
  s.cash = 10;
  expect(buyMonitoring(s)).toBe("cash");
  expect(probe(s, mail)).toBeNull();
  s.cash = 5000;
  expect(buyMonitoring(s)).toBeNull();
  expect(buyMonitoring(s)).toBeNull();
  expect(s.cash).toBe(5000 - UPGRADES.monitoringPrice);
  expect(probe(s, mail)).toEqual([rack(s).no]);
  delete rack(s).servers[0]!.fault;
  expect(probe(s, mail)).toEqual([]);
});

test("the technician is paid by the hour and repairs after a while", () => {
  const s = game();
  toggleTech(s);
  broke(s, "freeze");
  const cash = s.cash;
  stepTech(s);
  expect(rack(s).servers[0]!.fault!.until).toBeNull();
  expect(s.cash).toBeCloseTo(cash - UPGRADES.tech.perHour / 60, 6);
  s.minute += UPGRADES.tech.delayMinutes;
  stepTech(s);
  expect(rack(s).servers[0]!.fault!.until).not.toBeNull();
});

test("a 99.9 % contract pays penalties much sooner and harder", () => {
  for (const sla of [false, true]) {
    const s = game(sla);
    broke(s, "freeze", s.minute - UPGRADES.sla.toleranceMinutes - 1);
    const per = 30 * (sla ? UPGRADES.sla.penaltyRatio : 0);
    expect(contractStatus(s, s.contracts[0]!).penaltyPerHour).toBe(per);
  }
  expect(UPGRADES.sla.toleranceMinutes).toBeLessThan(FAULTS.toleranceMinutes);
});

test("some offers ask for 99.9 % and pay more", () => {
  const s = createGameState(4);
  const offers = Array.from({ length: 200 }, () => makeOffer(s));
  const sla = offers.filter((o) => o.sla);
  expect(sla.length).toBeGreaterThan(20);
  expect(sla.length).toBeLessThan(120);
  for (const o of sla) expect(o.perHour).toBe(Math.round(o.count * CONTRACTS.perServerHour[o.kind] * UPGRADES.sla.pay));
});
