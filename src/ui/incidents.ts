import { FAULTS } from "../data/faults";
import { fmtClock, fmtPct, t } from "../i18n";
import type { Clim, GameState, Rack, Server } from "../sim/state";
import { el, row } from "./dom";

export type Incident =
  | { type: "server"; rack: Rack; server: Server; client: string | null }
  | { type: "clim"; clim: Clim };

// Everything broken, oldest first: the one closest to penalties on top.
export function listIncidents(state: GameState): Incident[] {
  const out: (Incident & { since: number })[] = [];
  for (const room of state.site.rooms) {
    for (const rack of room.racks) {
      for (const server of rack.servers) {
        if (server.fault?.kind !== "freeze" && server.fault?.kind !== "part") continue; // own reboots and moves are no news
        const client = state.contracts.find((c) => c.id === server.contractId)?.client ?? null;
        out.push({ type: "server", rack, server, client, since: server.fault.since });
      }
    }
    for (const clim of room.clims) if (clim.fault) out.push({ type: "clim", clim, since: clim.fault.since });
  }
  return out.sort((a, b) => a.since - b.since);
}

const minutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`);
const VARIANTS = 3;

// What the client (or the room's sensor) writes. It names the contract and what
// they notice, never the machine: finding it is the player's job.
function card(state: GameState, i: Incident): HTMLElement {
  const fault = i.type === "server" ? i.server.fault! : i.clim.fault!;
  const box = el("div", "ccard late");
  const head = el("div", "chead");
  if (i.type === "server") {
    const contract = state.contracts.find((c) => c.id === i.server.contractId);
    head.append(el("span", "hi", i.client ?? ""), el("span", "cno", contract ? `#${contract.no}` : ""));
    const v = (fault.since % VARIANTS) as 0 | 1 | 2;
    box.append(head, el("p", "msg", t(`msg.${fault.kind as "freeze" | "part"}.${v}`)));
    const left = fault.since + FAULTS.toleranceMinutes - state.minute;
    box.append(row(t("fault.penalty"), left > 0 ? `${t("fault.in")} ${minutes(left)}` : t("fault.running"), left > 0 ? "heat" : "alert"));
  } else {
    head.append(el("span", "hi", t("msg.sensor")));
    box.append(head, el("p", "msg", t("msg.clim")));
  }
  if (fault.until !== null) box.append(row(t("fault.repairing"), fmtClock(fault.until), "cold"));
  return box;
}

// The messages about what is broken.
export function mountIncidents(root: HTMLElement, getState: () => GameState): { update(): void } {
  let last = "";
  return {
    update() {
      const state = getState();
      const list = listIncidents(state);
      const next = el("div");
      if (list.length > 0) {
        const s = el("section", "messages");
        s.append(el("h2", "alert", `${t("panel.incidents")} (${list.length})`), ...list.map((i) => card(state, i)));
        next.append(s);
      }
      if (next.innerHTML === last) return;
      last = next.innerHTML;
      root.replaceChildren(...next.childNodes);
    },
  };
}

export function reputationSection(state: GameState): HTMLElement {
  const s = el("section");
  s.append(el("h2", "dim", `${t("top.reputation")} ${fmtPct(state.reputation)}`));
  const moves = state.repEvents.filter((e) => Math.abs(e.delta) >= 0.05); // nothing shown as ±0.0
  if (moves.length === 0) s.append(el("p", "dim", t("rep.none")));
  for (const e of moves.reverse().slice(0, 4)) {
    const up = e.delta > 0;
    const amount = `${up ? "+" : "−"}${Math.abs(e.delta).toFixed(1)}`;
    s.append(row(`${e.client} · ${t(`rep.${e.cause}`)}`, amount, up ? "cold" : "alert"));
  }
  return s;
}
