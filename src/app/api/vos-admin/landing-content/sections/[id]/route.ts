// src/app/api/vos-admin/landing-content/sections/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { directusSettled } from "@/lib/server/directus";
import { safeErrorMessage } from "@/lib/api-error";
import {
  getPHDateTimeString,
  recordLandingCmsAudit,
  toPositiveId,
} from "../../_helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABLE = "vs_public_page_section";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const sectionId = toPositiveId(id);
    if (!sectionId) {
      return NextResponse.json({ error: "Invalid section ID." }, { status: 400 });
    }

    const existing = await directusSettled<{ data?: Record<string, unknown> }>(
      `/items/${TABLE}/${sectionId}`
    );
    if (!existing.ok || !existing.data?.data) {
      return NextResponse.json({ error: "Section not found." }, { status: 404 });
    }

    const now = getPHDateTimeString();
    const removed = await directusSettled(`/items/${TABLE}/${sectionId}`, {
      method: "PATCH",
      body: {
        deleted_at: now,
        updated_by_user_id: auth.adminId,
        updated_at: now,
      },
    });

    if (!removed.ok) {
      return NextResponse.json(
        { error: removed.error || "Failed to reset section." },
        { status: removed.status || 502 }
      );
    }

    const oldRow = existing.data.data;
    const warning = await recordLandingCmsAudit({
      req,
      adminId: auth.adminId,
      eventType: "LANDING_CONTENT_UPDATE",
      action: "DELETE",
      resourceType: TABLE,
      resourceId: String(sectionId),
      reason: `Soft-deleted override for "${String(oldRow.page_slug)}/${String(oldRow.section_key)}" (reverted to default)`,
      oldValues: {
        page_slug: oldRow.page_slug,
        section_key: oldRow.section_key,
        title: oldRow.title,
      },
    });

    return NextResponse.json({ ok: true, ...(warning ? { warning } : {}) });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/sections/[id] DELETE] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to delete section override.") },
      { status: 500 }
    );
  }
}
