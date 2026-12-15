// ASSESSMENT progression gate for transitionApplicationStage. A configured
// (non-universal) move out of a stage with required assessment tasks is gated
// on actual submission state: required tasks must be answered and the latest
// attempt submitted before a move-time assessment_outcome ("PASS" | "FAIL")
// is accepted. Universal REJECTED/WITHDRAWN exits and stages without required
// tasks always pass.

import type { JobPipelineStage } from "@/modules/client/pipeline/types";
import {
  applyAttemptAction,
  AssessmentTransitionError,
  type PersistedAttemptStatus,
} from "@/modules/shared/assessment";
import { directusList, directusPatch, nowPH } from "./directus";

export type AssessmentOutcome = "PASS" | "FAIL";

const VALID_PERSISTED_STATUSES: ReadonlySet<string> = new Set([
  "IN_PROGRESS",
  "SUBMITTED",
  "UNDER_REVIEW",
  "PASSED",
  "FAILED",
  "NEEDS_REVISION",
]);

function asPersistedStatus(value: string | null): PersistedAttemptStatus | null {
  if (!value || !VALID_PERSISTED_STATUSES.has(value)) return null;
  return value as PersistedAttemptStatus;
}

export type MoveOutcomeResolution =
  | { ok: true; nextStatus: PersistedAttemptStatus; alreadyApplied: boolean }
  | { ok: false; statusCode: 409 | 422; code: string; error: string };

/**
 * Pure transition check for a move-time assessment outcome using the shared
 * `applyAttemptAction` state machine. Rejects missing submissions and illegal
 * overwrites (e.g. marking a FAILED attempt PASSED) instead of bypassing the
 * transition table or inventing unsubmitted attempts.
 */
export function resolveMoveOutcomeStatus(
  currentStatus: string | null,
  outcome: AssessmentOutcome
): MoveOutcomeResolution {
  const current = asPersistedStatus(currentStatus);
  if (current === null) {
    return {
      ok: false,
      statusCode: 409,
      code: "ASSESSMENT_NO_SUBMISSION",
      error:
        "No assessment submission is on file for this candidate. Use Reject to remove an unsubmitted candidate from the pipeline.",
    };
  }

  const action = outcome === "PASS" ? "MARK_PASSED" : "MARK_FAILED";
  try {
    // A submitted attempt can enter review and receive a decision in one move.
    const reviewable =
      current === "SUBMITTED" ? applyAttemptAction(current, "BEGIN_REVIEW") : current;
    const nextStatus = applyAttemptAction(reviewable, action);
    return {
      ok: true,
      nextStatus,
      alreadyApplied: nextStatus === current,
    };
  } catch (error) {
    if (error instanceof AssessmentTransitionError) {
      if (error.code === "CONFLICT") {
        return {
          ok: false,
          statusCode: 409,
          code: "ASSESSMENT_OUTCOME_CONFLICT",
          error: `Cannot record ${outcome} for an assessment already marked ${current}.`,
        };
      }
      return {
        ok: false,
        statusCode: 409,
        code: "ASSESSMENT_NOT_SUBMITTED",
        error:
          "This assessment has not been submitted yet. Wait for submission, request a revision, or use Reject to exit.",
      };
    }
    return {
      ok: false,
      statusCode: 409,
      code: "ASSESSMENT_OUTCOME_INVALID",
      error: "Assessment outcome is not allowed for the current attempt state.",
    };
  }
}

export function isValidAssessmentOutcome(value: unknown): value is AssessmentOutcome {
  return value === "PASS" || value === "FAIL";
}

export interface RequiredAssessmentStatus {
  hasTasks: boolean; // any task row on the stage
  hasRequiredTasks: boolean; // at least one is_required = true
  requiredPending: boolean; // required work is not submitted/complete
  latestStatus: string | null; // latest attempt status for (application, stage)
}

function isNonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRequiredFlag(value: unknown): boolean {
  return value === true || value === 1;
}

function isSubmittedStatus(status: string | null): boolean {
  return status === "SUBMITTED" || status === "UNDER_REVIEW" || status === "PASSED";
}

function isTaskAnswered(taskType: unknown, response: Record<string, unknown> | undefined): boolean {
  if (!response) return false;
  switch (String(taskType)) {
    case "SINGLE_CHOICE":
      return isNonBlank(response["selected_choice_key"]);
    case "TEXT_RESPONSE":
    case "EXTERNAL_TASK":
      return isNonBlank(response["response_text"]);
    case "FILE_UPLOAD":
      return isNonBlank(response["proof_file_id"]);
    default:
      return false;
  }
}

