// The pressure on a running business. Times in game minutes, money in euros.
export const RENT = { perHour: 30, perRackHour: 5, freeMinutes: 24 * 60 }; // the first day is free

export const EVENTS = {
  everyMinutes: [3 * 60, 7 * 60] as [number, number], // between two events
  // warning time before it starts, and how long it lasts
  heatwave: { lead: 120, lasts: [3 * 60, 5 * 60] as [number, number], ambient: 14, leak: 5, airing: { minutes: 180, leak: 10 } }, // airing: the room is vented once it ends
  powercut: { lead: 60, lasts: [30, 90] as [number, number], freezeChance: 0.2 },
  ddos: { lead: 0, lasts: [2 * 60, 3 * 60] as [number, number], filterPrice: 500, filterMinutes: 15 },
  spike: { lead: 30, lasts: [2 * 60, 4 * 60] as [number, number], spareShare: 2, mood: 2, moodShort: -4 },
  upsMinutes: 60, // what each battery set holds the room up for
};
