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
    center: [-73.79, 41.12],
    zoom: 10.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "nassau",
    label: "Nassau County",
    shortLabel: "Nassau",
    state: "NY",
    cityCode: "nassau",
    served: false,
    center: [-73.59, 40.73],
    zoom: 10.5,
    region: NY_METRO_REGION,
    regionLabel: "NY / NJ / CT metro",
  },
  {
    id: "suffolk",
    label: "Suffolk County",
    shortLabel: "Suffolk",
    state: "NY",
    cityCode: "suffolk",
    served: false,
    center: [-73.0, 40.85],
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
    label: "Fairfield County",
    shortLabel: "Fairfield CT",
    state: "CT",
    cityCode: "fairfield_ct",
    served: false,
    center: [-73.3, 41.2],
    zoom: 10,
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
];

export const DEFAULT_CITY_ID = "nyc";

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
  return city?.served ? city.cityCode : null;
}

/** Cookie / query key for the user's chosen city. */
export const CITY_COOKIE = "pc_city";
/** Max pins on the public home map (rough locations only). */
export const TEASER_PIN_LIMIT = 100;
