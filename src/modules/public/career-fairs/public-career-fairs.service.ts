// src/modules/public/career-fairs/public-career-fairs.service.ts
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import { APP_TIMEZONE, nowDbManila } from "@/lib/datetime";
import type {
  PublicPlatformFairCard,
  PublicPlatformFairFormat,
  PublicPlatformFairStatus,
} from "./types";

interface RawCareerFairEventRow {
  event_id?: unknown;
  slug?: unknown;
  title?: unknown;
  description?: unknown;
  event_format?: unknown;
  venue_address?: unknown;
  registration_opens_at?: unknown;
  starts_at?: unknown;
  ends_at?: unknown;
  timezone?: unknown;
  event_status?: unknown;
  max_booths?: unknown;
  max_attendees?: unknown;
}

const ENTITY_MAP: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

/**
 * Strips HTML markup from rich-text descriptions into plain summary copy.
 */
function stripHtmlToSummary(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/gi, (match) => ENTITY_MAP[match.toLowerCase()] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

function normalizePositiveInt(value: unknown): number | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function normalizeFormat(value: unknown): PublicPlatformFairFormat {
  if (value === "ONSITE" || value === "HYBRID") return value;
  return "ONLINE";
}

function normalizeStatus(value: unknown): PublicPlatformFairStatus {
  if (value === "LIVE" || value === "REGISTRATION_OPEN") return value;
  return "PUBLISHED";
}

async function fetchGeneralTimeZoneFallback(): Promise<string> {
  try {
    const rows = await directusItems<{ setting_value?: unknown }>("general_setting", {
      query: "filter[setting_key][_eq]=time_zone&fields=setting_value&limit=1",
    });
    const tz = rows[0]?.setting_value;
    if (typeof tz === "string" && tz.trim().length > 0) {
      return tz.trim();
    }
  } catch {
    // Fallback cleanly to APP_TIMEZONE
  }
  return APP_TIMEZONE;
}

/**
 * Fetches upcoming & live publicly published platform-hosted career fairs
 * for the public landing showcase, enriched with confirmed booth & RSVP counts.
 */
export async function getPublicUpcomingPlatformFairs(
  limit = 6
): Promise<PublicPlatformFairCard[]> {
  const safeLimit = Math.min(12, Math.max(1, Math.floor(limit)));
  const nowPH = nowDbManila();

  const rawEvents = await directusItems<RawCareerFairEventRow>("vs_career_fair_event", {
    query:
      `filter[host_type][_eq]=PLATFORM` +
      `&filter[access_scope][_eq]=PUBLIC` +
      `&filter[event_status][_in]=PUBLISHED,REGISTRATION_OPEN,LIVE` +
      `&filter[ends_at][_gte]=${encodeURIComponent(nowPH)}` +
      `&sort=starts_at` +
      `&limit=${safeLimit}` +
      `&fields=event_id,slug,title,description,event_format,venue_address,registration_opens_at,starts_at,ends_at,timezone,event_status,max_booths,max_attendees`,
  });

  if (rawEvents.length === 0) return [];

  const eventIds = rawEvents
    .map((row) => normalizePositiveInt(row.event_id))
    .filter((id): id is number => id !== null);

  if (eventIds.length === 0) return [];

  const [approvedBooths, activeRsvps, defaultTimeZone] = await Promise.all([
    directusItemsWhereIn<{ event_id?: unknown; booth_status?: unknown }>(
      "vs_career_fair_booth",
      "event_id",
      eventIds,
      "event_id,booth_status",
      { extra: "filter[booth_status][_eq]=APPROVED" }
    ),
    directusItemsWhereIn<{ event_id?: unknown; rsvp_status?: unknown }>(
      "vs_career_fair_rsvp",
      "event_id",
      eventIds,
      "event_id,rsvp_status",
      { extra: "filter[rsvp_status][_in]=REGISTERED,ATTENDED" }
    ),
    fetchGeneralTimeZoneFallback(),
  ]);

  const boothCountByEvent = new Map<number, number>();
  for (const row of approvedBooths) {
    const eid = normalizePositiveInt(row.event_id);
    if (eid !== null) {
      boothCountByEvent.set(eid, (boothCountByEvent.get(eid) ?? 0) + 1);
    }
  }

  const rsvpCountByEvent = new Map<number, number>();
  for (const row of activeRsvps) {
    const eid = normalizePositiveInt(row.event_id);
    if (eid !== null) {
      rsvpCountByEvent.set(eid, (rsvpCountByEvent.get(eid) ?? 0) + 1);
    }
  }

  const cards: PublicPlatformFairCard[] = [];
  for (const row of rawEvents) {
    const eventId = normalizePositiveInt(row.event_id);
    if (eventId === null) continue;

    const maxAttendees = normalizePositiveInt(row.max_attendees);
    const registeredCount = rsvpCountByEvent.get(eventId) ?? 0;
    const spotsRemaining =
      maxAttendees !== null ? Math.max(0, maxAttendees - registeredCount) : null;

    const eventFormat = normalizeFormat(row.event_format);
    const rawVenue = typeof row.venue_address === "string" ? row.venue_address.trim() : "";

    cards.push({
      eventId,
      slug: typeof row.slug === "string" ? row.slug : String(eventId),
      title: typeof row.title === "string" && row.title.trim() ? row.title.trim() : "Platform Career Fair",
      summary: stripHtmlToSummary(row.description),
      eventFormat,
      venueAddress: eventFormat === "ONLINE" ? null : rawVenue || null,
      registrationOpensAt: String(row.registration_opens_at ?? ""),
      startsAt: String(row.starts_at ?? ""),
      endsAt: String(row.ends_at ?? ""),
      timezone:
        typeof row.timezone === "string" && row.timezone.trim().length > 0
          ? row.timezone.trim()
          : defaultTimeZone,
      eventStatus: normalizeStatus(row.event_status),
      maxBooths: normalizePositiveInt(row.max_booths),
      maxAttendees,
      confirmedBoothCount: boothCountByEvent.get(eventId) ?? 0,
      registeredCount,
      spotsRemaining,
    });
  }

  return cards;
}
