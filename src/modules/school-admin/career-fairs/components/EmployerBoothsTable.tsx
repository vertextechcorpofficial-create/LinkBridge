// src/modules/school-admin/career-fairs/components/EmployerBoothsTable.tsx
"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Briefcase, Building2, Check, Copy, Link2, Plus, X } from "lucide-react";
import type {
  CareerFairBoothItem,
  CareerFairEmployerInviteItem,
  CareerFairEmployerInviteStatus,
  CareerFairEventWithStats,
} from "../types/career-fairs.types";
import { BoothStatusBadge } from "./EventStatusBadge";
import {
  CAREER_FAIR_PAGE_SIZE,
  ListPaginationBar,
  paginateList,
} from "./ListPaginationBar";

interface EmployerBoothsTableProps {
  event: CareerFairEventWithStats;
  booths: CareerFairBoothItem[];
  invites: CareerFairEmployerInviteItem[];
  isLoading: boolean;
  isMutating: boolean;
  onOpenInvite: () => void;
  onApprove: (boothId: number) => Promise<boolean>;
  onWithdraw: (boothId: number, reason: string) => Promise<boolean>;
  onRevokeInvite: (inviteId: number) => Promise<boolean>;
}

const INVITE_STATUS_BADGE: Record<
  CareerFairEmployerInviteStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Pending Confirmation",
    className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
  },
  ACCEPTED: {
    label: "Accepted",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  },
  DECLINED: {
    label: "Declined",
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
  REVOKED: {
    label: "Revoked",
    className: "bg-muted text-muted-foreground border-border",
  },
  EXPIRED: {
    label: "Expired",
    className: "bg-muted text-muted-foreground border-border",
  },
};

