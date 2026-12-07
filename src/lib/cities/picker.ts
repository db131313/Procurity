import type { CityCode } from "@/lib/db/types";

export const NY_METRO_REGION = "ny_metro" as const;

export type PickerRegion = typeof NY_METRO_REGION | "other";

export type PickerCity = {
  id: string;
  label: string;
  shortLabel: string;
  state: string;
  /** Maps to CityCode when we serve live permit data */
  cityCode: CityCode | null;
  served: boolean;
  /** Shown when served is false (or dynamic served fails the 25-row bar). */
  comingSoonReason?: string;
  /** Rough map center for teaser camera */
  center: [number, number];
  zoom: number;
  /** Metro grouping for the city picker */
  region?: PickerRegion;
  regionLabel?: string;
};

/**
 * Marketing city quick-pick. Served cities have live adapters;
 * others show the waitlist gate instead of a teaser map.
 */
export const PICKER_CITIES: PickerCity[] = [
  {
    id: "nyc",
    label: "New York City",
    shortLabel: "NYC",
    state: "NY",
    cityCode: "nyc",
    served: true,
    center: [-73.98, 40.75],
    zoom: 11,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "bergen",
    label: "Bergen County",
    shortLabel: "Bergen",
    state: "NJ",
    cityCode: "bergen",
    served: true,
    center: [-74.07, 40.89],
    zoom: 11,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "hudson",
    label: "Hudson County",
    shortLabel: "Hudson",
    state: "NJ",
    cityCode: "hudson",
    served: true,
    center: [-74.05, 40.73],
    zoom: 11.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "essex_nj",
    label: "Essex County",
    shortLabel: "Essex NJ",
    state: "NJ",
    cityCode: "essex_nj",
    served: true,
    center: [-74.21, 40.79],
    zoom: 11,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "passaic",
    label: "Passaic County",
    shortLabel: "Passaic",
    state: "NJ",
    cityCode: "passaic",
    served: true,
    center: [-74.17, 40.95],
    zoom: 11,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "union_nj",
    label: "Union County",
    shortLabel: "Union NJ",
    state: "NJ",
    cityCode: "union_nj",
    served: true,
    center: [-74.27, 40.66],
    zoom: 11,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "middlesex_nj",
    label: "Middlesex County",
    shortLabel: "Middlesex NJ",
    state: "NJ",
    cityCode: "middlesex_nj",
    served: true,
    center: [-74.41, 40.44],
    zoom: 10.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "morris",
    label: "Morris County",
    shortLabel: "Morris",
    state: "NJ",
    cityCode: "morris",
    served: true,
    center: [-74.48, 40.87],
    zoom: 10.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "monmouth",
    label: "Monmouth County",
    shortLabel: "Monmouth",
    state: "NJ",
    cityCode: "monmouth",
    served: true,
    center: [-74.17, 40.28],
    zoom: 10,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "somerset",
    label: "Somerset County",
    shortLabel: "Somerset",
    state: "NJ",
    cityCode: "somerset",
    served: true,
    center: [-74.62, 40.56],
    zoom: 10.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "westchester",
    label: "Westchester County",
    shortLabel: "Westchester",
    state: "NY",
    cityCode: "westchester",
    served: false,
    comingSoonReason:
      "Permit data is published by individual towns; showing NY SLA new-business signals after sync (≥10 commercial locations).",
    center: [-73.8, 41.1],
    zoom: 10.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "nassau",
    label: "Nassau County (Long Island)",
    shortLabel: "Nassau",
    state: "NY",
    cityCode: "nassau",
    served: false,
    comingSoonReason:
      "Permit data for Nassau County is published by individual towns; showing new-business signals only after sync (≥10 locations).",
    center: [-73.59, 40.73],
    zoom: 10.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "suffolk",
    label: "Suffolk County (Long Island)",
    shortLabel: "Suffolk",
    state: "NY",
    cityCode: "suffolk",
    served: false,
    comingSoonReason:
      "Permit data for Suffolk County is published by individual towns; showing new-business signals only after sync (≥10 locations).",
    center: [-73.2, 40.8],
    zoom: 9.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "rockland",
    label: "Rockland County",
    shortLabel: "Rockland",
    state: "NY",
    cityCode: "rockland",
    served: false,
    center: [-74.0, 41.15],
    zoom: 11,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "putnam",
    label: "Putnam County",
    shortLabel: "Putnam",
    state: "NY",
    cityCode: "putnam",
    served: false,
    center: [-73.75, 41.43],
    zoom: 11,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "orange_ny",
    label: "Orange County",
    shortLabel: "Orange NY",
    state: "NY",
    cityCode: "orange_ny",
    served: false,
    center: [-74.3, 41.4],
    zoom: 10,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "fairfield_ct",
    label: "Stamford (Fairfield County)",
    shortLabel: "Stamford",
    state: "CT",
    cityCode: "fairfield_ct",
    served: false,
    comingSoonReason:
      "Stamford building permits stay on the town portal; CT open liquor signals (gwv2-eswx) show after sync (≥10 commercial locations).",
    center: [-73.54, 41.05],
    zoom: 11,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "chicago",
    label: "Chicago",
    shortLabel: "Chicago",
    state: "IL",
    cityCode: "chicago",
    served: true,
    center: [-87.63, 41.88],
    zoom: 11,
  },
  {
    id: "los_angeles",
    label: "Los Angeles",
    shortLabel: "LA",
    state: "CA",
    cityCode: "los_angeles",
    served: true,
    center: [-118.24, 34.05],
    zoom: 10.5,
  },
  {
    id: "san_francisco",
    label: "San Francisco",
    shortLabel: "SF",
    state: "CA",
    cityCode: "san_francisco",
    served: true,
    center: [-122.42, 37.77],
    zoom: 12,
  },
  {
    id: "seattle",
    label: "Seattle",
    shortLabel: "Seattle",
    state: "WA",
    cityCode: "seattle",
    served: true,
    center: [-122.33, 47.61],
    zoom: 11.5,
  },
  {
    id: "boston",
    label: "Boston",
    shortLabel: "Boston",
    state: "MA",
    cityCode: "boston",
    served: true,
    center: [-71.06, 42.36],
    zoom: 12,
  },
  {
    id: "fort_worth",
    label: "Fort Worth",
    shortLabel: "Fort Worth",
    state: "TX",
    cityCode: "fort_worth",
    served: true,
    center: [-97.33, 32.75],
    zoom: 11,
  },
  {
    id: "miami_dade",
    label: "Miami-Dade",
    shortLabel: "Miami",
    state: "FL",
    cityCode: "miami_dade",
    served: true,
    center: [-80.27, 25.78],
    zoom: 10.5,
  },
  {
    id: "austin",
    label: "Austin",
    shortLabel: "Austin",
    state: "TX",
    cityCode: "austin",
    served: true,
    center: [-97.74, 30.27],
    zoom: 11,
  },
  {
    id: "philadelphia",
    label: "Philadelphia",
    shortLabel: "Philly",
    state: "PA",
    cityCode: "philadelphia",
    served: true,
    center: [-75.16, 39.95],
    zoom: 11.5,
  },
  {
    id: "vancouver",
    label: "Vancouver",
    shortLabel: "Vancouver",
    state: "BC",
    cityCode: "vancouver",
    served: true,
    center: [-123.12, 49.28],
    zoom: 11.5,
  },
  {
    id: "new_orleans",
    label: "New Orleans",
    shortLabel: "NOLA",
    state: "LA",
    cityCode: "new_orleans",
    served: true,
    center: [-90.07, 29.95],
    zoom: 11.5,
  },
  {
    id: "portland",
    label: "Portland",
    shortLabel: "Portland",
    state: "OR",
    cityCode: "portland",
    served: true,
    center: [-122.68, 45.52],
    zoom: 11.5,
  },
  {
    id: "houston",
    label: "Houston",
    shortLabel: "Houston",
    state: "TX",
    cityCode: null,
    served: false,
    center: [-95.37, 29.76],
    zoom: 11,
  },
  {
    id: "dallas",
    label: "Dallas",
    shortLabel: "Dallas",
    state: "TX",
    cityCode: null,
    served: false,
    center: [-96.8, 32.78],
    zoom: 11,
  },
  {
    id: "phoenix",
    label: "Phoenix",
    shortLabel: "Phoenix",
    state: "AZ",
    cityCode: null,
    served: false,
    center: [-112.07, 33.45],
    zoom: 11,
  },
  {
    id: "denver",
    label: "Denver",
    shortLabel: "Denver",
    state: "CO",
    cityCode: null,
    served: false,
    center: [-104.99, 39.74],
    zoom: 11,
  },
  {
    id: "san_diego",
    label: "San Diego",
    shortLabel: "San Diego",
    state: "CA",
    cityCode: null,
    served: false,
    center: [-117.16, 32.72],
    zoom: 11,
  },
  {
    id: "washington_dc",
    label: "Washington, DC",
    shortLabel: "DC",
    state: "DC",
    cityCode: null,
    served: false,
    center: [-77.04, 38.91],
    zoom: 11.5,
  },
  {
    id: "nashville",
    label: "Nashville",
    shortLabel: "Nashville",
    state: "TN",
    cityCode: null,
    served: false,
    center: [-86.78, 36.16],
    zoom: 11,
  },
];

export const DEFAULT_CITY_ID = "nyc";

/** Signal areas: static served=false until live counts clear the ≥10 bar. */
export const DYNAMIC_SERVED_CITY_CODES = new Set<CityCode>([
  "nassau",
  "suffolk",
  "westchester",
  "fairfield_ct",
]);

export function getPickerCity(id: string | null | undefined): PickerCity | null {
  if (!id) return null;
  const key = id.trim().toLowerCase().replace(/\s+/g, "_");
  return (
    PICKER_CITIES.find((c) => c.id === key || c.shortLabel.toLowerCase() === key) ??
    null
  );
}

export function resolveCityCode(
  id: string | null | undefined,
): CityCode | null {
  const city = getPickerCity(id);
  if (!city?.cityCode) return null;
  // Dynamic signal areas keep a cityCode even while "Coming soon".
  if (DYNAMIC_SERVED_CITY_CODES.has(city.cityCode)) return city.cityCode;
  return city.served ? city.cityCode : null;
}

/** Cookie / query key for the user's chosen city. */
export const CITY_COOKIE = "pc_city";
/** Max pins on the public home map (rough locations only). */
export const TEASER_PIN_LIMIT = 100;
