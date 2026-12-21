// src/modules/school-admin/career-fairs/providers/SchoolCareerFairsProvider.tsx
"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import type { CareerFairEventWithStats } from "../types/career-fairs.types";
import { useSchoolCareerFairs } from "../hooks/useSchoolCareerFairs";

type ManageDrawerTab = "overview" | "booths" | "cohorts";

interface SchoolCareerFairsContextValue extends ReturnType<typeof useSchoolCareerFairs> {
  selectedEventId: number | null;
  selectedEvent: CareerFairEventWithStats | null;
  manageTab: ManageDrawerTab;
  isFormModalOpen: boolean;
  editingEvent: CareerFairEventWithStats | null;
  cancellingEvent: CareerFairEventWithStats | null;
  openCreateModal: () => void;
  openEditModal: (event: CareerFairEventWithStats) => void;
  closeFormModal: () => void;
  openManageDrawer: (eventId: number, tab?: ManageDrawerTab) => void;
  closeManageDrawer: () => void;
  setManageTab: (tab: ManageDrawerTab) => void;
  setCancellingEvent: (event: CareerFairEventWithStats | null) => void;
}

const SchoolCareerFairsContext = createContext<SchoolCareerFairsContextValue | null>(null);

export function SchoolCareerFairsProvider({ children }: { children: React.ReactNode }) {
  const fairs = useSchoolCareerFairs();
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [manageTab, setManageTab] = useState<ManageDrawerTab>("overview");
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CareerFairEventWithStats | null>(null);
  const [cancellingEvent, setCancellingEvent] = useState<CareerFairEventWithStats | null>(null);

  const selectedEvent = useMemo(
    () => fairs.events.find((e) => e.event_id === selectedEventId) ?? null,
    [fairs.events, selectedEventId]
  );

  const value = useMemo<SchoolCareerFairsContextValue>(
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
    <SchoolCareerFairsContext.Provider value={value}>
      {children}
    </SchoolCareerFairsContext.Provider>
  );
}

export function useSchoolCareerFairsContext(): SchoolCareerFairsContextValue {
  const ctx = useContext(SchoolCareerFairsContext);
  if (!ctx) {
    throw new Error("useSchoolCareerFairsContext must be used inside SchoolCareerFairsProvider.");
  }
  return ctx;
}
