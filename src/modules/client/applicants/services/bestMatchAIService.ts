// src/modules/client/applicants/services/bestMatchAIService.ts

import { JobPosting } from "../../jobs/types";
import { Applicant } from "../types";
import { calculateMatch, MatchResult } from "../utils/matchEngine";
import { CandidateMatch } from "../hooks/useBestMatchCache";
import { extractJobSkillNames } from "./bestMatchPrompt";

export interface BestMatchProcessResult {
  candidateMatches: CandidateMatch[];
  ruleMatches: Map<number, MatchResult>;
  aiUnavailable: boolean;
}

export async function processBestMatchAI(
  job: JobPosting,
  applicants: Applicant[],
  onProgress?: (step: string) => void,
  signal?: AbortSignal
): Promise<BestMatchProcessResult> {
  const ruleMatchesMap = new Map<number, MatchResult>();

  if (!job || applicants.length === 0 || signal?.aborted) {
    return { candidateMatches: [], ruleMatches: ruleMatchesMap, aiUnavailable: false };
  }

  // 1. Finding candidates
  onProgress?.("Finding Candidates...");

  // 2. Ranking candidates via deterministic Rule Engine
  onProgress?.("Ranking Skills...");
  const evaluated = applicants.map((applicant) => {
    const match = calculateMatch(job, applicant);
    ruleMatchesMap.set(applicant.application_id, match);
    return {
      applicant,
      match,
    };
  });

  // Sort candidates by overall score descending
  evaluated.sort((a, b) => b.match.overallScore - a.match.overallScore);

  // Take top 20 candidates only to optimize latency, cost, and token usage
  const topCandidates = evaluated.slice(0, 20);

  // 3. Analyzing with Gemini via Server API Route
  onProgress?.("Analyzing with Gemini...");

  const candidatePayload = topCandidates.map(({ applicant, match }) => ({
    applicationId: applicant.application_id,
    name: applicant.applicant_name,
    experienceYears: applicant.experience_years ?? 0,
    ruleScore: match.overallScore,
    matchingSkills: match.matchingSkills.slice(0, 6),
    missingSkills: match.missingSkills.slice(0, 4),
  }));

  const requestBody = {
    job: {
      title: job.job_title,
      experienceLevel: job.experience_level || "ENTRY",
      skills: extractJobSkillNames(job.skills),
    },
    candidates: candidatePayload,
  };

  const aiResponsesMap = new Map<number, { explanation: string; strengths: string[]; weaknesses: string[] }>();
  let aiAvailable = false;

  try {
    const res = await fetch("/api/client/applicants/best-match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify(requestBody),
    });

    if (res.ok) {
      const data = await res.json();
      const rawGemini = data?.result;

      if (rawGemini && typeof rawGemini === "string") {
        const cleaned = rawGemini
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/```\s*$/i, "")
          .trim();

        const parsed = JSON.parse(cleaned);
        
        // Extract candidate evaluations (supports both new object schema and legacy array schema)
        const evalList = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.evaluations) ? parsed.evaluations : []);
        for (const item of evalList) {
          if (item && typeof item.applicationId === "number") {
            aiResponsesMap.set(item.applicationId, {
              explanation: item.explanation || "Strong match based on overall experience and skills.",
              strengths: Array.isArray(item.strengths) ? item.strengths : [],
              weaknesses: Array.isArray(item.weaknesses) ? item.weaknesses : [],
            });
          }
        }
        aiAvailable = aiResponsesMap.size > 0;
      }
    }
  } catch (err) {
    console.warn("[BestMatchAI] API request skipped or failed, using rule engine summaries:", err);
  }

  // Combine deterministic scores with Gemini insights (or honest rule-engine fallbacks)
  const candidateMatches: CandidateMatch[] = topCandidates.map(({ applicant, match }) => {
    const aiData = aiResponsesMap.get(applicant.application_id);
    const hasAi = Boolean(aiData);

    const fallbackExplanation =
      match.badge.description ||
      `Scored ${match.overallScore}% fit based on rule-engine qualification matching (AI evaluation unavailable).`;
    const fallbackStrengths = match.matchingSkills.length > 0 
      ? match.matchingSkills.slice(0, 3).map((s) => `Strong proficiency in ${s}`)
      : [`${applicant.experience_years ?? 0} years relevant experience`];
    const fallbackWeaknesses = match.missingSkills.length > 0
      ? match.missingSkills.slice(0, 2).map((s) => `Missing ${s}`)
      : [];

    return {
      applicationId: applicant.application_id,
      ruleScore: match.overallScore,
      aiScore: hasAi ? match.overallScore : null,
      aiUnavailable: !hasAi,
      finalScore: match.overallScore,
      explanation: aiData?.explanation || fallbackExplanation,
      strengths: aiData?.strengths && aiData.strengths.length > 0 ? aiData.strengths : fallbackStrengths,
      weaknesses: aiData?.weaknesses ? aiData.weaknesses : fallbackWeaknesses,
    };
  });

  return {
    candidateMatches,
    ruleMatches: ruleMatchesMap,
    aiUnavailable: !aiAvailable,
  };
}
