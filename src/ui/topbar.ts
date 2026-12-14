import { CONFIG } from "../data/config";
import { fmtClock, fmtEur, fmtEurRate, fmtKw, fmtPct, fmtTemp, getLang, t, type Key, type Lang } from "../i18n";
import { netPerHour } from "../sim/contracts";
import { airTemp } from "../sim/heat";
import { usedKw } from "../sim/power";
import type { GameState } from "../sim/state";
import { el } from "./dom";
import { ICONS } from "./icons";

const SPEED_UI: Record<number, { icon: keyof typeof ICONS; title: Key }> = {
  0: { icon: "pause", title: "top.pause" },
  1: { icon: "speed1", title: "top.speed1" },
  4: { icon: "speed4", title: "top.speed4" },
  16: { icon: "speed16", title: "top.speed16" },
};

function labelled(parent: HTMLElement, key: Key): HTMLSpanElement {
  const wrap = el("span", "stat");
  wrap.append(el("span", "dim", t(key) + " "));
  const value = el("span", "hi");
  wrap.append(value);
  parent.append(wrap);
  return value;
}

export function mountTopbar(
  root: HTMLElement,
  getState: () => GameState,
  onSpeed: (speed: number) => void,
  onLang: (lang: Lang) => void,
): { update(speed: number): void } {
  const speeds = el("div", "speeds");
  const buttons = CONFIG.speeds.map((s) => {
    const ui = SPEED_UI[s]!;
    const b = el("button");
    b.type = "button";
    b.innerHTML = ICONS[ui.icon];
    b.title = t(ui.title);
    b.setAttribute("aria-label", t(ui.title));
    b.addEventListener("click", () => onSpeed(s));
    speeds.append(b);
    return { s, b };
  });
  const clock = el("span", "hi clock");
  root.append(speeds, clock);
  const cash = labelled(root, "top.cash");
  const net = labelled(root, "top.net");
  const power = labelled(root, "top.power");
  const gauge = el("span", "gauge");
  const gaugeFill = el("i");
  gauge.append(gaugeFill);
  power.parentElement!.append(gauge);
  const air = labelled(root, "top.air");
  const rep = labelled(root, "top.reputation");

  const langs = el("div", "langs");
  langs.title = t("top.lang");
  for (const l of ["fr", "en"] as const) {
    const b = el("button", l === getLang() ? "on" : "", l);
    b.type = "button";
    b.addEventListener("click", () => l !== getLang() && onLang(l));
    langs.append(b);
  }
  root.append(langs);

  return {
    update(speed: number) {
      const s = getState();
      for (const { s: v, b } of buttons) b.classList.toggle("on", v === speed);
      clock.textContent = fmtClock(s.minute);
      cash.textContent = fmtEur(s.cash);
      const raw = netPerHour(s);
      const n = Math.abs(raw) < 0.005 ? 0 : raw;
      net.textContent = `${n >= 0 ? "+" : ""}${fmtEurRate(n)}`;
      net.className = n >= 0 ? "cold" : "alert";
      const used = usedKw(s.site);
      power.textContent = `${fmtKw(used)} / ${fmtKw(s.site.capKw)}`;
      const ratio = s.site.capKw > 0 ? used / s.site.capKw : 0;
      gaugeFill.style.width = `${Math.min(100, ratio * 100)}%`;
      gaugeFill.classList.toggle("alert", ratio > CONFIG.display.powerAlertRatio);
      const room = s.site.rooms[0];
      const a = room ? airTemp(room) : CONFIG.heat.ambient;
      air.textContent = fmtTemp(a);
      const d = CONFIG.display;
      air.className = a > d.airAlertC ? "alert" : a > d.airWarnC ? "heat" : "hi";
      rep.textContent = fmtPct(s.reputation);
    },
  };
}
