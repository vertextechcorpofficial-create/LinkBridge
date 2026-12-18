// src/app/api/freelancer/career-fairs/route.ts
import { NextRequest, NextResponse } from "next/server";
import { listEligibleFreelancerCareerFairs } from "@/modules/freelancer/career-fairs/services/freelancer-career-fairs.service";
import { mapFreelancerCareerFairError, resolveFreelancerSession } from "./_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await resolveFreelancerSession(req);
    if (!auth.ok) return auth.response;

    const hub = await listEligibleFreelancerCareerFairs(auth.userId);
    return NextResponse.json(hub);
  } catch (error: unknown) {
    return mapFreelancerCareerFairError(error, "Failed to load career fairs.");
  }
}
