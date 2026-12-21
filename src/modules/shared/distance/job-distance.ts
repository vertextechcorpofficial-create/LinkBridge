// src/modules/shared/distance/job-distance.ts

import cityPoints from "../../client/talent-search/data/cityPoints.json";
import {
  cityDistanceKm,
  resolveJobCity,
} from "../../client/talent-search/services/talent-search.distance";
import {
  DEFAULT_DISTANCE,
  type DistanceFilter,
} from "../../client/talent-search/types";
import {
  MAX_RADIUS_KM,
  normalizePlace,
  parseDistanceFilter,
  referenceLocations,
  resolveCity,
} from "../../client/talent-search/utils/distance";

export {
  DEFAULT_DISTANCE,
  MAX_RADIUS_KM,
  normalizePlace,
  parseDistanceFilter,
  referenceLocations,
  resolveCity,
  type DistanceFilter,
};

const EARTH_RADIUS_KM = 6371.0088;
const EXPLICIT_REMOTE_PATTERN = /^(remote|work\s*from\s*home|wfh|anywhere)(\s*[(\-,/].*)?$/i;

/** Great-circle (Haversine) distance between two latitude/longitude points in km. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Find the nearest Philippine PSGC city/municipality to the given coordinates. */
export function findNearestCity(lat: number, lon: number, maxKm = 100): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  let bestCity: string | null = null;
  let bestKm = Infinity;

  for (const [city, coords] of Object.entries(cityPoints as Record<string, number[]>)) {
    const km = haversineKm(lat, lon, coords[0], coords[1]);
    if (km < bestKm) {
      bestKm = km;
      bestCity = city;
    }
  }

  return bestCity !== null && bestKm <= maxKm ? bestCity : null;
}

/** Returns true if a job's location text explicitly indicates remote/anywhere work. */
export function isExplicitRemoteLocation(location?: string | null): boolean {
  const trimmed = (location ?? "").trim();
  if (!trimmed) return false;
  return EXPLICIT_REMOTE_PATTERN.test(trimmed);
}

/**
 * Resolve a job posting's PSGC city/municipality.
 * Explicitly remote postings return null so they do not silently inherit HQ city.
 */
export function resolvePostingCity(
  jobLocation?: string | null,
  companyCity?: string | null,
  companyProvince?: string | null
): string | null {
  if (isExplicitRemoteLocation(jobLocation)) return null;

  const fromJob = resolveJobCity(jobLocation);
  if (fromJob) return fromJob;

  const companyLoc = [companyCity?.trim(), companyProvince?.trim()].filter(Boolean).join(", ");
  if (companyLoc) {
    return resolveCity(companyLoc) ?? null;
  }

  return null;
}

/** Strict distance check for job postings against a DistanceFilter. */
export function matchesJobDistance(
  distance: DistanceFilter,
  jobLocation?: string | null,
  companyCity?: string | null,
  companyProvince?: string | null
): boolean {
  if (distance.range === "any" || !distance.referenceLocation) return true;

  const city = resolvePostingCity(jobLocation, companyCity, companyProvince);
  if (!city) return false;

  if (distance.range === "same-city") {
    return city === distance.referenceLocation;
  }

  const km = cityDistanceKm(distance.referenceLocation, city);
  return km !== null && km <= distance.range;
}

/**
 * Resolve a company's PSGC city/municipality from its city/province fields,
 * falling back to its full street address when city/province are missing.
 */
export function resolveCompanyCity(
  companyCity?: string | null,
  companyProvince?: string | null,
  companyAddress?: string | null
): string | null {
  const companyLoc = [companyCity?.trim(), companyProvince?.trim()].filter(Boolean).join(", ");
  if (companyLoc) {
    const fromCity = resolveCity(companyLoc);
    if (fromCity) return fromCity;
  }

  return resolveJobCity(companyAddress) ?? null;
}

/** Strict distance check for companies against a DistanceFilter. */
export function matchesCompanyDistance(
  distance: DistanceFilter,
  companyCity?: string | null,
  companyProvince?: string | null,
  companyAddress?: string | null
): boolean {
  if (distance.range === "any" || !distance.referenceLocation) return true;

  const city = resolveCompanyCity(companyCity, companyProvince, companyAddress);
  if (!city) return false;

  if (distance.range === "same-city") {
    return city === distance.referenceLocation;
  }

  const km = cityDistanceKm(distance.referenceLocation, city);
  return km !== null && km <= distance.range;
}

/** Append active distance parameters to URLSearchParams (omits "any"). */
export function appendDistanceParams(params: URLSearchParams, distance: DistanceFilter): void {
  if (distance.range === "any" || !distance.referenceLocation) return;

  params.set("reference_location", distance.referenceLocation);
  if (distance.range === "same-city") {
    params.set("same_city", "1");
  } else {
    params.set("radius_km", String(distance.range));
  }
}

/** Format a DistanceFilter range for compact display labels. */
export function formatDistanceRangeLabel(range: DistanceFilter["range"]): string {
  if (range === "any") return "Any";
  if (range === "same-city") return "Same city";
  return `${range} km`;
}
