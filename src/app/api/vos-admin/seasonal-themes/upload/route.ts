// src/app/api/vos-admin/seasonal-themes/upload/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";

export const dynamic = "force-dynamic";

const DIRECTUS_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "")
  .split("#")[0]
  .trim()
  .replace(/\/$/, "");
const DIRECTUS_TOKEN = (process.env.DIRECTUS_STATIC_TOKEN || "")
  .split("#")[0]
  .trim();

const MAX_STICKER_BYTES = 512 * 1024; // 512 KB
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/webp"]);

function hasValidImageMagicBytes(bytes: Uint8Array, mime: string): boolean {
  if (mime === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mime === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50 // P
    );
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdministrator(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!DIRECTUS_BASE) {
      return NextResponse.json(
        { error: "Directus API base URL is not configured." },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No sticker file provided." }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only transparent PNG or WebP images are allowed (SVG is not permitted)." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_STICKER_BYTES) {
      return NextResponse.json(
        { error: "Sticker image must be 512 KB or smaller." },
        { status: 400 }
      );
    }

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (!hasValidImageMagicBytes(bytes, file.type)) {
      return NextResponse.json(
        { error: "File contents do not match a valid PNG or WebP image." },
        { status: 400 }
      );
    }

    const cleanBlob = new Blob([buffer], { type: file.type });
    const ext = file.type === "image/webp" ? "webp" : "png";
    const safeName = `season-sticker-${Date.now()}.${ext}`;

    const directusFormData = new FormData();
    directusFormData.append("file", cleanBlob, safeName);

    const headers: Record<string, string> = {};
    if (DIRECTUS_TOKEN) {
      headers["Authorization"] = `Bearer ${DIRECTUS_TOKEN}`;
    }

    const uploadRes = await fetch(`${DIRECTUS_BASE}/files`, {
      method: "POST",
      headers,
      body: directusFormData,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      console.error("[Seasonal Themes Upload Directus Error]:", errText);
      return NextResponse.json(
        { error: "Failed to upload sticker image to Directus." },
        { status: 502 }
      );
    }

    const uploadJson = await uploadRes.json();
    const fileId: string | undefined = uploadJson?.data?.id;
    if (!fileId) {
      return NextResponse.json(
        { error: "Directus did not return a file ID." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      file_id: fileId,
      file_url: `/api/assets/${fileId}`,
      title: uploadJson.data?.title || safeName,
    });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json(
      { error: err.message || "Sticker upload failed." },
      { status: 500 }
    );
  }
}
