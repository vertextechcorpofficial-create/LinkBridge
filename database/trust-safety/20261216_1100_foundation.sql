-- MySQL 8, fresh schema only. Run preflight first. Rollback is separate.
CREATE TABLE vs_moderation_case (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  target_type VARCHAR(64) NOT NULL,
  target_id INT NOT NULL,
  profile_type VARCHAR(64) NULL,
  active_key VARCHAR(191) NULL,
  title VARCHAR(500) NOT NULL,
  subject_id INT NULL,
  company_id INT NULL,
  source VARCHAR(64) NOT NULL,
  status VARCHAR(64) NOT NULL,
  severity INT NOT NULL,
  calculated_severity INT NOT NULL,
  severity_note VARCHAR(500) NULL,
  severity_review TINYINT(1) NOT NULL DEFAULT 0,
  reporter_count INT NOT NULL,
  reason_code VARCHAR(64) NULL,
  assignee_id INT NULL,
  claim_until DATETIME NULL,
  version INT NOT NULL,
  resolved_at DATETIME NULL,
  updated_at DATETIME NOT NULL,
  legacy_key VARCHAR(191) NULL,
  opening_key VARCHAR(191) NOT NULL,
  hold_retention TINYINT(1) NOT NULL DEFAULT 0,
  reason_codes VARCHAR(500) NULL,
  UNIQUE KEY uq_case_active_key (active_key),
  UNIQUE KEY uq_case_legacy_key (legacy_key),
  UNIQUE KEY uq_case_opening_key (opening_key),
  KEY idx_case_1 (status,severity,reporter_count,created_at),
  KEY idx_case_2 (target_type,target_id),
  KEY idx_case_3 (resolved_at),
  KEY idx_case_4 (subject_id),
  KEY idx_case_5 (company_id),
  KEY idx_case_6 (assignee_id,claim_until),
  KEY idx_case_7 (source),
  KEY idx_case_8 (reason_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_report (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  case_id INT NOT NULL,
  reporter_id INT NOT NULL,
  reason_code VARCHAR(64) NOT NULL,
  reason_label VARCHAR(500) NOT NULL,
  severity INT NOT NULL,
  details LONGTEXT NULL,
  reporter_case_key VARCHAR(191) NULL,
  legacy_key VARCHAR(191) NULL,
  request_key VARCHAR(191) NOT NULL,
  expired_at DATETIME NULL,
  ready TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_report_reporter_case_key (reporter_case_key),
  UNIQUE KEY uq_report_legacy_key (legacy_key),
  UNIQUE KEY uq_report_request_key (request_key),
  KEY idx_report_1 (reporter_id,created_at),
  KEY idx_report_2 (case_id,reporter_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_followup (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  report_id INT NOT NULL,
  reporter_id INT NOT NULL,
  details LONGTEXT NULL,
  request_key VARCHAR(191) NOT NULL,
  expired_at DATETIME NULL,
  ready TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_followup_request_key (request_key),
  KEY idx_followup_1 (report_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_snapshot (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  case_id INT NOT NULL,
  report_id INT NULL,
  payload JSON NULL,
  capture_type VARCHAR(64) NOT NULL,
  source_key VARCHAR(191) NOT NULL,
  expired_at DATETIME NULL,
  UNIQUE KEY uq_snapshot_source_key (source_key),
  KEY idx_snapshot_1 (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_evidence (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  owner_id INT NOT NULL,
  file_id VARCHAR(191) NOT NULL,
  binding_key VARCHAR(191) NULL,
  report_id INT NULL,
  followup_id INT NULL,
  appeal_id INT NULL,
  expired_at DATETIME NULL,
  case_id INT NULL,
  UNIQUE KEY uq_evidence_file_id (file_id),
  KEY idx_evidence_1 (owner_id),
  KEY idx_evidence_2 (binding_key),
  KEY idx_evidence_3 (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_action (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  case_id INT NOT NULL,
  operation_id INT NOT NULL,
  actor_id INT NOT NULL,
  kind VARCHAR(64) NOT NULL,
  reason_code VARCHAR(64) NOT NULL,
  remarks LONGTEXT NOT NULL,
  explanation LONGTEXT NULL,
  previous_state JSON NOT NULL,
  resulting_state JSON NOT NULL,
  subject_id INT NULL,
  reverses_id INT NULL,
  previous_action_id INT NULL,
  UNIQUE KEY uq_action_operation_id (operation_id),
  KEY idx_action_1 (actor_id),
  KEY idx_action_2 (case_id,kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_assignment (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  case_id INT NOT NULL,
  operation_id INT NOT NULL,
  actor_id INT NOT NULL,
  assignee_id INT NULL,
  kind VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_assignment_operation_id (operation_id),
  KEY idx_assignment_1 (assignee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_edit_request (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  case_id INT NOT NULL,
  operation_id INT NOT NULL,
  owner_id INT NOT NULL,
  instruction LONGTEXT NOT NULL,
  status VARCHAR(64) NOT NULL,
  due_at DATETIME NOT NULL,
  reminded_at DATETIME NULL,
  submitted_at DATETIME NULL,
  UNIQUE KEY uq_edit_request_operation_id (operation_id),
  KEY idx_edit_request_1 (owner_id,status),
  KEY idx_edit_request_2 (status,due_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_content_revision (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  case_id INT NOT NULL,
  edit_id INT NULL,
  target_type VARCHAR(64) NOT NULL,
  target_id INT NOT NULL,
  author_id INT NOT NULL,
  content JSON NOT NULL,
  content_hash VARCHAR(191) NOT NULL,
  state VARCHAR(64) NOT NULL,
  submission_key VARCHAR(191) NOT NULL,
  UNIQUE KEY uq_content_revision_submission_key (submission_key),
  KEY idx_content_revision_1 (target_type,target_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_appeal (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  action_id INT NOT NULL,
  applicant_id INT NOT NULL,
  statement LONGTEXT NOT NULL,
  status VARCHAR(64) NOT NULL,
  reviewer_id INT NULL,
  decision LONGTEXT NULL,
  resolved_at DATETIME NULL,
  request_key VARCHAR(191) NOT NULL,
  ready TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_appeal_action_id (action_id),
  UNIQUE KEY uq_appeal_request_key (request_key),
  KEY idx_appeal_1 (status),
  KEY idx_appeal_2 (applicant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_restriction (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  case_id INT NOT NULL,
  operation_id INT NOT NULL,
  target_type VARCHAR(64) NOT NULL,
  target_id INT NOT NULL,
  kind VARCHAR(64) NOT NULL,
  previous_state JSON NULL,
  active TINYINT(1) NOT NULL DEFAULT 0,
  lifted_by INT NULL,
  lifted_at DATETIME NULL,
  UNIQUE KEY uq_restriction_operation_id_target_type_target_id (operation_id,target_type,target_id),
  KEY idx_restriction_1 (target_type,target_id,active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_operation (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  idempotency_key VARCHAR(191) NOT NULL,
  operation_type VARCHAR(64) NOT NULL,
  actor_id INT NOT NULL,
  case_id INT NULL,
  target_type VARCHAR(64) NOT NULL,
  target_id INT NOT NULL,
  expected_version INT NOT NULL,
  payload_hash VARCHAR(191) NOT NULL,
  before_state JSON NULL,
  desired_state JSON NULL,
  current_step VARCHAR(64) NOT NULL,
  status VARCHAR(64) NOT NULL,
  attempt_count INT NOT NULL,
  next_attempt_at DATETIME NULL,
  last_error VARCHAR(500) NULL,
  updated_at DATETIME NOT NULL,
  completed_at DATETIME NULL,
  lock_key VARCHAR(191) NULL,
  UNIQUE KEY uq_operation_idempotency_key (idempotency_key),
  UNIQUE KEY uq_operation_lock_key (lock_key),
  KEY idx_operation_1 (status,next_attempt_at),
  KEY idx_operation_2 (case_id,status),
  KEY idx_operation_3 (actor_id),
  KEY idx_operation_4 (target_type,target_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_operation_step (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  operation_id INT NOT NULL,
  step VARCHAR(64) NOT NULL,
  result JSON NULL,
  UNIQUE KEY uq_operation_step_operation_id_step (operation_id,step)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_reservation (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  target_key VARCHAR(191) NOT NULL,
  owner_key VARCHAR(191) NOT NULL,
  expires_at DATETIME NOT NULL,
  heartbeat_at DATETIME NOT NULL,
  UNIQUE KEY uq_reservation_target_key (target_key),
  KEY idx_reservation_1 (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_outbox (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  delivery_key VARCHAR(191) NOT NULL,
  recipient_id INT NOT NULL,
  kind VARCHAR(64) NOT NULL,
  operation_id INT NULL,
  case_id INT NULL,
  payload JSON NOT NULL,
  status VARCHAR(64) NOT NULL,
  attempts INT NOT NULL,
  next_attempt_at DATETIME NULL,
  delivered_at DATETIME NULL,
  UNIQUE KEY uq_outbox_delivery_key (delivery_key),
  KEY idx_outbox_1 (status,next_attempt_at),
  KEY idx_outbox_2 (recipient_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_notice (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  delivery_key VARCHAR(191) NOT NULL,
  recipient_id INT NOT NULL,
  kind VARCHAR(64) NOT NULL,
  operation_id INT NULL,
  title VARCHAR(500) NOT NULL,
  message LONGTEXT NOT NULL,
  url VARCHAR(500) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  read_at DATETIME NULL,
  UNIQUE KEY uq_notice_delivery_key (delivery_key),
  KEY idx_notice_1 (recipient_id,is_read,created_at),
  KEY idx_notice_2 (operation_id,kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_access_log (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  actor_id INT NOT NULL,
  kind VARCHAR(64) NOT NULL,
  case_id INT NULL,
  evidence_id INT NULL,
  reason VARCHAR(500) NULL,
  KEY idx_access_log_1 (actor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_moderation_rate_slot (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  slot_key VARCHAR(191) NOT NULL,
  expires_at DATETIME NOT NULL,
  UNIQUE KEY uq_rate_slot_slot_key (slot_key),
  KEY idx_rate_slot_1 (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_job_revision (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  job_id INT NOT NULL,
  revision_no INT NOT NULL,
  author_id INT NOT NULL,
  previous_id INT NULL,
  state VARCHAR(64) NOT NULL,
  content JSON NOT NULL,
  content_hash VARCHAR(191) NOT NULL,
  published_key VARCHAR(191) NULL,
  submission_key VARCHAR(191) NOT NULL,
  reconstructed TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_job_revision_job_id_revision_no (job_id,revision_no),
  UNIQUE KEY uq_job_revision_published_key (published_key),
  UNIQUE KEY uq_job_revision_submission_key (submission_key),
  KEY idx_job_revision_1 (job_id,state),
  KEY idx_job_revision_2 (content_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_job_revision_question (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  revision_id INT NOT NULL,
  question_id INT NOT NULL,
  question_text LONGTEXT NOT NULL,
  ordinal INT NOT NULL,
  UNIQUE KEY uq_job_revision_question_revision_id_ordinal (revision_id,ordinal)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_application_job_revision (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  application_id INT NOT NULL,
  revision_id INT NOT NULL,
  submission_key VARCHAR(191) NOT NULL,
  reconstructed TINYINT(1) NOT NULL DEFAULT 0,
  submitted_answers JSON NULL,
  UNIQUE KEY uq_application_job_revision_submission_key (submission_key),
  KEY idx_application_job_revision_1 (application_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_job_safety_screening (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  revision_id INT NOT NULL,
  content_hash VARCHAR(191) NOT NULL,
  model VARCHAR(500) NOT NULL,
  policy VARCHAR(64) NOT NULL,
  rules JSON NOT NULL,
  score INT NULL,
  result VARCHAR(64) NOT NULL,
  mode VARCHAR(64) NOT NULL,
  elapsed_ms INT NOT NULL,
  attempt INT NOT NULL,
  error_code VARCHAR(64) NULL,
  retry_at DATETIME NULL,
  outcome VARCHAR(64) NULL,
  attempt_key VARCHAR(191) NOT NULL,
  UNIQUE KEY uq_job_safety_screening_attempt_key (attempt_key),
  KEY idx_job_safety_screening_1 (content_hash,policy),
  KEY idx_job_safety_screening_2 (retry_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vs_job_publication (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at DATETIME NOT NULL,
  job_id INT NOT NULL,
  revision_id INT NOT NULL,
  pending_id INT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_job_publication_job_id (job_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE vs_moderation_report ADD CONSTRAINT fk_ts_report_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_followup ADD CONSTRAINT fk_ts_followup_report_id FOREIGN KEY (report_id) REFERENCES vs_moderation_report(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_snapshot ADD CONSTRAINT fk_ts_snapshot_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_snapshot ADD CONSTRAINT fk_ts_snapshot_report_id FOREIGN KEY (report_id) REFERENCES vs_moderation_report(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_evidence ADD CONSTRAINT fk_ts_evidence_report_id FOREIGN KEY (report_id) REFERENCES vs_moderation_report(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_evidence ADD CONSTRAINT fk_ts_evidence_followup_id FOREIGN KEY (followup_id) REFERENCES vs_moderation_followup(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_evidence ADD CONSTRAINT fk_ts_evidence_appeal_id FOREIGN KEY (appeal_id) REFERENCES vs_moderation_appeal(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_evidence ADD CONSTRAINT fk_ts_evidence_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_action ADD CONSTRAINT fk_ts_action_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_action ADD CONSTRAINT fk_ts_action_operation_id FOREIGN KEY (operation_id) REFERENCES vs_moderation_operation(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_assignment ADD CONSTRAINT fk_ts_assignment_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_assignment ADD CONSTRAINT fk_ts_assignment_operation_id FOREIGN KEY (operation_id) REFERENCES vs_moderation_operation(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_edit_request ADD CONSTRAINT fk_ts_edit_request_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_edit_request ADD CONSTRAINT fk_ts_edit_request_operation_id FOREIGN KEY (operation_id) REFERENCES vs_moderation_operation(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_content_revision ADD CONSTRAINT fk_ts_content_revision_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_content_revision ADD CONSTRAINT fk_ts_content_revision_edit_id FOREIGN KEY (edit_id) REFERENCES vs_moderation_edit_request(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_appeal ADD CONSTRAINT fk_ts_appeal_action_id FOREIGN KEY (action_id) REFERENCES vs_moderation_action(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_restriction ADD CONSTRAINT fk_ts_restriction_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_restriction ADD CONSTRAINT fk_ts_restriction_operation_id FOREIGN KEY (operation_id) REFERENCES vs_moderation_operation(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_operation ADD CONSTRAINT fk_ts_operation_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_operation_step ADD CONSTRAINT fk_ts_operation_step_operation_id FOREIGN KEY (operation_id) REFERENCES vs_moderation_operation(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_outbox ADD CONSTRAINT fk_ts_outbox_operation_id FOREIGN KEY (operation_id) REFERENCES vs_moderation_operation(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_outbox ADD CONSTRAINT fk_ts_outbox_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_notice ADD CONSTRAINT fk_ts_notice_operation_id FOREIGN KEY (operation_id) REFERENCES vs_moderation_operation(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_access_log ADD CONSTRAINT fk_ts_access_log_case_id FOREIGN KEY (case_id) REFERENCES vs_moderation_case(id) ON DELETE RESTRICT;
ALTER TABLE vs_moderation_access_log ADD CONSTRAINT fk_ts_access_log_evidence_id FOREIGN KEY (evidence_id) REFERENCES vs_moderation_evidence(id) ON DELETE RESTRICT;
ALTER TABLE vs_job_revision_question ADD CONSTRAINT fk_ts_job_revision_question_revision_id FOREIGN KEY (revision_id) REFERENCES vs_job_revision(id) ON DELETE RESTRICT;
ALTER TABLE vs_application_job_revision ADD CONSTRAINT fk_ts_application_job_revision_revision_id FOREIGN KEY (revision_id) REFERENCES vs_job_revision(id) ON DELETE RESTRICT;
ALTER TABLE vs_job_safety_screening ADD CONSTRAINT fk_ts_job_safety_screening_revision_id FOREIGN KEY (revision_id) REFERENCES vs_job_revision(id) ON DELETE RESTRICT;
ALTER TABLE vs_job_publication ADD CONSTRAINT fk_ts_job_publication_revision_id FOREIGN KEY (revision_id) REFERENCES vs_job_revision(id) ON DELETE RESTRICT;

SELECT table_name,engine FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('vs_moderation_case','vs_moderation_report','vs_moderation_followup','vs_moderation_snapshot','vs_moderation_evidence','vs_moderation_action','vs_moderation_assignment','vs_moderation_edit_request','vs_moderation_content_revision','vs_moderation_appeal','vs_moderation_restriction','vs_moderation_operation','vs_moderation_operation_step','vs_moderation_reservation','vs_moderation_outbox','vs_moderation_notice','vs_moderation_access_log','vs_moderation_rate_slot','vs_job_revision','vs_job_revision_question','vs_application_job_revision','vs_job_safety_screening','vs_job_publication');
SELECT table_name,index_name,non_unique,GROUP_CONCAT(column_name ORDER BY seq_in_index) AS columns_in_key FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name IN ('vs_moderation_case','vs_moderation_report','vs_moderation_followup','vs_moderation_snapshot','vs_moderation_evidence','vs_moderation_action','vs_moderation_assignment','vs_moderation_edit_request','vs_moderation_content_revision','vs_moderation_appeal','vs_moderation_restriction','vs_moderation_operation','vs_moderation_operation_step','vs_moderation_reservation','vs_moderation_outbox','vs_moderation_notice','vs_moderation_access_log','vs_moderation_rate_slot','vs_job_revision','vs_job_revision_question','vs_application_job_revision','vs_job_safety_screening','vs_job_publication') GROUP BY table_name,index_name,non_unique;

-- ROLLBACK: see rollback.sql after archiving all data.
