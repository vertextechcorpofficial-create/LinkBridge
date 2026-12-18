// src/components/public/UpcomingPlatformFairsSection.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  Clock,
  Globe,
  Lock,
  MapPin,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SlideUp,
  StaggerChild,
  StaggerContainer,
} from "@/components/shared/MotionContainer";
import {
  GlassSpotlightCard,
  ParallaxDepth,
} from "@/components/public/ParallaxMotion";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  formatDisplayDate,
  formatDisplayDateTime,
  formatDisplayTime,
} from "@/lib/datetime";
import type {
  PublicPlatformFairCard,
  PublicPlatformFairFormat,
  PublicPlatformFairStatus,
} from "@/modules/public/career-fairs/types";

interface UpcomingPlatformFairsSectionProps {
  events: PublicPlatformFairCard[];
}

const STATUS_BADGE_MAP: Record<
  PublicPlatformFairStatus,
  { label: string; className: string; pulse?: boolean }
> = {
  LIVE: {
    label: "Live Now",
    className:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25",
    pulse: true,
  },
  REGISTRATION_OPEN: {
    label: "Registration Open",
    className: "bg-primary/10 text-primary border border-primary/25",
  },
  PUBLISHED: {
    label: "Upcoming",
    className: "bg-muted/80 text-foreground border border-border/70",
  },
};

const FORMAT_META_MAP: Record<
  PublicPlatformFairFormat,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  ONLINE: { label: "Online", icon: Video },
  ONSITE: { label: "On-Site", icon: MapPin },
  HYBRID: { label: "Hybrid", icon: Globe },
};

function formatFairScheduleLabel(event: PublicPlatformFairCard): string {
  const startDate = formatDisplayDate(event.startsAt, {
    timeZone: event.timezone,
  });
  const endDate = formatDisplayDate(event.endsAt, {
    timeZone: event.timezone,
  });

  if (startDate && startDate === endDate) {
    const startTime = formatDisplayTime(event.startsAt, {
      timeZone: event.timezone,
      includeTimeZoneLabel: false,
    });
    const endTime = formatDisplayTime(event.endsAt, {
      timeZone: event.timezone,
      includeTimeZoneLabel: false,
    });
    return `${startDate} • ${startTime} – ${endTime}`;
  }

  const startFull = formatDisplayDateTime(event.startsAt, {
    timeZone: event.timezone,
    includeTimeZoneLabel: false,
  });
  const endFull = formatDisplayDateTime(event.endsAt, {
    timeZone: event.timezone,
    includeTimeZoneLabel: false,
  });
  return `${startFull} – ${endFull}`;
}

