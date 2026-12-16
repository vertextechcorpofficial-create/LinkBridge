import { withRoute } from "@/lib/server/route";
import { listParams } from "@/modules/vos-admin/reports/services/reports.repo";
import { fetchMessageReportsRepo } from "@/modules/vos-admin/reports/services/message-reports.repo";

export const GET = withRoute(({ req }) =>
  fetchMessageReportsRepo(listParams(req.nextUrl.searchParams, "messages")), { auth: "admin" });
