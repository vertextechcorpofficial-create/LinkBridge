import { assignmentChange, assignmentStore } from "@/modules/client/interviews/services/assignmentStore";
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import { badRequest, forbidden, HttpError, readBody, withRoute } from "@/lib/server/route";
import { resolveReviewerCompany } from "@/modules/client/assessment-review/services/context";

export const runtime = "nodejs";

type Member = { user_id: number; status?: string };

async function scope(userId: number) {
  const { companyId, unavailable } = await resolveReviewerCompany(userId);
  if (unavailable) throw new HttpError(502, "Could not load team.");
  if (!companyId) throw forbidden();
  const membership = await directusItems<Member>("vs_company_user", {
    query: `filter[company_id][_eq]=${companyId}&fields=user_id,status&limit=-1`,
  });
  const active = membership.filter((member) => (member.status ?? "ACTIVE") === "ACTIVE");
  const caller = active.find((member) => Number(member.user_id) === userId);
  if (!caller) throw forbidden();
  return { companyId, active, store: assignmentStore(companyId) };
}

export const GET = withRoute(async ({ session }) => {
  const userId = Number(session.userId);
  const { companyId, active, store } = await scope(userId);
  const [members, sessions] = await Promise.all([
    directusItemsWhereIn<{ user_id: number; user_fname: string; user_lname: string }>(
      "vs_user", "user_id", active.map((member) => member.user_id), "user_id,user_fname,user_lname"),
    directusItems<{ interview_id: number }>("vs_interview", {
      query: `filter[company_id][_eq]=${companyId}&filter[interview_status][_in]=SCHEDULED,CONFIRMED,RESCHEDULED&fields=interview_id&limit=-1`,
    }),
  ]);
  const pending = await directusItemsWhereIn<{ interview_application_id: number }>(
    "vs_interview_application", "interview_id", sessions.map((row) => row.interview_id),
    "interview_application_id", { extra: "filter[attendance_status][_eq]=PENDING" });
  const saved = await Promise.all(pending.map((row) => store.read(Number(row.interview_application_id))));
  return {
    userId, companyId,
    pendingIds: pending.map((row) => Number(row.interview_application_id)),
    team: members.map((m) => ({ id: Number(m.user_id), name: [m.user_fname, m.user_lname].filter(Boolean).join(" ") || "Team member" })),
    assignments: saved.filter(Boolean),
  };
}, { auth: "client" });

export const PUT = withRoute(async ({ req, session }) => {
  const body = await readBody(req);
  const parsed = assignmentChange.safeParse(body);
  if (!parsed.success) throw badRequest("Select a reviewer and a valid due date.");
  const value = parsed.data;
  const { companyId, active, store } = await scope(Number(session.userId));
  if ("reviewerId" in value && !active.some((m) => Number(m.user_id) === value.reviewerId)) {
    throw badRequest("Select an active team member.");
  }
  const [evaluation] = await directusItems<{ interview_id: number }>("vs_interview_application", {
    query: `filter[interview_application_id][_eq]=${value.evaluationId}&filter[attendance_status][_eq]=PENDING&fields=interview_id&limit=1`,
  });
  if (!evaluation) throw new HttpError(409, "This evaluation is no longer pending.");
  const sessions = await directusItems("vs_interview", {
    query: `filter[interview_id][_eq]=${Number(evaluation.interview_id)}&filter[company_id][_eq]=${companyId}&filter[interview_status][_in]=SCHEDULED,CONFIRMED,RESCHEDULED&fields=interview_id&limit=1`,
  });
  if (!sessions.length) throw forbidden();

  return { assignment: await store.save(value) };
}, { auth: "client" });
