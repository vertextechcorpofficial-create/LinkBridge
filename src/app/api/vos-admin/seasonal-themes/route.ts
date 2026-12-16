// src/app/api/vos-admin/seasonal-themes/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import { seasonUpsertSchema } from "@/modules/vos-admin/seasonal-themes/types/season.schema";
import {
  createSeasonService,
  listAdminSeasonsService,
} from "@/modules/vos-admin/seasonal-themes/services/season.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const result = await listAdminSeasonsService();
    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error("[api/vos-admin/seasonal-themes GET] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to load seasonal themes.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rawBody = await req.json().catch(() => null);
    const parsed = seasonUpsertSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid seasonal theme payload." },
        { status: 400 }
      );
    }

    const res = await createSeasonService(parsed.data, auth.adminId, req);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    return NextResponse.json(
      { ok: true, data: res.data, ...(res.warning ? { warning: res.warning } : {}) },
      { status: res.status }
    );
  } catch (err: unknown) {
    console.error("[api/vos-admin/seasonal-themes POST] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to create seasonal theme.") },
      { status: 500 }
    );
  }
}
