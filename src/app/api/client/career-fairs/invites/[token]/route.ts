// src/app/api/client/career-fairs/invites/[token]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isClientSession } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import { DirectusError } from "@/lib/server/directus";
import { resolveReviewerCompany } from "@/modules/client/assessment-review/services/context";
import { RespondEmployerInviteSchema } from "@/modules/school-admin/career-fairs/types/career-fairs.schema";
import {
  CareerFairAppError,
  getEmployerInviteByTokenForClient,
  respondToEmployerInvite,
} from "@/modules/school-admin/career-fairs/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function resolveClientContext(req: NextRequest) {
  const session = await authenticateRequest(req);
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }
  if (!isClientSession(session)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Client account required." }, { status: 403 }),
    };
  }
  const userId = Number(session.userId);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid session." }, { status: 401 }),
    };
  }

  const companyRes = await resolveReviewerCompany(userId);
  if (companyRes.unavailable) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Company association could not be verified. Please try again." },
        { status: 502 }
      ),
    };
  }
  if (!companyRes.companyId) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Company profile not found." }, { status: 404 }),
    };
  }

  return { ok: true as const, userId, companyId: companyRes.companyId };
}

function mapInviteRouteError(error: unknown, fallback: string): NextResponse {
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
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ctx = await resolveClientContext(req);
    if (!ctx.ok) return ctx.response;

    const { token } = await context.params;
    const cleanToken = (token ?? "").trim();
    if (!cleanToken || cleanToken.length > 120) {
      return NextResponse.json({ error: "Invalid invitation token." }, { status: 400 });
    }

    const view = await getEmployerInviteByTokenForClient(cleanToken, ctx.companyId);
    return NextResponse.json(view);
  } catch (error: unknown) {
    return mapInviteRouteError(error, "Failed to load booth invitation.");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ctx = await resolveClientContext(req);
    if (!ctx.ok) return ctx.response;

    const { token } = await context.params;
    const cleanToken = (token ?? "").trim();
    if (!cleanToken || cleanToken.length > 120) {
      return NextResponse.json({ error: "Invalid invitation token." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = RespondEmployerInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid response payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const view = await respondToEmployerInvite(
      cleanToken,
      ctx.userId,
      ctx.companyId,
      parsed.data
    );
    return NextResponse.json(view);
  } catch (error: unknown) {
    return mapInviteRouteError(error, "Failed to process booth invitation response.");
  }
}
