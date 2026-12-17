// src/modules/school-admin/career-fairs/components/CareerFairFormModal.tsx
"use client";

import React, { useEffect, useState } from "react";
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
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { combineDateAndTimeToIso, splitManilaDateAndTime } from "@/lib/datetime";
import type {
  CareerFairAccessScope,
  CareerFairEventFormat,
} from "../types/career-fairs.types";
import { useSchoolCareerFairsContext } from "../providers/SchoolCareerFairsProvider";

function defaultDateParts(offsetDays: number, time: string) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const split = splitManilaDateAndTime(d);
  return { date: split?.date ?? "2027-01-15", time };
}

export function CareerFairFormModal() {
  const {
    timeZone,
    isFormModalOpen,
    editingEvent,
    closeFormModal,
    availableCourses,
    availableSchoolYears,
    createEvent,
    updateEventDetails,
    isSubmitting,
  } = useSchoolCareerFairsContext();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [accessScope, setAccessScope] = useState<CareerFairAccessScope>("INSTITUTION_EXCLUSIVE");
  const [eventFormat, setEventFormat] = useState<CareerFairEventFormat>("ONLINE");
  const [venueAddress, setVenueAddress] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [externalRegistrationUrl, setExternalRegistrationUrl] = useState("");
  const [includeAlumni, setIncludeAlumni] = useState(true);
  const [selectedCourses, setSelectedCourses] = useState<number[]>([]);
  const [selectedYears, setSelectedYears] = useState<string[]>([]);
  const [regDate, setRegDate] = useState("");
  const [regTime, setRegTime] = useState("08:00");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("17:00");
  const [maxBooths, setMaxBooths] = useState("");
  const [maxAttendees, setMaxAttendees] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFormModalOpen) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setFormError(null);

      if (editingEvent) {
        const reg = splitManilaDateAndTime(editingEvent.registration_opens_at);
        const start = splitManilaDateAndTime(editingEvent.starts_at);
        const end = splitManilaDateAndTime(editingEvent.ends_at);

        setTitle(editingEvent.title);
        setDescription(editingEvent.description ?? "");
        setAccessScope(editingEvent.access_scope);
        setEventFormat(editingEvent.event_format ?? "ONLINE");
        setVenueAddress(editingEvent.venue_address ?? "");
        setMeetingUrl(editingEvent.meeting_url ?? "");
        setExternalRegistrationUrl(editingEvent.external_registration_url ?? "");
        setIncludeAlumni(editingEvent.include_alumni);
        setSelectedCourses(editingEvent.target_course_ids ?? []);
        setSelectedYears(editingEvent.target_school_years ?? []);
        setRegDate(reg?.date ?? "");
        setRegTime(reg?.time ?? "08:00");
        setStartDate(start?.date ?? "");
        setStartTime(start?.time ?? "09:00");
        setEndDate(end?.date ?? "");
        setEndTime(end?.time ?? "17:00");
        setMaxBooths(editingEvent.max_booths ? String(editingEvent.max_booths) : "");
        setMaxAttendees(editingEvent.max_attendees ? String(editingEvent.max_attendees) : "");
      } else {
        const regDef = defaultDateParts(1, "08:00");
        const startDef = defaultDateParts(7, "09:00");
        const endDef = defaultDateParts(7, "17:00");

        setTitle("");
        setDescription("");
        setAccessScope("INSTITUTION_EXCLUSIVE");
        setEventFormat("ONLINE");
        setVenueAddress("");
        setMeetingUrl("");
        setExternalRegistrationUrl("");
        setIncludeAlumni(true);
        setSelectedCourses([]);
        setSelectedYears([]);
        setRegDate(regDef.date);
        setRegTime(regDef.time);
        setStartDate(startDef.date);
        setStartTime(startDef.time);
        setEndDate(endDef.date);
        setEndTime(endDef.time);
        setMaxBooths("");
        setMaxAttendees("");
      }
    });
    return () => {
      active = false;
    };
  }, [isFormModalOpen, editingEvent]);

  const toggleCourse = (id: number) => {
    setSelectedCourses((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const toggleYear = (year: string) => {
    setSelectedYears((prev) =>
      prev.includes(year) ? prev.filter((y) => y !== year) : [...prev, year]
    );
  };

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
      const updated = await updateEventDetails(editingEvent.event_id, {
        title: title.trim(),
        description: description.trim() || null,
        access_scope: accessScope,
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
        target_course_ids: selectedCourses.length > 0 ? selectedCourses : null,
        target_school_years: selectedYears.length > 0 ? selectedYears : null,
        include_alumni: includeAlumni,
        registration_opens_at: regIso,
        starts_at: startIso,
        ends_at: endIso,
        max_booths: parsedBooths,
        max_attendees: parsedAttendees,
      });
      if (updated) closeFormModal();
      return;
    }

    const created = await createEvent({
      title: title.trim(),
      description: description.trim() || null,
      banner_file_id: null,
      access_scope: accessScope,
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
      target_course_ids: selectedCourses.length > 0 ? selectedCourses : null,
      target_school_years: selectedYears.length > 0 ? selectedYears : null,
      include_alumni: includeAlumni,
      registration_opens_at: regIso,
      starts_at: startIso,
      ends_at: endIso,
      max_booths: parsedBooths,
      max_attendees: parsedAttendees,
      initial_status: initialStatus,
    });
    if (created) closeFormModal();
  };

  return (
    <Dialog open={isFormModalOpen} onOpenChange={(open) => !open && closeFormModal()}>
      <DialogContent className="w-[95vw] sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingEvent ? "Edit Career Fair Event" : "Create Campus Career Fair"}
          </DialogTitle>
          <DialogDescription>
            Configure event schedule ({timeZone}), access rules, capacity caps, and target cohorts.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {formError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-medium">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="cf-title">Event Title *</Label>
            <Input
              id="cf-title"
              placeholder="e.g., 2027 Annual Engineering & Tech Campus Career Fair"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cf-desc">Event Overview</Label>
            <Textarea
              id="cf-desc"
              rows={3}
              placeholder="Share participating industries, dress code, or screening guidelines..."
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
              <Label className="text-xs font-semibold whitespace-nowrap">Access Scope</Label>
              <Select
                value={accessScope}
                onValueChange={(v) => setAccessScope(v as CareerFairAccessScope)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INSTITUTION_EXCLUSIVE">Institution Exclusive</SelectItem>
                  <SelectItem value="PUBLIC">Public Platform Fair</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cf-max-booths" className="text-xs font-semibold whitespace-nowrap">
                Max Employer Booths
              </Label>
              <Input
                id="cf-max-booths"
                type="number"
                min={1}
                max={1000}
                placeholder="Unlimited"
                value={maxBooths}
                onChange={(e) => setMaxBooths(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cf-max-attendees" className="text-xs font-semibold whitespace-nowrap">
                Max Student Attendees
              </Label>
              <Input
                id="cf-max-attendees"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Event Format *</Label>
                <Select
                  value={eventFormat}
                  onValueChange={(v) => setEventFormat(v as CareerFairEventFormat)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ONLINE">Online (Virtual)</SelectItem>
                    <SelectItem value="ONSITE">On-Site (Campus Venue)</SelectItem>
                    <SelectItem value="HYBRID">Hybrid (Online + On-Site)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cf-ext-reg" className="text-xs font-semibold">
                  External Registration Link (Optional)
                </Label>
                <Input
                  id="cf-ext-reg"
                  type="url"
                  placeholder="https://forms.gle/..."
                  value={externalRegistrationUrl}
                  onChange={(e) => setExternalRegistrationUrl(e.target.value)}
                  maxLength={500}
                />
              </div>
            </div>

            {(eventFormat === "ONSITE" || eventFormat === "HYBRID") && (
              <div className="space-y-1.5">
                <Label htmlFor="cf-venue" className="text-xs font-semibold">
                  Venue Address *
                </Label>
                <Input
                  id="cf-venue"
                  placeholder="e.g., University Gymnasium, Main Campus, Manila"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  maxLength={300}
                />
              </div>
            )}

            {(eventFormat === "ONLINE" || eventFormat === "HYBRID") && (
              <div className="space-y-1.5">
                <Label htmlFor="cf-meeting-url" className="text-xs font-semibold">
                  Main Event Lobby / Meeting URL (Optional)
                </Label>
                <Input
                  id="cf-meeting-url"
                  type="url"
                  placeholder="https://meet.google.com/... or https://zoom.us/..."
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  maxLength={500}
                />
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Include Verified Alumni</p>
                <p className="text-xs text-muted-foreground">
                  Allow registered alumni in your roster to be invited and attend.
                </p>
              </div>
              <Switch checked={includeAlumni} onCheckedChange={setIncludeAlumni} />
            </div>

            {availableCourses.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">
                  Target Degree Programs (leave unchecked for all programs)
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-40 overflow-y-auto p-3 rounded-lg border border-border bg-background">
                  {availableCourses.map((c) => (
                    <label
                      key={c.school_course_id}
                      className="flex items-start gap-2 text-xs cursor-pointer leading-snug"
                    >
                      <Checkbox
                        checked={selectedCourses.includes(c.school_course_id)}
                        onCheckedChange={() => toggleCourse(c.school_course_id)}
                        className="mt-0.5 shrink-0"
                      />
                      <span>{c.course_name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {availableSchoolYears.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs">
                  Target School Years (leave unchecked for all years)
                </Label>
                <div className="flex flex-wrap gap-2">
                  {availableSchoolYears.map((yr) => {
                    const active = selectedYears.includes(yr);
                    return (
                      <Button
                        key={yr}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() => toggleYear(yr)}
                        className="h-7 text-xs rounded-full"
                      >
                        {yr}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={closeFormModal} disabled={isSubmitting}>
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
                {isSubmitting ? "Creating..." : "Publish Event"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
