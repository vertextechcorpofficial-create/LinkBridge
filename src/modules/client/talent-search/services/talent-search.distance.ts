import cityPoints from "../data/cityPoints.json";
import { resolveCity } from "../utils/distance";

const points: Record<string, number[]> = cityPoints;

/** Job postings accept full addresses. Prefer a city/province pair over a bare city. */
export function resolveJobCity(address?: string | null): string | null {
  const parts = (address ?? "").split(",")
    .map((part) => part.trim().replace(/^\d{4}\s*|\s*\b\d{4}$/, "").trim())
    .filter((part) => part && !/^philippines$/i.test(part));
  for (let i = parts.length - 2; i >= 0; i--) {
    const city = resolveCity(parts[i] + ", " + parts[i + 1]);
    if (city) return city;
  }
  return resolveCity(parts.at(-1) ?? "") ?? null;
}

/** Great-circle distance between representative city points, in kilometres. */
export function cityDistanceKm(reference: string, location: string): number | null {
  const city = resolveCity(location);
  if (!city || !Object.hasOwn(points, reference)) return null;
  const origin = points[reference];
  const target = points[city];

  const rad = Math.PI / 180;
  const dLat = (target[0] - origin[0]) * rad;
  const dLon = (target[1] - origin[1]) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(origin[0] * rad) * Math.cos(target[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a)));
}