/**
 * Reads the required-task submission state for (application, stage).
 * Fail-closed: every read error propagates to the caller.
 */
export async function getRequiredAssessmentStatus(input: {
  applicationId: number;
  stageId: number;
}): Promise<RequiredAssessmentStatus> {
  const taskParams = new URLSearchParams({
    "filter[job_stage_id][_eq]": String(input.stageId),
    fields: "id,task_type,is_required,sort_order",
    limit: "-1",
  });
  const taskRows = await directusList("vs_job_pipeline_assessment_tasks", taskParams);
  if (taskRows.length === 0) {
    return { hasTasks: false, hasRequiredTasks: false, requiredPending: false, latestStatus: null };
  }
  const requiredTasks = taskRows.filter((row) => isRequiredFlag(row["is_required"]));
  if (requiredTasks.length === 0) {
    return { hasTasks: true, hasRequiredTasks: false, requiredPending: false, latestStatus: null };
  }

  const attemptParams = new URLSearchParams({
    "filter[application_id][_eq]": String(input.applicationId),
    "filter[job_stage_id][_eq]": String(input.stageId),
    fields: "id,status,attempt_number",
    "sort[]": "-attempt_number",
    limit: "1",
  });
  const attemptRows = await directusList("vs_application_assessment_attempts", attemptParams);
  const latestAttempt = attemptRows[0];
  const latestId = latestAttempt?.["id"];
  const latestStatus =
    typeof latestAttempt?.["status"] === "string" ? (latestAttempt["status"] as string) : null;
  if (latestId === undefined || latestId === null) {
    return { hasTasks: true, hasRequiredTasks: true, requiredPending: true, latestStatus };
  }

  const responseParams = new URLSearchParams({
    "filter[attempt_id][_eq]": String(Number(latestId)),
    fields: "job_task_id,selected_choice_key,response_text,proof_file_id,proof_file_name",
    limit: "-1",
  });
  const responseRows = await directusList("vs_application_assessment_responses", responseParams);
  const responseByTaskId = new Map<number, Record<string, unknown>>();
  for (const row of responseRows) {
    const taskId = Number(row["job_task_id"]);
    if (Number.isSafeInteger(taskId) && !responseByTaskId.has(taskId)) {
      responseByTaskId.set(taskId, row);
    }
  }

  const allRequiredAnswered = requiredTasks.every((task) =>
    isTaskAnswered(task["task_type"], responseByTaskId.get(Number(task["id"]))),
  );
  const requiredPending = !allRequiredAnswered || !isSubmittedStatus(latestStatus);
  return { hasTasks: true, hasRequiredTasks: true, requiredPending, latestStatus };
}

/**
 * True when a move out of `fromStage` must carry a move-time assessment
 * outcome: a configured (non-universal) route off a stage with required
 * assessment tasks. Universal exits and task-free stages bypass.
 */
export async function isQualifyingAssessmentMove(input: {
  fromStage: JobPipelineStage;
  isUniversalExit: boolean;
  hasConfiguredTransition: boolean;
  applicationId?: number;
}): Promise<boolean> {
  if (input.isUniversalExit) return false;
  if (!input.hasConfiguredTransition) return false;

  if (input.applicationId !== undefined) {
    const status = await getRequiredAssessmentStatus({
      applicationId: input.applicationId,
      stageId: input.fromStage.id,
    });
    return status.hasRequiredTasks;
  }

  const taskParams = new URLSearchParams({
    "filter[job_stage_id][_eq]": String(input.fromStage.id),
    fields: "id,task_type,is_required,sort_order",
    limit: "-1",
  });
  const taskRows = await directusList("vs_job_pipeline_assessment_tasks", taskParams);
  return taskRows.some((row) => isRequiredFlag(row["is_required"]));
}

export type AssessmentGateResult =
  | { error: string; statusCode: 409 | 422 | 503; code: string }
  | null;

