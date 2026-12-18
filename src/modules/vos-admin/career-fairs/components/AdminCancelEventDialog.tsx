// src/modules/vos-admin/career-fairs/components/AdminCancelEventDialog.tsx
"use client";

import React, { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAdminCareerFairsContext } from "../providers/AdminCareerFairsProvider";

export function AdminCancelEventDialog() {
  const { cancellingEvent, setCancellingEvent, transitionEventStatus, isSubmitting } =
    useAdminCareerFairsContext();
  const [reason, setReason] = useState("");

  const isSchoolEvent = cancellingEvent?.host_type === "SCHOOL";

  const handleConfirm = async () => {
    if (!cancellingEvent || reason.trim().length < 5) return;
    const updated = await transitionEventStatus(
      cancellingEvent.event_id,
      "CANCELLED",
      reason.trim()
    );
    if (updated) {
      setReason("");
      setCancellingEvent(null);
    }
  };

  return (
    <AlertDialog
      open={Boolean(cancellingEvent)}
      onOpenChange={(open) => {
        if (!open) {
          setReason("");
          setCancellingEvent(null);
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isSchoolEvent
              ? "Compliance Cancel: School Career Fair?"
              : "Cancel Platform Career Fair?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Cancelling <strong>{cancellingEvent?.title}</strong> is permanent, logs to the Admin Audit
            Trail, and notifies {isSchoolEvent ? "the host school, " : ""}participating employers,
            and registered attendees.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-1.5 py-2">
          <Label htmlFor="admin-cf-cancel-reason">
            {isSchoolEvent ? "Compliance / Cancellation Reason *" : "Cancellation Reason *"}
          </Label>
          <Textarea
            id="admin-cf-cancel-reason"
            rows={3}
            placeholder="Provide a clear reason (minimum 5 characters)..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Keep Event</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              void handleConfirm();
            }}
            disabled={isSubmitting || reason.trim().length < 5}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
