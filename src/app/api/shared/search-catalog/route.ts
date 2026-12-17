// src/app/api/shared/search-catalog/route.ts

import { NextResponse } from "next/server";
import { directusItems } from "@/lib/server/directus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PSGC_PROVINCES_URL = "https://psgc.gitlab.io/api/provinces/";
const PSGC_CITIES_URL = "https://psgc.gitlab.io/api/cities-municipalities/";
const PSGC_REGIONS_URL = "https://psgc.gitlab.io/api/regions/";

/** Catalog reference tables rarely change; 30-min server TTL avoids repeat upstream reads. */
const CATALOG_TTL_MS = 30 * 60 * 1000;
const MAX_ROLE_ROWS = 10_000;

export interface CatalogLocation {
  value: string;
  label: string;
  hint: string | null;
}

export interface SearchCatalogPayload {
  skills: string[];
  roles: string[];
  locations: CatalogLocation[];
}

interface CatalogCacheEntry {
  expiresAt: number;
  payload: SearchCatalogPayload;
}

let catalogCache: CatalogCacheEntry | null = null;
let inflightLoad: Promise<SearchCatalogPayload> | null = null;

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function dedupeCaseInsensitive(values: string[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of values) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) seen.set(key, clean);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

async function loadSkills(): Promise<string[]> {
  const rows = await directusItems<{ skill_name?: unknown }>("vs_master_skills", {
    query: "fields=skill_name&sort=skill_name&limit=-1",
    cache: "no-store",
  });
  const names = rows
    .map((row) => asString(row.skill_name))
    .filter((name): name is string => name !== null);
  return dedupeCaseInsensitive(names);
}

interface RoleAliasRow {
  alias_name?: unknown;
  role_id?: { role_name?: unknown } | null;
}

async function loadRoles(): Promise<string[]> {
  const rows = await directusItems<RoleAliasRow>("vs_role_title_alias", {
    query: `fields=alias_name,role_id.role_name&limit=${MAX_ROLE_ROWS}`,
    cache: "no-store",
  });

  // Collect canonical role names first so they win casing over aliases on dedupe.
  const roleNames: string[] = [];
  const aliasNames: string[] = [];
  for (const row of rows) {
    const canonical = asString(row.role_id?.role_name);
    if (canonical) roleNames.push(canonical);
    const alias = asString(row.alias_name);
    if (alias) aliasNames.push(alias);
  }
  return dedupeCaseInsensitive([...roleNames, ...aliasNames]);
}

interface PsgcRow {
  code?: unknown;
  name?: unknown;
  provinceCode?: unknown;
  regionCode?: unknown;
}

async function fetchPsgcRows(url: string): Promise<PsgcRow[]> {
  try {
    const res = await fetch(url, { cache: "default" });
    if (!res.ok) return [];
    const json: unknown = await res.json();
    if (!Array.isArray(json)) return [];
    return json.filter((row): row is PsgcRow => Boolean(row) && typeof row === "object");
  } catch {
    return [];
  }
}

function indexNamesByCode(rows: PsgcRow[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const row of rows) {
    const code = asString(row.code);
    const name = asString(row.name);
    if (code && name) index.set(code, name);
  }
  return index;
}

async function loadLocations(): Promise<CatalogLocation[]> {
  const [provinceRows, cityRows, regionRows] = await Promise.all([
    fetchPsgcRows(PSGC_PROVINCES_URL),
    fetchPsgcRows(PSGC_CITIES_URL),
    fetchPsgcRows(PSGC_REGIONS_URL),
  ]);

  const provinceNameByCode = indexNamesByCode(provinceRows);
  const regionNameByCode = indexNamesByCode(regionRows);

  const deduped = new Map<string, CatalogLocation>();
  const addEntry = (name: string, hint: string | null) => {
    const key = name.toLowerCase();
    if (deduped.has(key)) return;
    deduped.set(key, { value: name, label: name, hint });
  };

  for (const row of provinceRows) {
    const name = asString(row.name);
    if (name) addEntry(name, null);
  }
  for (const row of cityRows) {
    const name = asString(row.name);
    if (!name) continue;
    const provinceCode = asString(row.provinceCode);
    const regionCode = asString(row.regionCode);
    const hint =
      (provinceCode ? provinceNameByCode.get(provinceCode) : null) ??
      (regionCode ? regionNameByCode.get(regionCode) : null) ??
      null;
    addEntry(name, hint);
  }

  return [...deduped.values()];
}

async function loadSearchCatalog(): Promise<SearchCatalogPayload> {
  const now = Date.now();
  if (catalogCache && catalogCache.expiresAt > now) {
    return catalogCache.payload;
  }
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async () => {
    const [skillsRes, rolesRes, locationsRes] = await Promise.allSettled([
      loadSkills(),
      loadRoles(),
      loadLocations(),
    ]);

    const prev = catalogCache?.payload;
    const skills =
      skillsRes.status === "fulfilled" && skillsRes.value.length > 0
        ? skillsRes.value
        : prev?.skills ?? [];
    const roles =
      rolesRes.status === "fulfilled" && rolesRes.value.length > 0
        ? rolesRes.value
        : prev?.roles ?? [];
    const locations =
      locationsRes.status === "fulfilled" && locationsRes.value.length > 0
        ? locationsRes.value
        : prev?.locations ?? [];

    const payload: SearchCatalogPayload = { skills, roles, locations };

    // Only cache when at least core reference data loaded so outages don't stick.
    if (skills.length > 0 || roles.length > 0 || locations.length > 0) {
      catalogCache = {
        expiresAt: Date.now() + CATALOG_TTL_MS,
        payload,
      };
    }

    return payload;
  })().finally(() => {
    inflightLoad = null;
  });

  return inflightLoad;
}

export async function GET() {
  try {
    const payload = await loadSearchCatalog();
    if (
      payload.skills.length === 0 &&
      payload.roles.length === 0 &&
      payload.locations.length === 0
    ) {
      return NextResponse.json({ error: "Search catalog is unavailable." }, { status: 503 });
    }

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=1800",
      },
    });
  } catch (err) {
    console.error("[GET /api/shared/search-catalog] Error:", err);
    return NextResponse.json({ error: "Search catalog is unavailable." }, { status: 500 });
  }
}
