import { isAdministratorSession } from "@/lib/authenticated-session";
import { badRequest, forbidden, json, readBody, toId, withRoute } from "@/lib/server/route";
import { createAuditRecordStrictRepo } from "@/modules/vos-admin/audit-trail/services/audit.repo";
import { createContentReportRepo } from "@/modules/vos-admin/reports/services/content-reports.repo";
import { validateContentReportSubmission } from "@/modules/vos-admin/reports/services/report-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withRoute(
  async ({ req, session }) => {
    if (isAdministratorSession(session)) {
      throw forbidden("Administrators cannot submit user reports.");
    }
    const reporterId = toId(session.userId);
    if (!reporterId) throw forbidden("A valid user session is required.");

    const raw = await readBody(req);
    const parsed = validateContentReportSubmission(raw);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message || "Check the required fields and try again.");
    }

    const created = await createContentReportRepo({
      target_type: parsed.data.target_type,
      target_id: parsed.data.target_id,
      reason_code: parsed.data.reason_code,
      report_details: parsed.data.report_details,
      reporter_user_id: reporterId,
    });

    await createAuditRecordStrictRepo({
      event_type: "CONTENT_REPORT_CREATED",
      event_category: "TRUST_SAFETY",
      action: "SUBMIT",
      status: "SUCCESS",
      actor_type: "USER",
      actor_user_id: reporterId,
      resource_type: `${created.target_type}_REPORT`,
      resource_id: String(created.report_id),
      reason: parsed.data.reason_code,
      new_values: {
        reference_no: created.reference_no,
        target_type: created.target_type,
        target_id: parsed.data.target_id,
        reason_code: parsed.data.reason_code,
        reported_user_id: created.reported_user_id,
        company_id: created.company_id,
      },
    }).catch((err) => {
      console.error("[POST /api/shared/reports] Audit write failed:", err);
    });

    return json(
      {
        success: true,
        report_id: created.report_id,
        reference_no: created.reference_no,
        message: "Thank you. Your report has been submitted",
      },
      201,
    );
  },
  {
    auth: "any",
    rateLimit: { scope: "shared-content-report", limit: 10, windowMs: 15 * 60 * 1000 },
  },
);
