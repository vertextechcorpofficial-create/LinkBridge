import { activeKey, submissionKey, terminal, reasons, type Target } from "../policy";
import { all, count, digest, ensure, lookup, now, one, patch, scan } from "./repo";
import { baseline } from "./revisions";
import { enabled } from "./config";
export function legacyStatus(value: string) {
  return (
    { PENDING: "OPEN", UNDER_REVIEW: "UNDER_REVIEW", ACTIONED: "ACTION_TAKEN", DISMISSED: "DISMISSED" } as Record<
      string,
      string
    >
  )[value];
}
export async function migrate(write: boolean) {
  if (write && (enabled() || process.env.TRUST_SAFETY_MIGRATION !== "approved"))
    throw Error("Run migration only from an approved, disabled environment");
  let issues = 0;
  for (const name of ["vs_message_report", "vs_company_review_report"]) {
    const data = await scan(name, {}, "*", "report_id");
    const seen = new Set<string>();
    const totals: Record<string, number> = {};
    for (const r of data) {
      const t: Target = name.includes("review")
        ? "REVIEW"
        : r.report_scope === "CONVERSATION" || !r.message_id
          ? "CONVERSATION"
          : "MESSAGE";
      const target_id = Number(t === "REVIEW" ? r.review_id : t === "MESSAGE" ? r.message_id : r.conversation_id);
      const user = Number(r.reporter_user_id),
        legacy_key = name + ":" + r.report_id,
        status = legacyStatus(String(r.status));
      const reason = reasons(t).find((v) => v.value === r.reason_code);
      const active_key = terminal(status) ? null : activeKey(t, target_id, user);
      const unique = t === "MESSAGE" ? submissionKey(t, target_id, user, 0) : active_key;
      if (!user || !target_id || !status || !reason || (unique && seen.has(unique))) {
        console.warn("Review legacy reference", legacy_key);
        issues++;
        continue;
      }
      if (unique) seen.add(unique);
      totals[status] = (totals[status] || 0) + 1;
      if (!write) continue;
      const source =
        t === "REVIEW"
          ? await lookup("vs_company_review", { review_id: target_id }, "reviewer_user_id,company_id")
          : null;
      const created_at = String(r.created_at),
        updated_at = String(r.updated_at || created_at);
      const actor_id = Number(r.reviewed_by_user_id) || 0;
      const resolved_at = terminal(status) ? String(r.reviewed_at || updated_at) : null;
      const base = { status, active_key, resolved_at, updated_at };
      const c = await ensure(
        "case",
        { legacy_key },
        {
          ...base,
          created_at,
          opening_key: "legacy:" + user + ":" + legacy_key,
          target_type: t,
          target_id,
          title:
            (t === "REVIEW" ? "Company review" : t === "MESSAGE" ? "Message" : "Conversation") + " #" + target_id,
          subject_id: Number(source?.reviewer_user_id || r.reported_user_id) || null,
          company_id: Number(source?.company_id) || null,
          source: "USER",
          severity: reason.severity,
          calculated_severity: reason.severity,
          reason_code: reason.value,
          reason_codes: reason.value,
          version: 1,
          reporter_count: 1,
        },
      );
      if (c.status !== status && c.version === 1) await patch("case", c.id, base);
      const report = await ensure(
        "report",
        { legacy_key },
        {
          case_id: c.id,
          created_at,
          reason_code: reason.value,
          reason_label: reason.label,
          severity: reason.severity,
          details: r.report_details as string | null,
          reporter_id: user,
          request_key: legacy_key,
          reporter_case_key: submissionKey(t, target_id, user, c.id),
          ready: true,
        },
      );
      await ensure(
        "snapshot",
        { source_key: legacy_key },
        { case_id: c.id, report_id: report.id, capture_type: "UNAVAILABLE", created_at },
      );
      if (r.reviewed_at || terminal(status)) {
        const date = String(r.reviewed_at || updated_at);
        const op = await ensure(
          "operation",
          { idempotency_key: legacy_key + ":" + status },
          {
            created_at: date,
            completed_at: date,
            updated_at: date,
            operation_type: "IMPORT",
            actor_id,
            case_id: c.id,
            target_type: t,
            target_id,
            expected_version: 1,
            payload_hash: digest(r),
            current_step: "COMPLETED",
            status: "COMPLETED",
            attempt_count: 0,
          },
        );
        await ensure(
          "action",
          { operation_id: op.id },
          {
            created_at: date,
            actor_id,
            case_id: c.id,
            subject_id: c.subject_id,
            kind: "LEGACY_" + String(r.resolution_action || status),
            reason_code: reason.value,
            remarks: String(r.resolution_reason || "Imported decision"),
            previous_state: { status: "OPEN" },
            resulting_state: { status },
          },
        );
      }
    }
    console.log(name, totals);
    if (write) {
      for (const [status, total] of Object.entries(totals)) {
        const saved = await count("case", { legacy_key: { _starts_with: name + ":" }, status });
        if (saved !== total) {
          console.warn("Count mismatch", name, status, saved, total);
          issues++;
        }
      }
    }
  }
  if (issues) throw Error("Legacy discrepancies require review");
  if (!write) return;
  const jobs = await scan("vs_job_posting", {}, "job_id,created_by_user_id", "job_id");
  for (const j of jobs) await baseline(Number(j.job_id), Number(j.created_by_user_id));
  for (const a of await scan(
    "vs_job_application",
    { application_status: { _neq: "DRAFT" } },
    "job_id,application_id,draft_version",
    "application_id",
  )) {
    const head = await one("job_publication", { job_id: a.job_id });
    if (!head) {
      console.warn("Unmatched application", a.application_id);
      issues++;
      continue;
    }
    await ensure(
      "application_job_revision",
      { submission_key: a.application_id + ":" + Number(a.draft_version || 1) },
      {
        application_id: Number(a.application_id),
        revision_id: head.revision_id,
        reconstructed: true,
        submitted_answers: await scan<{ question_id: number; answer_text: string }>(
          "vs_job_application_answer",
          { application_id: a.application_id },
          "question_id,answer_text",
          "question_id",
        ),
      },
    );
  }
  if (issues) throw Error("Reconcile unmatched application references");
}
export async function reconcile() {
  const issues: string[] = [];
  for (const c of await all("case", {}, "id,active_key,opening_key,target_type,target_id,status")) {
    const expected = terminal(c.status)
      ? null
      : activeKey(c.target_type, c.target_id, Number(c.opening_key.split(":")[1]));
    if (expected !== c.active_key) issues.push("case:" + c.id);
  }
  for (const op of await all(
    "operation",
    { status: ["RECONCILIATION_REQUIRED", "PROCESSING", "VALIDATING", "REQUESTED", "RETRY_PENDING"] },
    "id,status",
  ))
    issues.push("operation:" + op.id + ":" + op.status);
  if (issues.length) console.warn("Trust & Safety reconciliation", now(), issues);
  return issues;
}
