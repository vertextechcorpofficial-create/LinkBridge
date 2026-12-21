import cityPoints from "../data/cityPoints.json";
import { DEFAULT_DISTANCE, type DistanceFilter } from "../types";

export const MAX_RADIUS_KM = 100;
export const referenceLocations = Object.keys(cityPoints);

export function parseDistanceFilter(params: URLSearchParams): DistanceFilter {
  const referenceLocation = params.get("reference_location")?.trim();
  if (!referenceLocation || !Object.hasOwn(cityPoints, referenceLocation)) return DEFAULT_DISTANCE;
  if (params.get("same_city") === "1") return { referenceLocation, range: "same-city" };

  // Existing links can contain any whole-kilometre value from the old slider.
  const range = Number(params.get("radius_km"));
  if (!Number.isInteger(range) || range <= 0 || range > MAX_RADIUS_KM) return DEFAULT_DISTANCE;
  return { referenceLocation, range };
}

export function normalizePlace(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim()
    .replace(/^city of (.+?)(?=,|$)/, "$1 city")
    .replace(/^(?:municipality|province) of /, "");
}

// Only accept bare city names when unique. A province alone (e.g. "Cebu")
// must never stand in for its capital.
const places = new Map<string, string | null>();
for (const label of referenceLocations) {
  const [city, province] = normalizePlace(label).split(", ");
  places.set(province, null);
  for (const name of new Set([city, city.replace(/ city$/, "")])) {
    places.set(name, places.has(name) ? null : label);
    places.set(name + ", " + province, label);
  }
}

export function resolveCity(location: string) {
  const [city, province] = location.split(",").map(normalizePlace);
  if (!province || province === "philippines") return places.get(city);
  const area = province === "ncr" || province === "national capital region" ? "metro manila" : province;
  return places.get(city + ", " + area);
}
