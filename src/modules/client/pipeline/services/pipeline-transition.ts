// src/modules/client/pipeline/services/pipeline-transition.ts

import {
  CANONICAL_TO_LEGACY_STATUS_MAP,
  JobPipelineStage,
  JobPipelineVersion,
} from "../types";
import {
  checkAssessmentGate,
  isQualifyingAssessmentMove,
  isValidAssessmentOutcome,
  recordAssessmentMoveOutcome,
} from "@/modules/client/assessment-review/services/gate";
import { checkStageReadiness } from "./stage-readiness";
import {
  deriveAssessmentDeadline,
  parseWindowDays,
} from "@/modules/freelancer/freelancer-applications/services/assessment/deadline";
import { createNotification } from "@/lib/notifications";
import { formatDateLong, getPHTimeString } from "@/lib/utils";
import { DIRECTUS_BASE, getHeaders } from "./pipeline-directus";
import { getJobPipeline } from "./pipeline-snapshot";
import { syncInterviewsOnTerminalStage } from "./pipeline-terminal-sync";

interface StageMoveContext {
  appData: Record<string, unknown>;
  pipeline: JobPipelineVersion;
  fromStage: JobPipelineStage;
  toStage: JobPipelineStage;
  hasConfiguredTransition: boolean;
  isUniversalExit: boolean;
}

type StageMoveResolution =
  | { ok: true; context: StageMoveContext }
  | { ok: false; error: string; statusCode: number };

/**
 * Resolves the endpoints of a stage move against the job's active pipeline
 * and classifies the route as a configured transition or a universal
 * REJECTED/WITHDRAWN exit. Shared by the move itself and the assessment
 * move-time pre-check.
 */
async function resolveStageMoveContext(
  applicationId: number,
  toStageId: number
): Promise<StageMoveResolution> {
  // 1. Fetch application
  const appRes = await fetch(
    `${DIRECTUS_BASE}/items/vs_job_application/${applicationId}?fields=application_id,job_id,user_id,resume_id,application_status,current_stage_id,client_notes`,
    { headers: getHeaders(), cache: "no-store" }
  );
  if (!appRes.ok) {
    return { ok: false, error: "Application not found.", statusCode: 404 };
  }
  const appJson = await appRes.json();
  const appData = appJson.data;
  if (!appData) {
    return { ok: false, error: "Application not found.", statusCode: 404 };
  }

  const jobId = Number(appData.job_id);
  if (!jobId) {
    return { ok: false, error: "Application is not associated with a valid job.", statusCode: 400 };
  }

  // 2. Fetch active job pipeline version
  const pipeline = await getJobPipeline(jobId);
  if (!pipeline || !pipeline.stages || pipeline.stages.length === 0) {
    return { ok: false, error: "Job pipeline not found or has no stages.", statusCode: 500 };
  }

  const stages = pipeline.stages;
  const transitions = pipeline.transitions ?? [];

  // 3. Resolve fromStage
  const unresolvedFrom = appData.current_stage_id
    ? stages.find((s) => s.id === Number(appData.current_stage_id))
    : undefined;
  const canonicalStatus = (appData.application_status || "APPLIED").toUpperCase();
  const fromStage =
    unresolvedFrom ||
    stages.find((s) => s.stage_type === canonicalStatus) ||
    stages.find((s) => s.stage_type === "APPLIED") ||
    stages[0];

  if (!fromStage) {
    return { ok: false, error: "Could not resolve candidate current stage in this pipeline.", statusCode: 422 };
  }

  // 4. Resolve toStage (Must belong to the same pipeline version!)
  const toStage = stages.find((s) => s.id === Number(toStageId));
  if (!toStage) {
    return {
      ok: false,
      error: `Target stage #${toStageId} does not belong to this job's active pipeline.`,
      statusCode: 422,
    };
  }

  // Transition classification:
  // Either explicit transition exists, OR target is a Universal Exit (REJECTED / WITHDRAWN) from non-terminal stage
  const hasConfiguredTransition = transitions.some(
    (t) => t.from_stage_id === fromStage.id && t.to_stage_id === toStage.id
  );
  const isUniversalExit = toStage.stage_type === "REJECTED" || toStage.stage_type === "WITHDRAWN";

  return {
    ok: true,
    context: { appData, pipeline, fromStage, toStage, hasConfiguredTransition, isUniversalExit },
  };
}

