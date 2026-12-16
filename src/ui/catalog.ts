import { CLIM, GRID_UPGRADE, RACK, SERVERS } from "../data/equipment";
import type { Key } from "../i18n";
import { NET } from "../data/network";
import type { Placed } from "../sim/actions";
import { rackKw, rackU } from "../sim/power";
import type { ICONS } from "./icons";

export type ItemId = "rack" | "web" | "storage" | "gpu" | "switch" | "clim" | "grid";
export type Category = "racks" | "servers" | "network" | "cooling" | "power";

export interface CatalogItem {
  id: ItemId;
  category: Category;
  icon: keyof typeof ICONS;
  price: number;
  u: number | null; // U taken (servers) or offered (rack)
  kw: number; // kW drawn, or added to the capacity for the grid upgrade
  heatKw: number; // all the power a server draws turns into heat
  coolKw: number | null;
}

export const CATEGORIES: readonly Category[] = ["racks", "servers", "network", "cooling", "power"];

const server = (id: "web" | "storage" | "gpu"): CatalogItem => ({
  id,
  category: "servers",
  icon: id,
  price: SERVERS[id].price,
  u: SERVERS[id].u,
  kw: SERVERS[id].kw,
  heatKw: SERVERS[id].kw,
  coolKw: null,
});

export const CATALOG: readonly CatalogItem[] = [
  { id: "rack", category: "racks", icon: "rack", price: RACK.price, u: RACK.u, kw: 0, heatKw: 0, coolKw: null },
  server("web"),
  server("storage"),
  server("gpu"),
  { id: "switch", category: "network", icon: "switch", price: NET.switch.price, u: null, kw: 0, heatKw: 0, coolKw: null },
  { id: "clim", category: "cooling", icon: "clim", price: CLIM.price, u: null, kw: CLIM.kw, heatKw: 0, coolKw: CLIM.coolKw },
  { id: "grid", category: "power", icon: "grid", price: GRID_UPGRADE.price, u: null, kw: GRID_UPGRADE.addKw, heatKw: 0, coolKw: null },
];

export function itemKeys(id: ItemId): { name: Key; role: Key; desc: Key } {
  return { name: `item.${id}.name`, role: `item.${id}.role`, desc: `item.${id}.desc` };
}

// Catalog entry for equipment already placed, with a rack's live load.
export function placedItem(p: Placed): CatalogItem {
  const base = CATALOG.find((i) => i.id === p.kind)!;
  if (p.kind !== "rack") return base;
  const kw = rackKw(p.rack);
  return { ...base, u: rackU(p.rack), kw, heatKw: kw };
}
