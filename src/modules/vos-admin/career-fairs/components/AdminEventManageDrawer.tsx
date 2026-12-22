// src/modules/vos-admin/career-fairs/components/AdminEventManageDrawer.tsx
"use client";

import React, { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Ban,
  Calendar,
  Clock,
  Edit3,
  ExternalLink,
  MapPin,
  Video,
} from "lucide-react";
import { formatDisplayDateTime } from "@/lib/datetime";
import { sanitizeHtml } from "@/lib/sanitize-html";
import type { AdminCareerFairEventStatus } from "../types/admin-career-fairs.types";
import { useAdminCareerFairsContext } from "../providers/AdminCareerFairsProvider";
import { useAdminEventBooths } from "../hooks/useAdminEventBooths";
import { AdminEventStatusBadge, AdminHostTypeBadge } from "./AdminStatusBadges";
import { AdminEmployerBoothsPanel } from "./AdminEmployerBoothsPanel";
import { AdminInviteEmployersModal } from "./AdminInviteEmployersModal";

const NEXT_STAGE_LABELS: Partial<Record<AdminCareerFairEventStatus, string>> = {
  PUBLISHED: "Publish Fair",
  REGISTRATION_OPEN: "Open Registration",
  LIVE: "Go Live Now",
  COMPLETED: "Mark Completed",
};

