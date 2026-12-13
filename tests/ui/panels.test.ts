import { afterEach, expect, test } from "vitest";
import { addServer, placeClim, placeRack, objectAt } from "../../src/sim/actions";
import { createGameState } from "../../src/sim/state";
import { isRemovePress } from "../../src/ui/leftpanel";
import { logLine } from "../../src/ui/rightpanel";
import { placedItem } from "../../src/ui/catalog";
import { setLang } from "../../src/i18n";

afterEach(() => setLang("fr"));

test("only a single left press removes a server, not the second press of a double click", () => {
  expect(isRemovePress({ button: 0, detail: 1 })).toBe(true);
  expect(isRemovePress({ button: 0, detail: 2 })).toBe(false);
  expect(isRemovePress({ button: 2, detail: 1 })).toBe(false);
});

test("the hover card of a placed rack shows what it really draws and heats", () => {
  const s = createGameState();
  const room = s.site.rooms[0]!;
  placeRack(s, room, 1, 1);
  for (const k of ["gpu", "web", "web"] as const) addServer(s, room, 1, 1, k);
  const item = placedItem(objectAt(room, 1, 1)!);
  expect(item.id).toBe("rack");
  expect(item.kw).toBeCloseTo(3.9);
  expect(item.heatKw).toBeCloseTo(3.9);
  expect(item.u).toBe(6);
  placeClim(s, room, 10, 3);
  expect(placedItem(objectAt(room, 10, 3)!)).toMatchObject({ id: "clim", kw: 5, coolKw: 20 });
});

test("a hot-rack log line names the rack by its number, without the 8U of the item name", () => {
  const line = logLine({ minute: 500, code: "rack-hot", ref: 17 });
  expect(line.text).toBe("baie n°17 · au-dessus de 35 °C, bridée");
  expect(line.cls).toBe("alert");
  setLang("en");
  expect(logLine({ minute: 500, code: "rack-ok", ref: 3 }).text).toBe("rack #3 · back under 35 °C");
  expect(logLine({ minute: 500, code: "cash", ref: 0 })).toEqual({ text: "not enough cash", cls: "heat" });
  expect(logLine({ minute: 500, code: "contract-late", ref: 9, name: "veloce" })).toEqual({ text: "veloce · contract late, penalties", cls: "alert" });
  expect(logLine({ minute: 500, code: "contract-signed", ref: 9, name: "veloce" }).cls).toBe("cold");
});
