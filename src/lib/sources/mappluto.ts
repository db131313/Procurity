/**
 * NYC MapPLUTO land-use join (Socrata 64uk-42ks).
 * LandUse codes: 4=mixed res/commercial, 5=commercial & office,
 * 6=industrial, 8=public facilities — keep. Pure residential 1–3 drop.
 */

import { fetchSocrataRows } from "@/lib/cities/fetch";
import { socrataHelpers } from "@/lib/sources/socrata-generic";

const { str, num } = socrataHelpers;

const MAPPLUTO_URL =
  process.env.CITY_NYC_MAPPLUTO_URL?.trim() ||
  "https://data.cityofnewyork.us/resource/64uk-42ks.json";

/** Commercial / mixed / industrial / public facility land-use codes. */
export const MAPPLUTO_KEEP_LANDUSE = new Set(["4", "5", "6", "8"]);

export function isMapPlutoCommercialLandUse(
  landuse: string | number | null | undefined,
): boolean {
  if (landuse == null || landuse === "") return false;
  return MAPPLUTO_KEEP_LANDUSE.has(String(landuse).trim());
}

export type MapPlutoHit = {
  landuse: string;
  commercial: boolean;
  address: string | null;
  bbl: string | null;
};

const cache = new Map<string, MapPlutoHit | null>();

function normalizeAddr(a: string): string {
  return a
    .toUpperCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Look up MapPLUTO by house address (BOROUGH optional).
 * Returns null when no row or network miss — caller treats as unknown.
 */
export async function lookupMapPlutoByAddress(
  address: string,
  opts?: { borough?: string | null; skipNetwork?: boolean },
): Promise<MapPlutoHit | null> {
  const key = `${normalizeAddr(address)}|${String(opts?.borough || "").toUpperCase()}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  if (opts?.skipNetwork) {
    cache.set(key, null);
    return null;
  }
  const street = normalizeAddr(address).replace(/'/g, "''");
  if (!street) {
    cache.set(key, null);
    return null;
  }
  // Prefer exact address match; MapPLUTO `address` is uppercase house+street.
  const whereParts = [`upper(address)='${street}'`];
  const boro = str(opts?.borough);
  if (boro) {
    const b = boro.toUpperCase().slice(0, 2);
    // borough codes MN/BK/QN/BX/SI or full names — PLUTO uses 1–5 numeric borough
    const map: Record<string, string> = {
      MANHATTAN: "1",
      MN: "1",
      BROOKLYN: "3",
      BK: "3",
      QUEENS: "4",
      QN: "4",
      BRONX: "2",
      BX: "2",
      "STATEN ISLAND": "5",
      SI: "5",
    };
    const code = map[boro] || map[b] || (/^[1-5]$/.test(boro) ? boro : null);
    if (code) whereParts.push(`borough='${code}'`);
  }
  try {
    let rows = await fetchSocrataRows(
      MAPPLUTO_URL,
      { $where: whereParts.join(" AND ") },
      { limit: 3, throwOnError: false },
    );
    if (!rows.length) {
      // Loose: starts-with on first token house number + street fragment
      const frag = street.slice(0, Math.min(street.length, 28)).replace(/'/g, "''");
      rows = await fetchSocrataRows(
        MAPPLUTO_URL,
        {
          $where: `upper(address) like '${frag}%'`,
        },
        { limit: 5, throwOnError: false },
      );
    }
    const row = rows[0];
    if (!row) {
      cache.set(key, null);
      return null;
    }
    const landuse = str(row.landuse) || String(num(row.landuse) ?? "");
    const hit: MapPlutoHit = {
      landuse,
      commercial: isMapPlutoCommercialLandUse(landuse),
      address: str(row.address),
      bbl:
        str(row.bbl) ||
        `${str(row.borough) ?? ""}${str(row.block) ?? ""}${str(row.lot) ?? ""}` ||
        null,
    };
    cache.set(key, hit);
    return hit;
  } catch {
    cache.set(key, null);
    return null;
  }
}

export function flushMapPlutoCache(): void {
  cache.clear();
}
