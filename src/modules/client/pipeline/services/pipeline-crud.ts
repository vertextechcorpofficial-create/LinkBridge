// src/modules/client/pipeline/services/pipeline-crud.ts

import {
  CanonicalStageType,
  CUSTOM_ALLOWED_STAGE_TYPES,
  JobPipelineStage,
  STAGE_TYPE_DETAILS,
} from "../types";
import { getPHTimeString } from "@/lib/utils";
import {
  DIRECTUS_BASE,
  canModifyJobPipeline,
  deleteJobSnapshotItem,
  getHeaders,
} from "./pipeline-directus";
import { getJobPipeline } from "./pipeline-snapshot";

/**
 * Adds a new stage to an active job pipeline version.
 * Blocked if application_count > 0.
 */
export async function addJobPipelineStage(
  jobId: number,
  data: {
    stage_name: string;
    stage_type: CanonicalStageType;
    color?: string;
    description?: string;
  }
): Promise<{ success: boolean; stage?: JobPipelineStage; error?: string }> {
  try {
    const lockCheck = await canModifyJobPipeline(jobId);
    if (!lockCheck.canModify) {
      return { success: false, error: lockCheck.error };
    }

    const pipeline = await getJobPipeline(jobId);
    if (!pipeline) return { success: false, error: "Job pipeline not found." };

    const currentStages = pipeline.stages ?? [];
    if (currentStages.length >= 25) {
      return { success: false, error: "Maximum 25 stages allowed per pipeline." };
    }

    if (!CUSTOM_ALLOWED_STAGE_TYPES.includes(data.stage_type)) {
      return {
        success: false,
        error: `Custom stages must be an intermediate evaluation step (${CUSTOM_ALLOWED_STAGE_TYPES.join(", ")}).`,
      };
    }

    const isTerminal = false;
    const maxOrder = currentStages.reduce((max, s) => Math.max(max, s.stage_order), 0);
    const stageOrder = maxOrder + 1;

    const defaultColor = STAGE_TYPE_DETAILS[data.stage_type]?.defaultColor || "sky";
    const nowPH = getPHTimeString();

    const res = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_stages`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({
        job_pipeline_id: pipeline.id,
        stage_name: data.stage_name.trim(),
        stage_type: data.stage_type,
        stage_order: stageOrder,
        color: data.color || defaultColor,
        description: data.description?.trim() || null,
        is_terminal: isTerminal,
        is_system: false,
        created_at: nowPH,
      }),
    });

    if (!res.ok) {
      return { success: false, error: "Failed to create job pipeline stage." };
    }

    const json = await res.json();
    return { success: true, stage: json.data };
  } catch (err) {
    console.error("[job-pipeline.service] addJobPipelineStage error:", err);
    return { success: false, error: "Exception creating job stage." };
  }
}

/**
 * Updates a stage in an active job pipeline version.
 * Blocked if application_count > 0.
 */
export async function updateJobPipelineStage(
  jobId: number,
  stageId: number,
  data: {
    stage_name?: string;
    color?: string;
    description?: string;
    stage_order?: number;
    assessment_submission_window_days?: number | null;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const lockCheck = await canModifyJobPipeline(jobId);
    if (!lockCheck.canModify) {
      return { success: false, error: lockCheck.error };
    }

    const pipeline = await getJobPipeline(jobId);
    if (!pipeline) return { success: false, error: "Job pipeline not found." };

    const stage = pipeline.stages?.find((s) => s.id === stageId);
    if (!stage) return { success: false, error: "Stage not found in this job pipeline." };

    const updatePayload: Record<string, unknown> = {};
    if (data.stage_name !== undefined) updatePayload.stage_name = data.stage_name.trim();
    if (data.color !== undefined) updatePayload.color = data.color;
    if (data.description !== undefined) updatePayload.description = data.description.trim() || null;
    if (data.stage_order !== undefined) updatePayload.stage_order = data.stage_order;
    if (data.assessment_submission_window_days !== undefined) {
      updatePayload.assessment_submission_window_days = data.assessment_submission_window_days;
    }

    const res = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_stages/${stageId}`, {
      method: "PATCH",
      headers: getHeaders(),
      body: JSON.stringify(updatePayload),
    });

    return { success: res.ok };
  } catch (err) {
    console.error("[job-pipeline.service] updateJobPipelineStage error:", err);
    return { success: false, error: "Exception updating stage." };
  }
}

