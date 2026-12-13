import { en } from "./en";
import { fr, type Key } from "./fr";

export type Lang = "fr" | "en";
export type { Key };

const DICTS: Record<Lang, Record<Key, string>> = { fr, en };
const LOCALES: Record<Lang, string> = { fr: "fr-FR", en: "en-GB" };

let lang: Lang = "fr";
let fmt = makeFormats("fr");

function makeFormats(l: Lang) {
  const loc = LOCALES[l];
  return {
    eur: new Intl.NumberFormat(loc, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }),
    eurRate: new Intl.NumberFormat(loc, { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    kw: new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }),
    temp: new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    pct: new Intl.NumberFormat(loc, { style: "percent", maximumFractionDigits: 0 }),
  };
}

export function setLang(l: Lang): void {
  lang = l;
  fmt = makeFormats(l);
}

export function getLang(): Lang {
  return lang;
}

export function t(key: Key): string {
  return DICTS[lang][key];
}

export function fmtEur(v: number): string {
  return fmt.eur.format(v);
}

// A cost or income per game hour, with cents.
export function fmtEurRate(v: number): string {
  return `${fmt.eurRate.format(v)}${DICTS[lang]["unit.perHour"]}`;
}

export function fmtKw(v: number): string {
  return `${fmt.kw.format(v)} kW`;
}

export function fmtTemp(v: number): string {
  return `${fmt.temp.format(v)} °C`;
}

// v is a percentage (0-100), e.g. reputation.
export function fmtPct(v: number): string {
  return fmt.pct.format(v / 100);
}

export function fmtClock(minutes: number): string {
  const m = Math.floor(minutes);
  const day = Math.floor(m / 1440) + 1;
  const hh = String(Math.floor((m % 1440) / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `${t("clock.day")}${day} ${hh}:${mm}`;
}
