import type { PickerCity } from "./picker";

/** Rough geographic bounds for teaser pin validation (degrees). */
export type LatLngBounds = {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
};

const BOUNDS: Record<string, LatLngBounds> = {
  nyc: { minLat: 40.45, maxLat: 41.0, minLng: -74.35, maxLng: -73.65 },
  bergen: { minLat: 40.75, maxLat: 41.18, minLng: -74.35, maxLng: -73.82 },
  hudson: { minLat: 40.62, maxLat: 40.84, minLng: -74.22, maxLng: -73.95 },
  essex_nj: { minLat: 40.65, maxLat: 40.92, minLng: -74.4, maxLng: -74.05 },
  passaic: { minLat: 40.82, maxLat: 41.18, minLng: -74.45, maxLng: -74.0 },
  union_nj: { minLat: 40.52, maxLat: 40.78, minLng: -74.5, maxLng: -74.1 },
  middlesex_nj: { minLat: 40.2, maxLat: 40.65, minLng: -74.7, maxLng: -74.15 },
  morris: { minLat: 40.65, maxLat: 41.1, minLng: -74.85, maxLng: -74.2 },
  monmouth: { minLat: 40.0, maxLat: 40.55, minLng: -74.55, maxLng: -73.9 },
  somerset: { minLat: 40.35, maxLat: 40.8, minLng: -74.85, maxLng: -74.35 },
  westchester: { minLat: 40.88, maxLat: 41.35, minLng: -73.98, maxLng: -73.48 },
  nassau: { minLat: 40.55, maxLat: 40.93, minLng: -73.78, maxLng: -73.4 },
  suffolk: { minLat: 40.7, maxLat: 41.2, minLng: -73.5, maxLng: -71.85 },
  rockland: { minLat: 41.0, maxLat: 41.3, minLng: -74.2, maxLng: -73.85 },
  putnam: { minLat: 41.3, maxLat: 41.52, minLng: -73.95, maxLng: -73.55 },
  orange_ny: { minLat: 41.15, maxLat: 41.65, minLng: -74.75, maxLng: -73.95 },
  fairfield_ct: { minLat: 40.95, maxLat: 41.4, minLng: -73.7, maxLng: -73.05 },
  chicago: { minLat: 41.6, maxLat: 42.1, minLng: -88.0, maxLng: -87.4 },
  los_angeles: { minLat: 33.6, maxLat: 34.4, minLng: -118.7, maxLng: -117.9 },
  san_francisco: { minLat: 37.65, maxLat: 37.85, minLng: -122.55, maxLng: -122.3 },
  seattle: { minLat: 47.45, maxLat: 47.75, minLng: -122.45, maxLng: -122.15 },
  boston: { minLat: 42.2, maxLat: 42.45, minLng: -71.25, maxLng: -70.9 },
  fort_worth: { minLat: 32.55, maxLat: 33.05, minLng: -97.55, maxLng: -97.1 },
  miami_dade: { minLat: 25.3, maxLat: 26.0, minLng: -80.6, maxLng: -80.05 },
  austin: { minLat: 30.1, maxLat: 30.5, minLng: -97.95, maxLng: -97.55 },
  philadelphia: { minLat: 39.86, maxLat: 40.14, minLng: -75.28, maxLng: -74.95 },
  vancouver: { minLat: 49.2, maxLat: 49.35, minLng: -123.3, maxLng: -122.95 },
  new_orleans: { minLat: 29.87, maxLat: 30.1, minLng: -90.25, maxLng: -89.9 },
  portland: { minLat: 45.4, maxLat: 45.65, minLng: -122.85, maxLng: -122.45 },
  washington_dc: { minLat: 38.79, maxLat: 38.995, minLng: -77.12, maxLng: -76.91 },
  baltimore: { minLat: 39.2, maxLat: 39.38, minLng: -76.72, maxLng: -76.52 },
  durham: { minLat: 35.75, maxLat: 36.2, minLng: -79.2, maxLng: -78.7 },
  raleigh: { minLat: 35.7, maxLat: 35.95, minLng: -78.8, maxLng: -78.5 },
  charlotte: { minLat: 35.05, maxLat: 35.4, minLng: -81.05, maxLng: -80.65 },
  nashville: { minLat: 36.0, maxLat: 36.35, minLng: -87.05, maxLng: -86.55 },
  orlando: { minLat: 28.35, maxLat: 28.65, minLng: -81.55, maxLng: -81.2 },
  tampa: { minLat: 27.8, maxLat: 28.15, minLng: -82.65, maxLng: -82.25 },
  memphis: { minLat: 34.9, maxLat: 35.4, minLng: -90.25, maxLng: -89.65 },
  pittsburgh: { minLat: 40.35, maxLat: 40.55, minLng: -80.1, maxLng: -79.85 },
};

export function boundsForCity(city: PickerCity): LatLngBounds {
  if (BOUNDS[city.id]) return BOUNDS[city.id]!;
  const [lng, lat] = city.center;
  return {
    minLat: lat - 0.35,
    maxLat: lat + 0.35,
    minLng: lng - 0.45,
    maxLng: lng + 0.45,
  };
}

export function isValidTeaserCoord(
  lat: number | null | undefined,
  lng: number | null | undefined,
  city: PickerCity,
): boolean {
  if (lat == null || lng == null) return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  const b = boundsForCity(city);
  return (
    lat >= b.minLat &&
    lat <= b.maxLat &&
    lng >= b.minLng &&
    lng <= b.maxLng
  );
}
