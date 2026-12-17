import { held } from "../policy";
import { enabled } from "./config";
import { all, one, lookup, scan, problem, missing } from "./repo";
export async function reviewing(type: "PROFILE" | "COMPANY", id: number) {
  if (!enabled()) return false;
  const c = await one("case", { active_key: type + ":" + id });
  return held(c?.status) || (await restricted(type, id));
}
export async function hidden(kind: string) {
  if (!enabled()) return [] as number[];
  return [
    ...new Set(
      (await all("restriction", { target_type: kind, active: 1 }, "id,target_id")).map((r) => Number(r.target_id)),
    ),
  ];
}
export async function jobVisibility() {
  const [jobs, companies] = await Promise.all([hidden("JOB"), hidden("COMPANY")]);
  return {
    jobs,
    companies,
    allows: (id: unknown, company: unknown) => !jobs.includes(Number(id)) && !companies.includes(Number(company)),
  };
}
export async function restricted(kind: string, id: number) {
  return enabled() && !!(await one("restriction", { target_type: kind, target_id: id, active: 1 }));
}
export async function checkJob(id: unknown, requireActive = true) {
  if (!enabled()) return;
  const job = await lookup("vs_job_posting", { job_id: Number(id) }, "job_id,company_id,status,is_deleted");
  if (!job || Number(job.is_deleted) === 1) return missing();
  if (
    (requireActive && job.status !== "ACTIVE") ||
    (await restricted("JOB", Number(id))) ||
    (await restricted("COMPANY", Number(job.company_id)))
  )
    problem(409, "JOB_UNAVAILABLE", "Recruitment for this job is unavailable.");
}
export async function checkApplication(id: unknown) {
  if (!enabled()) return;
  const app = await lookup("vs_job_application", { application_id: Number(id) }, "job_id");
  if (!app) return missing();
  await checkJob(app.job_id, false);
}

// A legacy conversation may have no job pointer or have cards for several jobs.
// Determine scope from persisted application cards, never a client-supplied ID.
export async function checkEmployerMessage(thread: number, pinned: unknown, freelancer: number) {
  if (!enabled()) return;
  const visibility = await jobVisibility();
  if (!visibility.jobs.length && !visibility.companies.length) return;
  const jobs = new Set<number>();
  if (pinned) jobs.add(Number(pinned));
  const messages = await scan(
    "vs_message",
    { conversation_id: thread, message_type: "SYSTEM" },
    "message_id",
    "message_id",
  );
  const cards = [];
  for (let i = 0; i < messages.length; i += 75) {
    cards.push(
      ...(await scan(
        "vs_system_message",
        { message_id: messages.slice(i, i + 75).map((m) => m.message_id), application_id: { _nnull: true } },
        "application_id",
        "system_message_id",
      )),
    );
  }
  const ids = [...new Set(cards.map((c) => Number(c.application_id)).filter(Boolean))];
  for (let i = 0; i < ids.length; i += 75) {
    const apps = await scan(
      "vs_job_application",
      { user_id: freelancer, application_id: ids.slice(i, i + 75) },
      "job_id",
      "application_id",
    );
    for (const app of apps) if (app.job_id) jobs.add(Number(app.job_id));
  }
  if (!jobs.size) return;
  for (const job of jobs) {
    const row = await lookup("vs_job_posting", { job_id: job }, "company_id");
    if (row && visibility.allows(job, row.company_id)) return;
  }
  return problem(409, "JOB_UNAVAILABLE", "Recruitment messages for this job are paused.");
}
