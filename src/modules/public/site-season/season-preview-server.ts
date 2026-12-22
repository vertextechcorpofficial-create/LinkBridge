// src/modules/public/site-season/season-preview-server.ts
// Node-runtime-only HMAC-SHA256 signing & verification for admin live preview cookies.
// Never import this module from src/proxy.ts (keep edge-safe helpers in season-preview.ts).
import { createHmac, timingSafeEqual } from "node:crypto";
import { isSafeSeasonKey } from "./season-preview";

const MIN_JWT_SECRET_LENGTH = 32;

function getJwtSecretOrNull(): string | null {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < MIN_JWT_SECRET_LENGTH) return null;
  return secret;
}

export const PREVIEW_TOKEN_VERSION = "v1";
export const PREVIEW_COOKIE_TTL_SEC = 2 * 60 * 60; // 2 hours

const DOMAIN_SALT = "lb_season_preview_v1";

function derivePreviewKey(masterSecret: string): Buffer {
  return createHmac("sha256", masterSecret).update(DOMAIN_SALT).digest();
}

function computeSignature(payload: string, masterSecret: string): string {
  const key = derivePreviewKey(masterSecret);
  return createHmac("sha256", key).update(payload).digest("base64url");
}

/**
 * Pure helper (unit-testable without env vars):
 * Signs a preview token in the format `v1.<seasonKey>.<expUnixSec>.<base64urlSig>`.
 */
export function signPreviewTokenWithSecret(
  seasonKey: string,
  secret: string,
  ttlSec = PREVIEW_COOKIE_TTL_SEC,
  nowMs = Date.now()
): string {
  if (!isSafeSeasonKey(seasonKey)) {
    throw new Error("Invalid season key for preview token.");
  }
  const exp = Math.floor(nowMs / 1000) + Math.max(60, Math.floor(ttlSec));
  const payload = `${PREVIEW_TOKEN_VERSION}.${seasonKey}.${exp}`;
  const sig = computeSignature(payload, secret);
  return `${payload}.${sig}`;
}

/**
 * Pure helper (unit-testable without env vars):
 * Verifies signature and expiry, returning the validated season key or null.
 */
export function verifyPreviewTokenWithSecret(
  token: string | null | undefined,
  secret: string,
  nowMs = Date.now()
): string | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;

  const [version, seasonKey, expRaw, providedSig] = parts;
  if (version !== PREVIEW_TOKEN_VERSION) return null;
  if (!isSafeSeasonKey(seasonKey)) return null;
  if (!/^\d+$/.test(expRaw)) return null;
  if (!providedSig || !/^[A-Za-z0-9_-]+$/.test(providedSig)) return null;

  const expSec = Number(expRaw);
  const nowSec = Math.floor(nowMs / 1000);
  if (!Number.isSafeInteger(expSec) || expSec <= nowSec) return null;

  const payload = `${version}.${seasonKey}.${expRaw}`;
  const expectedSig = computeSignature(payload, secret);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return null;
  if (!timingSafeEqual(a, b)) return null;

  return seasonKey;
}

/** Signs an admin preview cookie using JWT_SECRET. Returns null if secret is unavailable. */
export function signAdminPreviewCookie(seasonKey: string): string | null {
  const secret = getJwtSecretOrNull();
  if (!secret) return null;
  try {
    return signPreviewTokenWithSecret(seasonKey, secret);
  } catch {
    return null;
  }
}

/** Verifies an admin preview cookie using JWT_SECRET. Fails closed to null. */
export function verifyAdminPreviewCookie(rawCookie: string | null | undefined): string | null {
  if (!rawCookie) return null;
  const secret = getJwtSecretOrNull();
  if (!secret) return null;
  try {
    return verifyPreviewTokenWithSecret(rawCookie, secret);
  } catch {
    return null;
  }
}
