// src/app/api/vos-admin/seasonal-themes/upload/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const MAX_STICKER_BYTES = 512 * 1024; // 512 KB
const MAX_STICKER_DIM = 512; // 512 x 512 px max
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/webp"]);
const UPLOAD_TIMEOUT_MS = 10_000;

function getDirectusConfig(): { baseUrl: string; token: string } | null {
  const baseUrl = (
    process.env.DIRECTUS_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
    ""
  )
    .split("#")[0]
    .trim()
    .replace(/\/$/, "");
  const token = (process.env.DIRECTUS_STATIC_TOKEN || "").split("#")[0].trim();
  return baseUrl ? { baseUrl, token } : null;
}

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

function readUInt24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

function readUInt16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUInt32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

/** Lightweight header-only PNG/WebP dimension check (prevents decompression bombs). */
function getImageDimensions(
  bytes: Uint8Array,
  mime: string
): { width: number; height: number } | null {
  if (mime === "image/png") {
    if (bytes.length < 24) return null;
    // IHDR chunk starts at byte 12 ("IHDR")
    if (
      bytes[12] !== 0x49 ||
      bytes[13] !== 0x48 ||
      bytes[14] !== 0x44 ||
      bytes[15] !== 0x52
    ) {
      return null;
    }
    const width = readUInt32BE(bytes, 16);
    const height = readUInt32BE(bytes, 20);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (mime === "image/webp") {
    if (bytes.length < 30) return null;
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunk === "VP8X" && bytes.length >= 30) {
      const width = readUInt24LE(bytes, 24) + 1;
      const height = readUInt24LE(bytes, 27) + 1;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8 " && bytes.length >= 30) {
      // Lossy VP8 bitstream header starts at byte 20; frame tag + start code 9d 01 2a at 23..25
      if (bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        const width = readUInt16LE(bytes, 26) & 0x3fff;
        const height = readUInt16LE(bytes, 28) & 0x3fff;
        return width > 0 && height > 0 ? { width, height } : null;
      }
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      // Lossless VP8L signature 0x2f at byte 20
      if (bytes[20] === 0x2f) {
        const b1 = bytes[21];
        const b2 = bytes[22];
        const b3 = bytes[23];
        const b4 = bytes[24];
        const width = 1 + (((b2 & 0x3f) << 8) | b1);
        const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
        return width > 0 && height > 0 ? { width, height } : null;
      }
    }
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdministrator(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const config = getDirectusConfig();
    if (!config) {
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

    const dims = getImageDimensions(bytes, file.type);
    if (!dims) {
      return NextResponse.json(
        { error: "Could not verify sticker image dimensions." },
        { status: 400 }
      );
    }
    if (dims.width > MAX_STICKER_DIM || dims.height > MAX_STICKER_DIM) {
      return NextResponse.json(
        {
          error: `Sticker image must be ${MAX_STICKER_DIM}x${MAX_STICKER_DIM} pixels or smaller (got ${dims.width}x${dims.height}).`,
        },
        { status: 400 }
      );
    }

    const cleanBlob = new Blob([buffer], { type: file.type });
    const ext = file.type === "image/webp" ? "webp" : "png";
    const safeName = `season-sticker-${Date.now()}.${ext}`;

    const directusFormData = new FormData();
    directusFormData.append("file", cleanBlob, safeName);

    const headers: Record<string, string> = {};
    if (config.token) {
      headers["Authorization"] = `Bearer ${config.token}`;
    }

    const uploadRes = await fetch(`${config.baseUrl}/files`, {
      method: "POST",
      headers,
      body: directusFormData,
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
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
    console.error("[api/vos-admin/seasonal-themes/upload POST] Error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Sticker upload failed.") },
      { status: 500 }
    );
  }
}