export async function checkAssessmentGate(input: {
  applicationId: number;
  fromStage: JobPipelineStage;
  isUniversalExit: boolean;
  hasConfiguredTransition: boolean;
  assessmentOutcome: unknown;
}): Promise<AssessmentGateResult> {
  if (input.isUniversalExit) return null;

  let status: RequiredAssessmentStatus;
  try {
    status = await getRequiredAssessmentStatus({
      applicationId: input.applicationId,
      stageId: input.fromStage.id,
    });
  } catch (error) {
    console.error("[assessment-review] gate lookup failed:", error);
    return {
      error: "Assessment progress could not be verified. Please try again.",
      statusCode: 503,
      code: "ASSESSMENT_CHECK_FAILED",
    };
  }

  if (!status.hasRequiredTasks) return null;

  if (!isValidAssessmentOutcome(input.assessmentOutcome)) {
    if (status.requiredPending) {
      return {
        error:
          "Required assessment tasks are not complete. The candidate cannot advance until the assessment is submitted.",
        statusCode: 422,
        code: "ASSESSMENT_REQUIRED_PENDING",
      };
    }
    return {
      error:
        "An assessment decision (Pass or Fail) is required to move this candidate out of the assessment stage.",
      statusCode: 409,
      code: "ASSESSMENT_OUTCOME_REQUIRED",
    };
  }

  // Validate against the shared attempt state machine first so missing
  // submissions and illegal overwrites (e.g. FAILED -> PASS) fail with 409.
  const resolution = resolveMoveOutcomeStatus(status.latestStatus, input.assessmentOutcome);
  if (!resolution.ok) {
    return {
      error: resolution.error,
      statusCode: resolution.statusCode,
      code: resolution.code,
    };
  }

  if (status.requiredPending && input.assessmentOutcome === "PASS") {
    return {
      error:
        "Required assessment tasks are not complete. The candidate cannot advance until the assessment is submitted.",
      statusCode: 422,
      code: "ASSESSMENT_REQUIRED_PENDING",
    };
  }

  return null;
}

export type RecordMoveOutcomeError = {
  error: string;
  statusCode: 409 | 422 | 502;
  code: string;
};

/**
 * Records the move-time outcome on the latest submitted attempt for
 * (application_id, job_stage_id) via `resolveMoveOutcomeStatus` /
 * `applyAttemptAction`. Never invents synthetic unsubmitted attempt rows and
 * never overwrites conflicting terminal decisions.
 */
export async function recordAssessmentMoveOutcome(input: {
  applicationId: number;
  jobStageId: number;
  outcome: AssessmentOutcome;
  reviewedBy: number | null;
}): Promise<RecordMoveOutcomeError | null> {
  const reviewedAt = nowPH();
  try {
    const attemptParams = new URLSearchParams({
      "filter[application_id][_eq]": String(input.applicationId),
      "filter[job_stage_id][_eq]": String(input.jobStageId),
      fields: "id,attempt_number,status,submitted_at",
      "sort[]": "-attempt_number",
      limit: "1",
    });
    const attemptRows = await directusList("vs_application_assessment_attempts", attemptParams);
    const latest = attemptRows[0];
    const latestId = latest?.["id"];
    const latestStatus =
      typeof latest?.["status"] === "string" ? (latest["status"] as string) : null;

    if (latestId === undefined || latestId === null) {
      return {
        error:
          "No assessment submission is on file for this candidate. Use Reject to remove an unsubmitted candidate from the pipeline.",
        statusCode: 409,
        code: "ASSESSMENT_NO_SUBMISSION",
      };
    }

    const resolution = resolveMoveOutcomeStatus(latestStatus, input.outcome);
    if (!resolution.ok) {
      return {
        error: resolution.error,
        statusCode: resolution.statusCode,
        code: resolution.code,
      };
    }

    // Idempotent repeat (e.g. already PASSED + PASS move): preserve original audit timestamps.
    if (resolution.alreadyApplied) {
      return null;
    }

    const saved = await directusPatch("vs_application_assessment_attempts", Number(latestId), {
      status: resolution.nextStatus,
      reviewed_at: reviewedAt,
      reviewed_by: input.reviewedBy,
    });
    if (!saved) {
      return {
        error: "The assessment decision could not be saved. Please try again.",
        statusCode: 502,
        code: "ASSESSMENT_SAVE_FAILED",
      };
    }
    return null;
  } catch (error) {
    console.error("[assessment-review] outcome record failed:", error);
    return {
      error: "The assessment decision could not be saved. Please try again.",
      statusCode: 502,
      code: "ASSESSMENT_SAVE_FAILED",
    };
  }
}
