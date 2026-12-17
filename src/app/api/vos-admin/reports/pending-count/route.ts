import { withRoute } from "@/lib/server/route";
import { collections, countRows } from "@/modules/vos-admin/reports/services/reports.repo";
import type { ReportsPendingSummary } from "@/modules/vos-admin/reports/types/reports.types";

export const GET = withRoute(async (): Promise<ReportsPendingSummary> => {
  const filter = { status: { _eq: "PENDING" } };
  const safeContentCount = (targetType: "JOB" | "COMPANY" | "PROFILE") =>
    countRows(collections.content, "report_id", {
      ...filter,
      target_type: { _eq: targetType },
    }).catch(() => 0);

  const [jobsPending, companiesPending, profilesPending, messagesPending, reviewsPending] =
    await Promise.all([
      safeContentCount("JOB"),
      safeContentCount("COMPANY"),
      safeContentCount("PROFILE"),
      countRows(collections.messages, "report_id", filter),
      countRows(collections.reviews, "report_id", filter),
    ]);
  return {
    jobsPending,
    companiesPending,
    profilesPending,
    messagesPending,
    reviewsPending,
    totalPending:
      jobsPending + companiesPending + profilesPending + messagesPending + reviewsPending,
  };
}, { auth: "admin" });
