// src/modules/vos-admin/career-fairs/providers/AdminCareerFairsProvider.tsx
"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import type { AdminCareerFairEventWithStats } from "../types/admin-career-fairs.types";
import { useAdminCareerFairs } from "../hooks/useAdminCareerFairs";

type AdminManageDrawerTab = "overview" | "booths" | "turnout";

interface AdminCareerFairsContextValue extends ReturnType<typeof useAdminCareerFairs> {
  selectedEventId: number | null;
  selectedEvent: AdminCareerFairEventWithStats | null;
  manageTab: AdminManageDrawerTab;
  isFormModalOpen: boolean;
  editingEvent: AdminCareerFairEventWithStats | null;
  cancellingEvent: AdminCareerFairEventWithStats | null;
  openCreateModal: () => void;
  openEditModal: (event: AdminCareerFairEventWithStats) => void;
  closeFormModal: () => void;
  openManageDrawer: (eventId: number, tab?: AdminManageDrawerTab) => void;
  closeManageDrawer: () => void;
  setManageTab: (tab: AdminManageDrawerTab) => void;
  setCancellingEvent: (event: AdminCareerFairEventWithStats | null) => void;
}

const AdminCareerFairsContext = createContext<AdminCareerFairsContextValue | null>(null);

export function AdminCareerFairsProvider({ children }: { children: React.ReactNode }) {
  const fairs = useAdminCareerFairs();
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [manageTab, setManageTab] = useState<AdminManageDrawerTab>("overview");
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AdminCareerFairEventWithStats | null>(null);
  const [cancellingEvent, setCancellingEvent] = useState<AdminCareerFairEventWithStats | null>(null);

  const selectedEvent = useMemo(
    () => fairs.events.find((e) => e.event_id === selectedEventId) ?? null,
    [fairs.events, selectedEventId]
  );

  const value = useMemo<AdminCareerFairsContextValue>(
    () => ({
      ...fairs,
      selectedEventId,
      selectedEvent,
      manageTab,
      isFormModalOpen,
      editingEvent,
      cancellingEvent,
      openCreateModal: () => {
        setEditingEvent(null);
        setIsFormModalOpen(true);
      },
      openEditModal: (event) => {
        setEditingEvent(event);
        setIsFormModalOpen(true);
      },
      closeFormModal: () => {
        setIsFormModalOpen(false);
        setEditingEvent(null);
      },
      openManageDrawer: (eventId, tab = "overview") => {
        setSelectedEventId(eventId);
        setManageTab(tab);
      },
      closeManageDrawer: () => setSelectedEventId(null),
      setManageTab,
      setCancellingEvent,
    }),
    [fairs, selectedEventId, selectedEvent, manageTab, isFormModalOpen, editingEvent, cancellingEvent]
  );

  return (
    <AdminCareerFairsContext.Provider value={value}>
      {children}
    </AdminCareerFairsContext.Provider>
  );
}

export function useAdminCareerFairsContext(): AdminCareerFairsContextValue {
  const ctx = useContext(AdminCareerFairsContext);
  if (!ctx) {
    throw new Error("useAdminCareerFairsContext must be used inside AdminCareerFairsProvider.");
  }
  return ctx;
}
