/**
 * NJ statewide parcel lookup (ArcGIS Cadastral MapServer/0).
 * Joins DCA block/lot + municipality code → street address + centroid.
 *
 * Normalization rules (documented for PR):
 * - Trim whitespace; uppercase.
 * - If lot is comma-separated ("1,5"), use the first token.
 * - Spaced qualifiers ("6  01", "6 01") → "6.01".
 * - Strip leading zeros on the integer part of block/lot; keep decimal
 *   qualifiers ("001.01" → "1.01", "5.02" stays "5.02").
 * - Query order: raw PCL_MUN+PCLBLOCK+PCLLOT → normalized → PAMS_PIN variants.
 * - Callers should try `comu` then `treasurycode` when they differ.
 * - Do not store OWNER_NAME / owner fields (redacted on some hosts).
 * - Cache is dirtied on write; flush after every 25 lookups (and at batch end).
 */

import { promises as fs } from "fs";
import path from "path";
import { isDatabaseConfigured } from "@/lib/db/prisma";

const PARCEL_LAYER =
  process.env.NJ_PARCEL_LAYER_URL?.trim() ||
  "https://maps.nj.gov/arcgis/rest/services/Framework/Cadastral/MapServer/0";

const FILE_CACHE_PATH = path.join(process.cwd(), "data", "nj-parcel-cache.json");

/** Persist after this many new cache writes (resumable under short serverless budgets). */
export const NJ_PARCEL_FLUSH_EVERY = 25;

export type NjParcelHit = {
  address: string;
  lat: number;
  lng: number;
  pin: string | null;
};

type CacheEntry =
  | { hit: true; address: string; lat: number; lng: number; pin: string | null }
  | { hit: false };

type CacheFile = Record<string, CacheEntry>;

let memoryCache: CacheFile | null = null;
let dirty = false;
let writesSinceFlush = 0;

/** Normalize block or lot for parcel matching. */
export function normalizeBlockLot(raw: string | null | undefined): string {
  let v = String(raw ?? "")
    .trim()
    .toUpperCase();
  if (!v) return "";
  v = v.split(",")[0] ?? v;
  v = v.trim();
  // DCA sometimes stores lot qualifiers as "6  01" instead of "6.01".
  if (/^\d+\s+\d+$/.test(v)) {
    v = v.replace(/\s+/, ".");
  }
  v = v.replace(/\s+/g, "");
  const parts = v.split(".");
  parts[0] = (parts[0] || "").replace(/^0+/, "") || "0";
  return parts.join(".");
}

export function parcelCacheKey(
  munCode: string,
  block: string,
  lot: string,
): string {
  return `${munCode.trim()}_${normalizeBlockLot(block)}_${normalizeBlockLot(lot)}`;
}

function ringsCentroid(
  rings: number[][][] | undefined,
): { lat: number; lng: number } | null {
  if (!rings?.length) return null;
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const ring of rings) {
    for (const pt of ring) {
      if (!pt || pt.length < 2) continue;
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      sx += x;
      sy += y;
      n += 1;
    }
  }
  if (n === 0) return null;
  const lng = sx / n;
  const lat = sy / n;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

async function loadCache(): Promise<CacheFile> {
  if (memoryCache) return memoryCache;

  if (isDatabaseConfigured()) {
    try {
      const { getPrisma } = await import("@/lib/db/prisma");
      const row = await getPrisma().syncMeta.findUnique({
        where: { id: "default" },
      });
      const meta = (row?.meta as { njParcels?: CacheFile } | null) ?? null;
      memoryCache = meta?.njParcels ?? {};
      return memoryCache;
    } catch {
      /* fall through to file */
    }
  }

  try {
    const raw = await fs.readFile(FILE_CACHE_PATH, "utf8");
    memoryCache = JSON.parse(raw) as CacheFile;
  } catch {
    memoryCache = {};
  }
  return memoryCache;
}

