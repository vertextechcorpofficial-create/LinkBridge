// src/app/api/client/following/_helpers.ts
import { directusItems } from "@/lib/server/directus";
import { createFreelancerNotification } from "@/lib/notifications/services/freelancer-notifications";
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
      new Intl.DateTimeFormat("en-US", { timeZone: tz }).format(new Date());
      cachedTimeZone = tz;
      cachedTimeZoneAt = now;
      return tz;
    }
  } catch (err) {
    console.error("[client/following] Failed to read time_zone from general_setting:", err);
  }

  cachedTimeZone = "Asia/Manila";
  cachedTimeZoneAt = now;
  return cachedTimeZone;
}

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

export function maskEmail(email?: string | null): string {
  if (!email || typeof email !== "string") return "";
  const parts = email.trim().split("@");
  if (parts.length !== 2) return "***";
  const [name, domain] = parts;
  if (name.length <= 2) return `${name.slice(0, 1)}***@${domain}`;
  return `${name.slice(0, 2)}***@${domain}`;
}

// Simple in-memory anti-spam cooldown (5 minutes per company -> freelancer)
const NOTIFY_COOLDOWN_MS = 5 * 60 * 1000;
const notifyCooldowns = new Map<string, number>();

export function shouldSendCompanyFollowNotification(
  companyId: number,
  freelancerUserId: number
): boolean {
  const key = `c2f:${companyId}:${freelancerUserId}`;
  const now = Date.now();
  const last = notifyCooldowns.get(key);
  if (last && now - last < NOTIFY_COOLDOWN_MS) {
    return false;
  }
  notifyCooldowns.set(key, now);
  return true;
}

export async function notifyFreelancerOfNewFollower(params: {
  companyId: number;
  companyName: string;
  companyCode?: string | null;
  freelancerUserId: number;
}) {
  if (!shouldSendCompanyFollowNotification(params.companyId, params.freelancerUserId)) {
    return;
  }

  const enabled = await isInAppEnabledForUser(params.freelancerUserId, "SYSTEM_UPDATES");
  if (enabled === false || enabled === null) return;

  const actionUrl = params.companyCode ? `/companies/${params.companyCode}` : "/companies";

  await createFreelancerNotification({
    event_type: "NEW_FOLLOWER",
    recipient_user_id: params.freelancerUserId,
    entity_type: "FREELANCER_FOLLOWER",
    entity_id: params.companyId,
    category: "SYSTEM_UPDATES",
    title: "New Company Follower",
    message: `${params.companyName} started following you.`,
    action_url: actionUrl,
    payload: {
      company_id: params.companyId,
    },
  });
}
