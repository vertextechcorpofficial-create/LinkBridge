// src/modules/freelancer/career-fairs/components/CareerFairsHubView.tsx
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  GraduationCap,
  MailCheck,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatDisplayDate,
  formatDisplayDateTime,
  formatDisplayTime,
} from "@/lib/datetime";
import { useFreelancerCareerFairs } from "../hooks/useFreelancerCareerFairs";
import type {
  FreelancerCareerFairEventStatus,
  FreelancerCareerFairHubItem,
  FreelancerRsvpStatus,
} from "../types/freelancer-career-fairs.types";

type HubTab = "ALL" | "MY_RSVPS" | "INVITED" | "LIVE" | "UPCOMING" | "PAST";
type ScopeFilter = "ALL" | "PLATFORM" | "SCHOOL";

const PAGE_SIZE = 9;

const EVENT_STATUS_BADGE: Record<
  FreelancerCareerFairEventStatus,
  { label: string; className: string; pulse?: boolean }
> = {
  DRAFT: { label: "Draft", className: "bg-muted text-muted-foreground" },
  PUBLISHED: {
    label: "Published",
    className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25",
  },
  REGISTRATION_OPEN: {
    label: "Registration Open",
    className: "bg-primary/10 text-primary border-primary/25",
  },
  LIVE: {
    label: "Live Now",
    className:
      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    pulse: true,
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-muted text-muted-foreground border-border",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-destructive/10 text-destructive border-destructive/25",
  },
};

const RSVP_BADGE: Record<
  FreelancerRsvpStatus,
  { label: string; className: string }
> = {
  INVITED: {
    label: "Invited",
    className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25",
  },
  REGISTERED: {
    label: "RSVP Confirmed",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
  },
  ATTENDED: {
    label: "Attended",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  },
  CANCELLED: {
    label: "RSVP Cancelled",
    className: "bg-muted text-muted-foreground border-border",
  },
};

function formatEventSchedule(ev: FreelancerCareerFairHubItem): string {
  const startDate = formatDisplayDate(ev.starts_at, { timeZone: ev.timezone });
  const endDate = formatDisplayDate(ev.ends_at, { timeZone: ev.timezone });
  if (startDate && startDate === endDate) {
    const startTime = formatDisplayTime(ev.starts_at, {
      timeZone: ev.timezone,
      includeTimeZoneLabel: false,
    });
    const endTime = formatDisplayTime(ev.ends_at, {
      timeZone: ev.timezone,
      includeTimeZoneLabel: false,
    });
    return `${startDate} • ${startTime} – ${endTime}`;
  }
  return `${formatDisplayDateTime(ev.starts_at, {
    timeZone: ev.timezone,
    includeTimeZoneLabel: false,
  })} – ${formatDisplayDateTime(ev.ends_at, {
    timeZone: ev.timezone,
    includeTimeZoneLabel: false,
  })}`;
}

