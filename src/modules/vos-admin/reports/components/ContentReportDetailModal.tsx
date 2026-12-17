import Link from "next/link";
import { Bot, ExternalLink, ShieldAlert } from "lucide-react";
import { sanitizeHtml } from "@/lib/sanitize-html";
import type { ContentReportDetail } from "../types/reports.types";
import type { useContentReports } from "../hooks/useContentReports";
import {
  CONTENT_ACTION_BY_TARGET,
  CONTENT_TARGET_META,
  PROFILE_SUBTYPE_META,
  contentReasonLabel,
} from "../services/report-catalog";
import { DecisionDialog } from "./DecisionDialog";
import { SeverityBadge, SourceBadge, Tag, userName } from "./ReportQueue";

const SNAPSHOT_LABELS: Record<string, string> = {
  job_title: "Job title",
  company_name: "Company",
  job_category: "Category",
  job_type: "Employment type",
  work_arrangement: "Work setup",
  job_location: "Location",
  salary_type: "Salary type",
  salary_min: "Salary min",
  salary_max: "Salary max",
  currency: "Currency",
  experience_level: "Experience level",
  job_description: "Description",
  job_responsibilities: "Responsibilities",
  job_qualifications: "Qualifications",
  screening_questions: "Screening questions",
  status: "Status",
  company_legal_name: "Legal name",
  company_website: "Website",
  company_email: "Email",
  company_location: "Location",
  company_description: "Description",
  company_mission: "Mission",
  company_vision: "Vision",
  verification_status: "Verification status",
  is_public: "Public listing",
  is_active: "Active",
  profile_type: "Profile type",
  full_name: "Full name",
  user_position: "Position",
  headline: "Headline",
  summary: "Summary",
  expected_salary: "Expected salary",
  profile_visibility: "Visibility",
  school_name: "School",
  account_status: "Account status",
};

const HIDDEN_KEYS = new Set([
  "job_id",
  "company_id",
  "company_code",
  "user_id",
  "school_id",
  "salary_negotiable",
]);

const RICH_TEXT_KEYS = new Set([
  "job_description",
  "job_responsibilities",
  "job_qualifications",
  "company_description",
  "company_mission",
  "company_vision",
  "summary",
]);

const HTML_TAG_RE = /<(p|ul|ol|li|b|strong|i|em|u|br|div|h[1-6]|blockquote)\b[^>]*>/i;

function formatValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (Array.isArray(val)) return val.length ? val.map((v) => String(v)).join("\n") : "—";
  return String(val);
}

function SnapshotFieldValue({ fieldKey, val }: { fieldKey: string; val: unknown }) {
  if (val === null || val === undefined || val === "") {
    return <p className="text-muted-foreground">—</p>;
  }
  if (Array.isArray(val)) {
    const items = val.map((v) => String(v).trim()).filter(Boolean);
    if (!items.length) return <p className="text-muted-foreground">—</p>;
    return (
      <ul className="list-disc space-y-1 pl-4 text-foreground wrap-anywhere">
        {items.map((entry, idx) => (
          <li key={idx}>{entry}</li>
        ))}
      </ul>
    );
  }
  if (typeof val === "string" && RICH_TEXT_KEYS.has(fieldKey) && HTML_TAG_RE.test(val)) {
    const clean = sanitizeHtml(val).trim();
    if (!clean) return <p className="text-muted-foreground">—</p>;
    return (
      <div
        className="space-y-1.5 leading-relaxed text-foreground wrap-anywhere [&_a]:text-primary [&_a]:underline [&_b]:font-semibold [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:italic [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:leading-relaxed [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
        dangerouslySetInnerHTML={{ __html: clean }}
      />
    );
  }
  return <p className="whitespace-pre-wrap wrap-anywhere text-foreground">{formatValue(val)}</p>;
}

