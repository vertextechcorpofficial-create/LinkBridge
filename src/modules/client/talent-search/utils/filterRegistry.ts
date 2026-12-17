"use client";

// src/modules/client/talent-search/utils/filterRegistry.ts

import {
  getCachedSearchCatalog,
  loadSearchCatalog,
} from "@/lib/client/searchCatalog";
import { FilterSuggestion, FilterSuggestionType } from "../types";
import { filterAndRank } from "./filterMatching";

const RESPONSE_LIMIT = 20;

interface FilterRegistry {
  skills: string[];
  locations: FilterSuggestion[];
}

/**
 * Delegates to the shared client search catalog (`localStorage` + memory TTL),
 * so sidebar filters and the main search bar reuse a single cached snapshot.
 */
export async function loadFilterRegistry(): Promise<FilterRegistry | null> {
  const catalog = await loadSearchCatalog();
  if (!catalog) return null;
  return {
    skills: catalog.skills,
    locations: catalog.locations,
  };
}

/** Returns null while the snapshot is absent, so callers fall back to the API. */
export function searchFilterRegistry(
  type: FilterSuggestionType,
  term: string
): FilterSuggestion[] | null {
  if (type === "schools") return null;
  const catalog = getCachedSearchCatalog();
  if (!catalog) return null;

  if (type === "skills") {
    return filterAndRank(catalog.skills, (name) => name, term, RESPONSE_LIMIT).map((name) => ({
      value: name,
      label: name,
      hint: null,
    }));
  }
  return filterAndRank(catalog.locations, (item) => item.label, term, RESPONSE_LIMIT);
}
