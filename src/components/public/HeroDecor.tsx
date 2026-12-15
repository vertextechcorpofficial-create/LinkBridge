// src/components/public/HeroDecor.tsx
import Link from "next/link";

export type FloatingJob = {
  id: number;
  title: string;
  company: string;
  salary: string;
  posted: string;
};

/** Static, quiet backdrop: dot grid tinted with the active season, fading out toward the edges. */
export function HeroBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 [background-image:radial-gradient(color-mix(in_oklab,hsl(var(--primary))_30%,hsl(var(--border)))_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_70%)]"
    />
  );
}

const SLOTS = [
  "left-6 top-24 -rotate-3",
  "right-6 top-40 rotate-2",
  "left-6 bottom-8 rotate-1",
];

interface HeroFloatingJobsProps {
  jobs: FloatingJob[];
  maxCards?: number;
  showPostedDate?: boolean;
  showCompany?: boolean;
  showSalary?: boolean;
}

/**
 * Real, live listings floating beside the headline. Only shown when there is
 * free space beside the max-w-4xl h1 (>= 1400px).
 */
export function HeroFloatingJobs({
  jobs,
  maxCards = SLOTS.length,
  showPostedDate = true,
  showCompany = true,
  showSalary = true,
}: HeroFloatingJobsProps) {
  if (jobs.length === 0) return null;

  const limit = Math.min(Math.max(maxCards, 1), SLOTS.length);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 hidden min-[1400px]:block">
      {jobs.slice(0, limit).map((job, i) => (
        <Link
          key={job.id}
          href={`/find-jobs?open_job=${job.id}`}
          className={`pointer-events-auto absolute w-52 rounded-2xl border border-border/80 bg-white/85 p-3.5 text-left shadow-lg backdrop-blur-xl transition-colors hover:border-primary/40 dark:bg-card/75 animate-float motion-reduce:animate-none wrap-anywhere ${SLOTS[i]}`}
          style={{ animationDelay: `${i * -2.3}s` }}
        >
          {showPostedDate && (
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Posted {job.posted}
            </p>
          )}
          <p className={`${showPostedDate ? "mt-1.5" : ""} truncate text-sm font-semibold text-foreground`}>
            {job.title}
          </p>
          {showCompany && (
            <p className="truncate text-xs text-muted-foreground">{job.company}</p>
          )}
          {showSalary && (
            <p className="mt-2 text-xs font-semibold text-foreground">{job.salary}</p>
          )}
        </Link>
      ))}
    </div>
  );
}
