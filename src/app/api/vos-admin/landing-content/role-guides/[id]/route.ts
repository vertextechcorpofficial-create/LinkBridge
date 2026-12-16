// src/app/api/vos-admin/landing-content/role-guides/[id]/route.ts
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

const TABLE = "vs_public_role_guide_step";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const stepId = toPositiveId(id);
    if (!stepId) return NextResponse.json({ error: "Invalid step ID." }, { status: 400 });

    const existing = await directusSettled<{ data?: Record<string, unknown> }>(
      `/items/${TABLE}/${stepId}`
    );
    if (!existing.ok || !existing.data?.data) {
      return NextResponse.json({ error: "Role guide step not found." }, { status: 404 });
    }

    const now = getPHDateTimeString();
    const removed = await directusSettled(`/items/${TABLE}/${stepId}`, {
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
        { error: removed.error || "Failed to delete step." },
        { status: removed.status || 502 }
      );
    }

    const oldRow = existing.data.data;
    const warning = await recordLandingCmsAudit({
      req,
      adminId: auth.adminId,
      eventType: "ROLE_GUIDE_CHANGE",
      action: "DELETE",
      resourceType: TABLE,
      resourceId: String(stepId),
      reason: `Removed ${String(oldRow.role_key)} step #${String(oldRow.step_number)} ("${String(oldRow.title || "")}")`,
      oldValues: {
        role_key: oldRow.role_key,
        step_number: oldRow.step_number,
        title: oldRow.title,
      },
    });

    return NextResponse.json({ ok: true, ...(warning ? { warning } : {}) });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/role-guides/[id] DELETE] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to delete role guide step.") },
      { status: 500 }
    );
  }
}
