import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { MapPin, BadgeCheck, Star, ArrowRight } from "lucide-react";
import { PublicCompanyProfile } from "../types";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { motion } from "framer-motion";

interface BrowseCardProps {
  company: PublicCompanyProfile;
  index?: number;
}

function getInitials(name: string): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatCardLocation(
  city?: string | null,
  province?: string | null,
  address?: string | null
): string | null {
  if (city?.trim()) return city.trim();
  if (province?.trim()) return province.trim();
  const firstAddressPart = address
    ?.split(",")
    .map((part) => part.trim())
    .find(Boolean);
  return firstAddressPart || null;
}

const VERIFIED_TOOLTIP =
  "Verified by LinkBridge — business registration and company documents have been reviewed.";

export function CompanyBrowseCard({ company, index = 0 }: BrowseCardProps) {
  const {
    company_name,
    company_code,
    industry_name,
    company_size_name,
    company_logo,
    company_description,
    company_address,
    company_city,
    company_province,
    verification_status,
    activeJobsCount,
    averageRating,
    reviewCount,
  } = company;

  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const verified = verification_status === "VERIFIED";
  const hasRating = typeof averageRating === "number" && Number.isFinite(averageRating) && averageRating > 0;
  const formattedRating = hasRating ? averageRating.toFixed(1) : null;
  const validReviewCount = typeof reviewCount === "number" && reviewCount > 0 ? reviewCount : null;
  const reviewCountLabel =
    validReviewCount !== null
      ? `(${validReviewCount} ${validReviewCount === 1 ? "review" : "reviews"})`
      : null;
  const ratingTooltip = hasRating
    ? validReviewCount
      ? `Rated ${formattedRating} out of 5 from ${validReviewCount} ${validReviewCount === 1 ? "review" : "reviews"}`
      : `Rated ${formattedRating} out of 5`
    : null;
  const shortLocation = formatCardLocation(company_city, company_province, company_address);
  const hasLogo = Boolean(company_logo && !imgError);
  const description = company_description?.trim() || "";
  const isHiring = activeJobsCount > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.4), ease: [0.21, 0.45, 0.27, 0.9] }}
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
      className={`bg-white/90 dark:bg-card/80 backdrop-blur-xl border border-border/80 rounded-2xl shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.28)] hover:border-blue-300 dark:hover:border-primary/50 hover:shadow-sm transition-all duration-200 flex flex-col ${
        isHiring ? "p-5 sm:p-6" : "p-4 sm:p-5"
      }`}
    >
      {/* Top content */}
      <div className="flex items-start gap-4">
        {/* Brand logo / tinted initials fallback */}
        <div
          className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden relative select-none ${
            hasLogo
              ? "bg-white dark:bg-muted/40 ring-1 ring-border/80"
              : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 ring-1 ring-indigo-200/70 dark:ring-indigo-800/60"
          }`}
        >
          {hasLogo ? (
            <>
              {!imgLoaded && (
                <span className="absolute inset-0 flex items-center justify-center bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-sm sm:text-base font-bold tracking-tight">
                  {getInitials(company_name)}
                </span>
              )}
              <Image
                src={company_logo!}
                alt={company_name}
                width={64}
                height={64}
                decoding="async"
                unoptimized
                onLoad={() => setImgLoaded(true)}
                onError={() => setImgError(true)}
                className={`object-cover w-full h-full transition-opacity duration-300 ${imgLoaded ? "opacity-100" : "opacity-0"}`}
              />
            </>
          ) : (
            <span className="text-sm sm:text-base font-bold tracking-tight">
              {getInitials(company_name)}
            </span>
          )}
        </div>

        {/* Main details column */}
        <div className="flex-1 min-w-0">
          {/* Header row: Title + Verified check + Inline rating */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-foreground wrap-anywhere">
              <Link href={`/companies/${company_code}`} className="hover:text-primary transition-colors">
                {company_name}
              </Link>
            </h3>
            {verified && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    aria-label={VERIFIED_TOOLTIP}
                    className="inline-flex items-center justify-center shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <BadgeCheck
                      className="size-4.5 fill-blue-500/15 text-blue-600 dark:text-blue-400 shrink-0"
                      aria-hidden="true"
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent>{VERIFIED_TOOLTIP}</TooltipContent>
              </Tooltip>
            )}
            {hasRating && ratingTooltip && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    aria-label={ratingTooltip}
                    className="inline-flex items-center gap-1 shrink-0 text-xs sm:text-sm font-semibold text-foreground select-none tabular-nums rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Star className="size-3.5 fill-amber-500 text-amber-500 shrink-0" aria-hidden="true" />
                    <span>{formattedRating}</span>
                    {reviewCountLabel && (
                      <span className="text-muted-foreground font-normal">{reviewCountLabel}</span>
                    )}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{ratingTooltip}</TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Metadata row */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-muted-foreground mt-1 font-medium">
            <span>{industry_name || "General Business"}</span>
            <span aria-hidden="true">·</span>
            <span>{company_size_name || "Unknown size"}</span>
            {shortLocation && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 min-w-0">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{shortLocation}</span>
                </span>
              </>
            )}
          </div>

          {/* Short description */}
          {description && (
            <p
              className={`text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed wrap-anywhere ${
                isHiring ? "mt-3" : "mt-2"
              }`}
            >
              {description}
            </p>
          )}
        </div>
      </div>

      {/* Action footer */}
      <div
        className={
          isHiring
            ? "flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-4 mt-4 max-sm:flex-col max-sm:items-stretch"
            : "flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 mt-3"
        }
      >
        {isHiring ? (
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <span className="size-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
            <span>Actively hiring</span>
          </div>
        ) : (
          <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">
            No open positions
          </span>
        )}

        <div className={`flex items-center gap-2 ${isHiring ? "max-sm:w-full" : ""}`}>
          {isHiring ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="text-xs sm:text-sm rounded-xl font-medium max-sm:flex-1"
                asChild
              >
                <Link href={`/companies/${company_code}`}>View Profile</Link>
              </Button>
              <Button
                size="sm"
                className="text-xs sm:text-sm rounded-xl font-medium cursor-pointer shadow-xs gap-1.5 max-sm:flex-1"
                asChild
              >
                <Link href={`/companies/${company_code}?tab=jobs`}>
                  <span>
                    View {activeJobsCount} {activeJobsCount === 1 ? "Job" : "Jobs"}
                  </span>
                  <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="text-xs sm:text-sm rounded-xl font-medium gap-1.5"
              asChild
            >
              <Link href={`/companies/${company_code}`}>
                <span>View Profile</span>
                <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
