// src/app/api/freelancer/following/_helpers.ts
import { directusItems } from "@/lib/server/directus";
import { createEmployerNotification } from "@/lib/notifications/services/employer-notifications";
import { isInAppEnabledForUser } from "@/lib/notifications/preference-check";

const TIMEZONE_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedTimeZone: string | null = null;
let cachedTimeZoneAt = 0;

/**
 * Reads `setting_key = 'time_zone'` from `general_setting` with a 5-minute
 * in-memory cache and safe fallback to `Asia/Manila`.
 */
export async function getConfiguredTimeZone(): Promise<string> {
  const now = Date.now();
  if (cachedTimeZone && now - cachedTimeZoneAt < TIMEZONE_CACHE_TTL_MS) {
    return cachedTimeZone;
  }

  try {
    const rows = await directusItems<{ setting_value?: string | null }>("general_setting", {
      query: "filter[setting_key][_eq]=time_zone&fields=setting_value&limit=1",
    });
    const tz = rows[0]?.setting_value?.trim();
    if (tz) {
      // Validate timezone string with Intl
      new Intl.DateTimeFormat("en-US", { timeZone: tz }).format(new Date());
      cachedTimeZone = tz;
      cachedTimeZoneAt = now;
      return tz;
    }
  } catch (err) {
    console.error("[following] Failed to read time_zone from general_setting:", err);
  }

  cachedTimeZone = "Asia/Manila";
  cachedTimeZoneAt = now;
  return cachedTimeZone;
}

/**
 * Formats the current timestamp as `YYYY-MM-DD HH:mm:ss` in the timezone
 * configured via `general_setting` (`setting_key = 'time_zone'`).
 */
export async function getConfiguredTimeString(date: Date = new Date()): Promise<string> {
  const timeZone = await getConfiguredTimeZone();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day} ${hour}:${map.minute}:${map.second}`;
}

// Simple in-memory anti-spam cooldown (5 minutes per actor -> target)
const NOTIFY_COOLDOWN_MS = 5 * 60 * 1000;
const notifyCooldowns = new Map<string, number>();

export function shouldSendFollowNotification(actorUserId: number, companyId: number): boolean {
  const key = `f2c:${actorUserId}:${companyId}`;
  const now = Date.now();
  const last = notifyCooldowns.get(key);
  if (last && now - last < NOTIFY_COOLDOWN_MS) {
    return false;
  }
  notifyCooldowns.set(key, now);
  return true;
}

export async function getCompanyPrimaryContactUserIds(companyId: number): Promise<number[]> {
  try {
    const rows = await directusItems<{ user_id: number; is_primary_contact?: number | boolean | null }>(
      "vs_company_user",
      {
        query: `filter[company_id][_eq]=${companyId}&filter[status][_eq]=ACTIVE&fields=user_id,is_primary_contact&limit=20`,
      }
    );
    const primary = rows
      .filter((r) => r.is_primary_contact === 1 || r.is_primary_contact === true)
      .map((r) => Number(r.user_id))
      .filter(Boolean);
    if (primary.length > 0) return primary;
    return rows.map((r) => Number(r.user_id)).filter(Boolean);
  } catch (err) {
    console.error("[following] Failed to fetch company contacts:", err);
    return [];
  }
}

export async function getCompanyFollowerCount(companyId: number): Promise<number> {
  try {
    const rows = await directusItems<{ company_follower_id: number }>("vs_company_follower", {
      query: `filter[company_id][_eq]=${companyId}&fields=company_follower_id&limit=-1`,
    });
    return rows.length;
  } catch (err) {
    console.error("[following] Failed to count company followers:", err);
    return 0;
  }
}

export async function notifyCompanyOfNewFollower(params: {
  companyId: number;
  companyName: string;
  companyCode?: string | null;
  freelancerUserId: number;
  freelancerName: string;
}) {
  if (!shouldSendFollowNotification(params.freelancerUserId, params.companyId)) {
    return;
  }

  const recipients = await getCompanyPrimaryContactUserIds(params.companyId);
  if (recipients.length === 0) return;

  const actionUrl = params.companyCode ? `/companies/${params.companyCode}` : "/client";

  await Promise.allSettled(
    recipients.map(async (recipientUserId) => {
      const enabled = await isInAppEnabledForUser(recipientUserId, "SYSTEM_UPDATES");
      if (enabled === false || enabled === null) return;
      await createEmployerNotification({
        event_type: "NEW_FOLLOWER",
        recipient_user_id: recipientUserId,
        entity_type: "COMPANY_FOLLOWER",
        entity_id: params.freelancerUserId,
        category: "SYSTEM_UPDATES",
        title: "New Company Follower",
        message: `${params.freelancerName} started following ${params.companyName}.`,
        action_url: actionUrl,
        payload: {
          company_id: params.companyId,
          freelancer_user_id: params.freelancerUserId,
        },
      });
    })
  );
}
