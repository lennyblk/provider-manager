import { expect, test } from "vitest";
import { addServer, placeClim, placeRack } from "../../src/sim/actions";
import { signOffer } from "../../src/sim/contracts";
import { filterAttack } from "../../src/sim/events";
import { repairClim, repairServer } from "../../src/sim/faults";
import { replyMail } from "../../src/sim/mails";
import { GOALS } from "../../src/sim/goals";
import { gameOver } from "../../src/sim/outcome";
import { createGameState } from "../../src/sim/state";
import { step } from "../../src/sim/step";

// A mid-size room (four racks of web servers, four clients) with little cash
// left, like a player who has just spent everything on growing.
function business(seed: number) {
  const s = createGameState(seed);
  const room = s.site.rooms[0]!;
  s.cash = 1e6;
  for (let i = 0; i < 4; i++) {
    placeRack(s, room, 20 + i * 10, 20);
    for (let j = 0; j < 8; j++) addServer(s, room, 21 + i * 10, 21, "web");
    expect(placeClim(s, room, 26 + i * 10, 23).ok).toBe(true);
    s.offers.push({ id: 500 + i, client: `client ${i}`, kind: "web", count: 8, perHour: 8 * 11, days: 30, expiresAt: s.minute + 60 });
    signOffer(s, 500 + i);
  }
  s.cash = 1500;
  s.goalsDone = GOALS.map((g) => g.id); // their rewards would blur the measure
  return s;
}

// Plays five game days; a tended room gets every repair and answer in time.
function play(seed: number, tended: boolean): boolean {
  const s = business(seed);
  const room = s.site.rooms[0]!;
  for (let m = 0; m < 5 * 1440 && !gameOver(s); m++) {
    step(s);
    if (!tended || m % 20 !== 0) continue;
    for (const rack of room.racks) for (const x of rack.servers) if (x.fault?.until === null) repairServer(s, rack, x.id);
    for (const c of room.clims) repairClim(s, c);
    filterAttack(s);
    for (const mail of [...s.mails]) if (!mail.handled) replyMail(s, mail.id, mail.real ? "ack" : "deny");
  }
  return gameOver(s) === null;
}

test("a neglected business goes under, a tended one does not", () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  expect(seeds.filter((n) => play(n, false))).toEqual([]);
  expect(seeds.filter((n) => play(n, true)).length).toBeGreaterThanOrEqual(7);
}, 30_000);
