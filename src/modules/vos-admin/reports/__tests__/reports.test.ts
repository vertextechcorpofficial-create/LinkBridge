import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildConversationContextWindow,
  defaultAdminResponseFor,
  slugifyTemplateKey,
  validateMessageReportPatch,
  validateResponseTemplateCreate,
  validateResponseTemplatePatch,
  validateReviewReportPatch,
} from "../services/reports.helpers";
import {
  defaultSeverityForReason,
  formatReportReference,
  generateReportReferenceNo,
  openReportKey,
  reportRefPrefixForContent,
  validateContentReportPatch,
  validateContentReportSubmission,
} from "../services/report-catalog";
import {
  classifyJobPolicyRisk,
  detectDeterministicJobRules,
  parsePolicyAiReply,
} from "../services/job-policy-rules";

const resolution = { status: "ACTIONED", resolution_reason: "  Reviewed the evidence.  " };

test("resolution requires a valid status, matching action and a reason up to 500 characters", () => {
  for (const validate of [validateMessageReportPatch, validateReviewReportPatch]) {
    for (const input of [
      null, { status: "PENDING" }, { status: "unknown" }, { status: "DISMISSED" },
      { status: "ACTIONED", resolution_reason: " " }, { ...resolution, resolution_reason: "x".repeat(501) },
      { ...resolution, resolution_action: "UNKNOWN" }, { ...resolution, reviewed_by_user_id: 4 },
    ]) assert.equal(validate(input).success, false);
    assert.equal(validate({ ...resolution, resolution_reason: "x".repeat(500) }).success, true);
    assert.equal(validate({ status: "UNDER_REVIEW" }).success, true);
    assert.equal(validate({ ...resolution, status: "DISMISSED" }).data?.resolution_reason, "Reviewed the evidence.");
  }
  assert.equal(validateMessageReportPatch({ ...resolution, status: "DISMISSED", resolution_action: "WARN_USER" }).success, false);
  assert.equal(validateReviewReportPatch({ status: "UNDER_REVIEW", resolution_action: "HIDE_REVIEW" }).success, false);
});

test("removal accepts an omitted target or a bounded list of distinct positive integers only", () => {
  const removal = { ...resolution, resolution_action: "REMOVE_MESSAGE" };
  for (const target_message_ids of [null, [], 1, [1,1], ["2"], [-1], [true], [0], [1.5], [Infinity], Array.from({ length: 201 }, (_, i) => i + 1)]) {
    assert.equal(validateMessageReportPatch({ ...removal, target_message_ids }).success, false);
  }
  assert.equal(validateMessageReportPatch(removal).success, true);
  assert.equal(validateMessageReportPatch({ ...removal, target_message_ids: [2, 3] }).success, true);
  assert.equal(validateMessageReportPatch({ ...resolution, resolution_action: "WARN_USER", target_message_ids: [1] }).success, false);
  assert.equal(validateReviewReportPatch(removal).success, false);
});

test("review actions map to moderation statuses without changing a review for NO_ACTION", () => {
  for (const [resolution_action, status] of Object.entries({
    NO_ACTION: null, KEEP_PUBLISHED: "PUBLISHED", HIDE_REVIEW: "HIDDEN", REMOVE_REVIEW: "REMOVED",
  })) {
    const result = validateReviewReportPatch({ ...resolution, resolution_action });
    assert.equal(result.data?.reviewStatus, status);
  }
});

test("context sorts by time then ID, preserves the target and decrypts only the displayed window", () => {
  const rows = [3, 4, 1, 2].map(message_id => ({
    message_id, conversation_id: 10, sender_id: 2, is_deleted: false, message_type: "TEXT",
    message_content: String(message_id), created_at: message_id === 4 ? "2026-01-01" : "2026-02-02",
  }));
  const context = buildConversationContextWindow(rows, 1, 3, (text, id) => id + "/" + text);
  assert.deepEqual(context.map(m => m.message_content), ["10/4", "10/1", "10/2"]);
  assert.deepEqual(context.map(m => m.is_reported_target), [false, true, false]);
  assert.deepEqual(rows.map(m => m.message_id), [3, 4, 1, 2]);
});

test("content report submission validates target-specific reason codes and builds atomic open keys", () => {
  assert.equal(
    validateContentReportSubmission({
      target_type: "JOB",
      target_id: 42,
      reason_code: "UPFRONT_PAYMENT",
      report_details: "  Asked for a 500 PHP registration fee.  ",
    }).success,
    true,
  );
  // Reason from COMPANY cannot be used on JOB
  assert.equal(
    validateContentReportSubmission({
      target_type: "JOB",
      target_id: 42,
      reason_code: "UNAUTHORIZED_BUSINESS",
    }).success,
    false,
  );
  assert.equal(
    validateContentReportSubmission({
      target_type: "PROFILE",
      target_id: 0,
      reason_code: "FAKE_IDENTITY",
    }).success,
    false,
  );
  assert.equal(defaultSeverityForReason("UPFRONT_PAYMENT"), "HIGH");
  assert.equal(defaultSeverityForReason("MISLEADING_SALARY"), "MEDIUM");
  assert.equal(defaultSeverityForReason("DUPLICATE"), "LOW");
  assert.equal(openReportKey("USER", "JOB", 42, 7), "USER:JOB:42:7");
  assert.equal(openReportKey("AI_POLICY_CHECK", "JOB", 42, null), "AI_POLICY_CHECK:JOB:42:0");
});

