// src/modules/career-advice/CareerAdvice.tsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  BookOpen,
  Search,
  Clock,
  ChevronRight,
  TrendingUp,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getClientCache, setClientCache } from "@/lib/client-ttl-cache";
import type { PublicPageSectionRecord } from "@/modules/public/landing-content/types";

interface PublicArticle {
  article_id: number;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  featured_image_url?: string | null;
  author_name: string;
  author_role: string;
  read_time_minutes: number;
  is_featured: boolean;
  published_at?: string | null;
  created_at: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  "Resume Tips": "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20",
  "Interview Prep": "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
  "Salary Guides": "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
  "Salary Guide": "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
  "Job Search": "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20",
  "Remote Work": "bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20",
  "Career Change": "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20",
  "Career Strategy": "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20",
  "Skill Building": "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20",
  Leadership: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20",
  Freelancing: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400 border border-fuchsia-500/20",
};

const COVER_GRADIENTS = [
  "from-indigo-600 via-blue-600 to-sky-500",
  "from-emerald-600 via-teal-600 to-cyan-500",
  "from-purple-600 via-indigo-600 to-blue-500",
  "from-amber-600 via-orange-600 to-rose-500",
];

function ArticleCardImage({
  src,
  title,
  category,
  authorName,
  index,
  large = false,
}: {
  src?: string | null;
  title: string;
  category: string;
  authorName: string;
  index: number;
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const gradient = COVER_GRADIENTS[index % COVER_GRADIENTS.length];
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${gradient} ${
          large ? "p-8 min-h-[220px] lg:min-h-[300px]" : "p-5"
        } flex flex-col justify-between text-white relative overflow-hidden`}
      >
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/15 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <Badge className="bg-white/20 hover:bg-white/25 text-white border-white/25 text-[11px] backdrop-blur-xs">
            {category}
          </Badge>
          <TrendingUp className="w-5 h-5 text-white/80 shrink-0" />
        </div>
        <div className="relative z-10">
          <p className="text-xs font-semibold text-white/95 line-clamp-1">{authorName}</p>
          <p className="text-[11px] text-white/75">LinkBridge Career Advice</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={title}
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    </>
  );
}

export interface CareerAdviceProps {
  heroSection?: PublicPageSectionRecord | null;
  initialArticles?: PublicArticle[];
  initialFeaturedArticle?: PublicArticle | null;
}

function deriveCategories(list: PublicArticle[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  list.forEach((a) => {
    if (a.category) counts.set(a.category, (counts.get(a.category) || 0) + 1);
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
}

export default function CareerAdvice({
  heroSection = null,
  initialArticles,
  initialFeaturedArticle = null,
}: CareerAdviceProps) {
  const hasServerArticles = Array.isArray(initialArticles);
  const [articles, setArticles] = useState<PublicArticle[]>(() => initialArticles ?? []);
  const [allCategories, setAllCategories] = useState<Array<{ name: string; count: number }>>(() => {
    if (hasServerArticles && initialArticles.length > 0) {
      return deriveCategories(initialArticles);
    }
    return getClientCache<Array<{ name: string; count: number }>>("career-advice:categories") ?? [];
  });
  const [featuredArticle, setFeaturedArticle] = useState<PublicArticle | null>(
    () => initialFeaturedArticle
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(() =>
    hasServerArticles ? "All::" : null
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const requestKey = `${selectedCategory}::${searchQuery.trim()}`;
  const isLoading = loadedKey !== requestKey;

  useEffect(() => {
    // Skip redundant initial fetch when SSR already hydrated the default unfiltered view
    if (hasServerArticles && requestKey === "All::" && loadedKey === "All::") {
      if (initialArticles.length > 0) {
        setClientCache("career-advice:categories", deriveCategories(initialArticles), 5 * 60 * 1000);
      }
      return;
    }

    let cancelled = false;

    async function loadArticles() {
      try {
        const params = new URLSearchParams();
        if (selectedCategory !== "All") params.append("category", selectedCategory);
        if (searchQuery.trim()) params.append("search", searchQuery.trim());
        params.append("limit", "20");

        const res = await fetch(`/api/public/career-articles?${params.toString()}`);
        if (!cancelled && res.ok) {
          const json = await res.json();
          const fetched: PublicArticle[] = json.articles || [];
          setArticles(fetched);

          if (selectedCategory === "All" && !searchQuery.trim()) {
            setFeaturedArticle(json.featuredArticle || null);
            const derived = deriveCategories(fetched);
            setAllCategories(derived);
            setClientCache("career-advice:categories", derived, 5 * 60 * 1000);
          }
        }
      } catch (err) {
        console.error("Failed to load career advice articles:", err);
      } finally {
        if (!cancelled) setLoadedKey(requestKey);
      }
    }

    loadArticles();
    return () => {
      cancelled = true;
    };
  }, [selectedCategory, searchQuery, requestKey, hasServerArticles, loadedKey, initialArticles]);

  const showFeatured = Boolean(featuredArticle && selectedCategory === "All" && !searchQuery.trim());

  // Deduplicate featured article from the grid below when the spotlight card is visible
  const gridArticles = useMemo(() => {
    if (!showFeatured || !featuredArticle) return articles;
    const withoutFeatured = articles.filter((a) => a.article_id !== featuredArticle.article_id);
    return withoutFeatured;
  }, [articles, showFeatured, featuredArticle]);

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "Recently added";
    try {
      return new Date(dateStr).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const gridColsClass =
    gridArticles.length === 1
      ? "grid-cols-1 max-w-xl"
      : gridArticles.length === 2
      ? "grid-cols-1 md:grid-cols-2"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="text-foreground font-sans min-h-screen">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-6 pb-10 md:pt-10 md:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 wrap-anywhere">
          {heroSection?.is_visible !== false && (
            <>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold tracking-wide uppercase shadow-2xs mb-5">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{heroSection?.badge_text || "Career Advice & Resources"}</span>
              </div>

              <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-foreground mb-5 max-w-4xl mx-auto leading-tight">
                {heroSection?.title || (
                  <>
                    Level up your{" "}
                    <span className="text-primary underline decoration-primary/30 underline-offset-8">
                      career game.
                    </span>
                  </>
                )}
              </h1>

              <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto mb-8 leading-relaxed">
                {heroSection?.subtitle ||
                  "Expert articles, step-by-step guides, and real-world strategies for every stage of your career journey."}
              </p>
            </>
          )}

          {/* Search Bar */}
          <div className="max-w-md mx-auto mb-6 relative">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search guides, resume tips, interview prep..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11 text-sm rounded-full bg-white/85 dark:bg-card/75 backdrop-blur-xl shadow-sm border-border/80"
            />
          </div>

          {/* Dynamic Published Category Chips (only shows active categories with articles) */}
          {allCategories.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 max-w-3xl mx-auto">
              <button
                type="button"
                onClick={() => setSelectedCategory("All")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-medium transition-all duration-200 cursor-pointer ${
                  selectedCategory === "All"
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "border-border/80 text-foreground bg-white/80 dark:bg-card/70 backdrop-blur-md hover:border-primary/50"
                }`}
              >
                All Topics
              </button>
              {allCategories.map((cat) => {
                const isSelected = selectedCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-medium transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                        : "border-border/80 text-foreground bg-white/80 dark:bg-card/70 backdrop-blur-md hover:border-primary/50"
                    }`}
                  >
                    {cat.name}
                    <span className="opacity-75 text-[10px]">({cat.count})</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* FEATURED SPOTLIGHT ARTICLE */}
      {showFeatured && featuredArticle && (
        <section className="py-10 md:py-12 border-t border-border/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary mb-1">
                  Editor&apos;s Pick
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-foreground">
                  Featured Article
                </h2>
              </div>
            </div>

            <Link
              href={`/career-advice/${featuredArticle.slug}`}
              className="group block border border-border/80 rounded-3xl overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.05)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.32)] hover:shadow-xl hover:border-primary/40 transition-all duration-300 bg-white/85 dark:bg-card/75 backdrop-blur-xl wrap-anywhere"
            >
              <div className="grid grid-cols-1 lg:grid-cols-5">
                <div className="lg:col-span-2 relative min-h-[220px] lg:min-h-[300px] bg-muted overflow-hidden">
                  <ArticleCardImage
                    src={featuredArticle.featured_image_url}
                    title={featuredArticle.title}
                    category={featuredArticle.category}
                    authorName={featuredArticle.author_name}
                    index={0}
                    large
                  />
                </div>

                <div className="lg:col-span-3 p-6 md:p-10 flex flex-col justify-center">
                  <Badge
                    className={`w-fit mb-4 text-xs font-semibold ${
                      CATEGORY_COLORS[featuredArticle.category] ||
                      "bg-primary/10 text-primary border border-primary/20"
                    }`}
                  >
                    {featuredArticle.category}
                  </Badge>

                  <h3 className="text-2xl md:text-3xl font-bold text-foreground mb-4 leading-snug group-hover:text-primary transition-colors">
                    {featuredArticle.title}
                  </h3>

                  <p className="text-muted-foreground mb-6 leading-relaxed line-clamp-3">
                    {featuredArticle.excerpt}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {featuredArticle.read_time_minutes} min read
                      </span>
                      <span>·</span>
                      <span>{formatDate(featuredArticle.published_at)}</span>
                      <span>·</span>
                      <span className="font-medium text-foreground">
                        {featuredArticle.author_name}
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold text-foreground group-hover:bg-primary group-hover:text-white group-hover:border-primary transition-all">
                      Read full article <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </section>
      )}

      {/* ARTICLES GRID */}
      <section className="py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary mb-1">
                {selectedCategory !== "All" ? selectedCategory : "More Guides"}
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {selectedCategory !== "All" ? `${selectedCategory} Articles` : "Recent Articles"}
              </h2>
            </div>
            {(selectedCategory !== "All" || searchQuery.trim()) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedCategory("All");
                  setSearchQuery("");
                }}
                className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reset filters
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl border border-border/80 p-5 space-y-4 animate-pulse bg-white/60 dark:bg-card/50 backdrop-blur-md"
                >
                  <div className="aspect-video bg-muted rounded-xl" />
                  <div className="h-4 bg-muted rounded w-1/3" />
                  <div className="h-5 bg-muted rounded w-3/4" />
                  <div className="h-4 bg-muted rounded w-full" />
                </div>
              ))}
            </div>
          ) : gridArticles.length === 0 && !showFeatured ? (
            <div className="text-center py-16 border border-dashed border-border/80 rounded-2xl bg-white/80 dark:bg-card/70 backdrop-blur-xl">
              <BookOpen className="w-10 h-10 text-muted-foreground/50 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-foreground">
                No published articles found
              </h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                {searchQuery
                  ? `No articles match "${searchQuery}". Try a different keyword.`
                  : "New career advice guides and articles will be published soon."}
              </p>
            </div>
          ) : gridArticles.length > 0 ? (
            <div className={`grid gap-6 ${gridColsClass}`}>
              {gridArticles.map((article, idx) => (
                <Link
                  key={article.article_id}
                  href={`/career-advice/${article.slug}`}
                  className="group border border-border/80 rounded-2xl overflow-hidden bg-white/85 dark:bg-card/75 backdrop-blur-xl shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.28)] hover:shadow-lg hover:border-primary/40 transition-all duration-300 flex flex-col wrap-anywhere"
                >
                  <div className="relative aspect-video w-full overflow-hidden">
                    <ArticleCardImage
                      src={article.featured_image_url}
                      title={article.title}
                      category={article.category}
                      authorName={article.author_name}
                      index={idx + 1}
                    />
                    {article.featured_image_url && (
                      <Badge
                        className={`absolute top-3 left-3 text-[10px] font-semibold backdrop-blur-md shadow-xs ${
                          CATEGORY_COLORS[article.category] ||
                          "bg-background/85 text-foreground border border-border"
                        }`}
                      >
                        {article.category}
                      </Badge>
                    )}
                  </div>

                  <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-foreground mb-2 group-hover:text-primary transition-colors leading-snug line-clamp-2">
                        {article.title}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {article.excerpt}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-border/50 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2 min-w-0">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span className="shrink-0">{article.read_time_minutes} min</span>
                        <span>·</span>
                        <span className="truncate max-w-[120px]">{article.author_name}</span>
                      </div>
                      <span className="inline-flex items-center font-semibold text-primary text-[11px] shrink-0 group-hover:translate-x-1 transition-transform">
                        Read <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
