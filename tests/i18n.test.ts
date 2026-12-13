import { afterEach, describe, expect, test } from "vitest";
import { fmtClock, fmtEur, fmtEurRate, fmtKw, fmtPct, fmtTemp, setLang, t } from "../src/i18n";
import { fr } from "../src/i18n/fr";
import { en } from "../src/i18n/en";

const norm = (s: string) => s.replace(/\s/g, " ");

afterEach(() => setLang("fr"));

describe("fr", () => {
  test("formats euros without decimals", () => {
    setLang("fr");
    expect(norm(fmtEur(12480.4))).toBe("12 480 €");
  });
  test("formats float kW sums without artifacts", () => {
    setLang("fr");
    expect(fmtKw(0.35 * 3)).toBe("1,05 kW");
  });
  test("formats temperature with one decimal", () => {
    setLang("fr");
    expect(norm(fmtTemp(27.44))).toBe("27,4 °C");
  });
  test("formats the game clock", () => {
    setLang("fr");
    expect(fmtClock(8 * 60 + 5)).toBe("j1 08:05");
    expect(fmtClock(1440 + 61)).toBe("j2 01:01");
  });
});

describe("en", () => {
  test("formats numbers in english", () => {
    setLang("en");
    expect(fmtEur(12480.4)).toBe("€12,480");
    expect(fmtKw(0.35 * 3)).toBe("1.05 kW");
    expect(norm(fmtTemp(27.44))).toBe("27.4 °C");
    expect(fmtClock(8 * 60 + 5)).toBe("d1 08:05");
  });
  test("t() follows the language", () => {
    setLang("en");
    expect(t("room.entry")).toBe(en["room.entry"]);
    setLang("fr");
    expect(t("room.entry")).toBe(fr["room.entry"]);
  });
});

test("both dictionaries have the same keys", () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
});

test("percentages follow the language", () => {
  setLang("fr");
  expect(norm(fmtPct(50))).toBe("50 %");
  setLang("en");
  expect(fmtPct(50)).toBe("50%");
});

test("hourly costs keep cents, so small bills do not round to zero", () => {
  setLang("fr");
  expect(norm(fmtEurRate(0.9))).toBe("0,90 €/h");
  setLang("en");
  expect(fmtEurRate(1.602)).toBe("€1.60/h");
});
