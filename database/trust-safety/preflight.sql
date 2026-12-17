SELECT VERSION(), DATABASE(), @@session.time_zone;
SELECT table_name, engine FROM information_schema.tables WHERE table_schema=DATABASE()
AND (table_name LIKE 'vs_moderation_%' OR table_name IN ('vs_job_posting','vs_user','vs_job_application','vs_company','vs_message_report','vs_company_review_report','vs_audit_trail','vs_job_revision','vs_job_publication','vs_job_revision_question','vs_application_job_revision','vs_job_safety_screening'));
SHOW GRANTS FOR CURRENT_USER();
