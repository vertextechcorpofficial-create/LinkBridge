import { directusItem, directusItems, directusItemsWhereIn } from "../../../../lib/server/directus";
import type { PrimaryResumeSummary } from "../types/career-readiness.types";

export interface LoadedSkillItem {
  id: number;
  skill_name: string;
}

export interface LoadedExperienceItem {
  id: number;
  job_title: string;
  company_name: string;
  job_description: string;
  skills: string[];
}

export interface LoadedEducationItem {
  school_name: string;
  course_name: string;
}

export interface LoadedCertificationItem {
  certificate_name: string;
  issuing_organization: string;
}

export interface FreelancerReadinessProfile {
  userId: number;
  headline: string;
  professionalSummary: string;
  skills: LoadedSkillItem[];
  experiences: LoadedExperienceItem[];
  education: LoadedEducationItem[];
  certifications: LoadedCertificationItem[];
}

export interface FreelancerReadinessContext {
  profile: FreelancerReadinessProfile;
  primaryResume: PrimaryResumeSummary | null;
  hasAnyResume: boolean;
}

interface RawUserRow {
  user_id?: number;
  user_position?: string | null;
}

interface RawJobSeekerProfileRow {
  profile_id?: number;
  professional_summary?: string | null;
}

interface RawResumeRow {
  id?: number;
  file_url?: string | null;
  file_name?: string | null;
  is_primary?: boolean | number | string | null;
  uploaded_at?: string | null;
}

interface RawUserSkillMapRow {
  skill_id?: number | { id?: number; skill_name?: string | null } | null;
}

interface RawExperienceRow {
  id?: number;
  job_title?: string | null;
  company_name?: string | null;
  job_description?: string | null;
}

interface RawExperienceSkillRow {
  experience_id?: number;
  skill_id?: number | { id?: number; skill_name?: string | null } | null;
}

interface RawEducationRow {
  school_name_raw?: string | null;
  course_name_raw?: string | null;
  school_id?: { school_name?: string | null } | number | null;
  school_course_id?: { course_name?: string | null } | number | null;
}

interface RawCertificationRow {
  certificate_name?: string | null;
  issuing_organization?: string | null;
}

function isTruthyFlag(val: unknown): boolean {
  return val === true || val === 1 || val === "1" || val === "true";
}

function extractSkillObject(raw: RawUserSkillMapRow["skill_id"]): LoadedSkillItem | null {
  if (!raw || typeof raw !== "object") return null;
  const id = Number(raw.id);
  const name = typeof raw.skill_name === "string" ? raw.skill_name.trim() : "";
  if (!Number.isSafeInteger(id) || id <= 0 || !name) return null;
  return { id, skill_name: name };
}

