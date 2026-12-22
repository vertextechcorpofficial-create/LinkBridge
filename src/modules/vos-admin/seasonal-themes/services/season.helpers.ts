// src/modules/vos-admin/seasonal-themes/services/season.helpers.ts
import type { NextRequest } from "next/server";
import {
  compareSeasons,
  manilaDate,
  monthDayOf,
} from "../../../public/site-season/site-season.helpers";
import type { SiteSeasonRow } from "../../../public/site-season/types";
import type {
  AdminSeasonRecord,
  SeasonOverlapWarning,
  SeasonStatus,
} from "../types/season.types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function getPHDateTimeString(): string {
  const now = new Date();
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);
}

export function extractRequestMeta(req: NextRequest): { ipAddress: string; userAgent: string } {
  const forwarded = req.headers.get("x-forwarded-for");
  const ipAddress = forwarded
    ? forwarded.split(",")[0]!.trim()
    : req.headers.get("x-real-ip") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";
  return { ipAddress, userAgent };
}

export function toPositiveId(raw: string): number | null {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function isTableMissingError(status: number, error: string): boolean {
  const lower = (error || "").toLowerCase();
  return (
    status === 403 ||
    status === 404 ||
    lower.includes("doesn't exist") ||
    lower.includes("not found") ||
    lower.includes("permission") ||
    lower.includes("unknown collection")
  );
}

function manilaYmd(now: Date): string {
  const d = manilaDate(now);
  return `${String(d.year).padStart(4, "0")}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

export function isSeasonExpired(
  season: Pick<AdminSeasonRecord, "end_date" | "recurs_yearly">,
  now: Date = new Date()
): boolean {
  if (season.recurs_yearly) return false;
  const end = season.end_date.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return false;
  return end < manilaYmd(now);
}

export function getSeasonStatus(
  season: Pick<AdminSeasonRecord, "season_key" | "is_active" | "is_pinned" | "end_date" | "recurs_yearly">,
  liveSeasonKey: string | null,
  now: Date = new Date()
): SeasonStatus {
  if (!season.is_active) return "inactive";
  if (season.is_pinned && liveSeasonKey === season.season_key) return "pinned";
  if (liveSeasonKey && season.season_key === liveSeasonKey) return "live";
  if (isSeasonExpired(season, now)) return "expired";
  return "scheduled";
}

function formatMonthDay(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  if (!m) return ymd;
  const monthIdx = Number(m[2]) - 1;
  return `${MONTHS[monthIdx] ?? m[2]} ${Number(m[3])}`;
}

export function formatSeasonWindow(
  season: Pick<AdminSeasonRecord, "start_date" | "end_date" | "recurs_yearly">
): string {
  if (season.recurs_yearly) {
    return `${formatMonthDay(season.start_date)} – ${formatMonthDay(season.end_date)} (yearly)`;
  }
  return `${season.start_date} – ${season.end_date}`;
}

/** Splits a yearly MMDD range into 1 or 2 non-wrapping intervals within [101, 1231]. */
function yearlyIntervals(startMd: number, endMd: number): Array<[number, number]> {
  return startMd <= endMd
    ? [[startMd, endMd]]
    : [
        [startMd, 1231],
        [101, endMd],
      ];
}

function intervalsOverlap(a: [number, number], b: [number, number]): boolean {
  return a[0] <= b[1] && b[0] <= a[1];
}

function oneOffYearlyIntervals(startYmd: string, endYmd: string): Array<[number, number]> {
  const startMd = monthDayOf(startYmd);
  const endMd = monthDayOf(endYmd);
  if (Number.isNaN(startMd) || Number.isNaN(endMd)) return [];

  const startMs = Date.parse(`${startYmd.slice(0, 10)}T00:00:00Z`);
  const endMs = Date.parse(`${endYmd.slice(0, 10)}T00:00:00Z`);
  if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
    const spanDays = Math.floor((endMs - startMs) / 86_400_000) + 1;
    if (spanDays >= 365) return [[101, 1231]];
  }

  return yearlyIntervals(startMd, endMd);
}

/** Checks whether two active seasons can ever fall on the same calendar day. */
export function seasonsOverlap(a: AdminSeasonRecord, b: AdminSeasonRecord): boolean {
  if (!a.recurs_yearly && !b.recurs_yearly) {
    return a.start_date <= b.end_date && b.start_date <= a.end_date;
  }
  const aStart = monthDayOf(a.start_date);
  const aEnd = monthDayOf(a.end_date);
  const bStart = monthDayOf(b.start_date);
  const bEnd = monthDayOf(b.end_date);
  if ([aStart, aEnd, bStart, bEnd].some(Number.isNaN)) return false;

  const aInts = a.recurs_yearly
    ? yearlyIntervals(aStart, aEnd)
    : oneOffYearlyIntervals(a.start_date, a.end_date);
  const bInts = b.recurs_yearly
    ? yearlyIntervals(bStart, bEnd)
    : oneOffYearlyIntervals(b.start_date, b.end_date);
  return aInts.some((ai) => bInts.some((bi) => intervalsOverlap(ai, bi)));
}

/**
 * Maps each active season_id to overlap notices naming which season wins under
 * compareSeasons (priority asc -> latest start -> lowest season_id).
 */
export function buildOverlapWarnings(
  seasons: readonly AdminSeasonRecord[],
  now: Date = new Date()
): Map<number, SeasonOverlapWarning[]> {
  const active = seasons.filter(
    (s) => s.is_active && !s.deleted_at && !isSeasonExpired(s, now)
  );
  const map = new Map<number, SeasonOverlapWarning[]>();

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i]!;
      const b = active[j]!;
      if (!seasonsOverlap(a, b)) continue;

      const winner = compareSeasons(a as SiteSeasonRow, b as SiteSeasonRow) <= 0 ? a : b;
      const listA = map.get(a.season_id) ?? [];
      listA.push({
        otherSeasonId: b.season_id,
        otherSeasonName: b.season_name,
        winnerSeasonId: winner.season_id,
        winnerName: winner.season_name,
      });
      map.set(a.season_id, listA);

      const listB = map.get(b.season_id) ?? [];
      listB.push({
        otherSeasonId: a.season_id,
        otherSeasonName: a.season_name,
        winnerSeasonId: winner.season_id,
        winnerName: winner.season_name,
      });
      map.set(b.season_id, listB);
    }
  }
  return map;
}
