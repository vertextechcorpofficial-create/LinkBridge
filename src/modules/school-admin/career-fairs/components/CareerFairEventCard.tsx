// src/modules/school-admin/career-fairs/components/CareerFairEventCard.tsx
"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Building2,
  Calendar,
  Clock,
  Edit3,
  Globe,
  Lock,
  MapPin,
  Settings2,
  Users,
  Video,
} from "lucide-react";
import { formatDisplayDate, formatDisplayTime } from "@/lib/datetime";
import type { CareerFairEventWithStats } from "../types/career-fairs.types";
import { EventStatusBadge } from "./EventStatusBadge";

interface CareerFairEventCardProps {
  event: CareerFairEventWithStats;
  onManage: (eventId: number, tab?: "overview" | "booths" | "cohorts") => void;
  onEdit: (event: CareerFairEventWithStats) => void;
}

export function CareerFairEventCard({
  event,
  onManage,
  onEdit,
}: CareerFairEventCardProps) {
  const isTerminal =
    event.event_status === "COMPLETED" || event.event_status === "CANCELLED";
  const approvedBooths = event.turnout.approvedBooths + event.turnout.activeBooths;
  const studentTotal =
    event.turnout.invitedStudents +
    event.turnout.registeredStudents +
    event.turnout.attendedStudents;

  return (
    <div className="group rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl p-5 shadow-xs hover:border-primary/40 hover:shadow-md transition-all flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <EventStatusBadge status={event.event_status} />
              <Badge
                variant="outline"
                className="text-[11px] font-medium rounded-full gap-1 bg-muted/40"
              >
                {event.access_scope === "PUBLIC" ? (
                  <>
                    <Globe className="w-3 h-3 text-sky-500" />
                    Public Fair
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3 text-primary" />
                    Institution Exclusive
                  </>
                )}
              </Badge>
              <Badge
                variant="outline"
                className="text-[11px] font-medium rounded-full gap-1 bg-muted/40"
              >
                {event.event_format === "ONSITE" ? (
                  <>
                    <MapPin className="w-3 h-3 text-amber-500" />
                    On-Site
                  </>
                ) : event.event_format === "HYBRID" ? (
                  <>
                    <Video className="w-3 h-3 text-primary" />
                    Hybrid
                  </>
                ) : (
                  <>
                    <Video className="w-3 h-3 text-sky-500" />
                    Online
                  </>
                )}
              </Badge>
            </div>
            <h3 className="text-base font-bold text-foreground truncate pt-1">
              {event.title}
            </h3>
          </div>
        </div>

        <div className="space-y-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>
              {formatDisplayDate(event.starts_at, {
                timeZone: event.timezone,
                weekday: "short",
              })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>
              {formatDisplayTime(event.starts_at, {
                timeZone: event.timezone,
                includeTimeZoneLabel: false,
              })}{" "}
              –{" "}
              {formatDisplayTime(event.ends_at, {
                timeZone: event.timezone,
                includeTimeZoneLabel: false,
              })}
            </span>
          </div>
          {event.venue_address && (
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">{event.venue_address}</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
          <button
            type="button"
            onClick={() => onManage(event.event_id, "booths")}
            className="flex items-center justify-between p-2 rounded-xl bg-muted/40 hover:bg-muted/70 transition-colors text-left"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Building2 className="w-3.5 h-3.5 text-sky-500" />
              Booths
            </span>
            <span className="font-bold text-foreground">
              {approvedBooths}
              {event.max_booths ? `/${event.max_booths}` : ""}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onManage(event.event_id, "cohorts")}
            className="flex items-center justify-between p-2 rounded-xl bg-muted/40 hover:bg-muted/70 transition-colors text-left"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Users className="w-3.5 h-3.5 text-amber-500" />
              Students
            </span>
            <span className="font-bold text-foreground">
              {studentTotal}
              {event.max_attendees ? `/${event.max_attendees}` : ""}
            </span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-border/60">
        <Button
          size="sm"
          onClick={() => onManage(event.event_id, "overview")}
          className="flex-1 h-9 rounded-xl gap-1.5 text-xs font-semibold"
        >
          <Settings2 className="w-3.5 h-3.5" />
          Manage Event
        </Button>
        {!isTerminal && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onEdit(event)}
            className="h-9 px-3 rounded-xl gap-1.5 text-xs"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </Button>
        )}
      </div>
    </div>
  );
}
