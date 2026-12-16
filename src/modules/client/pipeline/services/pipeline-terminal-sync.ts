// src/modules/client/pipeline/services/pipeline-terminal-sync.ts

import { DIRECTUS_BASE, getHeaders } from "./pipeline-directus";

export type TerminalStageType = "HIRED" | "REJECTED" | "WITHDRAWN";

export interface SyncInterviewsOnTerminalStageParams {
  applicationId: number;
  terminalType: TerminalStageType;
  changedByUserId?: number | null;
  nowPH: string;
}

/**
 * Automatically synchronize interview schedules when a candidate reaches a terminal stage (HIRED, REJECTED, WITHDRAWN).
 * - Concluded/past active interviews: marks candidate attendance and completes/closes the session to prevent false pending alerts.
 * - Future upcoming interviews: cancels single-candidate sessions (or removes candidate from active queues).
 */
export async function syncInterviewsOnTerminalStage({
  applicationId,
  terminalType,
  changedByUserId,
  nowPH,
}: SyncInterviewsOnTerminalStageParams): Promise<void> {
  try {
    // 1. Fetch all interview application junction records for this candidate
    const junctionRes = await fetch(
      `${DIRECTUS_BASE}/items/vs_interview_application?filter[application_id][_eq]=${applicationId}&fields=interview_application_id,interview_id,attendance_status,candidate_notes&limit=-1`,
      { headers: getHeaders(), cache: "no-store" }
    );

    if (!junctionRes.ok) {
      console.error(
        `[job-pipeline.service] syncInterviewsOnTerminalStage: Failed to fetch interview applications for app ${applicationId} (${junctionRes.status})`
      );
      return;
    }

    const junctionRows = (await junctionRes.json()).data as Array<{
      interview_application_id: number;
      interview_id: number;
      attendance_status: string;
      candidate_notes?: string | null;
    }>;

    if (!Array.isArray(junctionRows) || junctionRows.length === 0) {
      return;
    }

    const ACTIVE_STATUSES = new Set(["SCHEDULED", "CONFIRMED", "RESCHEDULED"]);
    const nowMs = Date.now();

    const futureCancelReasons: Record<TerminalStageType, string> = {
      HIRED: "Candidate hired",
      REJECTED: "Candidate application rejected",
      WITHDRAWN: "Candidate withdrew application",
    };

    const futureSingleNotes: Record<TerminalStageType, string> = {
      HIRED: "Cancelled — candidate hired.",
      REJECTED: "Cancelled — candidate rejected.",
      WITHDRAWN: "Cancelled — candidate withdrew.",
    };

    const futureGroupNotes: Record<TerminalStageType, string> = {
      HIRED: "Cancelled for this candidate — candidate hired.",
      REJECTED: "Cancelled for this candidate — candidate rejected.",
      WITHDRAWN: "Cancelled for this candidate — candidate withdrew.",
    };

    for (const j of junctionRows) {
      if (!j.interview_id) continue;

      // 2. Fetch parent interview details
      const parentRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_interview/${j.interview_id}?fields=interview_id,interview_status,scheduled_at,duration_minutes`,
        { headers: getHeaders(), cache: "no-store" }
      );
      if (!parentRes.ok) continue;
      const parentIv = (await parentRes.json()).data;
      if (!parentIv) continue;

      const parentStatus = String(parentIv.interview_status || "").toUpperCase();
      const isParentActive = ACTIVE_STATUSES.has(parentStatus);
      const isCandidatePending = String(j.attendance_status || "").toUpperCase() === "PENDING";

      // If interview is already completed/cancelled and candidate attendance is not pending, skip
      if (!isParentActive && !isCandidatePending) {
        continue;
      }

      // Check whether scheduled time has passed or is in the future
      let isPast = true;
      if (parentIv.scheduled_at) {
        const d = new Date(String(parentIv.scheduled_at).replace(" ", "T"));
        if (!isNaN(d.getTime())) {
          isPast = d.getTime() <= nowMs;
        }
      }

      if (isPast) {
        // --- PAST INTERVIEW ---
        if (terminalType === "WITHDRAWN") {
          // Candidate withdrew: update junction note
          await fetch(`${DIRECTUS_BASE}/items/vs_interview_application/${j.interview_application_id}`, {
            method: "PATCH",
            headers: getHeaders(),
            body: JSON.stringify({
              candidate_notes: j.candidate_notes || "Candidate withdrew application.",
            }),
          }).catch((err) =>
            console.error("[job-pipeline.service] Failed to update interview application notes:", err)
          );

          if (isParentActive) {
            // Check if single or multi-candidate
            const allRes = await fetch(
              `${DIRECTUS_BASE}/items/vs_interview_application?filter[interview_id][_eq]=${j.interview_id}&fields=interview_application_id,attendance_status&limit=-1`,
              { headers: getHeaders(), cache: "no-store" }
            );
            const allCandidates = allRes.ok ? ((await allRes.json()).data ?? []) : [];
            const otherCandidates = allCandidates.filter(
              (c: { interview_application_id: number }) => c.interview_application_id !== j.interview_application_id
            );

            if (otherCandidates.length === 0) {
              // Single candidate: cancel the past unresolved session
              await fetch(`${DIRECTUS_BASE}/items/vs_interview/${j.interview_id}`, {
                method: "PATCH",
                headers: getHeaders(),
                body: JSON.stringify({
                  interview_status: "CANCELLED",
                  cancel_reason: "Candidate withdrew application",
                  updated_by_user_id: changedByUserId ?? undefined,
                  updated_at: nowPH,
                }),
              }).catch((err) =>
                console.error("[job-pipeline.service] Failed to cancel withdrawn interview session:", err)
              );
            } else {
              // Multi-candidate: if all others are non-pending, mark completed
              const othersResolved = otherCandidates.every(
                (c: { attendance_status: string }) => String(c.attendance_status || "").toUpperCase() !== "PENDING"
              );
              if (othersResolved) {
                await fetch(`${DIRECTUS_BASE}/items/vs_interview/${j.interview_id}`, {
                  method: "PATCH",
                  headers: getHeaders(),
                  body: JSON.stringify({
                    interview_status: "COMPLETED",
                    updated_by_user_id: changedByUserId ?? undefined,
                    updated_at: nowPH,
                  }),
                }).catch((err) =>
                  console.error("[job-pipeline.service] Failed to complete past multi-candidate session:", err)
                );
              }
            }
          }
        } else {
          // HIRED or REJECTED: Candidate sat the past interview (decision made based on or after interview)
          const pastNote =
            terminalType === "HIRED"
              ? "Attended — candidate hired."
              : "Attended — interview concluded before application rejection.";

          if (isCandidatePending) {
            await fetch(`${DIRECTUS_BASE}/items/vs_interview_application/${j.interview_application_id}`, {
              method: "PATCH",
              headers: getHeaders(),
              body: JSON.stringify({
                attendance_status: "ATTENDED",
                candidate_notes: j.candidate_notes || pastNote,
              }),
            }).catch((err) =>
              console.error("[job-pipeline.service] Failed to update interview application attendance:", err)
            );
          }

          if (isParentActive) {
            const allRes = await fetch(
              `${DIRECTUS_BASE}/items/vs_interview_application?filter[interview_id][_eq]=${j.interview_id}&fields=interview_application_id,attendance_status&limit=-1`,
              { headers: getHeaders(), cache: "no-store" }
            );
            if (allRes.ok) {
              const allCandidates = (await allRes.json()).data ?? [];
              const allResolved = allCandidates.every(
                (c: { interview_application_id: number; attendance_status: string }) =>
                  c.interview_application_id === j.interview_application_id ||
                  String(c.attendance_status || "").toUpperCase() !== "PENDING"
              );
              if (allResolved) {
                await fetch(`${DIRECTUS_BASE}/items/vs_interview/${j.interview_id}`, {
                  method: "PATCH",
                  headers: getHeaders(),
                  body: JSON.stringify({
                    interview_status: "COMPLETED",
                    updated_by_user_id: changedByUserId ?? undefined,
                    updated_at: nowPH,
                  }),
                }).catch((err) =>
                  console.error("[job-pipeline.service] Failed to complete past interview session:", err)
                );
              }
            }
          }
        }
      } else {
        // --- FUTURE / UPCOMING INTERVIEW ---
        // Candidate reached a terminal stage, so upcoming interview should be cancelled
        const allRes = await fetch(
          `${DIRECTUS_BASE}/items/vs_interview_application?filter[interview_id][_eq]=${j.interview_id}&fields=interview_application_id&limit=-1`,
          { headers: getHeaders(), cache: "no-store" }
        );
        const allCandidates = allRes.ok ? ((await allRes.json()).data ?? []) : [];
        const hasOtherCandidates = allCandidates.some(
          (c: { interview_application_id: number }) => c.interview_application_id !== j.interview_application_id
        );

        if (!hasOtherCandidates && isParentActive) {
          // Single-candidate session: Cancel the entire interview
          await fetch(`${DIRECTUS_BASE}/items/vs_interview/${j.interview_id}`, {
            method: "PATCH",
            headers: getHeaders(),
            body: JSON.stringify({
              interview_status: "CANCELLED",
              cancel_reason: futureCancelReasons[terminalType],
              updated_by_user_id: changedByUserId ?? undefined,
              updated_at: nowPH,
            }),
          }).catch((err) =>
            console.error("[job-pipeline.service] Failed to cancel future interview session:", err)
          );

          await fetch(`${DIRECTUS_BASE}/items/vs_interview_application/${j.interview_application_id}`, {
            method: "PATCH",
            headers: getHeaders(),
            body: JSON.stringify({
              candidate_notes: futureSingleNotes[terminalType],
            }),
          }).catch((err) =>
            console.error("[job-pipeline.service] Failed to annotate cancelled junction record:", err)
          );
        } else {
          // Multi-candidate session: Do not cancel the session for others, annotate this candidate
          await fetch(`${DIRECTUS_BASE}/items/vs_interview_application/${j.interview_application_id}`, {
            method: "PATCH",
            headers: getHeaders(),
            body: JSON.stringify({
              candidate_notes: futureGroupNotes[terminalType],
            }),
          }).catch((err) =>
            console.error("[job-pipeline.service] Failed to annotate multi-candidate junction record:", err)
          );
        }
      }
    }
  } catch (err) {
    console.error("[job-pipeline.service] syncInterviewsOnTerminalStage unexpected error:", err);
  }
}

/**
 * Backward-compatible helper for hiring specifically.
 */
export async function syncInterviewsOnCandidateHire(
  params: Omit<SyncInterviewsOnTerminalStageParams, "terminalType">
): Promise<void> {
  return syncInterviewsOnTerminalStage({ ...params, terminalType: "HIRED" });
}
