import { NextRequest, NextResponse } from "next/server";
import { AuthenticatedSession } from "@/lib/authenticated-session";
import { authorizeAssetAccess } from "@/lib/protected-assets";

function getDirectusConfig(): { baseUrl: string; token: string } | null {
  const baseUrl = (
    process.env.DIRECTUS_URL?.trim() || process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || ""
  ).replace(/\/$/u, "");
  const token = process.env.DIRECTUS_STATIC_TOKEN?.trim() || "";
  return baseUrl && token ? { baseUrl, token } : null;
}

/**
 * Inline-render allowlist (SEC-011). Anything the browser could execute or
 * parse as markup — and any type not imagined when this list was written — is
 * forced to download instead. `image/svg+xml` is excluded on purpose: it is an
 * XML document that runs script inline, and `application/xhtml+xml` was the
 * gap in the previous denylist.
 */
const INLINE_SAFE_CONTENT_TYPES =
  /^image\/(?:png|jpeg|jpg|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon)|^application\/pdf/i;

const ALLOWED_FIT_MODES = new Set(["cover", "contain", "inside", "outside"]);
const ALLOWED_IMAGE_FORMATS = new Set(["webp", "png", "jpg", "jpeg", "avif"]);

function parseBoundedInt(raw: string | null, min: number, max: number): string | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num < min || num > max) return null;
  return String(num);
}

function sanitizeAssetTransformQuery(searchParams: URLSearchParams): string {
  const safe = new URLSearchParams();

  const width = parseBoundedInt(searchParams.get("width"), 1, 2048);
  if (width) safe.set("width", width);

  const height = parseBoundedInt(searchParams.get("height"), 1, 2048);
  if (height) safe.set("height", height);

  const quality = parseBoundedInt(searchParams.get("quality"), 1, 100);
  if (quality) safe.set("quality", quality);

  const fit = searchParams.get("fit")?.toLowerCase();
  if (fit && ALLOWED_FIT_MODES.has(fit)) safe.set("fit", fit);

  const format = searchParams.get("format")?.toLowerCase();
  if (format && ALLOWED_IMAGE_FORMATS.has(format)) safe.set("format", format);

  return safe.toString();
}

/** Shared protected/public asset proxy used by the legacy URL aliases. */
export async function proxyDirectusAsset(
  req: NextRequest,
  id: string,
  session: AuthenticatedSession | null,
): Promise<NextResponse> {
  if (!id || id === "undefined" || id === "null" || id.includes("/")) {
    return NextResponse.json({ error: "Missing asset ID" }, { status: 400 });
  }

  const config = getDirectusConfig();
  if (!config) return NextResponse.json({ error: "Directus base URL not configured." }, { status: 500 });

  const access = await authorizeAssetAccess(id, session);
  if (!access.allowed) {
    if (access.notFound) {
      return NextResponse.json(
        { error: "Asset not found." },
        {
          status: 404,
          headers: {
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
          },
        },
      );
    }
    return NextResponse.json(
      { error: session ? "You are not authorized to access this asset." : "Unauthorized." },
      { status: session ? 403 : 401 },
    );
  }

  try {
    const reqSearchParams = new URL(req.url).searchParams;
    const query = sanitizeAssetTransformQuery(reqSearchParams);
    const forceDownload = reqSearchParams.has("download");
    const baseAssetUrl = `${config.baseUrl}/assets/${encodeURIComponent(id)}`;
    const url = query ? `${baseAssetUrl}?${query}` : baseAssetUrl;
    let response = await fetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${config.token}` },
      cache: "no-store",
    });
    // Fallback to raw asset if Directus rejects transform params for a given file type
    if (!response.ok && query && response.status !== 404) {
      response = await fetch(baseAssetUrl, {
        method: "GET",
        headers: { Authorization: `Bearer ${config.token}` },
        cache: "no-store",
      });
    }
    if (!response.ok) {
      return NextResponse.json(
        { error: "Asset unavailable." },
        {
          status: response.status,
          headers: {
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
          },
        },
      );
    }

    const contentType = response.headers.get("content-type") || "application/octet-stream";
    const isSafeInline = INLINE_SAFE_CONTENT_TYPES.test(contentType);

    const responseHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": access.protected
        ? "private, no-store"
        : "public, max-age=31536000, immutable",
      "CDN-Cache-Control": access.protected
        ? "no-store"
        : "public, max-age=31536000, immutable",
    };
    if (!access.protected) {
      const etag = response.headers.get("etag");
      if (etag) responseHeaders["ETag"] = etag;
      const lastModified = response.headers.get("last-modified");
      if (lastModified) responseHeaders["Last-Modified"] = lastModified;
    }
    if (!isSafeInline || forceDownload) {
      responseHeaders["Content-Disposition"] = "attachment";
    }
    const contentLength = response.headers.get("content-length");
    if (contentLength) responseHeaders["Content-Length"] = contentLength;

    return new NextResponse(Buffer.from(await response.arrayBuffer()), {
      status: 200,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Assets proxy route error:", error);
    return NextResponse.json({ error: "Asset retrieval failed." }, { status: 502 });
  }
}

