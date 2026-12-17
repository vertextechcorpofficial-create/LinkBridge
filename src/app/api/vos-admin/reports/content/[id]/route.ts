import { readBody, readId, withRoute } from "@/lib/server/route";
import { fetchContentReportDetailRepo } from "@/modules/vos-admin/reports/services/content-reports.repo";
import {
  decideContentReport,
  openContentReport,
} from "@/modules/vos-admin/reports/services/moderation.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withRoute(
  async ({ params, session }) => {
    const detail = await fetchContentReportDetailRepo(readId(params));
    return openContentReport(detail, session);
  },
  { auth: "admin" },
);

export const PATCH = withRoute(
  async ({ req, params, session }) => {
    const detail = await fetchContentReportDetailRepo(readId(params));
    return decideContentReport(detail, await readBody(req), session);
  },
  { auth: "admin" },
);
