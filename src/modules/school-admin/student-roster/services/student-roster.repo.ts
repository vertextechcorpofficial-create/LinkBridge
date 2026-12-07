import { StudentRosterFilter, VsSchoolStudent } from '../types/student-roster.types';

const DIRECTUS_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
const DIRECTUS_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;

function getHeaders(): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (DIRECTUS_TOKEN) h["Authorization"] = `Bearer ${DIRECTUS_TOKEN}`;
  return h;
}

export function isAlumniRow(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function mapStudentRow(item: Record<string, unknown>): VsSchoolStudent {
  let courseName: string | undefined = item.course_name ? String(item.course_name) : undefined;
  let courseId: number | null = null;

  if (item.school_course_id && typeof item.school_course_id === 'object') {
    const courseObj = item.school_course_id as Record<string, unknown>;
    courseName = courseObj.course_name ? String(courseObj.course_name) : courseName;
    courseId = courseObj.school_course_id ? Number(courseObj.school_course_id) : null;
  } else if (item.school_course_id) {
    courseId = Number(item.school_course_id);
  }

  const rawGpa = item.gpa !== null && item.gpa !== undefined && item.gpa !== '' ? Number(item.gpa) : null;
  const gpa = rawGpa !== null && !isNaN(rawGpa) ? rawGpa : null;

  const rawRank =
    item.overall_rank !== null && item.overall_rank !== undefined && item.overall_rank !== ''
      ? Number(item.overall_rank)
      : item.rank !== null && item.rank !== undefined && item.rank !== ''
      ? Number(item.rank)
      : null;
  const rank = rawRank !== null && !isNaN(rawRank) ? rawRank : null;

  const rawCohort = item.cohort_total !== null && item.cohort_total !== undefined ? Number(item.cohort_total) : undefined;
  const cohort_total = rawCohort !== undefined && !isNaN(rawCohort) ? rawCohort : undefined;

  return {
    ...item,
    gpa,
    rank,
    cohort_total,
    course_name: courseName,
    school_course_id: courseId,
  } as VsSchoolStudent;
}

export async function fetchStudentsRepo(filter: StudentRosterFilter): Promise<{ data: VsSchoolStudent[]; total: number }> {
  const queryParams: string[] = [`filter[school_id][_eq]=${filter.school_id}`];

  if (filter.is_alumni === true) {
    queryParams.push('filter[is_alumni][_eq]=true');
  } else if (filter.is_alumni === false) {
    queryParams.push('filter[is_alumni][_eq]=false');
  }
  
  if (filter.school_year) {
    queryParams.push(`filter[school_year][_eq]=${encodeURIComponent(filter.school_year)}`);
  }
  
  if (filter.school_course_id && filter.school_course_id !== 'all') {
    queryParams.push(`filter[school_course_id][_eq]=${filter.school_course_id}`);
  }

  if (filter.invitation_status && filter.invitation_status !== 'all') {
    queryParams.push(`filter[invitation_status][_eq]=${encodeURIComponent(filter.invitation_status)}`);
  }

  if (filter.search_query) {
    const q = encodeURIComponent(filter.search_query);
    queryParams.push(`filter[_or][0][first_name][_contains]=${q}&filter[_or][1][last_name][_contains]=${q}&filter[_or][2][email][_contains]=${q}&filter[_or][3][student_number][_contains]=${q}`);
  }

  queryParams.push('sort[]=-created_at');
  queryParams.push('fields=*,school_course_id.school_course_id,school_course_id.course_name');
  if (filter.limit) {
    queryParams.push(`limit=${filter.limit}`);
  }
  if (filter.page) {
    queryParams.push(`page=${filter.page}`);
  }

  const queryString = queryParams.join('&');
  const url = `${DIRECTUS_BASE}/items/vs_school_student?${queryString}`;

  // Lightweight distinct-GPA aggregate query for current students only (uses (school_id, is_alumni, gpa) index)
  const rankUrl =
    filter.is_alumni !== true
      ? `${DIRECTUS_BASE}/items/vs_school_student?filter[school_id][_eq]=${filter.school_id}&filter[is_alumni][_eq]=false&filter[gpa][_nnull]=true&groupBy[]=gpa&aggregate[count]=student_id&sort[]=gpa`
      : null;

  const [res, rankRes] = await Promise.all([
    fetch(url, { headers: getHeaders(), cache: "no-store" }),
    rankUrl ? fetch(rankUrl, { headers: getHeaders(), cache: "no-store" }) : Promise.resolve(null),
  ]);

  if (!res.ok) {
    throw new Error(`Failed to fetch student roster: ${res.statusText}`);
  }

  const json = await res.json();
  const rawData = json.data || [];

  const mappedData: VsSchoolStudent[] = rawData.map((item: Record<string, unknown>) => mapStudentRow(item));

  // Sort overall list: lowest GPA at the top, nulls at the bottom
  mappedData.sort((a, b) => {
    if (a.gpa !== null && b.gpa !== null) {
      if (a.gpa !== b.gpa) return a.gpa - b.gpa;
      return (a.last_name || '').localeCompare(b.last_name || '');
    }
    if (a.gpa !== null && b.gpa === null) return -1;
    if (a.gpa === null && b.gpa !== null) return 1;
    return (a.last_name || '').localeCompare(b.last_name || '');
  });

  // Compute static dense rank map from distinct current-student GPAs
  const gpaRankMap = new Map<number, number>();
  let withGpaCount = 0;

  if (rankRes && rankRes.ok) {
    const rankJson = await rankRes.json();
    const groups: Array<{ gpa?: unknown; count?: { student_id?: unknown } }> = rankJson.data || [];
    const distinctGpas: number[] = [];

    for (const g of groups) {
      const numGpa = g.gpa !== null && g.gpa !== undefined && g.gpa !== '' ? Number(g.gpa) : null;
      if (numGpa !== null && !isNaN(numGpa)) {
        distinctGpas.push(numGpa);
        withGpaCount += Number(g.count?.student_id ?? 0) || 0;
      }
    }

    const sortedUniqueGpas = Array.from(new Set(distinctGpas)).sort((a, b) => a - b);
    sortedUniqueGpas.forEach((gpaVal, idx) => {
      gpaRankMap.set(gpaVal, idx + 1);
    });
  }

  mappedData.forEach((student) => {
    if (!isAlumniRow(student.is_alumni) && student.gpa !== null && gpaRankMap.has(student.gpa)) {
      student.rank = gpaRankMap.get(student.gpa) ?? null;
    } else {
      student.rank = null;
    }
    student.cohort_total = withGpaCount;
  });

  return {
    data: mappedData,
    total: mappedData.length,
  };
}

export async function fetchStudentByIdRepo(studentId: number): Promise<VsSchoolStudent | null> {
  const url = `${DIRECTUS_BASE}/items/vs_school_student/${studentId}?fields=*,school_course_id.school_course_id,school_course_id.course_name`;
  const res = await fetch(url, { headers: getHeaders(), cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Failed to fetch student: ${res.statusText}`);
  }

  const json = await res.json();
  if (!json.data) return null;
  return mapStudentRow(json.data as Record<string, unknown>);
}

export async function createStudentRepo(student: Partial<VsSchoolStudent>): Promise<VsSchoolStudent> {
  const url = `${DIRECTUS_BASE}/items/vs_school_student`;
  const res = await fetch(url, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(student),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create student: ${errText}`);
  }

  const json = await res.json();
  return json.data;
}

export async function bulkCreateStudentsRepo(students: Partial<VsSchoolStudent>[]): Promise<VsSchoolStudent[]> {
  const url = `${DIRECTUS_BASE}/items/vs_school_student`;
  const res = await fetch(url, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(students),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to bulk create students: ${errText}`);
  }

  const json = await res.json();
  return json.data;
}

export async function updateStudentRepo(studentId: number, student: Partial<VsSchoolStudent>): Promise<VsSchoolStudent> {
  const url = `${DIRECTUS_BASE}/items/vs_school_student/${studentId}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(student),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to update student: ${errText}`);
  }

  const json = await res.json();
  return json.data;
}

export async function deleteStudentRepo(studentId: number): Promise<boolean> {
  const url = `${DIRECTUS_BASE}/items/vs_school_student/${studentId}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: getHeaders(),
  });

  if (!res.ok) {
    throw new Error(`Failed to delete student: ${res.statusText}`);
  }

  return true;
}

