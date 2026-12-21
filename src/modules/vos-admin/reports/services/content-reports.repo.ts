import { directusItems, directusItemsWhereIn, directusRequest, DirectusError } from "@/lib/server/directus";
import { badRequest, HttpError, notFound, toId } from "@/lib/server/route";
import { getPHTimeString } from "@/lib/utils";
import type {
  ContentReportDetail,
  ContentReportItem,
  ContentReportRow,
  ContentTargetType,
  JobPolicyCheckRow,
  MessageRow,
  MyReportSummary,
  ReportCounts,
  ReportFilters,
  ReportPage,
  ReportStatus,
  ReviewRow,
} from "../types/reports.types";
import {
  ALL_CONTENT_REASON_META,
  CONTENT_REASON_BY_TARGET,
  REPORT_SEVERITY_META,
  REPORT_SOURCE_META,
  contentReasonLabel,
  defaultSeverityForReason,
  formatReportReference,
  generateReportReferenceNo,
  openReportKey,
  reportRefPrefixForContent,
} from "./report-catalog";
import { MESSAGE_REASON_META, REPORT_STATUS_META, REVIEW_REASON_META } from "./reports.helpers";
import { countRows, fetchUsers, type ReportUpdate } from "./reports.repo";
import {
  captureCompanySnapshot,
  captureJobSnapshot,
  captureProfileSnapshot,
  resolveReportableContent,
} from "./snapshot.service";

export const CONTENT_REPORT_COLLECTION = "vs_content_report";

type Filter = Record<string, unknown>;

export function contentListParams(query: URLSearchParams): ReportFilters & { target_type: ContentTargetType } {
  const rawType = query.get("target_type")?.toUpperCase() || "JOB";
  if (!["JOB", "COMPANY", "PROFILE"].includes(rawType)) {
    throw badRequest("Invalid target_type filter.");
  }
  const targetType = rawType as ContentTargetType;

  function option(key: string, choices: object) {
    const value = query.get(key)?.toUpperCase() || "";
    if (!value || value === "ALL") return "";
    if (!Object.hasOwn(choices, value)) throw badRequest(`Invalid ${key} filter.`);
    return value;
  }

  return {
    target_type: targetType,
    status: option("status", REPORT_STATUS_META),
    severity: option("severity", REPORT_SEVERITY_META),
    source: option("source", REPORT_SOURCE_META),
    reason: option("reason", { ...CONTENT_REASON_BY_TARGET[targetType], AI_POLICY_FLAG: true }),
    scope: "",
    q: query.get("q")?.trim().slice(0, 150) || "",
    page: Math.min(1000000, toId(query.get("page")) ?? 1),
    pageSize: Math.min(100, toId(query.get("pageSize")) ?? 20),
  };
}

export async function contentCountsFor(targetType: ContentTargetType): Promise<ReportCounts> {
  const rows = await directusItems<{ status: ReportStatus; count: { report_id: string | number } }>(
    CONTENT_REPORT_COLLECTION,
    {
      query: new URLSearchParams({
        filter: JSON.stringify({ target_type: { _eq: targetType } }),
        "aggregate[count]": "report_id",
        "groupBy[]": "status",
      }).toString(),
    },
  );
  const result: ReportCounts = { all: 0, pending: 0, under_review: 0, actioned: 0, dismissed: 0 };
  for (const row of rows) {
    const key = row.status.toLowerCase() as Lowercase<ReportStatus>;
    if (key in result) {
      result[key] = Number(row.count.report_id);
      result.all += result[key];
    }
  }
  return result;
}

function targetMetaFromSnapshot(row: ContentReportRow): {
  title: string;
  subtitle: string | null;
  status: string | null;
  url: string | null;
} {
  const snap = row.content_snapshot ?? {};
  if (row.target_type === "JOB") {
    return {
      title: String(snap.job_title || `Job #${row.target_id}`),
      subtitle: snap.company_name ? String(snap.company_name) : null,
      status: snap.status ? String(snap.status) : null,
      url: `/linkbridge/freelancer/jobs/${row.target_id}`,
    };
  }
  if (row.target_type === "COMPANY") {
    const code = typeof snap.company_code === "string" && snap.company_code ? snap.company_code : null;
    return {
      title: String(snap.company_name || `Company #${row.target_id}`),
      subtitle: snap.company_location ? String(snap.company_location) : null,
      status: snap.verification_status ? String(snap.verification_status) : null,
      url: code ? `/companies/${encodeURIComponent(code)}` : null,
    };
  }
  const roleLabel =
    row.target_subtype === "CLIENT"
      ? "Client"
      : row.target_subtype === "SCHOOL_ADMIN"
        ? "School Admin"
        : "Freelancer";
  const publicPath =
    row.target_subtype === "CLIENT"
      ? `/client/${row.target_id}`
      : row.target_subtype === "SCHOOL_ADMIN"
        ? `/school-admin/${row.target_id}`
        : `/freelancer/${row.target_id}`;
  return {
    title: String(snap.full_name || `User #${row.target_id}`),
    subtitle: [roleLabel, snap.company_name || snap.school_name || snap.headline].filter(Boolean).join(" · "),
    status: snap.account_status ? String(snap.account_status) : null,
    url: publicPath,
  };
}

