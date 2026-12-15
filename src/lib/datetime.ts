/**
 * Global Timestamp & DateTime Helper (`@/lib/datetime`)
 *
 * Isomorphic (safe in Server Components, API routes, Edge middleware, and Client Components).
 *
 * LinkBridge Timestamp Contract:
 * 1. UI -> API (`POST` / `PATCH`):
 *    Always send ISO-8601 with an explicit timezone offset (e.g. `2026-12-10T14:00:00+08:00`)
 *    via `combineDateAndTimeToIso()` or `toManilaIso()`.
 * 2. API -> Directus / MySQL (`vs_*` DATETIME columns):
 *    Persist Philippine Time (`Asia/Manila`, UTC+08:00) wall-clock strings
 *    (`YYYY-MM-DD HH:mm:ss`) via `nowDbManila()` or `toDbManilaTimestamp()`.
 *    (UTC-stored columns such as `vs_user.lock_until` should use `toUtcIso()` and `parseUtcDate()`.)
 
* 3. API -> Overlap Math / Email / Calendar Links:
 *    Always parse DB DATETIME values explicitly with `parseManilaDate()` (never raw `new Date(str)`)
 *    so UTC production hosts and local PH dev machines compute the exact same instant.
 
* 4. UI Display:
 *    Format with `formatDisplayDate`, `formatDisplayTime`, `formatDisplayDateTime`,
 *    `formatInterviewDateTime`, `formatChatDateTime`, or `formatRelativeTime`.
 */

export const APP_TIMEZONE = "Asia/Manila";
export const APP_UTC_OFFSET = "+08:00";
export const APP_UTC_OFFSET_MS = 8 * 60 * 60 * 1000;
export const APP_LOCALE = "en-PH";
export const APP_TIMEZONE_LABEL = "PHT";

export type DateInput = string | number | Date | null | undefined;