export interface AssessmentMoveRequirement {
  requiresOutcome: boolean;
  fromStage?: JobPipelineStage;
  toStage?: JobPipelineStage;
  error?: string;
  statusCode?: number;
}

/**
 * Move-time pre-check for the client confirm flow: reports whether moving
 * the application to `toStageId` qualifies for the assessment outcome gate
 * (task-bearing ASSESSMENT stage, configured non-universal route). Never
 * writes; the PATCH remains authoritative.
 */
export async function getAssessmentMoveRequirement(input: {
  applicationId: number;
  toStageId: number;
}): Promise<AssessmentMoveRequirement> {
  try {
    const resolved = await resolveStageMoveContext(input.applicationId, input.toStageId);
    if (!resolved.ok) {
      return { requiresOutcome: false, error: resolved.error, statusCode: resolved.statusCode };
    }
    const { fromStage, toStage, hasConfiguredTransition, isUniversalExit } = resolved.context;

    if (fromStage.id === toStage.id) {
      return { requiresOutcome: false, fromStage, toStage };
    }
    if (fromStage.is_terminal) {
      return {
        requiresOutcome: false,
        error: `Candidate is in terminal stage "${fromStage.stage_name}" and cannot be transitioned further.`,
        statusCode: 422,
      };
    }
    if (!hasConfiguredTransition && !isUniversalExit) {
      return {
        requiresOutcome: false,
        error: `Transition from "${fromStage.stage_name}" to "${toStage.stage_name}" is not configured in this job's pipeline.`,
        statusCode: 422,
      };
    }

    const qualifying = await isQualifyingAssessmentMove({
      fromStage,
      isUniversalExit,
      hasConfiguredTransition,
    });
    return { requiresOutcome: qualifying, fromStage, toStage };
  } catch (err) {
    console.error("[job-pipeline.service] getAssessmentMoveRequirement error:", err);
    return {
      requiresOutcome: false,
      error: err instanceof Error ? err.message : "Internal error checking assessment requirement.",
      statusCode: 500,
    };
  }
}

export interface TransitionStageParams {
  applicationId: number;
  toStageId: number;
  changedByUserId?: number | null;
  changeReason?: string | null;
  notes?: string | null;
  assessmentOutcome?: string | null;
  bypassReadiness?: { reason: string } | null;
}

export interface TransitionStageResult {
  success: boolean;
  error?: string;
  statusCode?: number;
  code?: string;
  noop?: boolean;
  moved?: boolean;
  outcome?: "PASS" | "FAIL" | null;
  application?: Record<string, unknown>;
  fromStage?: JobPipelineStage;
  toStage?: JobPipelineStage;
  stageHistoryId?: number | null;
  bypassed?: boolean;
  waived?: string[];
}

async function hasStageTasks(stageId: number): Promise<boolean> {
  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_pipeline_assessment_tasks?filter[job_stage_id][_eq]=${stageId}&fields=id&limit=1`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return false;
    const json = await res.json();
    return Array.isArray(json.data) && json.data.length > 0;
  } catch {
    return false;
  }
}

async function hasAssessmentAssignedEvent(applicationId: number): Promise<boolean> {
  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_notification_event?filter[event_type][_eq]=ASSESSMENT_ASSIGNED&filter[entity_type][_eq]=job_application&filter[entity_id][_eq]=${applicationId}&fields=event_id&limit=1`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return false;
    const json = await res.json();
    return Array.isArray(json.data) && json.data.length > 0;
  } catch {
    return false;
  }
}

/**
 * Best-effort arrival notification for a move INTO an ASSESSMENT stage.
 * Sends only to the application's freelancer (never the acting client),
 * only when the stage carries a submission window and at least one task,
 * and only once per application (existing ASSESSMENT_ASSIGNED event skips).
 * Never throws; notification failure must not fail the stage move.
 */
