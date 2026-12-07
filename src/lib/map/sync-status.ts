/**
 * Per-city sync outcomes stored in SyncMeta.meta (Postgres) or data/city-sync-status.json.
 */

import { promises as fs } from "fs";
import path from "path";
import { isDatabaseConfigured } from "@/lib/db/prisma";

export type CitySyncEntry = {
  ok: boolean;
  count?: number;
  error?: string | null;
  at: string;
  /** Parcel match rate for NJ DCA joins (0–1). */
  matchRate?: number | null;
  /** Newest non-future permit date used for the NJ window. */
  newestPermitDate?: string | null;
  /** True when a soft budget stopped the run early. */
  partial?: boolean;
  remaining?: number;
  /** Standard-contract drop reasons from the last normalize pass. */
  dropped?: Record<string, number> | null;
  /** Signal / diagnose run metrics */
  fetched?: number | null;
  geocoded?: number | null;
  geocodeMiss?: number | null;
  parcelKept?: number | null;
  parcelDropped?: number | null;
  durationMs?: number | null;
  reason?: string | null;
};

export type CitySyncMap = Record<string, CitySyncEntry>;

const FILE_PATH = path.join(process.cwd(), "data", "city-sync-status.json");

async function readFileMap(): Promise<CitySyncMap> {
  try {
    const raw = await fs.readFile(FILE_PATH, "utf8");
    return JSON.parse(raw) as CitySyncMap;
  } catch {
    return {};
  }
}

async function writeFileMap(map: CitySyncMap): Promise<void> {
  try {
    await fs.mkdir(path.dirname(FILE_PATH), { recursive: true });
    await fs.writeFile(FILE_PATH, JSON.stringify(map, null, 2));
  } catch (err) {
    console.warn("[sync-status] file write failed", err);
  }
}

export async function getCitySyncStatus(): Promise<CitySyncMap> {
  if (isDatabaseConfigured()) {
    try {
      const { getPrisma } = await import("@/lib/db/prisma");
      const row = await getPrisma().syncMeta.findUnique({
        where: { id: "default" },
      });
      const meta = (row?.meta as { citySync?: CitySyncMap } | null) ?? null;
      return meta?.citySync ?? {};
    } catch {
      return {};
    }
  }
  return readFileMap();
}

export async function recordCitySync(
  city: string,
  entry: Omit<CitySyncEntry, "at"> & { at?: string },
): Promise<void> {
  const prevMap = await getCitySyncStatus();
  const prev = prevMap[city];

  const full: CitySyncEntry = {
    ok: entry.ok,
    count: entry.count,
    error: entry.error ?? null,
    at: entry.at ?? new Date().toISOString(),
    matchRate:
      entry.matchRate !== undefined
        ? entry.matchRate
        : (prev?.matchRate ?? null),
    newestPermitDate:
      entry.newestPermitDate !== undefined
        ? entry.newestPermitDate
        : (prev?.newestPermitDate ?? null),
    partial:
      entry.partial !== undefined ? entry.partial : (prev?.partial ?? false),
    remaining:
      entry.remaining !== undefined
        ? entry.remaining
        : (prev?.remaining ?? undefined),
    dropped:
      entry.dropped !== undefined
        ? entry.dropped
        : (prev?.dropped ?? null),
    fetched:
      entry.fetched !== undefined ? entry.fetched : (prev?.fetched ?? null),
    geocoded:
      entry.geocoded !== undefined ? entry.geocoded : (prev?.geocoded ?? null),
    geocodeMiss:
      entry.geocodeMiss !== undefined
        ? entry.geocodeMiss
        : (prev?.geocodeMiss ?? null),
    parcelKept:
      entry.parcelKept !== undefined
        ? entry.parcelKept
        : (prev?.parcelKept ?? null),
    parcelDropped:
      entry.parcelDropped !== undefined
        ? entry.parcelDropped
        : (prev?.parcelDropped ?? null),
    durationMs:
      entry.durationMs !== undefined
        ? entry.durationMs
        : (prev?.durationMs ?? null),
    reason: entry.reason !== undefined ? entry.reason : (prev?.reason ?? null),
  };

  if (isDatabaseConfigured()) {
    try {
      const { getPrisma } = await import("@/lib/db/prisma");
      const prisma = getPrisma();
      const existing = await prisma.syncMeta.findUnique({
        where: { id: "default" },
      });
      const prevMeta =
        (existing?.meta as Record<string, unknown> | null) ?? {};
      const citySync = {
        ...((prevMeta.citySync as CitySyncMap | undefined) ?? {}),
        [city]: full,
      };
      await prisma.syncMeta.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          meta: { ...prevMeta, citySync },
        },
        update: {
          meta: { ...prevMeta, citySync },
        },
      });
      return;
    } catch (err) {
      console.warn("[sync-status] DB write failed", err);
    }
  }

  const map = await readFileMap();
  map[city] = full;
  await writeFileMap(map);
}
