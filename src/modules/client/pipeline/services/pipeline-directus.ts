// src/modules/client/pipeline/services/pipeline-directus.ts

export const DIRECTUS_BASE = (
  process.env.DIRECTUS_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  ""
).replace(/\/$/, "");

const DIRECTUS_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;

export function getHeaders(): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (DIRECTUS_TOKEN) h["Authorization"] = `Bearer ${DIRECTUS_TOKEN}`;
  return h;
}

/**
 * Best-effort delete of one Directus item during snapshot compensation.
 */
export async function deleteJobSnapshotItem(
  collection: string,
  id: number
): Promise<void> {
  try {
    await fetch(`${DIRECTUS_BASE}/items/${collection}/${id}`, {
      method: "DELETE",
      headers: getHeaders(),
    });
  } catch (err) {
    console.error(
      `[job-pipeline.service] compensation delete failed for ${collection}#${id}:`,
      err
    );
  }
}

/**
 * Snapshot compensation: deletes every created job task, transition, stage,
 * and pipeline version in reverse child-to-parent order so no partial active
 * version remains after a failed snapshot.
 */
export async function compensateJobSnapshot(
  versionId: number | null,
  stageIds: number[],
  transitionIds: number[],
  taskIds: number[]
): Promise<void> {
  for (const taskId of taskIds) {
    await deleteJobSnapshotItem("vs_job_pipeline_assessment_tasks", taskId);
  }
  for (let i = transitionIds.length - 1; i >= 0; i--) {
    await deleteJobSnapshotItem("vs_job_pipeline_transitions", transitionIds[i]);
  }
  for (let i = stageIds.length - 1; i >= 0; i--) {
    await deleteJobSnapshotItem("vs_job_pipeline_stages", stageIds[i]);
  }
  if (versionId !== null) {
    await deleteJobSnapshotItem("vs_job_pipeline_versions", versionId);
  }
}

/**
 * Checks whether applications exist for a given job.
 * Authoritative backend lock check to prevent race conditions.
 */
export async function getJobApplicationCount(jobId: number): Promise<number> {
  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_application?filter[job_id][_eq]=${jobId}&filter[application_status][_neq]=WITHDRAWN&aggregate[count]=application_id`,
      { headers: getHeaders(), cache: "no-store" }
    );

    if (res.ok) {
      const json = await res.json();
      const count = Number(json.data?.[0]?.count?.application_id ?? json.data?.[0]?.count ?? 0);
      if (!isNaN(count)) return count;
    }

    // Fallback direct count fetch. Un-capped: this number is quoted back to the
    // employer as the reason their pipeline is locked, and a short read made it a
    // wrong figure rather than a missing one.
    const listRes = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_application?filter[job_id][_eq]=${jobId}&filter[application_status][_neq]=WITHDRAWN&fields=application_id&limit=-1`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (listRes.ok) {
      const listJson = await listRes.json();
      return (listJson.data ?? []).length;
    }

    // Both queries failed - return -1 to signal failure instead of failing open
    return -1;
  } catch (err) {
    console.error(`[job-pipeline.service] Error checking applications for job #${jobId}:`, err);
    return -1;
  }
}

/**
 * `-1` means the count itself could not be read. Every write path calls
 * `canModifyJobPipeline`, which refuses to edit in that case, so a read that
 * reported the pipeline as editable promised an edit the server was about to
 * answer with 409.
 */
export function isPipelineLocked(applicationCount: number): boolean {
  return applicationCount !== 0;
}

/**
 * Validates whether the active job pipeline version can be modified.
 * Immutability rule: active job pipeline version is locked if application_count > 0.
 * Fail-closed policy: modification is refused if application count cannot be determined safely.
 */
export async function canModifyJobPipeline(
  jobId: number
): Promise<{ canModify: boolean; applicationCount: number; error?: string }> {
  const count = await getJobApplicationCount(jobId);
  if (count < 0) {
    return {
      canModify: false,
      applicationCount: 0,
      error: "Unable to verify application lock status. Pipeline modification is temporarily locked for safety.",
    };
  }
  if (count > 0) {
    return {
      canModify: false,
      applicationCount: count,
      error: `This job's hiring pipeline is immutable because it has already received ${count} application(s). Modifying active candidate workflow is forbidden.`,
    };
  }
  return { canModify: true, applicationCount: 0 };
}

/**
 * Retrieves the company_id associated with a job posting.
 */
export async function getJobCompanyId(jobId: number): Promise<number | null> {
  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_posting/${jobId}?fields=job_id,company_id`,
      { headers: getHeaders(), cache: "no-store" }
    );
    // 404 is the only answer that means "this job does not exist". Every other
    // failure used to return null as well, so a Directus blip was reported to
    // the recruiter as a missing job and their pipeline looked deleted.
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Job lookup failed (${res.status}).`);
    const json = await res.json();
    return json.data?.company_id ?? null;
  } catch (err) {
    console.error(`[job-pipeline.service] Error fetching job #${jobId}:`, err);
    throw err;
  }
}
