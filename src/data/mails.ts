// Support mails: how often clients write for nothing, how long they wait, and
// what each answer does to their satisfaction (real: there is a problem).
export const MAILS = {
  falsePerHour: 1 / 200, // per contract
  slowPerHour: 1 / 8, // per contract with a throttled server
  deadlineMinutes: 180,
  creditHours: 2, // a gesture costs this many hours of the contract
  ack: { real: 4, false: -3 },
  credit: { real: 10, false: 3 },
  deny: { real: -15, false: 5 },
  ignore: { real: -12, false: -6 },
  repCaught: -4,
  repFirm: 0.5,
  repIgnored: -2,
};
