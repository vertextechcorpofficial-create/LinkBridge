import { withRoute } from "@/lib/server/route";
import { collections, countRows } from "@/modules/vos-admin/reports/services/reports.repo";
import type { ReportsPendingSummary } from "@/modules/vos-admin/reports/types/reports.types";

export const GET = withRoute(async (): Promise<ReportsPendingSummary> => {
  const filter = { status: { _eq: "PENDING" } };
  const [messagesPending, reviewsPending] = await Promise.all([
    countRows(collections.messages, "report_id", filter),
    countRows(collections.reviews, "report_id", filter),
  ]);
  return { messagesPending, reviewsPending, totalPending: messagesPending + reviewsPending };
}, { auth: "admin" });
