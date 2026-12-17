import { badRequest, readBody, withRoute } from "@/lib/server/route";
import { validateResponseTemplateCreate } from "@/modules/vos-admin/reports/services/reports.helpers";
import {
  createResponseTemplateRepo,
  listResponseTemplatesRepo,
} from "@/modules/vos-admin/reports/services/response-templates.repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withRoute(
  async ({ req }) => {
    const activeOnly = req.nextUrl.searchParams.get("active") === "true";
    const fresh = req.nextUrl.searchParams.get("fresh") === "true";
    return listResponseTemplatesRepo({ activeOnly, bypassCache: fresh });
  },
  { auth: "admin" },
);

export const POST = withRoute(
  async ({ req, session }) => {
    const body = await readBody(req);
    const parsed = validateResponseTemplateCreate(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message || "Invalid response template.");
    }
    const template = await createResponseTemplateRepo(parsed.data, Number(session.userId));
    return { template };
  },
  { auth: "admin", rateLimit: { scope: "admin-report-template-write", limit: 30, windowMs: 60_000 } },
);
