"use client";

import { useState, useEffect, useMemo, useRef, useId } from "react";
import Link from "next/link";
import {
  Search,
  MapPin,
  SlidersHorizontal,
  Loader2,
  Check,
  Building2,
  Briefcase,
  DollarSign,
  MessageSquare,
  Filter,
  ChevronDown,
  Heart,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { PublicCompanyProfile, TrustedCompany, type BrowseCompanySort } from "./types";
import { TrustedEmployersMarquee } from "./components/TrustedEmployersMarquee";
import { CompanyBrowseCard } from "./components/CompanyBrowseCard";
import { CompanyBrowseSkeleton } from "./components/CompanyBrowseSkeleton";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DEFAULT_PAGE_SECTIONS } from "@/modules/public/landing-content/defaults";
import {
  parseTrustedEmployersConfig,
  type PublicPageSectionRecord,
} from "@/modules/public/landing-content/types";
import { JobDistanceFilter } from "@/modules/shared/distance/JobDistanceFilter";
import {
  appendDistanceParams,
  DEFAULT_DISTANCE,
  type DistanceFilter,
} from "@/modules/shared/distance/job-distance";

interface ResearchGuideCard {
  icon: string;
  tone: string;
  title: string;
  description: string;
}

const GUIDE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Building2,
  Heart,
  Briefcase,
  DollarSign,
  MessageSquare,
  ShieldCheck,
};

const GUIDE_TONE_MAP: Record<string, string> = {
  primary: "bg-primary/10 text-primary border-primary/20",
  rose: "bg-rose-500/10 text-rose-500 border-rose-500/20",
  blue: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  emerald: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  sky: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
};

const SORT_OPTIONS: { value: BrowseCompanySort; label: string }[] = [
  { value: "most_jobs", label: "Most jobs" },
  { value: "highest_rated", label: "Highest rated" },
  { value: "newest", label: "Newest" },
];

interface BrowseModuleProps {
  initialCompanies: PublicCompanyProfile[];
  initialTotal: number;
  industries: { industry_id: number; industry_name: string }[];
  sizes: { company_size_id: number; company_size_name: string }[];
  trustedCompanies: TrustedCompany[];
  heroSection?: PublicPageSectionRecord | null;
  trustedEmployersSection?: PublicPageSectionRecord | null;
  researchGuideSection?: PublicPageSectionRecord | null;
  employerCtaSection?: PublicPageSectionRecord | null;
}

