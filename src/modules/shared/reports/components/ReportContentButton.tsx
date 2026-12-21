"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag, Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Textarea } from "@/components/ui/textarea";
import { useAuthSession } from "@/hooks/useAuthSession";
import { cn } from "@/lib/utils";
import type { ContentTargetType } from "@/modules/vos-admin/reports/types/reports.types";
import {
  CONTENT_REASON_BY_TARGET,
  CONTENT_TARGET_META,
  formatReportReference,
  reportRefPrefixForContent,
} from "@/modules/vos-admin/reports/services/report-catalog";

interface ReportContentButtonProps {
  targetType: ContentTargetType;
  targetId: number | string | null | undefined;
  title: string;
  /** Optional owning company ID so employers do not see a report button on their own company/jobs. */
  companyId?: number | string | null;
  iconOnly?: boolean;
  className?: string;
}

function reportsPathForRole(role: string): string {
  if (role === "employer") return "/linkbridge/client/reports";
  if (role === "school") return "/linkbridge/school-admin/reports";
  return "/linkbridge/freelancer/reports";
}

export function ReportContentButton({
  targetType,
  targetId,
  title,
  companyId,
  iconOnly = false,
  className,
}: ReportContentButtonProps) {
  const session = useAuthSession();
  const [open, setOpen] = useState(false);
  const [reasonCode, setReasonCode] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [existingReportRef, setExistingReportRef] = useState<string | null>(null);

  const numericId = Number(targetId);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return null;
  if (session.loading || !session.authenticated || session.isAdmin) return null;
  if (targetType === "PROFILE" && Number(session.userId) === numericId) return null;
  if (
    (targetType === "COMPANY" || targetType === "JOB") &&
    companyId != null &&
    session.companyId != null &&
    Number(companyId) === Number(session.companyId)
  ) {
    return null;
  }

  const label = `Report ${CONTENT_TARGET_META[targetType].toLowerCase()}`;
  const reasonOptions = Object.entries(CONTENT_REASON_BY_TARGET[targetType]).map(([value, text]) => ({
    value,
    label: text,
  }));
  const myReportsHref = reportsPathForRole(session.role);

  function resetAndClose() {
    setOpen(false);
    setReasonCode("");
    setDetails("");
    setExistingReportRef(null);
  }

  async function handleSubmit() {
    if (!reasonCode || submitting) return;
    setSubmitting(true);
    setExistingReportRef(null);
    try {
      const res = await fetch("/api/shared/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_type: targetType,
          target_id: numericId,
          reason_code: reasonCode,
          report_details: details.trim() || null,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (payload?.reference_no || payload?.report_id) {
          setExistingReportRef(
            formatReportReference(
              payload.reference_no,
              reportRefPrefixForContent(targetType),
              payload.report_id,
            ),
          );
        }
        toast.error(payload?.error || "Could not submit your report. Please try again.");
        return;
      }
      const refText = payload?.reference_no ? ` (${payload.reference_no})` : "";
      toast.success(`Report submitted${refText}. You can track it under My Reports.`);
      resetAndClose();
    } catch {
      toast.error("Could not submit your report. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size={iconOnly ? "icon" : "sm"}
        title={label}
        aria-label={label}
        onClick={() => setOpen(true)}
        className={cn(
          "text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
          className,
        )}
      >
        <Flag className="size-4 shrink-0" />
        {!iconOnly && <span>Report</span>}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !submitting) resetAndClose();
        }}
      >
        <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-lg">
          <DialogHeader className="min-w-0 shrink-0">
            <DialogTitle className="flex items-center gap-2 wrap-anywhere">
              <Flag className="size-5 shrink-0 text-destructive" />
              {label}
            </DialogTitle>
            <DialogDescription className="wrap-anywhere">
              Help keep LinkBridge safe. A snapshot of this content will be saved for Trust &amp; Safety review.
            </DialogDescription>
          </DialogHeader>

          <div className="min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden py-2 text-sm wrap-anywhere">
            <div className="max-h-24 overflow-y-auto rounded-lg border bg-muted/40 p-3 font-medium wrap-anywhere">
              {title || `${CONTENT_TARGET_META[targetType]} #${numericId}`}
            </div>

            <div className="min-w-0 space-y-1.5">
              <label className="text-sm font-medium">
                Reason for reporting <span className="text-destructive">*</span>
              </label>
              <SearchableSelect
                options={reasonOptions}
                value={reasonCode}
                onValueChange={setReasonCode}
                disabled={submitting}
                placeholder="Select a reason"
                ariaLabel="Reason for reporting"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <label htmlFor="report-details" className="text-sm font-medium">
                Additional details (optional)
              </label>
              <Textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                disabled={submitting}
                maxLength={2000}
                rows={4}
                className="field-sizing-fixed h-28 max-h-40 min-w-0 resize-none overflow-y-auto wrap-anywhere"
                placeholder="Describe what looks suspicious, misleading, or abusive..."
              />
              <p className="text-right text-xs text-muted-foreground">{details.length} / 2,000</p>
            </div>

            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <LockKeyhole className="size-4 shrink-0" />
              Your identity is kept confidential from the reported party.
            </p>

            {existingReportRef && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                You already have an open report ({existingReportRef}) for this item.{" "}
                <Link
                  href={`${myReportsHref}?report=${encodeURIComponent(existingReportRef)}`}
                  onClick={resetAndClose}
                  className="font-semibold text-primary underline underline-offset-4"
                >
                  View in My Reports
                </Link>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={submitting} onClick={resetAndClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={submitting || !reasonCode}
              onClick={handleSubmit}
            >
              {submitting && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Submit Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
