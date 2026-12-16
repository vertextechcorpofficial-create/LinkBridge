// src/app/api/vos-admin/landing-content/faqs/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { directusSettled } from "@/lib/server/directus";
import { safeErrorMessage } from "@/lib/api-error";
import { DEFAULT_PUBLIC_FAQS } from "@/modules/public/landing-content/defaults";
import {
  publicFaqUpsertSchema,
  type AudienceRole,
  type FaqPageSlug,
  type PublicFaqRecord,
} from "@/modules/public/landing-content/types";
import {
  getPHDateTimeString,
  isTableMissingError,
  recordLandingCmsAudit,
} from "../_helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABLE = "vs_public_faq";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const res = await directusSettled<{ data?: Record<string, unknown>[] }>(`/items/${TABLE}`, {
      query: "filter[deleted_at][_null]=true&sort=display_order,faq_id&limit=200",
    });

    const tableReady = res.ok;
    if (res.ok && Array.isArray(res.data?.data) && res.data.data.length > 0) {
      const faqs: PublicFaqRecord[] = res.data.data.map((row) => ({
        faq_id: Number(row.faq_id) || undefined,
        page_slug: (String(row.page_slug || "all") as FaqPageSlug) || "all",
        audience_role: (String(row.audience_role || "general") as AudienceRole) || "general",
        question: String(row.question || ""),
        answer: String(row.answer || ""),
        display_order: Number(row.display_order ?? 0),
        is_active: Number(row.is_active) !== 0 && row.is_active !== false,
        updated_at: row.updated_at ? String(row.updated_at) : null,
      }));
      return NextResponse.json({ ok: true, tableReady, source: "database", faqs });
    }

    return NextResponse.json({
      ok: true,
      tableReady,
      source: "default",
      faqs: DEFAULT_PUBLIC_FAQS,
    });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/faqs GET] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to load FAQs.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rawBody = await req.json().catch(() => null);
    const parsed = publicFaqUpsertSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid FAQ payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = getPHDateTimeString();

    const payload = {
      page_slug: input.page_slug,
      audience_role: input.audience_role,
      question: input.question,
      answer: input.answer,
      display_order: input.display_order,
      is_active: input.is_active ? 1 : 0,
      created_by_user_id: auth.adminId,
      updated_by_user_id: auth.adminId,
      created_at: now,
      updated_at: now,
    };

    const created = await directusSettled<{ data?: Record<string, unknown> }>(`/items/${TABLE}`, {
      method: "POST",
      body: payload,
    });

    if (!created.ok) {
      if (isTableMissingError(created.status, created.error)) {
        return NextResponse.json(
          {
            error:
              "Table vs_public_faq is not available yet. Run scripts/sql/landing-content-cms.sql and expose the collection in Directus first.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: created.error || "Failed to create FAQ." },
        { status: created.status || 502 }
      );
    }

    const newId = String(created.data?.data?.faq_id ?? "new");
    const warning = await recordLandingCmsAudit({
      req,
      adminId: auth.adminId,
      eventType: "PUBLIC_FAQ_CHANGE",
      action: "CREATE",
      resourceType: TABLE,
      resourceId: newId,
      reason: `Created FAQ "${input.question.slice(0, 80)}" (${input.page_slug}/${input.audience_role})`,
      newValues: {
        page_slug: input.page_slug,
        audience_role: input.audience_role,
        question: input.question,
        is_active: input.is_active,
      },
    });

    return NextResponse.json(
      { ok: true, data: created.data?.data ?? payload, ...(warning ? { warning } : {}) },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/faqs POST] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to create FAQ.") },
      { status: 500 }
    );
  }
}
