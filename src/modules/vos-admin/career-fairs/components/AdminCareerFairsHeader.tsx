// src/modules/vos-admin/career-fairs/components/AdminCareerFairsHeader.tsx
"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Building2, Globe, GraduationCap, Plus, Radio } from "lucide-react";
import { useAdminCareerFairsContext } from "../providers/AdminCareerFairsProvider";

export function AdminCareerFairsHeader() {
  const { summary, openCreateModal } = useAdminCareerFairsContext();

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/80">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Career Fairs & Compliance Audit
          </h1>
          <p className="text-sm text-muted-foreground">
            Host platform-wide industry career fairs, invite verified partner employers, and audit campus hiring events across schools.
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          className="h-10 px-4 gap-2 rounded-xl font-semibold shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          Create Platform Fair
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Platform Fairs</p>
            <p className="text-2xl font-bold text-foreground">{summary.platformFairs}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Globe className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">School Fairs</p>
            <p className="text-2xl font-bold text-foreground">{summary.schoolFairs}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Active & Upcoming</p>
            <p className="text-2xl font-bold text-foreground">{summary.activeOrUpcoming}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Radio className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Confirmed Booths</p>
            <p className="text-2xl font-bold text-foreground">{summary.confirmedBooths}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
      </div>
    </div>
  );
}