export interface DisplayFormatOptions {
  timeZone?: string;
  locale?: string;
  includeTimeZoneLabel?: boolean;
  fallback?: string;
}

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const NAIVE_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;
const EXPLICIT_TZ_RE = /(?:Z|[+-]\d{2}:?\d{2})$/i;
const TIME_ONLY_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function parseWithDefaultOffset(value: DateInput, defaultOffset: "+08:00" | "Z"): Date | null {
  if (value === null || value === undefined) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // 1. Date-only string: YYYY-MM-DD -> midnight in default offset
  const dateOnly = DATE_ONLY_RE.exec(trimmed);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    if (!isValidCalendarDate(Number(y), Number(m), Number(d))) return null;
    const parsed = new Date(`${y}-${m}-${d}T00:00:00${defaultOffset}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // 2. String already carries an explicit timezone (Z or +/-HH:MM)
  if (EXPLICIT_TZ_RE.test(trimmed)) {
    const normalized = trimmed.replace(" ", "T");
    const parsed = new Date(normalized);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // 3. Timezone-less DATETIME (e.g. MySQL/Directus "YYYY-MM-DD HH:mm:ss")
  const naive = NAIVE_DATETIME_RE.exec(trimmed);
  if (naive) {
    const [, y, m, d, hh, mm, ss = "00", ms] = naive;
    const hour = Number(hh);
    const minute = Number(mm);
    const second = Number(ss);
    if (
      !isValidCalendarDate(Number(y), Number(m), Number(d)) ||
      hour > 23 ||
      minute > 59 ||
      second > 59
    ) {
      return null;
    }
    const frac = ms ? `.${ms.padEnd(3, "0")}` : "";
    const parsed = new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}${frac}${defaultOffset}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // 4. Fallback for RFC-2822 or other standard formats
  const fallback = Date.parse(trimmed);
  return Number.isFinite(fallback) ? new Date(fallback) : null;
}

/**
 * Parses a timestamp into an exact `Date` instant.
 * Strings with an explicit offset (`Z` or `±HH:mm`) are honored as-is;
 * timezone-less MySQL/Directus `DATETIME` strings are treated explicitly as
 * `Asia/Manila` (`+08:00`), never host-local time.
 */
export function parseManilaDate(value: DateInput): Date | null {
  return parseWithDefaultOffset(value, APP_UTC_OFFSET);
}

/**
 * Parses a UTC-stored timestamp (such as `vs_user.lock_until`) into a `Date`.
 * Timezone-less strings are treated explicitly as UTC (`Z`), never host-local time.
 */
export function parseUtcDate(value: DateInput): Date | null {
  return parseWithDefaultOffset(value, "Z");
}

export function parseManilaTimestampMs(value: DateInput): number | null {
  const d = parseManilaDate(value);
  return d ? d.getTime() : null;
}

export function parseUtcTimestampMs(value: DateInput): number | null {
  const d = parseUtcDate(value);
  return d ? d.getTime() : null;
}

function formatShiftedManilaParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  // Philippines does not observe DST, so Asia/Manila is permanently UTC+08:00.
  const shifted = new Date(date.getTime() + APP_UTC_OFFSET_MS);
  return {
    year: String(shifted.getUTCFullYear()).padStart(4, "0"),
    month: String(shifted.getUTCMonth() + 1).padStart(2, "0"),
    day: String(shifted.getUTCDate()).padStart(2, "0"),
    hour: String(shifted.getUTCHours()).padStart(2, "0"),
    minute: String(shifted.getUTCMinutes()).padStart(2, "0"),
    second: String(shifted.getUTCSeconds()).padStart(2, "0"),
  };
}

/**
 * Current instant formatted as a Manila wall-clock MySQL `DATETIME` string
 * (`YYYY-MM-DD HH:mm:ss`) for Directus `created_at` / `updated_at` writes.
 */
export function nowDbManila(): string {
  return toDbManilaTimestamp(new Date()) as string;
}

/**
 * Current instant formatted as an unambiguous Manila ISO-8601 string
 * (`YYYY-MM-DDTHH:mm:ss+08:00`).
 */
export function nowManilaIso(): string {
  return toManilaIso(new Date()) as string;
}

/**
 * Converts any valid date input into the MySQL/Directus Manila wall-clock
 * format (`YYYY-MM-DD HH:mm:ss`). Returns `null` if invalid.
 */
export function toDbManilaTimestamp(value: DateInput): string | null {
  const date = parseManilaDate(value);
  if (!date) return null;
  const p = formatShiftedManilaParts(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/**
 * Converts any valid date input into an unambiguous ISO-8601 string with
 * explicit `+08:00` offset (`YYYY-MM-DDTHH:mm:ss+08:00`).
 * Use this for API POST/PATCH payloads and JSON responses.
 */
export function toManilaIso(value: DateInput): string | null {
  const date = parseManilaDate(value);
  if (!date) return null;
  const p = formatShiftedManilaParts(date);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${APP_UTC_OFFSET}`;
}

/**
 * Converts any valid date input into a UTC ISO-8601 string (`...Z`).
 */
export function toUtcIso(value: DateInput): string | null {
  const date = parseManilaDate(value);
  return date ? date.toISOString() : null;
}

/**
 * Combines form `<input type="date">` (`YYYY-MM-DD`) and `<input type="time">`
 * (`HH:mm` or `HH:mm:ss`) into an unambiguous ISO-8601 string with offset
 * (`YYYY-MM-DDTHH:mm:ss+08:00`) for posting to API routes.
 */
export function combineDateAndTimeToIso(
  dateStr: string,
  timeStr: string,
  offset: string = APP_UTC_OFFSET
): string | null {
  const dMatch = DATE_ONLY_RE.exec((dateStr ?? "").trim());
  const tMatch = TIME_ONLY_RE.exec((timeStr ?? "").trim());
  if (!dMatch || !tMatch) return null;

  const [, y, m, d] = dMatch;
  const [, hh, mm, ss = "00"] = tMatch;
  if (
    !isValidCalendarDate(Number(y), Number(m), Number(d)) ||
    Number(hh) > 23 ||
    Number(mm) > 59 ||
    Number(ss) > 59
  ) {
    return null;
  }

  const candidate = `${y}-${m}-${d}T${hh}:${mm}:${ss}${offset}`;
  return Number.isNaN(Date.parse(candidate)) ? null : candidate;
}

/**
 * Splits a stored timestamp into Manila `{ date: "YYYY-MM-DD", time: "HH:mm" }`
 * for pre-filling HTML date and time form inputs (e.g., Reschedule Interview).
 */
export function splitManilaDateAndTime(
  value: DateInput
): { date: string; time: string } | null {
  const date = parseManilaDate(value);
  if (!date) return null;
  const p = formatShiftedManilaParts(date);
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${p.hour}:${p.minute}`,
  };
}

function resolveTimezoneSuffix(timeZone: string): string {
  return timeZone === APP_TIMEZONE ? APP_TIMEZONE_LABEL : timeZone;
}

/**
 * Formats a date for UI display (e.g. `Dec 10, 2026` or `Thu, Dec 10, 2026`).
 */
export function formatDisplayDate(
  value: DateInput,
  options?: {
    timeZone?: string;
    locale?: string;
    weekday?: "short" | "long";
    month?: "short" | "long";
    fallback?: string;
  }
): string {
  const date = parseManilaDate(value);
  if (!date) return options?.fallback ?? (typeof value === "string" ? value : "");
  const timeZone = options?.timeZone ?? APP_TIMEZONE;
  const locale = options?.locale ?? APP_LOCALE;

  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: options?.weekday,
    year: "numeric",
    month: options?.month ?? "short",
    day: "numeric",
  }).format(date);
}

/**
 * Formats a time for UI display (e.g. `2:00 PM` or `2:00 PM PHT`).
 */
export function formatDisplayTime(
  value: DateInput,
  options?: DisplayFormatOptions
): string {
  const date = parseManilaDate(value);
  if (!date) return options?.fallback ?? (typeof value === "string" ? value : "");
  const timeZone = options?.timeZone ?? APP_TIMEZONE;
  const locale = options?.locale ?? APP_LOCALE;

  const formatted = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  return options?.includeTimeZoneLabel
    ? `${formatted} ${resolveTimezoneSuffix(timeZone)}`
    : formatted;
}

/**
 * Formats a date and time for UI display (e.g. `Dec 10, 2026, 2:00 PM`).
 */
export function formatDisplayDateTime(
  value: DateInput,
  options?: DisplayFormatOptions
): string {
  const date = parseManilaDate(value);
  if (!date) return options?.fallback ?? (typeof value === "string" ? value : "");
  const timeZone = options?.timeZone ?? APP_TIMEZONE;
  const locale = options?.locale ?? APP_LOCALE;

  const formatted = new Intl.DateTimeFormat(locale, {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  return options?.includeTimeZoneLabel
    ? `${formatted} ${resolveTimezoneSuffix(timeZone)}`
    : formatted;
}

/**
 * Formats scheduled event timestamps for interview UIs, emails, notifications,
 * and conflict errors (e.g. `Thu, Dec 10, 2026 at 2:00 PM PHT`).
 */
export function formatInterviewDateTime(
  value: DateInput,
  options?: DisplayFormatOptions & { weekday?: "short" | "long"; month?: "short" | "long" }
): string {
  const date = parseManilaDate(value);
  if (!date) return options?.fallback ?? (typeof value === "string" ? value : "");
  const timeZone = options?.timeZone ?? APP_TIMEZONE;
  const locale = options?.locale ?? "en-US";
  const includeTz = options?.includeTimeZoneLabel ?? true;

  const datePart = formatDisplayDate(date, {
    timeZone,
    locale,
    weekday: options?.weekday ?? "short",
    month: options?.month ?? "short",
  });
  const timePart = formatDisplayTime(date, {
    timeZone,
    locale,
    includeTimeZoneLabel: includeTz,
  });

  return `${datePart} at ${timePart}`;
}

function getDayKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Formats chat/message timestamps (`Today, 2:00 PM`, `Yesterday, 2:00 PM`,
 * `Dec 10, 2:00 PM`, or `Dec 10, 2025, 2:00 PM` for prior years).
 */
export function formatChatDateTime(
  value: DateInput,
  options?: { timeZone?: string; locale?: string; now?: DateInput; fallback?: string }
): string {
  const date = parseManilaDate(value);
  if (!date) return options?.fallback ?? (typeof value === "string" ? value : "");
  const timeZone = options?.timeZone ?? APP_TIMEZONE;
  const locale = options?.locale ?? "en-US";
  const now = parseManilaDate(options?.now) ?? new Date();

  const timePart = formatDisplayTime(date, { timeZone, locale });
  const msgDayKey = getDayKeyInTimeZone(date, timeZone);
  const todayKey = getDayKeyInTimeZone(now, timeZone);
  const yesterdayKey = getDayKeyInTimeZone(new Date(now.getTime() - 24 * 60 * 60 * 1000), timeZone);

  if (msgDayKey === todayKey) return `Today, ${timePart}`;
  if (msgDayKey === yesterdayKey) return `Yesterday, ${timePart}`;

  const msgYear = msgDayKey.slice(0, 4);
  const nowYear = todayKey.slice(0, 4);
  const datePart = new Intl.DateTimeFormat(locale, {
    timeZone,
    month: "short",
    day: "numeric",
    ...(msgYear !== nowYear ? { year: "numeric" } : {}),
  }).format(date);

  return `${datePart}, ${timePart}`;
}

/**
 * Formats compact relative timestamps for feeds & notifications
 * (`Just now`, `5m ago`, `2h ago`, `3d ago`, or formatted date if older than 7 days).
 */
export function formatRelativeTime(
  value: DateInput,
  options?: { now?: DateInput; timeZone?: string; locale?: string; fallback?: string }
): string {
  const date = parseManilaDate(value);
  if (!date) return options?.fallback ?? (typeof value === "string" ? value : "");
  const now = parseManilaDate(options?.now) ?? new Date();
  const diffMs = now.getTime() - date.getTime();

  if (diffMs < 0) {
    return formatDisplayDateTime(date, {
      timeZone: options?.timeZone,
      locale: options?.locale,
    });
  }

  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return formatDisplayDate(date, {
    timeZone: options?.timeZone,
    locale: options?.locale,
  });
}
