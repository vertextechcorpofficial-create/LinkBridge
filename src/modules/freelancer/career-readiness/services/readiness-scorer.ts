import { DEFAULT_SKILL_DICTIONARY, getCanonicalSkillName, normalizeSkillName } from "../../../../lib/skill-matcher/dictionary";
import { calculateGlobalSkillMatch } from "../../../../lib/skill-matcher/skillMatcher";
import type {
  DeterministicScanResult,
  EvaluatedSkillItem,
  PrimaryResumeSummary,
  ResumeExtractionStatus,
  SkillEvidenceSource,
  SkillMatchTier,
  TargetType,
} from "../types/career-readiness.types";
import type { FreelancerReadinessProfile } from "./freelancer-readiness-loader";

export interface TargetSkillSpec {
  skill_id: number | null;
  skill_name: string;
  is_required: boolean;
  importance_weight: number;
}

export interface ComputeReadinessParams {
  profile: FreelancerReadinessProfile;
  resumeText: string;
  resumeExtractionStatus: ResumeExtractionStatus;
  primaryResume: PrimaryResumeSummary;
  targetType: TargetType;
  targetId: number;
  targetTitle: string;
  targetSubtitle: string | null;
  targetSkills: TargetSkillSpec[];
  targetKeywords: string[];
  fingerprint: string;
}

const STOPWORDS = new Set([
  "and",
  "the",
  "for",
  "with",
  "that",
  "this",
  "from",
  "your",
  "you",
  "are",
  "will",
  "have",
  "has",
  "into",
  "able",
  "work",
  "team",
  "role",
  "experience",
  "years",
  "year",
  "skills",
  "skill",
  "required",
  "preferred",
  "responsibilities",
  "qualifications",
  "looking",
  "strong",
  "good",
  "using",
  "use",
  "including",
  "such",
  "other",
  "plus",
  "knowledge",
  "understanding",
  "ability",
  "develop",
  "build",
  "support",
  "ensure",
  "manage",
  "senior",
  "junior",
  "mid",
  "entry",
  "lead",
]);

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsWholeTerm(haystackLower: string, term: string): boolean {
  const clean = term.trim().toLowerCase();
  if (!clean || !haystackLower) return false;
  // Allow punctuation boundaries (e.g. "C++", "Node.js", "Next.js", "React")
  const pattern = new RegExp(`(^|[^a-z0-9+#.])${escapeRegex(clean)}([^a-z0-9+#.]|$)`, "i");
  return pattern.test(haystackLower);
}

function buildSkillVariants(skillName: string): string[] {
  const norm = normalizeSkillName(skillName);
  const canonical = getCanonicalSkillName(norm, DEFAULT_SKILL_DICTIONARY);
  const variants = new Set<string>([norm, canonical]);

  for (const [alias, canonTarget] of Object.entries(DEFAULT_SKILL_DICTIONARY.aliases)) {
    if (canonTarget === canonical || alias === norm) {
      variants.add(alias);
    }
  }

  return Array.from(variants).filter((v) => v.length >= 2);
}

export function extractTargetKeywords(
  title: string,
  aliases: string[],
  skills: string[],
  description?: string | null
): string[] {
  const keywords = new Map<string, string>();
  const addKw = (raw: string) => {
    const clean = raw.trim();
    if (clean.length < 2) return;
    const key = clean.toLowerCase();
    if (STOPWORDS.has(key)) return;
    if (!keywords.has(key)) keywords.set(key, clean);
  };

  for (const skill of skills) {
    addKw(skill);
  }

  for (const alias of aliases.slice(0, 8)) {
    for (const token of alias.split(/[\s,/()]+/)) {
      if (token.length >= 3) addKw(token);
    }
  }

  for (const token of title.split(/[\s,/()]+/)) {
    if (token.length >= 3) addKw(token);
  }

  if (description) {
    const tokens = description
      .replace(/<[^>]+>/g, " ")
      .split(/[^a-zA-Z0-9+#.]+/)
      .filter((t) => t.length >= 4 && !STOPWORDS.has(t.toLowerCase()));

    const counts = new Map<string, { label: string; count: number }>();
    for (const token of tokens) {
      const lower = token.toLowerCase();
      const existing = counts.get(lower);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(lower, { label: token, count: 1 });
      }
    }

    const topDescTerms = Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
    for (const term of topDescTerms) {
      addKw(term.label);
    }
  }

  return Array.from(keywords.values()).slice(0, 20);
}

function computeWeightedScore(items: EvaluatedSkillItem[]): number {
  if (items.length === 0) return 100;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const item of items) {
    const weight = item.importance_weight > 0 ? item.importance_weight : 1;
    weightedSum += item.score * weight;
    totalWeight += weight;
  }
  if (totalWeight <= 0) return 0;
  return Math.round((weightedSum / totalWeight) * 100);
}