test("content report moderation enforces target-specific actions and 500-char reason limits", () => {
  assert.equal(
    validateContentReportPatch("JOB", { ...resolution, resolution_action: "CLOSE_JOB" }).success,
    true,
  );
  // HIDE_COMPANY is not valid for JOB
  assert.equal(
    validateContentReportPatch("JOB", { ...resolution, resolution_action: "HIDE_COMPANY" }).success,
    false,
  );
  assert.equal(
    validateContentReportPatch("COMPANY", { ...resolution, resolution_action: "SUSPEND_COMPANY" }).success,
    true,
  );
  assert.equal(
    validateContentReportPatch("PROFILE", { ...resolution, resolution_action: "CLOSE_JOB" }).success,
    false,
  );
  assert.equal(
    validateContentReportPatch("PROFILE", {
      ...resolution,
      resolution_action: "SUSPEND_USER",
      resolution_reason: "x".repeat(501),
    }).success,
    false,
  );
  assert.equal(
    validateContentReportPatch("PROFILE", {
      ...resolution,
      review_decision: "VALID",
      resolution_action: "RESTRICT_USER",
      admin_response: "We have completed our investigation and applied account-level restrictions.",
    }).success,
    true,
  );
  assert.equal(
    validateContentReportPatch("PROFILE", {
      ...resolution,
      review_decision: "VALID",
      resolution_action: "BAN_USER",
      admin_response: "x".repeat(1501),
    }).success,
    false,
  );
  assert.equal(defaultAdminResponseFor("DISMISSED", "NO_ACTION", "INSUFFICIENT_EVIDENCE"), "");
  assert.equal(defaultAdminResponseFor("ACTIONED", "WARN_USER", "VALID", []), "");
});

test("job policy check detects deterministic scam/OTP rules, parses fenced JSON, and fails safe on unavailable AI", () => {
  assert.deepEqual(
    detectDeterministicJobRules({
      job_title: "Data Entry",
      job_description: "Applicants must pay a processing fee before starting.",
    }),
    ["UPFRONT_PAYMENT"],
  );
  assert.deepEqual(
    detectDeterministicJobRules({
      job_title: "Assistant",
      job_description: "Please share your bank PIN and OTP to verify payout.",
    }),
    ["CREDENTIAL_THEFT"],
  );
  assert.deepEqual(
    detectDeterministicJobRules({
      job_title: "Senior Frontend Engineer",
      job_description: "Build React and TypeScript applications for our Manila team.",
    }),
    [],
  );

  const fenced = parsePolicyAiReply('```json\n{"score": 82, "category": "SCAM", "summary": "Requests upfront payment."}\n```');
  assert.deepEqual(fenced, { score: 82, category: "SCAM", summary: "Requests upfront payment." });
  assert.equal(parsePolicyAiReply("not json"), null);

  assert.equal(classifyJobPolicyRisk(null, []), "UNAVAILABLE");
  assert.equal(classifyJobPolicyRisk(null, ["UPFRONT_PAYMENT"]), "HIGH");
  assert.equal(classifyJobPolicyRisk(15, []), "CLEAR");
  assert.equal(classifyJobPolicyRisk(55, []), "MEDIUM");
  assert.equal(classifyJobPolicyRisk(75, []), "HIGH");
});

test("response template validation enforces bounds, generates clean keys, and prefers active DB templates", () => {
  assert.equal(slugifyTemplateKey("Client–Freelancer Dispute!"), "client_freelancer_dispute");
  assert.equal(
    validateResponseTemplateCreate({
      title: "Spam Listing Removed",
      body: "We have investigated this listing and removed it in accordance with LinkBridge policy.",
      suggested_status: "ACTIONED",
      suggested_decision: "VALID",
      is_active: true,
      sort_order: 25,
    }).success,
    true,
  );
  assert.equal(
    validateResponseTemplateCreate({
      title: "X",
      body: "Too short",
    }).success,
    false,
  );
  assert.equal(validateResponseTemplatePatch({}).success, false);
  assert.equal(validateResponseTemplatePatch({ is_active: false }).success, true);

  const customTemplates = [
    {
      template_key: "warning_issued",
      body: "Custom LinkBridge warning response from DB.",
      suggested_status: "ACTIONED" as const,
      suggested_decision: "VALID" as const,
      is_active: true,
    },
    {
      template_key: "invalid_no_violation",
      body: "Disabled DB template should not be picked.",
      suggested_status: "DISMISSED" as const,
      suggested_decision: "INVALID" as const,
      is_active: false,
    },
  ];
  assert.equal(
    defaultAdminResponseFor("ACTIONED", "WARN_USER", "VALID", customTemplates),
    "Custom LinkBridge warning response from DB.",
  );
  assert.equal(
    defaultAdminResponseFor("DISMISSED", "NO_ACTION", "INVALID", customTemplates),
    "",
  );
});

test("report reference numbers use type prefix + 6-char non-ambiguous code and format cleanly", () => {
  assert.equal(reportRefPrefixForContent("JOB"), "JOB");
  assert.equal(reportRefPrefixForContent("COMPANY"), "CMP");
  assert.equal(reportRefPrefixForContent("PROFILE"), "PRF");

  const ref = generateReportReferenceNo("JOB");
  assert.match(ref, /^RPT-JOB-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
  assert.notEqual(generateReportReferenceNo("MSG"), generateReportReferenceNo("MSG"));
  assert.equal(formatReportReference("RPT-MSG-8F4K2M", "MSG", 10), "RPT-MSG-8F4K2M");
  assert.equal(formatReportReference(null, "REV", 26), "RPT-REV-26");
});
