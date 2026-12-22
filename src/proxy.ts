// src/proxy.ts
import { NextRequest, NextResponse } from "next/server";
import * as jose from "jose";
import { canAuthenticate, isSessionEpochStale, isSessionRevoked } from "@/lib/status-validator";
import { getJwtVerificationSecret } from "@/modules/auth/registration/registration.session";
import { isDevAuthBypassEnabled } from "@/lib/dev-auth-bypass";
import { handleSeasonPreview } from "@/modules/public/site-season/season-preview";

const COOKIE_NAME = "vos_sync_access_token";
const PROTECTED_PREFIXES = ["/dashboard", "/scm", "/fm", "/hrm", "/bia", "/arf", "/cafeteria", "/linkbridge", "/main-dashboard"];
const AUTH_OR_SENSITIVE_PREFIXES = [
    "/login",
    "/signup",
    "/forgot-password",
    "/auth",
    "/cancelled",
    "/school-register",
    "/student-register",
];
const PUBLIC_FILE = /\.(.*)$/;

function extractOrigin(raw?: string): string | null {
    const trimmed = raw?.trim();
    if (!trimmed) return null;
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
        return parsed.origin;
    } catch {
        return null;
    }
}

function buildCspHeader(nonce: string, isDev: boolean): string {
    const extraOrigins = Array.from(
        new Set(
            [extractOrigin(process.env.DIRECTUS_URL), extractOrigin(process.env.NEXT_PUBLIC_API_BASE_URL)].filter(
                (origin): origin is string => Boolean(origin)
            )
        )
    );
    const extraImgOrigins = extraOrigins.length > 0 ? ` ${extraOrigins.join(" ")}` : "";

    const directives = [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
        `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
        "style-src-attr 'unsafe-inline'",
        `img-src 'self' data: blob: https://lh3.googleusercontent.com https://media.licdn.com https://platform-lookaside.fbsbx.com${extraImgOrigins}`,
        "font-src 'self' data:",
        `connect-src 'self' https://challenges.cloudflare.com${isDev ? " ws:" : ""}`,
        "frame-src 'self' https://challenges.cloudflare.com",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
    ];

    return directives.join("; ");
}

function isProtectedPath(pathname: string) {
    const pathLower = pathname.toLowerCase();
    return PROTECTED_PREFIXES.some((p) => pathLower === p || pathLower.startsWith(`${p}/`));
}

function isAuthOrSensitivePath(pathname: string) {
    const pathLower = pathname.toLowerCase();
    return AUTH_OR_SENSITIVE_PREFIXES.some((p) => pathLower === p || pathLower.startsWith(`${p}/`));
}

function isOAuthPopupRoute(pathname: string) {
    const pathLower = pathname.toLowerCase();
    return (
        pathLower === "/auth/popup-callback" ||
        pathLower.startsWith("/auth/popup-callback/") ||
        pathLower.startsWith("/api/auth/")
    );
}

function applySecurityHeaders(response: NextResponse, cspValue: string, pathname: string): NextResponse {
    response.headers.set("Content-Security-Policy", cspValue);
    response.headers.set("X-Frame-Options", "SAMEORIGIN");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    response.headers.set(
        "Cross-Origin-Opener-Policy",
        isOAuthPopupRoute(pathname) ? "unsafe-none" : "same-origin-allow-popups"
    );
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    response.headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=(self)");

    if (
        !pathname.startsWith("/_next") &&
        !PUBLIC_FILE.test(pathname) &&
        (isProtectedPath(pathname) || isAuthOrSensitivePath(pathname))
    ) {
        response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
        response.headers.set("Pragma", "no-cache");
    }

    return response;
}

export async function proxy(req: NextRequest) {
    const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
    const isDev = process.env.NODE_ENV !== "production";
    const cspValue = buildCspHeader(nonce, isDev);

    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", cspValue);

    const nextResponse = () =>
        NextResponse.next({
            request: {
                headers: requestHeaders,
            },
        });

    const response = await handleProxy(req, nextResponse);
    return applySecurityHeaders(response, cspValue, req.nextUrl.pathname);
}

