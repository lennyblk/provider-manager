import { afterEach, expect, test } from "vitest";
import { CATALOG, CATEGORIES, itemKeys } from "../src/ui/catalog";
import { ICONS } from "../src/ui/icons";
import { setLang, t, type Lang } from "../src/i18n";

afterEach(() => setLang("fr"));

const item = (id: string) => CATALOG.find((i) => i.id === id)!;

test("the toolbar lists the seven items in order, in five categories", () => {
  expect(CATALOG.map((i) => i.id)).toEqual(["rack", "web", "storage", "gpu", "switch", "clim", "grid"]);
  expect(CATEGORIES).toEqual(["racks", "servers", "network", "cooling", "power"]);
  expect(CATALOG.map((i) => i.category)).toEqual(["racks", "servers", "servers", "servers", "network", "cooling", "power"]);
});

test("items carry the design's numbers", () => {
  expect(item("gpu")).toMatchObject({ price: 6500, u: 4, kw: 3.2, heatKw: 3.2, coolKw: null });
  expect(item("web")).toMatchObject({ price: 1200, u: 1, kw: 0.35, heatKw: 0.35 });
  expect(item("clim")).toMatchObject({ price: 4000, u: null, kw: 5, heatKw: 0, coolKw: 20 });
  expect(item("rack")).toMatchObject({ price: 800, u: 8, kw: 0, heatKw: 0 });
  expect(item("grid")).toMatchObject({ price: 6000, u: null, kw: 24, heatKw: 0 });
});

test("every item has an icon and texts in both languages", () => {
  for (const lang of ["fr", "en"] as Lang[]) {
    setLang(lang);
    for (const i of CATALOG) {
      expect(ICONS[i.icon]).toContain("<svg");
      const k = itemKeys(i.id);
      for (const key of [k.name, k.role, k.desc]) expect(t(key).length).toBeGreaterThan(0);
    }
  }
  expect(ICONS.select).toContain("<svg");
  expect(ICONS.demolish).toContain("<svg");
});
