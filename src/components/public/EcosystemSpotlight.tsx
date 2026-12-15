// src/components/public/EcosystemSpotlight.tsx
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  UserCheck,
  Building2,
  GraduationCap,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  LayoutDashboard,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/shared/MotionContainer";
import {
  GlassSpotlightCard,
  ParallaxDepth,
  ParallaxScaleReveal,
} from "@/components/public/ParallaxMotion";
import { useAuthSession } from "@/hooks/useAuthSession";
import type {
  RoleGuideKey,
  RoleSpotlightPillar,
} from "@/modules/public/landing-content/types";

interface EcosystemSpotlightProps {
  badgeText?: string | null;
  title?: string | null;
  subtitle?: string | null;
  pillars: RoleSpotlightPillar[];
}

const ROLE_ICON: Record<RoleGuideKey, React.ComponentType<{ className?: string }>> = {
  employee: UserCheck,
  employer: Building2,
  school: GraduationCap,
};

const ROLE_ACCENT: Record<
  RoleGuideKey,
  { pillBg: string; badge: string; iconBg: string }
> = {
  employee: {
    pillBg: "bg-blue-600 shadow-[0_6px_20px_rgba(37,99,235,0.28)]",
    badge: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25",
    iconBg: "from-blue-600 to-sky-500",
  },
  employer: {
    pillBg: "bg-emerald-600 shadow-[0_6px_20px_rgba(16,185,129,0.28)]",
    badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
    iconBg: "from-emerald-600 to-teal-500",
  },
  school: {
    pillBg: "bg-purple-600 shadow-[0_6px_20px_rgba(147,51,234,0.28)]",
    badge: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25",
    iconBg: "from-purple-600 to-indigo-500",
  },
};

const STATUS_TONE: Record<string, string> = {
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
  purple: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25",
};

const TAB_SPRING = { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 };

const PANEL_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
    scale: 0.99,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -22 : 22,
    scale: 0.99,
    transition: { duration: 0.2, ease: [0.4, 0, 1, 1] as const },
  }),
};

