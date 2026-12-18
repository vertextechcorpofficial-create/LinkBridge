// src/modules/vos-admin/career-fairs/components/AdminStatusBadges.tsx
"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Globe, GraduationCap } from "lucide-react";
import type {
  AdminCareerFairBoothStatus,
  AdminCareerFairEventStatus,
  AdminCareerFairHostType,
} from "../types/admin-career-fairs.types";

const EVENT_STATUS_STYLES: Record<
  AdminCareerFairEventStatus,
  { label: string; className: string }
> = {
  DRAFT: { label: "Draft", className: "bg-muted text-muted-foreground border-border" },
  PUBLISHED: {
    label: "Published",
    className: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30",
  },
  REGISTRATION_OPEN: {
    label: "Registration Open",
    className: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
  },
  LIVE: {
    label: "Live Now",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40",
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-primary/10 text-primary border-primary/30",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
};

const BOOTH_STATUS_STYLES: Record<
  AdminCareerFairBoothStatus,
  { label: string; className: string }
> = {
  INVITED: {
    label: "Invited",
    className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
  },
  APPLIED: {
    label: "Applied",
    className: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30",
  },
  APPROVED: {
    label: "Approved",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  },
  ACTIVE: {
    label: "Active",
    className: "bg-primary/15 text-primary border-primary/40",
  },
  WITHDRAWN: {
    label: "Withdrawn",
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
};

export function AdminEventStatusBadge({ status }: { status: AdminCareerFairEventStatus }) {
  const cfg = EVENT_STATUS_STYLES[status] ?? EVENT_STATUS_STYLES.DRAFT;
  return (
    <Badge variant="outline" className={`text-xs font-semibold rounded-full ${cfg.className}`}>
      {status === "LIVE" && (
        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
      )}
      {cfg.label}
    </Badge>
  );
}

export function AdminHostTypeBadge({
  hostType,
  schoolName,
}: {
  hostType: AdminCareerFairHostType;
  schoolName?: string | null;
}) {
  if (hostType === "PLATFORM") {
    return (
      <Badge
        variant="outline"
        className="text-[11px] font-semibold rounded-full gap-1 bg-primary/10 text-primary border-primary/30"
      >
        <Globe className="w-3 h-3" />
        Platform Fair
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="text-[11px] font-medium rounded-full gap-1 bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 max-w-[200px]"
    >
      <GraduationCap className="w-3 h-3 shrink-0" />
      <span className="truncate">{schoolName || "Partner School"}</span>
    </Badge>
  );
}

export function AdminBoothStatusBadge({ status }: { status: AdminCareerFairBoothStatus }) {
  const cfg = BOOTH_STATUS_STYLES[status] ?? BOOTH_STATUS_STYLES.INVITED;
  return (
    <Badge variant="outline" className={`text-xs font-semibold rounded-full ${cfg.className}`}>
      {cfg.label}
    </Badge>
  );
}
