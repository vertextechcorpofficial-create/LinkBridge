import { readBody, readId, withRoute } from "@/lib/server/route";
import { fetchReviewReportDetailRepo } from "@/modules/vos-admin/reports/services/review-reports.repo";
import { decideReport, openReport } from "@/modules/vos-admin/reports/services/moderation.service";

export const GET = withRoute(async ({ params, session }) => {
  const item = await fetchReviewReportDetailRepo(readId(params));
  return openReport(item, session);
}, { auth: "admin" });

export const PATCH = withRoute(async ({ req, params, session }) => {
  const input = await readBody(req);
  const item = await fetchReviewReportDetailRepo(readId(params));
  return decideReport(item, input, session);
}, { auth: "admin" });
