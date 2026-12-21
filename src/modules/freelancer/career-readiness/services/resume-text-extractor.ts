import zlib from "node:zlib";
import { directusBase, directusToken } from "../../../../lib/server/env";
import type { PrimaryResumeSummary, ResumeExtractionStatus } from "../types/career-readiness.types";
import { resumeTextCache, type CachedResumeText } from "./career-readiness-cache";

const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const MAX_DOCX_XML_BYTES = 2 * 1024 * 1024;
const MAX_PDF_PAGES = 15;
const MAX_EXTRACTED_CHARS = 25_000;
const MIN_MEANINGFUL_TEXT_CHARS = 30;

function normalizeFileId(fileUrl: string): string | null {
  const raw = String(fileUrl || "").trim();
  if (!raw) return null;
  const cleaned = raw.includes("/assets/")
    ? raw.split("/assets/").pop()?.split(/[?#]/u)[0]
    : raw.split(/[?#]/u)[0];
  const finalId = cleaned?.split("/").filter(Boolean).pop()?.trim();
  return finalId || null;
}

function sanitizeExtractedText(raw: string): string {
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 ? String.fromCharCode(n) : " ";
    });
}

/**
 * Pure-Node ZIP central-directory reader for extracting `word/document.xml`
 * and `word/header*.xml` from DOCX buffers without external dependencies.
 */
export function extractTextFromDocxBuffer(buffer: Buffer): string {
  // Locate End of Central Directory (EOCD) signature: 0x06054b50
  const minOffset = Math.max(0, buffer.length - 65_557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x05 &&
      buffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return "";

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);
  if (centralDirOffset >= buffer.length) return "";

  const xmlSections: string[] = [];
  let cursor = centralDirOffset;

  for (let entry = 0; entry < totalEntries && cursor + 46 <= buffer.length; entry++) {
    // Central Directory File Header signature: 0x02014b50
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) break;

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const nameStart = cursor + 46;
    const fileName = buffer.toString("utf8", nameStart, nameStart + fileNameLen);
    cursor = nameStart + fileNameLen + extraLen + commentLen;

    const isTargetXml =
      fileName === "word/document.xml" ||
      /^word\/header\d*\.xml$/i.test(fileName) ||
      /^word\/footer\d*\.xml$/i.test(fileName);

    if (!isTargetXml || uncompressedSize > MAX_DOCX_XML_BYTES || localHeaderOffset + 30 > buffer.length) continue;
    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) continue;

    const slice = buffer.subarray(dataStart, dataEnd);
    let xmlRaw = "";
    try {
      if (compressionMethod === 0) {
        if (slice.length > MAX_DOCX_XML_BYTES) continue;
        xmlRaw = slice.toString("utf8");
      } else if (compressionMethod === 8) {
        xmlRaw = zlib
          .inflateRawSync(slice, { maxOutputLength: MAX_DOCX_XML_BYTES })
          .toString("utf8");
      } else {
        continue;
      }
    } catch {
      continue;
    }

    const plain = decodeXmlEntities(
      xmlRaw
        .replace(/<\/w:p>/gi, "\n")
        .replace(/<\/w:tr>/gi, "\n")
        .replace(/<w:tab[^>]*\/>/gi, " ")
        .replace(/<[^>]+>/g, " ")
    );
    if (plain.trim()) {
      xmlSections.push(plain);
    }
  }

  return sanitizeExtractedText(xmlSections.join("\n"));
}

async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  const g = globalThis as typeof globalThis & { pdfjsWorker?: unknown };
  if (!g.pdfjsWorker) {
    g.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  }
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
    useWorkerFetch: false,
  });

  const doc = await loadingTask.promise;
  try {
    const pageCount = Math.min(doc.numPages, MAX_PDF_PAGES);
    const pages: string[] = [];

    for (let pageNo = 1; pageNo <= pageCount; pageNo++) {
      const page = await doc.getPage(pageNo);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => {
          if (item && typeof item === "object" && "str" in item && typeof item.str === "string") {
            return item.str;
          }
          return "";
        })
        .filter(Boolean);
      if (strings.length > 0) {
        pages.push(strings.join(" "));
      }
    }

    return sanitizeExtractedText(pages.join("\n"));
  } finally {
    await doc.cleanup().catch(() => undefined);
    await loadingTask.destroy().catch(() => undefined);
  }
}

function classifyFormat(contentType: string, fileName: string | null): "PDF" | "DOCX" | "TXT" | "UNSUPPORTED" {
  const ct = contentType.toLowerCase();
  const ext = (fileName || "").toLowerCase().trim();

  if (ct.includes("pdf") || ext.endsWith(".pdf")) return "PDF";
  if (
    ct.includes("wordprocessingml.document") ||
    ct.includes("application/zip") ||
    ext.endsWith(".docx")
  ) {
    return "DOCX";
  }
  if (ct.startsWith("text/plain") || ext.endsWith(".txt")) return "TXT";
  return "UNSUPPORTED";
}

export async function extractTextFromResumeBuffer(
  buffer: Buffer,
  contentType: string,
  fileName: string | null
): Promise<{ text: string; status: ResumeExtractionStatus }> {
  const format = classifyFormat(contentType, fileName);
  if (format === "UNSUPPORTED") {
    return { text: "", status: "UNSUPPORTED" };
  }

  let text = "";
  if (format === "PDF") {
    text = await extractTextFromPdfBuffer(buffer);
  } else if (format === "DOCX") {
    text = extractTextFromDocxBuffer(buffer);
  } else {
    text = sanitizeExtractedText(buffer.toString("utf8"));
  }

  if (text.length < MIN_MEANINGFUL_TEXT_CHARS) {
    return { text, status: "EMPTY_OR_SCANNED" };
  }
  return { text, status: "OK" };
}

export async function extractPrimaryResumeText(
  userId: number,
  primaryResume: PrimaryResumeSummary
): Promise<CachedResumeText> {
  const cacheKey = `${userId}:${primaryResume.id}:${primaryResume.file_url}`;
  return resumeTextCache.getOrLoad(cacheKey, async () => {
    const base = directusBase();
    const token = directusToken();
    const fileId = normalizeFileId(primaryResume.file_url);

    if (!base || !fileId) {
      return { text: "", status: "UNSUPPORTED" };
    }

    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    try {
      const res = await fetch(`${base}/assets/${encodeURIComponent(fileId)}`, {
        headers,
        cache: "no-store",
      });

      if (!res.ok) {
        console.warn(`[career-readiness] Failed to fetch resume asset ${fileId}: HTTP ${res.status}`);
        return { text: "", status: "EMPTY_OR_SCANNED" };
      }

      const contentLength = Number(res.headers.get("content-length") || 0);
      if (contentLength > MAX_RESUME_BYTES) {
        return { text: "", status: "UNSUPPORTED" };
      }

      const arrayBuffer = await res.arrayBuffer();
      if (arrayBuffer.byteLength > MAX_RESUME_BYTES) {
        return { text: "", status: "UNSUPPORTED" };
      }

      const buffer = Buffer.from(arrayBuffer);
      const contentType = res.headers.get("content-type") || "";
      return await extractTextFromResumeBuffer(buffer, contentType, primaryResume.file_name);
    } catch (err) {
      console.warn("[career-readiness] Resume text extraction failed:", err);
      return { text: "", status: "EMPTY_OR_SCANNED" };
    }
  });
}
