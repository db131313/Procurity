/**
 * NJ DCA Construction Reporter (Socrata w9se-dmra) → projects via parcel join.
 *
 * DCA rows have municipality / block / lot / cost but no address or coordinates.
 * We geocode through the statewide cadastral parcel layer (see nj-parcels.ts).
 */

import type { CityCode, Project } from "@/lib/db/types";
import type {
  DataSource,
  DataSourceFetchOptions,
  SourceCoverageStatus,
  SourceRegionId,
} from "./types";
import { fetchSocrataRows } from "@/lib/cities/fetch";
import { buildScoredProjects, type RawCityPermit } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";
import { socrataHelpers, type SocrataRow } from "./socrata-generic";
import {
  flushNjParcelCache,
  lookupNjParcel,
  mapPool,
} from "./nj-parcels";
import { isCommercialProject } from "@/lib/marketing/commercial";

const { str } = socrataHelpers;

const DCA_URL =
  process.env.CITY_NJ_DCA_SOCRATA_URL?.trim() ||
  "https://data.nj.gov/resource/w9se-dmra.json";

/** Counties we serve through this adapter (DCA `county` field is UPPERCASE). */
export const NJ_DCA_COUNTIES = [
  "BERGEN",
  "HUDSON",
  "ESSEX",
  "PASSAIC",
  "UNION",
  "MIDDLESEX",
  "MORRIS",
  "MONMOUTH",
  "SOMERSET",
] as const;

export type NjDcaCounty = (typeof NJ_DCA_COUNTIES)[number];

const COUNTY_TO_CITY: Record<NjDcaCounty, CityCode & SourceRegionId> = {
  BERGEN: "bergen",
  HUDSON: "hudson",
  ESSEX: "essex_nj",
  PASSAIC: "passaic",
  UNION: "union_nj",
  MIDDLESEX: "middlesex_nj",
  MORRIS: "morris",
  MONMOUTH: "monmouth",
  SOMERSET: "somerset",
};

export function cityCodeForNjCounty(
  county: string,
): (CityCode & SourceRegionId) | null {
  const key = county.trim().toUpperCase() as NjDcaCounty;
  return COUNTY_TO_CITY[key] ?? null;
}