async function notifyFreelancerOfAssessmentAssignment(input: {
  applicationId: number;
  freelancerUserId: number;
  actingUserId?: number | null;
  toStage: JobPipelineStage;
  entryTime: string;
}): Promise<void> {
  try {
    const freelancerId = input.freelancerUserId;
    if (!Number.isSafeInteger(freelancerId) || freelancerId <= 0) return;
    if (input.actingUserId !== null && input.actingUserId !== undefined && freelancerId === input.actingUserId) return;
    const windowDays = parseWindowDays(input.toStage.assessment_submission_window_days);
    if (windowDays === null) return;
    if (!(await hasStageTasks(input.toStage.id))) return;
    if (await hasAssessmentAssignedEvent(input.applicationId)) return;
    const deadline = deriveAssessmentDeadline(input.entryTime, windowDays);
    if (!deadline) return;
    const formatted = formatDateLong(new Date(deadline));
    await createNotification({
      event_type: "ASSESSMENT_ASSIGNED",
      recipient_user_id: freelancerId,
      entity_type: "job_application",
      entity_id: input.applicationId,
      category: "ASSESSMENT_ASSIGNED",
      title: "Assessment assigned",
      message: `You have until ${formatted} to complete your assessment.`,
      action_url: `/linkbridge/freelancer/applications?assessment=${input.applicationId}`,
    }).catch((error: unknown) => console.error("[job-pipeline.service] assessment arrival notify error:", error));
  } catch (error) {
    console.error("[job-pipeline.service] assessment arrival notification failed:", error);
  }
}

/**
 * Best-effort move-time assessment outcome notification to the freelancer.
 * Exactly once per decision: PASS -> ASSESSMENT_PASSED, FAIL ->
 * ASSESSMENT_FAILED. Mirrors the ASSESSMENT_ASSIGNED idempotency (existing
 * event type + entity check). Never notifies the acting client. Never
 * throws; notification failure must not fail the stage move.
 */
