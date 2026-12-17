import { directusItem, directusItems, directusRequest } from "@/lib/server/directus";
import { HttpError } from "@/lib/server/route";
import { getPHTimeString } from "@/lib/utils";
import { createAuditRecordStrictRepo } from "@/modules/vos-admin/audit-trail/services/audit.repo";
import type { ReportResponseTemplate, ReviewDecision } from "../types/reports.types";
import { slugifyTemplateKey } from "./reports.helpers";

const COLLECTION = "vs_report_response_template";
const CACHE_TTL_MS = 60_000;

interface RawTemplateRow {
  template_id: number | string;
  template_key: string;
  title: string;
  body: string;
  suggested_status: "ACTIONED" | "DISMISSED";
  suggested_decision: ReviewDecision;
  is_active: boolean | number;
  sort_order: number | string;
  created_by_user_id?: number | string | null;
  updated_by_user_id?: number | string | null;
  created_at?: string;
  updated_at?: string;
}

let cachedEntry: { expiresAt: number; templates: ReportResponseTemplate[] } | null = null;

export function invalidateResponseTemplatesCache() {
  cachedEntry = null;
}

function normalizeTemplate(row: RawTemplateRow): ReportResponseTemplate {
  return {
    template_id: Number(row.template_id),
    template_key: String(row.template_key),
    title: String(row.title),
    body: String(row.body),
    suggested_status: row.suggested_status === "DISMISSED" ? "DISMISSED" : "ACTIONED",
    suggested_decision: row.suggested_decision ?? "VALID",
    is_active: Boolean(row.is_active),
    sort_order: Number(row.sort_order ?? 0),
    created_by_user_id: row.created_by_user_id ? Number(row.created_by_user_id) : null,
    updated_by_user_id: row.updated_by_user_id ? Number(row.updated_by_user_id) : null,
    created_at: row.created_at ?? "",
    updated_at: row.updated_at ?? "",
  };
}

export async function listResponseTemplatesRepo(options?: {
  activeOnly?: boolean;
  bypassCache?: boolean;
}): Promise<{ templates: ReportResponseTemplate[] }> {
  const now = Date.now();
  if (!options?.bypassCache && cachedEntry && cachedEntry.expiresAt > now) {
    const items = options?.activeOnly
      ? cachedEntry.templates.filter((t) => t.is_active)
      : cachedEntry.templates;
    return { templates: items };
  }

  const rows = await directusItems<RawTemplateRow>(COLLECTION, {
    query: new URLSearchParams({
      fields:
        "template_id,template_key,title,body,suggested_status,suggested_decision,is_active,sort_order,created_by_user_id,updated_by_user_id,created_at,updated_at",
      sort: "sort_order,template_id",
      limit: "200",
    }).toString(),
  });
  const templates = rows.map(normalizeTemplate);
  cachedEntry = { expiresAt: now + CACHE_TTL_MS, templates };
  const items = options?.activeOnly ? templates.filter((t) => t.is_active) : templates;
  return { templates: items };
}

export async function createResponseTemplateRepo(
  input: {
    template_key?: string;
    title: string;
    body: string;
    suggested_status: "ACTIONED" | "DISMISSED";
    suggested_decision: ReviewDecision;
    is_active: boolean;
    sort_order: number;
  },
  adminId: number,
): Promise<ReportResponseTemplate> {
  const now = getPHTimeString();
  const baseKey = slugifyTemplateKey(input.template_key || input.title);
  let templateKey = baseKey;

  const existing = await directusItems<{ template_id: number }>(COLLECTION, {
    query: new URLSearchParams({
      filter: JSON.stringify({ template_key: { _eq: templateKey } }),
      fields: "template_id",
      limit: "1",
    }).toString(),
  });

  if (existing.length > 0) {
    if (input.template_key) {
      throw new HttpError(409, `Template key "${templateKey}" is already in use.`);
    }
    templateKey = `${baseKey.slice(0, 52)}_${Date.now().toString(36).slice(-5)}`;
  }

  const envelope = await directusRequest<{ data?: RawTemplateRow }>(`/items/${COLLECTION}`, {
    method: "POST",
    body: {
      template_key: templateKey,
      title: input.title,
      body: input.body,
      suggested_status: input.suggested_status,
      suggested_decision: input.suggested_decision,
      is_active: input.is_active ? 1 : 0,
      sort_order: input.sort_order,
      created_by_user_id: adminId,
      updated_by_user_id: adminId,
      created_at: now,
      updated_at: now,
    },
  });
  const created = envelope?.data ?? null;

  if (!created) throw new HttpError(500, "Could not create response template.");
  invalidateResponseTemplatesCache();

  const item = normalizeTemplate(created);
  await createAuditRecordStrictRepo(
    {
      event_type: "REPORT_TEMPLATE_CREATED",
      event_category: "TRUST_SAFETY",
      action: "CREATE",
      status: "SUCCESS",
      actor_type: "ADMIN",
      actor_user_id: adminId,
      resource_type: "REPORT_RESPONSE_TEMPLATE",
      resource_id: String(item.template_id),
      new_values: {
        template_key: item.template_key,
        title: item.title,
        suggested_status: item.suggested_status,
        suggested_decision: item.suggested_decision,
        is_active: item.is_active,
        sort_order: item.sort_order,
      },
    },
    { requireWrite: true },
  ).catch((err) => console.error("[createResponseTemplateRepo] Audit failed:", err));

  return item;
}