/**
 * Deletes a stage from an active job pipeline version.
 * Blocked if application_count > 0 or if stage is a system stage.
 */
export async function deleteJobPipelineStage(
  jobId: number,
  stageId: number
): Promise<{ success: boolean; error?: string; statusCode?: number }> {
  try {
    const lockCheck = await canModifyJobPipeline(jobId);
    if (!lockCheck.canModify) {
      return { success: false, error: lockCheck.error };
    }

    const pipeline = await getJobPipeline(jobId);
    if (!pipeline) return { success: false, error: "Job pipeline not found." };

    const stage = pipeline.stages?.find((s) => s.id === stageId);
    if (!stage) return { success: false, error: "Stage not found in this job pipeline." };

    if (stage.is_system) {
      return { success: false, error: "System stages are required and cannot be deleted." };
    }

    const referenceChecks: Array<{ collection: string; fields: string; query: string; error: string }> = [
      {
        collection: "vs_job_application",
        fields: "application_id",
        query: `filter[current_stage_id][_eq]=${stageId}`,
        error: "A candidate is currently in this stage. Move them before deleting it.",
      },
      {
        collection: "vs_application_stage_history",
        fields: "id",
        query: `filter[_or][0][from_stage_id][_eq]=${stageId}&filter[_or][1][to_stage_id][_eq]=${stageId}`,
        error: "This stage is referenced by candidate history and cannot be deleted.",
      },
      {
        collection: "vs_application_assessment_attempts",
        fields: "id",
        query: `filter[job_stage_id][_eq]=${stageId}`,
        error: "This stage has assessment attempts and cannot be deleted.",
      },
      {
        collection: "vs_job_pipeline_assessment_tasks",
        fields: "id",
        query: `filter[job_stage_id][_eq]=${stageId}`,
        error: "This stage has assessment tasks. Delete them before deleting the stage.",
      },
    ];
    try {
      for (const check of referenceChecks) {
        const refRes = await fetch(
          `${DIRECTUS_BASE}/items/${check.collection}?${check.query}&fields=${check.fields}&limit=1`,
          { headers: getHeaders(), cache: "no-store" }
        );
        if (!refRes.ok) {
          return { success: false, statusCode: 503, error: "Stage usage could not be verified. Please try again." };
        }
        const refJson = (await refRes.json()) as { data?: unknown[] };
        if ((refJson.data ?? []).length > 0) {
          return { success: false, statusCode: 409, error: check.error };
        }
      }
    } catch (guardErr) {
      console.error("[job-pipeline.service] deleteJobPipelineStage reference guard error:", guardErr);
      return { success: false, statusCode: 503, error: "Stage usage could not be verified. Please try again." };
    }

    // 1. Delete associated transitions
    const transToDelete = (pipeline.transitions ?? []).filter(
      (t) => t.from_stage_id === stageId || t.to_stage_id === stageId
    );
    for (const t of transToDelete) {
      await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_transitions/${t.id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
    }

    // 2. Delete the stage
    const res = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_stages/${stageId}`, {
      method: "DELETE",
      headers: getHeaders(),
    });

    return { success: res.ok };
  } catch (err) {
    console.error("[job-pipeline.service] deleteJobPipelineStage error:", err);
    return { success: false, error: "Exception deleting stage." };
  }
}

/**
 * Replaces transition routes for a stage in a job pipeline.
 * Blocked if application_count > 0.
 */
export async function updateJobPipelineTransitions(
  jobId: number,
  fromStageId: number,
  targetStageIds: number[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const lockCheck = await canModifyJobPipeline(jobId);
    if (!lockCheck.canModify) {
      return { success: false, error: lockCheck.error };
    }

    const pipeline = await getJobPipeline(jobId);
    if (!pipeline) return { success: false, error: "Job pipeline not found." };

    const stages = pipeline.stages ?? [];
    // Directus hands back these ids as numbers today, but every other read in
    // this module coerces: a string id here would reject the employer's own
    // stages as "does not belong to this job pipeline".
    const fromStage = stages.find((s) => Number(s.id) === fromStageId);
    if (!fromStage) return { success: false, error: "Source stage not found in this job pipeline." };

    // Terminal integrity: Terminal stages cannot have outgoing transitions
    if (fromStage.is_terminal) {
      return { success: false, error: "Terminal stages cannot have outgoing transitions." };
    }

    // Stage ownership validation: all targets must belong to this job pipeline
    const stageIdSet = new Set(stages.map((s) => Number(s.id)));
    for (const toId of targetStageIds) {
      if (!stageIdSet.has(toId)) {
        return { success: false, error: `Destination stage #${toId} does not belong to this job pipeline.` };
      }
      if (toId === fromStageId) {
        return { success: false, error: "Self-transitions are not permitted." };
      }
      const targetStage = stages.find((s) => Number(s.id) === toId);
      if (targetStage?.stage_type === "APPLIED") {
        return { success: false, error: "Transitions targeting the initial intake stage (APPLIED) are not permitted." };
      }
    }

    // 1. Diff-and-apply: add the routes that are missing, then retire the ones
    // the employer removed. Deleting first used to leave the stage with no
    // outgoing routes whenever the insert half failed, and no write outcome was
    // checked, so a rejected Directus call still reported success.
    const existing = (pipeline.transitions ?? []).filter(
      (t) => Number(t.from_stage_id) === fromStageId
    );
    const existingToIds = new Set(existing.map((t) => Number(t.to_stage_id)));
    const nowPH = getPHTimeString();

    const createdIds: number[] = [];
    for (const toId of targetStageIds) {
      if (existingToIds.has(toId)) continue;
      const res = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_transitions`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          job_pipeline_id: pipeline.id,
          from_stage_id: fromStageId,
          to_stage_id: toId,
          created_at: nowPH,
        }),
      });
      if (!res.ok) {
        for (const id of createdIds) {
          await deleteJobSnapshotItem("vs_job_pipeline_transitions", id);
        }
        return {
          success: false,
          error: `The route to stage #${toId} could not be saved. Existing routes are unchanged.`,
        };
      }
      const resJson = await res.json().catch(() => null);
      const newId = Number(resJson?.data?.id);
      if (Number.isSafeInteger(newId)) createdIds.push(newId);
    }

    const keptToIds = new Set(targetStageIds);
    const retiredFailures: number[] = [];
    for (const t of existing) {
      const toId = Number(t.to_stage_id);
      if (keptToIds.has(toId)) continue;
      const res = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_transitions/${t.id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      if (!res.ok) retiredFailures.push(toId);
    }

    if (retiredFailures.length > 0) {
      return {
        success: false,
        error: `The saved routes are live, but the route to stage ${retiredFailures
          .map((id) => `#${id}`)
          .join(", ")} could not be retired.`,
      };
    }

    return { success: true };
  } catch (err) {
    console.error("[job-pipeline.service] updateJobPipelineTransitions error:", err);
    return { success: false, error: "Exception updating transitions." };
  }
}

/**
 * Batch reorders stages for a job pipeline.
 * Blocked if application_count > 0.
 */
export async function reorderJobPipelineStages(
  jobId: number,
  orderedStageIds: number[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const lockCheck = await canModifyJobPipeline(jobId);
    if (!lockCheck.canModify) {
      return { success: false, error: lockCheck.error };
    }

    const pipeline = await getJobPipeline(jobId);
    if (!pipeline) return { success: false, error: "Job pipeline not found." };

    const stages = pipeline.stages ?? [];
    const stageMap = new Map(stages.map((s) => [Number(s.id), s]));

    // Deduplicate requested stage IDs to guard against payload anomalies
    const deduplicatedIds = Array.from(new Set(orderedStageIds));

    // Pin entry stage: APPLIED must always remain at position 1
    const appliedStage = stages.find((s) => s.stage_type === "APPLIED" || (s.is_system && s.stage_order === 1));
    const filteredOrderedIds = deduplicatedIds.filter(
      (id) => (appliedStage ? id !== Number(appliedStage.id) : true)
    );
    const finalOrderedIds = appliedStage
      ? [Number(appliedStage.id), ...filteredOrderedIds]
      : deduplicatedIds;

    const nowPH = getPHTimeString();
    let order = 1;
    const applied: { stageId: number; previousOrder: number }[] = [];
    for (const stageId of finalOrderedIds) {
      const stage = stageMap.get(stageId);
      if (!stage) continue;
      const res = await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_stages/${stageId}`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({
          stage_order: order++,
          updated_at: nowPH,
        }),
      });
      if (!res.ok) {
        // Put the rows already written back the way they were: the hook rolls its
        // optimistic order off the screen on failure, and half-applied orders
        // would leave the table and every later read disagreeing about who is
        // stage 3.
        for (const done of applied.reverse()) {
          await fetch(`${DIRECTUS_BASE}/items/vs_job_pipeline_stages/${done.stageId}`, {
            method: "PATCH",
            headers: getHeaders(),
            body: JSON.stringify({ stage_order: done.previousOrder, updated_at: nowPH }),
          });
        }
        return {
          success: false,
          error: `Stage #${stageId} could not be reordered. The sequence was left as it was.`,
        };
      }
      applied.push({ stageId, previousOrder: stage.stage_order });
    }

    return { success: true };
  } catch (err) {
    console.error("[job-pipeline.service] reorderJobPipelineStages error:", err);
    return { success: false, error: "Exception reordering stages." };
  }
}

