import { enabled } from "./config";
import { scan, one, conflict } from "./repo";
export async function allInterviewApplications(id: number, single: boolean) {
  if (!enabled()) return [];
  const links = await scan(
    "vs_interview_application",
    single ? { interview_application_id: id } : { interview_id: id },
    "application_id,interview_id",
    "interview_application_id",
  );
  for (const link of links) {
    if (await one("restriction", { target_type: "INTERVIEW", target_id: link.interview_id, active: 1 }))
      return conflict("Interview on safety hold.");
  }
  return links.map((i) => Number(i.application_id));
}
