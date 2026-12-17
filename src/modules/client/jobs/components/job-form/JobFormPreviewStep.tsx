"use client";

import React from "react";
import Image from "next/image";
import { Building, Briefcase, MapPin, GraduationCap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { sanitizeHtml } from "@/lib/sanitize-html";
import {
  JOB_TYPE_LABELS,
  EXPERIENCE_LEVEL_LABELS,
  type JobFormData,
} from "../../types";

interface JobFormPreviewStepProps {
  data: JobFormData;
  companyLogoUrl: string | null;
  companyName?: string | null;
}

function renderInlineMarkdown(str: string) {
  const parts = str.split(/(\*\*.*?\*\*|<b>.*?<\/b>|<strong>.*?<\/strong>)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={idx} className="font-bold text-zinc-900 dark:text-zinc-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("<b>") && part.endsWith("</b>") && part.length >= 7) {
      return (
        <strong key={idx} className="font-bold text-zinc-900 dark:text-zinc-100">
          {part.slice(3, -4)}
        </strong>
      );
    }
    if (part.startsWith("<strong>") && part.endsWith("</strong>") && part.length >= 17) {
      return (
        <strong key={idx} className="font-bold text-zinc-900 dark:text-zinc-100">
          {part.slice(8, -9)}
        </strong>
      );
    }
    return part;
  });
}

function renderFormattedContent(text: string | null | undefined) {
  if (!text) return <p className="text-xs text-zinc-400 italic">No information provided.</p>;
  if (/<(b|strong|ul|ol|li|p|div|br)\b[^>]*>/i.test(text)) {
    return (
      <div
        className="text-xs text-zinc-650 dark:text-zinc-350 leading-relaxed space-y-2 wrap-anywhere overflow-x-auto [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-bold [&_b]:font-bold"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(text) }}
      />
    );
  }
  const blocks = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className="space-y-2.5 wrap-anywhere">
      {blocks.map((block, bIdx) => {
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        const isList =
          lines.length > 0 &&
          (lines.every((line) => line.startsWith("-") || line.startsWith("*") || line.startsWith("•") || /^\d+\./.test(line)) ||
            (lines.length > 1 && lines.some((line) => line.startsWith("-") || line.startsWith("*") || line.startsWith("•") || /^\d+\./.test(line))));

        if (isList) {
          return (
            <ul key={bIdx} className="space-y-1.5 list-disc pl-4 text-xs text-zinc-650 dark:text-zinc-350 leading-relaxed">
              {lines.map((line, lIdx) => {
                const cleaned = line.replace(/^[-*•\d+\.]\s*/, "");
                return <li key={lIdx}>{renderInlineMarkdown(cleaned)}</li>;
              })}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="text-xs text-zinc-650 dark:text-zinc-350 leading-relaxed whitespace-pre-wrap">
            {renderInlineMarkdown(block)}
          </p>
        );
      })}
    </div>
  );
}

export function JobFormPreviewStep({
  data,
  companyLogoUrl,
  companyName,
}: JobFormPreviewStepProps) {
  return (
    <div className="space-y-5 animate-fadeIn px-1">
      {/* Visual Header Banner */}
      <div className="p-4 sm:p-6 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 rounded-2xl flex flex-col sm:flex-row items-start gap-3 sm:gap-4">
        <div className="h-14 w-14 rounded-2xl bg-white dark:bg-zinc-900 shadow-md flex items-center justify-center shrink-0 overflow-hidden border border-border/80 relative">
          {companyLogoUrl ? (
            <Image
              src={companyLogoUrl}
              alt={companyName || "Company Logo"}
              width={56}
              height={56}
              unoptimized
              className="h-full w-full object-cover"
            />
          ) : (
            <Building className="h-6 w-6 text-emerald-500" />
          )}
        </div>
        <div className="min-w-0 w-full">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 wrap-anywhere">
              {data.job_title || "Untitled Job Posting"}
            </h3>
            <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-0 text-[10px] font-bold uppercase tracking-wider shrink-0">
              Preview Mode
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1 font-medium">
              <MapPin className="h-3 w-3" /> {data.job_location || "Location undisclosed"}
            </span>
            <span>&bull;</span>
            <span className="flex items-center gap-1 font-medium">
              <Briefcase className="h-3 w-3" /> {data.job_type ? JOB_TYPE_LABELS[data.job_type] : "Type undisclosed"}
            </span>
            {data.job_category && (
              <>
                <span>&bull;</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{data.job_category}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Grid details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Left/Middle Column Details */}
        <div className="md:col-span-2 min-w-0 space-y-4">
          {/* Description */}
          <div className="space-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Job Description</h4>
            {renderFormattedContent(data.job_description)}
          </div>

          {/* Responsibilities */}
          {data.job_responsibilities && (
            <div className="space-y-1 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Key Responsibilities</h4>
              {renderFormattedContent(data.job_responsibilities)}
            </div>
          )}

          {/* Qualifications */}
          <div className="space-y-1 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Requirements & Qualifications</h4>
            {renderFormattedContent(data.job_qualifications)}
          </div>
        </div>

        {/* Right Column Highlights */}
        <div className="md:col-span-1 min-w-0 space-y-4 p-4 bg-zinc-50/50 dark:bg-zinc-900/35 border border-zinc-150 dark:border-zinc-800/80 rounded-xl h-fit">
          {/* Salary */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Compensation</span>
            <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
              {data.salary_negotiable
                ? "Negotiable / Undisclosed"
                : `${data.salary_type || "Range"}: ${data.salary_min ? `₱${Number(data.salary_min).toLocaleString()}` : "—"} ${
                    data.salary_max ? `to ₱${Number(data.salary_max).toLocaleString()}` : ""
                  }`}
            </p>
          </div>

          {/* Details */}
          <div className="space-y-2 pt-3 border-t border-zinc-150 dark:border-zinc-800">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-500">Openings</span>
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">{data.number_of_openings || "1"}</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-500">Arrangement</span>
              <span className="font-semibold text-[#14a800]">{data.work_arrangement || "Remote"}</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-500">Target Experience</span>
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                {data.experience_level ? EXPERIENCE_LEVEL_LABELS[data.experience_level] : "Undisclosed"}
              </span>
            </div>
            {data.education && (
              <div className="flex flex-col gap-0.5 pt-1 text-xs">
                <span className="text-zinc-500 flex items-center gap-1">
                  <GraduationCap className="h-3.5 w-3.5" /> Education
                </span>
                <span className="font-semibold text-zinc-850 dark:text-zinc-250 truncate">{data.education}</span>
              </div>
            )}
          </div>

          {/* Skills */}
          {(data.skills || []).length > 0 && (
            <div className="space-y-1.5 pt-3 border-t border-zinc-150 dark:border-zinc-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Skills Required</span>
              <div className="flex flex-wrap gap-1">
                {(data.skills || []).map((s) => (
                  <Badge
                    key={s.id}
                    variant="secondary"
                    className="px-2 py-1 text-[10px] font-medium rounded whitespace-normal break-words max-w-full text-left leading-snug h-auto"
                  >
                    {s.skill_name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Benefits */}
          {(data.benefits || []).length > 0 && (
            <div className="space-y-1.5 pt-3 border-t border-zinc-150 dark:border-zinc-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Benefits</span>
              <ul className="text-[10px] text-zinc-600 dark:text-zinc-400 space-y-1 list-disc pl-3">
                {(data.benefits || []).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
