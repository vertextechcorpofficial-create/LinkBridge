// src/components/public/LandingCTA.tsx
"use client";

import React from "react";
import Link from "next/link";
import {
  UserCheck,
  Building2,
  GraduationCap,
  LayoutDashboard,
  Briefcase,
  Plus,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  GlassSpotlightCard,
  ParallaxDepth,
  ParallaxScaleReveal,
} from "@/components/public/ParallaxMotion";
import { useAuthSession } from "@/hooks/useAuthSession";

export interface LandingCTAConfig {
  employeeLabel: string;
  employeeDesc: string;
  employerLabel: string;
  employerDesc: string;
  schoolLabel: string;
  schoolDesc: string;
  jobSeekerTitle: string;
  jobSeekerSubtitle: string;
  employerTitle: string;
  employerSubtitle: string;
  orgTitle: string;
  orgSubtitle: string;
}

export interface LandingCTAProps {
  badgeText?: string | null;
  title?: string | null;
  subtitle?: string | null;
  config: LandingCTAConfig;
}

export function LandingCTA({
  badgeText,
  title,
  subtitle,
  config,
}: LandingCTAProps) {
  const session = useAuthSession();

  return (
    <section className="py-14 md:py-20">
      <ParallaxScaleReveal className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white/85 dark:bg-card/75 backdrop-blur-xl rounded-3xl p-8 md:p-14 text-center text-foreground relative overflow-hidden border border-border/80 shadow-[0_12px_40px_rgba(0,0,0,0.06)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.4)] wrap-anywhere">
          <ParallaxDepth offset={32} className="absolute top-0 right-0 -mr-20 -mt-20 pointer-events-none">
            <div className="w-64 h-64 bg-primary/15 dark:bg-primary/20 rounded-full blur-3xl" />
          </ParallaxDepth>
          <ParallaxDepth offset={-28} className="absolute bottom-0 left-0 -ml-20 -mb-20 pointer-events-none">
            <div className="w-64 h-64 bg-purple-500/15 dark:bg-purple-500/20 rounded-full blur-3xl" />
          </ParallaxDepth>

          {session.isJobSeeker ? (
            <div className="relative z-10">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight mb-4 text-foreground">
                {config.jobSeekerTitle}
              </h2>
              <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto mb-8">
                {config.jobSeekerSubtitle}
              </p>
              <div className="flex flex-col sm:flex-row gap-3.5 justify-center">
                <Button
                  asChild
                  size="lg"
                  className="text-sm sm:text-base rounded-full px-8 shadow-sm cursor-pointer"
                >
                  <Link
                    href={session.dashboard || "/linkbridge/freelancer/dashboard"}
                    className="flex items-center gap-2"
                  >
                    <UserCheck className="h-4 w-4" />
                    Go to Job Seeker Portal
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="text-sm sm:text-base border-border bg-background/50 hover:bg-background/80 text-foreground rounded-full px-8 cursor-pointer"
                >
                  <Link href="/find-jobs" className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    Explore All Jobs
                  </Link>
                </Button>
              </div>
            </div>
          ) : session.isEmployer ? (
            <div className="relative z-10">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight mb-4 text-foreground">
                {config.employerTitle}
              </h2>
              <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto mb-8">
                {config.employerSubtitle}
              </p>
              <div className="flex flex-col sm:flex-row gap-3.5 justify-center">
                <Button
                  asChild
                  size="lg"
                  className="text-sm sm:text-base rounded-full px-8 shadow-sm cursor-pointer"
                >
                  <Link
                    href={session.dashboard || "/linkbridge/client/dashboard"}
                    className="flex items-center gap-2"
                  >
                    <Building2 className="h-4 w-4" />
                    Go to Employer Portal
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="text-sm sm:text-base border-border bg-background/50 hover:bg-background/80 text-foreground rounded-full px-8 cursor-pointer"
                >
                  <Link href="/linkbridge/client/jobs" className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Post a Job
                  </Link>
                </Button>
              </div>
            </div>
          ) : session.isAdmin || session.isSchool ? (
            <div className="relative z-10">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight mb-4 text-foreground">
                {config.orgTitle}
              </h2>
              <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto mb-8">
                {config.orgSubtitle}
              </p>
              <div className="flex flex-col sm:flex-row gap-3.5 justify-center">
                <Button
                  asChild
                  size="lg"
                  className="text-sm sm:text-base rounded-full px-8 shadow-sm cursor-pointer"
                >
                  <Link
                    href={session.dashboard || "/linkbridge/admin"}
                    className="flex items-center gap-2"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Go to Dashboard
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="text-sm sm:text-base border-border bg-background/50 hover:bg-background/80 text-foreground rounded-full px-8 cursor-pointer"
                >
                  <Link href="/how-it-works">View Platform Guide</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="relative z-10">
              {badgeText && (
                <Badge
                  variant="secondary"
                  className="mb-4 py-1 px-3.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                  {badgeText}
                </Badge>
              )}
              {title && (
                <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold tracking-tight mb-4 text-foreground">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto mb-8">
                  {subtitle}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-3xl mx-auto">
                <GlassSpotlightCard className="rounded-2xl">
                  <Link
                    href="/signup?role=employee"
                    className="group rounded-2xl border border-blue-500/25 bg-blue-500/5 hover:bg-blue-500/12 hover:border-blue-500/50 p-4 text-left transition-all duration-200 flex flex-col justify-between h-full"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <UserCheck className="w-4 h-4" />
                      </div>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <p className="text-sm font-bold text-foreground">{config.employeeLabel}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{config.employeeDesc}</p>
                  </Link>
                </GlassSpotlightCard>

                <GlassSpotlightCard className="rounded-2xl">
                  <Link
                    href="/signup?role=employer"
                    className="group rounded-2xl border border-emerald-500/25 bg-emerald-500/5 hover:bg-emerald-500/12 hover:border-emerald-500/50 p-4 text-left transition-all duration-200 flex flex-col justify-between h-full"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <p className="text-sm font-bold text-foreground">{config.employerLabel}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{config.employerDesc}</p>
                  </Link>
                </GlassSpotlightCard>

                <GlassSpotlightCard className="rounded-2xl">
                  <Link
                    href="/school-register"
                    className="group rounded-2xl border border-purple-500/25 bg-purple-500/5 hover:bg-purple-500/12 hover:border-purple-500/50 p-4 text-left transition-all duration-200 flex flex-col justify-between h-full"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-purple-500 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <p className="text-sm font-bold text-foreground">{config.schoolLabel}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{config.schoolDesc}</p>
                  </Link>
                </GlassSpotlightCard>
              </div>
            </div>
          )}
        </div>
      </ParallaxScaleReveal>
    </section>
  );
}
