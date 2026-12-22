// src/app/(linkbridge)/linkbridge/client/career-fairs/invites/[token]/page.tsx
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { PortalPageHeader } from "@/components/shared/layout/PortalPageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  MapPin,
  Video,
  XCircle,
} from "lucide-react";
import { formatDisplayDateTime } from "@/lib/datetime";
import { sanitizeHtml } from "@/lib/sanitize-html";
import type {
  CareerFairMeetingFormat,
  CareerFairQueueMode,
  ClientEmployerInviteView,
} from "@/modules/school-admin/career-fairs/types/career-fairs.types";

export default function ClientCareerFairInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token ?? "";

  const [view, setView] = useState<ClientEmployerInviteView | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [meetingFormat, setMeetingFormat] = useState<CareerFairMeetingFormat>("ONLINE");
  const [queueMode, setQueueMode] = useState<CareerFairQueueMode>("TIME_SLOTTED");
  const [externalMeetingUrl, setExternalMeetingUrl] = useState("");
  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  const loadInvite = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/client/career-fairs/invites/${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Unable to load booth invitation.");
      const loaded = json as ClientEmployerInviteView;
      setView(loaded);
      setMeetingFormat(loaded.invite.meeting_format ?? "ONLINE");
      setQueueMode(loaded.invite.queue_mode ?? "TIME_SLOTTED");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load booth invitation.");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadInvite();
    });
    return () => {
      active = false;
    };
  }, [loadInvite]);

  const handleRespond = async (action: "accept" | "decline") => {
    if (!token) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(
        `/api/client/career-fairs/invites/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            ...(action === "accept"
              ? {
                  meeting_format: meetingFormat,
                  queue_mode: queueMode,
                  external_meeting_url:
                    meetingFormat === "ONLINE"
                      ? externalMeetingUrl.trim() || null
                      : null,
                }
              : {
                  decline_reason: declineReason.trim() || null,
                }),
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Failed to submit your response.");
      setView(json as ClientEmployerInviteView);
      setShowDeclineBox(false);
      toast.success(
        action === "accept"
          ? "Booth confirmed and created for this career fair!"
          : "Invitation declined."
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit your response.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <PortalPageHeader />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10">
        <div className="max-w-3xl mx-auto space-y-6 pb-12">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/linkbridge/client/dashboard")}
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
                    Invitation Unavailable
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {error ?? "This invitation link is invalid or unavailable."}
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
                        {view.school?.school_name ?? "Partner Institution"}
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
                      className="text-xs font-semibold rounded-full"
                    >
                      Invite Status: {view.invite.invite_status}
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
                    {view.event.venue_address && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-primary" />
                        {view.event.venue_address}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-muted/30 border border-border/70 space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-primary" />
                    Invited Company
                  </p>
                  <p className="text-sm font-bold text-foreground">
                    {view.invite.company_name}
                  </p>
                </div>

                {view.invite.invitation_note && (
                  <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 space-y-1">
                    <p className="text-xs font-semibold text-primary">
                      Message from {view.school?.school_name ?? "Host School"}
                    </p>
                    <p className="text-sm text-foreground">{view.invite.invitation_note}</p>
                  </div>
                )}

                {view.event.description && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Event Overview
                    </h3>
                    <div
                      className="prose prose-sm dark:prose-invert max-w-none text-sm"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(view.event.description) }}
                    />
                  </div>
                )}

                {view.invite.invite_status === "PENDING" ? (
                  <div className="space-y-5 pt-4 border-t border-border/70">
                    <div className="p-4 rounded-2xl border border-border/80 bg-muted/20 space-y-4">
                      <h3 className="text-sm font-semibold text-foreground">
                        Configure Your Booth Setup
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold">Booth Format</Label>
                          <Select
                            value={meetingFormat}
                            onValueChange={(v) =>
                              setMeetingFormat(v as CareerFairMeetingFormat)
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ONLINE">Online (Video Meeting)</SelectItem>
                              <SelectItem value="ONSITE">On-Site (In-Person)</SelectItem>
                              <SelectItem value="PHONE">Phone Screening</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold">Screening Queue Mode</Label>
                          <Select
                            value={queueMode}
                            onValueChange={(v) => setQueueMode(v as CareerFairQueueMode)}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="TIME_SLOTTED">Time-Slotted</SelectItem>
                              <SelectItem value="FIRST_COME">First-Come Queue</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {meetingFormat === "ONLINE" && (
                        <div className="space-y-1.5">
                          <Label htmlFor="booth-meeting-url" className="text-xs font-semibold">
                            Booth Meeting URL (Optional)
                          </Label>
                          <Input
                            id="booth-meeting-url"
                            type="url"
                            placeholder="https://meet.google.com/... or https://zoom.us/..."
                            value={externalMeetingUrl}
                            onChange={(e) => setExternalMeetingUrl(e.target.value)}
                            maxLength={500}
                          />
                        </div>
                      )}
                    </div>

                    {showDeclineBox && (
                      <div className="space-y-2">
                        <Label htmlFor="decline-reason" className="text-xs">
                          Optional Decline Reason
                        </Label>
                        <Textarea
                          id="decline-reason"
                          rows={2}
                          placeholder="Let the school know why your team cannot attend..."
                          value={declineReason}
                          onChange={(e) => setDeclineReason(e.target.value)}
                          maxLength={500}
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        disabled={isSubmitting}
                        onClick={() => void handleRespond("accept")}
                        className="gap-2 rounded-xl h-10 px-5 font-semibold"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {isSubmitting ? "Confirming..." : "Confirm & Create Booth"}
                      </Button>

                      {!showDeclineBox ? (
                        <Button
                          variant="outline"
                          disabled={isSubmitting}
                          onClick={() => setShowDeclineBox(true)}
                          className="gap-2 rounded-xl h-10 px-4 text-destructive hover:text-destructive"
                        >
                          <XCircle className="w-4 h-4" />
                          Decline Invitation
                        </Button>
                      ) : (
                        <>
                          <Button
                            variant="destructive"
                            disabled={isSubmitting}
                            onClick={() => void handleRespond("decline")}
                            className="gap-2 rounded-xl h-10 px-4"
                          >
                            Submit Decline
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={isSubmitting}
                            onClick={() => setShowDeclineBox(false)}
                            className="h-10"
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl border border-border bg-muted/30 flex items-center gap-3">
                    {view.invite.invite_status === "ACCEPTED" ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-muted-foreground shrink-0" />
                    )}
                    <div className="text-xs">
                      <p className="font-semibold text-foreground">
                        {view.invite.invite_status === "ACCEPTED"
                          ? "Booth Confirmed!"
                          : `This invitation is ${view.invite.invite_status.toLowerCase()}.`}
                      </p>
                      <p className="text-muted-foreground">
                        {view.invite.invite_status === "ACCEPTED"
                          ? "Your employer booth has been registered for this career fair."
                          : view.invite.decline_reason || "No booth record was created."}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
