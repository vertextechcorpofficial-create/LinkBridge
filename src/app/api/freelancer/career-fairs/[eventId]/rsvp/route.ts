// src/app/api/freelancer/career-fairs/[eventId]/rsvp/route.ts
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isFreelancerSession } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import { DirectusError } from "@/lib/server/directus";
import { RespondStudentRsvpSchema } from "@/modules/school-admin/career-fairs/types/career-fairs.schema";
import {
  CareerFairAppError,
  getStudentCareerFairInviteView,
  respondToStudentCareerFairRsvp,
} from "@/modules/school-admin/career-fairs/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseEventId(raw: string): number | null {
  if (!/^\d+$/u.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

async function resolveFreelancerUserId(req: NextRequest) {
  const session = await authenticateRequest(req);
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }
  if (!isFreelancerSession(session)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Freelancer / Student account required." },
        { status: 403 }
      ),
    };
  }
  const userId = Number(session.userId);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid session." }, { status: 401 }),
    };
  }
  return { ok: true as const, userId };
}

function mapRsvpError(error: unknown, fallback: string): NextResponse {
  if (error instanceof CareerFairAppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof DirectusError) {
    const status = error.status >= 400 && error.status < 600 ? error.status : 502;
    return NextResponse.json({ error: error.message }, { status });
  }
  return NextResponse.json({ error: safeErrorMessage(error, fallback) }, { status: 500 });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const auth = await resolveFreelancerUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawId } = await context.params;
    const eventId = parseEventId(rawId);
    if (!eventId) {
      return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });
    }

    const view = await getStudentCareerFairInviteView(auth.userId, eventId);
    return NextResponse.json(view);
  } catch (error: unknown) {
    return mapRsvpError(error, "Failed to load career fair details.");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const auth = await resolveFreelancerUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawId } = await context.params;
    const eventId = parseEventId(rawId);
    if (!eventId) {
      return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = RespondStudentRsvpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid RSVP action." },
        { status: 400 }
      );
    }

    const view = await respondToStudentCareerFairRsvp(
      auth.userId,
      eventId,
      parsed.data.action
    );
    return NextResponse.json(view);
  } catch (error: unknown) {
    return mapRsvpError(error, "Failed to update your RSVP.");
  }
}
