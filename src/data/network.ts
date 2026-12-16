import type { ServerKind } from "./equipment";

// The room's network. Bandwidth in Gbit/s.
export const NET = {
  // what a server under contract pushes through its rack's cable
  gbps: { web: 1.2, storage: 3, gpu: 2 } as Record<ServerKind, number>,
  boxPorts: 4, // racks the network box can take by itself
  boxLink: 10, // cable from the box to a rack
  switchLink: 16, // cable from a switch to a rack
  switchPorts: 6,
  uplink: 40, // cable from a switch to the box, shared by its racks
  switch: { price: 2500, w: 5, h: 3 },
  upgrade: { price: 4000, ports: 8, uplink: 100, link: 25 }, // a better switch, in place
  ddosGbps: 30, // what an attack pours onto the cables of its target
  firewallPrice: 1500, // per rack: drops the flood before its cable
  slowEarns: 0.7, // a server answering slowly earns this share
  // latency of a server: cable length, a switch in the way, U stacked above it
  msPerDot: 0.25,
  msPerHop: 2,
  msPerU: 0.5,
  // some web offers ask for a low latency and pay more for it
  demand: { chance: 0.35, maxMs: [7, 10] as [number, number], pay: 1.25 },
};
