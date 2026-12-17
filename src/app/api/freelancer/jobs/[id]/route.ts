import { NextRequest } from "next/server";
import { json, readId, withRoute } from "@/lib/server/route";
import { GET as jobs } from "../route";

export const GET = withRoute(
  async ({ req, params }) => {
    const id = readId(params);
    const url = new URL(req.url);
    url.search = new URLSearchParams({ job_id: String(id), limit: "1" }).toString();
    const response = await jobs(new NextRequest(url));
    if (!response.ok) return response;
    const job = (await response.json()).jobs[0];
    if (Number(job?.job_id) === id) return { job };
    const { enabled } = await import("@/modules/trust-safety/server/config");
    if (enabled()) {
      const { one } = await import("@/modules/trust-safety/server/repo");
      const removal = await one("restriction", { target_type: "JOB", target_id: id, active: 1, kind: "REMOVE" });
      if (removal) return json({ code: "JOB_REMOVED", error: "This job was removed by Trust & Safety." }, 404);
    }
    return json({ code: "JOB_UNAVAILABLE", error: "Job listing unavailable." }, 404);
  },
  { auth: "public" },
);
