import { JobPosting } from "../../jobs/types";
import { Applicant } from "../types";
import { calculateGlobalSkillMatch } from "@/lib/skill-matcher";

export interface MatchBreakdown {
  overall: number;
  skills: number;
  experience: number;
  education: number;
  location: number;
  screening: number;
}

export interface RelatedSkillMatch {
  requiredSkill: string;
  candidateSkill: string;
  matchTier: string;
  reason: string;
  score: number;
}

export interface MatchResult {
  overallScore: number;
  breakdown: MatchBreakdown;
  matchingSkills: string[];
  relatedSkills: RelatedSkillMatch[];
  missingSkills: string[];
  requiredSkillsCount: number;
  requiredExperienceYears: number;
  hasScreeningQuestions: boolean;
  isZeroSkillMatch: boolean;
  isInsufficientProfile: boolean;
  badge: {
    label: string;
    description: string;
    variant: "highly_recommended" | "good_match" | "potential_match";
  };
}

/**
 * Calculates a match score and explanation between a job posting and a candidate.
 */
export function calculateMatch(job: JobPosting, applicant: Applicant): MatchResult {
  // 1. Skills Match (40% weight) via Global Rule-Based Skill Engine
  const jobSkills = job.skills ?? [];
  const candidateSkills = applicant.skills ?? [];

  const skillAnalysis = calculateGlobalSkillMatch(jobSkills, candidateSkills);
  // Avoid awarding a free 100% when the job has no listed skills and the
  // candidate has sparse or empty skills.
  const skillsScore =
    jobSkills.length === 0
      ? candidateSkills.length === 0
        ? 25
        : candidateSkills.length < 3
        ? 55
        : 75
      : skillAnalysis.skillScore;

  const matchingSkills: string[] = [];
  const relatedSkills: RelatedSkillMatch[] = [];
  const missingSkills: string[] = [];

  for (const detail of skillAnalysis.matchDetails) {
    if (detail.matchTier === "EXACT" || detail.matchTier === "ALIAS") {
      matchingSkills.push(detail.requiredSkill);
    } else if (
      (detail.matchTier === "RELATION" || detail.matchTier === "HIERARCHY" || detail.matchTier === "CATEGORY") &&
      detail.matchedCandidateSkill
    ) {
      relatedSkills.push({
        requiredSkill: detail.requiredSkill,
        candidateSkill: detail.matchedCandidateSkill,
        matchTier: detail.matchTier,
        reason: detail.reason,
        score: detail.score,
      });
    } else {
      missingSkills.push(detail.requiredSkill);
    }
  }

  // 2. Experience Match (25% weight)
  // Map job experience_level to target years of experience
  // ENTRY: 0-2 yrs, MID: 2-5 yrs, SENIOR: 5-8 yrs, MANAGER: 8+ yrs, EXECUTIVE: 10+ yrs
  const requiredLevel = job.experience_level || "ENTRY";
  const years = applicant.experience_years ?? 0;
  const hasEducationInfo = Boolean(
    (applicant.education_count ?? 0) > 0 ||
    (applicant.education_school && applicant.education_school.trim()) ||
    (applicant.education_course && applicant.education_course.trim())
  );
  let experienceScore = 100;

  if (requiredLevel === "MID") {
    experienceScore = years >= 2 ? 100 : Math.round((years / 2) * 100);
  } else if (requiredLevel === "SENIOR") {
    experienceScore = years >= 5 ? 100 : Math.round((years / 5) * 100);
  } else if (requiredLevel === "MANAGER") {
    experienceScore = years >= 8 ? 100 : Math.round((years / 8) * 100);
  } else if (requiredLevel === "EXECUTIVE") {
    experienceScore = years >= 10 ? 100 : Math.round((years / 10) * 100);
  } else {
    // ENTRY: still differentiate candidates with experience/credentials vs empty profiles
    experienceScore =
      years > 0 ? 100 : candidateSkills.length > 0 || hasEducationInfo ? 75 : 30;
  }

  // 3. Location Match (15% weight)
  // Remote arrangement = 100% match.
  // Otherwise compare job location vs candidate city/province
  const isRemote = job.work_arrangement?.toLowerCase() === "remote" || 
                   job.job_location?.toLowerCase() === "remote";
  
  let locationScore = 100;
  if (!isRemote) {
    const jobLoc = (job.job_location || "").toLowerCase().trim();
    
    // In our modified API we will pass applicant_city / applicant_province to applicant
    // E.g., applicant.location = "City, Province"
    const applicantLoc = applicant.location ? String(applicant.location).toLowerCase().trim() : "";
    
    if (jobLoc && applicantLoc) {
      const isMatch = applicantLoc.includes(jobLoc) || jobLoc.includes(applicantLoc);
      locationScore = isMatch ? 100 : 70;
    } else if (!applicantLoc) {
      locationScore = 55; // Candidate location missing
    } else {
      locationScore = 80;
    }
  }

  // 4. Education Match (10% weight)
  const reqEducation = (job.education || "").toLowerCase();
  let educationScore = hasEducationInfo ? 100 : 50;

  if (reqEducation && reqEducation !== "any" && reqEducation !== "none") {
    const candidateEduName = (applicant.education_school || "").toLowerCase();
    const candidateEduCourse = (applicant.education_course || "").toLowerCase();
    
    if (candidateEduName || candidateEduCourse) {
      const hasDegree = reqEducation.includes("bachelor") ? 
        (candidateEduCourse.includes("bachelor") || candidateEduCourse.includes("bs") || candidateEduCourse.includes("ab") || candidateEduCourse.includes("college")) : true;
      
      educationScore = hasDegree ? 100 : 80;
    } else {
      educationScore = 40; // Required education missing
    }
  }

  // 5. Screening Match (10% weight)
  const totalQuestions = job.screening_questions?.length ?? 0;
  let screeningScore = 100;
  if (totalQuestions > 0) {
    const answersCount = applicant.screening_answers_count ?? 0;
    screeningScore = Math.min(100, Math.round((answersCount / totalQuestions) * 100));
  }

  // 6. Overall Match Calculation (Weighted Average)
  // When a job has no screening questions, redistribute that 10% across the
  // four real profile dimensions instead of awarding a free 100%.
  let overallScore = totalQuestions > 0
    ? Math.round(
        (skillsScore * 0.40) +
        (experienceScore * 0.25) +
        (locationScore * 0.15) +
        (educationScore * 0.10) +
        (screeningScore * 0.10)
      )
    : Math.round(
        ((skillsScore * 0.40) +
        (experienceScore * 0.25) +
        (locationScore * 0.15) +
        (educationScore * 0.10)) / 0.90
      );

  // Sparse-profile guard: prevent candidates with zero core qualification
  // signals (no skills, no work experience, and no education) from scoring
  // as Good Match or Highly Recommended even if they have a location or stub file.
  const hasCoreQualifications =
    candidateSkills.length > 0 ||
    years > 0 ||
    (applicant.work_experience_count ?? 0) > 0 ||
    hasEducationInfo;

  const isInsufficientProfile = !hasCoreQualifications;
  if (isInsufficientProfile) {
    overallScore = Math.min(overallScore, 45);
  }

  const isZeroSkillMatch =
    jobSkills.length > 0 && matchingSkills.length === 0 && relatedSkills.length === 0;

  const requiredExperienceYears =
    requiredLevel === "MID"
      ? 2
      : requiredLevel === "SENIOR"
      ? 5
      : requiredLevel === "MANAGER"
      ? 8
      : requiredLevel === "EXECUTIVE"
      ? 10
      : 0;

  // 7. AI Recommendation Badge Selection
  let badge: MatchResult["badge"] = {
    label: "Potential Match",
    description: "Consider evaluating for general compatibility.",
    variant: "potential_match"
  };

  if (isInsufficientProfile) {
    badge = {
      label: "Insufficient Data",
      description: "Limited professional profile data available to evaluate qualification fit.",
      variant: "potential_match",
    };
  } else if (isZeroSkillMatch) {
    badge = {
      label: "Low Skill Match",
      description: `0 of ${jobSkills.length} required skills matched — score reflects experience and profile fit.`,
      variant: "potential_match",
    };
  } else if (overallScore >= 85) {
    badge = {
      label: "Highly Recommended",
      description: "Strong skill alignment. Meets required experience. Located near workplace.",
      variant: "highly_recommended"
    };
  } else if (overallScore >= 70) {
    let desc =
      jobSkills.length === 0
        ? "Strong overall experience and profile compatibility."
        : "Has most required skills.";
    if (missingSkills.length > 0) {
      desc += ` Needs ${missingSkills[0]} experience.`;
    }
    badge = {
      label: "Good Match",
      description: desc,
      variant: "good_match"
    };
  } else {
    badge = {
      label: "Potential Match",
      description: "Needs development in core technical skills required for this job.",
      variant: "potential_match"
    };
  }

  return {
    overallScore,
    breakdown: {
      overall: overallScore,
      skills: skillsScore,
      experience: experienceScore,
      education: educationScore,
      location: locationScore,
      screening: screeningScore
    },
    matchingSkills,
    relatedSkills,
    missingSkills,
    requiredSkillsCount: jobSkills.length,
    requiredExperienceYears,
    hasScreeningQuestions: totalQuestions > 0,
    isZeroSkillMatch,
    isInsufficientProfile,
    badge
  };
}