/**
 * Assigns the initial stage and writes the authoritative stage history record
 * when an application is submitted to a job.
 */
export async function assignInitialStageToApplication(
  jobId: number,
  applicationId: number,
  userId?: number
): Promise<{ success: boolean; currentStageId?: number }> {
  try {
    const pipeline = await getJobPipeline(jobId);
    if (!pipeline?.stages || pipeline.stages.length === 0) {
      throw new Error(`Failed to resolve pipeline for job #${jobId}`);
    }

    const appliedStage =
      pipeline.stages.find((s) => s.stage_type === "APPLIED") ?? pipeline.stages[0];

    const nowPH = getPHTimeString();

    // 1. Update application with current_stage_id and canonical status
    await fetch(`${DIRECTUS_BASE}/items/vs_job_application/${applicationId}`, {
      method: "PATCH",
      headers: getHeaders(),
      body: JSON.stringify({
        current_stage_id: appliedStage.id,
        application_status: "APPLIED",
        status_updated_at: nowPH,
      }),
    });

    // 2. Insert authoritative audit record into vs_application_stage_history
    await fetch(`${DIRECTUS_BASE}/items/vs_application_stage_history`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({
        application_id: applicationId,
        from_stage_id: null,
        to_stage_id: appliedStage.id,
        changed_by: userId ?? null,
        change_reason: "Initial Application Submission",
        metadata: {
          job_pipeline_id: pipeline.id,
          stage_name: appliedStage.stage_name,
          stage_type: appliedStage.stage_type,
        },
        created_at: nowPH,
      }),
    });

    return { success: true, currentStageId: appliedStage.id };
  } catch (err) {
    console.error("[job-pipeline.service] assignInitialStageToApplication error:", err);
    return { success: false };
  }
}
