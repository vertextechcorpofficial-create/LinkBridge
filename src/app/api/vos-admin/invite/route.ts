import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateRequest,
  isAdministratorSession,
} from "@/lib/authenticated-session";
import { createAuditRecordStrictRepo } from "@/modules/vos-admin/audit-trail";

const DIRECTUS_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
const DIRECTUS_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;

function resolveInviteOrigin(req: Request): string | null {
    const candidates: Array<string | null | undefined> = [
        process.env.NEXT_PUBLIC_SITE_URL,
        process.env.NEXT_PUBLIC_APP_URL,
    ];

    const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    if (forwardedHost) {
        candidates.push(`${forwardedProto || "http"}://${forwardedHost}`);
    }

    const host = req.headers.get("host")?.trim();
    if (host) {
        candidates.push(`${forwardedProto || "http"}://${host}`);
    }

    try {
        candidates.push(new URL(req.url).origin);
    } catch {
    }

    for (const raw of candidates) {
        if (!raw) continue;
        const trimmed = raw.trim().replace(/\/+$/, "");
        if (!trimmed || trimmed.includes("undefined")) continue;
        try {
            const parsed = new URL(trimmed);
            if (parsed.protocol === "http:" || parsed.protocol === "https:") {
                return parsed.origin;
            }
        } catch {
            continue;
        }
    }
    return null;
}

function getHeaders() {
    const h: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
    };
    if (DIRECTUS_TOKEN) h['Authorization'] = `Bearer ${DIRECTUS_TOKEN}`;
    return h;
}

const inviteBodySchema = z.object({
    school_id: z.number().int().positive(),
    invited_email: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "A valid email is required."),
});

export async function POST(req: NextRequest) {
    try {
        const session = await authenticateRequest(req);
        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        if (!isAdministratorSession(session)) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        const adminId = Number(session.userId);

        const parsed = inviteBodySchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
        }
        const { school_id, invited_email } = parsed.data;

        const baseUrl = resolveInviteOrigin(req);
        if (!baseUrl) {
            return NextResponse.json(
                { error: "Invite link origin is not configured." },
                { status: 500 }
            );
        }

        const token = crypto.randomUUID();
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 72);

        const tokenUrl = `${DIRECTUS_BASE}/items/vs_invite_token`;
        const res = await fetch(tokenUrl, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({
                token,
                school_id,
                invited_email,
                invited_by: adminId,
                expires_at: expiresAt.toISOString(),
                is_used: false,
            }),
        });

        if (!res.ok) {
            const errJson = await res.json().catch(() => null);
            return NextResponse.json(
                { error: errJson?.errors?.[0]?.message || "Failed to create invite token" },
                { status: 502 }
            );
        }

        const warnings: string[] = [];
        try {
            await createAuditRecordStrictRepo({
                event_type: "SCHOOL_ADMIN_INVITE_CREATED",
                event_category: "SCHOOL",
                action: "CREATE",
                status: "SUCCESS",
                actor_type: "ADMIN",
                actor_user_id: Number.isSafeInteger(adminId) ? adminId : null,
                resource_type: "SCHOOL",
                resource_id: String(school_id),
                organization_type: "SCHOOL",
                organization_id: school_id,
                reason: "Generated school administrator registration invite",
                new_values: {
                    school_id,
                    invited_email,
                    expires_at: expiresAt.toISOString(),
                },
            });
        } catch (auditErr) {
            console.error("[invite] Audit log failed:", auditErr);
            warnings.push("Invite was created, but the audit trail entry could not be recorded.");
        }

        const invitationUrl = `${baseUrl}/school-register?token=${token}`;

        return NextResponse.json({
            invitation_url: invitationUrl,
            expires_at: expiresAt.toISOString(),
            ...(warnings.length > 0 ? { warnings } : {}),
        });
    } catch (error: unknown) {
        console.error("Invite API error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
