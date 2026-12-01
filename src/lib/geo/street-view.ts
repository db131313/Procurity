/**
 * Street imagery: Google Street View Static (primary) + Mapillary (fallback).
 * Keys stay server-only. When neither has coverage, callers show a clean empty state.
 */

export type StreetViewProvider = "google" | "mapillary";

/** Reject Google panos farther than this from the project (metres). */
export const GOOGLE_PANO_MAX_DISTANCE_M = 40;

export type StreetViewMeta = {
  available: boolean;
  /** Capture date label seed, e.g. "2023-05" */
  date: string | null;
  status: string;
  provider?: StreetViewProvider | null;
  /** Mapillary image id when provider is mapillary */
  imageId?: string | null;
  /** Google pano id when available (optional) */
  panoId?: string | null;
  /** Google pano camera lat (from metadata location) */
  panoLat?: number | null;
  /** Google pano camera lng (from metadata location) */
  panoLng?: number | null;
  /** Distance from pano (or Mapillary camera) to project, metres */
  distanceM?: number | null;
};

function mapillaryToken(): string | null {
  const key =
    process.env.MAPILLARY_ACCESS_TOKEN?.trim() ||
    process.env.MAPILLARY_TOKEN?.trim();
  return key || null;
}

function googleMapsApiKey(): string | null {
  const key =
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.GOOGLE_STREET_VIEW_API_KEY?.trim();
  return key || null;
}

export function isGoogleStreetViewConfigured(): boolean {
  return Boolean(googleMapsApiKey());
}

export function isMapillaryConfigured(): boolean {
  return Boolean(mapillaryToken());
}

/** True if either Google or Mapillary can serve imagery. */
export function isStreetViewConfigured(): boolean {
  return isGoogleStreetViewConfigured() || isMapillaryConfigured();
}

/** Format "2023-05" → "May 2023" */
export function formatStreetViewDate(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const m = /^(\d{4})(?:-(\d{2}))?/.exec(raw.trim());
  if (!m) return raw;
  const year = m[1]!;
  const month = m[2] ? Number(m[2]) : null;
  if (!month || month < 1 || month > 12) return year;
  const label = new Date(Date.UTC(Number(year), month - 1, 1)).toLocaleString(
    "en-US",
    { month: "long", timeZone: "UTC" },
  );
  return `${label} ${year}`;
}

