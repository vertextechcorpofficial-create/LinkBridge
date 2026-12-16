// src/modules/client/pipeline/services/pipeline-snapshot.ts

import {
  CanonicalStageType,
  JobPipelineStage,
  JobPipelineTransition,
  JobPipelineVersion,
  LEGACY_STATUS_TO_CANONICAL_MAP,
} from "../types";
import {
  getPipelineWithDetails,
  seedDefaultCompanyPipeline,
} from "./pipeline.service";
import { copyCompanyTasksToJobStage } from "./job-assessment-task.service";
import { getPHTimeString } from "@/lib/utils";
import { chunk, mapPool } from "@/lib/server/pool";
import {
  directusItems,
  directusItemsWhereIn,
  directusSettled,
} from "@/lib/server/directus";
import {
  DIRECTUS_BASE,
  compensateJobSnapshot,
  getHeaders,
  getJobApplicationCount,
  getJobCompanyId,
  isPipelineLocked,
} from "./pipeline-directus";

/**
 * Snapshots a company pipeline template into a dedicated Job Pipeline Version.
 * Copies all stages and re-maps transitions with new job-stage IDs.
 */
export async function snapshotCompanyPipeline(
  jobId: number,
  companyId: number,
  sourcePipelineId?: number
): Promise<JobPipelineVersion | null> {
  let createdVersionId: number | null = null;
  const createdJobStageIds: number[] = [];
  const createdJobTransitionIds: number[] = [];
  const createdJobTaskIds: number[] = [];

  const rollbackAndFail = async (message: string): Promise<null> => {
    console.error(`[job-pipeline.service] snapshotCompanyPipeline aborting: ${message}`);
    await compensateJobSnapshot(
      createdVersionId,
      createdJobStageIds,
      createdJobTransitionIds,
      createdJobTaskIds
    );
    return null;
  };

  try {
    const nowPH = getPHTimeString();

    // 1. Resolve source company pipeline template
    let sourcePipeline = sourcePipelineId
      ? await getPipelineWithDetails(sourcePipelineId, companyId)
      : null;

    if (!sourcePipeline) {
      // Find company default pipeline
      const defRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_company_pipelines?filter[company_id][_eq]=${companyId}&filter[is_default][_eq]=true&limit=1`,
        { headers: getHeaders(), cache: "no-store" }
      );
      if (defRes.ok) {
        const defJson = await defRes.json();
        const defItem = defJson.data?.[0];
        if (defItem) {
          sourcePipeline = await getPipelineWithDetails(defItem.id, companyId);
        }
      }
    }

    // If company has no default pipeline, automatically seed it
    if (!sourcePipeline) {
      sourcePipeline = await seedDefaultCompanyPipeline(companyId);
    }

    if (!sourcePipeline || !sourcePipeline.stages || sourcePipeline.stages.length === 0) {
      throw new Error(`Failed to resolve company pipeline template for company #${companyId}`);
    }

    // 2. Determine version number for this job
    const prevVersionsRes = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_pipeline_versions?filter[job_id][_eq]=${jobId}&sort=-version&limit=1`,
      { headers: getHeaders(), cache: "no-store" }
    );
    let nextVersion = 1;
    if (prevVersionsRes.ok) {
      const prevJson = await prevVersionsRes.json();
      const latest = prevJson.data?.[0];
      if (latest) {
        nextVersion = (latest.version ?? 0) + 1;
      }
    }

    // 3. Create new Job Pipeline Version header
    const createVerRes = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_versions`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({
        job_id: jobId,
        source_pipeline_id: sourcePipeline.id,
        version: nextVersion,
        is_active: true,
        created_at: nowPH,
      }),
    });

    if (!createVerRes.ok) {
      console.error("[job-pipeline.service] Failed creating job pipeline version header:", await createVerRes.text());
      return null;
    }

    const verJson = await createVerRes.json();
    const jobPipeline = verJson.data as JobPipelineVersion;
    if (!jobPipeline?.id) return null;
    createdVersionId = jobPipeline.id;

    // 4. Copy Stages into vs_job_pipeline_stages & build ID map: companyStageId -> jobStageId
    const companyToJobStageMap = new Map<number, number>();
    const createdJobStages: JobPipelineStage[] = [];

    for (const compStage of sourcePipeline.stages) {
      const stRes = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_stages`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          job_pipeline_id: jobPipeline.id,
          stage_name: compStage.stage_name,
          stage_type: compStage.stage_type,
          stage_order: compStage.stage_order,
          color: compStage.color,
          description: compStage.description,
          is_terminal: compStage.is_terminal,
          is_system: compStage.is_system,
          assessment_submission_window_days: compStage.assessment_submission_window_days ?? null,
          created_at: nowPH,
        }),
      });

      if (!stRes.ok) {
        return rollbackAndFail(
          `job stage creation failed for company stage #${compStage.id}`
        );
      }
      const stJson = await stRes.json();
      const newJobStage = stJson.data as JobPipelineStage;
      if (!newJobStage?.id) {
        return rollbackAndFail(
          `job stage creation returned no id for company stage #${compStage.id}`
        );
      }
      companyToJobStageMap.set(compStage.id, newJobStage.id);
      createdJobStages.push(newJobStage);
      createdJobStageIds.push(newJobStage.id);
    }

    // 5. Copy Transitions into vs_job_pipeline_transitions with remapped IDs
    const createdJobTransitions: JobPipelineTransition[] = [];
    for (const compTrans of sourcePipeline.transitions ?? []) {
      const mappedFromId = companyToJobStageMap.get(compTrans.from_stage_id);
      const mappedToId = companyToJobStageMap.get(compTrans.to_stage_id);

      if (mappedFromId && mappedToId) {
        const trRes = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_transitions`, {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({
            job_pipeline_id: jobPipeline.id,
            from_stage_id: mappedFromId,
            to_stage_id: mappedToId,
            created_at: nowPH,
          }),
        });

        if (!trRes.ok) {
          return rollbackAndFail(
            `job transition creation failed (${mappedFromId} -> ${mappedToId})`
          );
        }
        const trJson = await trRes.json();
        const newTr = trJson.data as JobPipelineTransition;
        if (!newTr?.id) {
          return rollbackAndFail(
            `job transition creation returned no id (${mappedFromId} -> ${mappedToId})`
          );
        }
        createdJobTransitions.push(newTr);
        createdJobTransitionIds.push(newTr.id);
      }
    }

    // 6. Copy assessment tasks for each ASSESSMENT stage into frozen job rows.
    // Supports zero or multiple ASSESSMENT stages in the template.
    for (const compStage of sourcePipeline.stages) {
      if (compStage.stage_type !== "ASSESSMENT") continue;
      const jobStageId = companyToJobStageMap.get(compStage.id);
      if (!jobStageId) {
        return rollbackAndFail(
          `missing job stage mapping for company ASSESSMENT stage #${compStage.id}`
        );
      }
      const copied = await copyCompanyTasksToJobStage(jobStageId, compStage.id);
      // Thread partial ids into compensation BEFORE checking ok, so a
      // mid-loop copy failure still rolls back rows created before it.
      for (const taskId of copied.createdIds) {
        createdJobTaskIds.push(taskId);
      }
      if (!copied.ok) {
        return rollbackAndFail(
          `assessment task snapshot failed for company stage #${compStage.id}`
        );
      }
    }

    // 7. Deactivate previous active versions only after the full snapshot
    // succeeded, so a failed snapshot never leaves a partial active version.
    const prevActiveRes = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_pipeline_versions?filter[job_id][_eq]=${jobId}&filter[is_active][_eq]=true&filter[id][_neq]=${jobPipeline.id}&fields=id&limit=-1`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (prevActiveRes.ok) {
      const prevActiveJson = await prevActiveRes.json();
      const prevVersions: Array<{ id: number }> = prevActiveJson.data ?? [];
      for (const prevVer of prevVersions) {
        const deactivateRes = await fetch(
          `${DIRECTUS_BASE}/items/vs_job_pipeline_versions/${prevVer.id}`,
          {
            method: "PATCH",
            headers: getHeaders(),
            body: JSON.stringify({ is_active: false }),
          }
        );
        // Two active versions would make the next read ambiguous, and an employer
        // editing the retired template is worse than a re-sync that reports failure.
        if (!deactivateRes.ok) {
          return rollbackAndFail(
            `could not retire the previous active pipeline version #${prevVer.id} (${deactivateRes.status})`
          );
        }
      }
    }

    return {
      ...jobPipeline,
      stages: createdJobStages,
      transitions: createdJobTransitions,
      is_locked: false,
      application_count: 0,
    };
  } catch (err) {
    console.error("[job-pipeline.service] snapshotCompanyPipeline error:", err);
    await compensateJobSnapshot(
      createdVersionId,
      createdJobStageIds,
      createdJobTransitionIds,
      createdJobTaskIds
    );
    return null;
  }
}

