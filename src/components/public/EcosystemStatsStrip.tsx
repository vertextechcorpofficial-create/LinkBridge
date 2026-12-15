// src/components/public/EcosystemStatsStrip.tsx
import React from "react";
import { Briefcase, Building2, GraduationCap, BookOpen } from "lucide-react";
import { SlideUp } from "@/components/shared/MotionContainer";
import {
  AnimatedMetricValue,
  GlassSpotlightCard,
} from "@/components/public/ParallaxMotion";
import type {
  LiveEcosystemStats,
  MetricDisplayConfig,
} from "@/modules/public/landing-content/types";
import { DEFAULT_METRIC_CONFIGS } from "@/modules/public/landing-content/defaults";

interface EcosystemStatsStripProps {
  stats: LiveEcosystemStats;
  configs?: MetricDisplayConfig[];
  hideZeroCounts?: boolean;
  className?: string;
}

const METRIC_ICONS: Record<keyof LiveEcosystemStats, React.ComponentType<{ className?: string }>> = {
  activeJobs: Briefcase,
  verifiedCompanies: Building2,
  partnerSchools: GraduationCap,
  publishedArticles: BookOpen,
};

const METRIC_ACCENTS: Record<keyof LiveEcosystemStats, string> = {
  activeJobs: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  verifiedCompanies: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  partnerSchools: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  publishedArticles: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
};

export function EcosystemStatsStrip({
  stats,
  configs = DEFAULT_METRIC_CONFIGS,
  hideZeroCounts = true,
  className = "",
}: EcosystemStatsStripProps) {
  const visibleItems = configs
    .map((cfg) => {
      const liveValue = stats[cfg.key] ?? 0;
      if (cfg.useLiveCount && liveValue <= 0) {
        if (hideZeroCounts) {
          if (cfg.customValue) {
            return { ...cfg, displayValue: cfg.customValue, isLive: false };
          }
          return null;
        }
        return { ...cfg, displayValue: cfg.customValue || "0", isLive: false };
      }

      const displayValue = cfg.useLiveCount
        ? liveValue.toLocaleString()
        : cfg.customValue || liveValue.toLocaleString();

      return { ...cfg, displayValue, isLive: cfg.useLiveCount && liveValue > 0 };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (visibleItems.length === 0) return null;

  const gridCols =
    visibleItems.length === 1
      ? "grid-cols-1 max-w-sm mx-auto"
      : visibleItems.length === 2
      ? "grid-cols-2 max-w-2xl mx-auto"
      : visibleItems.length === 3
      ? "grid-cols-1 sm:grid-cols-3 max-w-4xl mx-auto"
      : "grid-cols-2 lg:grid-cols-4";

  return (
    <section className={`py-4 md:py-6 ${className}`} aria-label="Platform ecosystem snapshot">
      <SlideUp className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`grid gap-3 sm:gap-4 ${gridCols}`}>
          {visibleItems.map((item) => {
            const Icon = METRIC_ICONS[item.key] ?? Briefcase;
            return (
              <GlassSpotlightCard
                key={item.key}
                className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl p-4 sm:p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.28)] hover:border-primary/40 transition-colors flex items-center gap-3.5 wrap-anywhere"
              >
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${METRIC_ACCENTS[item.key]}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <AnimatedMetricValue
                      value={item.displayValue}
                      isLive={item.isLive}
                      className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground leading-none tabular-nums"
                    />
                    {item.isLive && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 animate-pulse"
                        title="Live platform count"
                      />
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-foreground/90 mt-1 leading-snug">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-snug hidden sm:block">
                    {item.sublabel}
                  </p>
                </div>
              </GlassSpotlightCard>
            );
          })}
        </div>
      </SlideUp>
    </section>
  );
}
