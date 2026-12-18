// src/app/api/vos-admin/career-fairs/route.ts
import { NextRequest, NextResponse } from "next/server";
import type { AdminHostScopeFilter } from "@/modules/vos-admin/career-fairs/types/admin-career-fairs.types";
import { CreateAdminPlatformEventSchema } from "@/modules/vos-admin/career-fairs/types/admin-career-fairs.schema";
import {
  createAdminPlatformCareerFair,
  listAdminCareerFairs,
} from "@/modules/vos-admin/career-fairs/services";
import { handleAdminCareerFairError, requireAdminUserId } from "./_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const rawHost = String(searchParams.get("host_type") ?? "ALL").toUpperCase();
    const hostFilter: AdminHostScopeFilter =
      rawHost === "PLATFORM" || rawHost === "SCHOOL" ? rawHost : "ALL";

    const data = await listAdminCareerFairs(hostFilter);
    return NextResponse.json(data);
  } catch (error: unknown) {
    return handleAdminCareerFairError(error, "Failed to load career fair events.");
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminUserId(req);
    if (!auth.ok) return auth.response;

    const body = await req.json().catch(() => null);
    const parsed = CreateAdminPlatformEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid platform career fair payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const event = await createAdminPlatformCareerFair(auth.adminId, parsed.data);
    return NextResponse.json({ event }, { status: 201 });
  } catch (error: unknown) {
    return handleAdminCareerFairError(error, "Failed to create platform career fair.");
  }
}