export function EcosystemSpotlight({
  badgeText,
  title,
  subtitle,
  pillars,
}: EcosystemSpotlightProps) {
  const session = useAuthSession();

  // Deduplicate pillars by roleKey in case CMS payload contains repeated entries
  const uniquePillars = useMemo(() => {
    const seen = new Set<RoleGuideKey>();
    return pillars.filter((p) => {
      if (!p?.roleKey || seen.has(p.roleKey)) return false;
      seen.add(p.roleKey);
      return true;
    });
  }, [pillars]);

  // Dynamic default tab based on logged-in user role (no synchronous setState in effect)
  const sessionDefaultRole: RoleGuideKey = session.isEmployer
    ? "employer"
    : session.isSchool
    ? "school"
    : "employee";

  const [manualSelection, setManualSelection] = useState<{
    role: RoleGuideKey;
    direction: number;
  } | null>(null);

  const activeRole = manualSelection?.role ?? sessionDefaultRole;
  const direction = manualSelection?.direction ?? 1;

  if (uniquePillars.length === 0) return null;

  const activeIndex = Math.max(
    0,
    uniquePillars.findIndex((p) => p.roleKey === activeRole)
  );
  const active = uniquePillars[activeIndex] ?? uniquePillars[0]!;
  const ActiveIcon = ROLE_ICON[active.roleKey] ?? UserCheck;
  const accent = ROLE_ACCENT[active.roleKey] ?? ROLE_ACCENT.employee;

  const handleSelectRole = (nextRole: RoleGuideKey) => {
    if (nextRole === active.roleKey) return;
    const nextIndex = uniquePillars.findIndex((p) => p.roleKey === nextRole);
    setManualSelection({
      role: nextRole,
      direction: nextIndex >= activeIndex ? 1 : -1,
    });
  };

  const isViewingOwnLoggedInRole =
    (active.roleKey === "employee" && session.isJobSeeker) ||
    (active.roleKey === "employer" && session.isEmployer) ||
    (active.roleKey === "school" && session.isSchool);

  const ownPortalHref =
    session.dashboard ||
    (active.roleKey === "employer"
      ? "/linkbridge/client/dashboard"
      : active.roleKey === "school"
      ? "/linkbridge/school-admin"
      : "/linkbridge/freelancer/dashboard");

  return (
    <section
      id="ecosystem-spotlight"
      className="py-14 md:py-20 overflow-hidden"
      aria-labelledby="ecosystem-spotlight-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SlideUp className="text-center max-w-3xl mx-auto mb-8 md:mb-10">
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
            <h2
              id="ecosystem-spotlight-heading"
              className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground wrap-anywhere"
            >
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-sm sm:text-base text-muted-foreground mt-3 leading-relaxed wrap-anywhere">
              {subtitle}
            </p>
          )}
        </SlideUp>

        {/* Equal 3-Role Switcher Tabs with Shared Spring Sliding Pill */}
        <div className="flex justify-center mb-8 md:mb-10">
          <div
            role="tablist"
            aria-label="Choose a LinkBridge portal role"
            className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-full bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 shadow-[0_6px_24px_rgba(0,0,0,0.05)] dark:shadow-[0_6px_24px_rgba(0,0,0,0.3)]"
          >
            {uniquePillars.map((pillar) => {
              const Icon = ROLE_ICON[pillar.roleKey] ?? UserCheck;
              const isSelected = pillar.roleKey === active.roleKey;
              const pAccent = ROLE_ACCENT[pillar.roleKey] ?? ROLE_ACCENT.employee;

              return (
                <button
                  key={pillar.roleKey}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`ecosystem-panel-${pillar.roleKey}`}
                  id={`ecosystem-tab-${pillar.roleKey}`}
                  onClick={() => handleSelectRole(pillar.roleKey)}
                  className={`relative inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors duration-200 cursor-pointer ${
                    isSelected
                      ? "text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="ecosystem-spotlight-tab-pill"
                      transition={TAB_SPRING}
                      className={`absolute inset-0 rounded-full ${pAccent.pillBg}`}
                    />
                  )}
                  <Icon className="w-4 h-4 shrink-0 relative z-10" />
                  <span className="relative z-10">{pillar.tabLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Role Content Panel with Scroll Scale Reveal & Differential Column Parallax */}
        <ParallaxScaleReveal>
        <div className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-3xl p-6 sm:p-8 lg:p-10 shadow-[0_12px_40px_rgba(0,0,0,0.06)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.38)] overflow-hidden">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={active.roleKey}
              custom={direction}
              variants={PANEL_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              role="tabpanel"
              id={`ecosystem-panel-${active.roleKey}`}
              aria-labelledby={`ecosystem-tab-${active.roleKey}`}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
            >
              {/* Left: Narrative + Highlights + Session-Aware CTAs */}
              <ParallaxDepth offset={-14} className="lg:col-span-6">
              <div className="space-y-5 wrap-anywhere">
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${accent.badge}`}
                >
                  <ActiveIcon className="w-3.5 h-3.5" />
                  <span>{active.badge}</span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground leading-snug">
                  {active.headline}
                </h3>

                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {active.description}
                </p>

                <ul className="space-y-3 pt-1">
                  {active.highlights.map((item, idx) => (
                    <motion.li
                      key={`${active.roleKey}-h-${idx}`}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: 0.05 + idx * 0.05 }}
                      className="flex items-start gap-3"
                    >
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="text-sm text-foreground/90 leading-relaxed">{item}</span>
                    </motion.li>
                  ))}
                </ul>

                <div className="flex flex-col sm:flex-row gap-3 pt-3">
                  {isViewingOwnLoggedInRole ? (
                    <Button
                      asChild
                      size="lg"
                      className="rounded-full px-6 text-sm font-semibold shadow-sm cursor-pointer"
                    >
                      <Link href={ownPortalHref}>
                        <LayoutDashboard className="w-4 h-4 mr-2" />
                        Open Your Portal
                      </Link>
                    </Button>
                  ) : !session.authenticated ? (
                    <Button
                      asChild
                      size="lg"
                      className="rounded-full px-6 text-sm font-semibold shadow-sm cursor-pointer"
                    >
                      <Link href={active.primaryCtaHref}>
                        {active.primaryCtaLabel}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                  ) : null}

                  <Button
                    asChild
                    size="lg"
                    variant={
                      isViewingOwnLoggedInRole || !session.authenticated ? "outline" : "default"
                    }
                    className="rounded-full px-6 text-sm bg-background/60 border-border/80 cursor-pointer"
                  >
                    <Link href={active.secondaryCtaHref}>
                      {active.secondaryCtaLabel}
                      {session.authenticated && !isViewingOwnLoggedInRole && (
                        <ArrowRight className="w-4 h-4 ml-2" />
                      )}
                    </Link>
                  </Button>
                </div>
              </div>
              </ParallaxDepth>

              {/* Right: Portal Workflow Preview Card */}
              <ParallaxDepth offset={22} className="lg:col-span-6">
                <GlassSpotlightCard className="rounded-2xl border border-border/80 bg-background/60 dark:bg-background/45 backdrop-blur-md p-5 sm:p-6 shadow-inner">
                  <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-border/60">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl bg-gradient-to-tr ${accent.iconBg} text-white flex items-center justify-center shrink-0 shadow-sm`}
                      >
                        <ActiveIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">
                          {active.previewTitle}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {active.previewSubtitle}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className="shrink-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25 text-[11px]"
                    >
                      <ShieldCheck className="w-3 h-3 mr-1" />
                      Verified
                    </Badge>
                  </div>

                  <div className="space-y-3">
                    {active.previewItems.map((item, idx) => (
                      <motion.div
                        key={`${active.roleKey}-p-${idx}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.28,
                          delay: 0.06 + idx * 0.06,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-xl border border-border/70 bg-white/75 dark:bg-card/65 wrap-anywhere"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground leading-snug">
                            {item.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                            {item.meta}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`w-fit shrink-0 text-[11px] font-medium border ${
                            STATUS_TONE[item.tone] ?? STATUS_TONE.blue
                          }`}
                        >
                          {item.status}
                        </Badge>
                      </motion.div>
                    ))}
                  </div>
                </GlassSpotlightCard>
              </ParallaxDepth>
            </motion.div>
          </AnimatePresence>
        </div>
        </ParallaxScaleReveal>
      </div>
    </section>
  );
}
