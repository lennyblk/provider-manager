export type ServerKind = "web" | "storage" | "gpu";

export interface ServerSpec {
  u: number;
  kw: number;
  price: number;
}

export const SERVERS: Record<ServerKind, ServerSpec> = {
  web: { u: 1, kw: 0.35, price: 1200 },
  storage: { u: 2, kw: 0.6, price: 1900 },
  gpu: { u: 4, kw: 3.2, price: 6500 },
};

// w and h: footprint on the floor, in dots.
export const RACK = { u: 42, price: 800, w: 6, h: 11 } as const;

// range: radius in dots, from the clim's centre.
export const CLIM = { kw: 5, coolKw: 20, range: 12, price: 4000, w: 3, h: 3 } as const;

export const GRID_UPGRADE = { addKw: 24, price: 6000 } as const;
