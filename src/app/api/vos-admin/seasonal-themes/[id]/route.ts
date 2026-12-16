// src/app/api/vos-admin/seasonal-themes/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import {
  seasonPinActionSchema,
  seasonUpsertSchema,
} from "@/modules/vos-admin/seasonal-themes/types/season.schema";
import { toPositiveId } from "@/modules/vos-admin/seasonal-themes/services/season.helpers";
import {
  deleteSeasonService,
  pinSeasonService,
  updateSeasonService,
} from "@/modules/vos-admin/seasonal-themes/services/season.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const seasonId = toPositiveId(id);
    if (!seasonId) return NextResponse.json({ error: "Invalid season ID." }, { status: 400 });

    const rawBody = await req.json().catch(() => null);

    // Lightweight pin/unpin action for one-click manual live override
    const pinParsed = seasonPinActionSchema.safeParse(rawBody);
    if (pinParsed.success) {
      const res = await pinSeasonService(
        seasonId,
        pinParsed.data.action === "pin",
        auth.adminId,
        req
      );
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: res.status });
      }
      return NextResponse.json(
        { ok: true, data: res.data, ...(res.warning ? { warning: res.warning } : {}) },
        { status: res.status }
      );
    }

    const parsed = seasonUpsertSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid seasonal theme payload." },
        { status: 400 }
      );
    }

    const res = await updateSeasonService(seasonId, parsed.data, auth.adminId, req);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    return NextResponse.json(
      { ok: true, data: res.data, ...(res.warning ? { warning: res.warning } : {}) },
      { status: res.status }
    );
  } catch (err: unknown) {
    console.error("[api/vos-admin/seasonal-themes/[id] PATCH] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to update seasonal theme.") },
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
    const seasonId = toPositiveId(id);
    if (!seasonId) return NextResponse.json({ error: "Invalid season ID." }, { status: 400 });

    const res = await deleteSeasonService(seasonId, auth.adminId, req);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    return NextResponse.json(
      { ok: true, ...(res.warning ? { warning: res.warning } : {}) },
      { status: res.status }
    );
  } catch (err: unknown) {
    console.error("[api/vos-admin/seasonal-themes/[id] DELETE] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to delete seasonal theme.") },
      { status: 500 }
    );
  }
}