export default function CompaniesBrowseModule({
  initialCompanies,
  initialTotal,
  industries,
  sizes,
  trustedCompanies,
  heroSection = null,
  trustedEmployersSection = null,
  researchGuideSection = null,
  employerCtaSection = null,
}: BrowseModuleProps) {
  // Search states
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedLocation, setAppliedLocation] = useState("");
  const [industry, setIndustry] = useState("ALL");
  const [size, setSize] = useState("ALL");
  const [activeJobsOnly, setActiveJobsOnly] = useState(false);
  const [distanceFilter, setDistanceFilter] = useState<DistanceFilter>(DEFAULT_DISTANCE);
  const activeDistanceRef = distanceFilter.range === "any" ? "" : distanceFilter.referenceLocation;
  const activeDistanceRange = distanceFilter.range;
  const [sort, setSort] = useState<BrowseCompanySort>("most_jobs");
  const [page, setPage] = useState(1);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const activeJobsSwitchBaseId = useId();

  // Loaded data state
  const [companies, setCompanies] = useState<PublicCompanyProfile[]>(initialCompanies);
  const [total, setTotal] = useState(initialTotal);
  const [isLoading, setIsLoading] = useState(false);

  const limit = 10;
  const totalPages = Math.ceil(total / limit);

  // Industry & Size options formatted for SearchableSelect
  const industryOptions = useMemo(() => {
    return [
      { value: "ALL", label: "All Industries" },
      ...industries.map((ind) => ({
        value: String(ind.industry_id),
        label: ind.industry_name,
      })),
    ];
  }, [industries]);

  const sizeOptions = useMemo(() => {
    return [
      { value: "ALL", label: "All Sizes" },
      ...sizes.map((s) => ({
        value: String(s.company_size_id),
        label: s.company_size_name,
      })),
    ];
  }, [sizes]);

  // Debounce text inputs so results update as users type without synchronous setState in effects
  useEffect(() => {
    const trimmedSearch = search.trim();
    const trimmedLocation = location.trim();
    if (trimmedSearch === appliedSearch && trimmedLocation === appliedLocation) return;
    const timer = setTimeout(() => {
      setAppliedSearch(trimmedSearch);
      setAppliedLocation(trimmedLocation);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, location, appliedSearch, appliedLocation]);

  // Real-time filter trigger with cancellation to avoid out-of-order responses
  const isInitialMount = useRef(true);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    const controller = new AbortController();
    const startTime = Date.now();

    const load = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (appliedSearch.trim()) params.append("search", appliedSearch.trim());
        if (appliedLocation.trim()) params.append("location", appliedLocation.trim());
        if (industry !== "ALL") params.append("industry", industry);
        if (size !== "ALL") params.append("size", size);
        if (activeJobsOnly) params.append("activeJobsOnly", "true");
        appendDistanceParams(params, {
          referenceLocation: activeDistanceRef,
          range: activeDistanceRange,
        });
        params.append("sort", sort);
        params.append("page", String(page));
        params.append("limit", String(limit));

        const res = await fetch(`/api/public/companies?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const json = await res.json();

          const elapsed = Date.now() - startTime;
          if (elapsed < 250) {
            await new Promise((r) => setTimeout(r, 250 - elapsed));
          }

          if (!controller.signal.aborted) {
            setCompanies(json.companies || []);
            setTotal(json.total || 0);
          }
        } else if (!controller.signal.aborted) {
          toast.error("Failed to load companies. Please try again.");
        }
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") {
          console.error("Failed to fetch companies:", e);
          toast.error("Failed to load companies. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    load();
    return () => controller.abort();
  }, [appliedSearch, appliedLocation, industry, size, activeJobsOnly, activeDistanceRef, activeDistanceRange, sort, page]);

  // Handle manual submit search triggers
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(search.trim());
    setAppliedLocation(location.trim());
    setPage(1);
    setIsFilterSheetOpen(false);
  };

  const handleDistanceChange = (next: DistanceFilter) => {
    const prevActive =
      distanceFilter.range === "any"
        ? "any"
        : `${distanceFilter.referenceLocation}::${distanceFilter.range}`;
    const nextActive =
      next.range === "any" ? "any" : `${next.referenceLocation}::${next.range}`;
    setDistanceFilter(next);
    if (nextActive !== prevActive) {
      setPage(1);
    }
  };

  const activeFilterCount =
    (appliedSearch.trim() ? 1 : 0) +
    (appliedLocation.trim() ? 1 : 0) +
    (industry !== "ALL" ? 1 : 0) +
    (size !== "ALL" ? 1 : 0) +
    (distanceFilter.range !== "any" ? 1 : 0) +
    (activeJobsOnly ? 1 : 0);

  const hasAnyActiveFilter =
    activeFilterCount > 0 || Boolean(search.trim()) || Boolean(location.trim());

  const handleResetFilters = () => {
    setSearch("");
    setLocation("");
    setAppliedSearch("");
    setAppliedLocation("");
    setIndustry("ALL");
    setSize("ALL");
    setActiveJobsOnly(false);
    setDistanceFilter(DEFAULT_DISTANCE);
    setPage(1);
  };

  // Single source of truth for the filter panel: rendered inline at >=1024px and inside the mobile sheet below lg.
  const renderFilterPanel = (scope: "desktop" | "mobile") => {
    const searchId = `${activeJobsSwitchBaseId}-${scope}-search`;
    const locationId = `${activeJobsSwitchBaseId}-${scope}-location`;
    const switchId = `${activeJobsSwitchBaseId}-${scope}-active-jobs`;
    return (
      <>
        <div className="flex items-center justify-between pb-4 border-b border-border mb-6">
          <span className="font-bold text-foreground flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-muted-foreground" />
            Filters
          </span>
          {hasAnyActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer max-md:inline-flex max-md:items-center max-md:min-h-6 max-md:px-2 max-md:-mx-2 rounded-md"
            >
              Clear all
            </button>
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="space-y-6">
          {/* Search text */}
          <div>
            <label
              htmlFor={searchId}
              className="text-xs font-bold text-foreground uppercase tracking-wider block mb-2 cursor-pointer"
            >
              Company Name
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                id={searchId}
                type="text"
                placeholder="Search name..."
                value={search}
                maxLength={100}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-10 rounded-xl"
              />
            </div>
          </div>

          {/* Location filter */}
          <div>
            <label
              htmlFor={locationId}
              className="text-xs font-bold text-foreground uppercase tracking-wider block mb-2 cursor-pointer"
            >
              City Location
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                id={locationId}
                type="text"
                placeholder="e.g. Malolos..."
                value={location}
                maxLength={100}
                onChange={(e) => setLocation(e.target.value)}
                className="pl-9 h-10 rounded-xl"
              />
            </div>
          </div>

          {/* Distance Filter */}
          <div className="py-4 border-y border-border">
            <JobDistanceFilter
              variant="sidebar"
              entityLabel="companies"
              value={distanceFilter}
              onChange={handleDistanceChange}
            />
          </div>

          {/* Industry Searchable Dropdown */}
          <div>
            <label className="text-xs font-bold text-foreground uppercase tracking-wider block mb-2">
              Industry
            </label>
            <SearchableSelect
              options={industryOptions}
              value={industry}
              onValueChange={(val) => {
                setIndustry(val);
                setPage(1);
              }}
              placeholder="Search industry..."
              className="h-10 rounded-xl text-xs font-medium"
            />
          </div>

          {/* Size Searchable Dropdown */}
          <div>
            <label className="text-xs font-bold text-foreground uppercase tracking-wider block mb-2">
              Company Size
            </label>
            <SearchableSelect
              options={sizeOptions}
              value={size}
              onValueChange={(val) => {
                setSize(val);
                setPage(1);
              }}
              placeholder="Search company size..."
              className="h-10 rounded-xl text-xs font-medium"
            />
          </div>

          {/* Active Jobs Only toggle switch with clickable label */}
          <div className="w-full pt-4 border-t border-border flex items-center justify-between gap-3">
            <label
              htmlFor={switchId}
              className="text-xs font-bold text-foreground uppercase tracking-wider select-none cursor-pointer flex-1"
            >
              Has active jobs only
            </label>
            <Switch
              id={switchId}
              checked={activeJobsOnly}
              onCheckedChange={(checked) => {
                setActiveJobsOnly(checked);
                setPage(1);
              }}
              className="cursor-pointer"
            />
          </div>

          <Button type="submit" disabled={isLoading} className="w-full h-10 rounded-xl font-medium shadow-sm cursor-pointer gap-2">
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {isLoading ? "Applying..." : "Apply filters"}
          </Button>
        </form>
      </>
    );
  };

  const ctaPrimaryLabel =
    typeof employerCtaSection?.content_json?.primaryLabel === "string"
      ? employerCtaSection.content_json.primaryLabel
      : "Register Your Company";
  const ctaPrimaryHref =
    typeof employerCtaSection?.content_json?.primaryHref === "string"
      ? employerCtaSection.content_json.primaryHref
      : "/signup?role=employer";
  const ctaSecondaryLabel =
    typeof employerCtaSection?.content_json?.secondaryLabel === "string"
      ? employerCtaSection.content_json.secondaryLabel
      : "How Employer Verification Works";
  const ctaSecondaryHref =
    typeof employerCtaSection?.content_json?.secondaryHref === "string"
      ? employerCtaSection.content_json.secondaryHref
      : "/how-it-works?role=employer";

  return (
    <div className="w-full pb-20 font-sans">
      {/* 1. Header Section */}
      {heroSection?.is_visible !== false && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 md:pt-12 text-center wrap-anywhere">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-4">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{heroSection?.badge_text || "Verified Employer Directory"}</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            {heroSection?.title || "Get the full picture before you apply"}
          </h1>
          <p className="text-muted-foreground mt-4 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            {heroSection?.subtitle ||
              "Explore compliance-verified employers hiring on LinkBridge — inspect company culture, open positions, and verified organization profiles."}
          </p>
        </div>
      )}

      {/* 2. Marquee section */}
      {trustedEmployersSection?.is_visible !== false && (() => {
        const marqueeConfig = parseTrustedEmployersConfig(trustedEmployersSection?.content_json);
        if (marqueeConfig.hideWhenEmpty && trustedCompanies.length === 0) return null;
        return (
          <div className="mt-8 md:mt-12">
            <TrustedEmployersMarquee
              companies={trustedCompanies}
              badgeText={trustedEmployersSection?.badge_text ?? "Trusted Employers Hiring on LinkBridge"}
              title={trustedEmployersSection?.title ?? "Companies Hiring Through LinkBridge"}
              subtitle={
                trustedEmployersSection?.subtitle ??
                "From startups to enterprise organizations, employers use LinkBridge to connect with qualified professionals."
              }
              minToAnimate={marqueeConfig.minToAnimate}
              minForTwoRows={marqueeConfig.minForTwoRows}
              hideWhenEmpty={marqueeConfig.hideWhenEmpty}
            />
          </div>
        );
      })()}


      {/* Browse Container + Research Guide — listings lead on mobile, the guide leads on md+ */}
      <div className="flex flex-col">
        {/* Main Browse Container */}
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 max-md:mt-10 md:order-2">
          <div className="mb-8">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Find a company that&apos;s right for you
            </h2>
            <p className="text-muted-foreground mt-2 text-sm sm:text-base">
              Explore verified employers and discover opportunities that align with your career goals, values, and expectations.
            </p>
          </div>

          {/* 2. Filters & Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
            {/* Mobile & tablet filter trigger (below lg only; the inline panel stays at >=1024px) */}
            <div className="lg:hidden">
              <Button
                type="button"
                onClick={() => setIsFilterSheetOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={isFilterSheetOpen}
                className="w-full h-11 justify-between text-sm font-semibold shadow-sm cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Filter className="h-4 w-4" />
                  Filters
                </span>
                <span className="flex items-center gap-2">
                  {activeFilterCount > 0 && (
                    <span className="h-5 min-w-5 px-1.5 rounded-full bg-primary-foreground/20 text-primary-foreground text-xs font-bold flex items-center justify-center">
                      {activeFilterCount}
                    </span>
                  )}
                  <ChevronDown className="h-4 w-4" />
                </span>
              </Button>
            </div>

            {/* Filters Sidebar (inline at >=1024px; below lg the same panel renders in the sheet) */}
            <div className="hidden lg:block lg:col-span-1 bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)] h-fit lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
              {renderFilterPanel("desktop")}
            </div>

            {/* Results List */}
            <div className="lg:col-span-3 flex flex-col gap-5">
              {/* Plain-text result count & Sort control */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {total === 0 || companies.length === 0 ? (
                    "Showing 0 companies"
                  ) : totalPages > 1 ? (
                    <>
                      Showing{" "}
                      <strong className="font-semibold text-foreground">
                        {(page - 1) * limit + 1}–{Math.min((page - 1) * limit + companies.length, total)}
                      </strong>{" "}
                      of <strong className="font-semibold text-foreground">{total}</strong>{" "}
                      {total === 1 ? "company" : "companies"}
                    </>
                  ) : (
                    <>
                      Showing <strong className="font-semibold text-foreground">{companies.length}</strong> of{" "}
                      <strong className="font-semibold text-foreground">{total}</strong>{" "}
                      {total === 1 ? "company" : "companies"}
                    </>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                    Sort by
                  </span>
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        aria-label="Sort companies"
                        className="h-9 w-[155px] justify-between rounded-xl px-3 text-xs font-medium bg-white/85 dark:bg-card/75 cursor-pointer"
                      >
                        <span className="truncate">
                          {SORT_OPTIONS.find((opt) => opt.value === sort)?.label ?? "Most jobs"}
                        </span>
                        <ChevronDown className="size-4 opacity-50 shrink-0" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-[155px] rounded-xl p-1"
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <DropdownMenuItem
                          key={opt.value}
                          onSelect={() => {
                            setSort(opt.value);
                            setPage(1);
                          }}
                          className="flex items-center justify-between text-xs cursor-pointer rounded-lg"
                        >
                          <span>{opt.label}</span>
                          {sort === opt.value && (
                            <Check className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                          )}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {isLoading ? (
                  <motion.div
                    key="loading-skeletons"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col gap-6"
                  >
                    {[1, 2, 3, 4].map((i) => (
                      <CompanyBrowseSkeleton key={i} />
                    ))}
                  </motion.div>
                ) : companies.length === 0 ? (
                  <motion.div
                    key="empty-companies"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="flex flex-col items-center justify-center border border-dashed rounded-3xl py-20 px-4 bg-muted/10 text-center"
                  >
                    <SlidersHorizontal className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
                    <h3 className="text-lg font-bold text-foreground mb-1">No employers found</h3>
                    <p className="text-sm text-muted-foreground max-w-sm">
                      We couldn&apos;t find any companies matching your filter criteria. Try adjusting your settings.
                    </p>
                    {hasAnyActiveFilter && (
                      <Button
                        variant="outline"
                        onClick={handleResetFilters}
                        className="mt-6 rounded-xl font-semibold cursor-pointer"
                      >
                        Reset all filters
                      </Button>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key={`companies-grid-${appliedSearch}-${appliedLocation}-${industry}-${size}-${activeDistanceRange}-${activeDistanceRef}-${activeJobsOnly}-${sort}-${page}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="flex flex-col gap-6"
                  >
                    {/* Company Browse Cards */}
                    <div className="flex flex-col gap-6">
                      {companies.map((c, idx) => (
                        <CompanyBrowseCard key={c.company_id} company={c} index={idx} />
                      ))}
                    </div>

                    {/* Pagination Controls */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between border-t border-border pt-6 mt-4">
                        <Button
                          variant="outline"
                          disabled={page === 1 || isLoading}
                          onClick={() => setPage((p) => Math.max(p - 1, 1))}
                          className="rounded-xl font-medium cursor-pointer"
                        >
                          Previous
                        </Button>
                        <span className="text-sm font-semibold text-muted-foreground">
                          Page {page} of {totalPages}
                        </span>
                        <Button
                          variant="outline"
                          disabled={page === totalPages || isLoading}
                          onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                          className="rounded-xl font-medium cursor-pointer"
                        >
                          Next
                        </Button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* 3. Mobile Filter Sheet (below md only; the inline panel stays at >=768px) */}
          <Sheet open={isFilterSheetOpen} onOpenChange={setIsFilterSheetOpen}>
            <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto overscroll-contain p-0 pb-4">
              <SheetHeader className="border-b pb-3">
                <SheetTitle className="text-base flex items-center gap-2">
                  <Filter className="h-4 w-4 text-primary" />
                  Filter Companies
                </SheetTitle>
              </SheetHeader>
              <div className="px-4 pt-4">{renderFilterPanel("mobile")}</div>
            </SheetContent>
          </Sheet>
        </div>
        {/* 3. Research Experience Guide Section (DB-editable via companies/research_guide) */}
        {(() => {
          const guideSec = researchGuideSection ?? DEFAULT_PAGE_SECTIONS.companies.research_guide;
          if (!guideSec.is_visible) return null;
          const cards = Array.isArray(guideSec.content_json?.cards)
            ? (guideSec.content_json.cards as ResearchGuideCard[])
            : (DEFAULT_PAGE_SECTIONS.companies.research_guide.content_json.cards as ResearchGuideCard[]);
          if (cards.length === 0) return null;

          return (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 border-b border-border mb-10 md:mb-16 md:order-1">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 md:gap-12 items-start">
                <div className="lg:sticky lg:top-24 wrap-anywhere">
                  <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                    {guideSec.title}
                  </h2>
                  {guideSec.subtitle && (
                    <p className="text-muted-foreground mt-3 text-sm sm:text-base leading-relaxed">
                      {guideSec.subtitle}
                    </p>
                  )}
                </div>

                <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {cards.map((card, idx) => {
                    const Icon = GUIDE_ICON_MAP[card.icon] ?? Building2;
                    const toneClass = GUIDE_TONE_MAP[card.tone] ?? GUIDE_TONE_MAP.primary;
                    return (
                      <div
                        key={`${card.title}-${idx}`}
                        className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl p-5 hover:shadow-md hover:border-primary/40 transition-all duration-300 flex gap-4 wrap-anywhere"
                      >
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${toneClass}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-foreground text-sm">{card.title}</h3>
                          <p className="text-muted-foreground text-xs leading-relaxed mt-1">
                            {card.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Employer-Focused Verification CTA */}
      {employerCtaSection?.is_visible !== false && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
          <div className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-3xl p-8 md:p-12 text-center shadow-[0_12px_40px_rgba(0,0,0,0.06)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.35)] wrap-anywhere">
            <Badge
              variant="secondary"
              className="mb-3 py-1 px-3 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-semibold"
            >
              {employerCtaSection?.badge_text || "For Hiring Teams"}
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mb-3">
              {employerCtaSection?.title || "Want your company featured in the verified directory?"}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto mb-7">
              {employerCtaSection?.subtitle ||
                "Create an Employer account, complete verification, and showcase your brand, culture, and active openings."}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button asChild size="lg" className="rounded-full px-7 cursor-pointer">
                <Link href={ctaPrimaryHref}>
                  {ctaPrimaryLabel}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full px-7 cursor-pointer">
                <Link href={ctaSecondaryHref}>{ctaSecondaryLabel}</Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

