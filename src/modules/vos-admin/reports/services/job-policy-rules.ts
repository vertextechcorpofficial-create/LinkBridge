import { z } from "zod";
import type { ContentReportReasonCode } from "../types/reports.types";

export type PolicyCategory =
  | "CLEAR"
  | "SCAM"
  | "CREDENTIALS"
  | "DISCRIMINATION"
  | "MISLEADING"
  | "SPAM"
  | "OTHER";

export type PolicyRiskLevel = "CLEAR" | "MEDIUM" | "HIGH" | "UNAVAILABLE";

const DETERMINISTIC_RULES: Record<string, RegExp> = {
  UPFRONT_PAYMENT:
    /\b(?:pay|send|transfer|deposit)\b.{0,45}\b(?:application fee|registration fee|processing fee|training fee|refundable deposit|before (?:applying|starting))\b/i,
  CREDENTIAL_THEFT:
    /\b(?:share|submit|send|provide|enter)\b.{0,50}\b(?:password|one[- ]?time (?:code|password)|otp|bank pin|cvv|atm pin)\b/i,
};

const aiReplySchema = z
  .object({
    score: z.number().min(0).max(100),
    category: z.enum(["CLEAR", "SCAM", "CREDENTIALS", "DISCRIMINATION", "MISLEADING", "SPAM", "OTHER"]),
    summary: z.string().trim().max(400).optional().default(""),
  })
  .strict();

export function detectDeterministicJobRules(snapshot: Record<string, unknown>): string[] {
  const text = JSON.stringify(snapshot).normalize("NFKC");
  return Object.entries(DETERMINISTIC_RULES)
    .filter(([, pattern]) => pattern.test(text))
    .map(([rule]) => rule);
}

export function stripMarkdownCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export function parsePolicyAiReply(raw: string | null | undefined): {
  score: number;
  category: PolicyCategory;
  summary: string;
} | null {
  if (!raw) return null;
  try {
    const cleaned = stripMarkdownCodeFence(raw);
    const parsed = aiReplySchema.parse(JSON.parse(cleaned));
    return {
      score: Math.round(parsed.score),
      category: parsed.category,
      summary: parsed.summary.slice(0, 400),
    };
  } catch {
    return null;
  }
}

export function classifyJobPolicyRisk(score: number | null, matchedRules: string[]): PolicyRiskLevel {
  if (matchedRules.length > 0) return "HIGH";
  if (score === null) return "UNAVAILABLE";
  if (score >= 70) return "HIGH";
  if (score >= 40) return "MEDIUM";
  return "CLEAR";
}

export function mapCategoryToReason(
  category: PolicyCategory | null,
  matchedRules: string[],
): ContentReportReasonCode {
  if (matchedRules.includes("UPFRONT_PAYMENT")) return "UPFRONT_PAYMENT";
  if (matchedRules.includes("CREDENTIAL_THEFT")) return "CREDENTIAL_THEFT";
  switch (category) {
    case "SCAM":
      return "FINANCIAL_SCAM";
    case "CREDENTIALS":
      return "CREDENTIAL_THEFT";
    case "DISCRIMINATION":
      return "DISCRIMINATION";
    case "MISLEADING":
      return "MISLEADING_DESCRIPTION";
    case "SPAM":
      return "SPAM";
    default:
      return "AI_POLICY_FLAG";
  }
}
