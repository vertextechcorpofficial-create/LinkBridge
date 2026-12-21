// src/app/(public)/career-advice/page.tsx
import type { Metadata } from "next";
import CareerAdvice from "@/modules/career-advice";
import { getLandingPagePayload } from "@/modules/public/landing-content/server/landing-content.service";
import { getInitialCareerArticlesServer } from "@/modules/public/landing-content/server/public-bootstrap.server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Career Advice | LinkBridge",
  description:
    "Expert articles, step-by-step guides, and real-world strategies for every stage of your career journey — resume tips, interview prep, salary guides, and more.",
  alternates: {
    canonical: "/career-advice",
  },
};

export default async function CareerAdvicePage() {
  const [payload, initialData] = await Promise.all([
    getLandingPagePayload("career-advice").catch(() => null),
    getInitialCareerArticlesServer(20).catch(() => ({
      articles: [],
      featuredArticle: null,
    })),
  ]);

  return (
    <CareerAdvice
      heroSection={payload?.sections?.hero ?? null}
      initialArticles={initialData.articles}
      initialFeaturedArticle={initialData.featuredArticle}
    />
  );
}
