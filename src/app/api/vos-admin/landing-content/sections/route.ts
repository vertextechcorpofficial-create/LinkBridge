// src/app/api/vos-admin/landing-content/sections/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { directusSettled } from "@/lib/server/directus";
import { safeErrorMessage } from "@/lib/api-error";
import { DEFAULT_PAGE_SECTIONS } from "@/modules/public/landing-content/defaults";
import {
  PUBLIC_PAGE_SLUGS,
  publicPageSectionUpsertSchema,
  type PublicPageSectionRecord,
  type PublicPageSlug,
} from "@/modules/public/landing-content/types";
import {
  getPHDateTimeString,
  isTableMissingError,
  recordLandingCmsAudit,
} from "../_helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABLE = "vs_public_page_section";

function parseJsonObj(val: unknown): Record<string, unknown> {
  if (!val) return {};
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const pageFilter = searchParams.get("page");

    const query = pageFilter && (PUBLIC_PAGE_SLUGS as readonly string[]).includes(pageFilter)
      ? `filter[page_slug][_eq]=${encodeURIComponent(pageFilter)}&filter[deleted_at][_null]=true&sort=page_slug,display_order&limit=200`
      : `filter[deleted_at][_null]=true&sort=page_slug,display_order&limit=200`;

    const res = await directusSettled<{ data?: Record<string, unknown>[] }>(`/items/${TABLE}`, {
      query,
    });

    const tableReady = res.ok;
    const dbMap = new Map<string, PublicPageSectionRecord>();

    if (res.ok && Array.isArray(res.data?.data)) {
      for (const row of res.data.data) {
        const slug = String(row.page_slug || "") as PublicPageSlug;
        const key = String(row.section_key || "");
        if (!slug || !key) continue;
        dbMap.set(`${slug}::${key}`, {
          section_id: Number(row.section_id) || undefined,
          page_slug: slug,
          section_key: key,
          title: row.title != null ? String(row.title) : null,
          subtitle: row.subtitle != null ? String(row.subtitle) : null,
          badge_text: row.badge_text != null ? String(row.badge_text) : null,
          content_json: parseJsonObj(row.content_json),
          display_order: Number(row.display_order ?? 0),
          is_visible: Number(row.is_visible) !== 0 && row.is_visible !== false,
          status: row.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
          content_version: Number(row.content_version ?? 1),
          updated_at: row.updated_at ? String(row.updated_at) : null,
        });
      }
    }

    // Merge defaults + DB records so admins always see all editable page sections
    const slugsToInclude: PublicPageSlug[] =
      pageFilter && (PUBLIC_PAGE_SLUGS as readonly string[]).includes(pageFilter)
        ? [pageFilter as PublicPageSlug]
        : [...PUBLIC_PAGE_SLUGS];

    const sections: Array<PublicPageSectionRecord & { source: "database" | "default" }> = [];
    const seen = new Set<string>();

    for (const slug of slugsToInclude) {
      const defaultsForPage = DEFAULT_PAGE_SECTIONS[slug] ?? {};
      for (const [key, def] of Object.entries(defaultsForPage)) {
        const composite = `${slug}::${key}`;
        seen.add(composite);
        const saved = dbMap.get(composite);
        if (saved) {
          sections.push({
            ...saved,
            content_json: { ...def.content_json, ...saved.content_json },
            source: "database",
          });
        } else {
          sections.push({ ...def, source: "default" });
        }
      }
    }

    // Include any custom DB-only sections not present in defaults
    for (const [composite, saved] of dbMap.entries()) {
      if (!seen.has(composite)) {
        sections.push({ ...saved, source: "database" });
      }
    }

    return NextResponse.json({
      ok: true,
      tableReady,
      sections,
    });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/sections GET] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to load landing sections.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = publicPageSectionUpsertSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid section payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = getPHDateTimeString();

    // Check if (page_slug, section_key) already exists
    const lookup = await directusSettled<{ data?: Record<string, unknown>[] }>(`/items/${TABLE}`, {
      query:
        `filter[page_slug][_eq]=${encodeURIComponent(input.page_slug)}` +
        `&filter[section_key][_eq]=${encodeURIComponent(input.section_key)}&limit=1`,
    });

    if (!lookup.ok) {
      if (isTableMissingError(lookup.status, lookup.error)) {
        return NextResponse.json(
          {
            error:
              "Table vs_public_page_section is not available yet. Run scripts/sql/landing-content-cms.sql and expose the collection in Directus first.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: lookup.error || "Database lookup failed." }, { status: 502 });
    }

    const existing = lookup.data?.data?.[0];

    if (existing?.section_id) {
      const currentVersion = Number(existing.content_version ?? 1);
      if (input.expected_version && input.expected_version !== currentVersion) {
        return NextResponse.json(
          {
            error:
              "This section was modified by another administrator. Please reload before saving.",
          },
          { status: 409 }
        );
      }

      const nextVersion = currentVersion + 1;
      const updatePayload = {
        title: input.title ?? null,
        subtitle: input.subtitle ?? null,
        badge_text: input.badge_text ?? null,
        content_json: input.content_json,
        display_order: input.display_order,
        is_visible: input.is_visible ? 1 : 0,
        status: input.status,
        content_version: nextVersion,
        updated_by_user_id: auth.adminId,
        updated_at: now,
        deleted_at: null,
        ...(input.status === "PUBLISHED"
          ? { published_by_user_id: auth.adminId, published_at: now }
          : {}),
      };

      const patched = await directusSettled<{ data?: Record<string, unknown> }>(
        `/items/${TABLE}/${existing.section_id}`,
        { method: "PATCH", body: updatePayload }
      );

      if (!patched.ok) {
        return NextResponse.json(
          { error: patched.error || "Failed to update section." },
          { status: patched.status || 502 }
        );
      }

      const warning = await recordLandingCmsAudit({
        req,
        adminId: auth.adminId,
        eventType: "LANDING_CONTENT_UPDATE",
        action: input.status === "PUBLISHED" ? "PUBLISH" : "UPDATE",
        resourceType: TABLE,
        resourceId: String(existing.section_id),
        reason: `Updated section "${input.page_slug}/${input.section_key}" (v${nextVersion})`,
        oldValues: {
          title: existing.title,
          subtitle: existing.subtitle,
          badge_text: existing.badge_text,
          is_visible: existing.is_visible,
          status: existing.status,
          content_version: currentVersion,
        },
        newValues: {
          title: updatePayload.title,
          subtitle: updatePayload.subtitle,
          badge_text: updatePayload.badge_text,
          is_visible: updatePayload.is_visible,
          status: updatePayload.status,
          content_version: nextVersion,
        },
      });

      return NextResponse.json({
        ok: true,
        data: patched.data?.data ?? { ...updatePayload, section_id: existing.section_id },
        ...(warning ? { warning } : {}),
      });
    }

    const createPayload = {
      page_slug: input.page_slug,
      section_key: input.section_key,
      title: input.title ?? null,
      subtitle: input.subtitle ?? null,
      badge_text: input.badge_text ?? null,
      content_json: input.content_json,
      display_order: input.display_order,
      is_visible: input.is_visible ? 1 : 0,
      status: input.status,
      content_version: 1,
      created_by_user_id: auth.adminId,
      updated_by_user_id: auth.adminId,
      created_at: now,
      updated_at: now,
      ...(input.status === "PUBLISHED"
        ? { published_by_user_id: auth.adminId, published_at: now }
        : {}),
    };

    const created = await directusSettled<{ data?: Record<string, unknown> }>(`/items/${TABLE}`, {
      method: "POST",
      body: createPayload,
    });

    if (!created.ok) {
      return NextResponse.json(
        { error: created.error || "Failed to create section." },
        { status: created.status || 502 }
      );
    }

    const newId = String(created.data?.data?.section_id ?? `${input.page_slug}:${input.section_key}`);
    const warning = await recordLandingCmsAudit({
      req,
      adminId: auth.adminId,
      eventType: "LANDING_CONTENT_UPDATE",
      action: "CREATE",
      resourceType: TABLE,
      resourceId: newId,
      reason: `Created section "${input.page_slug}/${input.section_key}"`,
      newValues: {
        page_slug: input.page_slug,
        section_key: input.section_key,
        title: input.title ?? null,
        status: input.status,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        data: created.data?.data ?? createPayload,
        ...(warning ? { warning } : {}),
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/sections POST] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to save landing section.") },
      { status: 500 }
    );
  }
}