/**
 * Bootstraps a job pipeline for an existing job that doesn't have one yet.
 * Also performs non-destructive backward-compatible migration of any existing applications.
 */
export async function bootstrapJobPipeline(
  jobId: number,
  companyId?: number
): Promise<JobPipelineVersion | null> {
  try {
    const resolvedCompanyId = companyId ?? (await getJobCompanyId(jobId));
    if (!resolvedCompanyId) return null;

    const snapshot = await snapshotCompanyPipeline(jobId, resolvedCompanyId);
    if (!snapshot) return null;

    // Resolve existing applications for this job and map them to their canonical stage.
    // Un-capped: applications past the limit never receive a stage on the new
    // snapshot, so they drop off the hiring board without any error.
    const appsRes = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_application?filter[job_id][_eq]=${jobId}&fields=application_id,application_status,current_stage_id&limit=-1`,
      { headers: getHeaders(), cache: "no-store" }
    );

    if (appsRes.ok) {
      const appsJson = await appsRes.json();
      const applications: Array<{
        application_id: number;
        application_status: string;
        current_stage_id?: number | null;
      }> = appsJson.data ?? [];

      const stages = snapshot.stages ?? [];
      const stageByType = new Map<CanonicalStageType, JobPipelineStage>();
      for (const st of stages) {
        if (!stageByType.has(st.stage_type)) {
          stageByType.set(st.stage_type, st);
        }
      }

      const appliedStage = stageByType.get("APPLIED") ?? stages[0];
      const nowPH = getPHTimeString();

      for (const app of applications) {
        if (!app.current_stage_id) {
          const rawStatus = (app.application_status || "APPLIED").toUpperCase();
          const canonicalType = LEGACY_STATUS_TO_CANONICAL_MAP[rawStatus] || "APPLIED";
          const matchedStage = stageByType.get(canonicalType) || appliedStage;

          if (matchedStage) {
            // Update application with current_stage_id
            const patchRes = await fetch(
              `${DIRECTUS_BASE}/items/vs_job_application/${app.application_id}`,
              {
                method: "PATCH",
                headers: getHeaders(),
                body: JSON.stringify({ current_stage_id: matchedStage.id }),
              }
            );
            // A history row for a stage the application never got would put the
            // audit trail and the candidate's actual position out of sync.
            if (!patchRes.ok) {
              console.error(
                `[job-pipeline.service] legacy stage migration failed for application #${app.application_id}: ${patchRes.status}`
              );
              continue;
            }

            // Write initial stage history record if none exists
            await fetch(`${DIRECTUS_BASE}/items/vs_application_stage_history`, {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({
                application_id: app.application_id,
                from_stage_id: null,
                to_stage_id: matchedStage.id,
                changed_by: null,
                change_reason: `Legacy ATS migration (${rawStatus} → ${canonicalType})`,
                created_at: nowPH,
              }),
            });
          }
        }
      }
    }

    return snapshot;
  } catch (err) {
    console.error(`[job-pipeline.service] bootstrapJobPipeline error for job #${jobId}:`, err);
    return null;
  }
}

