import { forbidden, toId, withRoute } from "@/lib/server/route";
import { fetchUserReportsRepo } from "@/modules/vos-admin/reports/services/content-reports.repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withRoute(
  async ({ session }) => {
    const userId = toId(session.userId);
    if (!userId) throw forbidden("A valid user session is required.");
    const items = await fetchUserReportsRepo(userId);
    return { items, total: items.length };
  },
  { auth: "any" },
);
