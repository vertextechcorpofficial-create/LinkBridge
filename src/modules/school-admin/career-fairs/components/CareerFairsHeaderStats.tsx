// src/modules/school-admin/career-fairs/components/CareerFairsHeaderStats.tsx
"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Building2,
  CalendarDays,
  GraduationCap,
  Plus,
  Radio,
  Users,
} from "lucide-react";
import { useSchoolCareerFairsContext } from "../providers/SchoolCareerFairsProvider";

export function CareerFairsHeaderStats() {
  const { schoolGate, events, openCreateModal } = useSchoolCareerFairsContext();

  const upcomingOrLive = events.filter((e) =>
    ["PUBLISHED", "REGISTRATION_OPEN", "LIVE"].includes(e.event_status)
  ).length;
  const approvedBooths = events.reduce(
    (sum, e) => sum + e.turnout.approvedBooths + e.turnout.activeBooths,
    0
  );
  const studentEngagements = events.reduce(
    (sum, e) =>
      sum + e.turnout.invitedStudents + e.turnout.registeredStudents + e.turnout.attendedStudents,
    0
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Virtual Career Fairs & Campus Hiring
            </h1>
            {schoolGate?.schoolName && (
              <Badge
                variant="outline"
                className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border-primary/30 flex items-center gap-1.5"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                {schoolGate.schoolName}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Schedule campus hiring events, invite verified partner employers, and mobilize registered student cohorts.
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          disabled={!schoolGate?.canManageEvents}
          className="h-10 px-4 gap-2 rounded-xl font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Create Career Fair
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Total Events</p>
            <p className="text-2xl font-bold text-foreground">{events.length}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <CalendarDays className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Active & Upcoming</p>
            <p className="text-2xl font-bold text-foreground">{upcomingOrLive}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Radio className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Approved Booths</p>
            <p className="text-2xl font-bold text-foreground">{approvedBooths}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Invited / RSVP Students</p>
            <p className="text-2xl font-bold text-foreground">{studentEngagements}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>
    </div>
  );
}
