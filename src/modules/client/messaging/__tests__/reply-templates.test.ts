import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TEMPLATE_BODY_MAX_LENGTH,
  TEMPLATE_TITLE_MAX_LENGTH,
  interpolateReplyTemplate,
  validateReplyTemplateInput,
} from "../utils/reply-templates";

test("interpolateReplyTemplate replaces all occurrences of {first} and {role}", () => {
  const result = interpolateReplyTemplate(
    "Hi {first}, thanks for applying for {role}. {first}, let us know about {role}!",
    "  Maria Clara  ",
    "Senior Frontend Developer"
  );
  assert.equal(
    result,
    "Hi Maria, thanks for applying for Senior Frontend Developer. Maria, let us know about Senior Frontend Developer!"
  );
});

test("interpolateReplyTemplate falls back cleanly for blank recipient and job", () => {
  const result = interpolateReplyTemplate("Hi {first}, regarding {role}.", "   ", null);
  assert.equal(result, "Hi there, regarding the position.");
});

test("validateReplyTemplateInput normalizes valid inputs and rejects invalid ones", () => {
  const valid = validateReplyTemplateInput("  Portfolio   Request ", "  Could you share your portfolio?  ");
  assert.deepEqual(valid, {
    ok: true,
    title: "Portfolio Request",
    body: "Could you share your portfolio?",
  });

  assert.equal(validateReplyTemplateInput("   ", "Valid body").ok, false);
  assert.equal(validateReplyTemplateInput("Valid title", "   ").ok, false);
  assert.equal(validateReplyTemplateInput(123, "Valid body").ok, false);
  assert.equal(
    validateReplyTemplateInput("a".repeat(TEMPLATE_TITLE_MAX_LENGTH + 1), "Body").ok,
    false
  );
  assert.equal(
    validateReplyTemplateInput("Title", "b".repeat(TEMPLATE_BODY_MAX_LENGTH + 1)).ok,
    false
  );
});
