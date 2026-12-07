/**
 * Free US Census Geocoder (public domain) with an address-keyed cache.
 * Unmatched addresses are dropped — never invent coordinates.
 */

import { promises as fs } from "node:fs";
import path from "node:path";

export type GeocodeInput = {
  street: string;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
};

export type GeocodeHit = {
  lat: number;
  lng: number;
  matchedAddress: string;
};

type CacheFile = {
  updatedAt: string;
  entries: Record<string, GeocodeHit | null>;
};

const CACHE_PATH = path.join(process.cwd(), "data", "census-geocode-cache.json");

function normalizeKey(input: GeocodeInput): string {
  const street = String(input.street || "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const city = String(input.city || "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
  const state = String(input.state || "")
    .toUpperCase()
    .trim();
  const zip = String(input.zip || "")
    .replace(/\D/g, "")
    .slice(0, 5);
  return `${street}|${city}|${state}|${zip}`;
}

let mem: CacheFile | null = null;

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

async function saveCache(): Promise<void> {
  if (!mem) return;
  mem.updatedAt = new Date().toISOString();
  await fs.mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await fs.writeFile(CACHE_PATH, JSON.stringify(mem), "utf8");
}

export async function getCachedGeocode(
  input: GeocodeInput,
): Promise<GeocodeHit | null | undefined> {
  const cache = await loadCache();
  const key = normalizeKey(input);
  if (!(key in cache.entries)) return undefined;
  return cache.entries[key] ?? null;
}

export async function setCachedGeocode(
  input: GeocodeInput,
  hit: GeocodeHit | null,
): Promise<void> {
  const cache = await loadCache();
  cache.entries[normalizeKey(input)] = hit;
}

/** Geocode one address; uses cache. Returns null when unmatched. */
export async function geocodeAddress(
  input: GeocodeInput,
  opts?: { skipNetwork?: boolean },
): Promise<GeocodeHit | null> {
  const cached = await getCachedGeocode(input);
  if (cached !== undefined) return cached;
  if (opts?.skipNetwork) return null;

  const street = String(input.street || "").trim();
  if (!street) {
    await setCachedGeocode(input, null);
    return null;
  }

  const url = new URL(
    "https://geocoding.geo.census.gov/geocoder/locations/address",
  );
  url.searchParams.set("street", street);
  if (input.city) url.searchParams.set("city", String(input.city));
  if (input.state) url.searchParams.set("state", String(input.state));
  if (input.zip) url.searchParams.set("zip", String(input.zip).slice(0, 5));
  url.searchParams.set("benchmark", "Public_AR_Current");
  url.searchParams.set("format", "json");

  try {
    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      await setCachedGeocode(input, null);
      return null;
    }
    const body = (await res.json()) as {
      result?: {
        addressMatches?: Array<{
          matchedAddress?: string;
          coordinates?: { x?: number; y?: number };
        }>;
      };
    };
    const match = body.result?.addressMatches?.[0];
    const lng = Number(match?.coordinates?.x);
    const lat = Number(match?.coordinates?.y);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !match) {
      await setCachedGeocode(input, null);
      return null;
    }
    const hit: GeocodeHit = {
      lat,
      lng,
      matchedAddress: match.matchedAddress || street,
    };
    await setCachedGeocode(input, hit);
    return hit;
  } catch {
    await setCachedGeocode(input, null);
    return null;
  }
}

/** Flush cache to disk (call after a batch). */
export async function flushGeocodeCache(): Promise<void> {
  await saveCache();
}

export function normalizeAddressKey(input: GeocodeInput): string {
  return normalizeKey(input);
}
