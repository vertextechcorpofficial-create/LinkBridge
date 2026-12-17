// src/modules/school-admin/career-fairs/components/CancelEventDialog.tsx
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
import { useSchoolCareerFairsContext } from "../providers/SchoolCareerFairsProvider";

export function CancelEventDialog() {
  const { cancellingEvent, setCancellingEvent, transitionEventStatus, isSubmitting } =
    useSchoolCareerFairsContext();
  const [reason, setReason] = useState("");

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
          <AlertDialogTitle>Cancel Career Fair Event?</AlertDialogTitle>
          <AlertDialogDescription>
            Cancelling <strong>{cancellingEvent?.title}</strong> is permanent and will notify all
            invited/approved employers and registered students.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-1.5 py-2">
          <Label htmlFor="cf-cancel-reason">Cancellation Reason *</Label>
          <Textarea
            id="cf-cancel-reason"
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
