import type { ServerKind } from "./equipment";

// Breakdowns. Times are in game minutes; rates are per exposed item and per hour.
export const FAULTS = {
  freezePerHour: 1 / 200, // a server hangs: a reboot brings it back
  partPerHour: 1 / 800, // a disk or a power supply dies: it must be replaced
  climPerHour: 1 / 500,
  warmFactor: 2, // servers in a warm rack break this much more often
  hotFactor: 5, // and in a throttled one
  rebootMinutes: 20,
  replaceMinutes: 60,
  climRepairMinutes: 90,
  partPrice: { web: 200, storage: 300, gpu: 900 } as Record<ServerKind, number>,
  climPrice: 600,
  fleetPerFactor: 100, // every this many servers sold, breakdowns come once more as often
  moveMinutes: 30, // a server moved to another rack is off this long
  tidyRepairFactor: 0.5, // repairs on a gathered contract go this much faster
  toleranceMinutes: 60, // a client puts up with an outage this long before penalties
} as const;

// How each client feels about its contract, 0 to 100.
export const SATISFACTION = {
  start: 100,
  perDownHour: -20, // with the whole contract down; a part of it counts in proportion
  perMissingHour: -30,
  perHotHour: -8,
  perSlowHour: -5,
  perGoodHour: 0.5,
  leaveBelow: 20, // the client cancels
  happy: 80,
  unhappy: 50,
  // reputation when the contract ends
  repHappy: 1.5,
  repOk: 0.5,
  repUnhappy: -6,
  repLeft: -8,
} as const;
