import { TableCell } from "@/components/ui/table";
import { useMessageReports } from "../hooks/useMessageReports";
import { MESSAGE_REASON_META } from "../services/reports.helpers";
import { MessageReportDetailModal } from "./MessageReportDetailModal";
import { ReportQueue, Tag, userName } from "./ReportQueue";

export function MessageReportsTab({ revision }: { revision: number }) {
  const queue = useMessageReports(revision);
  return <>
    <ReportQueue queue={queue} reasons={MESSAGE_REASON_META} messages
      columns={["Scope", "Reported user", "Reporter", "Reason", "Message preview"]}>
      {item => <>
        <TableCell><Tag>{item.report_scope === "MESSAGE" ? "Chat bubble" : "Conversation"}</Tag></TableCell>
        <TableCell className="font-medium">{userName(item.reported_user, item.reported_user_id)}</TableCell>
        <TableCell>{userName(item.reporter, item.reporter_user_id)}</TableCell>
        <TableCell><Tag>{MESSAGE_REASON_META[item.reason_code]}</Tag></TableCell>
        <TableCell className="min-w-48 max-w-72 whitespace-normal text-muted-foreground">
          <div className="line-clamp-2 wrap-anywhere">{item.preview || "No text"}</div>
        </TableCell>
      </>}
    </ReportQueue>
    {queue.detail && <MessageReportDetailModal key={queue.detail.report_id} item={queue.detail} queue={queue} />}
  </>;
}
