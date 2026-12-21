import { TableCell } from "@/components/ui/table";
import type { ContentTargetType } from "../types/reports.types";
import { useContentReports } from "../hooks/useContentReports";
import {
  CONTENT_REASON_BY_TARGET,
  PROFILE_SUBTYPE_META,
  contentReasonLabel,
} from "../services/report-catalog";
import { ContentReportDetailModal } from "./ContentReportDetailModal";
import { ReportQueue, SeverityBadge, SourceBadge, Tag, userName } from "./ReportQueue";

const TARGET_LABEL: Record<ContentTargetType, string> = {
  JOB: "Job posting",
  COMPANY: "Company",
  PROFILE: "Profile",
};

export function ContentReportsTab({
  targetType,
  revision,
}: {
  targetType: ContentTargetType;
  revision: number;
}) {
  const queue = useContentReports(targetType, revision);
  const reasons =
    targetType === "JOB"
      ? { ...CONTENT_REASON_BY_TARGET.JOB, AI_POLICY_FLAG: "AI Policy Check Flag" }
      : CONTENT_REASON_BY_TARGET[targetType];

  const columns =
    targetType === "JOB"
      ? ["Severity", "Source", TARGET_LABEL[targetType], "Owner", "Reporter", "Reason"]
      : ["Severity", TARGET_LABEL[targetType], "Account owner", "Reporter", "Reason"];

  return (
    <>
      <ReportQueue
        queue={queue}
        reasons={reasons}
        columns={columns}
        showSeverity
        showSource={targetType === "JOB"}
        searchPlaceholder={`Search ${TARGET_LABEL[targetType].toLowerCase()} reports by name, email, details or reference no.`}
      >
        {(item) => (
          <>
            <TableCell>
              <SeverityBadge severity={item.severity} />
            </TableCell>
            {targetType === "JOB" && (
              <TableCell>
                <SourceBadge source={item.source} />
              </TableCell>
            )}
            <TableCell className="min-w-44 max-w-64 whitespace-normal">
              <div className="line-clamp-2 font-medium wrap-anywhere">{item.target_title}</div>
              <div className="mt-0.5 text-xs text-muted-foreground wrap-anywhere">
                {[
                  item.target_subtype ? PROFILE_SUBTYPE_META[item.target_subtype] : null,
                  item.target_subtitle,
                  item.target_status ? `Status: ${item.target_status}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </TableCell>
            <TableCell>
              {item.reported_user_id ? userName(item.reported_user, item.reported_user_id) : "—"}
            </TableCell>
            <TableCell>
              {item.source === "AI_POLICY_CHECK"
                ? "AI Policy Check"
                : userName(item.reporter, item.reporter_user_id)}
            </TableCell>
            <TableCell>
              <Tag>{contentReasonLabel(item.target_type, item.reason_code)}</Tag>
            </TableCell>
          </>
        )}
      </ReportQueue>
      {queue.detail && (
        <ContentReportDetailModal
          key={queue.detail.report_id}
          item={queue.detail}
          queue={queue}
        />
      )}
    </>
  );
}
