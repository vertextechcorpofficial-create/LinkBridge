// src/app/(linkbridge)/linkbridge/freelancer/career-fairs/[eventId]/page.tsx
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { PortalPageHeader } from "@/components/shared/layout/PortalPageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Users,
  Video,
  XCircle,
} from "lucide-react";
import { formatDisplayDateTime } from "@/lib/datetime";
import type { StudentCareerFairInviteView } from "@/modules/school-admin/career-fairs/types/career-fairs.types";

export default function FreelancerCareerFairRsvpPage() {
  const params = useParams<{ eventId: string }>();
  const router = useRouter();
  const eventId = params?.eventId ?? "";

  const [view, setView] = useState<StudentCareerFairInviteView | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEvent = useCallback(async () => {
    if (!eventId) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/freelancer/career-fairs/${encodeURIComponent(eventId)}/rsvp`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Unable to load career fair details.");
      setView(json as StudentCareerFairInviteView);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load career fair details.");
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadEvent();
    });
    return () => {
      active = false;
    };
  }, [loadEvent]);

  const handleRsvpAction = async (action: "register" | "cancel") => {
    if (!eventId) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(
        `/api/freelancer/career-fairs/${encodeURIComponent(eventId)}/rsvp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Failed to update RSVP.");
      setView(json as StudentCareerFairInviteView);
      toast.success(
        action === "register"
          ? "Your attendance RSVP is confirmed!"
          : "Your RSVP has been cancelled."
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update RSVP.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentStatus = view?.rsvp?.rsvp_status ?? null;
  const isRegistered = currentStatus === "REGISTERED" || currentStatus === "ATTENDED";

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <PortalPageHeader />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10">
        <div className="max-w-3xl mx-auto space-y-6 pb-12">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/linkbridge/freelancer/dashboard")}
            className="gap-1.5 text-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Button>

          {isLoading ? (
            <div className="h-64 rounded-2xl bg-muted/50 animate-pulse" />
          ) : error || !view ? (
            <Card className="border-destructive/20 bg-card/80 backdrop-blur-xl rounded-2xl p-8 text-center">
              <CardContent className="p-0 flex flex-col items-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-foreground">
                    Career Fair Unavailable
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {error ?? "This career fair is unavailable."}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border border-border/80 bg-card/85 backdrop-blur-xl rounded-3xl overflow-hidden shadow-sm">
              <CardContent className="p-6 sm:p-8 space-y-6">
                <div className="space-y-2 border-b border-border/70 pb-5">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant="outline"
                        className="text-xs font-semibold rounded-full bg-primary/10 text-primary border-primary/30 gap-1.5"
                      >
                        <GraduationCap className="w-3.5 h-3.5" />
                        {view.school?.school_name ?? "Host Institution"}
                      </Badge>
                      <Badge variant="outline" className="text-xs rounded-full gap-1">
                        {view.event.event_format === "ONSITE" ? (
                          <MapPin className="w-3 h-3 text-amber-500" />
                        ) : (
                          <Video className="w-3 h-3 text-primary" />
                        )}
                        {view.event.event_format}
                      </Badge>
                    </div>

                    <Badge
                      variant="outline"
                      className={`text-xs font-semibold rounded-full ${
                        isRegistered
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                          : ""
                      }`}
                    >
                      {currentStatus ? `RSVP: ${currentStatus}` : "Not Registered"}
                    </Badge>
                  </div>

                  <h1 className="text-2xl font-bold text-foreground pt-1">
                    {view.event.title}
                  </h1>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-primary" />
                      Starts:{" "}
                      {formatDisplayDateTime(view.event.starts_at, {
                        timeZone: view.event.timezone,
                        includeTimeZoneLabel: false,
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-primary" />
                      Ends:{" "}
                      {formatDisplayDateTime(view.event.ends_at, {
                        timeZone: view.event.timezone,
                        includeTimeZoneLabel: false,
                      })}
                    </span>
                    {view.spotsRemaining !== null && (
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-primary" />
                        {view.spotsRemaining} spots remaining
                      </span>
                    )}
                  </div>
                </div>

                {(view.event.venue_address ||
                  view.event.meeting_url ||
                  view.event.external_registration_url) && (
                  <div className="p-4 rounded-2xl bg-muted/30 border border-border/70 space-y-2 text-xs">
                    {view.event.venue_address && (
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-foreground">Venue Address</p>
                          <p className="text-muted-foreground">{view.event.venue_address}</p>
                        </div>
                      </div>
                    )}
                    {view.event.meeting_url && (
                      <div className="flex items-center gap-2">
                        <Video className="w-4 h-4 text-primary shrink-0" />
                        <a
                          href={view.event.meeting_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                        >
                          Open Event Meeting Link <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}
                    {view.event.external_registration_url && (
                      <div className="flex items-center gap-2">
                        <ExternalLink className="w-4 h-4 text-primary shrink-0" />
                        <a
                          href={view.event.external_registration_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                        >
                          Open External Registration Form <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {view.event.description && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Event Overview
                    </h3>
                    <div
                      className="prose prose-sm dark:prose-invert max-w-none text-sm"
                      dangerouslySetInnerHTML={{ __html: view.event.description }}
                    />
                  </div>
                )}

                <div className="pt-4 border-t border-border/70 flex flex-wrap items-center gap-3">
                  {!isRegistered ? (
                    <Button
                      disabled={isSubmitting || !view.canRegister}
                      onClick={() => void handleRsvpAction("register")}
                      className="gap-2 rounded-xl h-10 px-5 font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isSubmitting
                        ? "Confirming..."
                        : view.canRegister
                        ? "Confirm Attendance (RSVP)"
                        : "Registration Unavailable"}
                    </Button>
                  ) : (
                    <>
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        You are registered for this career fair
                      </div>
                      {currentStatus === "REGISTERED" && (
                        <Button
                          variant="outline"
                          disabled={isSubmitting}
                          onClick={() => void handleRsvpAction("cancel")}
                          className="gap-2 rounded-xl h-10 px-4 text-destructive hover:text-destructive"
                        >
                          <XCircle className="w-4 h-4" />
                          Cancel RSVP
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