function dateKeyFromMs(ms: number | null | undefined): string | null {
  if (ms == null || !Number.isFinite(ms)) return null;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

type MapillaryImage = {
  id: string;
  captured_at?: number;
  thumb_1024_url?: string;
  thumb_2048_url?: string;
  compass_angle?: number;
  geometry?: { type: string; coordinates: [number, number] };
};

export function haversineM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * True when a Google pano is close enough to face the building.
 * Missing pano coords are rejected (cannot verify street).
 */
export function isGooglePanoAcceptable(
  project: { lat: number; lng: number },
  pano: { lat: number | null | undefined; lng: number | null | undefined },
  maxDistanceM: number = GOOGLE_PANO_MAX_DISTANCE_M,
): { ok: boolean; distanceM: number | null } {
  if (
    pano.lat == null ||
    pano.lng == null ||
    !Number.isFinite(pano.lat) ||
    !Number.isFinite(pano.lng)
  ) {
    return { ok: false, distanceM: null };
  }
  const distanceM = haversineM(project.lat, project.lng, pano.lat, pano.lng);
  return { ok: distanceM <= maxDistanceM, distanceM };
}

/** Clamp heading into [0, 360). */
export function clampHeading(heading: number): number {
  if (!Number.isFinite(heading)) return 0;
  const h = heading % 360;
  return h < 0 ? h + 360 : h;
}

/**
 * Initial great-circle bearing from → to, degrees in [0, 360).
 */
export function bearingDegrees(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const φ1 = toRad(from.lat);
  const φ2 = toRad(to.lat);
  const Δλ = toRad(to.lng - from.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

async function mapillaryGet(
  path: string,
  params: Record<string, string>,
): Promise<Response | null> {
  const token = mapillaryToken();
  if (!token) return null;
  const url = new URL(`https://graph.mapillary.com${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", token);
  try {
    return await fetch(url.toString(), {
      next: { revalidate: 3600 },
      headers: { Accept: "application/json" },
    });
  } catch {
    return null;
  }
}

/**
 * Bbox search (~±90 m): pick closest image, preferring cameras within 40 m.
 */
async function searchBboxClosest(
  lat: number,
  lng: number,
): Promise<MapillaryImage | null> {
  const d = 0.00085; // ~95 m
  const bbox = `${lng - d},${lat - d},${lng + d},${lat + d}`;
  const res = await mapillaryGet("/images", {
    fields:
      "id,captured_at,thumb_1024_url,thumb_2048_url,geometry,compass_angle",
    bbox,
    limit: "20",
  });
  if (!res?.ok) return null;
  const body = (await res.json()) as { data?: MapillaryImage[] };
  const list = body.data ?? [];
  if (!list.length) return null;

  type Ranked = { img: MapillaryImage; dist: number };
  const ranked: Ranked[] = [];
  for (const img of list) {
    const coords = img.geometry?.coordinates;
    if (!coords) continue;
    ranked.push({
      img,
      dist: haversineM(lat, lng, coords[1], coords[0]),
    });
  }
  if (!ranked.length) return list[0] ?? null;

  const near = ranked.filter((r) => r.dist <= 40);
  const pool = near.length ? near : ranked;
  pool.sort((a, b) => a.dist - b.dist);
  return pool[0]!.img;
}

export async function findNearbyMapillaryImage(
  lat: number,
  lng: number,
): Promise<MapillaryImage | null> {
  if (!mapillaryToken()) return null;
  return searchBboxClosest(lat, lng);
}

type GoogleMetaResponse = {
  status?: string;
  date?: string;
  pano_id?: string;
  copyright?: string;
  location?: { lat: number; lng: number };
};

async function fetchGoogleMetaAtLocation(
  location: string,
  project: { lat: number; lng: number },
  radiusM: number = GOOGLE_PANO_MAX_DISTANCE_M,
): Promise<StreetViewMeta> {
  const key = googleMapsApiKey();
  if (!key) {
    return {
      available: false,
      date: null,
      status: "NO_KEY",
      provider: null,
    };
  }
  try {
    const url = new URL(
      "https://maps.googleapis.com/maps/api/streetview/metadata",
    );
    url.searchParams.set("location", location);
    url.searchParams.set("radius", String(radiusM));
    url.searchParams.set("source", "outdoor");
    url.searchParams.set("key", key);
    const res = await fetch(url.toString(), {
      next: { revalidate: 3600 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return {
        available: false,
        date: null,
        status: "ERROR",
        provider: "google",
      };
    }
    const body = (await res.json()) as GoogleMetaResponse;
    if (body.status !== "OK") {
      return {
        available: false,
        date: null,
        status: body.status || "NO_IMAGERY",
        provider: "google",
      };
    }
    const panoLat =
      body.location && Number.isFinite(body.location.lat)
        ? body.location.lat
        : null;
    const panoLng =
      body.location && Number.isFinite(body.location.lng)
        ? body.location.lng
        : null;
    // When we queried by address / snapped frontage, accept the pano if it
    // exists — distance is measured to the original project for debug.
    const check = isGooglePanoAcceptable(
      project,
      { lat: panoLat, lng: panoLng },
      // Slightly looser when location was an address string (frontage snap).
      location.includes(",") && /[a-zA-Z]/.test(location)
        ? Math.max(radiusM, 75)
        : radiusM,
    );
    if (!check.ok) {
      return {
        available: false,
        date: body.date || null,
        status: "PANO_TOO_FAR",
        provider: "google",
        panoId: body.pano_id || null,
        panoLat,
        panoLng,
        distanceM: check.distanceM,
      };
    }
    return {
      available: true,
      date: body.date || null,
      status: "OK",
      provider: "google",
      panoId: body.pano_id || null,
      panoLat,
      panoLng,
      distanceM: check.distanceM,
    };
  } catch {
    return {
      available: false,
      date: null,
      status: "ERROR",
      provider: "google",
    };
  }
}

/**
 * Free Google Street View metadata check (no image bill until Static fetch).
 * https://developers.google.com/maps/documentation/streetview/metadata
 */
export async function fetchGoogleStreetViewMeta(
  lat: number,
  lng: number,
): Promise<StreetViewMeta> {
  return fetchGoogleMetaAtLocation(`${lat},${lng}`, { lat, lng });
}

/**
 * NJ parcel centroids can sit deep inside a lot. When the nearest pano is
 * >40 m away, retry with the address (Google geocodes to street frontage)
 * and with a point nudged toward the rejected pano.
 */
export async function fetchGoogleStreetViewMetaWithFrontage(opts: {
  lat: number;
  lng: number;
  address?: string | null;
  town?: string | null;
  state?: string | null;
}): Promise<StreetViewMeta> {
  const { lat, lng } = opts;
  const primary = await fetchGoogleStreetViewMeta(lat, lng);
  if (primary.available) return primary;

  if (primary.status === "PANO_TOO_FAR" && primary.panoLat != null && primary.panoLng != null) {
    // Move 70% of the way from centroid → rejected pano (toward the road).
    const snapLat = lat + (primary.panoLat - lat) * 0.7;
    const snapLng = lng + (primary.panoLng - lng) * 0.7;
    const snapped = await fetchGoogleMetaAtLocation(
      `${snapLat},${snapLng}`,
      { lat, lng },
      60,
    );
    if (snapped.available) return snapped;
  }

  const address = (opts.address || "").trim();
  if (address) {
    const town = (opts.town || "").trim();
    const state = (opts.state || "NJ").trim();
    const loc = [address, town, state].filter(Boolean).join(", ");
    const byAddress = await fetchGoogleMetaAtLocation(loc, { lat, lng }, 75);
    if (byAddress.available) return byAddress;
  }

  return primary;
}

export async function fetchMapillaryStreetViewMeta(
  lat: number,
  lng: number,
): Promise<StreetViewMeta> {
  if (!mapillaryToken()) {
    return {
      available: false,
      date: null,
      status: "NO_KEY",
      provider: null,
      imageId: null,
    };
  }
  try {
    const img = await findNearbyMapillaryImage(lat, lng);
    if (!img?.id) {
      return {
        available: false,
        date: null,
        status: "NO_IMAGERY",
        provider: "mapillary",
        imageId: null,
      };
    }
    const coords = img.geometry?.coordinates;
    const distanceM =
      coords && Number.isFinite(coords[0]) && Number.isFinite(coords[1])
        ? haversineM(lat, lng, coords[1], coords[0])
        : null;
    return {
      available: true,
      date: dateKeyFromMs(img.captured_at),
      status: "OK",
      provider: "mapillary",
      imageId: img.id,
      distanceM,
    };
  } catch {
    return {
      available: false,
      date: null,
      status: "ERROR",
      provider: "mapillary",
      imageId: null,
    };
  }
}

export type StreetViewLookupOpts = {
  /** When set (e.g. NJ parcel centroids), retry via street frontage / address. */
  address?: string | null;
  town?: string | null;
  state?: string | null;
  useFrontageRetry?: boolean;
};

/**
 * Preferred chain: Google first, Mapillary if Google has no coverage / no key.
 * Optional frontage retry for parcel-centroid projects (NJ).
 */
export async function fetchStreetViewMeta(
  lat: number,
  lng: number,
  opts?: StreetViewLookupOpts,
): Promise<StreetViewMeta> {
  let googleResult: StreetViewMeta | null = null;
  if (isGoogleStreetViewConfigured()) {
    googleResult =
      opts?.useFrontageRetry
        ? await fetchGoogleStreetViewMetaWithFrontage({
            lat,
            lng,
            address: opts.address,
            town: opts.town,
            state: opts.state,
          })
        : await fetchGoogleStreetViewMeta(lat, lng);
    if (googleResult.available) return googleResult;
  }
  if (isMapillaryConfigured()) {
    return fetchMapillaryStreetViewMeta(lat, lng);
  }
  if (googleResult) {
    // Google configured but no imagery (and no Mapillary) — preserve status.
    return googleResult;
  }
  return {
    available: false,
    date: null,
    status: "NO_KEY",
    provider: null,
  };
}

/** Resolve a thumbnail URL for a known Mapillary image id (server-side). */
export async function mapillaryThumbUrl(
  imageId: string,
): Promise<string | null> {
  if (!mapillaryToken() || !imageId) return null;
  const res = await mapillaryGet(`/${encodeURIComponent(imageId)}`, {
    fields: "id,thumb_1024_url,thumb_2048_url",
  });
  if (!res?.ok) return null;
  const body = (await res.json()) as MapillaryImage;
  return body.thumb_2048_url || body.thumb_1024_url || null;
}

export function mapillaryAppUrl(imageId: string): string {
  return `https://www.mapillary.com/app/?pKey=${encodeURIComponent(imageId)}`;
}

/** Google “Report a problem” / Street View deep link (required attribution UI). */
export function googleStreetViewReportUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${encodeURIComponent(`${lat},${lng}`)}`;
}

/**
 * Upstream Google Static Street View URL (server-side only — includes API key).
 * Prefer proxying via /api/streetview/image so the key never reaches the browser.
 */
export function googleStreetViewStaticUrl(
  lat: number,
  lng: number,
  opts?: {
    width?: number;
    height?: number;
    panoId?: string | null;
    heading?: number | null;
  },
): string | null {
  const key = googleMapsApiKey();
  if (!key) return null;
  const w = Math.min(Math.max(opts?.width ?? 640, 100), 640);
  const h = Math.min(Math.max(opts?.height ?? 400, 100), 640);
  const url = new URL("https://maps.googleapis.com/maps/api/streetview");
  url.searchParams.set("size", `${w}x${h}`);
  url.searchParams.set("fov", "70");
  url.searchParams.set("pitch", "0");
  url.searchParams.set("source", "outdoor");
  url.searchParams.set("return_error_code", "true");
  if (opts?.panoId) {
    url.searchParams.set("pano", opts.panoId);
  } else {
    url.searchParams.set("location", `${lat},${lng}`);
  }
  if (opts?.heading != null && Number.isFinite(opts.heading)) {
    url.searchParams.set("heading", String(clampHeading(opts.heading)));
  }
  url.searchParams.set("key", key);
  return url.toString();
}
