// src/app/api/vos-admin/landing-content/role-guides/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { directusSettled } from "@/lib/server/directus";
import { safeErrorMessage } from "@/lib/api-error";
import { getDefaultRoleGuideSteps } from "@/modules/public/landing-content/defaults";
import {
  publicRoleGuideStepUpsertSchema,
  type PublicRoleGuideStepRecord,
  type RoleGuideKey,
} from "@/modules/public/landing-content/types";
import {
  getPHDateTimeString,
  isTableMissingError,
  recordLandingCmsAudit,
} from "../_helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABLE = "vs_public_role_guide_step";

function parseReqs(val: unknown): string[] {
  if (!val) return [];
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(val) ? val.map(String).filter(Boolean) : [];
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const res = await directusSettled<{ data?: Record<string, unknown>[] }>(`/items/${TABLE}`, {
      query: "filter[deleted_at][_null]=true&sort=role_key,step_number&limit=200",
    });

    const tableReady = res.ok;
    const defaults = getDefaultRoleGuideSteps();

    const grouped: Record<RoleGuideKey, Array<PublicRoleGuideStepRecord & { source: "database" | "default" }>> = {
      employee: [],
      employer: [],
      school: [],
    };

    if (res.ok && Array.isArray(res.data?.data)) {
      for (const row of res.data.data) {
        const rk = String(row.role_key || "") as RoleGuideKey;
        if (!(rk in grouped)) continue;
        grouped[rk].push({
          step_id: Number(row.step_id) || undefined,
          role_key: rk,
          step_number: Number(row.step_number ?? 1),
          title: String(row.title || ""),
          status_chip: row.status_chip ? String(row.status_chip) : null,
          estimated_time: row.estimated_time ? String(row.estimated_time) : null,
          description: String(row.description || ""),
          outcome: row.outcome ? String(row.outcome) : null,
          requirements: parseReqs(row.requirements_json),
          cta_label: row.cta_label ? String(row.cta_label) : null,
          cta_route: row.cta_route ? String(row.cta_route) : null,
          illustration_slug: row.illustration_slug ? String(row.illustration_slug) : null,
          illustration_alt: row.illustration_alt ? String(row.illustration_alt) : null,
          is_active: Number(row.is_active) !== 0 && row.is_active !== false,
          updated_at: row.updated_at ? String(row.updated_at) : null,
          source: "database",
        });
      }
    }

    (["employee", "employer", "school"] as const).forEach((rk) => {
      if (grouped[rk].length === 0) {
        grouped[rk] = defaults[rk].map((s) => ({ ...s, source: "default" }));
      }
    });

    return NextResponse.json({ ok: true, tableReady, stepsByRole: grouped });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/role-guides GET] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to load role guide steps.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rawBody = await req.json().catch(() => null);
    const parsed = publicRoleGuideStepUpsertSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid role guide step payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = getPHDateTimeString();

    const lookup = await directusSettled<{ data?: Record<string, unknown>[] }>(`/items/${TABLE}`, {
      query:
        `filter[role_key][_eq]=${encodeURIComponent(input.role_key)}` +
        `&filter[step_number][_eq]=${input.step_number}&limit=1`,
    });

    if (!lookup.ok) {
      if (isTableMissingError(lookup.status, lookup.error)) {
        return NextResponse.json(
          {
            error:
              "Table vs_public_role_guide_step is not available yet. Run scripts/sql/landing-content-cms.sql and expose the collection in Directus first.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: lookup.error || "Database lookup failed." }, { status: 502 });
    }

    const existing = lookup.data?.data?.[0];
    const commonBody = {
      role_key: input.role_key,
      step_number: input.step_number,
      title: input.title,
      status_chip: input.status_chip ?? null,
      estimated_time: input.estimated_time ?? null,
      description: input.description,
      outcome: input.outcome ?? null,
      requirements_json: input.requirements,
      cta_label: input.cta_label ?? null,
      cta_route: input.cta_route ?? null,
      illustration_slug: input.illustration_slug ?? null,
      illustration_alt: input.illustration_alt ?? null,
      is_active: input.is_active ? 1 : 0,
      updated_by_user_id: auth.adminId,
      updated_at: now,
      deleted_at: null,
    };

    if (existing?.step_id) {
      const patched = await directusSettled<{ data?: Record<string, unknown> }>(
        `/items/${TABLE}/${existing.step_id}`,
        { method: "PATCH", body: commonBody }
      );
      if (!patched.ok) {
        return NextResponse.json(
          { error: patched.error || "Failed to update step." },
          { status: patched.status || 502 }
        );
      }

      const warning = await recordLandingCmsAudit({
        req,
        adminId: auth.adminId,
        eventType: "ROLE_GUIDE_CHANGE",
        action: "UPDATE",
        resourceType: TABLE,
        resourceId: String(existing.step_id),
        reason: `Updated ${input.role_key} step #${input.step_number} ("${input.title}")`,
        oldValues: { title: existing.title, estimated_time: existing.estimated_time },
        newValues: { title: input.title, estimated_time: input.estimated_time ?? null },
      });

      return NextResponse.json({
        ok: true,
        data: patched.data?.data ?? { ...commonBody, step_id: existing.step_id },
        ...(warning ? { warning } : {}),
      });
    }

    const created = await directusSettled<{ data?: Record<string, unknown> }>(`/items/${TABLE}`, {
      method: "POST",
      body: {
        ...commonBody,
        created_by_user_id: auth.adminId,
        created_at: now,
      },
    });
    if (!created.ok) {
      return NextResponse.json(
        { error: created.error || "Failed to create step." },
        { status: created.status || 502 }
      );
    }

    const newId = String(created.data?.data?.step_id ?? `${input.role_key}:${input.step_number}`);
    const warning = await recordLandingCmsAudit({
      req,
      adminId: auth.adminId,
      eventType: "ROLE_GUIDE_CHANGE",
      action: "CREATE",
      resourceType: TABLE,
      resourceId: newId,
      reason: `Created ${input.role_key} step #${input.step_number} ("${input.title}")`,
      newValues: { role_key: input.role_key, step_number: input.step_number, title: input.title },
    });

    return NextResponse.json(
      { ok: true, data: created.data?.data ?? commonBody, ...(warning ? { warning } : {}) },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/role-guides POST] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to save role guide step.") },
      { status: 500 }
    );
  }
}
