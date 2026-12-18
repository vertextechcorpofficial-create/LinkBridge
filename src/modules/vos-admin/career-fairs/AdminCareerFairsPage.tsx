// src/modules/vos-admin/career-fairs/AdminCareerFairsPage.tsx
"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, CalendarDays, Plus, RotateCcw, Search } from "lucide-react";
import type {
  AdminCareerFairEventStatus,
  AdminHostScopeFilter,
} from "./types/admin-career-fairs.types";
import {
  AdminCareerFairsProvider,
  useAdminCareerFairsContext,
} from "./providers/AdminCareerFairsProvider";
import { AdminCareerFairsHeader } from "./components/AdminCareerFairsHeader";
import { AdminEventCard } from "./components/AdminEventCard";
import { AdminEventFormModal } from "./components/AdminEventFormModal";
import { AdminCancelEventDialog } from "./components/AdminCancelEventDialog";
import { AdminEventManageDrawer } from "./components/AdminEventManageDrawer";
import { AdminPaginationBar, paginateAdminList } from "./components/AdminPaginationBar";

const EVENTS_PAGE_SIZE = 9;

const HOST_FILTER_TABS: Array<{ value: AdminHostScopeFilter; label: string }> = [
  { value: "ALL", label: "All Hosts" },
  { value: "PLATFORM", label: "Platform Fairs" },
  { value: "SCHOOL", label: "School Fairs" },
];

const STATUS_FILTER_TABS: Array<{ value: "ALL" | AdminCareerFairEventStatus; label: string }> = [
  { value: "ALL", label: "All Statuses" },
  { value: "DRAFT", label: "Drafts" },
  { value: "PUBLISHED", label: "Published" },
  { value: "REGISTRATION_OPEN", label: "Registration Open" },
  { value: "LIVE", label: "Live" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

function AdminCareerFairsContent() {
  const {
    events,
    isLoading,
    error,
    refresh,
    openCreateModal,
    openEditModal,
    openManageDrawer,
  } = useAdminCareerFairsContext();

  const [search, setSearch] = useState("");
  const [hostFilter, setHostFilter] = useState<AdminHostScopeFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AdminCareerFairEventStatus>("ALL");
  const [page, setPage] = useState(1);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (hostFilter !== "ALL" && ev.host_type !== hostFilter) return false;
      if (statusFilter !== "ALL" && ev.event_status !== statusFilter) return false;
      if (
        q &&
        !ev.title.toLowerCase().includes(q) &&
        !ev.slug.toLowerCase().includes(q) &&
        !(ev.host_school_name ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [events, search, hostFilter, statusFilter]);

  const paged = paginateAdminList(filteredEvents, page, EVENTS_PAGE_SIZE);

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

  return (
    <div className="space-y-6 pb-12">
      <AdminCareerFairsHeader />

      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              className="pl-9 h-9 rounded-xl"
              placeholder="Search fairs or schools..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {HOST_FILTER_TABS.map((tab) => (
              <Button
                key={tab.value}
                size="sm"
                variant={hostFilter === tab.value ? "default" : "outline"}
                onClick={() => {
                  setHostFilter(tab.value);
                  setPage(1);
                }}
                className="h-8 rounded-full text-xs shrink-0"
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STATUS_FILTER_TABS.map((tab) => (
            <Button
              key={tab.value}
              size="sm"
              variant={statusFilter === tab.value ? "secondary" : "ghost"}
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className="h-7 rounded-full text-xs shrink-0"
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
                ? "Create a platform-wide industry career fair to get started."
                : "No events match your current search or filter selection."}
            </p>
          </div>
          {events.length === 0 && (
            <Button onClick={openCreateModal} className="gap-1.5 rounded-xl">
              <Plus className="w-4 h-4" /> Create Platform Fair
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {paged.pageItems.map((ev) => (
              <AdminEventCard
                key={ev.event_id}
                event={ev}
                onManage={openManageDrawer}
                onEdit={openEditModal}
              />
            ))}
          </div>
          <AdminPaginationBar
            page={paged.safePage}
            pageSize={EVENTS_PAGE_SIZE}
            total={filteredEvents.length}
            onPageChange={setPage}
          />
        </>
      )}

      <AdminEventFormModal />
      <AdminCancelEventDialog />
      <AdminEventManageDrawer />
    </div>
  );
}

export function AdminCareerFairsPage() {
  return (
    <AdminCareerFairsProvider>
      <AdminCareerFairsContent />
    </AdminCareerFairsProvider>
  );
}