async function handleProxy(req: NextRequest, nextResponse: () => NextResponse): Promise<NextResponse> {
    const { pathname } = req.nextUrl;

    if (
        !pathname.startsWith("/_next") &&
        !pathname.startsWith("/api/") &&
        !PUBLIC_FILE.test(pathname)
    ) {
        const previewResponse = handleSeasonPreview(req);
        if (previewResponse) return previewResponse;
    }

    if (isDevAuthBypassEnabled()) {
        return nextResponse();
    }

    if (
        pathname.startsWith("/_next") ||
        pathname.startsWith("/favicon.ico") ||
        pathname.startsWith("/robots.txt") ||
        pathname.startsWith("/sitemap.xml") ||
        pathname.startsWith("/server-down") ||
        pathname.startsWith("/api/health") ||
        PUBLIC_FILE.test(pathname)
    ) {
        return nextResponse();
    }

    if (pathname === "/login" || pathname === "/signup") {
        const token = req.cookies.get(COOKIE_NAME)?.value;
        if (token) {
            try {
                const secret = getJwtVerificationSecret();
                const { payload } = await jose.jwtVerify(token, secret);
                const userRoleId = Number(payload.role_id);
                const userRoleName = typeof payload.role_name === "string" ? payload.role_name : (typeof payload.role === "string" ? payload.role : "");
                const roleUpper = userRoleName.toUpperCase();

                let roleDashboard = "/linkbridge/freelancer/dashboard";
                if (userRoleId === 2 || roleUpper === "CLIENT" || roleUpper === "EMPLOYER") {
                    roleDashboard = "/linkbridge/client/dashboard";
                } else if (userRoleId === 3 || roleUpper === "ADMIN" || roleUpper === "ADMINISTRATOR") {
                    roleDashboard = "/linkbridge/admin";
                } else if (userRoleId === 4 || roleUpper === "SCHOOL_ADMIN" || roleUpper === "SCH_ADMIN" || roleUpper === "SCHOOL") {
                    roleDashboard = "/linkbridge/school-admin";
                }

                // Break redirect loop if user is already on /login?next=<dashboard>
                const nextParam = req.nextUrl.searchParams.get("next");
                if (nextParam && nextParam === roleDashboard) {
                    const isHttps = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
                    const response = nextResponse();
                    response.cookies.delete(COOKIE_NAME);
                    response.cookies.set({
                        name: COOKIE_NAME,
                        value: "",
                        httpOnly: true,
                        sameSite: "lax",
                        secure: isHttps,
                        path: "/",
                        expires: new Date(0),
                        maxAge: 0,
                    });
                    return response;
                }

                const url = req.nextUrl.clone();
                url.pathname = roleDashboard;
                url.searchParams.delete("next");
                return NextResponse.redirect(url);
            } catch {
                // Stale or invalid token — clear and proceed to login/signup page
                const isHttps = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
                const response = nextResponse();
                response.cookies.delete(COOKIE_NAME);
                response.cookies.set({
                    name: COOKIE_NAME,
                    value: "",
                    httpOnly: true,
                    sameSite: "lax",
                    secure: isHttps,
                    path: "/",
                    expires: new Date(0),
                    maxAge: 0,
                });
                return response;
            }
        }
        return nextResponse();
    }

    if (
        pathname.startsWith("/api/auth/login") ||
        pathname.startsWith("/api/auth/signup") ||
        pathname.startsWith("/api/auth/logout") ||
        pathname.startsWith("/api/auth/google")
    ) {
        return nextResponse();
    }

    if (!isProtectedPath(pathname)) {
        return nextResponse();
    }

    const token = req.cookies.get(COOKIE_NAME)?.value;
    if (!token) {
        return redirectToLogin(req);
    }

    try {
        const secret = getJwtVerificationSecret();
        const { payload } = await jose.jwtVerify(token, secret);

        const userRoleName = typeof payload.role_name === "string"
            ? payload.role_name.toUpperCase()
            : (typeof payload.role === "string" ? payload.role.toUpperCase() : "");
        const pathLower = pathname.toLowerCase();
        let dbRoleId: number | null = null;

        // Exclude suspended page, appeal API, and logout routes from redirection checks
        if (
            pathLower !== "/linkbridge/suspended" &&
            !pathLower.startsWith("/api/account/appeal") &&
            !pathLower.startsWith("/api/auth/logout") &&
            pathLower !== "/logout"
        ) {
            const userId = Number(payload.sub || payload.user_id || payload.id);
            const DIRECTUS_BASE = (
                process.env.DIRECTUS_URL || process.env.NEXT_PUBLIC_API_BASE_URL || ""
            ).replace(/\/$/, "");
            const DIRECTUS_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;
            const headers: Record<string, string> = { Accept: "application/json" };
            if (DIRECTUS_TOKEN) headers["Authorization"] = `Bearer ${DIRECTUS_TOKEN}`;

            try {
                const fields = "user_id,role_id,status,otp_verified,is_blocked,lock_until,session_epoch";
                const statusRes = await fetch(`${DIRECTUS_BASE}/items/vs_user/${userId}?fields=${fields}`, {
                    headers,
                    cache: "no-store",
                });

                if (statusRes.ok) {
                    const statusJson = await statusRes.json();
                    const dbUser = statusJson?.data;
                    if (dbUser) {
                        if (!canAuthenticate(dbUser)) {
                            const url = req.nextUrl.clone();
                            url.pathname = "/linkbridge/suspended";
                            return NextResponse.redirect(url);
                        }

                        const sid = typeof payload.sid === "string" ? payload.sid : null;
                        if (sid) {
                            if (await isSessionRevoked(sid)) {
                                return redirectToLogin(req);
                            }
                        } else if (isSessionEpochStale(dbUser.session_epoch, payload.iat)) {
                            return redirectToLogin(req);
                        }

                        const parsedDbRoleId = Number(dbUser.role_id);
                        if (Number.isSafeInteger(parsedDbRoleId) && parsedDbRoleId > 0) {
                            dbRoleId = parsedDbRoleId;
                        }
                    } else {
                        return redirectToLogin(req);
                    }
                } else if (statusRes.status === 404) {
                    return redirectToLogin(req);
                } else {
                    console.error(`[Proxy] Directus returned status ${statusRes.status} for user #${userId}; failing closed.`);
                    return redirectToLogin(req);
                }
            } catch (err) {
                console.error("[Proxy] Account status check failed; failing closed:", err);
                return redirectToLogin(req);
            }
        }

        let isAuthorized = true;
        const userRoleId = dbRoleId ?? Number(payload.role_id);
        const allowRoleNameFallback = dbRoleId === null;
        const isAdminRole =
            userRoleId === 3 ||
            (allowRoleNameFallback && (userRoleName === "ADMIN" || userRoleName === "ADMINISTRATOR"));
        const isFreelancerRole =
            userRoleId === 1 ||
            (allowRoleNameFallback && userRoleName === "FREELANCER");
        const isClientRole =
            userRoleId === 2 ||
            (allowRoleNameFallback && (userRoleName === "CLIENT" || userRoleName === "EMPLOYER"));
        const isSchoolAdminRole =
            userRoleId === 4 ||
            (allowRoleNameFallback &&
                (userRoleName === "SCHOOL_ADMIN" ||
                    userRoleName === "SCH_ADMIN" ||
                    userRoleName === "SCHOOL ADMINISTRATOR" ||
                    userRoleName === "SCHOOLADMIN" ||
                    userRoleName === "SCHOOL"));

        if (pathLower.startsWith("/linkbridge/freelancer") && !isAdminRole && !isFreelancerRole) {
            isAuthorized = false;
        } else if (pathLower.startsWith("/linkbridge/admin") && !isAdminRole) {
            isAuthorized = false;
        } else if (pathLower.startsWith("/linkbridge/client") && !isAdminRole && !isClientRole) {
            isAuthorized = false;
        } else if (pathLower.startsWith("/linkbridge/school-admin") && !isAdminRole && !isSchoolAdminRole) {
            isAuthorized = false;
        } else if ((pathLower === "/main-dashboard" || pathLower.startsWith("/main-dashboard/")) && !isAdminRole) {
            isAuthorized = false;
        }

        if (!isAuthorized) {
            let roleDashboard = "/linkbridge/freelancer/dashboard";
            if (isClientRole) {
                roleDashboard = "/linkbridge/client/dashboard";
            } else if (isAdminRole) {
                roleDashboard = "/linkbridge/admin";
            } else if (isSchoolAdminRole) {
                roleDashboard = "/linkbridge/school-admin";
            }
            const url = req.nextUrl.clone();
            url.pathname = roleDashboard;
            url.searchParams.delete("next");
            return NextResponse.redirect(url);
        }

        const response = nextResponse();

        // Prevent browser caching (bfcache) so the back button forces a new request to proxy
        response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");

        return response;
    } catch (err) {
        console.error("[Proxy] JWT verification failed:", err);
        return redirectToLogin(req);
    }
}

function redirectToLogin(req: NextRequest) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", req.nextUrl.pathname);
    const response = NextResponse.redirect(url);
    const isHttps = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
    response.cookies.delete(COOKIE_NAME);
    response.cookies.set({
        name: COOKIE_NAME,
        value: "",
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        expires: new Date(0),
        maxAge: 0,
    });
    return response;
}

export const config = {
    matcher: ["/:path*"],
};