async function hasAssessmentOutcomeEvent(
  applicationId: number,
  eventType: "ASSESSMENT_PASSED" | "ASSESSMENT_FAILED"
): Promise<boolean> {
  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_notification_event?filter[event_type][_eq]=${eventType}&filter[entity_type][_eq]=job_application&filter[entity_id][_eq]=${applicationId}&fields=event_id&limit=1`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return false;
    const json = await res.json();
    return Array.isArray(json.data) && json.data.length > 0;
  } catch {
    return false;
  }
}

export async function notifyFreelancerOfAssessmentOutcome(input: {
  applicationId: number;
  freelancerUserId: number;
  actingUserId?: number | null;
  fromStageName: string;
  outcome: "PASS" | "FAIL";
}): Promise<void> {
  try {
    const freelancerId = input.freelancerUserId;
    if (!Number.isSafeInteger(freelancerId) || freelancerId <= 0) return;
    if (input.actingUserId !== null && input.actingUserId !== undefined && freelancerId === input.actingUserId) return;
    const eventType = input.outcome === "PASS" ? "ASSESSMENT_PASSED" : "ASSESSMENT_FAILED";
    if (await hasAssessmentOutcomeEvent(input.applicationId, eventType)) return;
    const passed = input.outcome === "PASS";
    await createNotification({
      event_type: eventType,
      recipient_user_id: freelancerId,
      entity_type: "job_application",
      entity_id: input.applicationId,
      category: eventType,
      title: passed ? "Assessment passed" : "Assessment not passed",
      message: passed
        ? `Your assessment for "${input.fromStageName}" was marked as passed.`
        : `Your assessment for "${input.fromStageName}" was marked as failed.`,
      action_url: `/linkbridge/freelancer/applications?assessment=${input.applicationId}`,
    }).catch((error: unknown) => console.error("[job-pipeline.service] assessment outcome notify error:", error));
  } catch (error) {
    console.error("[job-pipeline.service] assessment outcome notification failed:", error);
  }
}

/**
 * Transitions an application to a new ATS pipeline stage according to authoritative
 * job pipeline rules, configured transitions, universal exits, and audit history.
 */
export async function transitionApplicationStage({
  applicationId,
  toStageId,
  changedByUserId,
  changeReason,
  notes,
  assessmentOutcome,
  bypassReadiness,
}: TransitionStageParams): Promise<TransitionStageResult> {
  const bypass = Boolean(bypassReadiness?.reason?.trim());
  try {
    const nowPH = getPHTimeString();

    const resolved = await resolveStageMoveContext(applicationId, toStageId);
    if (!resolved.ok) {
      return { success: false, error: resolved.error, statusCode: resolved.statusCode };
    }
    const { appData, pipeline, fromStage, toStage, hasConfiguredTransition, isUniversalExit } =
      resolved.context;

    // 5. Guard: No-op if already in the target stage
    if (fromStage.id === toStage.id) {
      return {
        success: true,
        noop: true,
        application: appData,
        fromStage,
        toStage,
        bypassed: bypass,
        waived: [],
      };
    }

    // 6. Guard: Cannot move OUT of a terminal stage or terminal status
    const rawAppStatus = String(appData.application_status || "").toUpperCase();
    const isTerminalStatus = rawAppStatus === "REJECTED" || rawAppStatus === "WITHDRAWN" || rawAppStatus === "HIRED";

    if (fromStage.is_terminal || isTerminalStatus) {
      return {
        success: false,
        error: `Candidate is in terminal stage "${fromStage.stage_name}" and cannot be transitioned further.`,
        statusCode: 422,
      };
    }

    // 7. Transition validation: the route must be a configured transition
    // or a universal REJECTED/WITHDRAWN exit (flags resolved above).
    if (!hasConfiguredTransition && !isUniversalExit) {
      return {
        success: false,
        error: `Transition from "${fromStage.stage_name}" to "${toStage.stage_name}" is not configured in this job's pipeline.`,
        statusCode: 422,
      };
    }

    // 7b. ASSESSMENT progression gate: a configured (non-universal) move out
    // of a task-bearing ASSESSMENT stage requires a move-time
    // assessment_outcome. Universal REJECTED/WITHDRAWN exits and task-free
    // stages always pass. A readiness bypass skips this gate entirely.
    if (!bypass) {
      const gate = await checkAssessmentGate({
        applicationId,
        fromStage,
        isUniversalExit,
        hasConfiguredTransition,
        assessmentOutcome,
      });
      if (gate) {
        return { success: false, error: gate.error, statusCode: gate.statusCode, code: gate.code };
      }
    }

    const readiness = await checkStageReadiness({
      applicationId,
      jobId: Number(appData.job_id),
      userId: Number(appData.user_id),
      resumeId: appData.resume_id != null ? Number(appData.resume_id) : null,
      stageId: fromStage.id,
      stageType: fromStage.stage_type,
      isUniversalExit,
      assessmentOutcome,
    });
    const waived = bypass && readiness ? readiness.missing : [];
    if (readiness && !bypass) {
      return { success: false, error: readiness.error, statusCode: readiness.statusCode, code: readiness.code };
    }

    // 7c. Record the move-time outcome on the latest attempt before
    // performing the move. Non-qualifying moves never reach a write here:
    // the gate above rejects a missing outcome, and the qualifying re-check
    // below guards a gratuitous one. FAIL records and STAYS (no transition,
    // no history write); PASS records then moves exactly as before.
    let moveOutcome: "PASS" | "FAIL" | null = null;
    if (!bypass && isValidAssessmentOutcome(assessmentOutcome)) {
      const qualifying = await isQualifyingAssessmentMove({
        fromStage,
        isUniversalExit,
        hasConfiguredTransition,
      });
      if (qualifying) {
        const recordError = await recordAssessmentMoveOutcome({
          applicationId,
          jobStageId: fromStage.id,
          outcome: assessmentOutcome,
          reviewedBy: changedByUserId ?? null,
        });
        if (recordError) {
          return {
            success: false,
            error: recordError.error,
            statusCode: recordError.statusCode,
            code: recordError.code,
          };
        }
        moveOutcome = assessmentOutcome;
        if (assessmentOutcome === "FAIL") {
          await notifyFreelancerOfAssessmentOutcome({
            applicationId,
            freelancerUserId: Number(appData.user_id),
            actingUserId: changedByUserId ?? null,
            fromStageName: fromStage.stage_name,
            outcome: "FAIL",
          });
          return {
            success: true,
            moved: false,
            outcome: "FAIL",
            application: appData,
            fromStage,
            toStage: fromStage,
          };
        }
      }
    }

    // 8. Update vs_job_application:
    // Set current_stage_id, application_status (canonical synchronization!), client_notes, status_updated_at
    const dbStatus =
      CANONICAL_TO_LEGACY_STATUS_MAP[toStage.stage_type] ?? toStage.stage_type;

    const patchPayload: Record<string, unknown> = {
      current_stage_id: toStage.id,
      application_status: dbStatus,
      status_updated_at: nowPH,
    };
    if (notes !== undefined && notes !== null) {
      patchPayload.client_notes = notes;
    }

    const patchRes = await fetch(`${DIRECTUS_BASE}/items/vs_job_application/${applicationId}`, {
      method: "PATCH",
      headers: getHeaders(),
      body: JSON.stringify(patchPayload),
    });
    if (!patchRes.ok) {
      const errText = await patchRes.text();
      console.error("[job-pipeline.service] Failed to update application current_stage_id:", errText);
      return { success: false, error: "Failed to update application stage.", statusCode: 500 };
    }
    const updatedAppJson = await patchRes.json();

    // 9. Write audit record into vs_application_stage_history
    const reason = notes || changeReason || `Moved from "${fromStage.stage_name}" to "${toStage.stage_name}"`;
    let stageHistoryId: number | null = null;
    try {
      const stageHistoryRes = await fetch(`${DIRECTUS_BASE}/items/vs_application_stage_history`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          application_id: applicationId,
          from_stage_id: fromStage.id,
          to_stage_id: toStage.id,
          changed_by: changedByUserId ?? null,
          change_reason: reason,
          metadata: {
            from_stage_name: fromStage.stage_name,
            to_stage_name: toStage.stage_name,
            from_stage_type: fromStage.stage_type,
            to_stage_type: toStage.stage_type,
            job_pipeline_id: pipeline.id,
            ...(bypass
              ? {
                  readiness_bypass: {
                    reason: String(bypassReadiness?.reason ?? "").trim(),
                    missing: waived,
                  },
                }
              : {}),
          },
          created_at: nowPH,
        }),
      });
      if (stageHistoryRes.ok) {
        const shJson = await stageHistoryRes.json();
        stageHistoryId = shJson.data?.id ? Number(shJson.data.id) : null;
      }
    } catch (e) {
      console.error("[job-pipeline.service] vs_application_stage_history insert error:", e);
    }

    // 10. Arrival notification: the history row above is the stage-entry
    // timestamp, so the deadline derives from the same nowPH instant.
    if (toStage.stage_type === "ASSESSMENT") {
      await notifyFreelancerOfAssessmentAssignment({
        applicationId,
        freelancerUserId: Number(appData.user_id),
        actingUserId: changedByUserId ?? null,
        toStage,
        entryTime: nowPH,
      });
    }

    if (moveOutcome === "PASS") {
      await notifyFreelancerOfAssessmentOutcome({
        applicationId,
        freelancerUserId: Number(appData.user_id),
        actingUserId: changedByUserId ?? null,
        fromStageName: fromStage.stage_name,
        outcome: "PASS",
      });
    }

    // 11. Interview status synchronization upon reaching terminal stages:
    // When an applicant reaches HIRED, REJECTED, or WITHDRAWN, automatically synchronize pending/open interviews.
    const terminalType =
      toStage.stage_type === "HIRED" || dbStatus === "HIRED"
        ? "HIRED"
        : toStage.stage_type === "REJECTED" || dbStatus === "REJECTED"
        ? "REJECTED"
        : toStage.stage_type === "WITHDRAWN" || dbStatus === "WITHDRAWN"
        ? "WITHDRAWN"
        : null;

    if (terminalType) {
      await syncInterviewsOnTerminalStage({
        applicationId,
        terminalType,
        changedByUserId: changedByUserId ?? null,
        nowPH,
      });
    }

    return {
      success: true,
      moved: true,
      outcome: moveOutcome,
      application: updatedAppJson.data ?? { ...appData, ...patchPayload },
      fromStage,
      toStage,
      stageHistoryId,
      bypassed: bypass,
      waived,
    };
  } catch (err) {
    console.error("[job-pipeline.service] transitionApplicationStage error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Internal error transitioning application stage.",
      statusCode: 500,
    };
  }
}
