/**
 * Server-side map data freshness for admin / Actions / scripts.
 * Do not call from public request handlers or `after()` on Netlify —
 * sync work belongs to GitHub Actions (`sync-cities.yml`).
 */

import { PICKER_CITIES } from "@/lib/cities/picker";
import { syncDobData } from "@/lib/dob/sync";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { getSyncMeta, listProjects } from "@/lib/db/store";
import type { CityCode } from "@/lib/db/types";
import { getDataSource } from "@/lib/sources";
import type { DataSource } from "@/lib/sources/types";
import { recordCitySync } from "./sync-status";

export const MAP_DATA_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const AUTO_SYNC_DAYS = 21;
/** Served cities with fewer rows than this are treated as missing. */
export const MIN_CITY_ROWS = 5;
/** Soft budget for admin/script syncs (Netlify sync functions max ~26s). */
const SYNC_BUDGET_MS = 20_000;
const METRO_BATCH = 3;

const NJ_CITIES = new Set<CityCode>([
  "bergen",
  "hudson",
  "essex_nj",
  "passaic",
  "union_nj",
  "middlesex_nj",
  "morris",
  "monmouth",
  "somerset",
]);

/** Every picker city that is served with a live cityCode (static baseline). */
export function servedCityCodes(): CityCode[] {
  return PICKER_CITIES.filter((c) => c.served && c.cityCode).map(
    (c) => c.cityCode as CityCode,
  );
}

/** Include signal areas that already have rows so they stay fresh. */
async function activeCityCodes(): Promise<CityCode[]> {
  const { DYNAMIC_SERVED_CITIES, MIN_SERVED_LOCATIONS } = await import(
    "@/lib/cities/live-served"
  );
  const base = servedCityCodes();
  const { byCity } = await cityCounts();
  const dynamic: CityCode[] = [];
  for (const code of DYNAMIC_SERVED_CITIES) {
    if ((byCity.get(code) ?? 0) >= MIN_SERVED_LOCATIONS) dynamic.push(code);
  }
  return [...new Set([...base, ...dynamic])];
}

function sourceForCity(city: CityCode): DataSource | null {
  if (city === "nyc") return null;
  return getDataSource(city as never) ?? null;
}

export type EnsureFreshResult = {
  synced: boolean;
  reason: "fresh" | "empty" | "stale" | "missing_cities" | "error";
  projectCount: number;
  lastSyncAt: string | null;
  error?: string;
  syncedCities?: string[];
};

function isStale(lastSyncAt: string | null): boolean {
  if (!lastSyncAt) return true;
  const t = new Date(lastSyncAt).getTime();
  if (!Number.isFinite(t)) return true;
  return Date.now() - t > MAP_DATA_MAX_AGE_MS;
}

async function cityCounts(): Promise<{
  total: number;
  byCity: Map<string, number>;
}> {
  try {
    if (isDatabaseConfigured()) {
      const { getPrisma } = await import("@/lib/db/prisma");
      const prisma = getPrisma();
      const { commercialWhere } = await import("@/lib/data/commercial-where");
      const [projectCount, cityGroups] = await Promise.all([
        prisma.project.count({ where: commercialWhere() }),
        prisma.project.groupBy({
          by: ["city"],
          where: commercialWhere(),
          _count: { _all: true },
        }),
      ]);
      const byCity = new Map<string, number>();
      for (const g of cityGroups) {
        byCity.set(g.city, g._count._all);
      }
      return { total: projectCount, byCity };
    }
    const existing = await listProjects();
    const byCity = new Map<string, number>();
    for (const p of existing) {
      byCity.set(p.city, (byCity.get(p.city) ?? 0) + 1);
    }
    return { total: existing.length, byCity };
  } catch {
    return { total: 0, byCity: new Map() };
  }
}

/** Fast metadata peek — does not sync. Safe when DB is unreachable. */
export async function peekMapFreshness(): Promise<{
  empty: boolean;
  stale: boolean;
  missing: CityCode[];
  projectCount: number;
  lastSyncAt: string | null;
  counts: Record<string, number>;
  reachable: boolean;
}> {
  let lastSyncAt: string | null = null;
  let reachable = true;
  try {
    const meta = await getSyncMeta();
    lastSyncAt = meta.lastSyncAt;
  } catch {
    reachable = false;
  }
  const { total, byCity } = await cityCounts();
  if (isDatabaseConfigured() && total === 0 && !lastSyncAt) {
    // Configured but empty + no meta usually means unreachable or never synced.
    // Keep reachable=false only when getSyncMeta failed.
  }
  const stale = isStale(lastSyncAt);
  let active: CityCode[] = [];
  try {
    active = await activeCityCodes();
  } catch {
    active = servedCityCodes();
  }
  const missing = active.filter(
    (c) => (byCity.get(c) ?? 0) < MIN_CITY_ROWS,
  );
  const counts: Record<string, number> = {};
  for (const c of active) counts[c] = byCity.get(c) ?? 0;
  return {
    empty: total === 0,
    stale,
    missing,
    projectCount: total,
    lastSyncAt,
    counts,
    reachable,
  };
}