function computeProfileDepthScore(
  profile: FreelancerReadinessProfile,
  resumeText: string
): number {
  let score = 0;
  if (profile.headline.trim().length >= 3) score += 20;
  if (profile.professionalSummary.trim().length >= 40) score += 20;
  else if (profile.professionalSummary.trim().length > 0) score += 10;

  if (profile.experiences.length >= 2) score += 30;
  else if (profile.experiences.length === 1) score += 20;

  if (profile.education.length > 0 || profile.certifications.length > 0) score += 15;
  if (resumeText.trim().length >= 100) score += 15;
  else if (resumeText.trim().length >= 30) score += 8;

  return Math.min(100, score);
}

export function computeDeterministicReadiness(
  params: ComputeReadinessParams
): DeterministicScanResult {
  const { profile, resumeText, resumeExtractionStatus, primaryResume } = params;

  const profileSkillNames = profile.skills.map((s) => s.skill_name);
  const experienceSkillNames = profile.experiences.flatMap((e) => e.skills);
  const combinedExplicitSkills = Array.from(new Set([...profileSkillNames, ...experienceSkillNames]));

  const profileSkillsMatcherSet = new Set(profileSkillNames.map((s) => normalizeSkillName(s)));
  const expSkillsMatcherSet = new Set(experienceSkillNames.map((s) => normalizeSkillName(s)));

  const experienceTextLower = profile.experiences
    .map((e) => `${e.job_title} ${e.job_description}`)
    .join(" \n ")
    .toLowerCase();
  const resumeTextLower = resumeText.toLowerCase();
  const summaryTextLower = `${profile.headline} ${profile.professionalSummary}`.toLowerCase();
  const combinedEvidenceTextLower = `${resumeTextLower}\n${experienceTextLower}\n${summaryTextLower}`;

  // Deduplicate target skills by normalized name, preserving highest importance & required flag
  const dedupedTargets = new Map<string, TargetSkillSpec>();
  for (const rawTarget of params.targetSkills) {
    const cleanName = rawTarget.skill_name.trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    const existing = dedupedTargets.get(key);
    if (!existing) {
      dedupedTargets.set(key, {
        skill_id: rawTarget.skill_id,
        skill_name: cleanName,
        is_required: rawTarget.is_required,
        importance_weight: rawTarget.importance_weight > 0 ? rawTarget.importance_weight : 1,
      });
    } else {
      existing.is_required = existing.is_required || rawTarget.is_required;
      existing.importance_weight = Math.max(
        existing.importance_weight,
        rawTarget.importance_weight || 1
      );
    }
  }

  const evaluatedItems: EvaluatedSkillItem[] = [];

  for (const target of dedupedTargets.values()) {
    const matcherResult =
      combinedExplicitSkills.length > 0
        ? calculateGlobalSkillMatch([target.skill_name], combinedExplicitSkills)
        : null;
    const detail = matcherResult?.matchDetails[0];
    const explicitScore = detail?.score ?? 0;
    const explicitMatchedName = detail?.matchedCandidateSkill ?? null;
    const explicitTier: SkillMatchTier = detail?.matchTier ?? "NONE";

    const variants = buildSkillVariants(target.skill_name);
    const mentionedInResume = variants.some((v) => containsWholeTerm(resumeTextLower, v));
    const mentionedInExpText = variants.some((v) => containsWholeTerm(experienceTextLower, v));

    const sources: SkillEvidenceSource[] = [];
    if (explicitMatchedName) {
      const matchedNorm = normalizeSkillName(explicitMatchedName);
      if (profileSkillsMatcherSet.has(matchedNorm)) sources.push("PROFILE");
      if (expSkillsMatcherSet.has(matchedNorm)) sources.push("EXPERIENCE");
    }
    if (mentionedInExpText && !sources.includes("EXPERIENCE")) {
      sources.push("EXPERIENCE");
    }
    if (mentionedInResume) {
      sources.push("RESUME");
    }

    let finalScore = explicitScore;
    let finalTier: SkillMatchTier = explicitTier;
    let matchedVia = explicitMatchedName;
    let reason = detail?.reason ?? "No matching skill found in profile or primary resume";

    // Resume or experience text mention when not explicitly listed on profile skills
    if (finalScore < 0.5 && (mentionedInResume || mentionedInExpText)) {
      finalScore = 0.85;
      finalTier = "RESUME_MENTION";
      matchedVia = mentionedInResume ? "Primary Resume" : "Work Experience";
      reason = mentionedInResume
        ? `Evidenced in primary resume text ("${target.skill_name}") — consider adding to Core Skills for search visibility.`
        : `Mentioned in work experience ("${target.skill_name}")`;
    }

    const matched = finalScore >= 0.5;

    evaluatedItems.push({
      skill_id: target.skill_id,
      skill_name: target.skill_name,
      is_required: target.is_required,
      importance_weight: Number(target.importance_weight.toFixed(2)),
      matched,
      match_tier: finalTier,
      matched_via: matchedVia,
      sources,
      score: Number(finalScore.toFixed(2)),
      reason,
    });
  }

  const requiredItems = evaluatedItems.filter((i) => i.is_required);
  const preferredItems = evaluatedItems.filter((i) => !i.is_required);

  const matchedRequiredSkills = requiredItems
    .filter((i) => i.matched)
    .sort((a, b) => b.importance_weight - a.importance_weight || a.skill_name.localeCompare(b.skill_name));
  const matchedPreferredSkills = preferredItems
    .filter((i) => i.matched)
    .sort((a, b) => b.importance_weight - a.importance_weight || a.skill_name.localeCompare(b.skill_name));
  const missingRequiredSkills = requiredItems
    .filter((i) => !i.matched)
    .sort((a, b) => b.importance_weight - a.importance_weight || a.skill_name.localeCompare(b.skill_name));
  const missingPreferredSkills = preferredItems
    .filter((i) => !i.matched)
    .sort((a, b) => b.importance_weight - a.importance_weight || a.skill_name.localeCompare(b.skill_name));

  // Evaluate target keywords against resume + profile summary + experience
  const matchedKeywords: string[] = [];
  const missingResumeKeywords: string[] = [];
  for (const kw of params.targetKeywords) {
    const variants = buildSkillVariants(kw);
    const inResume = variants.some((v) => containsWholeTerm(resumeTextLower, v));
    const inCombined =
      inResume ||
      variants.some((v) => containsWholeTerm(combinedEvidenceTextLower, v)) ||
      combinedExplicitSkills.some((s) => s.toLowerCase() === kw.toLowerCase());

    if (inCombined) {
      matchedKeywords.push(kw);
    } else {
      missingResumeKeywords.push(kw);
    }
  }

  const requiredSkillsScore = computeWeightedScore(requiredItems);
  const preferredSkillsScore = computeWeightedScore(preferredItems);
  const resumeKeywordScore =
    params.targetKeywords.length > 0
      ? Math.round((matchedKeywords.length / params.targetKeywords.length) * 100)
      : resumeText.trim().length >= 30
        ? 100
        : 0;
  const profileDepthScore = computeProfileDepthScore(profile, resumeText);

  let rawReadiness = 0;
  if (requiredItems.length > 0 && preferredItems.length > 0) {
    rawReadiness =
      requiredSkillsScore * 0.55 +
      preferredSkillsScore * 0.2 +
      resumeKeywordScore * 0.15 +
      profileDepthScore * 0.1;
  } else if (requiredItems.length > 0) {
    rawReadiness =
      requiredSkillsScore * 0.7 +
      resumeKeywordScore * 0.2 +
      profileDepthScore * 0.1;
  } else if (preferredItems.length > 0) {
    rawReadiness =
      preferredSkillsScore * 0.65 +
      resumeKeywordScore * 0.25 +
      profileDepthScore * 0.1;
  } else {
    rawReadiness = resumeKeywordScore * 0.65 + profileDepthScore * 0.35;
  }

  const readinessScore = Math.min(100, Math.max(0, Math.round(rawReadiness)));

  return {
    targetType: params.targetType,
    targetId: params.targetId,
    targetTitle: params.targetTitle,
    targetSubtitle: params.targetSubtitle,
    readinessScore,
    breakdown: {
      requiredSkillsScore,
      preferredSkillsScore,
      resumeKeywordScore,
      profileDepthScore,
    },
    matchedRequiredSkills,
    matchedPreferredSkills,
    missingRequiredSkills,
    missingPreferredSkills,
    matchedKeywords,
    missingResumeKeywords,
    resumeExtractedChars: resumeText.length,
    resumeExtractionStatus,
    primaryResume,
    fingerprint: params.fingerprint,
    scannedAt: new Date().toISOString(),
    cached: false,
  };
}
