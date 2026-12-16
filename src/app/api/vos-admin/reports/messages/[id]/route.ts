import { readBody, readId, toId, withRoute } from "@/lib/server/route";
import { fetchMessageReportDetailRepo, fetchMessageReportItemRepo } from "@/modules/vos-admin/reports/services/message-reports.repo";
import { decideReport, openReport } from "@/modules/vos-admin/reports/services/moderation.service";

export const GET = withRoute(async ({ req, params, session }) => {
  const query = req.nextUrl.searchParams;
  const limit = Math.max(50, Math.min(200, toId(query.get("limit")) ?? 50));
  const offset = query.has("offset") ? toId(query.get("offset")) ?? 0 : undefined;
  const item = await fetchMessageReportDetailRepo(readId(params), limit, offset);
  return openReport(item, session);
}, { auth: "admin" });

export const PATCH = withRoute(async ({ req, params, session }) => {
  const input = await readBody(req);
  const item = await fetchMessageReportItemRepo(readId(params));
  return decideReport(item, input, session);
}, { auth: "admin" });
