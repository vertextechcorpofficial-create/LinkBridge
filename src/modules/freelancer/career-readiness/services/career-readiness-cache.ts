import crypto from "node:crypto";
import { TtlLruCache } from "../../../../lib/server/ttl-lru-cache";
import {
  CAREER_READINESS_AI_DAILY_QUOTA,
  type DeterministicScanResult,
  type InsightsResponse,
  type PrimaryResumeSummary,
  type ResumeExtractionStatus,
} from "../types/career-readiness.types";

export const CAREER_READINESS_SCAN_RATE_LIMIT = {
  limit: 10,
  windowMs: 60_000,
} as const;

export const CAREER_READINESS_INSIGHTS_RATE_LIMIT = {
  limit: 5,
  windowMs: 60_000,
} as const;

export interface CachedResumeText {
  text: string;
  status: ResumeExtractionStatus;
}

const MAX_QUOTA_USERS = 10_000;

interface GlobalCareerReadinessCaches {
  resumeTextCache?: TtlLruCache<CachedResumeText>;
  scanResultCache?: TtlLruCache<DeterministicScanResult>;
  insightsCache?: TtlLruCache<InsightsResponse>;
  dailyAiQuotaMap?: Map<string, { count: number; dateKey: string }>;
}

const globalCaches = globalThis as typeof globalThis & {
  __linkbridgeCareerReadiness?: GlobalCareerReadinessCaches;
};

const store = (globalCaches.__linkbridgeCareerReadiness ??= {});

export const resumeTextCache = (store.resumeTextCache ??= new TtlLruCache<CachedResumeText>({
  maxEntries: 200,
  defaultTtlMs: 30 * 60_000,
}));

export const scanResultCache = (store.scanResultCache ??= new TtlLruCache<DeterministicScanResult>({
  maxEntries: 300,
  defaultTtlMs: 15 * 60_000,
}));

export const insightsCache = (store.insightsCache ??= new TtlLruCache<InsightsResponse>({
  maxEntries: 300,
  defaultTtlMs: 30 * 60_000,
}));

const dailyAiQuotaMap = (store.dailyAiQuotaMap ??= new Map<string, { count: number; dateKey: string }>());

function currentManilaDateKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function evictQuotaIfNeeded(todayKey: string): void {
  for (const [key, entry] of dailyAiQuotaMap) {
    if (entry.dateKey !== todayKey) {
      dailyAiQuotaMap.delete(key);
    }
  }
  while (dailyAiQuotaMap.size >= MAX_QUOTA_USERS) {
    const oldest = dailyAiQuotaMap.keys().next();
    if (oldest.done) break;
    dailyAiQuotaMap.delete(oldest.value);
  }
}

export function getDailyAiQuotaRemaining(
  userId: number,
  dailyLimit: number = CAREER_READINESS_AI_DAILY_QUOTA,
  now: Date = new Date()
): number {
  const todayKey = currentManilaDateKey(now);
  const entry = dailyAiQuotaMap.get(String(userId));
  if (!entry || entry.dateKey !== todayKey) {
    return dailyLimit;
  }
  return Math.max(0, dailyLimit - entry.count);
}

export function consumeDailyAiQuota(
  userId: number,
  dailyLimit: number = CAREER_READINESS_AI_DAILY_QUOTA,
  now: Date = new Date()
): { allowed: boolean; remaining: number } {
  const todayKey = currentManilaDateKey(now);
  const key = String(userId);
  const entry = dailyAiQuotaMap.get(key);

  if (!entry || entry.dateKey !== todayKey) {
    if (!entry && dailyAiQuotaMap.size >= MAX_QUOTA_USERS) {
      evictQuotaIfNeeded(todayKey);
    }
    dailyAiQuotaMap.set(key, { count: 1, dateKey: todayKey });
    return { allowed: true, remaining: Math.max(0, dailyLimit - 1) };
  }

  if (entry.count >= dailyLimit) {
    return { allowed: false, remaining: 0 };
  }

  entry.count += 1;
  return { allowed: true, remaining: Math.max(0, dailyLimit - entry.count) };
}

export function resetDailyAiQuotaForTests(): void {
  dailyAiQuotaMap.clear();
}

export function invalidateUserReadinessCache(userId: number): void {
  const prefix = `${userId}:`;
  scanResultCache.invalidatePrefix(prefix);
  insightsCache.invalidatePrefix(prefix);
}

export function computeReadinessFingerprint(input: {
  profile: unknown;
  primaryResume: PrimaryResumeSummary;
  targetKey: string;
  taxonomyVersion: string;
}): string {
  const payload = JSON.stringify({
    profile: input.profile,
    resumeId: input.primaryResume.id,
    resumeFileUrl: input.primaryResume.file_url,
    targetKey: input.targetKey,
    taxonomyVersion: input.taxonomyVersion,
  });
  return crypto.createHash("sha256").update(payload).digest("hex").slice(0, 24);
}
