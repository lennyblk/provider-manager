import { fmtClock, t, type Key } from "../i18n";
import type { GameState, LogEntry } from "../sim/state";
import { el } from "./dom";

function text(e: LogEntry): { key: Key; cls: string; prefix: string } {
  if (e.code === "rack-hot") return { key: "log.rack-hot", cls: "alert", prefix: `${t("item.rack.name")} ${e.ref} · ` };
  if (e.code === "rack-ok") return { key: "log.rack-ok", cls: "cold", prefix: `${t("item.rack.name")} ${e.ref} · ` };
  return { key: `refuse.${e.code}`, cls: "heat", prefix: "" };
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
        const m = text(e);
        const line = el("div", "logline");
        line.append(el("span", "dim", fmtClock(e.minute)), el("span", m.cls, m.prefix + t(m.key)));
        return line;
      });
      list.replaceChildren(...lines);
    },
  };
}