export function ContentReportDetailModal({
  item,
  queue,
}: {
  item: ContentReportDetail;
  queue: ReturnType<typeof useContentReports>;
}) {
  const snapshot = item.content_snapshot ?? {};
  const live = item.live_content;
  const keys = Object.keys(snapshot).filter((k) => !HIDDEN_KEYS.has(k));
  const targetLabel =
    item.target_type === "PROFILE" && item.target_subtype
      ? `${PROFILE_SUBTYPE_META[item.target_subtype]} profile report`
      : `${CONTENT_TARGET_META[item.target_type]} report`;

  return (
    <DecisionDialog
      item={item}
      queue={queue}
      actions={CONTENT_ACTION_BY_TARGET[item.target_type]}
      reason={contentReasonLabel(item.target_type, item.reason_code)}
      title={targetLabel}
    >
      {() => (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={item.severity} />
            <SourceBadge source={item.source} />
           
            
          </div>

          {item.source === "AI_POLICY_CHECK" && (
            <div className="space-y-2 rounded-xl border border-purple-500/30 bg-purple-500/5 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-purple-700 dark:text-purple-300">
                  <Bot className="size-4" /> Automated AI Policy Check
                </span>
                {item.ai_policy_score !== null && (
                  <Tag>Risk score: {item.ai_policy_score}/100</Tag>
                )}
              </div>
              {item.ai_policy_flags?.summary && (
                <p className="text-foreground wrap-anywhere">{item.ai_policy_flags.summary}</p>
              )}
              {!!item.ai_policy_flags?.matched_rules?.length && (
                <div className="flex flex-wrap gap-1.5">
                  {item.ai_policy_flags.matched_rules.map((rule) => (
                    <span
                      key={rule}
                      className="inline-flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-0.5 font-medium text-red-700 dark:text-red-300"
                    >
                      <ShieldAlert className="size-3" />
                      {rule.replaceAll("_", " ")}
                    </span>
                  ))}
                </div>
              )}
              {item.ai_policy_flags?.model_id && (
                <p className="text-[11px] text-muted-foreground">Model: {item.ai_policy_flags.model_id}</p>
              )}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1 rounded-xl border p-3 text-xs">
              <p className="text-muted-foreground">
                {item.source === "AI_POLICY_CHECK" ? "Source" : `Reporter · #${item.reporter_user_id}`}
              </p>
              <p className="text-sm font-semibold">
                {item.source === "AI_POLICY_CHECK"
                  ? "Automated Policy Screening"
                  : userName(item.reporter, item.reporter_user_id)}
              </p>
              {item.reporter?.user_email && <p>{item.reporter.user_email}</p>}
              {item.reporter?.status && <p className="text-muted-foreground">{item.reporter.status}</p>}
            </div>

            <div className="space-y-1 rounded-xl border p-3 text-xs">
              <p className="text-muted-foreground">
                {item.reported_user_id ? `Account owner · #${item.reported_user_id}` : "Account owner"}
              </p>
              <p className="text-sm font-semibold">
                {item.reported_user_id
                  ? userName(item.reported_user, item.reported_user_id)
                  : "No active owner linked"}
              </p>
              {item.reported_user?.user_email && <p>{item.reported_user.user_email}</p>}
              {item.reported_user?.status && (
                <p className="text-muted-foreground">{item.reported_user.status}</p>
              )}
              {item.reported_user_id && (
                <Link
                  className="text-primary underline"
                  target="_blank"
                  href="/linkbridge/admin/account-status"
                >
                  Account status
                </Link>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Content Snapshot vs. Current Live Content</h3>
              {!live && (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                  Live record is unavailable or deleted — showing captured snapshot
                </span>
              )}{item.target_url && (
              <Link
                target="_blank"
                href={item.target_url}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary underline underline-offset-4"
              >
                Open live {CONTENT_TARGET_META[item.target_type].toLowerCase()}
                <ExternalLink className="size-3" />
              </Link>
            )}
            </div>
            <div className="divide-y rounded-xl border bg-muted/20">
              {keys.map((key) => {
                const snapText = formatValue(snapshot[key]);
                const liveText = live ? formatValue(live[key]) : null;
                const changed = live !== null && snapText !== liveText;
                return (
                  <div key={key} className="space-y-1.5 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-muted-foreground">
                        {SNAPSHOT_LABELS[key] ?? key.replaceAll("_", " ")}
                      </span>
                      {changed && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          Edited since report
                        </span>
                      )}
                    </div>
                    {changed ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-2.5">
                          <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                            Captured at report time
                          </p>
                          <SnapshotFieldValue fieldKey={key} val={snapshot[key]} />
                        </div>
                        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5">
                          <p className="mb-1 text-[11px] font-medium text-muted-foreground">Current live</p>
                          <SnapshotFieldValue fieldKey={key} val={live?.[key]} />
                        </div>
                      </div>
                    ) : (
                      <SnapshotFieldValue fieldKey={key} val={snapshot[key]} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </DecisionDialog>
  );
}
