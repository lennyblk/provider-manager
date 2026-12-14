import { fmtClock, t } from "../i18n";
import type { GameState, LogEntry } from "../sim/state";
import { mountContracts } from "./contracts";
import { el } from "./dom";

export function logLine(e: LogEntry): { text: string; cls: string } {
  const rack = () => t("log.rack", { n: e.ref });
  if (e.code === "rack-hot") return { text: `${rack()} · ${t("log.rack-hot")}`, cls: "alert" };
  if (e.code === "rack-ok") return { text: `${rack()} · ${t("log.rack-ok")}`, cls: "cold" };
  if (e.code === "offer-new" || e.code === "contract-signed" || e.code === "contract-late" || e.code === "contract-done") {
    const cls = e.code === "contract-late" ? "alert" : e.code === "offer-new" ? "hi" : "cold";
    return { text: `${e.name ?? ""} · ${t(`log.${e.code}`)}`, cls };
  }
  if (e.code === "save-failed") return { text: t("log.save-failed"), cls: "alert" };
  return { text: t(`refuse.${e.code}`), cls: "heat" };
}

export function mountRightPanel(
  root: HTMLElement,
  getState: () => GameState,
  onSign: (id: number) => void,
  onRefuse: (id: number) => void,
): { update(): void } {
  const business = el("div");
  root.append(business);
  const contracts = mountContracts(business, getState, onSign, onRefuse);
  const s = el("section");
  s.append(el("h2", "dim", t("panel.log")));
  const list = el("div", "log");
  s.append(list);
  root.append(s);
  let shown = -1;
  let lastEntry: LogEntry | undefined;
  return {
    update() {
      contracts.update();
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