/**
 * Retrieves the active job pipeline version for a job with stages and transitions.
 * If the job does not have a pipeline yet, it automatically bootstraps one.
 */
export async function getJobPipeline(
  jobId: number,
  companyId?: number
): Promise<JobPipelineVersion | null> {
  try {
    // 1. Fetch active version
    // Sorted newest-first because legacy rows can leave two versions flagged
    // active; without a sort, limit=1 would hand back an arbitrary one and the
    // employer would edit the version they had just replaced.
    const verRes = await directusSettled<{ data?: JobPipelineVersion[] }>(
      "/items/vs_job_pipeline_versions",
      {
        query: `filter[job_id][_eq]=${jobId}&filter[is_active][_eq]=true&sort[]=-version&limit=1`,
      }
    );

    // A failed read used to fall straight into the bootstrap below, which
    // INSERTS a new version with fresh stage ids. An unreachable Directus
    // therefore duplicated a job's pipeline and remapped every application onto
    // the copy. Only a read that succeeded and found nothing may bootstrap.
    if (!verRes.ok) return null;

    const activeVersionRow = verRes.data?.data?.[0] ?? null;
    let activeVersion: JobPipelineVersion | null = activeVersionRow;

    // 2. If no active version exists, bootstrap from company default
    if (!activeVersion) {
      activeVersion = await bootstrapJobPipeline(jobId, companyId);
      if (!activeVersion) return null;
    }

    // 3. Fetch stages for this job pipeline version
    const stages = await directusItems<JobPipelineStage>("vs_job_pipeline_stages", {
      query: `filter[job_pipeline_id][_eq]=${activeVersion.id}&sort=stage_order&limit=-1`,
    });

    // 4. Fetch transitions
    const transitions = await directusItems<JobPipelineTransition>("vs_job_pipeline_transitions", {
      query: `filter[job_pipeline_id][_eq]=${activeVersion.id}&limit=-1`,
    });

    // 5. Enrich stages with allowed_next_stage_ids
    const stageIdSet = new Set(stages.map((s) => Number(s.id)));
    const transitionMap = new Map<number, number[]>();
    for (const t of transitions) {
      const fromId = Number(t.from_stage_id);
      const toId = Number(t.to_stage_id);
      if (!isNaN(fromId) && !isNaN(toId) && stageIdSet.has(fromId) && stageIdSet.has(toId)) {
        const list = transitionMap.get(fromId) ?? [];
        list.push(toId);
        transitionMap.set(fromId, list);
      }
    }

    const enrichedStages = stages.map((s) => ({
      ...s,
      is_system: Boolean(s.is_system),
      is_terminal: Boolean(s.is_terminal),
      allowed_next_stage_ids: transitionMap.get(Number(s.id)) ?? [],
    }));

    // 6. Locking state comes from the live application count
    const applicationCount = await getJobApplicationCount(jobId);

    return {
      ...activeVersion,
      stages: enrichedStages,
      transitions,
      is_locked: isPipelineLocked(applicationCount),
      application_count: applicationCount,
    };
  } catch (err) {
    console.error(`[job-pipeline.service] getJobPipeline error for job #${jobId}:`, err);
    return null;
  }
}

