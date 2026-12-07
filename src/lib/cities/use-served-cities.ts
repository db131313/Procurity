"use client";

/**
 * Client source of truth for which picker cities are live.
 * Fetches `/api/cities/status` once (module + sessionStorage, 5 min).
 * Browser refresh bypasses the cache and re-fetches with cache: "reload".
 */

import { useEffect, useMemo, useState } from "react";
import { PICKER_CITIES } from "./picker";
import { isReloadNavigation } from "@/lib/navigation/is-reload";

export type ServedCityStatus = {
  id: string;
  cityCode: string | null;
  served: boolean;
  count: number;
  reason: string | null;
  lastSyncAt?: string | null;
  lastError?: string | null;
};

const CACHE_KEY = "pc_served_cities_v1";
const TTL_MS = 5 * 60 * 1000;

type CacheBlob = { at: number; cities: ServedCityStatus[] };

let memoryCache: CacheBlob | null = null;
let inflight: Promise<ServedCityStatus[]> | null = null;

function staticServedIds(): Set<string> {
  return new Set(PICKER_CITIES.filter((c) => c.served).map((c) => c.id));
}

function readSession(): CacheBlob | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheBlob;
    if (!parsed?.at || !Array.isArray(parsed.cities)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSession(blob: CacheBlob) {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(blob));
  } catch {
    // ignore quota / private mode
  }
}

function isFresh(blob: CacheBlob | null): blob is CacheBlob {
  return Boolean(blob && Date.now() - blob.at < TTL_MS);
}

/** Test / Storybook helper — clear module + session cache. */
export function clearServedCitiesCache() {
  memoryCache = null;
  inflight = null;
  try {
    sessionStorage?.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}

async function fetchStatuses(opts?: {
  force?: boolean;
}): Promise<ServedCityStatus[]> {
  if (!opts?.force) {
    if (isFresh(memoryCache)) return memoryCache.cities;
    const session = readSession();
    if (isFresh(session)) {
      memoryCache = session;
      return session.cities;
    }
  }
  if (inflight) return inflight;

  inflight = (async () => {
    const qs = opts?.force ? `?_=${Date.now()}` : "";
    const res = await fetch(`/api/cities/status${qs}`, {
      headers: { Accept: "application/json" },
      cache: opts?.force ? "reload" : "default",
    });
    if (!res.ok) throw new Error(`cities/status ${res.status}`);
    const body = (await res.json()) as { cities?: ServedCityStatus[] };
    if (!Array.isArray(body.cities)) throw new Error("cities/status bad body");
    const blob: CacheBlob = { at: Date.now(), cities: body.cities };
    memoryCache = blob;
    writeSession(blob);
    return body.cities;
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}

export function useServedCities(): {
  cities: ServedCityStatus[];
  servedIds: Set<string>;
  reasonById: Map<string, string | null>;
  loading: boolean;
} {
  const fallbackIds = useMemo(() => staticServedIds(), []);
  const reload = typeof window !== "undefined" && isReloadNavigation();
  const [cities, setCities] = useState<ServedCityStatus[]>(() => {
    if (reload) return [];
    if (isFresh(memoryCache)) return memoryCache.cities;
    const session = readSession();
    if (isFresh(session)) {
      memoryCache = session;
      return session.cities;
    }
    return [];
  });
  const [loading, setLoading] = useState(() => cities.length === 0 || reload);

  useEffect(() => {
    let cancelled = false;
    const force = isReloadNavigation();
    if (force) {
      clearServedCitiesCache();
    } else if (isFresh(memoryCache) && memoryCache.cities.length) {
      return;
    }
    void fetchStatuses({ force })
      .then((list) => {
        if (cancelled) return;
        setCities(list);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setCities([]);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const servedIds = useMemo(() => {
    if (!cities.length) return fallbackIds;
    return new Set(cities.filter((c) => c.served).map((c) => c.id));
  }, [cities, fallbackIds]);

  const reasonById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const c of cities) map.set(c.id, c.reason);
    for (const c of PICKER_CITIES) {
      if (!map.has(c.id) && c.comingSoonReason) {
        if (!map.has(c.id)) map.set(c.id, c.comingSoonReason);
      }
    }
    return map;
  }, [cities]);

  return { cities, servedIds, reasonById, loading };
}
