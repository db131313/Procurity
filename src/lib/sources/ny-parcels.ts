/**
 * NYS Tax Parcels (public FeatureServer) — commercial property-class filter.
 * PROP_CLASS 4xx commercial, 5xx recreation/entertainment, 6xx community,
 * 7xx industrial. 1xx/2xx residential are dropped.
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
  // 400–499 commercial; 500–599 recreation; 600–699 community services;
  // 700–799 industrial; 800–899 public services (keep parking/utilities lightly)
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

export async function lookupNyParcel(
  lat: number,
  lng: number,
  opts?: { skipNetwork?: boolean },
): Promise<ParcelHit | null> {
  const cache = await loadCache();
  const key = cacheKey(lat, lng);
  if (key in cache.entries) return cache.entries[key] ?? null;
  if (opts?.skipNetwork) return null;

  const { x, y } = toWebMercator(lng, lat);
  const url = new URL(`${LAYER}/query`);
  url.searchParams.set("geometry", `${x},${y}`);
  url.searchParams.set("geometryType", "esriGeometryPoint");
  url.searchParams.set("inSR", "3857");
  url.searchParams.set("spatialRel", "esriSpatialRelIntersects");
  url.searchParams.set("distance", "40");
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
      cache.entries[key] = null;
      return null;
    }
    const body = (await res.json()) as {
      features?: Array<{
        attributes?: {
          PROP_CLASS?: string;
          PARCEL_ADDR?: string;
          COUNTY_NAME?: string;
        };
      }>;
    };
    const features = body.features || [];
    if (!features.length) {
      cache.entries[key] = null;
      return null;
    }
    // Prefer a commercial parcel when multiple intersect the buffer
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
  } catch {
    cache.entries[key] = null;
    return null;
  }
}
