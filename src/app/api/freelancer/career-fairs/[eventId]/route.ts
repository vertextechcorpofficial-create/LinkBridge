// src/app/api/freelancer/career-fairs/[eventId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getFreelancerCareerFairLobby } from "@/modules/freelancer/career-fairs/services/freelancer-career-fairs.service";
import {
  mapFreelancerCareerFairError,
  parsePositiveIntId,
  resolveFreelancerSession,
} from "../_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const auth = await resolveFreelancerSession(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawId } = await context.params;
    const eventId = parsePositiveIntId(rawId);
    if (!eventId) {
      return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });
    }

    const lobby = await getFreelancerCareerFairLobby(auth.userId, eventId);
    return NextResponse.json(lobby);
  } catch (error: unknown) {
    return mapFreelancerCareerFairError(error, "Failed to load career fair lobby.");
  }
}
