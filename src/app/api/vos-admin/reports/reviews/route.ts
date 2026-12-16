import { withRoute } from "@/lib/server/route";
import { listParams } from "@/modules/vos-admin/reports/services/reports.repo";
import { fetchReviewReportsRepo } from "@/modules/vos-admin/reports/services/review-reports.repo";

export const GET = withRoute(({ req }) =>
  fetchReviewReportsRepo(listParams(req.nextUrl.searchParams, "reviews")), { auth: "admin" });
