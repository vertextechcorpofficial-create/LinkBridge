"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, FileUp, Lock, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCareerReadiness } from "./hooks/useCareerReadiness";
import { CareerReadinessHeader } from "./components/CareerReadinessHeader";
import { PipelineStatusBanner } from "./components/PipelineStatusBanner";
import { ReadinessScoreGauge } from "./components/ReadinessScoreGauge";
import { SkillGapComparisonGrid } from "./components/SkillGapComparisonGrid";
import { AiInsightsPanel } from "./components/AiInsightsPanel";
import { ScreeningPracticeTab } from "./components/ScreeningPracticeTab";

interface CareerReadinessWorkspaceProps {
  mode?: "page" | "modal";
  onCloseModal?: () => void;
  onProfileMutated?: () => void;
}

export function CareerReadinessWorkspace({
  mode = "page",
  onCloseModal,
  onProfileMutated,
}: CareerReadinessWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"gaps" | "practice">("gaps");

  const {
    targetsLoading,
    targetsError,
    locked,
    lockReason,
    hasAnyResume,
    primaryResume,
    roles,
    savedJobs,
    activeJobs,
    quotaRemainingToday,
    targetType,
    selectedTargetId,
    status,
    scanResult,
    insights,
    fallbackReason,
    scanError,
    addingSkillName,
    addedSkills,
    practiceQuestions,
    practiceLoading,
    practiceFallbackReason,
    practiceAnswers,
    practiceEvaluations,
    evaluatingQuestionId,
    loadTargets,
    handleTargetTypeChange,
    handleSelectedTargetIdChange,
    runScan,
    addMissingSkill,
    generatePracticeQuestions,
    setPracticeAnswer,
    evaluatePracticeAnswer,
  } = useCareerReadiness({ enabled: true, onProfileMutated });

  return (
    <div className="space-y-5">
      <CareerReadinessHeader
        mode={mode}
        locked={locked}
        primaryResume={primaryResume}
        quotaRemainingToday={quotaRemainingToday}
        targetType={targetType}
        selectedTargetId={selectedTargetId}
        roles={roles}
        savedJobs={savedJobs}
        activeJobs={activeJobs}
        status={status}
        hasResult={Boolean(scanResult)}
        onTargetTypeChange={handleTargetTypeChange}
        onSelectedTargetChange={handleSelectedTargetIdChange}
        onRunScan={(forceRefresh) => void runScan({ forceRefresh })}
        onCloseModal={onCloseModal}
      />

      {targetsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Skeleton className="h-64 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        </div>
      ) : targetsError ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="py-8 flex flex-col items-center justify-center text-center gap-3">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Unable to load Career Readiness</p>
              <p className="text-xs text-muted-foreground">{targetsError}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadTargets()} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : locked ? (
        <Card className="border-dashed border-amber-500/40 bg-amber-500/5">
          <CardContent className="py-10 flex flex-col items-center justify-center text-center gap-4">
            <div className="h-12 w-12 rounded-full bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Lock className="h-6 w-6" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <h3 className="text-base font-semibold text-foreground">
                Primary Resume Required to Unlock Analyzer
              </h3>
              <p className="text-sm text-muted-foreground">
                {lockReason ||
                  (hasAnyResume
                    ? "Select a primary resume in your profile to unlock readiness scoring and AI gap analysis."
                    : "Upload your resume/CV document in your profile to unlock readiness scoring and AI gap analysis.")}
              </p>
            </div>
            {mode === "modal" ? (
              <Button type="button" onClick={onCloseModal} className="gap-2">
                <FileUp className="h-4 w-4" />
                Return to Profile &amp; Upload Resume
              </Button>
            ) : (
              <Button asChild className="gap-2">
                <Link href="/linkbridge/freelancer/profile">
                  <FileUp className="h-4 w-4" />
                  Go to Profile &amp; Upload Resume
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <PipelineStatusBanner status={status} fallbackReason={fallbackReason} />

          {scanError && (
            <Card className="border-destructive/40 bg-destructive/5">
              <CardContent className="py-3 px-4 flex items-center gap-2 text-xs text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{scanError}</span>
              </CardContent>
            </Card>
          )}

          {!scanResult && status === "IDLE" ? (
            <Card className="border-dashed">
              <CardContent className="py-12 flex flex-col items-center justify-center text-center gap-3">
                <div className="h-11 w-11 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="space-y-1 max-w-lg">
                  <h3 className="text-base font-semibold text-foreground">
                    Choose a Target Role or Job &amp; Run Readiness Scan
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    We will evaluate your primary resume and profile deterministically against role taxonomy requirements first, then generate monitored AI gap recommendations.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            scanResult && (
              <Tabs
                value={activeTab}
                onValueChange={(v) => setActiveTab(v as "gaps" | "practice")}
                className="space-y-4"
              >
                <TabsList>
                  <TabsTrigger value="gaps">Readiness &amp; Gap Analysis</TabsTrigger>
                  <TabsTrigger value="practice">AI Screening Practice</TabsTrigger>
                </TabsList>

                <TabsContent value="gaps" className="space-y-4 mt-0">
                  <ReadinessScoreGauge scan={scanResult} />
                  <SkillGapComparisonGrid
                    scan={scanResult}
                    addingSkillName={addingSkillName}
                    addedSkills={addedSkills}
                    onAddSkill={(skill) => void addMissingSkill(skill)}
                  />
                  <AiInsightsPanel
                    status={status}
                    insights={insights}
                    fallbackReason={fallbackReason}
                  />
                </TabsContent>

                <TabsContent value="practice" className="mt-0">
                  <ScreeningPracticeTab
                    targetTitle={scanResult.targetTitle}
                    questions={practiceQuestions}
                    loading={practiceLoading}
                    fallbackReason={practiceFallbackReason}
                    answers={practiceAnswers}
                    evaluations={practiceEvaluations}
                    evaluatingQuestionId={evaluatingQuestionId}
                    onGenerateQuestions={() => void generatePracticeQuestions()}
                    onAnswerChange={setPracticeAnswer}
                    onEvaluateAnswer={(q) => void evaluatePracticeAnswer(q)}
                  />
                </TabsContent>
              </Tabs>
            )
          )}
        </>
      )}
    </div>
  );
}
