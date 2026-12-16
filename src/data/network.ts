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
  slowEarns: 0.7, // a server answering slowly earns this share
};
