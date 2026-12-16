// src/app/api/vos-admin/landing-content/faqs/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { directusSettled } from "@/lib/server/directus";
import { safeErrorMessage } from "@/lib/api-error";
import { publicFaqUpsertSchema } from "@/modules/public/landing-content/types";
import {
  getPHDateTimeString,
  recordLandingCmsAudit,
  toPositiveId,
} from "../../_helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABLE = "vs_public_faq";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const faqId = toPositiveId(id);
    if (!faqId) return NextResponse.json({ error: "Invalid FAQ ID." }, { status: 400 });

    const rawBody = await req.json().catch(() => null);
    const parsed = publicFaqUpsertSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid FAQ payload." },
        { status: 400 }
      );
    }

    const existing = await directusSettled<{ data?: Record<string, unknown> }>(
      `/items/${TABLE}/${faqId}`
    );
    if (!existing.ok || !existing.data?.data) {
      return NextResponse.json({ error: "FAQ not found." }, { status: 404 });
    }

    const input = parsed.data;
    const now = getPHDateTimeString();
    const updatePayload = {
      page_slug: input.page_slug,
      audience_role: input.audience_role,
      question: input.question,
      answer: input.answer,
      display_order: input.display_order,
      is_active: input.is_active ? 1 : 0,
      updated_by_user_id: auth.adminId,
      updated_at: now,
    };

    const patched = await directusSettled<{ data?: Record<string, unknown> }>(
      `/items/${TABLE}/${faqId}`,
      { method: "PATCH", body: updatePayload }
    );
    if (!patched.ok) {
      return NextResponse.json(
        { error: patched.error || "Failed to update FAQ." },
        { status: patched.status || 502 }
      );
    }

    const oldRow = existing.data.data;
    const warning = await recordLandingCmsAudit({
      req,
      adminId: auth.adminId,
      eventType: "PUBLIC_FAQ_CHANGE",
      action: "UPDATE",
      resourceType: TABLE,
      resourceId: String(faqId),
      reason: `Updated FAQ #${faqId} ("${input.question.slice(0, 80)}")`,
      oldValues: {
        page_slug: oldRow.page_slug,
        audience_role: oldRow.audience_role,
        question: oldRow.question,
        is_active: oldRow.is_active,
      },
      newValues: updatePayload,
    });

    return NextResponse.json({
      ok: true,
      data: patched.data?.data ?? { ...updatePayload, faq_id: faqId },
      ...(warning ? { warning } : {}),
    });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/faqs/[id] PATCH] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to update FAQ.") },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const faqId = toPositiveId(id);
    if (!faqId) return NextResponse.json({ error: "Invalid FAQ ID." }, { status: 400 });

    const existing = await directusSettled<{ data?: Record<string, unknown> }>(
      `/items/${TABLE}/${faqId}`
    );
    if (!existing.ok || !existing.data?.data) {
      return NextResponse.json({ error: "FAQ not found." }, { status: 404 });
    }

    const now = getPHDateTimeString();
    const removed = await directusSettled(`/items/${TABLE}/${faqId}`, {
      method: "PATCH",
      body: {
        deleted_at: now,
        is_active: 0,
        updated_by_user_id: auth.adminId,
        updated_at: now,
      },
    });
    if (!removed.ok) {
      return NextResponse.json(
        { error: removed.error || "Failed to delete FAQ." },
        { status: removed.status || 502 }
      );
    }

    const oldRow = existing.data.data;
    const warning = await recordLandingCmsAudit({
      req,
      adminId: auth.adminId,
      eventType: "PUBLIC_FAQ_CHANGE",
      action: "DELETE",
      resourceType: TABLE,
      resourceId: String(faqId),
      reason: `Removed FAQ #${faqId} ("${String(oldRow.question || "").slice(0, 80)}")`,
      oldValues: { question: oldRow.question, page_slug: oldRow.page_slug },
    });

    return NextResponse.json({ ok: true, ...(warning ? { warning } : {}) });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/faqs/[id] DELETE] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to delete FAQ.") },
      { status: 500 }
    );
  }
}
