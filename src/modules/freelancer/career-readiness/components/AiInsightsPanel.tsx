"use client";

import React from "react";
import { AlertTriangle, BookOpen, FileEdit, Lightbulb, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CareerReadinessInsights, ReadinessPipelineStatus } from "../types/career-readiness.types";

interface AiInsightsPanelProps {
  status: ReadinessPipelineStatus;
  insights: CareerReadinessInsights | null;
  fallbackReason: string | null;
}

export function AiInsightsPanel({
  status,
  insights,
  fallbackReason,
}: AiInsightsPanelProps) {
  if (status === "ANALYZING_PROFILE" || status === "EVALUATING_TAXONOMY" || status === "GENERATING_INSIGHTS") {
    return (
      <Card className="border-border/70 shadow-sm">
        <CardContent className="py-8 flex flex-col items-center justify-center gap-2 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm font-medium text-foreground">
            Synthesizing personalized gap explanations &amp; study plan...
          </p>
          <p className="text-xs text-muted-foreground">
            Your deterministic score is preserved; AI only explains gaps and recommends next steps.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (status === "AI_UNAVAILABLE_FALLBACK" || !insights) {
    if (!fallbackReason && status === "IDLE") return null;
    return (
      <Card className="border-amber-500/40 bg-amber-500/5 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            AI Narrative Unavailable — Deterministic Results Preserved
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {fallbackReason ||
            "AI gap explanations are temporarily unavailable. You can still review your deterministic Readiness Score and add missing skills above."}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Executive AI Summary */}
      <Card className="border-border/70 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            AI Career Feedback Summary
          </CardTitle>
          <CardDescription>
            Suggestions are advisory only — your resume is never auto-edited without your action.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-foreground">{insights.feedbackSummary}</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Gap Explanations */}
        <Card className="border-border/70 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Gap Priorities &amp; Context
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {insights.gapExplanations.length === 0 ? (
              <p className="text-xs text-muted-foreground">No major skill gaps flagged.</p>
            ) : (
              insights.gapExplanations.map((gap, idx) => (
                <div key={`${gap.skill}-${idx}`} className="rounded-lg border bg-background/60 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{gap.skill}</span>
                    <Badge
                      variant={gap.priority === "HIGH" ? "destructive" : "secondary"}
                      className="text-[10px] px-1.5 py-0"
                    >
                      {gap.priority}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{gap.explanation}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Resume Keyword & Phrasing Suggestions */}
        <Card className="border-border/70 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <FileEdit className="h-4 w-4 text-primary" />
              Resume Keyword &amp; Phrasing Suggestions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {insights.resumeKeywordSuggestions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Your resume already aligns well with the target keywords.
              </p>
            ) : (
              insights.resumeKeywordSuggestions.map((item, idx) => (
                <div key={`${item.keyword}-${idx}`} className="rounded-lg border bg-background/60 p-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{item.keyword}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {item.section}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.phrasingTip}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Actionable Study Plan */}
      {insights.studyPlan.length > 0 && (
        <Card className="border-border/70 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              Recommended Remediation &amp; Study Plan
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {insights.studyPlan.map((step) => (
              <div key={step.step} className="rounded-lg border bg-background/60 p-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                    {step.step}
                  </span>
                  <span className="text-xs font-semibold text-foreground">{step.title}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{step.action}</p>
                {step.targetSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {step.targetSkills.map((sk) => (
                      <Badge key={sk} variant="secondary" className="text-[10px] px-1.5 py-0">
                        {sk}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
