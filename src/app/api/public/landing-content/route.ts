// src/app/api/public/landing-content/route.ts
import { NextRequest, NextResponse } from "next/server";
import { PUBLIC_PAGE_SLUGS, type PublicPageSlug } from "@/modules/public/landing-content/types";
import { getLandingPagePayload } from "@/modules/public/landing-content/server/landing-content.service";
import { safeErrorMessage } from "@/lib/api-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isPublicPageSlug(val: string | null): val is PublicPageSlug {
  return Boolean(val && (PUBLIC_PAGE_SLUGS as readonly string[]).includes(val));
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawPage = searchParams.get("page") || "home";
    const page: PublicPageSlug = isPublicPageSlug(rawPage) ? rawPage : "home";

    const payload = await getLandingPagePayload(page);
    return NextResponse.json(
      { ok: true, data: payload },
      {
        headers: {
          "Cache-Control": "public, max-age=60, stale-while-revalidate=120",
        },
      }
    );
  } catch (err: unknown) {
    console.error("[api/public/landing-content GET] Error:", err);
    return NextResponse.json(
      { ok: false, error: safeErrorMessage(err, "Failed to load landing content.") },
      { status: 500 }
    );
  }
}
