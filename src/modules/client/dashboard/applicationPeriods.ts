import type { ChartDataPoint, HiringOverviewChartData } from "./types";

const dayMs = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

// Directus returns both Manila wall times and timestamps with an explicit offset.
export function manilaDay(value?: string | null) {
  if (!value) return "";
  const stamp = value.replace(" ", "T");
  const ms = Date.parse(stamp.length === 10 ? stamp + "T00:00:00+08:00"
    : /(?:Z|[+-]\d\d:?\d\d)$/i.test(stamp) ? stamp : stamp + "+08:00");
  return Number.isFinite(ms) ? isoDay(ms + 8 * 3_600_000) : "";
}

export function applicationPeriods(
  applications: { applied_at?: string; application_status: string }[],
  interviews: { scheduled_at: string }[],
  now: Date
): HiringOverviewChartData {
  const today = Date.parse(manilaDay(now.toISOString()));
  const daily = new Map<string, { applications: number; shortlisted: number; interviews: number }>();
  function day(key: string) {
    let row = daily.get(key);
    if (!row) {
      row = { applications: 0, shortlisted: 0, interviews: 0 };
      daily.set(key, row);
    }
    return row;
  }
  for (const app of applications) {
    const row = day(manilaDay(app.applied_at));
    row.applications++;
    if (app.application_status === "SHORTLISTED") row.shortlisted++;
  }
  for (const interview of interviews) day(manilaDay(interview.scheduled_at)).interviews++;

  function period(start: number, end: number, format: Intl.DateTimeFormatOptions): ChartDataPoint {
    const point = {
      label: new Date(start).toLocaleDateString("en-US", { ...format, timeZone: "UTC" }),
      from: isoDay(start), to: isoDay(end),
      applications: 0, shortlisted: 0, interviews: 0,
    };
    for (let date = start; date <= end; date += dayMs) {
      const row = daily.get(isoDay(date));
      if (!row) continue;
      point.applications += row.applications;
      point.shortlisted += row.shortlisted;
      point.interviews += row.interviews;
    }
    return point;
  }
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(today);
    const month = date.getUTCMonth() - 5 + index;
    const start = Date.UTC(date.getUTCFullYear(), month, 1);
    const end = Date.UTC(date.getUTCFullYear(), month + 1, 0);
    return period(start, Math.min(today, end), { month: "short" });
  });
  return {
    "7d": Array.from({ length: 7 }, (_, index) => {
      const date = today - (6 - index) * dayMs;
      return period(date, date, { weekday: "short" });
    }),
    "30d": [28, 21, 14, 7, 0].map((offset) =>
      period(today - Math.min(29, offset + 6) * dayMs, today - offset * dayMs, { month: "short", day: "numeric" })),
    "3m": months.slice(-3),
    "6m": months,
  };
}

export function periodLink(point: ChartDataPoint) {
  return "/linkbridge/client/applicants?status=ALL&from=" + point.from + "&to=" + point.to;
}