/**
 * Batch variant of `getJobPipeline` for list endpoints.
 *
 * The single-job path costs four round trips per job, so an applicants or
 * interviews list over N jobs pays 4N sequentially — measured at 12 s for this
 * company. This resolves every job's active pipeline in a fixed handful of
 * `_in=` queries instead. Output is identical to calling `getJobPipeline` for
 * each id, including bootstrap-on-missing and the `-1` application-count
 * failure signal.
 */
export async function getJobPipelinesForJobs(
  jobIds: readonly number[],
  companyId?: number
): Promise<Record<number, JobPipelineVersion | null>> {
  const unique = [
    ...new Set(jobIds.filter((id) => Number.isSafeInteger(id) && id > 0)),
  ];
  const result: Record<number, JobPipelineVersion | null> = {};
  if (unique.length === 0) return result;

  try {
    // 1. Active versions for every job.
    const wanted = new Set(unique);
    const versionByJob = new Map<number, JobPipelineVersion>();
    const versionRows = await directusItemsWhereIn<JobPipelineVersion>(
      "vs_job_pipeline_versions",
      "job_id",
      unique,
      "*",
      { extra: "filter[is_active][_eq]=true&sort[]=-version" }
    );
    for (const version of versionRows) {
      const jobId = Number(version.job_id);
      if (wanted.has(jobId) && !versionByJob.has(jobId)) {
        versionByJob.set(jobId, version);
      }
    }

    // 2. Jobs with no active version bootstrap exactly as the single-job path does.
    const missing = unique.filter((id) => !versionByJob.has(id));
    if (missing.length > 0) {
      const created = await mapPool(
        missing,
        (jobId) => bootstrapJobPipeline(jobId, companyId)
      );
      created.forEach((version, i) => {
        if (version) versionByJob.set(missing[i], version);
      });
    }

    const pipelineIds = [...versionByJob.values()]
      .map((version) => Number(version.id))
      .filter((id) => Number.isSafeInteger(id) && id > 0);

    // 3 + 4. Stages and transitions, independent so they overlap. Both read in
    // batches and reject on failure: a pipeline that comes back with no stages
    // is what the employer then saves, and the real stages are gone.
    const [stageRows, transitionRows] = await Promise.all([
      directusItemsWhereIn<JobPipelineStage>(
        "vs_job_pipeline_stages",
        "job_pipeline_id",
        pipelineIds,
        "*",
        { extra: "sort=stage_order" }
      ),
      directusItemsWhereIn<JobPipelineTransition>(
        "vs_job_pipeline_transitions",
        "job_pipeline_id",
        pipelineIds,
        "*"
      ),
    ]);

    const stagesByPipeline = new Map<number, JobPipelineStage[]>();
    for (const stage of stageRows) {
      const pid = Number(stage.job_pipeline_id);
      const list = stagesByPipeline.get(pid);
      if (list) list.push(stage);
      else stagesByPipeline.set(pid, [stage]);
    }
    const transitionsByPipeline = new Map<number, JobPipelineTransition[]>();
    for (const transition of transitionRows) {
      const pid = Number(transition.job_pipeline_id);
      const list = transitionsByPipeline.get(pid);
      if (list) list.push(transition);
      else transitionsByPipeline.set(pid, [transition]);
    }

    // 5. One grouped aggregate for the lock state; falls back to the per-job
    //    counter (which returns -1 on failure) if the aggregate is unusable.
    const countByJob = new Map<number, number>();
    let countsSettled = true;
    const countPages = await mapPool(chunk(unique, 200), async (batch) => {
      const res = await fetch(
        `${DIRECTUS_BASE}/items/vs_job_application?filter[job_id][_in]=${batch.join(
          ","
        )}&filter[application_status][_neq]=WITHDRAWN&aggregate[count]=application_id&groupBy=job_id&limit=-1`,
        { headers: getHeaders(), cache: "no-store" }
      );
      if (!res.ok) {
        countsSettled = false;
        return [];
      }
      const json = (await res.json()) as {
        data?: {
          job_id: number | string;
          count?: { application_id?: string | number } | string | number;
        }[];
      };
      return json.data ?? [];
    });
    for (const row of countPages.flat()) {
      const raw =
        row.count && typeof row.count === "object"
          ? row.count.application_id
          : row.count;
      const count = Number(raw ?? 0);
      countByJob.set(Number(row.job_id), isNaN(count) ? 0 : count);
    }
    if (!countsSettled) {
      const counts = await mapPool(unique, (jobId) =>
        getJobApplicationCount(jobId)
      );
      counts.forEach((count, i) => countByJob.set(unique[i], count));
    }

    for (const jobId of unique) {
      const version = versionByJob.get(jobId);
      if (!version) {
        result[jobId] = null;
        continue;
      }
      const stages = stagesByPipeline.get(Number(version.id)) ?? [];
      const transitions = transitionsByPipeline.get(Number(version.id)) ?? [];

      const stageIdSet = new Set(stages.map((s) => Number(s.id)));
      const transitionMap = new Map<number, number[]>();
      for (const t of transitions) {
        const fromId = Number(t.from_stage_id);
        const toId = Number(t.to_stage_id);
        if (
          !isNaN(fromId) &&
          !isNaN(toId) &&
          stageIdSet.has(fromId) &&
          stageIdSet.has(toId)
        ) {
          const list = transitionMap.get(fromId) ?? [];
          list.push(toId);
          transitionMap.set(fromId, list);
        }
      }

      const applicationCount = countByJob.get(jobId) ?? 0;
      result[jobId] = {
        ...version,
        stages: stages.map((s) => ({
          ...s,
          is_system: Boolean(s.is_system),
          is_terminal: Boolean(s.is_terminal),
          allowed_next_stage_ids: transitionMap.get(Number(s.id)) ?? [],
        })),
        transitions,
        is_locked: isPipelineLocked(applicationCount),
        application_count: applicationCount,
      };
    }

    return result;
  } catch (err) {
    console.error(
      "[job-pipeline.service] getJobPipelinesForJobs error:",
      err
    );
    // Never leave a list with null pipelines because the batch path broke.
    const fallback = await mapPool(unique, (jobId) =>
      getJobPipeline(jobId, companyId)
    );
    fallback.forEach((pipeline, i) => {
      result[unique[i]] = pipeline;
    });
    return result;
  }
}
