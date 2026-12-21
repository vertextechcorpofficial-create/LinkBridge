// src/modules/freelancer/career-fairs/components/CareerFairLobbyView.tsx
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  Lock,
  MapPin,
  Search,
  Sparkles,
  Video,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDisplayDateTime } from "@/lib/datetime";
import { useCareerFairLobby } from "../hooks/useCareerFairLobby";
import type { FreelancerLobbyBoothCard } from "../types/freelancer-career-fairs.types";
import { EmployerBoothDrawer } from "./EmployerBoothDrawer";

interface CareerFairLobbyViewProps {
  eventId: string;
}

const BOOTH_PAGE_SIZE = 6;

function companyInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "CO"
  );
}

export function CareerFairLobbyView({ eventId }: CareerFairLobbyViewProps) {
  const { lobby, isLoading, isSubmitting, error, refresh, submitRsvpAction } =
    useCareerFairLobby(eventId);

  const [boothSearch, setBoothSearch] = useState("");
  const [boothPage, setBoothPage] = useState(1);
  const [selectedBooth, setSelectedBooth] =
    useState<FreelancerLobbyBoothCard | null>(null);
  const [pendingAction, setPendingAction] = useState<
    "register" | "cancel" | null
  >(null);

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) return;
    const ok = await submitRsvpAction(pendingAction);
    if (ok) {
      setPendingAction(null);
    }
  };

  const filteredBooths = useMemo(() => {
    const booths = lobby?.booths ?? [];
    const q = boothSearch.trim().toLowerCase();
    return booths.filter((b) => {
      if (!q) return true;
      const matchesJob = b.activeJobs.some((j) =>
        j.job_title.toLowerCase().includes(q)
      );
      return (
        b.booth_title.toLowerCase().includes(q) ||
        b.company.company_name.toLowerCase().includes(q) ||
        (b.booth_description?.toLowerCase().includes(q) ?? false) ||
        matchesJob
      );
    });
  }, [lobby?.booths, boothSearch]);

  const totalBoothPages = Math.max(
    1,
    Math.ceil(filteredBooths.length / BOOTH_PAGE_SIZE)
  );
  const safeBoothPage = Math.min(boothPage, totalBoothPages);
  const pagedBooths = filteredBooths.slice(
    (safeBoothPage - 1) * BOOTH_PAGE_SIZE,
    safeBoothPage * BOOTH_PAGE_SIZE
  );

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-12">
        <div className="h-8 w-40 rounded-full bg-muted/50 animate-pulse" />
        <div className="h-72 rounded-3xl bg-muted/50 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 rounded-2xl bg-muted/50 animate-pulse" />
          <div className="h-44 rounded-2xl bg-muted/50 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !lobby) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 pb-12">
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs">
          <Link href="/linkbridge/freelancer/career-fairs">
            <ArrowLeft className="w-4 h-4" />
            Back to Career Fairs
          </Link>
        </Button>

        <Card className="border-destructive/20 bg-card/85 backdrop-blur-xl rounded-2xl p-8 text-center">
          <CardContent className="p-0 flex flex-col items-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-foreground">
                Career Fair Unavailable
              </h2>
              <p className="text-xs text-muted-foreground">
                {error ?? "This career fair could not be loaded."}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => void refresh()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { event, host, rsvp } = lobby;
  const rsvpStatus = rsvp?.rsvp_status ?? null;
  const isCheckedIn = rsvpStatus === "ATTENDED";
  const isRegistered = rsvpStatus === "REGISTERED" || isCheckedIn;

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs">
          <Link href="/linkbridge/freelancer/career-fairs">
            <ArrowLeft className="w-4 h-4" />
            Back to Career Fairs
          </Link>
        </Button>
      </div>

      {/* Event Hero Card */}
      <Card className="border border-border/80 bg-card/85 backdrop-blur-xl rounded-3xl overflow-hidden shadow-sm">
        <CardContent className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-border/70 pb-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="text-xs font-semibold rounded-full bg-primary/10 text-primary border-primary/30 gap-1.5"
                >
                  {host.hostType === "PLATFORM" ? (
                    <Sparkles className="w-3.5 h-3.5" />
                  ) : (
                    <GraduationCap className="w-3.5 h-3.5" />
                  )}
                  {host.displayName}
                </Badge>

                <Badge
                  variant="outline"
                  className={`text-xs font-semibold rounded-full ${
                    event.event_status === "LIVE"
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                      : event.event_status === "CANCELLED"
                      ? "bg-destructive/10 text-destructive border-destructive/25"
                      : ""
                  }`}
                >
                  {event.event_status.replace("_", " ")}
                </Badge>

                <Badge variant="outline" className="text-xs rounded-full gap-1">
                  {event.event_format === "ONSITE" ? (
                    <MapPin className="w-3 h-3 text-amber-500" />
                  ) : event.event_format === "HYBRID" ? (
                    <Globe className="w-3 h-3 text-primary" />
                  ) : (
                    <Video className="w-3 h-3 text-primary" />
                  )}
                  {event.event_format}
                </Badge>

                <Badge variant="outline" className="text-xs rounded-full">
                  {event.access_scope === "PUBLIC"
                    ? "Public Fair"
                    : "Campus Exclusive"}
                </Badge>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {event.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-primary" />
                  Starts:{" "}
                  {formatDisplayDateTime(event.starts_at, {
                    timeZone: event.timezone,
                    includeTimeZoneLabel: false,
                  })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-primary" />
                  Ends:{" "}
                  {formatDisplayDateTime(event.ends_at, {
                    timeZone: event.timezone,
                    includeTimeZoneLabel: false,
                  })}
                </span>
              </div>
            </div>

            {/* Status & Action Controls */}
            <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
              <Badge
                variant="outline"
                className={`text-xs font-semibold rounded-full w-fit ${
                  isRegistered
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                    : ""
                }`}
              >
                {isCheckedIn
                  ? "Checked In • Attended"
                  : rsvpStatus === "REGISTERED"
                  ? "RSVP Confirmed"
                  : rsvpStatus === "INVITED"
                  ? "Invited"
                  : rsvpStatus === "CANCELLED"
                  ? "RSVP Cancelled"
                  : "Not Registered"}
              </Badge>

              <div className="flex flex-wrap items-center gap-2">
                {lobby.canCheckIn && (
                  <Button
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => void submitRsvpAction("check_in")}
                    className="rounded-full text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isSubmitting ? "Checking In..." : "Check In Now"}
                  </Button>
                )}

                {lobby.canRegister && (
                  <Button
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => setPendingAction("register")}
                    className="rounded-full text-xs gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isSubmitting ? "Confirming..." : "Confirm Attendance (RSVP)"}
                  </Button>
                )}

                {lobby.canCancelRsvp && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={() => setPendingAction("cancel")}
                    className="rounded-full text-xs gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    Cancel RSVP
                  </Button>
                )}
              </div>

              {isCheckedIn && rsvp?.first_checked_in_at && (
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                  Checked in at{" "}
                  {formatDisplayDateTime(rsvp.first_checked_in_at, {
                    timeZone: event.timezone,
                    includeTimeZoneLabel: false,
                  })}
                </p>
              )}
            </div>
          </div>

          {event.event_status === "CANCELLED" && (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive space-y-1">
              <p className="font-semibold">This career fair has been cancelled.</p>
              {event.cancel_reason && <p>Reason: {event.cancel_reason}</p>}
            </div>
          )}

          {/* Venue & Event Links Card */}
          <div className="rounded-2xl border border-border/70 bg-muted/25 p-4 sm:p-5 space-y-3 text-xs">
            {event.venue_address && event.event_format !== "ONLINE" && (
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-foreground">Event Venue</p>
                  <p className="text-muted-foreground mt-0.5">
                    {event.venue_address}
                  </p>
                </div>
              </div>
            )}

            {lobby.linksUnlocked ? (
              <div className="flex flex-wrap items-center gap-3">
                {event.meeting_url && (
                  <Button size="sm" variant="outline" className="rounded-full text-xs gap-1.5" asChild>
                    <a
                      href={event.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Video className="w-3.5 h-3.5 text-primary" />
                      Open Main Event Room
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </Button>
                )}
                {event.external_registration_url && (
                  <Button size="sm" variant="outline" className="rounded-full text-xs gap-1.5" asChild>
                    <a
                      href={event.external_registration_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      External Registration Form
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </Button>
                )}
                {!event.meeting_url &&
                  !event.external_registration_url &&
                  event.event_format === "ONLINE" && (
                    <p className="text-muted-foreground">
                      Explore participating employer booths below to access
                      individual company meeting rooms.
                    </p>
                  )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  Confirm your RSVP above to unlock event meeting links and
                  employer booth rooms.
                </span>
              </div>
            )}
          </div>

          {event.description && (
            <div className="space-y-1.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                About This Event
              </h2>
              <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
                {event.description}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Participating Employer Booths */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              Participating Employer Booths ({lobby.confirmedBoothCount})
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Browse confirmed companies, check booth access details, and
              preview active openings.
            </p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center">
          <div className="relative w-full md:max-w-xs">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={boothSearch}
              onChange={(e) => {
                setBoothSearch(e.target.value);
                setBoothPage(1);
              }}
              placeholder="Search employers, booths, or job titles..."
              className="pl-9 rounded-full bg-background/80"
            />
          </div>
        </div>

        {pagedBooths.length === 0 ? (
          <Card className="border-border/80 bg-card/80 rounded-2xl p-8 text-center">
            <Building2 className="w-9 h-9 text-muted-foreground mx-auto mb-2.5 opacity-60" />
            <p className="text-sm font-semibold text-foreground">
              {lobby.booths.length === 0
                ? "No employer booths confirmed yet"
                : "No booths match your search"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {lobby.booths.length === 0
                ? "Check back soon as verified employers confirm their booths."
                : "Try adjusting your search query."}
            </p>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {pagedBooths.map((booth) => (
                <Card
                  key={booth.booth_id}
                  className="border-border/80 bg-card/85 backdrop-blur-xl hover:border-primary/40 transition-all rounded-2xl flex flex-col"
                >
                  <CardContent className="p-5 flex flex-col flex-1 gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
                        {booth.company.company_logo ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={booth.company.company_logo}
                            alt={booth.company.company_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          companyInitials(booth.company.company_name)
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-foreground truncate">
                            {booth.company.company_name}
                          </h3>
                          <Badge
                            variant="outline"
                            className="text-[10px] rounded-full shrink-0"
                          >
                            {booth.meeting_format === "ONSITE"
                              ? "On-Site"
                              : booth.meeting_format === "HYBRID"
                              ? "Hybrid"
                              : "Online"}
                          </Badge>
                        </div>
                        <p className="text-xs font-medium text-primary truncate">
                          {booth.booth_title}
                        </p>
                      </div>
                    </div>

                    {booth.booth_description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {booth.booth_description}
                      </p>
                    )}

                    <div className="mt-auto pt-3 border-t border-border/60 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                        <Briefcase className="w-3.5 h-3.5 text-primary" />
                        {booth.activeJobsCount}{" "}
                        {booth.activeJobsCount === 1
                          ? "Active Opening"
                          : "Active Openings"}
                      </span>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedBooth(booth)}
                        className="rounded-full text-xs gap-1"
                      >
                        View Booth
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {totalBoothPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-muted-foreground">
                  Showing {(safeBoothPage - 1) * BOOTH_PAGE_SIZE + 1}–
                  {Math.min(
                    safeBoothPage * BOOTH_PAGE_SIZE,
                    filteredBooths.length
                  )}{" "}
                  of {filteredBooths.length} booths
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safeBoothPage <= 1}
                    onClick={() => setBoothPage((p) => Math.max(1, p - 1))}
                    className="rounded-full text-xs gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Prev
                  </Button>
                  <span className="text-xs font-medium px-2">
                    Page {safeBoothPage} of {totalBoothPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safeBoothPage >= totalBoothPages}
                    onClick={() =>
                      setBoothPage((p) => Math.min(totalBoothPages, p + 1))
                    }
                    className="rounded-full text-xs gap-1"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <EmployerBoothDrawer
        booth={selectedBooth}
        linksUnlocked={lobby.linksUnlocked}
        onClose={() => setSelectedBooth(null)}
      />

      <Dialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setPendingAction(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          {pendingAction === "register" ? (
            <>
              <DialogHeader>
                <DialogTitle>Confirm Event Attendance</DialogTitle>
                <DialogDescription>
                  Are you sure you want to confirm your RSVP for this career
                  fair? Your slot will be reserved and event access links will
                  be unlocked.
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-xl border border-border/80 bg-muted/40 p-3.5 space-y-1.5 text-xs">
                <p className="font-semibold text-foreground text-sm">
                  {event.title}
                </p>
                <p className="text-muted-foreground">{host.displayName}</p>
                <p className="text-muted-foreground inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                  {formatDisplayDateTime(event.starts_at, {
                    timeZone: event.timezone,
                    includeTimeZoneLabel: false,
                  })}{" "}
                  –{" "}
                  {formatDisplayDateTime(event.ends_at, {
                    timeZone: event.timezone,
                    includeTimeZoneLabel: false,
                  })}
                </p>
              </div>

              <DialogFooter className="gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => setPendingAction(null)}
                  className="rounded-full"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleConfirmPendingAction()}
                  className="rounded-full gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isSubmitting ? "Confirming..." : "Yes, Confirm Attendance"}
                </Button>
              </DialogFooter>
            </>
          ) : pendingAction === "cancel" ? (
            <>
              <DialogHeader>
                <DialogTitle>Withdraw Your RSVP?</DialogTitle>
                <DialogDescription>
                  Are you sure you want to withdraw your RSVP for this career
                  fair? Event meeting links and employer booth rooms will be
                  locked again until you re-register.
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-xl border border-border/80 bg-muted/40 p-3.5 space-y-1 text-xs">
                <p className="font-semibold text-foreground text-sm">
                  {event.title}
                </p>
                <p className="text-muted-foreground">{host.displayName}</p>
              </div>

              <DialogFooter className="gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => setPendingAction(null)}
                  className="rounded-full"
                >
                  Keep RSVP
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isSubmitting}
                  onClick={() => void handleConfirmPendingAction()}
                  className="rounded-full gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  {isSubmitting ? "Withdrawing..." : "Yes, Withdraw RSVP"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
