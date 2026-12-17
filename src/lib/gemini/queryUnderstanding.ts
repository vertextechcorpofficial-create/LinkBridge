// src/lib/gemini/queryUnderstanding.ts

import { callGeminiMonitored } from "./geminiMonitoring";

export type GeminiExperienceHint =
  | "entry"
  | "junior"
  | "mid"
  | "senior"
  | "manager"
  | "executive";

export type GeminiWorkSetupHint = "Remote" | "Hybrid" | "On-site";

export interface GeminiQueryIntent {
  resolved_role: string | null;
  inferred_skills: string[];
  experience_hint: GeminiExperienceHint | null;
  location_hint: string | null;
  location_aliases: string[];
  work_setup_hint: GeminiWorkSetupHint | null;
  confidence: "HIGH" | "MEDIUM" | "LOW";
}

const VALID_EXPERIENCE_HINTS = new Set<GeminiExperienceHint>([
  "entry",
  "junior",
  "mid",
  "senior",
  "manager",
  "executive",
]);

function normalizeExperienceHint(raw: unknown): GeminiExperienceHint | null {
  if (typeof raw !== "string") return null;
  const norm = raw.trim().toLowerCase();
  if (VALID_EXPERIENCE_HINTS.has(norm as GeminiExperienceHint)) {
    return norm as GeminiExperienceHint;
  }
  if (norm === "jr" || norm === "jr.") return "junior";
  if (norm === "sr" || norm === "sr.") return "senior";
  return null;
}

function normalizeWorkSetupHint(raw: unknown): GeminiWorkSetupHint | null {
  if (typeof raw !== "string") return null;
  const norm = raw.trim().toLowerCase().replace(/\s+/g, "-");
  if (norm === "remote" || norm === "wfh" || norm === "work-from-home") return "Remote";
  if (norm === "hybrid") return "Hybrid";
  if (norm === "on-site" || norm === "onsite") return "On-site";
  return null;
}

function normalizeLocationHint(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length >= 2 && trimmed.length <= 80 ? trimmed : null;
}

function normalizeLocationAliases(raw: unknown, primary: string | null): string[] {
  if (!Array.isArray(raw)) return [];
  const primaryLower = primary?.toLowerCase() ?? "";
  const seen = new Set<string>(primaryLower ? [primaryLower] : []);
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim();
    const key = clean.toLowerCase();
    if (clean.length < 2 || clean.length > 80 || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 4) break;
  }
  return out;
}

const FALLBACK: GeminiQueryIntent = {
  resolved_role: null,
  inferred_skills: [],
  experience_hint: null,
  location_hint: null,
  location_aliases: [],
  work_setup_hint: null,
  confidence: "LOW",
};

/**
 * Expand a natural-language search query into structured intent.
 * Extracts canonical role, skills, seniority, location, and work setup so
 * queries like "Jr. Web Developer at alabang" retain all recruiter intent.
 */
export async function expandQueryWithGemini(
  rawQuery: string,
  context?: { userId?: number; companyId?: number }
): Promise<GeminiQueryIntent> {
  if (!rawQuery || rawQuery.trim().length === 0) return FALLBACK;

  const prompt = `You are a recruitment search assistant in the Philippines.

Given this employer search query: "${rawQuery.trim()}"

Analyze the query and return ONLY a valid JSON object (no markdown, no explanation) with these fields:
- resolved_role: the most specific canonical job title this maps to without seniority or location modifiers (string or null)
- inferred_skills: array of relevant technical skills implied by the query (max 8 skills)
- experience_hint: seniority level if explicitly mentioned or strongly implied — one of "entry", "junior", "mid", "senior", "manager", "executive", or null
- location_hint: city, district, municipality, or province mentioned in the query (string or null)
- location_aliases: array of 0-3 broader city/province names if location_hint is a district/neighborhood (e.g. "Alabang" -> ["Muntinlupa"], "BGC" -> ["Taguig"], "Ortigas" -> ["Pasig", "Mandaluyong"]); otherwise []
- work_setup_hint: work setup if mentioned — one of "Remote", "Hybrid", "On-site", or null
- confidence: "HIGH" if clearly a role/skill search, "MEDIUM" if vague, "LOW" if unrelated to jobs

Examples:
Query: "I need someone who builds React apps"
Response: {"resolved_role":"React Developer","inferred_skills":["React","JavaScript","TypeScript"],"experience_hint":null,"location_hint":null,"location_aliases":[],"work_setup_hint":null,"confidence":"HIGH"}

Query: "Jr. Web Developer at alabang"
Response: {"resolved_role":"Web Developer","inferred_skills":["HTML","CSS","JavaScript"],"experience_hint":"junior","location_hint":"Alabang","location_aliases":["Muntinlupa"],"work_setup_hint":null,"confidence":"HIGH"}

Query: "remote senior backend engineer in cebu"
Response: {"resolved_role":"Backend Engineer","inferred_skills":["Node.js","REST API","SQL"],"experience_hint":"senior","location_hint":"Cebu","location_aliases":[],"work_setup_hint":"Remote","confidence":"HIGH"}

Now process: "${rawQuery.trim()}"`;

  const raw = await callGeminiMonitored({
    prompt,
    feature: "QUERY_UNDERSTANDING",
    endpoint: "lib/gemini/queryUnderstanding",
    userId: context?.userId,
    companyId: context?.companyId,
  });
  if (!raw) return FALLBACK;

  try {
    // Extract JSON block from response (handles cases with stray text)
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return FALLBACK;
    const parsed = JSON.parse(jsonMatch[0]) as Partial<GeminiQueryIntent>;
    const locationHint = normalizeLocationHint(parsed.location_hint);

    return {
      resolved_role: typeof parsed.resolved_role === "string" && parsed.resolved_role.trim()
        ? parsed.resolved_role.trim()
        : null,
      inferred_skills: Array.isArray(parsed.inferred_skills)
        ? parsed.inferred_skills.filter((s): s is string => typeof s === "string").slice(0, 8)
        : [],
      experience_hint: normalizeExperienceHint(parsed.experience_hint),
      location_hint: locationHint,
      location_aliases: normalizeLocationAliases(parsed.location_aliases, locationHint),
      work_setup_hint: normalizeWorkSetupHint(parsed.work_setup_hint),
      confidence: (["HIGH", "MEDIUM", "LOW"] as const).includes(
        parsed.confidence as "HIGH" | "MEDIUM" | "LOW"
      )
        ? (parsed.confidence as "HIGH" | "MEDIUM" | "LOW")
        : "LOW",
    };
  } catch {
    return FALLBACK;
  }
}

/** Determine if a query should be sent to Gemini for understanding.
 *  Simple single-word or known-role queries skip Gemini for cost savings. */
export function shouldExpandWithGemini(query: string): boolean {
  const trimmed = query.trim();
  // Trigger Gemini for longer or sentence-like queries
  const wordCount = trimmed.split(/\s+/).length;
  return wordCount >= 2 || trimmed.length > 12;
}
