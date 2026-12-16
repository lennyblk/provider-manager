import type { ServerKind } from "./equipment";

// Contract economy. Times are in game minutes; money in euros.
export const CONTRACTS = {
  // what a client pays per dedicated server and per hour
  perServerHour: { web: 22, storage: 32, gpu: 120 } as Record<ServerKind, number>,
  // how many servers an offer asks for, at reputation 0 and 100
  count: { web: [1, 6], storage: [1, 4], gpu: [1, 3] } as Record<ServerKind, [number, number]>,
  days: [4, 10] as [number, number], // contract length, in game days
  replyMinutes: 6 * 60, // an offer waits this long for an answer
  graceMinutes: 2 * 60, // after signing, time to bring the servers online
  maxOffers: 4,
  offerEveryMinutes: 150, // mean time between offers at reputation 50
  penaltyRatio: 3, // a missing server costs this many times what it would earn
  breachHours: 24, // a client who leaves is owed this many hours of the contract
  tidyBonus: 0.1, // extra pay when a contract sits in as few racks as it can
  haggle: { base: 0.1, perReputation: 0.8, raise: 1.15, repRefused: -3 }, // chance of a yes, what it adds, what a no costs
  throttledRatio: 0.5, // a server in a throttled rack earns this share
  rep: {
    perMissingHour: -4, // whole contract, like the satisfaction figures
    perDownHour: -2,
    perOverdueHour: -4,
    perHotHour: -1,
    perSlowHour: -1,
    perHealthyContractHour: 0.08,
  },
  clients: [
    "atelier moreau", "boulangerie hugo", "cabinet laurent", "studio kappa", "lumen labs",
    "nord logistique", "petit marché", "orbis santé", "veloce", "maison garnier",
    "pixel forge", "agence brume", "terra data", "quanta ia", "les éditions lune",
  ],
} as const;
