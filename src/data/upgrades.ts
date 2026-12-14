// Investments, and the demanding contracts. unlock: servers under contract
// needed before it can be bought; perHour: upkeep, paid for as long as owned.
export const UPGRADES = {
  monitoring: { price: 3000, perHour: 10, unlock: 4 },
  watchdog: { price: 2500, perHour: 6, unlock: 6 }, // per rack: hung servers reboot alone
  tech: { price: 1000, perHour: 60, unlock: 8, delayMinutes: 45 }, // each, one job at a time
  autoSupport: { price: 6000, perHour: 25, unlock: 12, delayMinutes: 10 },
  ups: { price: 8000, perHour: 8, unlock: 4 }, // each set adds EVENTS.upsMinutes
  antiDdos: { price: 5000, perHour: 20, unlock: 8 },
  sparePrice: 300,
  spareReplaceMinutes: 15, // fitting a part already on the shelf
  sla: { chance: 0.25, pay: 1.5, toleranceMinutes: 20, penaltyRatio: 10 }, // "99,9 %" offers
};
