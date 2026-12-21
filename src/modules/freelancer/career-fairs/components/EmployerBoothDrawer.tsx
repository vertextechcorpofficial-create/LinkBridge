// src/modules/freelancer/career-fairs/components/EmployerBoothDrawer.tsx
"use client";

import React from "react";
import {
  Briefcase,
  Building2,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  ShieldCheck,
  Video,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatJobType } from "@/lib/utils";
import type {
  FreelancerBoothJobPreview,
  FreelancerLobbyBoothCard,
} from "../types/freelancer-career-fairs.types";

interface EmployerBoothDrawerProps {
  booth: FreelancerLobbyBoothCard | null;
  linksUnlocked: boolean;
  onClose: () => void;
}

function formatSalaryPreview(job: FreelancerBoothJobPreview): string {
  const currency = job.currency || "PHP";
  if (job.salary_min !== null && job.salary_max !== null) {
    return `${currency} ${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()}`;
  }
  if (job.salary_min !== null) {
    return `${currency} ${job.salary_min.toLocaleString()}+`;
  }
  if (job.salary_max !== null) {
    return `Up to ${currency} ${job.salary_max.toLocaleString()}`;
  }
  return job.salary_negotiable ? "Negotiable" : "Competitive";
}

function companyInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "CO";
}

export function EmployerBoothDrawer({
  booth,
  linksUnlocked,
  onClose,
}: EmployerBoothDrawerProps) {
  return (
    <Sheet open={booth !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="sm:max-w-xl w-full p-0 flex flex-col">
        {booth && (
          <>
            <SheetHeader className="px-6 pt-6 pb-5 border-b border-border/70">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden">
                  {booth.company.company_logo ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={booth.company.company_logo}
                      alt={booth.company.company_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    companyInitials(booth.company.company_name)
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="secondary"
                      className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3 h-3" />
                      Verified Employer
                    </Badge>
                    <Badge variant="outline" className="text-[11px] inline-flex items-center gap-1">
                      {booth.meeting_format === "ONSITE" ? (
                        <MapPin className="w-3 h-3 text-amber-500" />
                      ) : booth.meeting_format === "HYBRID" ? (
                        <Globe className="w-3 h-3 text-primary" />
                      ) : (
                        <Video className="w-3 h-3 text-primary" />
                      )}
                      {booth.meeting_format === "ONSITE"
                        ? "On-Site Booth"
                        : booth.meeting_format === "HYBRID"
                        ? "Hybrid Booth"
                        : "Virtual Booth"}
                    </Badge>
                  </div>
                  <SheetTitle className="text-lg font-bold text-foreground leading-snug">
                    {booth.booth_title}
                  </SheetTitle>
                  <SheetDescription className="text-xs flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">
                      {booth.company.company_name}
                    </span>
                    {(booth.company.company_city || booth.company.company_province) && (
                      <span>
                        •{" "}
                        {[booth.company.company_city, booth.company.company_province]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              {(booth.booth_description || booth.company.company_description) && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    About This Booth
                  </h4>
                  <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-2 text-sm text-foreground/90 leading-relaxed">
                    {booth.booth_description && <p>{booth.booth_description}</p>}
                    {booth.company.company_description && (
                      <p className="text-xs text-muted-foreground">
                        {booth.company.company_description}
                      </p>
                    )}
                    {booth.company.company_website && (
                      <a
                        href={booth.company.company_website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline pt-1"
                      >
                        Visit Company Website
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Booth Access &amp; Location
                </h4>
                <div className="rounded-xl border border-border/70 bg-muted/25 p-4 space-y-3 text-xs">
                  {booth.onsite_booth_location && (
                    <div className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-foreground">On-Site Booth Location</p>
                        <p className="text-muted-foreground mt-0.5">
                          {booth.onsite_booth_location}
                        </p>
                      </div>
                    </div>
                  )}

                  {booth.meeting_format !== "ONSITE" && (
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-start gap-2.5">
                        {linksUnlocked ? (
                          <Video className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        ) : (
                          <Lock className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-semibold text-foreground">
                            Virtual Booth Meeting Room
                          </p>
                          <p className="text-muted-foreground mt-0.5">
                            {linksUnlocked
                              ? booth.external_meeting_url
                                ? "Your RSVP is confirmed. You can open the employer's booth room below."
                                : "This employer has not attached a virtual meeting link yet."
                              : "Confirm your RSVP in the Event Lobby to unlock this booth's virtual meeting link."}
                          </p>
                        </div>
                      </div>

                      {linksUnlocked && booth.external_meeting_url && (
                        <Button size="sm" variant="outline" className="rounded-full text-xs" asChild>
                          <a
                            href={booth.external_meeting_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Join Booth Room
                            <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
                          </a>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Active Openings ({booth.activeJobsCount})
                  </h4>
                  <span className="text-[11px] text-muted-foreground">
                    Preview of roles at this booth
                  </span>
                </div>

                {booth.activeJobs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    <Building2 className="w-6 h-6 mx-auto mb-2 opacity-60" />
                    No active job openings are currently listed by this employer.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {booth.activeJobs.map((job) => (
                      <div
                        key={job.job_id}
                        className="rounded-xl border border-border/80 bg-card p-4 space-y-2 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-semibold text-foreground leading-snug">
                              {job.job_title}
                            </p>
                            {job.job_department && (
                              <p className="text-xs text-muted-foreground">
                                {job.job_department}
                              </p>
                            )}
                          </div>
                          <Badge variant="outline" className="text-[11px] shrink-0">
                            {formatJobType(job.job_type)}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {job.job_location}
                          </span>
                          <span>• {job.work_arrangement}</span>
                          <span>
                            • {job.number_of_openings}{" "}
                            {job.number_of_openings === 1 ? "opening" : "openings"}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs">
                          <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-primary" />
                            {formatSalaryPreview(job)}
                          </span>
                          {job.experience_level && (
                            <span className="text-[11px] text-muted-foreground">
                              {job.experience_level}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
