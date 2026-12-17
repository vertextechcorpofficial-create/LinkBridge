// src/modules/school-admin/career-fairs/SchoolCareerFairsPage.tsx
"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Lock,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import type { CareerFairEventStatus } from "./types/career-fairs.types";
import {
  SchoolCareerFairsProvider,
  useSchoolCareerFairsContext,
} from "./providers/SchoolCareerFairsProvider";
import { CareerFairsHeaderStats } from "./components/CareerFairsHeaderStats";
import { CareerFairEventCard } from "./components/CareerFairEventCard";
import { CareerFairFormModal } from "./components/CareerFairFormModal";
import { CancelEventDialog } from "./components/CancelEventDialog";
import { EventManageDrawer } from "./components/EventManageDrawer";

const STATUS_FILTER_TABS: Array<{ value: "ALL" | CareerFairEventStatus; label: string }> = [
  { value: "ALL", label: "All Events" },
  { value: "DRAFT", label: "Drafts" },
  { value: "PUBLISHED", label: "Published" },
  { value: "REGISTRATION_OPEN", label: "Registration Open" },
  { value: "LIVE", label: "Live" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

function SchoolCareerFairsContent() {
  const router = useRouter();
  const {
    schoolGate,
    events,
    isLoading,
    error,
    refresh,
    openCreateModal,
    openEditModal,
    openManageDrawer,
  } = useSchoolCareerFairsContext();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | CareerFairEventStatus>("ALL");

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter !== "ALL" && ev.event_status !== statusFilter) return false;
      if (q && !ev.title.toLowerCase().includes(q) && !ev.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [events, search, statusFilter]);

  if (isLoading) {
    return (
      <div className="space-y-6 pb-12">
        <div className="h-16 rounded-2xl bg-muted/60 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-muted/50 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-56 rounded-2xl bg-muted/50 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto py-16 px-4">
        <Card className="border-destructive/20 bg-card/80 backdrop-blur-xl rounded-2xl p-6 text-center">
          <CardContent className="p-0 flex flex-col items-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-foreground">Unable to Load Career Fairs</h3>
              <p className="text-xs text-muted-foreground">{error}</p>
            </div>
            <Button variant="outline" onClick={() => void refresh()} className="gap-2 rounded-xl">
              <RotateCcw className="w-4 h-4" /> Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (schoolGate && !schoolGate.canManageEvents) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="border-2 border-amber-500/30 bg-card/80 backdrop-blur-xl rounded-3xl p-8 text-center">
          <CardContent className="p-0 flex flex-col items-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Lock className="w-8 h-8" />
            </div>
            <div className="space-y-2 max-w-lg">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Verification Required • {schoolGate.verificationStatus}
              </p>
              <h2 className="text-2xl font-bold text-foreground">
                Career Fair Hosting Locked
              </h2>
              <p className="text-sm text-muted-foreground">
                {schoolGate.gateReason}
              </p>
            </div>
            <Button
              onClick={() => router.push("/linkbridge/school-admin/profile")}
              className="gap-2 rounded-xl"
            >
              Go to School Profile <ArrowRight className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <CareerFairsHeaderStats />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            className="pl-9 h-9 rounded-xl"
            placeholder="Search career fairs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {STATUS_FILTER_TABS.map((tab) => (
            <Button
              key={tab.value}
              size="sm"
              variant={statusFilter === tab.value ? "default" : "outline"}
              onClick={() => setStatusFilter(tab.value)}
              className="h-8 rounded-full text-xs shrink-0"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card/40 space-y-3">
          <CalendarDays className="w-10 h-10 text-muted-foreground mx-auto opacity-60" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-foreground">No Career Fair Events Found</h3>
            <p className="text-xs text-muted-foreground">
              {events.length === 0
                ? "Create your first campus career fair to invite verified employers and student cohorts."
                : "No events match your current search or status filter."}
            </p>
          </div>
          {events.length === 0 && (
            <Button onClick={openCreateModal} className="gap-1.5 rounded-xl">
              <Plus className="w-4 h-4" /> Create Career Fair
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredEvents.map((ev) => (
            <CareerFairEventCard
              key={ev.event_id}
              event={ev}
              onManage={openManageDrawer}
              onEdit={openEditModal}
            />
          ))}
        </div>
      )}

      <CareerFairFormModal />
      <CancelEventDialog />
      <EventManageDrawer />
    </div>
  );
}

export function SchoolCareerFairsPage() {
  return (
    <SchoolCareerFairsProvider>
      <SchoolCareerFairsContent />
    </SchoolCareerFairsProvider>
  );
}
