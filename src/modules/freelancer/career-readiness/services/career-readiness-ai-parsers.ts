import {
  careerReadinessInsightsSchema,
  practiceEvaluationSchema,
  type CareerReadinessInsights,
  type PracticeEvaluation,
} from "../types/career-readiness.types";

export function sanitizeForPrompt(text: string, maxChars: number): string {
  return String(text || "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/```+/g, "'")
    .replace(/<\/?(?:CANDIDATE_DATA|PRACTICE_ANSWER|SYSTEM)[^>]*>/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxChars);
}

export function stripMarkdownCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

export function parseAndValidateInsightsJson(raw: string | null): CareerReadinessInsights | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(stripMarkdownCodeFences(raw));
    const validated = careerReadinessInsightsSchema.safeParse(parsed);
    if (!validated.success) return null;
    return validated.data;
  } catch {
    return null;
  }
}

export function parseAndValidatePracticeEvaluationJson(raw: string | null): PracticeEvaluation | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(stripMarkdownCodeFences(raw));
    const validated = practiceEvaluationSchema.safeParse(parsed);
    if (!validated.success) return null;
    return {
      ...validated.data,
      score: Math.min(100, Math.max(0, Math.round(validated.data.score))),
    };
  } catch {
    return null;
  }
}
