"use client";

import React from "react";
import { HelpCircle, PlusCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/ui/searchable-select";
import JobPipelineSection from "@/modules/client/pipeline/components/JobPipelineSection";
import type { ExperienceLevel, JobFormData } from "../../types";
import { EXP_LEVEL_OPTIONS, EDUCATION_SELECT_OPTIONS } from "./job-form.constants";

interface JobFormScreeningStepProps {
  data: JobFormData;
  onChange: (
    field: keyof JobFormData,
    value:
      | string
      | number
      | boolean
      | null
      | string[]
      | { id: number; skill_name: string; source?: string; confidence_score?: number | null }[]
  ) => void;
  questionInput: string;
  onQuestionInputChange: (value: string) => void;
  onAddQuestion: () => void;
  onRemoveQuestion: (index: number) => void;
}

export function JobFormScreeningStep({
  data,
  onChange,
  questionInput,
  onQuestionInputChange,
  onAddQuestion,
  onRemoveQuestion,
}: JobFormScreeningStepProps) {
  return (
    <div className="space-y-5 animate-fadeIn px-1">
      {/* Experience & Education */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="jf-exp" className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Target Experience Level
          </Label>
          <SearchableSelect
            options={EXP_LEVEL_OPTIONS}
            value={data.experience_level || "MID"}
            onValueChange={(v) => onChange("experience_level", v as ExperienceLevel)}
            placeholder="Select Level"
            className="h-10 md:text-sm border-zinc-200 rounded-lg"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="jf-education" className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Minimum Education Required
          </Label>
          <SearchableSelect
            options={EDUCATION_SELECT_OPTIONS}
            value={data.education || "Bachelor's Degree Graduate"}
            onValueChange={(v) => onChange("education", v)}
            placeholder="Select Minimum Education"
            className="h-10 md:text-sm border-zinc-200 rounded-lg"
          />
        </div>
      </div>

      {/* Screening Questions List Creator */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          <HelpCircle className="h-4 w-4 text-emerald-600" /> Candidate Screening Questions{" "}
          <span className="text-zinc-400 font-normal">(Optional)</span>
        </div>

        <div className="flex gap-2">
          <Input
            type="text"
            placeholder="e.g. How many years of experience do you have in Next.js?"
            value={questionInput}
            onChange={(e) => onQuestionInputChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onAddQuestion())}
            className="h-10 md:text-sm border-zinc-200 rounded-lg max-md:h-10 max-md:text-base"
          />
          <Button
            type="button"
            onClick={onAddQuestion}
            className="h-10 px-4 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-350 hover:bg-zinc-200 rounded-lg border-0 shadow-none flex items-center gap-1.5 max-md:min-h-10"
          >
            <PlusCircle className="h-4 w-4" /> Add
          </Button>
        </div>

        {/* Questions Stack */}
        <div className="space-y-2 mt-3">
          {(data.screening_questions || []).map((q, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
            >
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate pr-4">
                {index + 1}. &quot;{q}&quot;
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onRemoveQuestion(index)}
                className="h-7 w-7 text-zinc-400 hover:text-rose-500 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/20 max-md:size-10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}

          {(data.screening_questions || []).length === 0 && (
            <p className="text-[11px] text-zinc-400 italic text-center py-4">
              No custom screening questions added yet. Candidates can apply directly.
            </p>
          )}
        </div>
      </div>

      {/* ATS Hiring Pipeline Snapshot & Customization */}
      <div className="pt-2">
        <JobPipelineSection
          jobId={data.job_id ?? null}
          selectedSourcePipelineId={data.source_pipeline_id ?? null}
          onSourcePipelineChange={(pipeId) => onChange("source_pipeline_id", pipeId ?? null)}
        />
      </div>
    </div>
  );
}