async function persistCache(): Promise<void> {
  if (!dirty || !memoryCache) return;
  dirty = false;
  writesSinceFlush = 0;
  const snapshot = memoryCache;

  if (isDatabaseConfigured()) {
    try {
      const { getPrisma } = await import("@/lib/db/prisma");
      const prisma = getPrisma();
      const existing = await prisma.syncMeta.findUnique({
        where: { id: "default" },
      });
      const prev =
        (existing?.meta as Record<string, unknown> | null) ?? {};
      await prisma.syncMeta.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          meta: { ...prev, njParcels: snapshot },
        },
        update: {
          meta: { ...prev, njParcels: snapshot },
        },
      });
      return;
    } catch (err) {
      console.warn("[nj-parcels] DB cache write failed", err);
    }
  }

  try {
    await fs.mkdir(path.dirname(FILE_CACHE_PATH), { recursive: true });
    await fs.writeFile(FILE_CACHE_PATH, JSON.stringify(snapshot));
  } catch (err) {
    console.warn("[nj-parcels] file cache write failed", err);
  }
}

function putCache(key: string, entry: CacheEntry) {
  if (!memoryCache) memoryCache = {};
  memoryCache[key] = entry;
  dirty = true;
  writesSinceFlush += 1;
}

async function maybeFlushIncremental(): Promise<void> {
  if (writesSinceFlush >= NJ_PARCEL_FLUSH_EVERY) {
    await persistCache();
  }
}

