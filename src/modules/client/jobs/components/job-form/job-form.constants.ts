import { getMasterSkillsAction } from "../../services/jobs.actions";
import {
  JOB_TYPE_LABELS,
  EXPERIENCE_LEVEL_LABELS,
  type JobType,
  type ExperienceLevel,
} from "../../types";

export const BENEFITS_OPTIONS = [
  "HMO / Medical Insurance",
  "Paid Leave (Sick, Vacation)",
  "Work From Home / Remote Option",
  "Flexible Work Hours",
  "Dental & Vision Benefits",
  "13th Month Pay & Bonuses",
  "Life Insurance",
  "Professional Development / Training",
];

export const EDUCATION_OPTIONS = [
  "High School Graduate",
  "Vocational / Associate Degree",
  "Bachelor's Degree Graduate",
  "Master's Degree / Post-Graduate",
  "Doctorate / PhD",
  "No Education Requirement / Open to All",
];

export const JOB_TYPE_OPTIONS = (
  Object.entries(JOB_TYPE_LABELS) as [JobType, string][]
).map(([k, v]) => ({
  value: k,
  label: v,
}));

export const EXP_LEVEL_OPTIONS = (
  Object.entries(EXPERIENCE_LEVEL_LABELS) as [ExperienceLevel, string][]
).map(([k, v]) => ({
  value: k,
  label: v,
}));

export const EDUCATION_SELECT_OPTIONS = EDUCATION_OPTIONS.map((edu) => ({
  value: edu,
  label: edu,
}));

export interface MasterSkillOption {
  id: number;
  skill_name: string;
}

// Client-side cache for master skills list: only requested once across the session
let globalSkillsCache: MasterSkillOption[] | null = null;
let globalSkillsFetchPromise: Promise<MasterSkillOption[]> | null = null;

export function getCachedMasterSkills(): MasterSkillOption[] | null {
  return globalSkillsCache;
}

export function appendClientMasterSkill(skill: MasterSkillOption): void {
  if (globalSkillsCache && !globalSkillsCache.some((s) => s.id === skill.id)) {
    globalSkillsCache = [...globalSkillsCache, skill];
  }
}

export async function getClientMasterSkills(): Promise<MasterSkillOption[]> {
  if (globalSkillsCache) return globalSkillsCache;
  if (!globalSkillsFetchPromise) {
    globalSkillsFetchPromise = getMasterSkillsAction()
      .then((skills) => {
        globalSkillsCache = skills;
        globalSkillsFetchPromise = null;
        return skills;
      })
      .catch((err) => {
        globalSkillsFetchPromise = null;
        console.error("Failed to load master skills:", err);
        return [];
      });
  }
  return globalSkillsFetchPromise;
}

export function filterSkillsInMemory(skills: MasterSkillOption[], query: string) {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const matches = skills.filter((s) => s.skill_name.toLowerCase().includes(q));
  return matches
    .sort((a, b) => {
      const nameA = a.skill_name.toLowerCase();
      const nameB = b.skill_name.toLowerCase();

      // 1. Exact match
      const exactA = nameA === q;
      const exactB = nameB === q;
      if (exactA && !exactB) return -1;
      if (!exactA && exactB) return 1;

      // 2. Starts with
      const startsA = nameA.startsWith(q);
      const startsB = nameB.startsWith(q);
      if (startsA && !startsB) return -1;
      if (!startsA && startsB) return 1;

      // If both start with the query, sort by shorter length first
      if (startsA && startsB) {
        return nameA.length - nameB.length;
      }

      // 3. Contains index comparison
      const idxA = nameA.indexOf(q);
      const idxB = nameB.indexOf(q);
      if (idxA !== idxB) {
        return idxA - idxB;
      }

      return nameA.localeCompare(nameB);
    })
    .slice(0, 20);
}
