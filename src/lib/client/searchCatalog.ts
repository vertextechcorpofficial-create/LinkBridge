"use client";

// src/lib/client/searchCatalog.ts

import { z } from "zod";

const ENDPOINT = "/api/shared/search-catalog";
const STORAGE_KEY = "linkbridge:search-catalog:v1";
const CATALOG_TTL_MS = 60 * 60 * 1000; // 1 hour client localStorage TTL

const catalogLocationSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
  hint: z.string().nullable(),
});

const catalogPayloadSchema = z.object({
  skills: z.array(z.string()),
  roles: z.array(z.string()),
  locations: z.array(catalogLocationSchema),
});

const storedCatalogSchema = z.object({
  expiresAt: z.number().int().nonnegative(),
  payload: catalogPayloadSchema,
});

export type CatalogLocation = z.infer<typeof catalogLocationSchema>;
export type SearchCatalog = z.infer<typeof catalogPayloadSchema>;
export type SearchSuggestionKind = "role" | "skill" | "location";

export interface SearchSuggestion {
  value: string;
  label: string;
  kind: SearchSuggestionKind;
  hint: string | null;
}

let memoryCatalog: SearchCatalog | null = null;
let memoryExpiresAt = 0;
let inflight: Promise<SearchCatalog | null> | null = null;

function readLocalStorageCatalog(): SearchCatalog | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = storedCatalogSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || parsed.data.expiresAt <= Date.now()) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    memoryCatalog = parsed.data.payload;
    memoryExpiresAt = parsed.data.expiresAt;
    return memoryCatalog;
  } catch {
    return null;
  }
}

function writeLocalStorageCatalog(payload: SearchCatalog): void {
  const expiresAt = Date.now() + CATALOG_TTL_MS;
  memoryCatalog = payload;
  memoryExpiresAt = expiresAt;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ expiresAt, payload })
    );
  } catch {
    // Ignore quota or private-mode errors; memory cache still serves this session.
  }
}

/** Synchronous read from memory or valid localStorage snapshot. */
export function getCachedSearchCatalog(): SearchCatalog | null {
  if (memoryCatalog && memoryExpiresAt > Date.now()) {
    return memoryCatalog;
  }
  return readLocalStorageCatalog();
}

/**
 * Loads the shared skills, job roles, and locations catalog once per TTL and
 * caches it locally in memory + localStorage for instant reuse across modules.
 */
export function loadSearchCatalog(): Promise<SearchCatalog | null> {
  const cached = getCachedSearchCatalog();
  if (cached) return Promise.resolve(cached);

  if (!inflight) {
    inflight = fetch(ENDPOINT, { cache: "default" })
      .then((res) => (res.ok ? res.json() : null))
      .then((raw: unknown) => {
        const parsed = catalogPayloadSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { skills, roles, locations } = parsed.data;
        if (skills.length === 0 && roles.length === 0 && locations.length === 0) {
          return null;
        }
        writeLocalStorageCatalog(parsed.data);
        return parsed.data;
      })
      .catch(() => null)
      .finally(() => {
        inflight = null;
      });
  }

  return inflight;
}

function matchWeight(text: string, needle: string): number {
  const lower = text.trim().toLowerCase();
  if (lower === needle) return 0;
  if (lower.startsWith(needle)) return 1;
  if (lower.split(/[\s/\-_,]+/).some((token) => token.startsWith(needle))) return 2;
  return 3;
}

const KIND_PRIORITY: Record<SearchSuggestionKind, number> = {
  role: 0,
  skill: 1,
  location: 2,
};

/**
 * Ranks local catalog suggestions synchronously for typeahead dropdowns.
 * Deduplicates case-insensitively so overlapping role/skill names appear once.
 */
export function searchCatalogSuggestions(
  term: string,
  options?: {
    kinds?: SearchSuggestionKind[];
    limit?: number;
  }
): SearchSuggestion[] {
  const catalog = getCachedSearchCatalog();
  const needle = term.trim().toLowerCase();
  if (!catalog || needle.length < 2) return [];

  const kinds = options?.kinds ?? ["role", "skill"];
  const limit = options?.limit ?? 7;

  const candidates: SearchSuggestion[] = [];

  if (kinds.includes("role")) {
    for (const role of catalog.roles) {
      if (role.toLowerCase().includes(needle)) {
        candidates.push({ value: role, label: role, kind: "role", hint: null });
      }
    }
  }

  if (kinds.includes("skill")) {
    for (const skill of catalog.skills) {
      if (skill.toLowerCase().includes(needle)) {
        candidates.push({ value: skill, label: skill, kind: "skill", hint: null });
      }
    }
  }

  if (kinds.includes("location")) {
    for (const loc of catalog.locations) {
      if (loc.label.toLowerCase().includes(needle)) {
        candidates.push({
          value: loc.value,
          label: loc.label,
          kind: "location",
          hint: loc.hint,
        });
      }
    }
  }

  candidates.sort(
    (a, b) =>
      matchWeight(a.label, needle) - matchWeight(b.label, needle) ||
      KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] ||
      a.label.localeCompare(b.label)
  );

  const deduped: SearchSuggestion[] = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    const key = item.label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= limit) break;
  }

  return deduped;
}
