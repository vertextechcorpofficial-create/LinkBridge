"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  EXPERIENCE_LEVEL_LABELS,
  type TalentFilters,
  type TalentSort,
} from "../types";
import { buildTalentSearchParams, toShareableSearch } from "../utils/talentUtils";

const MAX_RECENT_SEARCHES = 8;
const CHANGE_EVENT = "talent-recent-searches";

const recentSearchSchema = z.object({
  query: z.string().min(1).max(4096),
  label: z.string().trim().min(1).max(120),
  filterSummary: z.string().max(120).optional(),
  searchedAt: z.number().int().nonnegative(),
});

export type RecentSearch = z.infer<typeof recentSearchSchema>;

const recentSearchListSchema = z.array(recentSearchSchema).max(MAX_RECENT_SEARCHES);

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(CHANGE_EVENT, listener);
  };
}

function buildRecentSearchEntry(
  filters: TalentFilters,
  jobId: string,
  sort: TalentSort
): RecentSearch | null {
  const keyword = filters.keyword.trim();
  const expLevels =
    filters.experience_levels && filters.experience_levels.length > 0
      ? filters.experience_levels
      : filters.experience_level
        ? [filters.experience_level]
        : [];

  const { range, referenceLocation } = filters.distance;
  const filterTags: string[] = [
    ...(filters.work_setups ?? []),
    ...expLevels.map((l) => EXPERIENCE_LEVEL_LABELS[l]),
    ...filters.skills,
    ...filters.locations,
    ...(range === "any" ? [] : [range === "same-city" ? `${referenceLocation} only` : `${range} km from ${referenceLocation}`]),
    ...filters.schools.map((s) => s.name),
  ].filter(Boolean);

  if (!keyword && filterTags.length === 0 && !jobId) {
    return null;
  }

  const normalizedFilters: TalentFilters = { ...filters, keyword };
  const query = toShareableSearch(
    buildTalentSearchParams(normalizedFilters, 1, 20, jobId || undefined, sort)
  );
  if (!query) return null;

  const label = keyword
    ? keyword.slice(0, 120)
    : filterTags.length > 0
      ? (
          filterTags.slice(0, 2).join(", ") +
          (filterTags.length > 2 ? ` +${filterTags.length - 2}` : "")
        ).slice(0, 120)
      : "Job match";

  const filterSummary =
    keyword && filterTags.length > 0
      ? filterTags.length === 1
        ? filterTags[0].slice(0, 120)
        : `${filterTags.length} filters`
      : undefined;

  return {
    query,
    label,
    filterSummary,
    searchedAt: Date.now(),
  };
}

export function useRecentSearches() {
  const session = useAuthSession();
  const key =
    !session.loading && session.isEmployer && session.userId
      ? ["linkbridge", "recent-searches", session.companyId, session.userId].join(":")
      : null;

  const read = useCallback(() => {
    try {
      return key ? localStorage.getItem(key) ?? "[]" : null;
    } catch {
      return null;
    }
  }, [key]);

  const raw = useSyncExternalStore(subscribe, read, () => null);

  const recentSearches = useMemo<RecentSearch[]>(() => {
    try {
      return raw ? recentSearchListSchema.parse(JSON.parse(raw)) : [];
    } catch {
      return [];
    }
  }, [raw]);

  const write = useCallback(
    (next: RecentSearch[]) => {
      if (!key) return;
      try {
        const clamped = recentSearchListSchema.parse(next.slice(0, MAX_RECENT_SEARCHES));
        localStorage.setItem(key, JSON.stringify(clamped));
        window.dispatchEvent(new Event(CHANGE_EVENT));
      } catch {
        // Ignore storage quota or private-mode errors silently for history.
      }
    },
    [key]
  );

  const recordSearch = useCallback(
    (filters: TalentFilters, jobId: string, sort: TalentSort) => {
      const nextEntry = buildRecentSearchEntry(filters, jobId, sort);
      if (!nextEntry) return;
      const normalizedQuery = nextEntry.query.toLowerCase();
      const updated = [
        nextEntry,
        ...recentSearches.filter((item) => item.query.toLowerCase() !== normalizedQuery),
      ];
      write(updated);
    },
    [recentSearches, write]
  );

  const touchRecent = useCallback(
    (query: string) => {
      const target = recentSearches.find((item) => item.query === query);
      if (!target) return;
      const updated = [
        { ...target, searchedAt: Date.now() },
        ...recentSearches.filter((item) => item.query !== query),
      ];
      write(updated);
    },
    [recentSearches, write]
  );

  const removeRecent = useCallback(
    (query: string) => {
      write(recentSearches.filter((item) => item.query !== query));
    },
    [recentSearches, write]
  );

  const clearRecent = useCallback(() => {
    write([]);
  }, [write]);

  return {
    recentSearches,
    recordSearch,
    touchRecent,
    removeRecent,
    clearRecent,
  };
}
