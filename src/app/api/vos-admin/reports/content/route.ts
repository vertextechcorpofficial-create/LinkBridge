import { withRoute } from "@/lib/server/route";
import {
  contentListParams,
  fetchContentReportsRepo,
} from "@/modules/vos-admin/reports/services/content-reports.repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withRoute(
  ({ req }) => fetchContentReportsRepo(contentListParams(req.nextUrl.searchParams)),
  { auth: "admin" },
);
