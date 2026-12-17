import { badRequest, readBody, readId, withRoute } from "@/lib/server/route";
import { validateResponseTemplatePatch } from "@/modules/vos-admin/reports/services/reports.helpers";
import {
  deleteResponseTemplateRepo,
  updateResponseTemplateRepo,
} from "@/modules/vos-admin/reports/services/response-templates.repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = withRoute(
  async ({ req, params, session }) => {
    const id = readId(params);
    const body = await readBody(req);
    const parsed = validateResponseTemplatePatch(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message || "Invalid template update.");
    }
    const template = await updateResponseTemplateRepo(id, parsed.data, Number(session.userId));
    return { template };
  },
  { auth: "admin", rateLimit: { scope: "admin-report-template-write", limit: 30, windowMs: 60_000 } },
);

export const DELETE = withRoute(
  async ({ params, session }) => {
    const id = readId(params);
    await deleteResponseTemplateRepo(id, Number(session.userId));
    return { ok: true };
  },
  { auth: "admin", rateLimit: { scope: "admin-report-template-write", limit: 30, windowMs: 60_000 } },
);
