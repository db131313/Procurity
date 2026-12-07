/**
 * NYS Tax Parcels (public FeatureServer) — commercial property-class filter.
 * PROP_CLASS 4xx–8xx kept. Point-in-polygon with 30 m distance fallback.
 *
 * Note: Nassau County is currently absent from this public extract (count=0).
 */

import { promises as fs } from "node:fs";
import path from "node:path";

const LAYER =
  "https://services6.arcgis.com/EbVsqZ18sv1kVJ3k/arcgis/rest/services/NYS_Tax_Parcels_Public/FeatureServer/1";

export type ParcelHit = {
  propClass: string;
  county: string | null;
  address: string | null;
  commercial: boolean;
};

type CacheFile = {
  updatedAt: string;
  entries: Record<string, ParcelHit | null>;
};

const CACHE_PATH = path.join(process.cwd(), "data", "ny-parcel-cache.json");

let mem: CacheFile | null = null;
let serviceHealthy: boolean | null = null;

function cacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

function toWebMercator(lng: number, lat: number): { x: number; y: number } {
  const x = (lng * 20037508.34) / 180;
  let y =
    Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / (Math.PI / 180);
  y = (y * 20037508.34) / 180;
  return { x, y };
}

/** NYS property class → keep commercial / industrial / institutional. */
export function isCommercialPropClass(propClass: string | null | undefined): boolean {
  const c = String(propClass || "").trim();
  if (!c) return false;
  const n = Number.parseInt(c, 10);
  if (!Number.isFinite(n)) return false;
  return n >= 400 && n < 900;
}

async function loadCache(): Promise<CacheFile> {
  if (mem) return mem;
  try {
    const raw = await fs.readFile(CACHE_PATH, "utf8");
    mem = JSON.parse(raw) as CacheFile;
    if (!mem.entries) mem.entries = {};
    return mem;
  } catch {
    mem = { updatedAt: new Date().toISOString(), entries: {} };
    return mem;
  }
}

export async function flushParcelCache(): Promise<void> {
  if (!mem) return;
  mem.updatedAt = new Date().toISOString();
  await fs.mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await fs.writeFile(CACHE_PATH, JSON.stringify(mem), "utf8");
}

/** Probe the public parcel layer; throws if unreachable. */
export async function assertNyParcelService(): Promise<void> {
  if (serviceHealthy === true) return;
  const url = `${LAYER}/query?where=1%3D1&returnCountOnly=true&f=json`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    throw new Error(
      `NYS tax parcel service HTTP ${res.status} — refusing to drop all Suffolk/Westchester points silently`,
    );
  }
  const body = (await res.json()) as { count?: number; error?: unknown };
  if (body.error || typeof body.count !== "number") {
    throw new Error(
      `NYS tax parcel service unhealthy: ${JSON.stringify(body).slice(0, 200)}`,
    );
  }
  serviceHealthy = true;
}

export async function lookupNyParcel(
  lat: number,
  lng: number,
  opts?: { skipNetwork?: boolean; distanceMeters?: number },
): Promise<ParcelHit | null> {
  const cache = await loadCache();
  const key = cacheKey(lat, lng);
  if (key in cache.entries) return cache.entries[key] ?? null;
  if (opts?.skipNetwork) return null;

  const distance = opts?.distanceMeters ?? 30;
  const { x, y } = toWebMercator(lng, lat);
  const url = new URL(`${LAYER}/query`);
  url.searchParams.set("geometry", `${x},${y}`);
  url.searchParams.set("geometryType", "esriGeometryPoint");
  url.searchParams.set("inSR", "3857");
  url.searchParams.set("spatialRel", "esriSpatialRelIntersects");
  url.searchParams.set("distance", String(distance));
  url.searchParams.set("units", "esriSRUnit_Meter");
  url.searchParams.set(
    "outFields",
    "PROP_CLASS,USED_AS_DESC,PARCEL_ADDR,COUNTY_NAME",
  );
  url.searchParams.set("returnGeometry", "false");
  url.searchParams.set("resultRecordCount", "5");
  url.searchParams.set("f", "json");

  try {
    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`NYS parcel query HTTP ${res.status}`);
    }
    const body = (await res.json()) as {
      error?: unknown;
      features?: Array<{
        attributes?: {
          PROP_CLASS?: string;
          PARCEL_ADDR?: string;
          COUNTY_NAME?: string;
        };
      }>;
    };
    if (body.error) {
      throw new Error(`NYS parcel query error: ${JSON.stringify(body.error)}`);
    }
    const features = body.features || [];
    if (!features.length) {
      cache.entries[key] = null;
      return null;
    }
    const ranked = [...features].sort((a, b) => {
      const ac = isCommercialPropClass(a.attributes?.PROP_CLASS) ? 0 : 1;
      const bc = isCommercialPropClass(b.attributes?.PROP_CLASS) ? 0 : 1;
      return ac - bc;
    });
    const attrs = ranked[0]?.attributes;
    const propClass = String(attrs?.PROP_CLASS || "");
    const hit: ParcelHit = {
      propClass,
      county: attrs?.COUNTY_NAME ?? null,
      address: attrs?.PARCEL_ADDR ?? null,
      commercial: isCommercialPropClass(propClass),
    };
    cache.entries[key] = hit;
    return hit;
  } catch (err) {
    serviceHealthy = false;
    throw err;
  }
}