async function queryParcel(
  where: string,
): Promise<NjParcelHit | null> {
  const qs = new URLSearchParams({
    where,
    outFields: "PAMS_PIN,PROP_LOC,ST_ADDRESS,MUN_NAME,PCLBLOCK,PCLLOT",
    returnGeometry: "true",
    outSR: "4326",
    f: "json",
    resultRecordCount: "1",
  });
  const url = `${PARCEL_LAYER.replace(/\/$/, "")}/query?${qs.toString()}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 0 },
  });
  if (!res.ok) {
    console.warn("[nj-parcels]", res.status, where);
    return null;
  }
  const body = (await res.json()) as {
    error?: { message?: string };
    features?: Array<{
      attributes: Record<string, unknown>;
      geometry?: { rings?: number[][][]; x?: number; y?: number };
    }>;
  };
  if (body.error) {
    console.warn("[nj-parcels]", body.error.message);
    return null;
  }
  const feature = body.features?.[0];
  if (!feature) return null;
  const a = feature.attributes;
  const address =
    String(a.PROP_LOC || a.ST_ADDRESS || "")
      .trim()
      .replace(/\.$/, "") || null;
  const pin = a.PAMS_PIN != null ? String(a.PAMS_PIN) : null;
  let lat: number | null = null;
  let lng: number | null = null;
  if (feature.geometry?.x != null && feature.geometry?.y != null) {
    lng = Number(feature.geometry.x);
    lat = Number(feature.geometry.y);
  } else {
    const c = ringsCentroid(feature.geometry?.rings);
    if (c) {
      lat = c.lat;
      lng = c.lng;
    }
  }
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  const mun = a.MUN_NAME != null ? String(a.MUN_NAME).trim() : "";
  const fallback =
    address ||
    (mun
      ? `${mun} Block ${a.PCLBLOCK} Lot ${a.PCLLOT}`
      : `Block ${a.PCLBLOCK} Lot ${a.PCLLOT}`);
  return { address: fallback, lat, lng, pin };
}

/**
 * Resolve a DCA municipality code + block/lot to address + lat/lng.
 * Results are cached in SyncMeta.meta.njParcels (Postgres) or data/nj-parcel-cache.json.
 */
export async function lookupNjParcel(
  munCode: string,
  blockRaw: string,
  lotRaw: string,
): Promise<NjParcelHit | null> {
  const mun = String(munCode || "").trim();
  const blockRawTrim = String(blockRaw || "").trim();
  const lotRawTrim = String(lotRaw || "")
    .trim()
    .split(",")[0]
    ?.trim() || "";
  const block = normalizeBlockLot(blockRawTrim);
  const lot = normalizeBlockLot(lotRawTrim);
  if (!mun || !block || !lot) return null;

  const key = parcelCacheKey(mun, block, lot);
  const cache = await loadCache();
  const cached = cache[key];
  if (cached) {
    return cached.hit
      ? {
          address: cached.address,
          lat: cached.lat,
          lng: cached.lng,
          pin: cached.pin,
        }
      : null;
  }

  const esc = (s: string) => s.replace(/'/g, "''");
  const wheres = [
    `PCL_MUN='${esc(mun)}' AND PCLBLOCK='${esc(blockRawTrim)}' AND PCLLOT='${esc(lotRawTrim)}'`,
    `PCL_MUN='${esc(mun)}' AND PCLBLOCK='${esc(block)}' AND PCLLOT='${esc(lot)}'`,
    `PAMS_PIN='${esc(mun)}_${esc(blockRawTrim)}_${esc(lotRawTrim)}'`,
    `PAMS_PIN='${esc(mun)}_${esc(block)}_${esc(lot)}'`,
  ];

  let hit: NjParcelHit | null = null;
  for (const where of wheres) {
    hit = await queryParcel(where);
    if (hit) break;
  }

  if (hit) {
    putCache(key, {
      hit: true,
      address: hit.address,
      lat: hit.lat,
      lng: hit.lng,
      pin: hit.pin,
    });
  } else {
    putCache(key, { hit: false });
  }
  await maybeFlushIncremental();
  return hit;
}

/**
 * Try one or more municipality codes (DCA `comu` then `treasurycode`).
 * First successful hit wins; negative results are cached per code.
 */
export async function lookupNjParcelCodes(
  munCodes: Array<string | null | undefined>,
  blockRaw: string,
  lotRaw: string,
): Promise<NjParcelHit | null> {
  const seen = new Set<string>();
  for (const raw of munCodes) {
    const mun = String(raw || "").trim();
    if (!mun || seen.has(mun)) continue;
    seen.add(mun);
    const hit = await lookupNjParcel(mun, blockRaw, lotRaw);
    if (hit) return hit;
  }
  return null;
}

/** Flush pending cache writes (call after a batch). */
export async function flushNjParcelCache(): Promise<void> {
  await persistCache();
}

type ParcelQueryFeature = {
  attributes: Record<string, unknown>;
  geometry?: { rings?: number[][][]; x?: number; y?: number };
};

function featureToHit(feature: ParcelQueryFeature): NjParcelHit | null {
  const a = feature.attributes;
  const address =
    String(a.PROP_LOC || a.ST_ADDRESS || "")
      .trim()
      .replace(/\.$/, "") || null;
  const pin = a.PAMS_PIN != null ? String(a.PAMS_PIN) : null;
  let lat: number | null = null;
  let lng: number | null = null;
  if (feature.geometry?.x != null && feature.geometry?.y != null) {
    lng = Number(feature.geometry.x);
    lat = Number(feature.geometry.y);
  } else {
    const c = ringsCentroid(feature.geometry?.rings);
    if (c) {
      lat = c.lat;
      lng = c.lng;
    }
  }
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  const mun = a.MUN_NAME != null ? String(a.MUN_NAME).trim() : "";
  const fallback =
    address ||
    (mun
      ? `${mun} Block ${a.PCLBLOCK} Lot ${a.PCLLOT}`
      : `Block ${a.PCLBLOCK} Lot ${a.PCLLOT}`);
  return { address: fallback, lat, lng, pin };
}

async function queryParcelFeatures(
  where: string,
  limit = 500,
): Promise<ParcelQueryFeature[]> {
  const qs = new URLSearchParams({
    where,
    outFields: "PAMS_PIN,PROP_LOC,ST_ADDRESS,MUN_NAME,PCL_MUN,PCLBLOCK,PCLLOT",
    returnGeometry: "true",
    outSR: "4326",
    f: "json",
    resultRecordCount: String(limit),
  });
  const url = `${PARCEL_LAYER.replace(/\/$/, "")}/query?${qs.toString()}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 0 },
  });
  if (!res.ok) {
    console.warn("[nj-parcels:batch]", res.status, where.slice(0, 120));
    return [];
  }
  const body = (await res.json()) as {
    error?: { message?: string };
    features?: ParcelQueryFeature[];
  };
  if (body.error) {
    console.warn("[nj-parcels:batch]", body.error.message);
    return [];
  }
  return Array.isArray(body.features) ? body.features : [];
}

