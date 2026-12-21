import { directusItem, directusItems } from "@/lib/server/directus";
import { getOrLoadTaxonomy } from "@/modules/matching-engine/taxonomy/taxonomyCache";
import type {
  DeterministicScanResult,
  PrimaryResumeSummary,
  TargetType,
} from "../types/career-readiness.types";
import {
  computeReadinessFingerprint,
  scanResultCache,
} from "./career-readiness-cache";
import type { FreelancerReadinessProfile } from "./freelancer-readiness-loader";
import {
  computeDeterministicReadiness,
  extractTargetKeywords,
  type TargetSkillSpec,
} from "./readiness-scorer";
import { extractPrimaryResumeText } from "./resume-text-extractor";

interface RoleTitleRow {
  role_id: number;
  role_name?: string | null;
  experience_level?: string | null;
  is_active?: boolean | number | null;
  category_id?: number | { category_id?: number; category_name?: string | null } | null;
}

interface RoleCategoryRow {
  category_id: number;
  category_name?: string | null;
}

interface JobPostingRow {
  job_id: number;
  job_title?: string | null;
  job_description?: string | null;
  job_qualifications?: string | null;
  job_responsibilities?: string | null;
  company_id?: number | { company_id?: number; company_name?: string | null } | null;
}

interface JobSkillRow {
  skill_id?: number | { id?: number; skill_name?: string | null } | null;
}

interface JobScreeningQuestionRow {
  question_text?: string | null;
}

export interface ResolvedTargetSpec {
  targetType: TargetType;
  targetId: number;
  targetTitle: string;
  targetSubtitle: string | null;
  targetSkills: TargetSkillSpec[];
  targetKeywords: string[];
  existingJobQuestions: string[];
  taxonomyVersion: string;
}

function isTruthyFlag(val: unknown): boolean {
  return val === true || val === 1 || val === "1" || val === "true";
}

