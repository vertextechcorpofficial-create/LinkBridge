// src/modules/school-admin/career-fairs/components/StudentCohortInvitePanel.tsx
"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Send, Users } from "lucide-react";
import type {
  CareerFairEventWithStats,
  StudentCohortOverview,
} from "../types/career-fairs.types";
import {
  CAREER_FAIR_PAGE_SIZE,
  ListPaginationBar,
  paginateList,
} from "./ListPaginationBar";

interface StudentCohortInvitePanelProps {
  event: CareerFairEventWithStats;
  overview: StudentCohortOverview | null;
  isLoading: boolean;
  isDispatching: boolean;
  onDispatchInvites: () => Promise<boolean>;
}

export function StudentCohortInvitePanel({
  event,
  overview,
  isLoading,
  isDispatching,
  onDispatchInvites,
}: StudentCohortInvitePanelProps) {
  const [page, setPage] = useState(1);

  const canDispatch =
    event.event_status !== "DRAFT" &&
    event.event_status !== "COMPLETED" &&
    event.event_status !== "CANCELLED" &&
    (overview?.newlyInvitableCount ?? 0) > 0;

  if (isLoading && !overview) {
    return (
      <div className="p-8 text-center text-xs text-muted-foreground rounded-xl border border-border">
        Loading registered student cohort summary...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="p-8 text-center text-xs text-muted-foreground rounded-xl border border-border">
        Unable to load student cohort data.
      </div>
    );
  }

  const paged = paginateList(overview.cohortBreakdown, page, CAREER_FAIR_PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-border/80 bg-card/60">
          <p className="text-[11px] text-muted-foreground">Eligible Registered</p>
          <p className="text-xl font-bold text-foreground">{overview.eligibleRegisteredCount}</p>
        </div>
        <div className="p-3.5 rounded-xl border border-border/80 bg-card/60">
          <p className="text-[11px] text-muted-foreground">Invited</p>
          <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
            {overview.turnout.invitedStudents}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-border/80 bg-card/60">
          <p className="text-[11px] text-muted-foreground">Registered RSVPs</p>
          <p className="text-xl font-bold text-sky-600 dark:text-sky-400">
            {overview.turnout.registeredStudents}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-border/80 bg-card/60">
          <p className="text-[11px] text-muted-foreground">Attended</p>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {overview.turnout.attendedStudents}
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl border border-border/80 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">
            Ready to Invite: {overview.newlyInvitableCount} Registered Student
            {overview.newlyInvitableCount === 1 ? "" : "s"}
          </p>
          <p className="text-xs text-muted-foreground">
            {overview.alreadyInvitedOrRegisteredCount} already invited/RSVP&apos;d •{" "}
            {overview.skippedUnregisteredCount} unregistered roster student
            {overview.skippedUnregisteredCount === 1 ? "" : "s"} excluded.
            {event.event_status === "DRAFT"
              ? " Publish the event first to send cohort invitations."
              : ""}
          </p>
        </div>

        <Button
          size="sm"
          disabled={!canDispatch || isDispatching}
          onClick={() => void onDispatchInvites()}
          className="gap-1.5 rounded-xl shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          {isDispatching
            ? "Sending..."
            : `Invite Cohort (${overview.newlyInvitableCount})`}
        </Button>
      </div>

      <div className="space-y-2.5">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Cohort Breakdown by Program & School Year ({overview.cohortBreakdown.length})
        </h4>

        {overview.cohortBreakdown.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
            <Users className="w-6 h-6 mx-auto mb-1 opacity-60" />
            No registered students match the current event cohort filters.
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {paged.pageItems.map((g) => {
                const pct =
                  g.eligible_count > 0
                    ? Math.round(
                        ((g.eligible_count - g.uninvited_count) / g.eligible_count) * 100
                      )
                    : 0;
                return (
                  <div
                    key={g.group_key}
                    className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {g.course_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {g.school_year}
                          {g.alumni_count > 0 && (
                            <Badge variant="outline" className="ml-2 text-[10px]">
                              {g.alumni_count} Alumni
                            </Badge>
                          )}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-foreground shrink-0">
                        {g.eligible_count}
                        <span className="text-[11px] font-normal text-muted-foreground">
                          {" "}
                          eligible
                        </span>
                      </p>
                    </div>

                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span>Not invited: {g.uninvited_count}</span>
                      <span>Invited: {g.invited_count}</span>
                      <span>Registered: {g.registered_count}</span>
                      <span>Attended: {g.attended_count}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <ListPaginationBar
              page={paged.safePage}
              pageSize={CAREER_FAIR_PAGE_SIZE}
              total={overview.cohortBreakdown.length}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
