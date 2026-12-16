"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format, parseISO } from "date-fns";
import {
  Clock,
  Video,
  MapPin,
  Users,
  MessageSquare,
  RefreshCw,
  XCircle,
  X,
  AlertCircle,
  CheckCircle,
  Lock,
  ArrowRightCircle,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { STAGE_COLOR_CLASSES } from "@/modules/client/pipeline/types";
import {
  Interview,
  InterviewFormData,
  AttendanceStatus,
} from "../../types";
import InterviewStatusBadge from "../InterviewStatusBadge";
import InterviewForm, { JobOption, ApplicantOption } from "../InterviewForm";
import ScreeningAnswersView from "../ScreeningAnswersView";
import { needsFeedback } from "../interviewUtils";

export type FullscreenModalType =
  | "details"
  | "schedule"
  | "reschedule"
  | "feedback"
  | "cancel"
  | null;

export const COMMON_CANCEL_REASONS = [
  "Schedule conflict / Recruiter unavailable",
  "Candidate requested cancellation / withdrawal",
  "Position has been filled",
  "Candidate unresponsive to confirmation",
  "Other reason",
];

type InterviewApplicationItem = NonNullable<Interview["applications"]>[number];
type AllowedNextStage = NonNullable<InterviewApplicationItem["allowed_next_stages"]>[number];

export interface FullscreenInlineModalsProps {
  isFullscreen: boolean;
  fullscreenModal: FullscreenModalType;
  selectedInterview: Interview | null;
  interviews: Interview[];
  availableJobs: JobOption[];
  availableApplicants: ApplicantOption[];
  saving: boolean;
  isSubmitting: boolean;

  formData: InterviewFormData;
  setFormData: React.Dispatch<React.SetStateAction<InterviewFormData>>;
  formErrors: Partial<Record<keyof InterviewFormData, string>>;

  evalAppId: number;
  setEvalAppId: React.Dispatch<React.SetStateAction<number>>;
  evalAttendance: AttendanceStatus;
  setEvalAttendance: React.Dispatch<React.SetStateAction<AttendanceStatus>>;
  evalFeedback: string;
  setEvalFeedback: React.Dispatch<React.SetStateAction<string>>;
  evalDecisionAction: "KEEP" | "ADVANCE" | "REJECT";
  setEvalDecisionAction: React.Dispatch<React.SetStateAction<"KEEP" | "ADVANCE" | "REJECT">>;
  evalSelectedToStageId: number | null;
  setEvalSelectedToStageId: React.Dispatch<React.SetStateAction<number | null>>;
  activeEvalApp: InterviewApplicationItem | undefined;
  evalForwardStages: AllowedNextStage[];
  evalRejectStage: AllowedNextStage | null;
  isCompletedEvaluation: boolean;

  cancelReason: string;
  setCancelReason: React.Dispatch<React.SetStateAction<string>>;
  customCancelReason: string;
  setCustomCancelReason: React.Dispatch<React.SetStateAction<string>>;
  cancelError: string;

  onClose: () => void;
  onOpenFeedback: (interview: Interview) => void;
  onOpenReschedule: (interview: Interview) => void;
  onOpenCancel: (interview: Interview) => void;
  onSaveInterview: () => void;
  onSaveEvaluation: () => void;
  onConfirmCancel: () => void;
}

export function FullscreenInlineModals({
  isFullscreen,
  fullscreenModal,
  selectedInterview,
  interviews,
  availableJobs,
  availableApplicants,
  saving,
  isSubmitting,
  formData,
  setFormData,
  formErrors,
  evalAppId,
  setEvalAppId,
  evalAttendance,
  setEvalAttendance,
  evalFeedback,
  setEvalFeedback,
  evalDecisionAction,
  setEvalDecisionAction,
  evalSelectedToStageId,
  setEvalSelectedToStageId,
  activeEvalApp,
  evalForwardStages,
  evalRejectStage,
  isCompletedEvaluation,
  cancelReason,
  setCancelReason,
  customCancelReason,
  setCustomCancelReason,
  cancelError,
  onClose,
  onOpenFeedback,
  onOpenReschedule,
  onOpenCancel,
  onSaveInterview,
  onSaveEvaluation,
  onConfirmCancel,
}: FullscreenInlineModalsProps) {
  return (
    <>
      {/* 1. DETAILS & SCREENING ANSWERS MODAL */}
      <AnimatePresence>
        {isFullscreen && fullscreenModal === "details" && selectedInterview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 bg-card text-card-foreground border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] max-md:max-h-[90dvh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-zinc-900 dark:text-white">
                      Interview Details & Q&A
                    </h3>
                    {needsFeedback(selectedInterview) ? (
                      <Badge
                        variant="outline"
                        className="text-xs md:text-[11px] font-semibold px-2 py-0.5 rounded-full gap-1 bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50"
                      >
                        <AlertCircle className="h-3 w-3" />
                        Awaiting feedback
                      </Badge>
                    ) : (
                      <InterviewStatusBadge
                        status={selectedInterview.interview_status}
                        scheduledAt={selectedInterview.scheduled_at}
                        durationMinutes={selectedInterview.duration_minutes}
                      />
                    )}
                  </div>
                  <p className="text-sm md:text-xs text-zinc-500">
                    {format(parseISO(selectedInterview.scheduled_at), "EEEE, MMMM d, yyyy")}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="h-8 w-8 max-md:size-10 p-0 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Overview Info Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm md:text-xs">
                <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-indigo-500 shrink-0" />
                  <div>
                    <div className="font-bold text-zinc-900 dark:text-zinc-100">
                      {format(parseISO(selectedInterview.scheduled_at), "h:mm a")}
                    </div>
                    <div className="text-xs md:text-[10px] text-zinc-400">
                      {selectedInterview.duration_minutes || 60} mins ({selectedInterview.timezone || "Asia/Manila"})
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800 flex items-center gap-2">
                  {selectedInterview.interview_format === "ONLINE" ? (
                    <Video className="h-4 w-4 text-emerald-500 shrink-0" />
                  ) : (
                    <MapPin className="h-4 w-4 text-amber-500 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-zinc-900 dark:text-zinc-100 capitalize truncate">
                      {selectedInterview.interview_format.toLowerCase()} Interview
                    </div>
                    <div className="text-xs md:text-[10px] text-zinc-400 truncate">
                      {selectedInterview.meeting_link || selectedInterview.meeting_location || "Standard Slot"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Candidate Attendees List & Screening Answers */}
              {selectedInterview.applications && selectedInterview.applications.length > 0 && (
                <div className="space-y-3">
                  <div className="text-sm md:text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-zinc-400" />
                    Candidate Attendees ({selectedInterview.applications.length})
                  </div>
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {selectedInterview.applications.map((app) => (
                      <div
                        key={app.interview_application_id}
                        className="p-3.5 rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-sm md:text-xs text-zinc-900 dark:text-zinc-100 truncate">
                              {app.applicant_name || "Candidate"}
                            </div>
                            <div className="text-xs md:text-[11px] text-zinc-500 truncate">
                              {app.job_title || "Target Position"}
                            </div>
                          </div>
                          {app.attendance_status && (
                            <Badge variant="outline" className="text-xs md:text-[10px] uppercase font-semibold">
                              {app.attendance_status}
                            </Badge>
                          )}
                        </div>

                        {/* Candidate Screening Responses */}
                        <ScreeningAnswersView screeningAnswers={app.screening_answers} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Button
                    size="sm"
                    variant={needsFeedback(selectedInterview) ? "default" : "outline"}
                    onClick={() => onOpenFeedback(selectedInterview)}
                    className={`h-8 max-md:min-h-10 text-sm md:text-xs font-semibold ${
                      needsFeedback(selectedInterview)
                        ? "bg-[#14a800] hover:bg-[#118f00] text-white border-0"
                        : selectedInterview.interview_status === "COMPLETED"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5 mr-1" />
                    {needsFeedback(selectedInterview)
                      ? "Record Feedback"
                      : selectedInterview.interview_status === "COMPLETED"
                      ? "View Feedback"
                      : "Feedback"}
                  </Button>

                  {(selectedInterview.interview_status === "SCHEDULED" ||
                    selectedInterview.interview_status === "CONFIRMED" ||
                    selectedInterview.interview_status === "RESCHEDULED") && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenReschedule(selectedInterview)}
                        className="h-8 max-md:min-h-10 text-sm md:text-xs font-semibold text-sky-600 dark:text-sky-400"
                      >
                        <RefreshCw className="h-3.5 w-3.5 mr-1 text-sky-500" /> Reschedule
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenCancel(selectedInterview)}
                        className="h-8 max-md:min-h-10 text-sm md:text-xs font-semibold text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60"
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1 text-rose-500" /> Cancel
                      </Button>
                    </>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onClose}
                  className="h-8 max-md:min-h-10 text-sm md:text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  Close
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 2. SCHEDULE / RESCHEDULE INTERVIEW FORM MODAL */}
      <AnimatePresence>
        {isFullscreen && (fullscreenModal === "schedule" || fullscreenModal === "reschedule") && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 bg-card text-card-foreground border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl max-w-2xl md:max-w-3xl lg:max-w-4xl w-full p-5 sm:p-6 space-y-4 max-h-[92vh] max-md:max-h-[90dvh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <h3 className="font-bold text-sm text-zinc-900 dark:text-white">
                  {fullscreenModal === "reschedule"
                    ? "Reschedule Candidate Interview"
                    : "Schedule New Candidate Interview"}
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="h-8 w-8 max-md:size-10 p-0 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <InterviewForm
                data={formData}
                onChange={(field, val) => setFormData((prev) => ({ ...prev, [field]: val }))}
                errors={formErrors}
                disableApplicationId={fullscreenModal === "reschedule"}
                existingInterviews={interviews}
                availableJobs={availableJobs}
                availableApplicants={availableApplicants}
              />

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                  disabled={isSubmitting || saving}
                  className="h-8 max-md:min-h-10 text-sm md:text-xs font-semibold"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={onSaveInterview}
                  disabled={isSubmitting || saving}
                  className="h-8 max-md:min-h-10 text-sm md:text-xs font-semibold bg-[#14a800] hover:bg-[#118f00] text-white border-0"
                >
                  {isSubmitting || saving
                    ? "Saving..."
                    : fullscreenModal === "reschedule"
                    ? "Reschedule Interview"
                    : "Schedule Interview"}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3. CANDIDATE EVALUATION & FEEDBACK MODAL */}
      <AnimatePresence>
        {isFullscreen && fullscreenModal === "feedback" && selectedInterview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 bg-card text-card-foreground border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[90vh] max-md:max-h-[90dvh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-zinc-900 dark:text-white">
                      Candidate Evaluation & Feedback
                    </h3>
                    {isCompletedEvaluation && (
                      <Badge variant="outline" className="text-xs md:text-[10px] text-purple-600 gap-1">
                        <Lock className="h-3 w-3" /> Read-Only
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm md:text-xs text-zinc-500">
                    {format(parseISO(selectedInterview.scheduled_at), "MMM d, yyyy · h:mm a")}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="h-8 w-8 max-md:size-10 p-0 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Candidate Selector (if batch) */}
              {selectedInterview.applications && selectedInterview.applications.length > 1 && (
                <div className="space-y-1.5">
                  <Label className="text-sm md:text-xs font-semibold">Select Candidate</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {selectedInterview.applications.map((app) => (
                      <button
                        key={app.interview_application_id}
                        type="button"
                        onClick={() => {
                          setEvalAppId(app.interview_application_id);
                          setEvalAttendance(app.attendance_status === "NO_SHOW" ? "NO_SHOW" : "ATTENDED");
                          setEvalFeedback(app.feedback || "");
                          setEvalDecisionAction("KEEP");
                          const fStages =
                            app.allowed_next_stages?.filter(
                              (s) => s.stage_type !== "REJECTED" && s.stage_type !== "WITHDRAWN"
                            ) ?? [];
                          setEvalSelectedToStageId(fStages.length > 0 ? fStages[0].id : null);
                        }}
                        className={`p-2 max-md:min-h-10 rounded-xl text-left border text-sm md:text-xs transition-all ${
                          evalAppId === app.interview_application_id
                            ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-bold"
                            : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        <div className="truncate">{app.applicant_name}</div>
                        <div className="text-xs md:text-[10px] text-zinc-400 truncate">{app.job_title}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Active Candidate Info Header */}
              {activeEvalApp && (
                <div className="p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-indigo-500" />
                      {activeEvalApp.applicant_name}
                    </p>
                    <p className="text-sm md:text-xs text-zinc-500 mt-0.5">
                      Role:{" "}
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        {activeEvalApp.job_title}
                      </span>
                    </p>
                  </div>

                  {activeEvalApp.stage_name && (
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider">
                        Current Stage
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs font-semibold px-2.5 py-0.5 rounded-full border",
                          STAGE_COLOR_CLASSES[activeEvalApp.stage_color || "sky"]?.badge ||
                            "bg-muted text-muted-foreground"
                        )}
                      >
                        {activeEvalApp.stage_name}
                      </Badge>
                    </div>
                  )}
                </div>
              )}

              {/* Attendance Status */}
              <div className="space-y-1.5">
                <Label className="text-sm md:text-xs font-semibold">Attendance Status</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isCompletedEvaluation}
                    onClick={() => setEvalAttendance("ATTENDED")}
                    className={`p-2.5 max-md:min-h-10 rounded-xl border text-sm md:text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      evalAttendance === "ATTENDED"
                        ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-700 dark:text-emerald-300"
                        : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 opacity-60"
                    }`}
                  >
                    <CheckCircle className="h-4 w-4 text-emerald-500" /> Attended
                  </button>
                  <button
                    type="button"
                    disabled={isCompletedEvaluation}
                    onClick={() => setEvalAttendance("NO_SHOW")}
                    className={`p-2.5 max-md:min-h-10 rounded-xl border text-sm md:text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      evalAttendance === "NO_SHOW"
                        ? "bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-700 dark:text-rose-300"
                        : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 opacity-60"
                    }`}
                  >
                    <XCircle className="h-4 w-4 text-rose-500" /> No Show
                  </button>
                </div>
              </div>

              {/* Feedback Notes */}
              <div className="space-y-1.5">
                <Label className="text-sm md:text-xs font-semibold">Recruiter Feedback & Notes</Label>
                <Textarea
                  value={evalFeedback}
                  onChange={(e) => setEvalFeedback(e.target.value)}
                  disabled={isCompletedEvaluation}
                  placeholder="Enter detailed evaluation notes, strengths, and areas for improvement..."
                  className="md:text-xs max-md:text-base min-h-[100px] rounded-xl"
                />
              </div>

              {/* Candidate Pipeline Action (ATS Pipeline Driven) */}
              {!isCompletedEvaluation && (
                <div className="space-y-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm md:text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Candidate Pipeline Action (Optional)
                    </Label>
                  </div>

                  {/* 3 Main Action Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setEvalDecisionAction("KEEP")}
                      className={cn(
                        "py-2 px-3 max-md:min-h-10 text-sm md:text-xs font-medium rounded-xl border transition-all text-center flex items-center justify-center gap-1.5",
                        evalDecisionAction === "KEEP"
                          ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold shadow-xs"
                          : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                      )}
                    >
                      Keep in Current Stage
                    </button>

                    <button
                      type="button"
                      onClick={() => setEvalDecisionAction("ADVANCE")}
                      className={cn(
                        "py-2 px-3 max-md:min-h-10 text-sm md:text-xs font-medium rounded-xl border transition-all flex items-center justify-center gap-1.5",
                        evalDecisionAction === "ADVANCE"
                          ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold shadow-xs"
                          : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                      )}
                    >
                      <ArrowRightCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      Advance to Next Stage
                    </button>

                    <button
                      type="button"
                      onClick={() => setEvalDecisionAction("REJECT")}
                      className={cn(
                        "py-2 px-3 max-md:min-h-10 text-sm md:text-xs font-medium rounded-xl border transition-all flex items-center justify-center gap-1.5",
                        evalDecisionAction === "REJECT"
                          ? "border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold shadow-xs"
                          : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                      )}
                    >
                      <XCircle className="h-3.5 w-3.5 text-rose-500" />
                      Reject Candidate
                    </button>
                  </div>

                  {/* Conditional sub-selection when ADVANCE is active */}
                  {evalDecisionAction === "ADVANCE" && (
                    <div className="p-3 bg-zinc-50/80 dark:bg-zinc-900/60 border border-emerald-200/60 dark:border-emerald-900/40 rounded-xl space-y-2 animate-in fade-in-50 duration-150">
                      <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        <span>Select Target Pipeline Stage:</span>
                        <span className="text-[11px] text-zinc-400">
                          {evalForwardStages.length} stage{evalForwardStages.length !== 1 ? "s" : ""} available
                        </span>
                      </div>

                      {evalForwardStages.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {evalForwardStages.map((stage) => {
                            const isSelected = evalSelectedToStageId === stage.id;
                            const palette = STAGE_COLOR_CLASSES[stage.color] || STAGE_COLOR_CLASSES.sky;
                            return (
                              <button
                                key={stage.id}
                                type="button"
                                onClick={() => setEvalSelectedToStageId(stage.id)}
                                className={cn(
                                  "flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium text-left transition-all",
                                  isSelected
                                    ? "border-emerald-600 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20"
                                    : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700"
                                )}
                              >
                                <span
                                  className={cn(
                                    "w-2.5 h-2.5 rounded-full shrink-0",
                                    palette?.dot || "bg-sky-500"
                                  )}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-medium">{stage.stage_name}</p>
                                  {stage.is_terminal && (
                                    <span className="text-[10px] text-zinc-400">Terminal stage</span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-lg">
                          No further stages available in this job&apos;s pipeline.
                        </div>
                      )}
                    </div>
                  )}

                  {evalDecisionAction === "REJECT" && evalRejectStage && (
                    <div className="p-2.5 bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 rounded-lg flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
                      <span>Will transition applicant to:</span>
                      <span className="font-semibold flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                        {evalRejectStage.stage_name}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                  disabled={isSubmitting || saving}
                  className="h-8 max-md:min-h-10 text-sm md:text-xs font-semibold"
                >
                  Close
                </Button>
                {!isCompletedEvaluation && (
                  <Button
                    size="sm"
                    onClick={onSaveEvaluation}
                    disabled={isSubmitting || saving}
                    className="h-8 max-md:min-h-10 text-sm md:text-xs font-semibold bg-[#14a800] hover:bg-[#118f00] text-white border-0"
                  >
                    {isSubmitting || saving ? "Saving..." : "Save Candidate Evaluation"}
                  </Button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. CANCEL INTERVIEW REASON MODAL */}
      <AnimatePresence>
        {isFullscreen && fullscreenModal === "cancel" && selectedInterview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 bg-card text-card-foreground border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[90vh] max-md:max-h-[90dvh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div className="space-y-0.5">
                  <h3 className="font-bold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-4 w-4" /> Cancel Interview
                  </h3>
                  <p className="text-sm md:text-xs text-zinc-500">
                    {format(parseISO(selectedInterview.scheduled_at), "MMM d, yyyy · h:mm a")}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="h-8 w-8 max-md:size-10 p-0 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {cancelError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl text-rose-700 dark:text-rose-300 text-sm md:text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {cancelError}
                </div>
              )}

              {/* Reason Selection */}
              <div className="space-y-2">
                <Label className="text-sm md:text-xs font-semibold">Select Cancellation Reason</Label>
                <div className="space-y-1.5">
                  {COMMON_CANCEL_REASONS.map((r) => (
                    <label
                      key={r}
                      className={`flex items-center gap-2.5 p-2.5 max-md:min-h-10 rounded-xl border text-sm md:text-xs cursor-pointer transition-all ${
                        cancelReason === r
                          ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-semibold"
                          : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="cancel_reason"
                        checked={cancelReason === r}
                        onChange={() => setCancelReason(r)}
                        className="accent-indigo-600"
                      />
                      <span>{r}</span>
                    </label>
                  ))}
                </div>
              </div>

              {cancelReason === "Other reason" && (
                <div className="space-y-1.5">
                  <Label className="text-sm md:text-xs font-semibold">Custom Cancellation Reason</Label>
                  <Textarea
                    value={customCancelReason}
                    onChange={(e) => setCustomCancelReason(e.target.value)}
                    placeholder="Please specify why this interview is being cancelled..."
                    className="md:text-xs max-md:text-base min-h-[80px] rounded-xl"
                  />
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                  disabled={isSubmitting || saving}
                  className="h-8 max-md:min-h-10 text-sm md:text-xs font-semibold"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={onConfirmCancel}
                  disabled={isSubmitting || saving}
                  className="h-8 max-md:min-h-10 text-sm md:text-xs font-semibold"
                >
                  {isSubmitting || saving ? "Cancelling..." : "Confirm Cancellation"}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
