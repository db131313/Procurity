/**
 * Lightweight map pin queries — only fields the map needs.
 * Supports city + optional viewport bbox so we don't ship every metro on every load.
 * Optional zipCodes filters pins for starter/growth/trial allowlists.
 *
 * Multi-city viewports use fair per-area quotas so NYC cannot starve
 * Long Island / Westchester / Stamford (and other smaller metros).
 */

import { isDatabaseConfigured } from "@/lib/db/prisma";
import type { ProjectPhase, ScoreConfidence, TradeScores } from "@/lib/db/types";
import {
  allocateCityQuotas,
  thinPinsByGrid,
} from "@/lib/map/pin-fairness";
import {
  MAP_PIN_DEFAULT_LIMIT,
  MAP_PIN_MAX_LIMIT,
} from "@/lib/map/pin-limits";

export type MapPinRow = {
  id: string;
  city: string;
  latitude: number;
  longitude: number;
  score: number;
  scoreConfidence: ScoreConfidence;
  tradeScores: TradeScores;
  address: string;
  estValueLow: number;
  estValueHigh: number;
  buyingWindowEstimate: string;
  phase: ProjectPhase;
  borough: string | null;
  updatedAt: string;
  zip: string | null;
};

export type MapPinQuery = {
  city?: string;
  /** When set (2+ metros in view), filter to these cities instead of a single `city`. */
  cities?: string[];
  /** West, south, east, north (WGS84) */
  bbox?: [number, number, number, number];
  /** Soft cap to protect payloads (viewport queries should stay well under this) */
  limit?: number;
  minScore?: number;
  /**
   * When an array (including empty), only return pins in these zip codes.
   * Callers should pass `allowedZipFilter(user)` — `undefined` for Pro
   * (no filter); empty array → zero pins until the user picks territory.
   */
  zipCodes?: string[];
};

export type CityPinStats = { total: number; returned: number };

export type MapPinResult = {
  pins: MapPinRow[];
  truncated: boolean;
  totalMatched: number;
  byCity: Record<string, CityPinStats>;
};

export { MAP_PIN_DEFAULT_LIMIT, MAP_PIN_MAX_LIMIT };

const DEFAULT_LIMIT = MAP_PIN_DEFAULT_LIMIT;
const MAX_LIMIT = MAP_PIN_MAX_LIMIT;

const PIN_SELECT = {
  id: true,
  city: true,
  latitude: true,
  longitude: true,
  score: true,
  scoreConfidence: true,
  tradeScores: true,
  address: true,
  estValueLow: true,
  estValueHigh: true,
  buyingWindowEstimate: true,
  phase: true,
  borough: true,
  updatedAt: true,
  zip: true,
} as const;

function defaultTrades(score: number): TradeScores {
  return {
    signage: score,
    lighting: score,
    glass: score,
    security: score,
    flooring: score,
  };
}

function mapRow(r: {
  id: string;
  city: string;
  latitude: number;
  longitude: number;
  score: number;
  scoreConfidence: string | null;
  tradeScores: unknown;
  address: string;
  estValueLow: number;
  estValueHigh: number;
  buyingWindowEstimate: string;
  phase: string;
  borough: string | null;
  updatedAt: Date | string;
  zip: string | null;
}): MapPinRow {
  const score = r.score;
  const tradeScores =
    (r.tradeScores as TradeScores | null) ?? defaultTrades(score);
  return {
    id: r.id,
    city: r.city,
    latitude: r.latitude,
    longitude: r.longitude,
    score,
    scoreConfidence: (r.scoreConfidence as ScoreConfidence) || "medium",
    tradeScores,
    address: r.address,
    estValueLow: r.estValueLow,
    estValueHigh: r.estValueHigh,
    buyingWindowEstimate: r.buyingWindowEstimate,
    phase: r.phase as ProjectPhase,
    borough: r.borough,
    updatedAt:
      typeof r.updatedAt === "string"
        ? r.updatedAt
        : r.updatedAt.toISOString(),
    zip: r.zip,
  };
}

function emptyByCity(): Record<string, CityPinStats> {
  return {};
}

export async function listMapPins(
  opts: MapPinQuery = {},
): Promise<MapPinResult> {
  const limit = Math.min(opts.limit ?? DEFAULT_LIMIT, MAX_LIMIT);

  if (isDatabaseConfigured()) {
    return listMapPinsPrisma(opts, limit);
  }
  return listMapPinsFile(opts, limit);
}

/** Exported for unit tests (file-store path uses the same helper). */
export function applyFairSelection(
  items: MapPinRow[],
  limit: number,
): MapPinResult {
  const totalMatched = items.length;
  if (!items.length) {
    return {
      pins: [],
      truncated: false,
      totalMatched: 0,
      byCity: emptyByCity(),
    };
  }

  const counts = new Map<string, number>();
  const byCityItems = new Map<string, MapPinRow[]>();
  for (const p of items) {
    counts.set(p.city, (counts.get(p.city) ?? 0) + 1);
    const list = byCityItems.get(p.city) ?? [];
    list.push(p);
    byCityItems.set(p.city, list);
  }

  const cityKeys = [...counts.keys()];
  const byCity: Record<string, CityPinStats> = {};

  // Single city (or tiny set) — keep prior score-first behaviour with optional thin.
  if (cityKeys.length <= 1) {
    const city = cityKeys[0] ?? "unknown";
    const thinned = thinPinsByGrid(items, limit);
    byCity[city] = { total: totalMatched, returned: thinned.length };
    return {
      pins: thinned,
      truncated: totalMatched > thinned.length,
      totalMatched,
      byCity,
    };
  }

  const quotas = allocateCityQuotas(
    [...counts.entries()].map(([city, count]) => ({ city, count })),
    limit,
  );

  const selected: MapPinRow[] = [];
  for (const [city, quota] of quotas) {
    const pool = byCityItems.get(city) ?? [];
    const picked = thinPinsByGrid(pool, quota);
    byCity[city] = { total: pool.length, returned: picked.length };
    selected.push(...picked);
  }

  // Stable overall order: score desc (UI still ranks hot pins first)
  selected.sort((a, b) => b.score - a.score);

  return {
    pins: selected,
    truncated: totalMatched > selected.length,
    totalMatched,
    byCity,
  };
}

