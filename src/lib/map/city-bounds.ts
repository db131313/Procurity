/**
 * Approximate metro bounds for first pin fetch / fitBounds.
 * NYC spans all five boroughs — must be wider than a Brooklyn street-level crop.
 */

export type LonLatBounds = {
  west: number;
  south: number;
  east: number;
  north: number;
};

/** Rough city extents used when the map hasn't measured bounds yet. */
export const CITY_BOUNDS: Record<string, LonLatBounds> = {
  nyc: { west: -74.28, south: 40.48, east: -73.68, north: 40.95 },
  /** Shared NY / NJ / CT metro envelope (picker region shares one map view). */
  ny_metro: { west: -74.55, south: 40.45, east: -72.7, north: 41.55 },
  /** County boxes padded so parcel centroids near edges are not dropped. */
  bergen: { west: -74.35, south: 40.75, east: -73.82, north: 41.18 },
  hudson: { west: -74.22, south: 40.62, east: -73.95, north: 40.84 },
  essex_nj: { west: -74.4, south: 40.65, east: -74.05, north: 40.92 },
  passaic: { west: -74.45, south: 40.82, east: -74.0, north: 41.18 },
  union_nj: { west: -74.5, south: 40.52, east: -74.1, north: 40.78 },
  middlesex_nj: { west: -74.7, south: 40.2, east: -74.15, north: 40.65 },
  morris: { west: -74.85, south: 40.65, east: -74.2, north: 41.1 },
  monmouth: { west: -74.55, south: 40.0, east: -73.9, north: 40.55 },
  somerset: { west: -74.85, south: 40.35, east: -74.35, north: 40.8 },
  westchester: { west: -73.98, south: 40.88, east: -73.48, north: 41.35 },
  nassau: { west: -73.78, south: 40.55, east: -73.4, north: 40.93 },
  suffolk: { west: -73.5, south: 40.7, east: -71.85, north: 41.2 },
  rockland: { west: -74.2, south: 41.0, east: -73.85, north: 41.3 },
  putnam: { west: -73.95, south: 41.3, east: -73.55, north: 41.52 },
  orange_ny: { west: -74.75, south: 41.15, east: -73.95, north: 41.65 },
  fairfield_ct: { west: -73.7, south: 40.95, east: -73.05, north: 41.4 },
  chicago: { west: -87.95, south: 41.64, east: -87.5, north: 42.05 },
  los_angeles: { west: -118.7, south: 33.7, east: -117.9, north: 34.35 },
  san_francisco: { west: -122.52, south: 37.7, east: -122.35, north: 37.84 },
  boston: { west: -71.2, south: 42.23, east: -70.92, north: 42.42 },
  seattle: { west: -122.45, south: 47.48, east: -122.22, north: 47.74 },
  fort_worth: { west: -97.55, south: 32.6, east: -97.15, north: 32.95 },
  miami_dade: { west: -80.55, south: 25.4, east: -80.1, north: 25.98 },
  austin: { west: -97.95, south: 30.1, east: -97.55, north: 30.5 },
  philadelphia: { west: -75.28, south: 39.86, east: -74.95, north: 40.14 },
  vancouver: { west: -123.3, south: 49.2, east: -122.95, north: 49.35 },
  new_orleans: { west: -90.25, south: 29.87, east: -89.9, north: 30.1 },
  portland: { west: -122.85, south: 45.4, east: -122.45, north: 45.65 },
  washington_dc: { west: -77.12, south: 38.79, east: -76.91, north: 38.995 },
  baltimore: { west: -76.72, south: 39.2, east: -76.52, north: 39.38 },
  durham: { west: -79.2, south: 35.75, east: -78.7, north: 36.2 },
  raleigh: { west: -78.8, south: 35.7, east: -78.5, north: 35.95 },
  charlotte: { west: -81.05, south: 35.05, east: -80.65, north: 35.4 },
  nashville: { west: -87.05, south: 36.0, east: -86.55, north: 36.35 },
  orlando: { west: -81.55, south: 28.35, east: -81.2, north: 28.65 },
  tampa: { west: -82.65, south: 27.8, east: -82.25, north: 28.15 },
  memphis: { west: -90.25, south: 34.9, east: -89.65, north: 35.4 },
  pittsburgh: { west: -80.1, south: 40.35, east: -79.85, north: 40.55 },
};

/** Estimate a viewport bbox around a center/zoom (WebMercator-ish degrees). */
export function approxBoundsFromCamera(
  center: [number, number],
  zoom: number,
): LonLatBounds {
  const [lng, lat] = center;
  // Rough degrees visible at given zoom for ~1000px width
  const lngSpan = 360 / Math.pow(2, zoom);
  const latSpan = lngSpan * 0.75;
  return {
    west: lng - lngSpan / 2,
    south: lat - latSpan / 2,
    east: lng + lngSpan / 2,
    north: lat + latSpan / 2,
  };
}

export function boundsForCity(city?: string | null): LonLatBounds {
  if (city && CITY_BOUNDS[city]) return CITY_BOUNDS[city];
  return CITY_BOUNDS.nyc;
}

/** Union of one or more city boxes (for multi-area camera fit). */
export function unionBoundsForCities(cities: string[]): LonLatBounds {
  if (!cities.length) return CITY_BOUNDS.nyc;
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const city of cities) {
    const b = boundsForCity(city);
    west = Math.min(west, b.west);
    south = Math.min(south, b.south);
    east = Math.max(east, b.east);
    north = Math.max(north, b.north);
  }
  return { west, south, east, north };
}

function boxesIntersect(a: LonLatBounds, b: LonLatBounds): boolean {
  return !(
    a.east < b.west ||
    a.west > b.east ||
    a.north < b.south ||
    a.south > b.north
  );
}

/** Covered metros whose bounds overlap the given viewport (for progressive multi-city pin loads). */
export function citiesIntersectingBounds(viewport: LonLatBounds): string[] {
  return Object.entries(CITY_BOUNDS)
    .filter(([, b]) => boxesIntersect(viewport, b))
    .map(([id]) => id);
}
