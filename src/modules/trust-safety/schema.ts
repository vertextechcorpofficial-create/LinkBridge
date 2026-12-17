export const collections = {
  case: "vs_moderation_case",
  report: "vs_moderation_report",
  followup: "vs_moderation_followup",
  snapshot: "vs_moderation_snapshot",
  evidence: "vs_moderation_evidence",
  action: "vs_moderation_action",
  assignment: "vs_moderation_assignment",
  edit_request: "vs_moderation_edit_request",
  content_revision: "vs_moderation_content_revision",
  appeal: "vs_moderation_appeal",
  restriction: "vs_moderation_restriction",
  operation: "vs_moderation_operation",
  operation_step: "vs_moderation_operation_step",
  reservation: "vs_moderation_reservation",
  outbox: "vs_moderation_outbox",
  notice: "vs_moderation_notice",
  access_log: "vs_moderation_access_log",
  rate_slot: "vs_moderation_rate_slot",
  job_revision: "vs_job_revision",
  job_revision_question: "vs_job_revision_question",
  application_job_revision: "vs_application_job_revision",
  job_safety_screening: "vs_job_safety_screening",
  job_publication: "vs_job_publication",
} as const;
export interface Tables {
  case: {
    id: number;
    created_at: string;
    target_type: string;
    target_id: number;
    profile_type: string | null;
    active_key: string | null;
    title: string;
    subject_id: number | null;
    company_id: number | null;
    source: string;
    status: string;
    severity: number;
    calculated_severity: number;
    severity_note: string | null;
    severity_review: boolean | 0 | 1;
    reporter_count: number;
    reason_code: string | null;
    assignee_id: number | null;
    claim_until: string | null;
    version: number;
    resolved_at: string | null;
    updated_at: string;
    legacy_key: string | null;
    opening_key: string;
    hold_retention: boolean | 0 | 1;
    reason_codes: string | null;
  };
  report: {
    id: number;
    created_at: string;
    case_id: number;
    reporter_id: number;
    reason_code: string;
    reason_label: string;
    severity: number;
    details: string | null;
    reporter_case_key: string | null;
    legacy_key: string | null;
    request_key: string;
    expired_at: string | null;
    ready: boolean | 0 | 1;
  };
  followup: {
    id: number;
    created_at: string;
    report_id: number;
    reporter_id: number;
    details: string | null;
    request_key: string;
    expired_at: string | null;
    ready: boolean | 0 | 1;
  };
  snapshot: {
    id: number;
    created_at: string;
    case_id: number;
    report_id: number | null;
    payload: Record<string, unknown> | null;
    capture_type: string;
    source_key: string;
    expired_at: string | null;
  };
  evidence: {
    id: number;
    created_at: string;
    owner_id: number;
    file_id: string;
    binding_key: string | null;
    report_id: number | null;
    followup_id: number | null;
    appeal_id: number | null;
    expired_at: string | null;
    case_id: number | null;
  };
  action: {
    id: number;
    created_at: string;
    case_id: number;
    operation_id: number;
    actor_id: number;
    kind: string;
    reason_code: string;
    remarks: string;
    explanation: string | null;
    previous_state: Record<string, unknown>;
    resulting_state: Record<string, unknown>;
    subject_id: number | null;
    reverses_id: number | null;
    previous_action_id: number | null;
  };
  assignment: {
    id: number;
    created_at: string;
    case_id: number;
    operation_id: number;
    actor_id: number;
    assignee_id: number | null;
    kind: string;
  };
  edit_request: {
    id: number;
    created_at: string;
    case_id: number;
    operation_id: number;
    owner_id: number;
    instruction: string;
    status: string;
    due_at: string;
    reminded_at: string | null;
    submitted_at: string | null;
  };
  content_revision: {
    id: number;
    created_at: string;
    case_id: number;
    edit_id: number | null;
    target_type: string;
    target_id: number;
    author_id: number;
    content: Record<string, unknown>;
    content_hash: string;
    state: string;
    submission_key: string;
  };
  appeal: {
    id: number;
    created_at: string;
    action_id: number;
    applicant_id: number;
    statement: string;
    status: string;
    reviewer_id: number | null;
    decision: string | null;
    resolved_at: string | null;
    request_key: string;
    ready: boolean | 0 | 1;
  };
  restriction: {
    id: number;
    created_at: string;
    case_id: number;
    operation_id: number;
    target_type: string;
    target_id: number;
    kind: string;
    previous_state: Record<string, unknown> | null;
    active: boolean | 0 | 1;
    lifted_by: number | null;
    lifted_at: string | null;
  };
  operation: {
    id: number;
    created_at: string;
    idempotency_key: string;
    operation_type: string;
    actor_id: number;
    case_id: number | null;
    target_type: string;
    target_id: number;
    expected_version: number;
    payload_hash: string;
    before_state: Record<string, unknown> | null;
    desired_state: Record<string, unknown> | null;
    current_step: string;
    status: string;
    attempt_count: number;
    next_attempt_at: string | null;
    last_error: string | null;
    updated_at: string;
    completed_at: string | null;
    lock_key: string | null;
  };
  operation_step: {
    id: number;
    created_at: string;
    operation_id: number;
    step: string;
    result: Record<string, unknown> | null;
  };
  reservation: {
    id: number;
    created_at: string;
    target_key: string;
    owner_key: string;
    expires_at: string;
    heartbeat_at: string;
  };
  outbox: {
    id: number;
    created_at: string;
    delivery_key: string;
    recipient_id: number;
    kind: string;
    operation_id: number | null;
    case_id: number | null;
    payload: Record<string, unknown>;
    status: string;
    attempts: number;
    next_attempt_at: string | null;
    delivered_at: string | null;
  };
  notice: {
    id: number;
    created_at: string;
    delivery_key: string;
    recipient_id: number;
    kind: string;
    operation_id: number | null;
    title: string;
    message: string;
    url: string | null;
    is_read: boolean | 0 | 1;
    read_at: string | null;
  };
  access_log: {
    id: number;
    created_at: string;
    actor_id: number;
    kind: string;
    case_id: number | null;
    evidence_id: number | null;
    reason: string | null;
  };
  rate_slot: {
    id: number;
    created_at: string;
    slot_key: string;
    expires_at: string;
  };
  job_revision: {
    id: number;
    created_at: string;
    job_id: number;
    revision_no: number;
    author_id: number;
    previous_id: number | null;
    state: string;
    content: Record<string, unknown>;
    content_hash: string;
    published_key: string | null;
    submission_key: string;
    reconstructed: boolean | 0 | 1;
  };
  job_revision_question: {
    id: number;
    created_at: string;
    revision_id: number;
    question_id: number;
    question_text: string;
    ordinal: number;
  };
  application_job_revision: {
    id: number;
    created_at: string;
    application_id: number;
    submitted_answers: { question_id: number; answer_text: string }[] | null;
    revision_id: number;
    submission_key: string;
    reconstructed: boolean | 0 | 1;
  };
  job_safety_screening: {
    id: number;
    created_at: string;
    revision_id: number;
    content_hash: string;
    model: string;
    policy: string;
    rules: Record<string, unknown>;
    score: number | null;
    result: string;
    mode: string;
    elapsed_ms: number;
    attempt: number;
    error_code: string | null;
    retry_at: string | null;
    outcome: string | null;
    attempt_key: string;
  };
  job_publication: {
    id: number;
    created_at: string;
    job_id: number;
    revision_id: number;
    pending_id: number | null;
    updated_at: string;
  };
}
export type Table = keyof Tables;