export function CareerFairsHubView() {
  const { events, summary, isLoading, error, refresh } = useFreelancerCareerFairs();

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<HubTab>("ALL");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("ALL");
  const [page, setPage] = useState(1);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (scopeFilter === "PLATFORM" && ev.host.hostType !== "PLATFORM") return false;
      if (scopeFilter === "SCHOOL" && ev.host.hostType !== "SCHOOL") return false;

      if (activeTab === "MY_RSVPS") {
        if (
          ev.rsvp?.rsvp_status !== "REGISTERED" &&
          ev.rsvp?.rsvp_status !== "ATTENDED"
        ) {
          return false;
        }
      } else if (activeTab === "INVITED") {
        if (ev.rsvp?.rsvp_status !== "INVITED") return false;
      } else if (activeTab === "LIVE") {
        if (ev.event_status !== "LIVE") return false;
      } else if (activeTab === "UPCOMING") {
        if (
          ev.event_status !== "PUBLISHED" &&
          ev.event_status !== "REGISTRATION_OPEN"
        ) {
          return false;
        }
      } else if (activeTab === "PAST") {
        if (
          ev.event_status !== "COMPLETED" &&
          ev.event_status !== "CANCELLED"
        ) {
          return false;
        }
      }

      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.host.displayName.toLowerCase().includes(q) ||
        (ev.venue_address?.toLowerCase().includes(q) ?? false) ||
        (ev.summary?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [events, searchQuery, activeTab, scopeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEvents = filteredEvents.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const tabs: Array<{ id: HubTab; label: string }> = [
    { id: "ALL", label: "All Fairs" },
    { id: "MY_RSVPS", label: "My RSVPs" },
    { id: "INVITED", label: "Invited" },
    { id: "LIVE", label: "Live Now" },
    { id: "UPCOMING", label: "Upcoming" },
    { id: "PAST", label: "Past" },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Career Fairs &amp; Hiring Events
          </h1>
          <p className="text-sm text-muted-foreground">
            Explore public platform fairs and partner school hiring events, RSVP
            for access, and browse verified employer booths.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refresh()}
          disabled={isLoading}
          className="w-fit rounded-full gap-1.5 text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card/85 backdrop-blur-xl border-border/80 rounded-2xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Eligible Fairs
              </p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {summary.totalEligible}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/85 backdrop-blur-xl border-border/80 rounded-2xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                My Confirmed RSVPs
              </p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {summary.myRsvps}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/85 backdrop-blur-xl border-border/80 rounded-2xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Pending Invitations
              </p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {summary.invitedPending}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <MailCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/85 backdrop-blur-xl border-border/80 rounded-2xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Live Right Now
              </p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {summary.liveNow}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Radio className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Row — Search Bar First */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative w-full sm:max-w-xs">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search fairs, hosts, or locations..."
              className="pl-9 rounded-full bg-background/80"
            />
          </div>

          <Select
            value={scopeFilter}
            onValueChange={(val) => {
              setScopeFilter(val as ScopeFilter);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-44 rounded-full bg-background/80 text-xs">
              <SelectValue placeholder="All Hosts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Fairs</SelectItem>
              <SelectItem value="PLATFORM">Platform Fairs</SelectItem>
              <SelectItem value="SCHOOL">Campus Fairs</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={activeTab === tab.id ? "default" : "outline"}
              onClick={() => {
                setActiveTab(tab.id);
                setPage(1);
              }}
              className="rounded-full text-xs h-8 px-3.5"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl bg-muted/50 border border-border/60 animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <Card className="border-destructive/30 bg-card/85 rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-destructive mb-3">{error}</p>
          <Button size="sm" variant="outline" onClick={() => void refresh()}>
            Try Again
          </Button>
        </Card>
      ) : pagedEvents.length === 0 ? (
        <Card className="border-border/80 bg-card/80 backdrop-blur-xl rounded-2xl p-10 text-center">
          <Calendar className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-60" />
          <h3 className="text-base font-semibold text-foreground">
            No career fairs match your filters
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
            Try clearing your search or switching tabs to see other upcoming
            platform or school career fairs.
          </p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {pagedEvents.map((ev) => {
              const statusMeta = EVENT_STATUS_BADGE[ev.event_status];
              const rsvpMeta = ev.rsvp ? RSVP_BADGE[ev.rsvp.rsvp_status] : null;
              const isFull = ev.spotsRemaining !== null && ev.spotsRemaining <= 0;

              return (
                <Card
                  key={ev.event_id}
                  className="bg-card/85 backdrop-blur-xl border-border/80 hover:border-primary/40 transition-all rounded-2xl flex flex-col overflow-hidden shadow-2xs"
                >
                  <CardContent className="p-5 flex flex-col flex-1 gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-semibold inline-flex items-center gap-1.5 rounded-full ${statusMeta.className}`}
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
                          className="text-[11px] rounded-full inline-flex items-center gap-1"
                        >
                          {ev.event_format === "ONSITE" ? (
                            <MapPin className="w-3 h-3 text-amber-500" />
                          ) : ev.event_format === "HYBRID" ? (
                            <Globe className="w-3 h-3 text-primary" />
                          ) : (
                            <Video className="w-3 h-3 text-primary" />
                          )}
                          {ev.event_format}
                        </Badge>
                      </div>

                      {rsvpMeta && (
                        <Badge
                          variant="outline"
                          className={`text-[11px] rounded-full font-semibold ${rsvpMeta.className}`}
                        >
                          {rsvpMeta.label}
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                        {ev.host.hostType === "PLATFORM" ? (
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{ev.host.displayName}</span>
                      </div>

                      <h3 className="text-base font-bold text-foreground leading-snug line-clamp-2">
                        {ev.title}
                      </h3>

                      {ev.summary && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {ev.summary}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs text-muted-foreground">
                      <div className="flex items-start gap-2">
                        <Clock className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                        <span>{formatEventSchedule(ev)}</span>
                      </div>
                      {ev.venue_address && ev.event_format !== "ONLINE" && (
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{ev.venue_address}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/60 font-medium">
                        <Building2 className="w-3 h-3 text-primary" />
                        {ev.confirmedBoothCount}{" "}
                        {ev.confirmedBoothCount === 1 ? "Booth" : "Booths"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/60 font-medium">
                        <Users className="w-3 h-3 text-primary" />
                        {ev.spotsRemaining !== null
                          ? isFull
                            ? "Event Full"
                            : `${ev.spotsRemaining} spots left`
                          : `${ev.registeredCount} Registered`}
                      </span>
                    </div>

                    <div className="mt-auto pt-3 border-t border-border/60 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-foreground">
                        {ev.access_scope === "PUBLIC"
                          ? "Public Fair"
                          : "Campus Exclusive"}
                      </span>
                      <Button
                        size="sm"
                        className="rounded-full text-xs gap-1.5"
                        asChild
                      >
                        <Link
                          href={`/linkbridge/freelancer/career-fairs/${ev.event_id}`}
                        >
                          {ev.event_status === "LIVE"
                            ? "Enter Lobby"
                            : "View & RSVP"}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredEvents.length)} of{" "}
                {filteredEvents.length} fairs
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-full text-xs gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </Button>
                <span className="text-xs font-medium px-2">
                  Page {safePage} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
  );
}
