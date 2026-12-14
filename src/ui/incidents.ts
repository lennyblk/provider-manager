import { FAULTS } from "../data/faults";
import { fmtClock, fmtEur, fmtPct, t } from "../i18n";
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
        if (!server.fault) continue;
        const client = state.contracts.find((c) => c.id === server.contractId)?.client ?? null;
        out.push({ type: "server", rack, server, client, since: server.fault.since });
      }
    }
    for (const clim of room.clims) if (clim.fault) out.push({ type: "clim", clim, since: clim.fault.since });
  }
  return out.sort((a, b) => a.since - b.since);
}

const minutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`);

function card(state: GameState, i: Incident): HTMLElement {
  const fault = i.type === "server" ? i.server.fault! : i.clim.fault!;
  const box = el("div", "ccard late");
  const head = el("div", "chead");
  if (i.type === "server") {
    head.append(el("span", "alert", t(`fault.${fault.kind}`)), el("span", i.server.kind, `${t(`short.${i.server.kind}`)} · ${t("log.rackShort", { n: i.rack.no })}`));
  } else head.append(el("span", "alert", t("fault.clim")));
  box.append(head);
  if (i.type === "server" && i.client) {
    box.append(el("div", "dim", i.client));
    const left = fault.since + FAULTS.toleranceMinutes - state.minute;
    box.append(row(t("fault.penalty"), left > 0 ? `${t("fault.in")} ${minutes(left)}` : t("fault.running"), left > 0 ? "heat" : "alert"));
  }
  if (fault.until !== null) {
    box.append(row(t("fault.repairing"), fmtClock(fault.until), "cold"));
    return box;
  }
  const actions = el("div", "cactions");
  let label: string;
  if (i.type === "clim") label = `${t("fault.repair")} · ${fmtEur(FAULTS.climPrice)} · ${minutes(FAULTS.climRepairMinutes)}`;
  else if (fault.kind === "part") label = `${t("fault.replace")} · ${fmtEur(FAULTS.partPrice[i.server.kind])} · ${minutes(FAULTS.replaceMinutes)}`;
  else label = `${t("fault.reboot")} · ${minutes(FAULTS.rebootMinutes)}`;
  const b = el("button", "sign", label);
  b.type = "button";
  b.dataset.fix = i.type === "clim" ? `clim:${i.clim.id}` : `server:${i.rack.id}:${i.server.id}`;
  actions.append(b);
  box.append(actions);
  return box;
}

// The list of what is broken, and the panel saying why reputation moves.
export function mountIncidents(
  root: HTMLElement,
  getState: () => GameState,
  onFix: (what: string) => void,
): { update(): void } {
  // mousedown, not click: the list is rebuilt often (see the left panel).
  root.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || e.detail > 1) return;
    const fix = (e.target as HTMLElement).closest<HTMLButtonElement>("button")?.dataset.fix;
    if (fix) onFix(fix);
  });
  let last = "";
  return {
    update() {
      const state = getState();
      const list = listIncidents(state);
      const next = el("div");
      if (list.length > 0) {
        const s = el("section");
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
