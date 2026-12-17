import { randomUUID } from "node:crypto";
import type { Tables } from "../schema";
import { retrySeconds } from "../policy";
import { enabled } from "./config";
import { all, conflict, digest, ensure, get, guarded, lookup, now, one, patch, problem, type Row } from "./repo";
import { checkJob } from "./safety";

type Answers = NonNullable<Tables["application_job_revision"]["submitted_answers"]>;
type Operation = Tables["operation"];

// Use the applicant's submitted revision for both the list and the detail view.
// An empty question set is meaningful and must not fall back to the latest job.
export async function applicationHistory(ids: number[]) {
  const history = new Map<number, { questions: Tables["job_revision_question"][]; answers: Answers | null }>();
  if (!enabled()) return history;
  for (let offset = 0; offset < ids.length; offset += 75) {
    const links = await all("application_job_revision", { application_id: ids.slice(offset, offset + 75) });
    const latest = new Map(links.map((link) => [link.application_id, link]));
    const revisions = [...new Set(Array.from(latest.values(), (link) => link.revision_id))];
    if (!revisions.length) continue;
    const questions = await all("job_revision_question", { revision_id: revisions });
    for (const link of latest.values()) {
      history.set(link.application_id, {
        questions: questions
          .filter((q) => q.revision_id === link.revision_id)
          .sort((a, b) => a.ordinal - b.ordinal),
        answers: link.submitted_answers,
      });
    }
  }
  return history;
}

// The worker may repair an association but must never submit an application
// for the user. Match the exact submission, including its version and time.
export async function associateApplication(op: Operation) {
  if (!op.desired_state || !["REQUESTED", "PROCESSING", "RETRY_PENDING"].includes(op.status)) return;
  const { revision, answers, submitted_at } = op.desired_state;
  try {
    const app = await lookup(
      "vs_job_application",
      {
        job_id: op.target_id,
        user_id: op.actor_id,
        draft_version: op.expected_version,
        submitted_at,
      },
      "application_id,application_status",
    );
    if (!app || app.application_status === "DRAFT") throw Error("Submission not confirmed");
    const id = Number(app.application_id);
    const link = await ensure(
      "application_job_revision",
      { submission_key: id + ":" + op.expected_version },
      {
        application_id: id,
        revision_id: Number(revision),
        submitted_answers: answers as Answers,
      },
    );
    if (link.revision_id !== revision || link.application_id !== id) throw Error("Mismatched revision");
    await ensure(
      "operation_step",
      { operation_id: op.id, step: "ASSOCIATED" },
      { result: { application_id: id, revision } },
    );
    await patch("operation", op.id, {
      status: "COMPLETED",
      current_step: "COMPLETED",
      completed_at: now(),
      updated_at: now(),
      lock_key: null,
      desired_state: null,
      last_error: null,
    });
  } catch (e) {
    const saved = await get("operation", op.id);
    if (saved.status === "COMPLETED") return;
    const delay = retrySeconds[saved.attempt_count];
    await patch("operation", op.id, {
      status: delay ? "RETRY_PENDING" : "RECONCILIATION_REQUIRED",
      updated_at: now(),
      next_attempt_at: delay ? now(delay) : null,
      attempt_count: saved.attempt_count + 1,
      last_error: "Verify application and submitted revision.",
    });
    throw e;
  }
}

export async function saveApplication(
  job: number,
  actor: number,
  publication: Tables["job_publication"],
  payload: Row,
  answers: Answers,
  save: () => Promise<Response>,
) {
  return guarded("case:JOB:" + job, async () => {
    await checkJob(job);
    const head = await get("job_publication", publication.id);
    if (head.job_id !== job || head.revision_id !== publication.revision_id) {
      const questions = await all("job_revision_question", { revision_id: head.revision_id });
      return problem(409, "REVIEW_REQUIRED", "The job changed. Confirm the latest screening questions.", {
        revision_id: head.revision_id,
        questions: questions
          .sort((a, b) => a.ordinal - b.ordinal)
          .map(({ question_id, question_text }) => ({ question_id, question_text })),
      });
    }
    const last = await lookup("vs_job_application", { job_id: job, user_id: actor }, "draft_version");
    if (Number(last?.draft_version || 0) + 1 !== payload.draft_version)
      return conflict("This application has changed.");
    const lock_key = "application:" + job + ":" + actor;
    if (await one("operation", { lock_key })) return conflict("The previous submission is being verified.");
    if (payload.application_status === "DRAFT") return save();
    const desired_state = {
      revision: head.revision_id,
      submitted_at: payload.submitted_at,
      answers: answers.map((a) => ({ question_id: a.question_id, answer_text: a.answer_text.trim() })),
    };
    const op = await ensure(
      "operation",
      { idempotency_key: "application:" + randomUUID() },
      {
        operation_type: "ASSOCIATE_APPLICATION",
        actor_id: actor,
        target_type: "JOB",
        target_id: job,
        expected_version: Number(payload.draft_version),
        payload_hash: digest(desired_state),
        desired_state,
        current_step: "SUBMIT",
        status: "REQUESTED",
        attempt_count: 0,
        updated_at: now(),
        lock_key,
      },
    );
    const response = await save();
    if (!response.ok) {
      if (response.status >= 400 && response.status < 500)
        await patch("operation", op.id, {
          status: "FAILED",
          lock_key: null,
          desired_state: null,
          last_error: "Application was declined.",
          updated_at: now(),
        });
      return response;
    }
    await associateApplication(op);
    return response;
  });
}