export async function loadFreelancerReadinessContext(
  userId: number
): Promise<FreelancerReadinessContext> {
  const [
    userRow,
    seekerProfiles,
    resumes,
    userSkills,
    experiences,
    educationRows,
    certificationRows,
  ] = await Promise.all([
    directusItem<RawUserRow>("vs_user", userId, {
      query: "fields=user_id,user_position",
    }).catch(() => null),
    directusItems<RawJobSeekerProfileRow>("vs_job_seeker_profile", {
      query: `filter[user_id][_eq]=${userId}&fields=profile_id,professional_summary&limit=1`,
    }),
    directusItems<RawResumeRow>("vs_job_seeker_resumes", {
      query: `filter[user_id][_eq]=${userId}&fields=id,file_url,file_name,is_primary,uploaded_at&sort=-uploaded_at&limit=50`,
    }),
    directusItems<RawUserSkillMapRow>("vs_user_skills_map", {
      query: `filter[user_id][_eq]=${userId}&fields=skill_id.id,skill_id.skill_name&limit=500`,
    }),
    directusItems<RawExperienceRow>("vs_work_experience", {
      query: `filter[user_id][_eq]=${userId}&fields=id,job_title,company_name,job_description&limit=100`,
    }),
    directusItems<RawEducationRow>("vs_employee_education", {
      query: `filter[user_id][_eq]=${userId}&fields=school_name_raw,course_name_raw,school_id.school_name,school_course_id.course_name&limit=50`,
    }).catch(() => [] as RawEducationRow[]),
    directusItems<RawCertificationRow>("vs_certifications", {
      query: `filter[user_id][_eq]=${userId}&fields=certificate_name,issuing_organization&limit=100`,
    }).catch(() => [] as RawCertificationRow[]),
  ]);

  const expIds = experiences
    .map((e) => Number(e.id))
    .filter((id) => Number.isSafeInteger(id) && id > 0);

  const expSkillRows =
    expIds.length > 0
      ? await directusItemsWhereIn<RawExperienceSkillRow>(
          "vs_work_experience_skills",
          "experience_id",
          expIds,
          "experience_id,skill_id.id,skill_id.skill_name"
        ).catch(() => [] as RawExperienceSkillRow[])
      : [];

  const expSkillMap = new Map<number, string[]>();
  for (const row of expSkillRows) {
    const expId = Number(row.experience_id);
    const skill = extractSkillObject(row.skill_id);
    if (!Number.isSafeInteger(expId) || !skill) continue;
    const list = expSkillMap.get(expId) ?? [];
    list.push(skill.skill_name);
    expSkillMap.set(expId, list);
  }

  const primaryRow = resumes.find(
    (r) => isTruthyFlag(r.is_primary) && typeof r.file_url === "string" && r.file_url.trim().length > 0
  );

  const primaryResume: PrimaryResumeSummary | null =
    primaryRow && primaryRow.id && primaryRow.file_url
      ? {
          id: Number(primaryRow.id),
          file_url: String(primaryRow.file_url).trim(),
          file_name: primaryRow.file_name ? String(primaryRow.file_name).trim() : null,
          uploaded_at: primaryRow.uploaded_at ? String(primaryRow.uploaded_at) : null,
        }
      : null;

  const dedupedSkills = new Map<number, LoadedSkillItem>();
  for (const row of userSkills) {
    const item = extractSkillObject(row.skill_id);
    if (item && !dedupedSkills.has(item.id)) {
      dedupedSkills.set(item.id, item);
    }
  }

  const normalizedExperiences: LoadedExperienceItem[] = experiences.map((exp) => {
    const id = Number(exp.id || 0);
    return {
      id,
      job_title: String(exp.job_title || "").trim(),
      company_name: String(exp.company_name || "").trim(),
      job_description: String(exp.job_description || "").trim(),
      skills: expSkillMap.get(id) ?? [],
    };
  });

  const normalizedEducation: LoadedEducationItem[] = educationRows.map((edu) => {
    const schoolObj = edu.school_id && typeof edu.school_id === "object" ? edu.school_id : null;
    const courseObj =
      edu.school_course_id && typeof edu.school_course_id === "object" ? edu.school_course_id : null;
    return {
      school_name: String(schoolObj?.school_name || edu.school_name_raw || "").trim(),
      course_name: String(courseObj?.course_name || edu.course_name_raw || "").trim(),
    };
  });

  const normalizedCerts: LoadedCertificationItem[] = certificationRows
    .map((c) => ({
      certificate_name: String(c.certificate_name || "").trim(),
      issuing_organization: String(c.issuing_organization || "").trim(),
    }))
    .filter((c) => c.certificate_name.length > 0);

  return {
    profile: {
      userId,
      headline: String(userRow?.user_position || "").trim(),
      professionalSummary: String(seekerProfiles[0]?.professional_summary || "").trim(),
      skills: Array.from(dedupedSkills.values()),
      experiences: normalizedExperiences,
      education: normalizedEducation,
      certifications: normalizedCerts,
    },
    primaryResume,
    hasAnyResume: resumes.length > 0,
  };
}
