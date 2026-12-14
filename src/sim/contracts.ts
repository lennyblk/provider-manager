import { CONFIG } from "../data/config";
import { CONTRACTS } from "../data/contracts";
import { SERVERS, type ServerKind } from "../data/equipment";
import { pushLog } from "./log";
import { usedKw } from "./power";
import type { Contract, GameState, Offer, Rack, Server } from "./state";

const DAY = 1440;
const KINDS: ServerKind[] = ["web", "storage", "gpu"];

// Seeded random number in [0, 1) (mulberry32); advances the game's seed.
export function random(state: GameState): number {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const pick = <T>(state: GameState, list: readonly T[]): T => list[Math.floor(random(state) * list.length)]!;

// A new offer; better reputation brings bigger clients.
export function makeOffer(state: GameState): Offer {
  const kind = pick(state, KINDS);
  const [lo, hi] = CONTRACTS.count[kind];
  const top = lo + Math.round(((hi - lo) * state.reputation) / 100);
  const count = lo + Math.floor(random(state) * (top - lo + 1));
  const [d0, d1] = CONTRACTS.days;
  return {
    id: state.nextId++,
    client: pick(state, CONTRACTS.clients),
    kind,
    count,
    perHour: count * CONTRACTS.perServerHour[kind],
    days: d0 + Math.floor(random(state) * (d1 - d0 + 1)),
    expiresAt: state.minute + CONTRACTS.replyMinutes,
  };
}

function addOffer(state: GameState, o: Offer): void {
  state.offers.push(o);
  pushLog(state, "offer-new", o.id, o.client);
}

// Makes sure an offer is waiting, for the tutorial: a small web one.
export function ensureOffer(state: GameState): void {
  if (state.offers.length > 0) return;
  const count = 2;
  addOffer(state, { ...makeOffer(state), kind: "web", count, perHour: count * CONTRACTS.perServerHour.web });
}

function allServers(state: GameState): { server: Server; rack: Rack }[] {
  const out: { server: Server; rack: Rack }[] = [];
  for (const room of state.site.rooms) for (const rack of room.racks) for (const server of rack.servers) out.push({ server, rack });
  return out;
}

export interface Estimate {
  kw: number; // power (and heat) the servers add
  missing: number; // servers to buy, after using the free ones
  buyCost: number;
  marginPerHour: number; // what it pays minus the servers' electricity
  paybackHours: number | null; // time to earn back buyCost, null if nothing to buy
}

export function offerEstimate(state: GameState, o: Offer): Estimate {
  const spec = SERVERS[o.kind];
  const free = allServers(state).filter((x) => x.server.kind === o.kind && x.server.contractId === null).length;
  const missing = Math.max(0, o.count - free);
  const kw = o.count * spec.kw;
  const marginPerHour = o.perHour - kw * CONFIG.kwhPrice;
  const buyCost = missing * spec.price;
  return { kw, missing, buyCost, marginPerHour, paybackHours: buyCost > 0 && marginPerHour > 0 ? buyCost / marginPerHour : null };
}

// Gives each contract free servers of its kind until it has what it asked for.
function assign(state: GameState): void {
  const servers = allServers(state);
  for (const c of state.contracts) {
    let have = servers.filter((x) => x.server.contractId === c.id).length;
    for (const x of servers) {
      if (have >= c.count) break;
      if (x.server.kind === c.kind && x.server.contractId === null) {
        x.server.contractId = c.id;
        have++;
      }
    }
  }
}

export function signOffer(state: GameState, id: number): boolean {
  const i = state.offers.findIndex((o) => o.id === id);
  if (i < 0) return false;
  const [o] = state.offers.splice(i, 1);
  const { expiresAt: _, ...rest } = o!;
  state.contracts.push({ ...rest, no: state.nextContractNo++, signedAt: state.minute, endsAt: state.minute + o!.days * DAY, late: false });
  assign(state);
  pushLog(state, "contract-signed", o!.id, o!.client);
  return true;
}

export function refuseOffer(state: GameState, id: number): void {
  state.offers = state.offers.filter((o) => o.id !== id);
}

export interface ContractStatus {
  assigned: number;
  hot: number; // assigned servers in a throttled rack
  perHourNow: number; // what it pays at the moment
  penaltyPerHour: number;
}

export function contractStatus(state: GameState, c: Contract): ContractStatus {
  const mine = allServers(state).filter((x) => x.server.contractId === c.id);
  const hot = mine.filter((x) => x.rack.hot).length;
  const per = c.perHour / c.count;
  const missing = c.count - mine.length;
  const inGrace = state.minute <= c.signedAt + CONTRACTS.graceMinutes;
  return {
    assigned: mine.length,
    hot,
    perHourNow: per * (mine.length - hot + hot * CONTRACTS.throttledRatio),
    penaltyPerHour: inGrace ? 0 : missing * per * CONTRACTS.penaltyRatio,
  };
}

// What the site makes per hour right now: contract revenue minus electricity and penalties.
export function netPerHour(state: GameState): number {
  let net = -usedKw(state.site) * CONFIG.kwhPrice;
  for (const c of state.contracts) {
    const st = contractStatus(state, c);
    net += st.perHourNow - st.penaltyPerHour;
  }
  return net;
}

function clampRep(state: GameState): void {
  state.reputation = Math.max(0, Math.min(100, state.reputation));
}

// One game minute of business: offers come and go, contracts earn, pay
// penalties and move reputation, and ended ones free their servers.
export function stepContracts(state: GameState): void {
  state.offers = state.offers.filter((o) => o.expiresAt > state.minute);
  const chance = (0.5 + state.reputation / 100) / CONTRACTS.offerEveryMinutes;
  if (state.offers.length < CONTRACTS.maxOffers && random(state) < chance) {
    addOffer(state, makeOffer(state));
  }

  assign(state);
  const R = CONTRACTS.rep;
  for (const c of [...state.contracts]) {
    const st = contractStatus(state, c);
    const missing = c.count - st.assigned;
    state.cash += (st.perHourNow - st.penaltyPerHour) / 60;
    const late = st.penaltyPerHour > 0;
    if (late && !c.late) pushLog(state, "contract-late", c.id, c.client);
    c.late = late;
    let rep = st.hot * R.perHotServerHour;
    if (late) rep += missing * R.perMissingServerHour;
    else if (missing === 0 && st.hot === 0) rep += R.perHealthyContractHour;
    state.reputation += rep / 60;

    if (state.minute >= c.endsAt) {
      for (const x of allServers(state)) if (x.server.contractId === c.id) x.server.contractId = null;
      state.contracts.splice(state.contracts.indexOf(c), 1);
      state.reputation += R.onDone;
      pushLog(state, "contract-done", c.id, c.client);
    }
  }
  clampRep(state);
}
