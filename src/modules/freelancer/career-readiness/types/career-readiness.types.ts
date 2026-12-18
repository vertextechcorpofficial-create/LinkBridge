import { z } from "zod";

export const MAX_AI_CONTEXT_CHARS = 4000;
export const MAX_PRACTICE_ANSWER_CHARS = 1500;
export const CAREER_READINESS_AI_DAILY_QUOTA = 20;

export type ReadinessPipelineStatus =
  | "IDLE"
  | "ANALYZING_PROFILE"
  | "EVALUATING_TAXONOMY"
  | "GENERATING_INSIGHTS"
  | "COMPLETED"
  | "AI_UNAVAILABLE_FALLBACK";

export type TargetType = "ROLE" | "JOB";

export interface CanonicalRoleTarget {
  role_id: number;
  role_name: string;
  category_id: number | null;
  category_name: string | null;
  experience_level: string | null;
  skill_count: number;
}

export interface JobTarget {
  job_id: number;
  job_title: string;
  company_name: string | null;
  job_type: string | null;
  work_arrangement: string | null;
  job_location: string | null;
  is_saved: boolean;
}

export interface PrimaryResumeSummary {
  id: number;
  file_url: string;
  file_name: string | null;
  uploaded_at: string | null;
}

export type SkillEvidenceSource = "PROFILE" | "EXPERIENCE" | "RESUME";

export type SkillMatchTier =
  | "EXACT"
  | "ALIAS"
  | "RELATION"
  | "HIERARCHY"
  | "CATEGORY"
  | "RESUME_MENTION"
  | "NONE";

export interface EvaluatedSkillItem {
  skill_id: number | null;
  skill_name: string;
  is_required: boolean;
  importance_weight: number;
  matched: boolean;
  match_tier: SkillMatchTier;
  matched_via: string | null;
  sources: SkillEvidenceSource[];
  score: number;
  reason: string;
}

export type ResumeExtractionStatus = "OK" | "EMPTY_OR_SCANNED" | "UNSUPPORTED";

export interface ReadinessBreakdown {
  requiredSkillsScore: number;
  preferredSkillsScore: number;
  resumeKeywordScore: number;
  profileDepthScore: number;
}

export interface DeterministicScanResult {
  targetType: TargetType;
  targetId: number;
  targetTitle: string;
  targetSubtitle: string | null;
  readinessScore: number;
  breakdown: ReadinessBreakdown;
  matchedRequiredSkills: EvaluatedSkillItem[];
  matchedPreferredSkills: EvaluatedSkillItem[];
  missingRequiredSkills: EvaluatedSkillItem[];
  missingPreferredSkills: EvaluatedSkillItem[];
  matchedKeywords: string[];
  missingResumeKeywords: string[];
  resumeExtractedChars: number;
  resumeExtractionStatus: ResumeExtractionStatus;
  primaryResume: PrimaryResumeSummary;
  fingerprint: string;
  scannedAt: string;
  cached: boolean;
}

export interface GapExplanationItem {
  skill: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  explanation: string;
}

export interface ResumeKeywordSuggestion {
  keyword: string;
  section: string;
  phrasingTip: string;
}

export interface StudyPlanStep {
  step: number;
  title: string;
  action: string;
  targetSkills: string[];
}

export interface CareerReadinessInsights {
  feedbackSummary: string;
  gapExplanations: GapExplanationItem[];
  resumeKeywordSuggestions: ResumeKeywordSuggestion[];
  studyPlan: StudyPlanStep[];
}

export interface InsightsResponse {
  status: "COMPLETED" | "AI_UNAVAILABLE_FALLBACK";
  insights: CareerReadinessInsights | null;
  fallbackReason: string | null;
  cached: boolean;
  quotaRemainingToday: number;
}

export interface ScreeningQuestion {
  id: string;
  question: string;
  focusSkill: string;
  source: "JOB_POSTING" | "AI_GENERATED";
  tip: string;
}

export interface PracticeEvaluation {
  score: number;
  verdict: "STRONG" | "GOOD" | "NEEDS_WORK";
  summary: string;
  strengths: string[];
  improvements: string[];
  suggestedFraming: string;
}

export interface TargetsResponse {
  locked: boolean;
  lockReason: string | null;
  primaryResume: PrimaryResumeSummary | null;
  hasAnyResume: boolean;
  roles: CanonicalRoleTarget[];
  savedJobs: JobTarget[];
  activeJobs: JobTarget[];
  quotaRemainingToday: number;
}

export const scanRequestSchema = z.object({
  targetType: z.enum(["ROLE", "JOB"]),
  targetId: z.number().int().positive(),
  forceRefresh: z.boolean().optional(),
});

export const insightsRequestSchema = z.object({
  targetType: z.enum(["ROLE", "JOB"]),
  targetId: z.number().int().positive(),
  forceRefresh: z.boolean().optional(),
});

export const practiceGenerateSchema = z.object({
  action: z.literal("generate"),
  targetType: z.enum(["ROLE", "JOB"]),
  targetId: z.number().int().positive(),
});

export const practiceEvaluateSchema = z.object({
  action: z.literal("evaluate"),
  targetType: z.enum(["ROLE", "JOB"]),
  targetId: z.number().int().positive(),
  question: z.string().trim().min(1).max(600),
  focusSkill: z.string().trim().min(1).max(120),
  answer: z.string().trim().min(1).max(MAX_PRACTICE_ANSWER_CHARS),
});

export const practiceRequestSchema = z.discriminatedUnion("action", [
  practiceGenerateSchema,
  practiceEvaluateSchema,
]);

export const addSkillRequestSchema = z.object({
  skillId: z.number().int().positive().nullable().optional(),
  skillName: z.string().trim().min(1).max(100),
});

export const careerReadinessInsightsSchema = z.object({
  feedbackSummary: z.string().trim().min(1).max(1200),
  gapExplanations: z
    .array(
      z.object({
        skill: z.string().trim().min(1).max(120),
        priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
        explanation: z.string().trim().min(1).max(500),
      })
    )
    .max(12),
  resumeKeywordSuggestions: z
    .array(
      z.object({
        keyword: z.string().trim().min(1).max(120),
        section: z.string().trim().min(1).max(120),
        phrasingTip: z.string().trim().min(1).max(400),
      })
    )
    .max(10),
  studyPlan: z
    .array(
      z.object({
        step: z.number().int().min(1).max(10),
        title: z.string().trim().min(1).max(140),
        action: z.string().trim().min(1).max(500),
        targetSkills: z.array(z.string().trim().min(1).max(100)).max(6),
      })
    )
    .max(6),
});

export const screeningQuestionsPayloadSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().trim().min(5).max(400),
        focusSkill: z.string().trim().min(1).max(120),
        tip: z.string().trim().min(1).max(300),
      })
    )
    .min(1)
    .max(5),
});

export const practiceEvaluationSchema = z.object({
  score: z.number().min(0).max(100),
  verdict: z.enum(["STRONG", "GOOD", "NEEDS_WORK"]),
  summary: z.string().trim().min(1).max(600),
  strengths: z.array(z.string().trim().min(1).max(300)).max(5),
  improvements: z.array(z.string().trim().min(1).max(300)).max(5),
  suggestedFraming: z.string().trim().min(1).max(800),
});
