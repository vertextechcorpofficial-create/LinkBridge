import { NextRequest, NextResponse } from "next/server";
import { verifyPasswordResetCode } from "@/modules/auth/services/auth.service";
import { getClientIp, rateLimitRetryAfterMs, tooManyRequestsResponse } from "@/lib/rate-limit";
import { safeErrorMessage } from "@/lib/api-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// SEC-007: same budget as /reset-password — this endpoint checks the same code.
const VERIFY_TARGET_REQUESTS = 6;
const VERIFY_IP_REQUESTS = 15;
const VERIFY_WINDOW_MS = 10 * 60_000;

export async function POST(req: NextRequest) {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const otp = typeof body?.otp === "string" ? body.otp.trim() : "";

    if (!email || !otp) {
        return NextResponse.json(
            { ok: false, message: "Email and reset code are required." },
            { status: 400 }
        );
    }

    const retryAfterMs =
        rateLimitRetryAfterMs("auth:verify-reset-code:target", email, VERIFY_TARGET_REQUESTS, VERIFY_WINDOW_MS) ||
        rateLimitRetryAfterMs("auth:verify-reset-code:ip", getClientIp(req), VERIFY_IP_REQUESTS, VERIFY_WINDOW_MS);
    if (retryAfterMs) return tooManyRequestsResponse(retryAfterMs);

    try {
        await verifyPasswordResetCode(email, otp);

        return NextResponse.json(
            { ok: true, message: "Code verified." },
            { status: 200 }
        );

    } catch (err: unknown) {
        console.error("[auth/verify-reset-code] Error:", err);

        const errorMessage = err instanceof Error ? err.message : "An unexpected error occurred.";
        const isExpired = errorMessage === 'Reset code has expired.';
        const status = (errorMessage.includes("Invalid") || errorMessage.includes("expired") || errorMessage.includes("required")) ? 400 : 500;

        return NextResponse.json(
            {
                ok: false,
                message: status === 500 ? safeErrorMessage(err, "An unexpected error occurred.") : errorMessage,
                ...(isExpired ? { expired: true } : {}),
            },
            { status }
        );
    }
}