export type NjParcelLookupKey = {
  munCodes: Array<string | null | undefined>;
  block: string;
  lot: string;
};

/**
 * Batch parcel lookups by municipality + up to 50 blocks per request.
 * Matches block/lot locally; caches hits and misses so daily re-runs skip work.
 */
export async function lookupNjParcelsBatch(
  keys: NjParcelLookupKey[],
): Promise<Array<NjParcelHit | null>> {
  const results: Array<NjParcelHit | null> = new Array(keys.length).fill(null);
  const cache = await loadCache();

  type Pending = {
    index: number;
    mun: string;
    blockRaw: string;
    lotRaw: string;
    block: string;
    lot: string;
    cacheKey: string;
  };

  const pending: Pending[] = [];

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    const blockRaw = String(key.block || "").trim();
    const lotRaw =
      String(key.lot || "")
        .trim()
        .split(",")[0]
        ?.trim() || "";
    const block = normalizeBlockLot(blockRaw);
    const lot = normalizeBlockLot(lotRaw);
    if (!block || !lot) {
      results[i] = null;
      continue;
    }

    let resolved: NjParcelHit | null | undefined;
    const seen = new Set<string>();
    for (const raw of key.munCodes) {
      const mun = String(raw || "").trim();
      if (!mun || seen.has(mun)) continue;
      seen.add(mun);
      const ck = parcelCacheKey(mun, block, lot);
      const cached = cache[ck];
      if (cached) {
        if (cached.hit) {
          resolved = {
            address: cached.address,
            lat: cached.lat,
            lng: cached.lng,
            pin: cached.pin,
          };
          break;
        }
        continue;
      }
    }
    if (resolved) {
      results[i] = resolved;
      continue;
    }

    // Prefer first non-empty mun code for the batch query; retry others if miss.
    const munList = [
      ...new Set(
        key.munCodes
          .map((m) => String(m || "").trim())
          .filter(Boolean),
      ),
    ];
    if (!munList.length) {
      results[i] = null;
      continue;
    }
    pending.push({
      index: i,
      mun: munList[0]!,
      blockRaw,
      lotRaw,
      block,
      lot,
      cacheKey: parcelCacheKey(munList[0]!, block, lot),
    });
    // Stash alternate muns on the pending object via closure — keep on key
    (pending[pending.length - 1] as Pending & { altMuns: string[] }).altMuns =
      munList.slice(1);
  }

  // Group pending by mun code
  const byMun = new Map<string, Array<Pending & { altMuns?: string[] }>>();
  for (const p of pending as Array<Pending & { altMuns?: string[] }>) {
    const list = byMun.get(p.mun) ?? [];
    list.push(p);
    byMun.set(p.mun, list);
  }

  const esc = (s: string) => s.replace(/'/g, "''");

  async function matchFromFeatures(
    features: ParcelQueryFeature[],
    group: Array<Pending & { altMuns?: string[] }>,
  ) {
    const index = new Map<string, NjParcelHit>();
    for (const f of features) {
      const hit = featureToHit(f);
      if (!hit) continue;
      const bRaw = String(f.attributes.PCLBLOCK ?? "");
      const lRaw = String(f.attributes.PCLLOT ?? "");
      const b = normalizeBlockLot(bRaw);
      const l = normalizeBlockLot(lRaw);
      if (!b || !l) continue;
      index.set(`${b}|${l}`, hit);
      index.set(`${bRaw.trim()}|${lRaw.trim()}`, hit);
    }
    for (const p of group) {
      if (results[p.index]) continue;
      const hit =
        index.get(`${p.block}|${p.lot}`) ||
        index.get(`${p.blockRaw}|${p.lotRaw}`) ||
        null;
      if (hit) {
        results[p.index] = hit;
        putCache(p.cacheKey, {
          hit: true,
          address: hit.address,
          lat: hit.lat,
          lng: hit.lng,
          pin: hit.pin,
        });
      }
    }
  }

  for (const [mun, group] of byMun) {
    // Chunk by unique blocks, 50 at a time
    const uniqueBlocks = [...new Set(group.map((g) => g.blockRaw || g.block))];
    for (let i = 0; i < uniqueBlocks.length; i += 50) {
      const blockChunk = uniqueBlocks.slice(i, i + 50);
      const subset = group.filter((g) =>
        blockChunk.includes(g.blockRaw || g.block),
      );
      const inList = blockChunk.map((b) => `'${esc(b)}'`).join(",");
      const where = `PCL_MUN='${esc(mun)}' AND PCLBLOCK IN (${inList})`;
      const features = await queryParcelFeatures(where, 2000);
      await matchFromFeatures(features, subset);
    }
  }

  // Retry misses with alternate municipality codes (treasury vs comu)
  const stillMissing = pending.filter((p) => !results[p.index]) as Array<
    Pending & { altMuns?: string[] }
  >;
  const retryByMun = new Map<string, Array<Pending & { altMuns?: string[] }>>();
  for (const p of stillMissing) {
    for (const alt of p.altMuns ?? []) {
      const list = retryByMun.get(alt) ?? [];
      list.push({
        ...p,
        mun: alt,
        cacheKey: parcelCacheKey(alt, p.block, p.lot),
      });
      retryByMun.set(alt, list);
    }
  }
  for (const [mun, group] of retryByMun) {
    const uniqueBlocks = [...new Set(group.map((g) => g.blockRaw || g.block))];
    for (let i = 0; i < uniqueBlocks.length; i += 50) {
      const blockChunk = uniqueBlocks.slice(i, i + 50);
      const subset = group.filter((g) =>
        blockChunk.includes(g.blockRaw || g.block),
      );
      const inList = blockChunk.map((b) => `'${esc(b)}'`).join(",");
      const where = `PCL_MUN='${esc(mun)}' AND PCLBLOCK IN (${inList})`;
      const features = await queryParcelFeatures(where, 2000);
      await matchFromFeatures(features, subset);
    }
  }

  // Cache remaining misses so we do not re-query every day
  for (const p of pending as Array<Pending & { altMuns?: string[] }>) {
    if (results[p.index]) continue;
    const muns = [p.mun, ...(p.altMuns ?? [])];
    for (const mun of muns) {
      const ck = parcelCacheKey(mun, p.block, p.lot);
      if (!cache[ck] && !(memoryCache && memoryCache[ck])) {
        putCache(ck, { hit: false });
      }
    }
  }

  await persistCache();
  return results;
}

/**
 * DCA `comu` is often the 4-digit municipality code; `treasurycode` is the
 * alternate used by some counties (e.g. Monmouth). Both are valid PCL_MUN
 * candidates — callers should try both.
 */
export function njMunicipalityCodeCandidates(
  comu: string | null | undefined,
  treasurycode: string | null | undefined,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of [comu, treasurycode]) {
    const v = String(raw || "").trim();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    // Zero-pad 3-digit codes to 4 (parcel layer often stores 4-digit)
    if (/^\d{3}$/.test(v)) {
      const padded = v.padStart(4, "0");
      if (!seen.has(padded)) {
        seen.add(padded);
        out.push(padded);
      }
    }
  }
  return out;
}

/** Map concurrency helper for parcel lookups. */
export async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!, i);
    }
  }
  const n = Math.max(1, Math.min(concurrency, items.length || 1));
  await Promise.all(Array.from({ length: n }, () => worker()));
  return results;
}
