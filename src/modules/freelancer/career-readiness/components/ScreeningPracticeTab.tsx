"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, MessageSquareText, Send, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_PRACTICE_ANSWER_CHARS,
  type PracticeEvaluation,
  type ScreeningQuestion,
} from "../types/career-readiness.types";

interface ScreeningPracticeTabProps {
  targetTitle: string | null;
  questions: ScreeningQuestion[];
  loading: boolean;
  fallbackReason: string | null;
  answers: Record<string, string>;
  evaluations: Record<string, PracticeEvaluation>;
  evaluatingQuestionId: string | null;
  onGenerateQuestions: () => void;
  onAnswerChange: (questionId: string, value: string) => void;
  onEvaluateAnswer: (question: ScreeningQuestion) => void;
}

export function ScreeningPracticeTab({
  targetTitle,
  questions,
  loading,
  fallbackReason,
  answers,
  evaluations,
  evaluatingQuestionId,
  onGenerateQuestions,
  onAnswerChange,
  onEvaluateAnswer,
}: ScreeningPracticeTabProps) {
  return (
    <div className="space-y-4">
      <Card className="border-border/70 shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-primary" />
              AI Screening Practice
            </CardTitle>
            <CardDescription>
              Practice role-relevant screening questions{targetTitle ? ` for ${targetTitle}` : ""} and receive structured coaching feedback.
            </CardDescription>
          </div>
          <Button
            type="button"
            onClick={onGenerateQuestions}
            disabled={loading}
            className="gap-2 shrink-0"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {questions.length > 0 ? "Refresh Questions" : "Generate Practice Questions"}
          </Button>
        </CardHeader>

        {fallbackReason && (
          <CardContent className="pt-0">
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{fallbackReason}</span>
            </div>
          </CardContent>
        )}
      </Card>

      {questions.length === 0 && !loading && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-foreground">
              Ready to practice your screening answers?
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Click &ldquo;Generate Practice Questions&rdquo; above to get tailored questions based on your target role or saved job posting.
            </p>
          </CardContent>
        </Card>
      )}

      {questions.map((q, idx) => {
        const answer = answers[q.id] || "";
        const evaluation = evaluations[q.id];
        const isEvaluating = evaluatingQuestionId === q.id;

        return (
          <Card key={q.id} className="border-border/70 shadow-sm">
            <CardHeader className="pb-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="outline" className="text-[11px]">
                  Question {idx + 1} • {q.focusSkill}
                </Badge>
                <Badge
                  variant={q.source === "JOB_POSTING" ? "default" : "secondary"}
                  className="text-[10px]"
                >
                  {q.source === "JOB_POSTING" ? "Job Screening Question" : "AI Role Prompt"}
                </Badge>
              </div>
              <CardTitle className="text-sm sm:text-base font-medium leading-snug">
                {q.question}
              </CardTitle>
              <p className="text-xs text-muted-foreground">Tip: {q.tip}</p>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Textarea
                  value={answer}
                  onChange={(e) => onAnswerChange(q.id, e.target.value.slice(0, MAX_PRACTICE_ANSWER_CHARS))}
                  placeholder="Write your practice response here (focus on concrete examples and outcomes)..."
                  rows={4}
                  maxLength={MAX_PRACTICE_ANSWER_CHARS}
                  disabled={isEvaluating}
                />
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Keep answers truthful and grounded in your real experience.</span>
                  <span>
                    {answer.length} / {MAX_PRACTICE_ANSWER_CHARS}
                  </span>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onEvaluateAnswer(q)}
                  disabled={isEvaluating || !answer.trim()}
                  className="gap-1.5"
                >
                  {isEvaluating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {isEvaluating ? "Evaluating..." : "Evaluate Answer"}
                </Button>
              </div>

              {evaluation && (
                <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span className="text-sm font-semibold">
                        Practice Score: {evaluation.score}%
                      </span>
                    </div>
                    <Badge
                      variant={
                        evaluation.verdict === "STRONG"
                          ? "default"
                          : evaluation.verdict === "GOOD"
                            ? "secondary"
                            : "destructive"
                      }
                    >
                      {evaluation.verdict}
                    </Badge>
                  </div>
                  <p className="text-xs text-foreground leading-relaxed">{evaluation.summary}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {evaluation.strengths.length > 0 && (
                      <div className="space-y-1">
                        <p className="font-semibold text-emerald-600 dark:text-emerald-400">Strengths</p>
                        <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                          {evaluation.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {evaluation.improvements.length > 0 && (
                      <div className="space-y-1">
                        <p className="font-semibold text-amber-600 dark:text-amber-400">Improvements</p>
                        <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                          {evaluation.improvements.map((imp, i) => (
                            <li key={i}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {evaluation.suggestedFraming && (
                    <div className="pt-2 border-t border-border/60 space-y-1">
                      <p className="text-xs font-semibold text-foreground">Suggested Framing</p>
                      <p className="text-xs text-muted-foreground italic leading-relaxed">
                        {evaluation.suggestedFraming}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