export function EmployerBoothsTable({
  event,
  booths,
  invites,
  isLoading,
  isMutating,
  onOpenInvite,
  onApprove,
  onWithdraw,
  onRevokeInvite,
}: EmployerBoothsTableProps) {
  const [withdrawingBoothId, setWithdrawingBoothId] = useState<number | null>(null);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [invitePage, setInvitePage] = useState(1);
  const [boothPage, setBoothPage] = useState(1);
  const isTerminal =
    event.event_status === "COMPLETED" || event.event_status === "CANCELLED";

  const handleConfirmWithdraw = async (boothId: number) => {
    if (withdrawReason.trim().length < 3) return;
    const ok = await onWithdraw(boothId, withdrawReason.trim());
    if (ok) {
      setWithdrawingBoothId(null);
      setWithdrawReason("");
    }
  };

  const handleCopyInviteLink = async (token: string, companyName: string) => {
    const path = `/linkbridge/client/career-fairs/invites/${token}`;
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success(`Copied invite confirmation link for ${companyName}.`);
    } catch {
      toast.error("Could not copy link to clipboard.");
    }
  };

  const unconfirmedInvites = invites.filter((inv) => inv.invite_status !== "ACCEPTED");
  const pagedInvites = paginateList(unconfirmedInvites, invitePage, CAREER_FAIR_PAGE_SIZE);
  const pagedBooths = paginateList(booths, boothPage, CAREER_FAIR_PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-foreground">
            Employer Invitations & Confirmed Booths
          </h4>
          <p className="text-xs text-muted-foreground">
            {event.max_booths
              ? `Confirmed booth capacity: ${event.turnout.approvedBooths + event.turnout.activeBooths} / ${event.max_booths}`
              : "Booth records are created only after an employer confirms their invitation."}
          </p>
        </div>

        {!isTerminal && (
          <Button size="sm" onClick={onOpenInvite} className="gap-1.5 rounded-xl">
            <Plus className="w-4 h-4" />
            Invite Employers
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-muted-foreground rounded-xl border border-border">
          Loading employer invitations and booths...
        </div>
      ) : (
        <>
          {unconfirmedInvites.length > 0 && (
            <div className="space-y-2.5">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-amber-500" />
                Employer Invitations ({unconfirmedInvites.length})
              </h5>
              {pagedInvites.pageItems.map((inv) => {
                const badge = INVITE_STATUS_BADGE[inv.invite_status] ?? INVITE_STATUS_BADGE.PENDING;
                const isPending = inv.invite_status === "PENDING";

                return (
                  <div
                    key={inv.invite_id}
                    className="p-3.5 rounded-xl border border-border/80 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-foreground truncate">
                          {inv.company_name}
                        </span>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-semibold rounded-full ${badge.className}`}
                        >
                          {badge.label}
                        </Badge>
                        <Badge variant="outline" className="text-[11px] gap-1">
                          <Briefcase className="w-3 h-3 text-primary" />
                          {inv.active_jobs_count} Active Job{inv.active_jobs_count === 1 ? "" : "s"}
                        </Badge>
                      </div>
                      {inv.invitation_note && (
                        <p className="text-xs text-muted-foreground truncate">
                          Note: {inv.invitation_note}
                        </p>
                      )}
                      {inv.decline_reason && (
                        <p className="text-xs text-destructive">
                          Decline reason: {inv.decline_reason}
                        </p>
                      )}
                    </div>

                    {isPending && !isTerminal && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void handleCopyInviteLink(inv.invite_token, inv.company_name)
                          }
                          className="h-8 gap-1 text-xs rounded-lg"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Copy Link
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isMutating}
                          onClick={() => void onRevokeInvite(inv.invite_id)}
                          className="h-8 gap-1 text-xs rounded-lg text-destructive hover:text-destructive"
                        >
                          <X className="w-3.5 h-3.5" />
                          Revoke
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              <ListPaginationBar
                page={pagedInvites.safePage}
                pageSize={CAREER_FAIR_PAGE_SIZE}
                total={unconfirmedInvites.length}
                onPageChange={setInvitePage}
              />
            </div>
          )}

          <div className="space-y-2.5">
            <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-primary" />
              Confirmed Employer Booths ({booths.length})
            </h5>

            {booths.length === 0 ? (
              <div className="p-8 text-center space-y-2 rounded-xl border border-dashed border-border bg-muted/20">
                <Building2 className="w-8 h-8 text-muted-foreground mx-auto opacity-60" />
                <p className="text-sm font-medium text-foreground">No confirmed booths yet</p>
                <p className="text-xs text-muted-foreground">
                  Once invited employers confirm their participation link, their booth will appear here.
                </p>
              </div>
            ) : (
              pagedBooths.pageItems.map((booth) => {
                const canApprove =
                  !isTerminal &&
                  (booth.booth_status === "INVITED" || booth.booth_status === "APPLIED");
                const canWithdraw = !isTerminal && booth.booth_status !== "WITHDRAWN";

                return (
                  <div
                    key={booth.booth_id}
                    className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-foreground truncate">
                            {booth.company_name}
                          </span>
                          <BoothStatusBadge status={booth.booth_status} />
                          <Badge variant="outline" className="text-[11px] gap-1">
                            <Briefcase className="w-3 h-3 text-primary" />
                            {booth.active_jobs_count} Active Job
                            {booth.active_jobs_count === 1 ? "" : "s"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Format: {booth.meeting_format} • Queue:{" "}
                          {booth.queue_mode.replace("_", " ")}
                          {booth.onsite_booth_location
                            ? ` • Location: ${booth.onsite_booth_location}`
                            : ""}
                        </p>
                        {booth.withdrawal_reason && (
                          <p className="text-xs text-destructive">
                            Withdrawal reason: {booth.withdrawal_reason}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {canApprove && (
                          <Button
                            size="sm"
                            disabled={isMutating}
                            onClick={() => void onApprove(booth.booth_id)}
                            className="h-8 gap-1 text-xs rounded-lg"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </Button>
                        )}
                        {canWithdraw && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isMutating}
                            onClick={() => {
                              setWithdrawingBoothId(booth.booth_id);
                              setWithdrawReason("");
                            }}
                            className="h-8 gap-1 text-xs rounded-lg text-destructive hover:text-destructive"
                          >
                            <X className="w-3.5 h-3.5" />
                            Withdraw
                          </Button>
                        )}
                      </div>
                    </div>

                    {withdrawingBoothId === booth.booth_id && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-border/60">
                        <Input
                          className="h-8 text-xs flex-1"
                          placeholder="Enter reason for withdrawing this booth..."
                          value={withdrawReason}
                          onChange={(e) => setWithdrawReason(e.target.value)}
                        />
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isMutating || withdrawReason.trim().length < 3}
                            onClick={() => void handleConfirmWithdraw(booth.booth_id)}
                            className="h-8 text-xs"
                          >
                            Confirm
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setWithdrawingBoothId(null)}
                            className="h-8 text-xs"
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <ListPaginationBar
              page={pagedBooths.safePage}
              pageSize={CAREER_FAIR_PAGE_SIZE}
              total={booths.length}
              onPageChange={setBoothPage}
            />
          </div>
        </>
      )}
    </div>
  );
}
