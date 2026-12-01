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
  const full: CitySyncEntry = {
    ok: entry.ok,
    count: entry.count,
    error: entry.error ?? null,
    at: entry.at ?? new Date().toISOString(),
  };

  if (isDatabaseConfigured()) {
    try {
      const { getPrisma } = await import("@/lib/db/prisma");
      const prisma = getPrisma();
      const existing = await prisma.syncMeta.findUnique({
        where: { id: "default" },
      });
      const prev = (existing?.meta as Record<string, unknown> | null) ?? {};
      const citySync = {
        ...((prev.citySync as CitySyncMap | undefined) ?? {}),
        [city]: full,
      };
      await prisma.syncMeta.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          meta: { ...prev, citySync },
        },
        update: {
          meta: { ...prev, citySync },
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
