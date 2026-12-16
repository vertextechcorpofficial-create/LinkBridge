import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Pause, Play, ShieldCheck } from "lucide-react";
import { TrustedCompany } from "../types";

interface MarqueeProps {
  companies: TrustedCompany[];
  badgeText?: string | null;
  title?: string | null;
  subtitle?: string | null;
  minToAnimate?: number;
  minForTwoRows?: number;
  hideWhenEmpty?: boolean;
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

function CompanyLogoWithFallback({
  logoUrl,
  companyName,
}: {
  logoUrl?: string | null;
  companyName: string;
}) {
  const [imgError, setImgError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  if (!logoUrl || imgError) {
    return (
      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/10 via-primary/5 to-muted text-primary flex items-center justify-center font-bold text-sm border border-primary/20 shrink-0 select-none group-hover:scale-105 group-hover:border-primary/40 transition-all duration-300">
        {getInitials(companyName)}
      </div>
    );
  }

  return (
    <div className="relative w-12 h-12 rounded-xl bg-muted/60 flex items-center justify-center overflow-hidden border border-border shrink-0 group-hover:scale-105 group-hover:border-primary/40 transition-all duration-300">
      {!isLoaded && (
        <span className="absolute inset-0 flex items-center justify-center font-bold text-xs text-muted-foreground select-none">
          {getInitials(companyName)}
        </span>
      )}
      <Image
        src={logoUrl}
        alt={companyName}
        width={48}
        height={48}
        decoding="async"
        unoptimized
        onLoad={() => setIsLoaded(true)}
        onError={() => setImgError(true)}
        className={`object-cover w-full h-full transition-opacity duration-300 ${isLoaded ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}

function EmployerCard({
  company,
  isDuplicate = false,
}: {
  company: TrustedCompany;
  isDuplicate?: boolean;
}) {
  return (
    <Link
      href={`/companies/${encodeURIComponent(company.companyCode)}`}
      tabIndex={isDuplicate ? -1 : undefined}
      className="company-marquee-item relative z-0 hover:z-30 flex items-center gap-3.5 bg-card border border-border/80 rounded-2xl py-3 px-5 shadow-xs hover:shadow-xl hover:border-primary/50 hover:scale-[1.03] active:scale-[0.98] transition-all duration-300 w-64 max-sm:snap-start select-none shrink-0 group focus:outline-none focus:ring-2 focus:ring-primary/50"
    >
      <CompanyLogoWithFallback logoUrl={company.companyLogo} companyName={company.companyName} />
      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-sm text-foreground truncate group-hover:text-primary transition-colors">
            {company.companyName}
          </span>
          {company.verified && (
            <span title="Verified Employer" className="inline-flex shrink-0">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />
            </span>
          )}
        </div>
        <span className="text-xs text-muted-foreground truncate">
          {company.industryName || "General Business"}
        </span>
      </div>
    </Link>
  );
}

export function TrustedEmployersMarquee({
  companies,
  badgeText = "Trusted Employers Hiring on LinkBridge",
  title = "Companies Hiring Through LinkBridge",
  subtitle = "From startups to enterprise organizations, employers use LinkBridge to connect with qualified professionals.",
  minToAnimate = 6,
  minForTwoRows = 10,
  hideWhenEmpty = true,
}: MarqueeProps) {
  // Auto-scroll control (WCAG 2.2 SC 2.2.2 Pause, Stop, Hide):
  // the strip pauses while the user holds it, and the pause/play button lets the motion be left stopped.
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPaused = isManuallyPaused || isInteracting;

  const uniqueCompanies = useMemo(() => {
    const seen = new Set<number>();
    const list: TrustedCompany[] = [];
    for (const company of companies || []) {
      if (!seen.has(company.companyId)) {
        seen.add(company.companyId);
        list.push(company);
      }
    }
    return list;
  }, [companies]);

  const holdStart = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = null;
    setIsInteracting(true);
  };

  const holdEnd = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setIsInteracting(false), 1000);
  };

  if (uniqueCompanies.length === 0) {
    if (hideWhenEmpty) return null;
    return (
      <div className="max-w-7xl mx-auto px-4">
        <div className="w-full py-8 text-center border border-dashed rounded-xl bg-muted/20">
          <p className="text-sm text-muted-foreground">
            Join growing verified companies hiring on LinkBridge.
          </p>
        </div>
      </div>
    );
  }

  const animateThreshold = Math.max(2, minToAnimate);
  const twoRowThreshold = Math.max(animateThreshold + 2, minForTwoRows);
  const shouldAnimate = uniqueCompanies.length >= animateThreshold;
  const showTwoRows = uniqueCompanies.length >= twoRowThreshold;

  const row1 = showTwoRows
    ? uniqueCompanies.filter((_, idx) => idx % 2 === 0)
    : uniqueCompanies;
  const row2 = showTwoRows
    ? uniqueCompanies.filter((_, idx) => idx % 2 === 1)
    : [];

  return (
    <section className="w-full overflow-hidden py-6 bg-muted/10 border-y border-border">
      <div className="max-w-7xl mx-auto px-4 text-center mb-6 wrap-anywhere">
        {badgeText && (
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2">
            {badgeText}
          </p>
        )}
        <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {title || "Companies Hiring Through LinkBridge"}
        </h2>
        {subtitle && (
          <p className="text-sm text-muted-foreground mt-1 max-w-xl mx-auto">
            {subtitle}
          </p>
        )}
        {shouldAnimate && (
          <button
            type="button"
            onClick={() => setIsManuallyPaused((v) => !v)}
            aria-label={isManuallyPaused ? "Resume the employer marquee" : "Pause the employer marquee"}
            aria-pressed={isManuallyPaused}
            className="mt-3 inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border border-border bg-background/80 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors cursor-pointer"
          >
            {isManuallyPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            {isManuallyPaused ? "Play" : "Pause"}
          </button>
        )}
      </div>

      {!shouldAnimate ? (
        /* Static centered row when there are too few unique companies to scroll without repeating */
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-4 py-1">
            {uniqueCompanies.map((company) => (
              <EmployerCard key={`static-${company.companyId}`} company={company} />
            ))}
          </div>
        </div>
      ) : (
        /* Marquee viewport container */
        <div
          className="relative w-screen left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] flex flex-col gap-1 py-1 overflow-x-clip"
          onPointerDown={holdStart}
          onPointerUp={holdEnd}
          onPointerCancel={holdEnd}
          onPointerLeave={holdEnd}
        >
          {/* Left & Right gradient edge fades */}
          <div className="absolute inset-y-0 left-0 w-16 md:w-32 bg-gradient-to-r from-background to-transparent z-20 pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-16 md:w-32 bg-gradient-to-l from-background to-transparent z-20 pointer-events-none" />

          {/* Row 1: Scrolling LTR (two identical halves for seamless -50% CSS loop) */}
          <div className="company-marquee-row flex w-max max-sm:w-full max-sm:overflow-x-auto max-sm:snap-x max-sm:snap-mandatory max-sm:overscroll-x-contain py-0.5 overflow-visible">
            <div
              className="company-marquee-track flex py-1 animate-marquee-ltr focus-within:[animation-play-state:paused] hover:[animation-play-state:paused]"
              style={isPaused ? { animationPlayState: "paused" } : undefined}
            >
              <div className="flex gap-4 pr-4 shrink-0">
                {row1.map((company) => (
                  <EmployerCard key={`row1-a-${company.companyId}`} company={company} />
                ))}
              </div>
              <div aria-hidden="true" className="flex gap-4 pr-4 shrink-0">
                {row1.map((company) => (
                  <EmployerCard key={`row1-b-${company.companyId}`} company={company} isDuplicate />
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Scrolling RTL (only shown when enough distinct employers exist) */}
          {showTwoRows && row2.length > 0 && (
            <div className="company-marquee-row flex w-max max-sm:w-full max-sm:overflow-x-auto max-sm:snap-x max-sm:snap-mandatory max-sm:overscroll-x-contain py-0.5 overflow-visible">
              <div
                className="company-marquee-track flex py-1 animate-marquee-rtl focus-within:[animation-play-state:paused] hover:[animation-play-state:paused]"
                style={isPaused ? { animationPlayState: "paused" } : undefined}
              >
                <div className="flex gap-4 pr-4 shrink-0">
                  {row2.map((company) => (
                    <EmployerCard key={`row2-a-${company.companyId}`} company={company} />
                  ))}
                </div>
                <div aria-hidden="true" className="flex gap-4 pr-4 shrink-0">
                  {row2.map((company) => (
                    <EmployerCard key={`row2-b-${company.companyId}`} company={company} isDuplicate />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