export function AdminEventManageDrawer() {
  const {
    selectedEvent,
    manageTab,
    setManageTab,
    closeManageDrawer,
    openEditModal,
    setCancellingEvent,
    transitionEventStatus,
    isSubmitting,
    refresh,
  } = useAdminCareerFairsContext();

  const [inviteModalOpen, setInviteModalOpen] = useState(false);

  const eventId = selectedEvent?.event_id ?? null;
  const boothsHook = useAdminEventBooths(eventId, refresh);

  if (!selectedEvent) return null;

  const isPlatform = selectedEvent.host_type === "PLATFORM";
  const isTerminal =
    selectedEvent.event_status === "COMPLETED" ||
    selectedEvent.event_status === "CANCELLED";
  const forwardStatus = isPlatform
    ? selectedEvent.allowedNextStatuses.find((s) => s !== "CANCELLED")
    : undefined;
  const canCancel = selectedEvent.allowedNextStatuses.includes("CANCELLED");

  return (
    <>
      <Sheet open={Boolean(selectedEvent)} onOpenChange={(open) => !open && closeManageDrawer()}>
        <SheetContent className="w-full sm:max-w-3xl overflow-y-auto">
          <SheetHeader className="px-6 pt-6 pb-5 border-b border-border/80 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <AdminEventStatusBadge status={selectedEvent.event_status} />
              <AdminHostTypeBadge
                hostType={selectedEvent.host_type}
                schoolName={selectedEvent.host_school_name}
              />
              <Badge variant="outline" className="text-xs">
                {selectedEvent.access_scope === "PUBLIC"
                  ? "Public Fair"
                  : "Institution Exclusive"}
              </Badge>
            </div>
            <SheetTitle className="text-xl">{selectedEvent.title}</SheetTitle>
            <SheetDescription className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                {formatDisplayDateTime(selectedEvent.starts_at, {
                  timeZone: selectedEvent.timezone,
                  includeTimeZoneLabel: false,
                })}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-primary" />
                Ends{" "}
                {formatDisplayDateTime(selectedEvent.ends_at, {
                  timeZone: selectedEvent.timezone,
                  includeTimeZoneLabel: false,
                })}
              </span>
            </SheetDescription>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {forwardStatus && (
                <Button
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => void transitionEventStatus(selectedEvent.event_id, forwardStatus)}
                  className="gap-1.5 rounded-xl"
                >
                  {NEXT_STAGE_LABELS[forwardStatus] ?? forwardStatus}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              )}
              {isPlatform && !isTerminal && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openEditModal(selectedEvent)}
                  className="gap-1.5 rounded-xl"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Details
                </Button>
              )}
              {canCancel && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCancellingEvent(selectedEvent)}
                  className="gap-1.5 rounded-xl text-destructive hover:text-destructive"
                >
                  <Ban className="w-3.5 h-3.5" />
                  {isPlatform ? "Cancel Fair" : "Compliance Cancel"}
                </Button>
              )}
            </div>
          </SheetHeader>

          <Tabs
            value={manageTab}
            onValueChange={(v) => setManageTab(v as "overview" | "booths" | "turnout")}
            className="mt-5 px-6 pb-10"
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="booths">
                Employer Booths ({selectedEvent.turnout.totalBoothRecords})
              </TabsTrigger>
              <TabsTrigger value="turnout">
                Attendees & Turnout ({selectedEvent.turnout.totalStudentRecords})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4 mt-4">
              {selectedEvent.cancel_reason && (
                <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive">
                  <strong>Cancellation Reason:</strong> {selectedEvent.cancel_reason}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-1">
                  <p className="text-muted-foreground font-medium">Registration Opens</p>
                  <p className="font-semibold text-foreground">
                    {formatDisplayDateTime(selectedEvent.registration_opens_at, {
                      timeZone: selectedEvent.timezone,
                      includeTimeZoneLabel: false,
                    })}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-1">
                  <p className="text-muted-foreground font-medium">Capacity Caps</p>
                  <p className="font-semibold text-foreground">
                    Booths: {selectedEvent.max_booths ?? "Unlimited"} • Attendees:{" "}
                    {selectedEvent.max_attendees ?? "Unlimited"}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-1">
                  <p className="text-muted-foreground font-medium">Event Format</p>
                  <p className="font-semibold text-foreground flex items-center gap-1.5">
                    {selectedEvent.event_format === "ONSITE" ? (
                      <MapPin className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Video className="w-3.5 h-3.5 text-primary" />
                    )}
                    {selectedEvent.event_format}
                  </p>
                  {selectedEvent.venue_address && (
                    <p className="text-muted-foreground">{selectedEvent.venue_address}</p>
                  )}
                </div>
                <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-1">
                  <p className="text-muted-foreground font-medium">Event Links</p>
                  {!selectedEvent.meeting_url && !selectedEvent.external_registration_url ? (
                    <p className="text-muted-foreground">No external links configured.</p>
                  ) : (
                    <div className="space-y-1">
                      {selectedEvent.meeting_url && (
                        <a
                          href={selectedEvent.meeting_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline font-medium mr-3"
                        >
                          Meeting URL <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {selectedEvent.external_registration_url && (
                        <a
                          href={selectedEvent.external_registration_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
                        >
                          External Form <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Event Description
                </h4>
                {selectedEvent.description ? (
                  <div
                    className="prose prose-sm dark:prose-invert max-w-none text-sm"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(selectedEvent.description) }}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground">No description provided.</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="booths" className="mt-4">
              <AdminEmployerBoothsPanel
                event={selectedEvent}
                booths={boothsHook.booths}
                invites={boothsHook.invites}
                isLoading={boothsHook.isLoading}
                isMutating={boothsHook.isMutating}
                onOpenInvite={() => setInviteModalOpen(true)}
                onApprove={(boothId) =>
                  boothsHook.reviewBooth(boothId, { action: "approve" })
                }
                onWithdraw={(boothId, reason) =>
                  boothsHook.reviewBooth(boothId, {
                    action: "withdraw",
                    withdrawal_reason: reason,
                  })
                }
                onRevokeInvite={(inviteId) => boothsHook.revokeInvite(inviteId)}
              />
            </TabsContent>

            <TabsContent value="turnout" className="mt-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl border border-border/80 bg-card/60">
                  <p className="text-[11px] text-muted-foreground">Invited</p>
                  <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
                    {selectedEvent.turnout.invitedStudents}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border/80 bg-card/60">
                  <p className="text-[11px] text-muted-foreground">Registered RSVPs</p>
                  <p className="text-xl font-bold text-sky-600 dark:text-sky-400">
                    {selectedEvent.turnout.registeredStudents}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border/80 bg-card/60">
                  <p className="text-[11px] text-muted-foreground">Attended</p>
                  <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    {selectedEvent.turnout.attendedStudents}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border/80 bg-card/60">
                  <p className="text-[11px] text-muted-foreground">Cancelled RSVPs</p>
                  <p className="text-xl font-bold text-muted-foreground">
                    {selectedEvent.turnout.cancelledStudents}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-border/80 bg-muted/20 text-xs text-muted-foreground">
                Aggregated RSVP and attendance counts update automatically as candidates confirm
                invitations and check in during live event hours.
              </div>
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>

      <AdminInviteEmployersModal
        open={inviteModalOpen}
        onOpenChange={setInviteModalOpen}
        candidates={boothsHook.candidates}
        isSearching={boothsHook.isSearchingEmployers}
        isSubmitting={boothsHook.isMutating}
        onSearch={boothsHook.searchEmployers}
        onInvite={(companyIds, note) =>
          boothsHook.inviteEmployers({
            company_ids: companyIds,
            invitation_note: note || null,
          })
        }
      />
    </>
  );
}
