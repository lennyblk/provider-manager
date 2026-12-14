import type { ServerKind } from "./equipment";

// Breakdowns. Times are in game minutes; rates are per exposed item and per hour.
export const FAULTS = {
  freezePerHour: 1 / 48, // a server hangs: a reboot brings it back
  partPerHour: 1 / 240, // a disk or a power supply dies: it must be replaced
  climPerHour: 1 / 200,
  hotFactor: 4, // servers in a throttled rack break this much more often
  rebootMinutes: 20,
  replaceMinutes: 60,
  climRepairMinutes: 90,
  partPrice: { web: 200, storage: 300, gpu: 900 } as Record<ServerKind, number>,
  climPrice: 600,
  moveMinutes: 30, // a server moved to another rack is off this long
  tidyRepairFactor: 0.5, // repairs on a gathered contract go this much faster
  toleranceMinutes: 120, // a client puts up with an outage this long before penalties
} as const;

// How each client feels about its contract, 0 to 100.
export const SATISFACTION = {
  start: 100,
  perDownServerHour: -8,
  perMissingServerHour: -8,
  perHotServerHour: -2,
  perGoodHour: 1,
  leaveBelow: 20, // the client cancels
  happy: 80,
  unhappy: 50,
  // reputation when the contract ends
  repHappy: 2,
  repOk: 1,
  repUnhappy: -3,
  repLeft: -5,
} as const;