export async function updateResponseTemplateRepo(
  templateId: number,
  input: Partial<{
    title: string;
    body: string;
    suggested_status: "ACTIONED" | "DISMISSED";
    suggested_decision: ReviewDecision;
    is_active: boolean;
    sort_order: number;
  }>,
  adminId: number,
): Promise<ReportResponseTemplate> {
  const existing = await directusItem<RawTemplateRow>(COLLECTION, templateId);
  if (!existing) throw new HttpError(404, "Response template not found.");

  const now = getPHTimeString();
  const patchBody: Record<string, unknown> = {
    updated_by_user_id: adminId,
    updated_at: now,
  };
  if (input.title !== undefined) patchBody.title = input.title;
  if (input.body !== undefined) patchBody.body = input.body;
  if (input.suggested_status !== undefined) patchBody.suggested_status = input.suggested_status;
  if (input.suggested_decision !== undefined) patchBody.suggested_decision = input.suggested_decision;
  if (input.is_active !== undefined) patchBody.is_active = input.is_active ? 1 : 0;
  if (input.sort_order !== undefined) patchBody.sort_order = input.sort_order;

  const updated = await directusItem<RawTemplateRow>(COLLECTION, templateId, {
    method: "PATCH",
    body: patchBody,
  });
  if (!updated) throw new HttpError(500, "Could not update response template.");
  invalidateResponseTemplatesCache();

  const item = normalizeTemplate(updated);
  await createAuditRecordStrictRepo(
    {
      event_type: "REPORT_TEMPLATE_UPDATED",
      event_category: "TRUST_SAFETY",
      action: "UPDATE",
      status: "SUCCESS",
      actor_type: "ADMIN",
      actor_user_id: adminId,
      resource_type: "REPORT_RESPONSE_TEMPLATE",
      resource_id: String(item.template_id),
      old_values: {
        title: existing.title,
        suggested_status: existing.suggested_status,
        suggested_decision: existing.suggested_decision,
        is_active: Boolean(existing.is_active),
        sort_order: Number(existing.sort_order ?? 0),
      },
      new_values: {
        title: item.title,
        suggested_status: item.suggested_status,
        suggested_decision: item.suggested_decision,
        is_active: item.is_active,
        sort_order: item.sort_order,
      },
    },
    { requireWrite: true },
  ).catch((err) => console.error("[updateResponseTemplateRepo] Audit failed:", err));

  return item;
}

export async function deleteResponseTemplateRepo(templateId: number, adminId: number): Promise<void> {
  const existing = await directusItem<RawTemplateRow>(COLLECTION, templateId);
  if (!existing) throw new HttpError(404, "Response template not found.");

  await directusRequest(`/items/${COLLECTION}/${templateId}`, { method: "DELETE" });
  invalidateResponseTemplatesCache();

  await createAuditRecordStrictRepo(
    {
      event_type: "REPORT_TEMPLATE_DELETED",
      event_category: "TRUST_SAFETY",
      action: "DELETE",
      status: "SUCCESS",
      actor_type: "ADMIN",
      actor_user_id: adminId,
      resource_type: "REPORT_RESPONSE_TEMPLATE",
      resource_id: String(templateId),
      old_values: {
        template_key: existing.template_key,
        title: existing.title,
        suggested_status: existing.suggested_status,
        suggested_decision: existing.suggested_decision,
      },
    },
    { requireWrite: true },
  ).catch((err) => console.error("[deleteResponseTemplateRepo] Audit failed:", err));
}