export async function resolveReadinessTarget(
  targetType: TargetType,
  targetId: number
): Promise<ResolvedTargetSpec | null> {
  const taxonomy = await getOrLoadTaxonomy();

  if (targetType === "ROLE") {
    const role = await directusItem<RoleTitleRow>("vs_role_title", targetId, {
      query: "fields=role_id,role_name,experience_level,is_active,category_id",
    }).catch(() => null);

    if (!role || !role.role_name) return null;

    let categoryName: string | null = null;
    if (role.category_id && typeof role.category_id === "object") {
      categoryName = role.category_id.category_name ?? null;
    } else if (role.category_id) {
      const cat = await directusItem<RoleCategoryRow>("vs_role_category", Number(role.category_id), {
        query: "fields=category_id,category_name",
      }).catch(() => null);
      categoryName = cat?.category_name ?? null;
    }

    const mappedSkills: TargetSkillSpec[] = [];
    for (const mapping of taxonomy.roleSkills) {
      const mappedRoleId =
        typeof mapping.role_id === "object" ? Number(mapping.role_id?.role_id) : Number(mapping.role_id);
      if (mappedRoleId !== targetId) continue;
      const skillName = mapping.skill_id?.skill_name?.trim();
      const skillId = Number(mapping.skill_id?.id);
      if (!skillName) continue;
      mappedSkills.push({
        skill_id: Number.isSafeInteger(skillId) && skillId > 0 ? skillId : null,
        skill_name: skillName,
        is_required: isTruthyFlag(mapping.is_required),
        importance_weight: Number(mapping.importance_weight) || 1,
      });
    }

    const roleAliases = taxonomy.aliases
      .filter((a) => Number(a.role_id?.role_id) === targetId)
      .map((a) => a.alias_name)
      .filter(Boolean);

    const targetKeywords = extractTargetKeywords(
      role.role_name,
      roleAliases,
      mappedSkills.map((s) => s.skill_name)
    );

    return {
      targetType: "ROLE",
      targetId,
      targetTitle: role.role_name,
      targetSubtitle: [categoryName, role.experience_level].filter(Boolean).join(" • ") || null,
      targetSkills: mappedSkills,
      targetKeywords,
      existingJobQuestions: [],
      taxonomyVersion: taxonomy.version,
    };
  }

  // JOB target
  const job = await directusItem<JobPostingRow>("vs_job_posting", targetId, {
    query:
      "fields=job_id,job_title,job_description,job_qualifications,job_responsibilities,company_id.company_id,company_id.company_name",
  }).catch(() => null);

  if (!job || !job.job_title) return null;

  const [jobSkillRows, questionRows] = await Promise.all([
    directusItems<JobSkillRow>("vs_job_skills_map", {
      query: `filter[job_id][_eq]=${targetId}&fields=skill_id.id,skill_id.skill_name&limit=200`,
    }).catch(() => [] as JobSkillRow[]),
    directusItems<JobScreeningQuestionRow>("vs_job_screening_question", {
      query: `filter[job_id][_eq]=${targetId}&fields=question_text&limit=20`,
    }).catch(() => [] as JobScreeningQuestionRow[]),
  ]);

  const targetSkills: TargetSkillSpec[] = [];
  for (const row of jobSkillRows) {
    if (!row.skill_id || typeof row.skill_id !== "object") continue;
    const skillName = String(row.skill_id.skill_name || "").trim();
    const skillId = Number(row.skill_id.id);
    if (!skillName) continue;
    targetSkills.push({
      skill_id: Number.isSafeInteger(skillId) && skillId > 0 ? skillId : null,
      skill_name: skillName,
      is_required: true,
      importance_weight: 1.0,
    });
  }

  // Enrich with preferred canonical role skills if job title matches a taxonomy alias
  const normalizedTitle = job.job_title.trim().toLowerCase();
  const matchedAlias = taxonomy.aliases.find(
    (a) =>
      a.normalized_alias?.toLowerCase() === normalizedTitle ||
      a.alias_name?.toLowerCase() === normalizedTitle ||
      a.role_id?.role_name?.toLowerCase() === normalizedTitle
  );
  if (matchedAlias?.role_id?.role_id) {
    const matchedRoleId = Number(matchedAlias.role_id.role_id);
    for (const mapping of taxonomy.roleSkills) {
      const mRoleId =
        typeof mapping.role_id === "object" ? Number(mapping.role_id?.role_id) : Number(mapping.role_id);
      if (mRoleId !== matchedRoleId) continue;
      const skillName = mapping.skill_id?.skill_name?.trim();
      const skillId = Number(mapping.skill_id?.id);
      if (!skillName) continue;
      const alreadyListed = targetSkills.some(
        (s) => s.skill_name.toLowerCase() === skillName.toLowerCase()
      );
      if (!alreadyListed) {
        targetSkills.push({
          skill_id: Number.isSafeInteger(skillId) && skillId > 0 ? skillId : null,
          skill_name: skillName,
          is_required: false,
          importance_weight: Math.min(0.8, Number(mapping.importance_weight) || 0.6),
        });
      }
    }
  }

  const companyName =
    job.company_id && typeof job.company_id === "object" ? job.company_id.company_name ?? null : null;

  const combinedDesc = [job.job_qualifications, job.job_responsibilities, job.job_description]
    .filter(Boolean)
    .join(" ");

  const targetKeywords = extractTargetKeywords(
    job.job_title,
    [],
    targetSkills.map((s) => s.skill_name),
    combinedDesc
  );

  const existingJobQuestions = questionRows
    .map((q) => String(q.question_text || "").trim())
    .filter(Boolean);

  return {
    targetType: "JOB",
    targetId,
    targetTitle: job.job_title,
    targetSubtitle: companyName,
    targetSkills,
    targetKeywords,
    existingJobQuestions,
    taxonomyVersion: taxonomy.version,
  };
}

export async function runOrLoadDeterministicScan(params: {
  userId: number;
  profile: FreelancerReadinessProfile;
  primaryResume: PrimaryResumeSummary;
  resolvedTarget: ResolvedTargetSpec;
  forceRefresh?: boolean;
}): Promise<{ scan: DeterministicScanResult; resumeText: string }> {
  const { userId, profile, primaryResume, resolvedTarget, forceRefresh } = params;
  const targetKey = `${resolvedTarget.targetType}:${resolvedTarget.targetId}`;

  const fingerprint = computeReadinessFingerprint({
    profile,
    primaryResume,
    targetKey,
    taxonomyVersion: resolvedTarget.taxonomyVersion,
  });

  const cacheKey = `${userId}:${targetKey}:${fingerprint}`;
  const extracted = await extractPrimaryResumeText(userId, primaryResume);

  if (!forceRefresh) {
    const cached = scanResultCache.get(cacheKey);
    if (cached) {
      return {
        scan: { ...cached, cached: true },
        resumeText: extracted.text,
      };
    }
  }

  const scan = computeDeterministicReadiness({
    profile,
    resumeText: extracted.text,
    resumeExtractionStatus: extracted.status,
    primaryResume,
    targetType: resolvedTarget.targetType,
    targetId: resolvedTarget.targetId,
    targetTitle: resolvedTarget.targetTitle,
    targetSubtitle: resolvedTarget.targetSubtitle,
    targetSkills: resolvedTarget.targetSkills,
    targetKeywords: resolvedTarget.targetKeywords,
    fingerprint,
  });

  scanResultCache.set(cacheKey, scan);
  return { scan, resumeText: extracted.text };
}
