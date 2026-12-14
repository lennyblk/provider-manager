import { MAILS } from "../data/mails";
import { fmtClock, fmtEur, fmtPct, t } from "../i18n";
import { creditPrice, type Answer } from "../sim/mails";
import type { Clim, Contract, GameState, Mail } from "../sim/state";
import { probe } from "../sim/upgrades";
import { el, row } from "./dom";

const VARIANTS = 3;

// One client mail. It names the contract and what they notice, never the machine.
function mailCard(state: GameState, m: Mail, c: Contract): HTMLElement {
  const box = el("div", m.handled ? "ccard" : "ccard late");
  const head = el("div", "chead");
  head.append(el("span", "hi", c.client), el("span", "cno", `#${c.no}`));
  const v = (m.id % VARIANTS) as 0 | 1 | 2;
  box.append(head, el("p", "msg", t(`msg.${m.topic}.${v}`)));
  const seen = probe(state, m);
  if (seen) box.append(row(t("upg.monitoring"), seen.length === 0 ? t("mail.probeOk") : seen.map((n) => t("log.rack", { n })).join(", "), seen.length === 0 ? "cold" : "alert"));
  if (m.handled) {
    box.append(el("div", "cold", t("mail.handled")));
    return box;
  }
  box.append(row(t("mail.before"), fmtClock(m.sentAt + MAILS.deadlineMinutes), "heat"));
  const actions = el("div", "cactions replies");
  const answers: [Answer, string][] = [["ack", t("mail.ack")], ["credit", `${t("mail.credit")} ${fmtEur(creditPrice(c))}`], ["deny", t("mail.deny")]];
  for (const [answer, label] of answers) {
    const b = el("button", answer, label);
    b.type = "button";
    b.dataset.reply = `${m.id}:${answer}`;
    actions.append(b);
  }
  box.append(actions);
  return box;
}

// The room's own sensor: the only breakdown nobody has to guess.
function climCard(clim: Clim): HTMLElement {
  const box = el("div", "ccard late");
  box.append(el("div", "chead", t("msg.sensor")), el("p", "msg", t("msg.clim")));
  if (clim.fault!.until !== null) box.append(row(t("fault.repairing"), fmtClock(clim.fault!.until), "cold"));
  return box;
}

// Client mails, oldest first, and broken cooling units.
export function mountIncidents(
  root: HTMLElement,
  getState: () => GameState,
  onReply: (mailId: number, answer: Answer) => void,
): { update(): void } {
  // mousedown, not click: the list is rebuilt often (see the left panel).
  root.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || e.detail > 1) return;
    const what = (e.target as HTMLElement).closest<HTMLButtonElement>("button")?.dataset.reply;
    if (!what) return;
    const [id, answer] = what.split(":");
    onReply(Number(id), answer as Answer);
  });
  let last = "";
  return {
    update() {
      const state = getState();
      const cards: HTMLElement[] = [];
      for (const room of state.site.rooms) for (const clim of room.clims) if (clim.fault) cards.push(climCard(clim));
      for (const m of state.mails) {
        const c = state.contracts.find((x) => x.id === m.contractId);
        if (c) cards.push(mailCard(state, m, c));
      }
      const next = el("div");
      if (cards.length > 0) {
        const s = el("section", "messages");
        s.append(el("h2", "alert", `${t("panel.incidents")} (${cards.length})`), ...cards);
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
