/**
 * Shared helpers for the multi-select LocationPicker (app map + public map).
 */

import {
  DYNAMIC_SERVED_CITY_CODES,
  NY_METRO_REGION,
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
  GA: "Georgia",
  IL: "Illinois",
  KY: "Kentucky",
  LA: "Louisiana",
  MA: "Massachusetts",
  MD: "Maryland",
  NC: "North Carolina",
  NJ: "New Jersey",
  NY: "New York",
  OR: "Oregon",
  PA: "Pennsylvania",
  TN: "Tennessee",
  TX: "Texas",
  WA: "Washington",
};

export type ServedPickerCity = PickerCity & {
  cityCode: NonNullable<PickerCity["cityCode"]>;
};

/** City row in the picker list (live or Coming soon signal area). */
export type PickerListCity = ServedPickerCity & {
  live: boolean;
  comingSoonReason?: string;
};

function defaultServedIds(): Set<string> {
  return new Set(PICKER_CITIES.filter((c) => c.served).map((c) => c.id));
}

export function servedPickerCities(
  servedIds?: Set<string>,
): ServedPickerCity[] {
  const allow = servedIds ?? defaultServedIds();
  return PICKER_CITIES.filter(
    (c): c is ServedPickerCity => Boolean(c.cityCode && allow.has(c.id)),
  );
}

export type StateGroup = {
  state: string;
  stateName: string;
  cities: PickerListCity[];
};

/**
 * Areas shown in the selector: every live city, plus signal areas
 * (Nassau / Suffolk / Westchester / Stamford) even when Coming soon.
 */
export function pickerCitiesByState(
  servedIds?: Set<string>,
  reasonById?: Map<string, string | null>,
): StateGroup[] {
  const allow = servedIds ?? defaultServedIds();
  const list: PickerListCity[] = [];
  for (const c of PICKER_CITIES) {
    if (!c.cityCode) continue;
    const live = allow.has(c.id);
    const signal = DYNAMIC_SERVED_CITY_CODES.has(c.cityCode);
    if (!live && !signal) continue;
    const reason =
      reasonById?.get(c.id) ?? c.comingSoonReason ?? "Coming soon";
    list.push({
      ...c,
      cityCode: c.cityCode,
      live,
      comingSoonReason: live ? undefined : reason,
    });
  }
  const map = new Map<string, PickerListCity[]>();
  for (const c of list) {
    const group = map.get(c.state) ?? [];
    group.push(c);
    map.set(c.state, group);
  }
  return [...map.entries()]
    .map(([state, cities]) => ({
      state,
      stateName: STATE_NAMES[state] || state,
      cities: cities
        .slice()
        .sort((a, b) => {
          // Live areas first; Coming soon at the bottom of each state.
          if (a.live !== b.live) return a.live ? -1 : 1;
          return a.shortLabel.localeCompare(b.shortLabel);
        }),
    }))
    .sort((a, b) => a.stateName.localeCompare(b.stateName));
}

/** Live picker ids in the NY/NJ/CT metro region (from PICKER_CITIES.region). */
export function nyNjCtMetroPresetIds(servedIds?: Set<string>): string[] {
  const allow = servedIds ?? defaultServedIds();
  return PICKER_CITIES.filter(
    (c) =>
      c.region === NY_METRO_REGION &&
      Boolean(c.cityCode) &&
      allow.has(c.id),
  ).map((c) => c.id);
}

/**
 * Long Island + Westchester — derived from metro rows whose labels mention
 * Long Island, plus Westchester (do not hard-code the id list twice).
 */
export function longIslandWestchesterPresetIds(
  servedIds?: Set<string>,
): string[] {
  const allow = servedIds ?? defaultServedIds();
  return PICKER_CITIES.filter((c) => {
    if (c.region !== NY_METRO_REGION || !c.cityCode) return false;
    if (!allow.has(c.id)) return false;
    return (
      c.id === "westchester" ||
      /long island/i.test(c.label) ||
      /long island/i.test(c.shortLabel)
    );
  }).map((c) => c.id);
}

/** First-visit default: all live NY/NJ/CT metro areas (not NYC alone). */
export function defaultMetroSelection(servedIds?: Set<string>): string[] {
  const ids = nyNjCtMetroPresetIds(servedIds);
  return ids.length ? ids : ["nyc"];
}

/** @deprecated Prefer pickerCitiesByState — kept for callers that only need live rows. */
export function servedCitiesByState(servedIds?: Set<string>): StateGroup[] {
  return pickerCitiesByState(servedIds).map((g) => ({
    ...g,
    cities: g.cities.filter((c) => c.live),
  }));
}

/** Read cookie / query: supports legacy single id and comma-separated lists. */
export function parseCitySelection(
  raw: string | null | undefined,
  servedIds?: Set<string>,
): string[] {
  if (!raw) return [];
  const allow = servedIds ?? defaultServedIds();
  const parts = raw
    .split(",")
    .map((p) => decodeURIComponent(p.trim()).toLowerCase())
    .filter(Boolean);
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const city = getPickerCity(part);
    if (!city?.cityCode || !allow.has(city.id)) continue;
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
 * - several → "NYC +3" (first short label + remaining count)
 */
export function locationTriggerLabel(ids: string[]): string {
  if (ids.length === 0) return "Areas";
  const first = getPickerCity(ids[0]!)?.shortLabel ?? "Area";
  if (ids.length === 1) return first;
  return `${first} +${ids.length - 1}`;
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
