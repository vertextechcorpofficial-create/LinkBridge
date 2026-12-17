// src/app/api/school-admin/career-fairs/route.ts
import { NextRequest, NextResponse } from "next/server";
import { CreateCareerFairEventSchema } from "@/modules/school-admin/career-fairs/types/career-fairs.schema";
import {
  createSchoolCareerFair,
  listSchoolCareerFairs,
} from "@/modules/school-admin/career-fairs/services";
import { handleCareerFairApiError, requireSchoolAdminUserId } from "./_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireSchoolAdminUserId(req);
    if (!auth.ok) return auth.response;

    const data = await listSchoolCareerFairs(auth.userId);
    return NextResponse.json(data);
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to load career fair events.");
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireSchoolAdminUserId(req);
    if (!auth.ok) return auth.response;

    const body = await req.json().catch(() => null);
    const parsed = CreateCareerFairEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid event payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const event = await createSchoolCareerFair(auth.userId, parsed.data);
    return NextResponse.json({ event }, { status: 201 });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to create career fair event.");
  }
}
