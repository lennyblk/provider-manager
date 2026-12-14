// What the player can invest in, and the demanding contracts.
export const UPGRADES = {
  monitoringPrice: 1500,
  sparePrice: 300,
  spareReplaceMinutes: 15, // fitting a part already on the shelf
  tech: { perHour: 12, delayMinutes: 30 }, // he gets to a breakdown after a while
  sla: { chance: 0.25, pay: 1.5, toleranceMinutes: 30, penaltyRatio: 4 }, // "99,9 %" offers
};