function parseMoney(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** Keep commercial / mixed / institutional; drop pure residential IRC stock. */
export function isNjDcaCommercialRow(row: SocrataRow): boolean {
  const ug = str(row.usegroup) || "";
  const desc = str(row.usegroupdesc) || "";
  if (/^R-[2345]/i.test(ug)) return false;
  if (/^R5$/i.test(ug)) return false;
  return isCommercialProject(desc, ug, str(row.permittypedesc));
}

export type NjDcaJoined = {
  row: SocrataRow;
  address: string;
  lat: number;
  lng: number;
};

/** Map a geocoded DCA row into the shared permit shape. */
export function mapNjDcaJoined(
  joined: NjDcaJoined,
  city: CityCode,
): RawCityPermit | null {
  const row = joined.row;
  const id =
    str(row.pk) ||
    str(row.recordid) ||
    str(row.permitno) ||
    [str(row.comu), str(row.block), str(row.lot), str(row.permitdate)]
      .filter(Boolean)
      .join("-");
  if (!id) return null;
  if (!joined.address || !Number.isFinite(joined.lat) || !Number.isFinite(joined.lng)) {
    return null;
  }
  return {
    id: `nj-dca-${id}`,
    address: joined.address,
    latitude: joined.lat,
    longitude: joined.lng,
    zip: null,
    borough: str(row.muniname) || str(row.county) || city,
    description:
      [str(row.permittypedesc), str(row.censusdesc), str(row.usegroupdesc)]
        .filter(Boolean)
        .join(" — ") || null,
    permitType: str(row.permittypedesc) || str(row.permittype),
    workType: str(row.censusdesc),
    status: str(row.permitstatusdesc) || str(row.status),
    estimatedJobCost: parseMoney(row.constcost),
    filingDate: str(row.permitdate),
    occupancy: str(row.usegroupdesc),
    buildingType: str(row.usegroup),
    sourceDataset: "nj-dca-w9se-dmra",
  };
}

export type NjDcaFetchStats = {
  dcaRows: number;
  commercialRows: number;
  matched: number;
  matchRate: number;
};

async function fetchCountyDcaRows(
  county: NjDcaCounty,
  days: number,
  limit = 400,
): Promise<SocrataRow[]> {
  const since = new Date(Date.now() - days * 86400000)
    .toISOString()
    .slice(0, 10);
  // Cost floor ~$100k; exclude obvious residential use groups in SoQL when possible.
  const where = [
    `county='${county}'`,
    `permitdate>='${since}'`,
    `constcost>'100000'`,
    `upper(usegroup) not like 'R-2%'`,
    `upper(usegroup) not like 'R-3%'`,
    `upper(usegroup) not like 'R-4%'`,
    `upper(usegroup) not like 'R-5%'`,
  ].join(" AND ");

  return fetchSocrataRows(
    DCA_URL,
    {
      $order: "permitdate DESC",
      $where: where,
    },
    { limit, tokenEnv: "NJ_SOCRATA_APP_TOKEN" },
  );
}

async function geocodeDcaRows(
  rows: SocrataRow[],
): Promise<{ joined: NjDcaJoined[]; stats: Omit<NjDcaFetchStats, "matchRate"> }> {
  const commercial = rows.filter(isNjDcaCommercialRow);
  const results = await mapPool(commercial, 6, async (row) => {
    const mun = str(row.comu) || str(row.treasurycode);
    const block = str(row.block);
    const lot = str(row.lot);
    if (!mun || !block || !lot) return null;
    const hit = await lookupNjParcel(mun, block, lot);
    if (!hit) return null;
    return {
      row,
      address: hit.address,
      lat: hit.lat,
      lng: hit.lng,
    } satisfies NjDcaJoined;
  });
  await flushNjParcelCache();
  const joined = results.filter((r): r is NjDcaJoined => r != null);
  return {
    joined,
    stats: {
      dcaRows: rows.length,
      commercialRows: commercial.length,
      matched: joined.length,
    },
  };
}

export type NjDcaSourceOpts = {
  id: CityCode & SourceRegionId;
  name: string;
  county: NjDcaCounty;
  countyLabel: string;
  /** Override live/limited after first sync if desired */
  status?: SourceCoverageStatus;
};

/**
 * Build a live (or limited) DataSource for one NJ county via DCA + parcels.
 */
export function createNjDcaCountySource(opts: NjDcaSourceOpts): DataSource {
  const status = opts.status ?? "live";
  return {
    meta: {
      id: opts.id,
      name: opts.name,
      county: opts.countyLabel,
      state: "NJ",
      status,
      description:
        "Live NJ DCA permits (w9se-dmra) geocoded via statewide parcel centroids.",
    },
    async fetchProjects(fetchOpts: DataSourceFetchOptions = {}): Promise<Project[]> {
      const days = fetchOpts.days ?? 90;
      const rows = await fetchCountyDcaRows(opts.county, days);
      const { joined, stats } = await geocodeDcaRows(rows);
      const matchRate =
        stats.commercialRows > 0
          ? stats.matched / stats.commercialRows
          : 0;
      if (stats.commercialRows > 0 && matchRate < 0.6) {
        console.warn(
          `[nj-dca] ${opts.county} parcel match rate ${(matchRate * 100).toFixed(1)}% (limited)`,
          stats,
        );
      }
      const permits = joined
        .map((j) => mapNjDcaJoined(j, opts.id))
        .filter((p): p is RawCityPermit => p != null);
      const projects = buildScoredProjects(opts.id, permits);
      await replaceProjects(projects, [], { cities: [opts.id] });
      return projects;
    },
  };
}

export const bergenSource = createNjDcaCountySource({
  id: "bergen",
  name: "Bergen",
  county: "BERGEN",
  countyLabel: "Bergen County",
});

export const hudsonSource = createNjDcaCountySource({
  id: "hudson",
  name: "Hudson",
  county: "HUDSON",
  countyLabel: "Hudson County",
});

export const essexNjSource = createNjDcaCountySource({
  id: "essex_nj",
  name: "Essex",
  county: "ESSEX",
  countyLabel: "Essex County",
});

export const passaicSource = createNjDcaCountySource({
  id: "passaic",
  name: "Passaic",
  county: "PASSAIC",
  countyLabel: "Passaic County",
});

export const unionNjSource = createNjDcaCountySource({
  id: "union_nj",
  name: "Union",
  county: "UNION",
  countyLabel: "Union County",
});

export const middlesexNjSource = createNjDcaCountySource({
  id: "middlesex_nj",
  name: "Middlesex",
  county: "MIDDLESEX",
  countyLabel: "Middlesex County",
});

export const morrisSource = createNjDcaCountySource({
  id: "morris",
  name: "Morris",
  county: "MORRIS",
  countyLabel: "Morris County",
});

export const monmouthSource = createNjDcaCountySource({
  id: "monmouth",
  name: "Monmouth",
  county: "MONMOUTH",
  countyLabel: "Monmouth County",
});

export const somersetSource = createNjDcaCountySource({
  id: "somerset",
  name: "Somerset",
  county: "SOMERSET",
  countyLabel: "Somerset County",
});

/** Exported for diagnostics / match-rate scripts. */
export async function diagnoseNjCounty(
  county: NjDcaCounty,
  days = 90,
): Promise<NjDcaFetchStats & { sample: NjDcaJoined | null }> {
  const rows = await fetchCountyDcaRows(county, days, 80);
  const { joined, stats } = await geocodeDcaRows(rows);
  return {
    ...stats,
    matchRate:
      stats.commercialRows > 0 ? stats.matched / stats.commercialRows : 0,
    sample: joined[0] ?? null,
  };
}
