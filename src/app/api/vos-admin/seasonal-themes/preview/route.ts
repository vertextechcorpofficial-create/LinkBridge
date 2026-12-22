// src/app/api/vos-admin/seasonal-themes/preview/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdministrator } from "@/lib/authenticated-session";
import {
  SEASON_PREVIEW_COOKIE,
  isSafeSeasonKey,
} from "@/modules/public/site-season/season-preview";
import {
  PREVIEW_COOKIE_TTL_SEC,
  signAdminPreviewCookie,
} from "@/modules/public/site-season/season-preview-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const previewBodySchema = z.object({
  season_key: z.string().trim().toLowerCase().nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = previewBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid preview request payload." },
        { status: 400 }
      );
    }

    const seasonKey = parsed.data.season_key ?? null;
    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:" ||
      process.env.NODE_ENV === "production";

    if (!seasonKey || seasonKey === "default") {
      const res = NextResponse.json({ ok: true, previewSeasonKey: null });
      res.cookies.set({
        name: SEASON_PREVIEW_COOKIE,
        value: "",
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        expires: new Date(0),
        maxAge: 0,
      });
      return res;
    }

    if (!isSafeSeasonKey(seasonKey)) {
      return NextResponse.json(
        { error: "Invalid season key." },
        { status: 400 }
      );
    }

    const signed = signAdminPreviewCookie(seasonKey);
    if (!signed) {
      return NextResponse.json(
        { error: "Preview signing is not configured on this server." },
        { status: 500 }
      );
    }

    const res = NextResponse.json({ ok: true, previewSeasonKey: seasonKey });
    res.cookies.set({
      name: SEASON_PREVIEW_COOKIE,
      value: signed,
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: PREVIEW_COOKIE_TTL_SEC,
    });
    return res;
  } catch (err) {
    console.error("[api/vos-admin/seasonal-themes/preview POST] Error:", err);
    return NextResponse.json(
      { error: "Failed to update theme preview." },
      { status: 500 }
    );
  }
}
