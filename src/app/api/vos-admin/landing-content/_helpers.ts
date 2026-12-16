// src/app/api/vos-admin/landing-content/_helpers.ts
import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { createAuditRecordStrictRepo } from "@/modules/vos-admin/audit-trail";
import { invalidateLandingContentCache } from "@/modules/public/landing-content/server/landing-content.service";

export function getPHDateTimeString(): string {
  const now = new Date();
  const dtf = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return dtf.format(now);
}

export function extractRequestMeta(req: NextRequest): { ipAddress: string; userAgent: string } {
  const forwarded = req.headers.get("x-forwarded-for");
  const ipAddress = forwarded ? forwarded.split(",")[0]!.trim() : req.headers.get("x-real-ip") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";
  return { ipAddress, userAgent };
}

export function toPositiveId(raw: string): number | null {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function recordLandingCmsAudit(params: {
  req: NextRequest;
  adminId: number;
  eventType: "LANDING_CONTENT_UPDATE" | "PUBLIC_FAQ_CHANGE" | "ROLE_GUIDE_CHANGE";
  action: "CREATE" | "UPDATE" | "DELETE" | "PUBLISH";
  resourceType: string;
  resourceId: string;
  reason: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
}): Promise<string | null> {
  const { ipAddress, userAgent } = extractRequestMeta(params.req);
  try {
    await createAuditRecordStrictRepo({
      event_category: "ADMIN",
      event_type: params.eventType,
      action: params.action,
      status: "SUCCESS",
      actor_type: "ADMIN",
      actor_user_id: params.adminId,
      organization_type: "PLATFORM",
      resource_type: params.resourceType,
      resource_id: params.resourceId,
      reason: params.reason,
      old_values: params.oldValues ?? null,
      new_values: params.newValues ?? null,
      ip_address: ipAddress,
      user_agent: userAgent,
    });
    return null;
  } catch (err) {
    console.error("[landing-cms audit] Failed to record audit log:", err);
    return "Content was saved, but the audit trail entry could not be recorded.";
  } finally {
    invalidateLandingContentCache();
    try {
      for (const route of [
        "/",
        "/how-it-works",
        "/about-us",
        "/companies",
        "/career-advice",
        "/contact-us",
        "/find-jobs",
      ]) {
        revalidatePath(route);
      }
    } catch {
      // Ignore outside request context
    }
  }
}

export function isTableMissingError(status: number, errorMessage: string): boolean {
  const lower = errorMessage.toLowerCase();
  return (
    status === 403 ||
    status === 404 ||
    lower.includes("doesn't exist") ||
    lower.includes("not found") ||
    lower.includes("forbidden")
  );
}
