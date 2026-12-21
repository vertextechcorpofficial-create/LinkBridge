import { directusItems, directusItemsWhereIn, DirectusError } from "@/lib/server/directus";
import { badRequest, HttpError, notFound, toId } from "@/lib/server/route";
import { MESSAGE_REASON_META, REPORT_STATUS_META, REVIEW_REASON_META } from "./reports.helpers";
import type { ReportCounts, ReportFilters, ReportKind, ReportRow, ReportStatus, ReportUser } from "../types/reports.types";

export const collections: Record<ReportKind, string> = {
  messages: "vs_message_report",
  reviews: "vs_company_review_report",
  content: "vs_content_report",
};

export function listParams(query: URLSearchParams, kind: ReportKind): ReportFilters {
  function option(key: string, choices: object) {
    const value = query.get(key)?.toUpperCase() || "";
    if (!value || value === "ALL") return "";
    if (!Object.hasOwn(choices, value)) throw badRequest(`Invalid ${key} filter.`);
    return value;
  }
  return {
    status: option("status", REPORT_STATUS_META),
    reason: option("reason", kind === "messages" ? MESSAGE_REASON_META : REVIEW_REASON_META),
    scope: option("scope", kind === "messages" ? { MESSAGE: true, CONVERSATION: true } : {}),
    q: query.get("q")?.trim().slice(0, 150) || "",
    page: Math.min(1000000, toId(query.get("page")) ?? 1),
    pageSize: Math.min(100, toId(query.get("pageSize")) ?? 20),
  };
}

export async function fetchUsers(ids: (number | null)[]) {
  const rows = await directusItemsWhereIn<ReportUser>("vs_user", "user_id",
    [...new Set(ids.filter((id): id is number => !!id))],
    "user_id,user_email,user_fname,user_lname,status");
  return new Map(rows.map(user => [user.user_id, user]));
}

type Filter = Record<string, unknown>;
export async function countRows(collection: string, field: string, filter: Filter) {
  const [row] = await directusItems<{ count: Record<string, string | number> }>(collection, {
    query: new URLSearchParams({ "aggregate[count]": field, filter: JSON.stringify(filter) }).toString(),
  });
  return Number(row?.count[field] ?? 0);
}
export async function countsFor(kind: ReportKind): Promise<ReportCounts> {
  const rows = await directusItems<{ status: ReportStatus; count: { report_id: string | number } }>(
    collections[kind], { query: "aggregate[count]=report_id&groupBy[]=status" }
  );
  const result = { all: 0, pending: 0, under_review: 0, actioned: 0, dismissed: 0 };
  for (const row of rows) {
    const key = row.status.toLowerCase() as Lowercase<ReportStatus>;
    result[key] = Number(row.count.report_id);
    result.all += result[key];
  }
  return result;
}

function searchFilter(kind: ReportKind, q: string) {
  const text = { _icontains: q };
  const users = ["user_fname", "user_lname", "user_email"].map(field => ({ [field]: text }));
  const or: Filter[] = [
    { reference_no: text },
    { report_details: text },
    ...users.map(filter => ({ reporter_user_id: filter })),
  ];
  if (kind === "messages") {
    or.push(...users.map(filter => ({ reported_user_id: filter })),
      { conversation_id: { job_id: { job_title: text } } });
  } else {
    or.push({ review_id: { review_title: text } }, { review_id: { company_id: { company_name: text } } });
  }
  const id = toId(q.replace(/^#/, ""));
  if (id) or.push({ report_id: { _eq: id } });
  return or;
}

export async function reportRows<T extends ReportRow>(kind: ReportKind, params: ReportFilters): Promise<{ rows: T[]; total: number }> {
  const filter: Filter = {};
  if (params.status) filter.status = { _eq: params.status };
  if (params.reason) filter.reason_code = { _eq: params.reason };
  if (params.scope) filter.report_scope = { _eq: params.scope };
  if (params.q) filter._or = searchFilter(kind, params.q);
  const collection = collections[kind];
  try {
    // Wildcard reads include scope only once Directus knows the column.
    const [rows, total] = await Promise.all([
      directusItems<T>(collection, {
        query: new URLSearchParams({
          filter: JSON.stringify(filter), sort: "-created_at,-report_id",
          limit: String(params.pageSize), offset: String((params.page - 1) * params.pageSize),
        }).toString(),
      }),
      countRows(collection, "report_id", filter),
    ]);
    return { rows, total };
  } catch (err) {
    if (params.q && err instanceof DirectusError && /reference_no/i.test(err.message)) {
      const nextOr = (filter._or as Filter[]).filter((entry) => !("reference_no" in entry));
      const fallbackFilter = { ...filter, _or: nextOr };
      const [rows, total] = await Promise.all([
        directusItems<T>(collection, {
          query: new URLSearchParams({
            filter: JSON.stringify(fallbackFilter), sort: "-created_at,-report_id",
            limit: String(params.pageSize), offset: String((params.page - 1) * params.pageSize),
          }).toString(),
        }),
        countRows(collection, "report_id", fallbackFilter),
      ]);
      return { rows, total };
    }
    if (!params.scope || !(err instanceof DirectusError) || !/report_scope/i.test(err.message)) throw err;
    if (params.scope === "CONVERSATION") return { rows: [], total: 0 };
    return reportRows<T>(kind, { ...params, scope: "" });
  }
}

export async function readReport<T extends ReportRow>(kind: ReportKind, id: number) {
  const [row] = await directusItems<T>(collections[kind], {
    query: `filter[report_id][_eq]=${id}&limit=1`,
  });
  if (!row) throw notFound("Report not found.");
  return row;
}

export type ReportUpdate = Pick<ReportRow, "status" | "reviewed_by_user_id" | "reviewed_at" |
  "resolution_reason" | "updated_at"> & {
    resolution_action: string | null;
    review_decision?: ReportRow["review_decision"];
    admin_response?: string | null;
  };

export async function patchReport(kind: ReportKind, row: ReportRow, data: ReportUpdate) {
  // Only transition from the state we read. In particular a late detail load
  // must never move a resolved report back to UNDER_REVIEW.
  const apply = (payload: Record<string, unknown>) =>
    directusItems<ReportRow>(collections[kind], {
      method: "PATCH", query: "fields=report_id,status",
      body: { query: { filter: { report_id: { _eq: row.report_id }, status: { _eq: row.status } } }, data: payload },
    });

  let updated: ReportRow[];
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