export async function fetchContentReportsRepo(
  params: ReportFilters & { target_type: ContentTargetType },
): Promise<ReportPage<ContentReportItem>> {
  const filter: Filter = { target_type: { _eq: params.target_type } };
  if (params.status) filter.status = { _eq: params.status };
  if (params.severity) filter.severity = { _eq: params.severity };
  if (params.source) filter.source = { _eq: params.source };
  if (params.reason) filter.reason_code = { _eq: params.reason };
  if (params.q) {
    const text = { _icontains: params.q };
    const or: Filter[] = [
      { reference_no: text },
      { report_details: text },
      { reason_code: text },
      { reporter_user_id: { user_fname: text } },
      { reporter_user_id: { user_lname: text } },
      { reporter_user_id: { user_email: text } },
      { reported_user_id: { user_fname: text } },
      { reported_user_id: { user_lname: text } },
      { reported_user_id: { user_email: text } },
    ];
    const id = toId(params.q.replace(/^#/, ""));
    if (id) or.push({ report_id: { _eq: id } }, { target_id: { _eq: id } });
    filter._or = or;
  }

  let rows: ContentReportRow[];
  let total: number;
  let counts: ReportCounts;
  const runListQuery = (activeFilter: Filter) =>
    Promise.all([
      directusItems<ContentReportRow>(CONTENT_REPORT_COLLECTION, {
        query: new URLSearchParams({
          filter: JSON.stringify(activeFilter),
          sort: "-created_at,-report_id",
          limit: String(params.pageSize),
          offset: String((params.page - 1) * params.pageSize),
        }).toString(),
      }),
      countRows(CONTENT_REPORT_COLLECTION, "report_id", activeFilter),
      contentCountsFor(params.target_type),
    ]);

  try {
    [rows, total, counts] = await runListQuery(filter);
  } catch (err) {
    if (params.q && err instanceof DirectusError && /reference_no/i.test(err.message)) {
      const fallbackOr = (filter._or as Filter[]).filter((entry) => !("reference_no" in entry));
      [rows, total, counts] = await runListQuery({ ...filter, _or: fallbackOr });
    } else {
      throw err;
    }
  }

  const users = await fetchUsers(
    rows.flatMap((r) => [r.reporter_user_id, r.reported_user_id, r.reviewed_by_user_id]),
  );

  // Enrich live status for jobs & companies in batch so the queue always reflects current status
  const liveJobStatus = new Map<number, string>();
  const liveCompanyStatus = new Map<number, string>();
  if (params.target_type === "JOB" && rows.length) {
    const jobs = await directusItemsWhereIn<{ job_id: number; status: string }>(
      "vs_job_posting",
      "job_id",
      [...new Set(rows.map((r) => r.target_id))],
      "job_id,status",
    );
    for (const j of jobs) liveJobStatus.set(Number(j.job_id), j.status);
  } else if (params.target_type === "COMPANY" && rows.length) {
    const companies = await directusItemsWhereIn<{
      company_id: number;
      verification_status: string;
      is_public: number | boolean;
      is_active: number | boolean;
    }>(
      "vs_company",
      "company_id",
      [...new Set(rows.map((r) => r.target_id))],
      "company_id,verification_status,is_public,is_active",
    );
    for (const c of companies) {
      liveCompanyStatus.set(
        Number(c.company_id),
        !c.is_active ? "INACTIVE" : !c.is_public ? `${c.verification_status} (Hidden)` : c.verification_status,
      );
    }
  }

  const items: ContentReportItem[] = rows.map((row) => {
    const meta = targetMetaFromSnapshot(row);
    const reportedUser = row.reported_user_id ? users.get(row.reported_user_id) ?? null : null;
    const liveStatus =
      row.target_type === "JOB"
        ? liveJobStatus.get(row.target_id) ?? "Deleted"
        : row.target_type === "COMPANY"
          ? liveCompanyStatus.get(row.target_id) ?? "Deleted"
          : reportedUser?.status ?? meta.status;
    return {
      ...row,
      reporter: row.reporter_user_id ? users.get(row.reporter_user_id) ?? null : null,
      reported_user: reportedUser,
      moderator: row.reviewed_by_user_id ? users.get(row.reviewed_by_user_id) ?? null : null,
      target_title: meta.title,
      target_subtitle: meta.subtitle,
      target_status: liveStatus,
      target_url: meta.url,
    };
  });

  return { items, counts, total };
}

export async function readContentReportRow(reportId: number): Promise<ContentReportRow> {
  const [row] = await directusItems<ContentReportRow>(CONTENT_REPORT_COLLECTION, {
    query: `filter[report_id][_eq]=${reportId}&limit=1`,
  });
  if (!row) throw notFound("Report not found.");
  return row;
}

export async function fetchContentReportDetailRepo(reportId: number): Promise<ContentReportDetail> {
  const row = await readContentReportRow(reportId);
  const [users, live, checks] = await Promise.all([
    fetchUsers([row.reporter_user_id, row.reported_user_id, row.reviewed_by_user_id]),
    row.target_type === "JOB"
      ? captureJobSnapshot(row.target_id).then((r) => r?.snapshot ?? null)
      : row.target_type === "COMPANY"
        ? captureCompanySnapshot(row.target_id).then((r) => r?.snapshot ?? null)
        : captureProfileSnapshot(row.target_id).then((r) => r?.snapshot ?? null),
    row.target_type === "JOB"
      ? directusItems<JobPolicyCheckRow>("vs_job_policy_check", {
          query: new URLSearchParams({
            filter: JSON.stringify({
              _or: [{ report_id: { _eq: reportId } }, { job_id: { _eq: row.target_id } }],
            }),
            sort: "-check_id",
            limit: "1",
          }).toString(),
        }).catch(() => [] as JobPolicyCheckRow[])
      : Promise.resolve([] as JobPolicyCheckRow[]),
  ]);

  const meta = targetMetaFromSnapshot(row);
  const reportedUser = row.reported_user_id ? users.get(row.reported_user_id) ?? null : null;

  return {
    ...row,
    reporter: row.reporter_user_id ? users.get(row.reporter_user_id) ?? null : null,
    reported_user: reportedUser,
    moderator: row.reviewed_by_user_id ? users.get(row.reviewed_by_user_id) ?? null : null,
    target_title: meta.title,
    target_subtitle: meta.subtitle,
    target_status:
      live && typeof live.status === "string"
        ? live.status
        : live && typeof live.verification_status === "string"
          ? String(live.verification_status)
          : reportedUser?.status ?? meta.status,
    target_url: meta.url,
    live_content: live,
    policy_check: checks[0] ?? null,
  };
}

export async function createContentReportRepo(params: {
  target_type: ContentTargetType;
  target_id: number;
  reason_code: string;
  report_details: string | null;
  reporter_user_id: number;
}): Promise<{
  report_id: number;
  reference_no: string;
  target_title: string;
  target_type: ContentTargetType;
  company_id: number | null;
  reported_user_id: number | null;
}> {
  const target = await resolveReportableContent(params.target_type, params.target_id, params.reporter_user_id);
  const key = openReportKey("USER", params.target_type, params.target_id, params.reporter_user_id);
  const prefix = reportRefPrefixForContent(target.target_type);

  // Fast pre-check for duplicate open report from this user on the same target
  const existing = await directusItems<{ report_id: number; reference_no?: string | null }>(CONTENT_REPORT_COLLECTION, {
    query: new URLSearchParams({
      filter: JSON.stringify({ open_report_key: { _eq: key } }),
      fields: "report_id,reference_no",
      limit: "1",
    }).toString(),
  }).catch(() =>
    directusItems<{ report_id: number }>(CONTENT_REPORT_COLLECTION, {
      query: new URLSearchParams({
        filter: JSON.stringify({ open_report_key: { _eq: key } }),
        fields: "report_id",
        limit: "1",
      }).toString(),
    }),
  );
  if (existing[0]?.report_id) {
    const existingId = Number(existing[0].report_id);
    const existingRef = formatReportReference(
      "reference_no" in existing[0] ? existing[0].reference_no : null,
      prefix,
      existingId,
    );
    throw new HttpError(
      409,
      "You already have an open report for this item. Track its status in My Reports.",
      { report_id: existingId, reference_no: existingRef },
    );
  }

  const now = getPHTimeString();
  const referenceNo = generateReportReferenceNo(prefix);
  const payload: Record<string, unknown> = {
    reference_no: referenceNo,
    target_type: target.target_type,
    target_id: target.target_id,
    target_subtype: target.target_subtype,
    source: "USER",
    reporter_user_id: params.reporter_user_id,
    reported_user_id: target.reported_user_id,
    company_id: target.company_id,
    reason_code: params.reason_code,
    severity: defaultSeverityForReason(params.reason_code),
    report_details: params.report_details,
    content_snapshot: target.snapshot,
    status: "PENDING",
    open_report_key: key,
    created_at: now,
    updated_at: now,
  };
  try {
    let res: { data?: { report_id?: number; reference_no?: string | null } };
    try {
      res = await directusRequest<{ data?: { report_id?: number; reference_no?: string | null } }>(
        `/items/${CONTENT_REPORT_COLLECTION}`,
        { method: "POST", body: payload },
      );
    } catch (insertErr) {
      if (
        insertErr instanceof DirectusError &&
        /reference_no/i.test(insertErr.message) &&
        !/RECORD_NOT_UNIQUE|Duplicate entry/i.test(insertErr.message)
      ) {
        delete payload.reference_no;
        res = await directusRequest<{ data?: { report_id?: number } }>(
          `/items/${CONTENT_REPORT_COLLECTION}`,
          { method: "POST", body: payload },
        );
      } else {
        throw insertErr;
      }
    }
    const reportId = Number(res?.data?.report_id);
    if (!reportId) throw new HttpError(502, "Could not confirm your report submission.");
    const savedRef = formatReportReference(
      res?.data?.reference_no ?? (payload.reference_no as string | undefined),
      prefix,
      reportId,
    );
    return {
      report_id: reportId,
      reference_no: savedRef,
      target_title: target.title,
      target_type: target.target_type,
      company_id: target.company_id,
      reported_user_id: target.reported_user_id,
    };
  } catch (err) {
    if (
      err instanceof DirectusError &&
      /RECORD_NOT_UNIQUE|Duplicate entry|uq_content_report_open|open_report_key/i.test(err.message)
    ) {
      throw new HttpError(
        409,
        "You already have an open report for this item. Track its status in My Reports.",
      );
    }
    throw err;
  }
}

export async function patchContentReportRepo(
  row: ContentReportRow,
  data: ReportUpdate,
) {
  const isTerminal = data.status === "ACTIONED" || data.status === "DISMISSED";
  const apply = (payload: Record<string, unknown>) =>
    directusItems<ContentReportRow>(CONTENT_REPORT_COLLECTION, {
      method: "PATCH",
      query: "fields=report_id,status",
      body: {
        query: { filter: { report_id: { _eq: row.report_id }, status: { _eq: row.status } } },
        data: {
          ...payload,
          ...(isTerminal ? { open_report_key: null } : {}),
        },
      },
    });

  let updated: ContentReportRow[];
  try {
    updated = await apply({ ...data });
  } catch (err) {
    if (err instanceof DirectusError && /review_decision|admin_response/i.test(err.message)) {
      const fallback = { ...data };
      delete fallback.review_decision;
      delete fallback.admin_response;
      updated = await apply(fallback);
    } else {
      throw err;
    }
  }
  if (updated.length !== 1 || updated[0].status !== data.status) {
    throw new HttpError(409, "This report changed. Refresh the queue before continuing.");
  }
}

async function readUserRowsWithOptionalResponse<T>(
  collection: string,
  userId: number,
  baseFields: string,
): Promise<T[]> {
  const buildQuery = (fields: string) =>
    new URLSearchParams({
      filter: JSON.stringify({ reporter_user_id: { _eq: userId } }),
      fields,
      sort: "-created_at,-report_id",
      limit: "100",
    }).toString();

  try {
    return await directusItems<T>(collection, {
      query: buildQuery(`${baseFields},reference_no,review_decision,admin_response`),
    });
  } catch (err) {
    if (err instanceof DirectusError && /reference_no|review_decision|admin_response/i.test(err.message)) {
      return await directusItems<T>(collection, {
        query: buildQuery(`${baseFields},review_decision,admin_response`),
      })
        .catch(() => directusItems<T>(collection, { query: buildQuery(baseFields) }))
        .catch(() => [] as T[]);
    }
    return [];
  }
}

/**
 * Returns the authenticated user's own submitted reports across all 5 target types
 * (Jobs, Companies, Profiles, Messages/Conversations, Company Reviews).
 * Strictly scoped to `reporter_user_id === userId` and strips all admin internal remarks.
 */
export async function fetchUserReportsRepo(userId: number): Promise<MyReportSummary[]> {
  const [contentRows, messageRows, reviewRows] = await Promise.all([
    readUserRowsWithOptionalResponse<ContentReportRow>(
      CONTENT_REPORT_COLLECTION,
      userId,
      "report_id,target_type,target_id,target_subtype,reason_code,report_details,content_snapshot,status,created_at,reviewed_at",
    ),
    readUserRowsWithOptionalResponse<MessageRow>(
      "vs_message_report",
      userId,
      "report_id,report_scope,conversation_id,reported_user_id,reason_code,report_details,status,created_at,reviewed_at",
    ),
    readUserRowsWithOptionalResponse<ReviewRow>(
      "vs_company_review_report",
      userId,
      "report_id,review_id,reason_code,report_details,status,created_at,reviewed_at",
    ),
  ]);

  const [reportedUsers, reviews] = await Promise.all([
    messageRows.length
      ? fetchUsers(messageRows.map((m) => m.reported_user_id))
      : Promise.resolve(new Map()),
    reviewRows.length
      ? directusItemsWhereIn<{ review_id: number; review_title: string | null; company_id: number }>(
          "vs_company_review",
          "review_id",
          [...new Set(reviewRows.map((r) => r.review_id))],
          "review_id,review_title,company_id",
        )
      : Promise.resolve([]),
  ]);

  const companies = reviews.length
    ? await directusItemsWhereIn<{ company_id: number; company_name: string }>(
        "vs_company",
        "company_id",
        [...new Set(reviews.map((r) => r.company_id))],
        "company_id,company_name",
      )
    : [];
  const companyMap = new Map(companies.map((c) => [Number(c.company_id), c.company_name]));
  const reviewMap = new Map(
    reviews.map((r) => [
      Number(r.review_id),
      [r.review_title, companyMap.get(Number(r.company_id))].filter(Boolean).join(" · ") || `Review #${r.review_id}`,
    ]),
  );

  const items: MyReportSummary[] = [
    ...contentRows.map((row) => {
      const meta = targetMetaFromSnapshot(row);
      const ref = formatReportReference(row.reference_no, reportRefPrefixForContent(row.target_type), row.report_id);
      return {
        id: ref,
        reference_no: ref,
        report_id: Number(row.report_id),
        target_type: row.target_type,
        target_title: meta.title,
        reason_code: row.reason_code,
        reason_label: contentReasonLabel(row.target_type, row.reason_code),
        report_details: row.report_details,
        status: row.status,
        review_decision: row.review_decision ?? null,
        admin_response: row.admin_response ?? null,
        created_at: row.created_at,
        reviewed_at: row.reviewed_at,
      };
    }),
    ...messageRows.map((row) => {
      const targetUser = reportedUsers.get(row.reported_user_id);
      const name = targetUser
        ? [targetUser.user_fname, targetUser.user_lname].filter(Boolean).join(" ") || `Conversation #${row.conversation_id}`
        : `Conversation #${row.conversation_id}`;
      const isConversation = row.report_scope === "CONVERSATION";
      const ref = formatReportReference(row.reference_no, isConversation ? "CNV" : "MSG", row.report_id);
      return {
        id: ref,
        reference_no: ref,
        report_id: Number(row.report_id),
        target_type: isConversation ? ("CONVERSATION" as const) : ("MESSAGE" as const),
        target_title: name,
        reason_code: row.reason_code,
        reason_label: MESSAGE_REASON_META[row.reason_code] ?? ALL_CONTENT_REASON_META[row.reason_code] ?? row.reason_code,
        report_details: row.report_details,
        status: row.status,
        review_decision: row.review_decision ?? null,
        admin_response: row.admin_response ?? null,
        created_at: row.created_at,
        reviewed_at: row.reviewed_at,
      };
    }),
    ...reviewRows.map((row) => {
      const ref = formatReportReference(row.reference_no, "REV", row.report_id);
      return {
        id: ref,
        reference_no: ref,
        report_id: Number(row.report_id),
        target_type: "REVIEW" as const,
        target_title: reviewMap.get(Number(row.review_id)) || `Company review #${row.review_id}`,
        reason_code: row.reason_code,
        reason_label: REVIEW_REASON_META[row.reason_code] ?? row.reason_code,
        report_details: row.report_details,
        status: row.status,
        review_decision: row.review_decision ?? null,
        admin_response: row.admin_response ?? null,
        created_at: row.created_at,
        reviewed_at: row.reviewed_at,
      };
    }),
  ];

  return items.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.report_id - a.report_id);
}
