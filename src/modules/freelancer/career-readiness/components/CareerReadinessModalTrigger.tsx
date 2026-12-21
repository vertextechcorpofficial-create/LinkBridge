"use client";

import React, { useState } from "react";
import { Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useFreelancerProfileContext } from "@/modules/freelancer/freelancer-profile/providers/FreelancerProfileProvider";
import { CareerReadinessWorkspace } from "../CareerReadinessWorkspace";

function isPrimaryFlag(val: unknown): boolean {
  return val === true || Number(val) === 1 || val === "1" || val === "true";
}

export function CareerReadinessModalTrigger() {
  const { data, refresh } = useFreelancerProfileContext();
  const [open, setOpen] = useState(false);

  const resumes = data?.resumes || [];
  const hasPrimaryResume = resumes.some((r) => isPrimaryFlag(r.is_primary));

  if (!hasPrimaryResume) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="inline-flex">
              <Button
                type="button"
                variant="outline"
                disabled
                className="bg-white/10 border-white/20 text-white/70 hover:bg-white/10 hover:text-white/70 cursor-not-allowed rounded-xl h-10 gap-2 max-md:min-h-11"
              >
                <Lock className="h-4 w-4" />
                AI Career Readiness
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs text-xs">
            Upload or select a primary resume/CV document first to unlock AI Career Readiness analysis.
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className="bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur rounded-xl h-10 px-4 font-medium gap-2 max-md:min-h-11"
      >
        <Sparkles className="h-4 w-4 text-cyan-300" />
        AI Career Readiness
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-5xl w-[95vw] max-h-[90dvh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="sr-only">
            <DialogTitle>AI Career Readiness &amp; Resume Gap Analyzer</DialogTitle>
            <DialogDescription>
              Analyze your primary resume and profile against target roles or saved jobs.
            </DialogDescription>
          </DialogHeader>
          <CareerReadinessWorkspace
            mode="modal"
            onCloseModal={() => setOpen(false)}
            onProfileMutated={refresh}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
