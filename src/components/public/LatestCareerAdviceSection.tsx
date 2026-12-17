// src/components/public/LatestCareerAdviceSection.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, Clock, ArrowRight, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/shared/MotionContainer";
import {
  GlassSpotlightCard,
  ParallaxDepth,
} from "@/components/public/ParallaxMotion";
import { formatImageAssetUrl } from "@/lib/utils";
import type { PublicCareerArticlePreview } from "@/modules/public/landing-content/types";

export interface LatestCareerAdviceConfig {
  ctaLabel: string;
  ctaHref: string;
  coverTagline: string;
  readGuideLabel: string;
}

interface LatestCareerAdviceSectionProps {
  badgeText?: string | null;
  title?: string | null;
  subtitle?: string | null;
  articles: PublicCareerArticlePreview[];
  config: LatestCareerAdviceConfig;
}

const COVER_GRADIENTS = [
  "from-blue-600 via-indigo-600 to-sky-500",
  "from-emerald-600 via-teal-600 to-cyan-500",
  "from-purple-600 via-indigo-600 to-blue-500",
];

function ArticleCover({
  src,
  category,
  coverTagline,
  index,
}: {
  src: string | null;
  category: string;
  coverTagline: string;
  index: number;
}) {
  const [failed, setFailed] = useState(false);
  const optimizedSrc = formatImageAssetUrl(src, {
    width: 640,
    height: 352,
    fit: "cover",
    quality: 80,
  });

  if (!optimizedSrc || failed) {
    const gradient = COVER_GRADIENTS[index % COVER_GRADIENTS.length];
    return (
      <div
        className={`w-full h-44 bg-gradient-to-br ${gradient} p-5 flex flex-col justify-between text-white relative overflow-hidden`}
      >
        <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/15 blur-2xl pointer-events-none" />
        <Badge className="w-fit bg-white/20 hover:bg-white/25 text-white border-white/25 text-[11px] backdrop-blur-xs">
          {category}
        </Badge>
        <div className="flex items-center gap-2 text-xs text-white/85 font-medium">
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>{coverTagline}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-44 relative overflow-hidden bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={optimizedSrc}
        alt=""
        width={640}
        height={352}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
      />
      <Badge className="absolute top-3 left-3 bg-background/90 text-foreground border border-border/80 text-[11px]">
        {category}
      </Badge>
    </div>
  );
}

export function LatestCareerAdviceSection({
  badgeText,
  title,
  subtitle,
  articles,
  config,
}: LatestCareerAdviceSectionProps) {
  if (!articles || articles.length === 0) return null;

  const gridCols =
    articles.length === 1
      ? "grid-cols-1 max-w-2xl mx-auto"
      : articles.length === 2
      ? "grid-cols-1 md:grid-cols-2 max-w-5xl mx-auto"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";

  return (
    <section className="py-14 md:py-20" aria-labelledby="home-career-advice-heading">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SlideUp className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 md:mb-10">
          <div className="max-w-2xl wrap-anywhere">
            {badgeText && (
              <Badge
                variant="secondary"
                className="mb-3 py-1 px-3 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                {badgeText}
              </Badge>
            )}
            {title && (
              <h2
                id="home-career-advice-heading"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
              >
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-sm sm:text-base text-muted-foreground mt-2">{subtitle}</p>
            )}
          </div>
          <Button asChild variant="ghost" className="w-fit group cursor-pointer">
            <Link href={config.ctaHref}>
              {config.ctaLabel}
              <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
            </Link>
          </Button>
        </SlideUp>

        <div className={`grid gap-6 ${gridCols}`}>
          {articles.map((article, idx) => (
            <ParallaxDepth
              key={article.articleId}
              offset={articles.length === 3 ? (idx === 1 ? -14 : 14) : 0}
              className="h-full"
            >
              <GlassSpotlightCard className="rounded-2xl h-full">
                <Link
                  href={`/career-advice/${encodeURIComponent(article.slug)}`}
                  className="group bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.28)] hover:border-primary/40 hover:shadow-[0_10px_30px_rgba(37,99,235,0.12)] transition-all duration-300 flex flex-col h-full wrap-anywhere"
                >
                  <ArticleCover
                    src={article.featuredImageUrl}
                    title={article.title}
                    category={article.category}
                    coverTagline={config.coverTagline}
                    index={idx}
                  />
                  <div className="p-5 flex flex-col flex-1">
                    <h3 className="text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                      {article.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-2 line-clamp-3 leading-relaxed">
                      {article.excerpt}
                    </p>
                    <div className="mt-auto pt-4 flex items-center justify-between text-xs text-muted-foreground border-t border-border/60">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {article.readTimeMinutes} min read
                      </span>
                      <span className="font-semibold text-primary inline-flex items-center">
                        {config.readGuideLabel} <ArrowRight className="w-3.5 h-3.5 ml-1" />
                      </span>
                    </div>
                  </div>
                </Link>
              </GlassSpotlightCard>
            </ParallaxDepth>
          ))}
        </div>
      </div>
    </section>
  );
}
