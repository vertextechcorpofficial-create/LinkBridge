// src/modules/vos-admin/career-fairs/components/AdminEventFormModal.tsx
"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { combineDateAndTimeToIso, splitManilaDateAndTime } from "@/lib/datetime";
import type {
  AdminCareerFairEventFormat,
  AdminCareerFairEventWithStats,
} from "../types/admin-career-fairs.types";
import { useAdminCareerFairsContext } from "../providers/AdminCareerFairsProvider";

function defaultDateParts(offsetDays: number, time: string) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const split = splitManilaDateAndTime(d);
  return { date: split?.date ?? "2027-01-15", time };
}

function AdminEventFormBody({
  editingEvent,
  timeZone,
  isSubmitting,
  onClose,
  onCreate,
  onUpdate,
}: {
  editingEvent: AdminCareerFairEventWithStats | null;
  timeZone: string;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: ReturnType<typeof useAdminCareerFairsContext>["createPlatformEvent"];
  onUpdate: ReturnType<typeof useAdminCareerFairsContext>["updatePlatformEvent"];
}) {
  const regInit = editingEvent
    ? splitManilaDateAndTime(editingEvent.registration_opens_at)
    : defaultDateParts(1, "08:00");
  const startInit = editingEvent
    ? splitManilaDateAndTime(editingEvent.starts_at)
    : defaultDateParts(7, "09:00");
  const endInit = editingEvent
    ? splitManilaDateAndTime(editingEvent.ends_at)
    : defaultDateParts(7, "17:00");

  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [description, setDescription] = useState(editingEvent?.description ?? "");
  const [eventFormat, setEventFormat] = useState<AdminCareerFairEventFormat>(
    editingEvent?.event_format ?? "ONLINE"
  );
  const [venueAddress, setVenueAddress] = useState(editingEvent?.venue_address ?? "");
  const [meetingUrl, setMeetingUrl] = useState(editingEvent?.meeting_url ?? "");
  const [externalRegistrationUrl, setExternalRegistrationUrl] = useState(
    editingEvent?.external_registration_url ?? ""
  );
  const [regDate, setRegDate] = useState(regInit?.date ?? "");
  const [regTime, setRegTime] = useState(regInit?.time ?? "08:00");
  const [startDate, setStartDate] = useState(startInit?.date ?? "");
  const [startTime, setStartTime] = useState(startInit?.time ?? "09:00");
  const [endDate, setEndDate] = useState(endInit?.date ?? "");
  const [endTime, setEndTime] = useState(endInit?.time ?? "17:00");
  const [maxBooths, setMaxBooths] = useState(
    editingEvent?.max_booths ? String(editingEvent.max_booths) : ""
  );
  const [maxAttendees, setMaxAttendees] = useState(
    editingEvent?.max_attendees ? String(editingEvent.max_attendees) : ""
  );
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (initialStatus: "DRAFT" | "PUBLISHED") => {
    setFormError(null);
    const regIso = combineDateAndTimeToIso(regDate, regTime);
    const startIso = combineDateAndTimeToIso(startDate, startTime);
    const endIso = combineDateAndTimeToIso(endDate, endTime);

    if (!title.trim() || title.trim().length < 3) {
      setFormError("Event title must be at least 3 characters.");
      return;
    }
    if (!regIso || !startIso || !endIso) {
      setFormError("Please enter valid dates and hours for all schedule fields.");
      return;
    }
    if (
      (eventFormat === "ONSITE" || eventFormat === "HYBRID") &&
      venueAddress.trim().length < 3
    ) {
      setFormError("Venue address is required for on-site or hybrid career fairs.");
      return;
    }

    const parsedBooths = maxBooths.trim() ? Number(maxBooths) : null;
    const parsedAttendees = maxAttendees.trim() ? Number(maxAttendees) : null;

    if (editingEvent) {
      const updated = await onUpdate(editingEvent.event_id, {
        title: title.trim(),
        description: description.trim() || null,
        event_format: eventFormat,
        venue_address:
          eventFormat === "ONSITE" || eventFormat === "HYBRID"
            ? venueAddress.trim() || null
            : null,
        meeting_url:
          eventFormat === "ONLINE" || eventFormat === "HYBRID"
            ? meetingUrl.trim() || null
            : null,
        external_registration_url: externalRegistrationUrl.trim() || null,
        registration_opens_at: regIso,
        starts_at: startIso,
        ends_at: endIso,
        max_booths: parsedBooths,
        max_attendees: parsedAttendees,
      });
      if (updated) onClose();
      return;
    }

    const created = await onCreate({
      title: title.trim(),
      description: description.trim() || null,
      event_format: eventFormat,
      venue_address:
        eventFormat === "ONSITE" || eventFormat === "HYBRID"
          ? venueAddress.trim() || null
          : null,
      meeting_url:
        eventFormat === "ONLINE" || eventFormat === "HYBRID"
          ? meetingUrl.trim() || null
          : null,
      external_registration_url: externalRegistrationUrl.trim() || null,
      registration_opens_at: regIso,
      starts_at: startIso,
      ends_at: endIso,
      max_booths: parsedBooths,
      max_attendees: parsedAttendees,
      initial_status: initialStatus,
    });
    if (created) onClose();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {editingEvent ? "Edit Platform Career Fair" : "Create Platform-Wide Career Fair"}
        </DialogTitle>
        <DialogDescription>
          Configure public industry fair schedule ({timeZone}), format, venue or meeting link, and capacity caps.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-5 py-2">
        {formError && (
          <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-medium">
            {formError}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="admin-cf-title">Event Title *</Label>
          <Input
            id="admin-cf-title"
            placeholder="e.g., 2027 LinkBridge National Tech & Business Hiring Fair"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-cf-desc">Event Overview</Label>
          <Textarea
            id="admin-cf-desc"
            rows={3}
            placeholder="Describe participating industries, eligibility, and screening process..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3 rounded-xl border border-border/70 bg-muted/20 space-y-2">
            <Label className="text-xs font-semibold block">Registration Opens</Label>
            <Input type="date" value={regDate} onChange={(e) => setRegDate(e.target.value)} />
            <Input type="time" value={regTime} onChange={(e) => setRegTime(e.target.value)} />
          </div>
          <div className="p-3 rounded-xl border border-border/70 bg-muted/20 space-y-2">
            <Label className="text-xs font-semibold block">Event Starts</Label>
            <Input
              type="date"
              value={startDate}
              disabled={editingEvent?.event_status === "LIVE"}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              type="time"
              value={startTime}
              disabled={editingEvent?.event_status === "LIVE"}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div className="p-3 rounded-xl border border-border/70 bg-muted/20 space-y-2">
            <Label className="text-xs font-semibold block">Event Ends</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold whitespace-nowrap">Event Format *</Label>
            <Select
              value={eventFormat}
              onValueChange={(v) => setEventFormat(v as AdminCareerFairEventFormat)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ONLINE">Online (Virtual)</SelectItem>
                <SelectItem value="ONSITE">On-Site (Physical Venue)</SelectItem>
                <SelectItem value="HYBRID">Hybrid (Online + On-Site)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-cf-max-booths" className="text-xs font-semibold whitespace-nowrap">
              Max Employer Booths
            </Label>
            <Input
              id="admin-cf-max-booths"
              type="number"
              min={1}
              max={1000}
              placeholder="Unlimited"
              value={maxBooths}
              onChange={(e) => setMaxBooths(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-cf-max-att" className="text-xs font-semibold whitespace-nowrap">
              Max Attendees
            </Label>
            <Input
              id="admin-cf-max-att"
              type="number"
              min={1}
              max={100000}
              placeholder="Unlimited"
              value={maxAttendees}
              onChange={(e) => setMaxAttendees(e.target.value)}
            />
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3">
          {(eventFormat === "ONSITE" || eventFormat === "HYBRID") && (
            <div className="space-y-1.5">
              <Label htmlFor="admin-cf-venue" className="text-xs font-semibold">
                Venue Address *
              </Label>
              <Input
                id="admin-cf-venue"
                placeholder="e.g., SMX Convention Center, Pasay City"
                value={venueAddress}
                onChange={(e) => setVenueAddress(e.target.value)}
                maxLength={300}
              />
            </div>
          )}

          {(eventFormat === "ONLINE" || eventFormat === "HYBRID") && (
            <div className="space-y-1.5">
              <Label htmlFor="admin-cf-meeting" className="text-xs font-semibold">
                Main Event Lobby / Meeting URL (Optional)
              </Label>
              <Input
                id="admin-cf-meeting"
                type="url"
                placeholder="https://meet.google.com/... or https://zoom.us/..."
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                maxLength={500}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="admin-cf-ext-reg" className="text-xs font-semibold">
              External Registration Link (Optional)
            </Label>
            <Input
              id="admin-cf-ext-reg"
              type="url"
              placeholder="https://forms.gle/..."
              value={externalRegistrationUrl}
              onChange={(e) => setExternalRegistrationUrl(e.target.value)}
              maxLength={500}
            />
          </div>
        </div>
      </div>

      <DialogFooter className="gap-2 sm:gap-2">
        <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        {editingEvent ? (
          <Button onClick={() => void handleSubmit("DRAFT")} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        ) : (
          <>
            <Button
              variant="secondary"
              onClick={() => void handleSubmit("DRAFT")}
              disabled={isSubmitting}
            >
              Save as Draft
            </Button>
            <Button onClick={() => void handleSubmit("PUBLISHED")} disabled={isSubmitting}>
              {isSubmitting ? "Publishing..." : "Publish Fair"}
            </Button>
          </>
        )}
      </DialogFooter>
    </>
  );
}

export function AdminEventFormModal() {
  const {
    timeZone,
    isFormModalOpen,
    editingEvent,
    closeFormModal,
    createPlatformEvent,
    updatePlatformEvent,
    isSubmitting,
  } = useAdminCareerFairsContext();

  return (
    <Dialog open={isFormModalOpen} onOpenChange={(open) => !open && closeFormModal()}>
      <DialogContent className="w-[95vw] sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        {isFormModalOpen && (
          <AdminEventFormBody
            key={editingEvent ? `edit-${editingEvent.event_id}` : "create"}
            editingEvent={editingEvent}
            timeZone={timeZone}
            isSubmitting={isSubmitting}
            onClose={closeFormModal}
            onCreate={createPlatformEvent}
            onUpdate={updatePlatformEvent}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