export async function getStudentByIdRepo(studentId: number): Promise<VsSchoolStudent | null> {
  const url = `${DIRECTUS_BASE}/items/vs_school_student/${studentId}?fields=*`;
  const res = await fetch(url, { headers: getHeaders(), cache: "no-store" });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data || null;
}

export async function findActiveStudentInvitationRepo(studentId: number, schoolId: number): Promise<{ invitation_id: number; token: string; expires_at: string } | null> {
  const url = `${DIRECTUS_BASE}/items/vs_student_invitation?filter[student_id][_eq]=${studentId}&filter[school_id][_eq]=${schoolId}&filter[is_used][_eq]=0&sort[]=-created_at&limit=1`;
  const res = await fetch(url, { headers: getHeaders(), cache: "no-store" });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data?.[0] || null;
}

export async function createStudentInvitationRepo(
  studentId: number,
  schoolId: number,
  token: string,
  expiresAt: string
): Promise<{ invitation_id: number; token: string; expires_at: string }> {
  const url = `${DIRECTUS_BASE}/items/vs_student_invitation`;
  const res = await fetch(url, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      student_id: studentId,
      school_id: schoolId,
      token,
      expires_at: expiresAt,
      is_used: 0,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create student invitation: ${errText}`);
  }

  const json = await res.json();
  return json.data;
}
