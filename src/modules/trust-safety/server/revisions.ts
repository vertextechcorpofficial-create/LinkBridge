import { alertAdmins } from "./notices";
import { randomUUID } from "node:crypto";
import * as jobs from "@/app/api/client/jobs/service.directus";
import { held, retrySeconds } from "../policy";
import type { Tables } from "../schema";
import { flags, enabled } from "./config";
import {
  all,
  conflict,
  deny,
  digest,
  ensure,
  get,
  guarded,
  insert,
  invalid,
  lookup,
  now,
  one,
  patch,
  rest,
  rows,
  type Row,
} from "./repo";
import { restricted } from "./safety";
import type { Case, Decision } from "./commands";
type Revision = Tables["job_revision"];
function unpack(input: Row) {
  const { jobPayload, skills, benefits, screeningQuestions } = jobs.parsePayload(input);
  return {
    ...jobPayload,
    skills: skills || [],
    benefits: benefits || [],
    screening_questions: screeningQuestions || [],
  };
}
function packed(c: Row) {
  return {
    ...c,
    job_description: JSON.stringify({
      text: c.job_description,
      job_category: c.job_category,
      category_id: c.category_id,
      number_of_openings: c.number_of_openings,
      work_arrangement: c.work_arrangement,
      job_responsibilities: c.job_responsibilities,
    }),
    job_requirements: JSON.stringify({
      text: c.job_qualifications,
      salary_type: c.salary_type,
      currency: c.currency,
      education: c.education,
      skills: c.skills,
      benefits: c.benefits,
      screening_questions: c.screening_questions,
    }),
  };
}
async function indexQuestions(rev: Revision) {
  const questions = await rows(
    "vs_job_screening_question",
    { job_id: rev.job_id },
    "question_id,question_text",
    500,
    "question_id",
  );
  for (const [ordinal, text] of (rev.content.screening_questions as string[]).entries()) {
    const idx = questions.findIndex((q) => String(q.question_text).trim() === text.trim());
    if (idx < 0) throw Error("Published question was not saved");
    const q = questions.splice(idx, 1)[0];
    await ensure(
      "job_revision_question",
      { revision_id: rev.id, ordinal },
      { question_id: Number(q.question_id), question_text: text },
    );
  }
}
async function createRevision(
  job_id: number,
  author_id: number,
  content: Row,
  previous_id: number | null,
  state: string,
  reconstructed = false,
) {
  const last = await one("job_revision", { job_id }, "-revision_no");
  const revision_no = (last?.revision_no || 0) + 1;
  const clean = { ...content };
  for (const k of ["created_at", "updated_at", "created_by_user_id", "company_id", "status", "job_id"])
    delete clean[k];
  return insert("job_revision", {
    job_id,
    author_id,
    previous_id,
    state,
    content: clean,
    revision_no,
    submission_key: randomUUID(),
    content_hash: digest(clean),
    reconstructed,
  });
}
export async function baseline(id: number, actor: number, reconstructed = true) {
  const head = await one("job_publication", { job_id: id });
  if (head) return head;
  const job = await jobs.getJob(String(id));
  if (!job) return invalid("Job unavailable.");
  const rev = await createRevision(id, actor, unpack({ ...job }), null, "APPROVED", reconstructed);
  await indexQuestions(rev);
  return ensure("job_publication", { job_id: id }, { revision_id: rev.id, updated_at: now() });
}
export async function stage(job_id: number, actor: number, input: Row, first = false, correction = false) {
  return guarded("case:JOB:" + job_id, async () => {
    const raw = await lookup("vs_job_posting", { job_id }, "company_id,status");
    if (
      !raw ||
      (await restricted("COMPANY", Number(raw.company_id))) ||
      (await one("restriction", { target_type: "JOB", target_id: job_id, kind: "REMOVE", active: 1 }))
    )
      return deny();
    const head = await baseline(job_id, actor, !first);
    if (await one("operation", { lock_key: "publication:" + job_id }))
      return conflict("An earlier publication is still being verified.");
    const base = await get("job_revision", head.revision_id);
    const c = await one("case", { active_key: "JOB:" + job_id });
    const prior = packed(base.content) as Row;
    if (input.job_requirements !== undefined) {
      delete prior.skills;
      delete prior.benefits;
      delete prior.screening_questions;
    }
    const content = correction ? { ...base.content, ...input } : unpack({ ...prior, ...input });
    if (c && (await one("operation", { lock_key: "case:" + c.id })))
      return conflict("An administrative decision is processing.");
    if (
      correction &&
      (!c ||
        !held(c.status) ||
        c.subject_id !== actor ||
        !(await one("edit_request", { case_id: c.id, owner_id: actor, status: "OPEN" })))
    )
      return conflict("This request is no longer open.");
    const review = held(c?.status) || (await restricted("JOB", job_id));
    const shouldScreen = flags().holds && (input.status ?? raw.status) === "ACTIVE";
    const rev = await createRevision(
      job_id,
      actor,
      content,
      base.id,
      review ? "PENDING_SAFETY_REVIEW" : shouldScreen ? "SCREENING" : "SUBMITTED",
    );
    if (head.pending_id) await patch("job_revision", head.pending_id, { state: "SUPERSEDED" });
    await patch("job_publication", head.id, { pending_id: rev.id, updated_at: now() });
    if (review || shouldScreen) {
      if (c && (c.status === "AWAITING_EDIT" || correction)) {
        await alertAdmins("submission:" + rev.id, "Job correction submitted for case #" + c.id, c.id);
        await patch("case", c.id, { status: "UNDER_REVIEW", version: c.version + 1, updated_at: now() });
        const edit = await one("edit_request", { case_id: c.id, status: "OPEN" });
        if (edit) await patch("edit_request", edit.id, { status: "SUBMITTED", submitted_at: now() });
      }
      return { job: await jobs.getJob(String(job_id)), warnings: ["Your revision is waiting for safety review."] };
    }
    return publish(rev, input.status as string | undefined);
  });
}
// Called under the same target reservation as editing and screening. Approval
// decisions have their own operation and call promote directly.
export async function publish(rev: Revision, status?: string) {
  const op = await ensure(
    "operation",
    { idempotency_key: "publish:" + rev.id },
    {
      operation_type: "PUBLISH",
      actor_id: rev.author_id,
      target_type: "JOB",
      target_id: rev.job_id,
      expected_version: rev.previous_id || 0,
      payload_hash: rev.content_hash,
      desired_state: { revision: rev.id, status },
      current_step: "REQUESTED",
      status: "REQUESTED",
      attempt_count: 0,
      updated_at: now(),
      lock_key: "publication:" + rev.job_id,
    },
  );
  return finishPublication(op);
}
export async function finishPublication(op: Tables["operation"]) {
  try {
    const rev = await get("job_revision", Number(op.desired_state?.revision));
    if (rev.job_id !== op.target_id || rev.content_hash !== op.payload_hash) throw Error("Revision mismatch");
    const job = await lookup("vs_job_posting", { job_id: rev.job_id }, "status,company_id");
    const head = await one("job_publication", { job_id: rev.job_id });
    if (!job || !head || (head.revision_id !== rev.id && head.pending_id !== rev.id))
      throw Error("Publication no longer current");
    if (head.revision_id !== rev.id) {
      const c = await one("case", { active_key: "JOB:" + rev.job_id });
      if (rev.state === "REJECTED" || rev.state === "SUPERSEDED" || rev.previous_id !== head.revision_id)
        return conflict("Revision superseded.");
      if (
        held(c?.status) ||
        (await restricted("JOB", rev.job_id)) ||
        (await restricted("COMPANY", Number(job.company_id)))
      ) {
        await patch("job_revision", rev.id, { state: "PENDING_SAFETY_REVIEW" });
        await patch("operation", op.id, {
          status: "FAILED",
          last_error: "Publication blocked by review.",
          lock_key: null,
          updated_at: now(),
        });
        return { job: await jobs.getJob(String(rev.job_id)), warnings: ["Publication paused for review."] };
      }
    }
    await patch("operation", op.id, { status: "PROCESSING", current_step: "PUBLISH", updated_at: now() });
    const status = op.desired_state?.status as string | undefined;
    let result = await promote(rev, status);
    const published = await get("job_publication", head.id);
    if (published.revision_id !== rev.id) throw Error("Publication not verified");
    if (
      status === "ACTIVE" &&
      result.job?.status === "DRAFT" &&
      !held((await one("case", { active_key: "JOB:" + rev.job_id }))?.status) &&
      !(await restricted("JOB", rev.job_id)) &&
      !(await restricted("COMPANY", Number(job.company_id)))
    ) {
      const current = await lookup("vs_job_posting", { job_id: rev.job_id }, "status");
      if (current?.status === "DRAFT")
        result = await jobs.updateJob(String(rev.job_id), { status: "ACTIVE", updated_at: now() });
    }
    await ensure("operation_step", { operation_id: op.id, step: "PUBLISH" }, { result: { revision: rev.id } });
    await patch("operation", op.id, {
      status: "COMPLETED",
      current_step: "COMPLETED",
      completed_at: now(),
      lock_key: null,
      last_error: null,
      updated_at: now(),
    });
    return result;
  } catch (e) {
    const current = await get("operation", op.id);
    if (current.status === "FAILED") throw e;
    if (current.status === "COMPLETED") return { job: await jobs.getJob(String(op.target_id)), warnings: [] };
    const delay = retrySeconds[current.attempt_count];
    await patch("operation", op.id, {
      status: delay ? "RETRY_PENDING" : "RECONCILIATION_REQUIRED",
      attempt_count: current.attempt_count + 1,
      next_attempt_at: delay ? now(delay) : null,
      updated_at: now(),
      last_error: "Publication could not be verified.",
    });
    throw e;
  }
}
export async function promote(rev: Revision, status?: string) {
  const head = await one("job_publication", { job_id: rev.job_id });
  if (head?.revision_id === rev.id) return { job: await jobs.getJob(String(rev.job_id)), warnings: [] };
  if (!head || head.pending_id !== rev.id || head.revision_id !== rev.previous_id)
    return conflict("A newer revision exists.");
  const saved = await lookup("vs_job_posting", { job_id: rev.job_id }, "status");
  const activate = saved?.status === "DRAFT" && rev.state !== "SUBMITTED";
  const result = await jobs.updateJob(String(rev.job_id), {
    ...packed(rev.content),
    ...(status && saved?.status !== "CLOSED" && status !== "ACTIVE" ? { status } : {}),
    updated_at: now(),
  });
  if (result.warnings.some((w) => !w.includes("already has applicant answers")))
    throw Error("Check job relations before publication");
  await indexQuestions(rev);
  await patch("job_revision", rev.id, { state: "APPROVED" });
  await patch("job_publication", head.id, { revision_id: rev.id, pending_id: null, updated_at: now() });
  if ((activate || status === "ACTIVE") && saved?.status !== "CLOSED") {
    const latest = await lookup("vs_job_posting", { job_id: rev.job_id }, "status");
    if (latest?.status === "DRAFT")
      return jobs.updateJob(String(rev.job_id), { status: "ACTIVE", updated_at: now() });
  }
  return result;
}
// Returning a rejected proposal to review never publishes it. The original
// rejection remains in history even after operation payloads are minimized.
export async function returnProposal(c: Case, action: Tables["action"], apply = false) {
  const id = Number(action.previous_state.revision);
  if (action.case_id !== c.id || !id || action.kind !== "REJECT") return conflict();
  if (c.target_type === "JOB") {
    const head = await one("job_publication", { job_id: c.target_id });
    const rev = await get("job_revision", id);
    if (
      !head ||
      rev.job_id !== c.target_id ||
      rev.previous_id !== head.revision_id ||
      (head.pending_id && head.pending_id !== id) ||
      !["REJECTED", "PENDING_SAFETY_REVIEW"].includes(rev.state)
    )
      return conflict("This proposal was superseded. Review the newer job revision.");
    if (apply) {
      await patch("job_revision", id, { state: "PENDING_SAFETY_REVIEW" });
      await patch("job_publication", head.id, { pending_id: id, updated_at: now() });
    }
  } else {
    const rev = await get("content_revision", id);
    if (
      !rev.edit_id ||
      rev.case_id !== c.id ||
      rev.target_id !== c.target_id ||
      !["REJECTED", "SUBMITTED"].includes(rev.state) ||
      (await one("content_revision", { target_type: c.target_type, target_id: c.target_id, id: { _gt: id } }))
    )
      return conflict("This correction was superseded.");
    if (apply) {
      await patch("content_revision", id, { state: "SUBMITTED" });
      await patch("edit_request", rev.edit_id, { status: "SUBMITTED" });
    }
  }
}
export async function resolveRevision(c: Case, d: Decision) {
  if (c.target_type === "JOB") {
    const rev = await get("job_revision", d.revision!);
    if (rev.job_id !== c.target_id) return deny();
    if (d.kind === "APPROVE") await promote(rev);
    else {
      const head = await one("job_publication", { job_id: c.target_id });
      if (head?.pending_id === rev.id)
        await patch("job_publication", head.id, { pending_id: null, updated_at: now() });
      await patch("job_revision", rev.id, { state: "REJECTED" });
    }
  } else {
    const rev = await get("content_revision", d.revision!);
    if (rev.case_id !== c.id) return deny();
    if (d.kind === "APPROVE") {
      const target = await correctionTarget(c);
      if (Object.keys(rev.content).some((key) => !target.fields.includes(key))) return deny();
      await rest(target.path, "PATCH", {}, rev.content);
      const saved = await rest<Row>(target.path, "GET", { fields: Object.keys(rev.content).join(",") });
      if (Object.entries(rev.content).some(([key, value]) => saved[key] !== value))
        throw Error("Correction could not be verified.");
    }
    await patch("content_revision", rev.id, { state: d.kind === "APPROVE" ? "APPROVED" : "REJECTED" });
  }
}
export async function correctionTarget(c: Case) {
  if (c.target_type === "COMPANY")
    return {
      path: "vs_company/" + c.target_id,
      fields: ["company_description", "company_mission", "company_vision"],
    };
  if (c.profile_type === "FREELANCER") {
    const r = await lookup("vs_job_seeker_profile", { user_id: c.target_id }, "profile_id");
    if (!r) return invalid();
    return { path: "vs_job_seeker_profile/" + r.profile_id, fields: ["profile_headline", "professional_summary"] };
  }
  return { path: "vs_user/" + c.target_id, fields: ["user_fname", "user_lname", "user_position"] };
}
export async function published(ids: number[]) {
  const result = new Map<number, Row>();
  if (!enabled() || !ids.length) return result;
  const heads = await all("job_publication", { job_id: ids });
  if (!heads.length) return result;
  const revIds = heads.map((h) => h.revision_id);
  const [revs, questions] = await Promise.all([
    all("job_revision", { id: revIds }),
    all("job_revision_question", { revision_id: revIds }),
  ]);
  for (const rev of revs)
    result.set(rev.job_id, {
      ...rev.content,
      revision_id: rev.id,
      screening_questions: questions
        .filter((q) => q.revision_id === rev.id)
        .sort((a, b) => a.ordinal - b.ordinal)
        .map((q) => ({ question_id: q.question_id, question_text: q.question_text })),
    });
  return result;
}