async function syncOneCity(city: CityCode): Promise<{
  ok: boolean;
  count: number;
  error?: string;
}> {
  try {
    if (city === "nyc") {
      const nyc = await syncDobData(AUTO_SYNC_DAYS);
      const count = nyc.counts.projects;
      await recordCitySync(city, { ok: true, count, error: null });
      return { ok: true, count };
    }
    const source = sourceForCity(city);
    if (!source) {
      const error = `No adapter for ${city}`;
      await recordCitySync(city, { ok: false, error });
      return { ok: false, count: 0, error };
    }
    const projects = await source.fetchProjects({ days: AUTO_SYNC_DAYS });
    await recordCitySync(city, {
      ok: true,
      count: projects.length,
      error: null,
    });
    return { ok: true, count: projects.length };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.warn(`[ensureMapDataFresh] ${city}`, error);
    await recordCitySync(city, { ok: false, error });
    return { ok: false, count: 0, error };
  }
}

async function runBatched(
  cities: CityCode[],
  batchSize: number,
  started: number,
): Promise<{ synced: string[]; errors: string[] }> {
  const synced: string[] = [];
  const errors: string[] = [];
  for (let i = 0; i < cities.length; i += batchSize) {
    if (Date.now() - started > SYNC_BUDGET_MS) break;
    const batch = cities.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (city) => {
        if (Date.now() - started > SYNC_BUDGET_MS) return;
        const r = await syncOneCity(city);
        if (r.ok) synced.push(city);
        else if (r.error) errors.push(`${city}: ${r.error}`);
      }),
    );
  }
  return { synced, errors };
}

/**
 * Ensure the store has recent projects for every served picker city.
 * Missing / low-count cities sync in batches; NJ counties one-at-a-time
 * under a soft time budget (for admin/Actions — not public requests).
 */
export async function ensureMapDataFresh(): Promise<EnsureFreshResult> {
  const peek = await peekMapFreshness();
  const { empty, stale, missing } = peek;

  if (!empty && !stale && missing.length === 0) {
    return {
      synced: false,
      reason: "fresh",
      projectCount: peek.projectCount,
      lastSyncAt: peek.lastSyncAt,
    };
  }

  const started = Date.now();
  try {
    // Prefer filling missing / low-count cities; on empty/stale also include them.
    const active = await activeCityCodes();
    const toSync = missing.length
      ? missing
      : active.filter((c) => (peek.counts[c] ?? 0) < MIN_CITY_ROWS);

    // If still empty of work but stale, re-sync a small core set.
    const queue =
      toSync.length > 0
        ? toSync
        : (["nyc", "chicago", "los_angeles", "san_francisco"] as CityCode[]);

    const nj = queue.filter((c) => NJ_CITIES.has(c));
    const metro = queue.filter((c) => !NJ_CITIES.has(c));

    const metroResult = await runBatched(metro, METRO_BATCH, started);

    // NJ: one county per ensure call when budget remains (parcel joins are slow).
    const njSynced: string[] = [];
    const njErrors: string[] = [];
    if (nj.length && Date.now() - started < SYNC_BUDGET_MS) {
      const city = nj[0]!;
      const r = await syncOneCity(city);
      if (r.ok) njSynced.push(city);
      else if (r.error) njErrors.push(`${city}: ${r.error}`);
    }

    const afterMeta = await getSyncMeta();
    const allErrors = [...metroResult.errors, ...njErrors];
    const syncedCities = [...metroResult.synced, ...njSynced];

    return {
      synced: syncedCities.length > 0 || allErrors.length > 0,
      reason: empty ? "empty" : stale ? "stale" : "missing_cities",
      projectCount: afterMeta.projectCount,
      lastSyncAt: afterMeta.lastSyncAt,
      syncedCities,
      error: allErrors.length ? allErrors.join("; ") : undefined,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[ensureMapDataFresh]", message);
    return {
      synced: false,
      reason: "error",
      projectCount: peek.projectCount,
      lastSyncAt: peek.lastSyncAt,
      error: message,
    };
  }
}
