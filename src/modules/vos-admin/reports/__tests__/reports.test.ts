import assert from "node:assert/strict";
import { test } from "node:test";
import { buildConversationContextWindow, validateMessageReportPatch, validateReviewReportPatch } from "../services/reports.helpers";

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
