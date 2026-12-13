import { fmtClock, t } from "../i18n";
import type { GameState, LogEntry } from "../sim/state";
import { el } from "./dom";

export function logLine(e: LogEntry): { text: string; cls: string } {
  const rack = () => t("log.rack").replace("{n}", String(e.ref));
  if (e.code === "rack-hot") return { text: `${rack()} · ${t("log.rack-hot")}`, cls: "alert" };
  if (e.code === "rack-ok") return { text: `${rack()} · ${t("log.rack-ok")}`, cls: "cold" };
  return { text: t(`refuse.${e.code}`), cls: "heat" };
}

export function mountRightPanel(root: HTMLElement, getState: () => GameState): { update(): void } {
  const s = el("section");
  s.append(el("h2", "dim", t("panel.log")));
  const list = el("div", "log");
  s.append(list);
  root.append(s);
  let shown = -1;
  let lastEntry: LogEntry | undefined;
  return {
    update() {
      const log = getState().log;
      const newest = log[log.length - 1];
      if (log.length === shown && newest === lastEntry) return;
      shown = log.length;
      lastEntry = newest;
      const lines = [...log].reverse().map((e) => {
        const m = logLine(e);
        const line = el("div", "logline");
        line.append(el("span", "dim", fmtClock(e.minute)), el("span", m.cls, m.text));
        return line;
      });
      list.replaceChildren(...lines);
    },
  };
}
