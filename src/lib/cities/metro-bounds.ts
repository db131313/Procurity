/**
 * Default camera envelope for the NY / NJ / CT served metro on first paint.
 */

import {
  CITY_BOUNDS,
  unionBoundsForCities,
  type LonLatBounds,
} from "@/lib/map/city-bounds";
import { PICKER_CITIES, NY_METRO_REGION } from "@/lib/cities/picker";

/** Static NYC + NJ + LI + Westchester + Stamford cityCodes. */
export const NY_METRO_SERVED_CODES = [
  "nyc",
  "bergen",
  "hudson",
  "essex_nj",
  "passaic",
  "union_nj",
  "middlesex_nj",
  "morris",
  "monmouth",
  "somerset",
  "nassau",
  "suffolk",
  "westchester",
  "fairfield_ct",
] as const;

export function nyMetroBounds(): LonLatBounds {
  return CITY_BOUNDS.ny_metro;
}

/** Prefer live served metro picker ids; fall back to the static envelope. */
export function metroBoundsForServed(servedIds: Set<string>): LonLatBounds {
  const codes = PICKER_CITIES.filter(
    (c) =>
      c.region === NY_METRO_REGION &&
      c.cityCode &&
      (servedIds.has(c.id) ||
        NY_METRO_SERVED_CODES.includes(
          c.cityCode as (typeof NY_METRO_SERVED_CODES)[number],
        )),
  ).map((c) => c.cityCode!);
  const unique = [...new Set(codes)];
  if (unique.length >= 2) return unionBoundsForCities(unique);
  return nyMetroBounds();
}
