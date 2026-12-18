"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { DeterministicScanResult } from "../types/career-readiness.types";

interface ReadinessScoreGaugeProps {
  scan: DeterministicScanResult;
}

export function ReadinessScoreGauge({ scan }: ReadinessScoreGaugeProps) {
  const score = Math.min(100, Math.max(0, Math.round(scan.readinessScore)));

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const tier =
    score >= 80
      ? { label: "Strong Readiness", stroke: "stroke-emerald-500", text: "text-emerald-600 dark:text-emerald-400" }
      : score >= 60
        ? { label: "Developing Match", stroke: "stroke-amber-500", text: "text-amber-600 dark:text-amber-400" }
        : { label: "Needs Skill Focus", stroke: "stroke-rose-500", text: "text-rose-600 dark:text-rose-400" };

  const subMetrics = [
    { label: "Required Skills", value: scan.breakdown.requiredSkillsScore },
    { label: "Preferred Skills", value: scan.breakdown.preferredSkillsScore },
    { label: "Resume Keywords", value: scan.breakdown.resumeKeywordScore },
    { label: "Profile & Resume Depth", value: scan.breakdown.profileDepthScore },
  ];

  return (
    <Card className="border-border/70 shadow-sm">
      <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">
            {scan.targetTitle}
          </CardTitle>
          {scan.targetSubtitle && (
            <p className="text-xs text-muted-foreground mt-0.5">{scan.targetSubtitle}</p>
          )}
        </div>
        <Badge variant="outline" className="gap-1 text-[11px] font-medium">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          Deterministic Score
        </Badge>
      </CardHeader>

      <CardContent className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Radial SVG Gauge */}
        <div className="md:col-span-5 flex flex-col items-center justify-center">
          <div className="relative h-36 w-36 flex items-center justify-center">
            <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                strokeWidth="12"
                className="stroke-muted"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className={cn("transition-all duration-700 ease-out", tier.stroke)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={cn("text-3xl font-bold tracking-tight", tier.text)}>
                {score}%
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                Readiness
              </span>
            </div>
          </div>
          <p className={cn("text-xs font-semibold mt-1", tier.text)}>{tier.label}</p>
        </div>

        {/* Sub-metric breakdown */}
        <div className="md:col-span-7 space-y-3">
          {subMetrics.map((metric) => (
            <div key={metric.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{metric.label}</span>
                <span className="text-muted-foreground font-semibold">{metric.value}%</span>
              </div>
              <Progress value={metric.value} className="h-2" />
            </div>
          ))}
          <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span>
              Resume text extracted: {scan.resumeExtractedChars.toLocaleString()} chars (
              {scan.resumeExtractionStatus === "OK"
                ? "Readable"
                : scan.resumeExtractionStatus === "EMPTY_OR_SCANNED"
                  ? "Low/scanned text"
                  : "Format limited"}
              )
            </span>
            {scan.cached && <span>• Cached snapshot</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
