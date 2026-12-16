// src/modules/school-admin/success-metrics/services/success-metrics.service.ts
import {
  SuccessMetricsFilter,
  SuccessMetricsResponse,
} from '../types/success-metrics.types';
import {
  fetchJobApplicationsForUsersRepo,
  fetchSchoolCoursesRepo,
  fetchSchoolStudentsRepo,
} from './success-metrics.repo';
import {
  buildCoursePlacementStats,
  buildFunnelStageStats,
  buildSalaryDistribution,
  buildTopHiringCompanies,
  calculateKpis,
} from './success-metrics.helpers';

// Mirrors the previous repo-side filtering so the dropdowns can use the unfiltered roster.
function filterStudents(
  students: Record<string, unknown>[],
  filter: SuccessMetricsFilter
): Record<string, unknown>[] {
  return students.filter((s) => {
    if (filter.school_year && filter.school_year !== 'ALL') {
      if (String(s.school_year ?? '').trim() !== filter.school_year) return false;
    }
    if (filter.school_course_id !== undefined && (filter.school_course_id as unknown) !== 'ALL') {
      if (Number(s.school_course_id) !== Number(filter.school_course_id)) return false;
    }
    if (filter.is_alumni !== undefined && (filter.is_alumni as unknown) !== 'ALL') {
      const want = filter.is_alumni === true || filter.is_alumni === 'true';
      const has = s.is_alumni === true || s.is_alumni === 1 || s.is_alumni === '1';
      if (has !== want) return false;
    }
    return true;
  });
}

export async function getSchoolSuccessMetrics(filter: SuccessMetricsFilter): Promise<SuccessMetricsResponse> {
  // 1. Fetch school courses & all students in parallel (students stay unfiltered for stable dropdowns)
  const [rawCourses, allStudents] = await Promise.all([
    fetchSchoolCoursesRepo(filter.school_id),
    fetchSchoolStudentsRepo({ school_id: filter.school_id }),
  ]);

  const rawStudents = filterStudents(allStudents, filter);

  // Extract unique school years from the unfiltered roster
  const availableYearsSet = new Set<string>();
  allStudents.forEach((s) => {
    if (s.school_year && typeof s.school_year === 'string' && s.school_year.trim()) {
      availableYearsSet.add(s.school_year.trim());
    }
  });
  const availableSchoolYears = Array.from(availableYearsSet).sort().reverse();

  // Full course list for the dropdown; courseStats omits courses without students
  const availableCourses = rawCourses
    .map((c) => ({
      courseId: Number(c.school_course_id),
      courseName: String(c.course_name || 'Unnamed Course'),
    }))
    .filter((c) => Number.isFinite(c.courseId) && c.courseId > 0)
    .sort((a, b) => a.courseName.localeCompare(b.courseName));

  // 2. Fetch applications with joined job & company details in single trip
  const registeredUserIds = rawStudents
    .map((s) => (s.registered_user_id ? Number(s.registered_user_id) : null))
    .filter((id): id is number => id !== null && !isNaN(id) && id > 0);

  const rawApplications = await fetchJobApplicationsForUsersRepo(registeredUserIds);

  // 3. Calculate stats via pure helpers in-memory
  const courseStats = buildCoursePlacementStats(rawCourses, rawStudents, rawApplications);
  const kpis = calculateKpis(rawStudents, rawApplications, courseStats);
  const funnelStages = buildFunnelStageStats(rawApplications);
  const topCompanies = buildTopHiringCompanies(rawApplications);
  const salaryDistribution = buildSalaryDistribution(rawApplications);

  return {
    kpis,
    courseStats,
    funnelStages,
    topCompanies,
    salaryDistribution,
    availableSchoolYears,
    availableCourses,
  };
}
