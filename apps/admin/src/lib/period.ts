// The days of the dashboard. Every day is a day in the UK, and the first and last day are both included.

export const PERIODS = { today: "Today", yesterday: "Yesterday", "7days": "Last 7 days", "30days": "Last 30 days", "90days": "Last 90 days", year: "This year" } as const;
type Period = keyof typeof PERIODS | "custom";
const isPeriod = (v: unknown): v is keyof typeof PERIODS => typeof v === "string" && Object.hasOwn(PERIODS, v);

const DAY = 86_400_000;
const text = (time: number) => new Date(time).toISOString().slice(0, 10);
const isDay = (v: unknown): v is string => typeof v === "string" && /^[12]\d{3}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && text(Date.parse(v)) === v;

/** Days like "2027-01-02". problem: the custom days were not right, so the usual period is shown. */
export function readPeriod(asked: { period?: unknown; from?: unknown; to?: unknown }, now = new Date()): { period: Period; from: string; to: string; today: string; problem?: string } {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/London" }).format(now); // Swedish dates are written 2027-01-02
  const back = (days: number) => text(Date.parse(today) - days * DAY);
  const usual = { period: "30days" as const, from: back(29), to: today, today };
  if (asked.period === "custom") {
    if (isDay(asked.from) && isDay(asked.to) && asked.from <= asked.to) return { period: "custom", from: asked.from, to: asked.to, today };
    return { ...usual, problem: "Choose a first and a last day. The first day cannot be after the last one. These are the last 30 days." };
  }
  switch (isPeriod(asked.period) ? asked.period : "30days") {
    case "today": return { period: "today", from: today, to: today, today };
    case "yesterday": return { period: "yesterday", from: back(1), to: back(1), today };
    case "7days": return { period: "7days", from: back(6), to: today, today };
    case "90days": return { period: "90days", from: back(89), to: today, today };
    case "year": return { period: "year", from: `${today.slice(0, 4)}-01-01`, to: today, today };
    default: return usual;
  }
}

/** "2027-01-02" as "2 Jan 2027". */
export const dayText = (day: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(day));
