/**
 * Shared helpers for the multi-select LocationPicker (app map + public map).
 */

import {
  PICKER_CITIES,
  getPickerCity,
  type PickerCity,
} from "./picker";
import {
  boundsForCity,
  type LonLatBounds,
} from "@/lib/map/city-bounds";

/** Full state names for grouping — alphabetical by this label. */
export const STATE_NAMES: Record<string, string> = {
  AZ: "Arizona",
  BC: "British Columbia",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DC: "District of Columbia",
  FL: "Florida",
  IL: "Illinois",
  LA: "Louisiana",
  MA: "Massachusetts",
  NJ: "New Jersey",
  NY: "New York",
  OR: "Oregon",
  PA: "Pennsylvania",
  TN: "Tennessee",
  TX: "Texas",
  WA: "Washington",
};

export type ServedPickerCity = PickerCity & { cityCode: NonNullable<PickerCity["cityCode"]> };

export function servedPickerCities(): ServedPickerCity[] {
  return PICKER_CITIES.filter(
    (c): c is ServedPickerCity => Boolean(c.served && c.cityCode),
  );
}

export type StateGroup = {
  state: string;
  stateName: string;
  cities: ServedPickerCity[];
};

/** Served areas grouped by state, states ordered A–Z by full name. */
export function servedCitiesByState(): StateGroup[] {
  const map = new Map<string, ServedPickerCity[]>();
  for (const c of servedPickerCities()) {
    const list = map.get(c.state) ?? [];
    list.push(c);
    map.set(c.state, list);
  }
  return [...map.entries()]
    .map(([state, cities]) => ({
      state,
      stateName: STATE_NAMES[state] || state,
      cities: cities.slice().sort((a, b) => a.shortLabel.localeCompare(b.shortLabel)),
    }))
    .sort((a, b) => a.stateName.localeCompare(b.stateName));
}

/** Read cookie / query: supports legacy single id and comma-separated lists. */
export function parseCitySelection(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const parts = raw
    .split(",")
    .map((p) => decodeURIComponent(p.trim()).toLowerCase())
    .filter(Boolean);
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const city = getPickerCity(part);
    if (!city?.served || !city.cityCode) continue;
    if (seen.has(city.id)) continue;
    seen.add(city.id);
    ids.push(city.id);
  }
  return ids;
}

export function formatCitySelection(ids: string[]): string {
  return ids.filter(Boolean).join(",");
}

export function cityCodesForSelection(ids: string[]): string[] {
  const codes: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const city = getPickerCity(id);
    const code = city?.cityCode;
    if (!code || seen.has(code)) continue;
    seen.add(code);
    codes.push(code);
  }
  return codes;
}

/**
 * Trigger label:
 * - 1 area → short name ("Bergen")
 * - several → "3 areas"
 * - many in one state → "New Jersey (5)"
 */
export function locationTriggerLabel(ids: string[]): string {
  if (ids.length === 0) return "Areas";
  if (ids.length === 1) {
    return getPickerCity(ids[0]!)?.shortLabel ?? "Area";
  }
  const cities = ids
    .map((id) => getPickerCity(id))
    .filter((c): c is PickerCity => Boolean(c));
  const states = new Set(cities.map((c) => c.state));
  if (states.size === 1) {
    const st = cities[0]!.state;
    const name = STATE_NAMES[st] || st;
    return `${name} (${ids.length})`;
  }
  return `${ids.length} areas`;
}

export function unionBoundsForSelection(ids: string[]): LonLatBounds {
  const codes = cityCodesForSelection(ids);
  if (codes.length === 0) return boundsForCity("nyc");
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const code of codes) {
    const b = boundsForCity(code);
    west = Math.min(west, b.west);
    south = Math.min(south, b.south);
    east = Math.max(east, b.east);
    north = Math.max(north, b.north);
  }
  return { west, south, east, north };
}
