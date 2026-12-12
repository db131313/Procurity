/**
 * Runtime served flags:
 * - Signal areas (NY SLA / CT liquor): ≥10 commercial rows.
 * - New East/Southeast cities: ≥25 commercial rows.
 */

import {
  DYNAMIC_SERVED_CITY_CODES,
  EAST_DYNAMIC_CITY_CODES,
  PICKER_CITIES,
  type PickerCity,
} from "./picker";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { listProjects } from "@/lib/db/store";
import { getCitySyncStatus } from "@/lib/map/sync-status";
import type { CityCode } from "@/lib/db/types";

/** Areas whose served flag depends on live row counts (not hard-coded). */
export const DYNAMIC_SERVED_CITIES = DYNAMIC_SERVED_CITY_CODES;

/** Signal-only areas (NY SLA / CT liquor) flip live at this commercial row count. */
export const MIN_SERVED_LOCATIONS = 10;

/** East Coast / Southeast open-data cities flip live at this count. */
export const MIN_SERVED_EAST_LOCATIONS = 25;

export function minServedForCity(code: CityCode): number {
  if (EAST_DYNAMIC_CITY_CODES.has(code)) return MIN_SERVED_EAST_LOCATIONS;
  return MIN_SERVED_LOCATIONS;
}

export type LiveCityStatus = {
  id: string;
  cityCode: CityCode | null;
  served: boolean;
  count: number;
  reason: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
};

async function countsByCity(): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (isDatabaseConfigured()) {
    try {
      const { getPrisma } = await import("@/lib/db/prisma");
      const { commercialWhere } = await import("@/lib/data/commercial-where");
      const groups = await getPrisma().project.groupBy({
        by: ["city"],
        where: commercialWhere(),
        _count: { _all: true },
      });
      for (const g of groups) map.set(g.city, g._count._all);
      return map;
    } catch {
      // Unreachable Neon / cold DB — report zeros rather than 500 public APIs.
      return map;
    }
  }
  try {
    for (const p of await listProjects()) {
      map.set(p.city, (map.get(p.city) ?? 0) + 1);
    }
  } catch {
    /* empty map */
  }
  return map;
}

export async function getLiveCityStatuses(): Promise<LiveCityStatus[]> {
  const counts = await countsByCity();
  const sync = await getCitySyncStatus();
  return PICKER_CITIES.map((c) => {
    const code = c.cityCode;
    const count = code ? (counts.get(code) ?? 0) : 0;
    const entry = code ? sync[code] : undefined;
    if (code && DYNAMIC_SERVED_CITIES.has(code)) {
      const need = minServedForCity(code);
      const served = count >= need;
      const reason = served
        ? null
        : c.comingSoonReason ||
          entry?.error ||
          (count > 0
            ? `Only ${count} commercial locations (need ${need})`
            : "No commercial locations synced yet — run Sync cities");
      return {
        id: c.id,
        cityCode: code,
        served,
        count,
        reason,
        lastSyncAt: entry?.at ?? null,
        lastError: entry?.error ?? null,
      };
    }
    return {
      id: c.id,
      cityCode: code,
      served: Boolean(c.served && code),
      count,
      reason: c.served ? null : c.comingSoonReason ?? "Coming soon",
      lastSyncAt: entry?.at ?? null,
      lastError: entry?.error ?? null,
    };
  });
}

/** Picker cities with runtime served overrides for signal areas. */
export async function resolvePickerCities(): Promise<PickerCity[]> {
  try {
    const statuses = await getLiveCityStatuses();
    const byId = new Map(statuses.map((s) => [s.id, s]));
    return PICKER_CITIES.map((c) => {
      const live = byId.get(c.id);
      if (!live || !c.cityCode || !DYNAMIC_SERVED_CITIES.has(c.cityCode)) {
        return c;
      }
      return {
        ...c,
        served: live.served,
        comingSoonReason: live.reason ?? c.comingSoonReason,
      };
    });
  } catch (err) {
    console.error("[live-served] resolvePickerCities failed; static list", err);
    return PICKER_CITIES;
  }
}

export async function isCityLiveServed(cityCode: CityCode): Promise<boolean> {
  const statuses = await getLiveCityStatuses();
  const hit = statuses.find((s) => s.cityCode === cityCode);
  return Boolean(hit?.served);
}
