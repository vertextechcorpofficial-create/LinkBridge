// src/modules/public/site-season/season-preview.ts
// Edge-safe (imported by middleware): constants and a tiny redirect helper only.
import { NextResponse, type NextRequest } from "next/server";

export const SEASON_PREVIEW_COOKIE = "lb_season_preview";

/** season_key shape. Also guards the cookie value. */
export const SEASON_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export function isSafeSeasonKey(value: unknown): value is string {
  return typeof value === "string" && SEASON_KEY_PATTERN.test(value);
}

/**
 * Dev-only preview: `/?theme=<season_key>` stores the key in a cookie and redirects to the
 * same URL without the param. `?theme=default` clears it. Returns null when it does nothing,
 * and ALWAYS null in production so real visitors cannot force a theme.
 */
export function handleSeasonPreview(req: NextRequest): NextResponse | null {
  if (process.env.NODE_ENV === "production") return null;

  const theme = req.nextUrl.searchParams.get("theme");
  if (theme === null) return null;

  const url = req.nextUrl.clone();
  url.searchParams.delete("theme");
  const response = NextResponse.redirect(url);

  if (theme === "default" || !isSafeSeasonKey(theme)) {
    response.cookies.delete(SEASON_PREVIEW_COOKIE);
  } else {
    response.cookies.set({
      name: SEASON_PREVIEW_COOKIE,
      value: theme,
      path: "/",
      sameSite: "lax",
      httpOnly: true,
    });
  }
  return response;
}