export function UpcomingPlatformFairsSection({
  events,
}: UpcomingPlatformFairsSectionProps) {
  const session = useAuthSession();
  const [selectedGuestEvent, setSelectedGuestEvent] =
    useState<PublicPlatformFairCard | null>(null);

  if (!events || events.length === 0) {
    return null;
  }

  const gridColsClass =
    events.length === 1
      ? "grid grid-cols-1 max-w-2xl mx-auto gap-6"
      : events.length === 2
      ? "grid grid-cols-1 md:grid-cols-2 gap-6"
      : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6";

  const guestRsvpDestination = selectedGuestEvent
    ? `/linkbridge/freelancer/career-fairs/${selectedGuestEvent.eventId}`
    : "/linkbridge/freelancer/dashboard";

  return (
    <section
      className="py-14 md:py-20 md:order-3"
      aria-labelledby="home-platform-fairs-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SlideUp className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 md:mb-12">
          <div className="max-w-2xl wrap-anywhere">
            <Badge
              variant="secondary"
              className="mb-3 py-1 px-3 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold"
            >
              <Calendar className="w-3.5 h-3.5 mr-1.5" />
              Platform Career Fairs
            </Badge>
            <h2
              id="home-platform-fairs-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
            >
              Upcoming Career Fairs &amp; Hiring Events
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground mt-2">
              Connect directly with verified employers at LinkBridge-hosted public
              career fairs. Sign in with a job seeker account to reserve your slot.
            </p>
          </div>
        </SlideUp>

        <StaggerContainer className={gridColsClass}>
          {events.map((event, idx) => {
            const statusMeta = STATUS_BADGE_MAP[event.eventStatus];
            const formatMeta = FORMAT_META_MAP[event.eventFormat];
            const FormatIcon = formatMeta.icon;
            const isFull =
              event.spotsRemaining !== null && event.spotsRemaining <= 0;
            const scheduleLabel = formatFairScheduleLabel(event);

            return (
              <StaggerChild key={event.eventId} className="h-full">
                <ParallaxDepth
                  offset={events.length === 1 ? 0 : idx % 2 === 0 ? 14 : -14}
                  className="h-full"
                >
                  <GlassSpotlightCard className="rounded-2xl h-full">
                    <article className="bg-white/95 dark:bg-card/90 border border-border/80 p-5 sm:p-6 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_30px_var(--season-glow)] hover:border-primary/40 transition-all duration-300 flex flex-col h-full wrap-anywhere">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="secondary"
                            className={`text-[11px] font-semibold inline-flex items-center gap-1.5 ${statusMeta.className}`}
                          >
                            {statusMeta.pulse && (
                              <span
                                aria-hidden="true"
                                className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"
                              />
                            )}
                            {statusMeta.label}
                          </Badge>
                          <Badge
                            variant="outline"
                            className="bg-muted/70 text-[11px] inline-flex items-center gap-1"
                          >
                            <FormatIcon className="w-3 h-3 shrink-0" />
                            {formatMeta.label}
                          </Badge>
                        </div>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Public Fair
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug mt-3.5">
                        {event.title}
                      </h3>

                      {event.summary && (
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 line-clamp-2">
                          {event.summary}
                        </p>
                      )}

                      <div className="mt-4 space-y-2 text-xs text-muted-foreground">
                        <div className="flex items-start gap-2">
                          <Clock className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                          <span>{scheduleLabel}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                          <span>
                            {event.eventFormat === "ONLINE"
                              ? "Virtual Event (link available after RSVP)"
                              : event.venueAddress ||
                                (event.eventFormat === "HYBRID"
                                  ? "Hybrid Event (on-site venue & virtual access)"
                                  : "Venue details provided upon registration")}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 mb-5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/70 border border-border/60 text-[11px] font-medium text-foreground">
                          <Building2 className="w-3 h-3 text-primary shrink-0" />
                          {event.confirmedBoothCount}{" "}
                          {event.confirmedBoothCount === 1
                            ? "Employer Booth"
                            : "Employer Booths"}
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/70 border border-border/60 text-[11px] font-medium text-foreground">
                          <Users className="w-3 h-3 text-primary shrink-0" />
                          {event.spotsRemaining !== null
                            ? isFull
                              ? "Waitlist / Full"
                              : `${event.spotsRemaining} spots left`
                            : `${event.registeredCount} Registered`}
                        </span>
                      </div>

                      <div className="mt-auto pt-4 border-t border-border/70 flex flex-wrap items-center justify-between gap-3">
                        {session.isJobSeeker ? (
                          isFull ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled
                              className="rounded-full text-xs w-full sm:w-auto sm:ml-auto"
                            >
                              Event Full
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              className="rounded-full text-xs w-full sm:w-auto sm:ml-auto cursor-pointer group"
                              asChild
                            >
                              <Link
                                href={`/linkbridge/freelancer/career-fairs/${event.eventId}`}
                              >
                                View &amp; RSVP
                                <ArrowRight className="w-3.5 h-3.5 ml-1.5 group-hover:translate-x-0.5 transition-transform" />
                              </Link>
                            </Button>
                          )
                        ) : session.authenticated ? (
                          <span className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            Job seeker account required to RSVP
                          </span>
                        ) : (
                          <>
                            <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                              <Lock className="w-3 h-3 shrink-0" />
                              Account required
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isFull}
                              onClick={() => setSelectedGuestEvent(event)}
                              className="rounded-full text-xs shadow-2xs cursor-pointer group w-full sm:w-auto"
                            >
                              {isFull ? (
                                "Event Full"
                              ) : (
                                <>
                                  Sign in to RSVP
                                  <ArrowRight className="w-3.5 h-3.5 ml-1.5 group-hover:translate-x-0.5 transition-transform" />
                                </>
                              )}
                            </Button>
                          </>
                        )}
                      </div>
                    </article>
                  </GlassSpotlightCard>
                </ParallaxDepth>
              </StaggerChild>
            );
          })}
        </StaggerContainer>
      </div>

      <Dialog
        open={selectedGuestEvent !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedGuestEvent(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mb-2 mx-auto sm:mx-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <DialogTitle>Sign in to Register for This Fair</DialogTitle>
            <DialogDescription>
              A LinkBridge job seeker account is required to reserve a slot,
              explore participating employer booths, and access event links.
            </DialogDescription>
          </DialogHeader>

          {selectedGuestEvent && (
            <div className="rounded-xl border border-border/80 bg-muted/40 p-3.5 space-y-1 text-xs">
              <p className="font-semibold text-foreground text-sm">
                {selectedGuestEvent.title}
              </p>
              <p className="text-muted-foreground inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                {formatFairScheduleLabel(selectedGuestEvent)}
              </p>
            </div>
          )}

          <DialogFooter className="sm:justify-start gap-2 pt-2">
            <Button asChild className="rounded-full w-full sm:w-auto">
              <Link
                href={`/login?next=${encodeURIComponent(guestRsvpDestination)}`}
              >
                Sign In to Continue
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-full w-full sm:w-auto"
            >
              <Link href="/signup?role=employee">Create Free Account</Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