async function listMapPinsFile(
  opts: MapPinQuery,
  limit: number,
): Promise<MapPinResult> {
  const { listProjects } = await import("@/lib/db/store");
  const cityFilter =
    opts.cities && opts.cities.length > 1
      ? undefined
      : opts.city || opts.cities?.[0];
  let items = await listProjects({
    city: cityFilter,
    minScore: opts.minScore,
    zipCodes: opts.zipCodes,
  });
  if (opts.cities && opts.cities.length > 1) {
    const allow = new Set(opts.cities);
    items = items.filter((p) => allow.has(p.city));
  }
  if (opts.bbox) {
    const [w, s, e, n] = opts.bbox;
    items = items.filter(
      (p) =>
        p.longitude >= w &&
        p.longitude <= e &&
        p.latitude >= s &&
        p.latitude <= n,
    );
  }

  const rows: MapPinRow[] = items.map((p) => ({
    id: p.id,
    city: p.city,
    latitude: p.latitude,
    longitude: p.longitude,
    score: p.score,
    scoreConfidence: p.scoreConfidence,
    tradeScores: p.tradeScores ?? defaultTrades(p.score),
    address: p.address,
    estValueLow: p.estValueLow,
    estValueHigh: p.estValueHigh,
    buyingWindowEstimate: p.buyingWindowEstimate,
    phase: p.phase,
    borough: p.borough,
    updatedAt: p.updatedAt,
    zip: p.zip,
  }));

  return applyFairSelection(rows, limit);
}

async function listMapPinsPrisma(
  opts: MapPinQuery,
  limit: number,
): Promise<MapPinResult> {
  const { getPrisma } = await import("@/lib/db/prisma");
  const prisma = getPrisma();
  const where: Record<string, unknown> = {};
  if (opts.cities && opts.cities.length > 1) {
    where.city = { in: opts.cities };
  } else if (opts.city || opts.cities?.[0]) {
    where.city = opts.city || opts.cities![0];
  }
  if (opts.minScore) where.score = { gte: opts.minScore };
  if (Array.isArray(opts.zipCodes)) where.zip = { in: opts.zipCodes };
  if (opts.bbox) {
    const [w, s, e, n] = opts.bbox;
    where.longitude = { gte: w, lte: e };
    where.latitude = { gte: s, lte: n };
  }

  const { withCommercialWhere } = await import("@/lib/data/commercial-where");
  const groups = await prisma.project.groupBy({
    by: ["city"],
    where: withCommercialWhere(where),
    _count: { _all: true },
  });
  const counts = groups.map((g) => ({
    city: g.city,
    count: g._count._all,
  }));
  const totalMatched = counts.reduce((s, c) => s + c.count, 0);

  if (totalMatched === 0) {
    return {
      pins: [],
      truncated: false,
      totalMatched: 0,
      byCity: emptyByCity(),
    };
  }

  // One city → fetch top scores (with slight over-fetch for grid thin).
  if (counts.length === 1) {
    const city = counts[0]!.city;
    const fetchTake = Math.min(counts[0]!.count, Math.max(limit * 3, limit));
    const rows = await prisma.project.findMany({
      where: withCommercialWhere(where),
      orderBy: { score: "desc" },
      take: fetchTake,
      select: PIN_SELECT,
    });
    const mapped = rows.map(mapRow);
    const picked = thinPinsByGrid(mapped, limit);
    return {
      pins: picked,
      truncated: totalMatched > picked.length,
      totalMatched,
      byCity: { [city]: { total: totalMatched, returned: picked.length } },
    };
  }

  const quotas = allocateCityQuotas(counts, limit);
  const byCity: Record<string, CityPinStats> = {};
  const chunks = await Promise.all(
    [...quotas.entries()].map(async ([city, quota]) => {
      if (quota <= 0) {
        byCity[city] = {
          total: counts.find((c) => c.city === city)?.count ?? 0,
          returned: 0,
        };
        return [] as MapPinRow[];
      }
      const cityCount = counts.find((c) => c.city === city)?.count ?? 0;
      // Over-fetch for spatial thin, then cut to quota.
      const fetchTake = Math.min(
        cityCount,
        Math.max(quota * 3, Math.min(quota + 200, 800)),
      );
      const rows = await prisma.project.findMany({
        where: withCommercialWhere({ ...where, city }),
        orderBy: { score: "desc" },
        take: fetchTake,
        select: PIN_SELECT,
      });
      const mapped = rows.map(mapRow);
      const picked = thinPinsByGrid(mapped, quota);
      byCity[city] = { total: cityCount, returned: picked.length };
      return picked;
    }),
  );

  const pins = chunks.flat().sort((a, b) => b.score - a.score);
  return {
    pins,
    truncated: totalMatched > pins.length,
    totalMatched,
    byCity,
  };
}
