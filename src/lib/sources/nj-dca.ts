/**
 * NJ DCA Construction Reporter (Socrata w9se-dmra) → projects via parcel join.
 *
 * DCA rows have municipality / block / lot / cost but no address or coordinates.
 * We geocode through the statewide cadastral parcel layer (see nj-parcels.ts).
 *
 * Window: last 180 days relative to the dataset's newest *non-future* permitdate
 * (the feed contains rare far-future typos that would empty a naive "newest" window).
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
  lookupNjParcelCodes,
  mapPool,
} from "./nj-parcels";
import { isCommercialProject } from "@/lib/marketing/commercial";
import { recordCitySync } from "@/lib/map/sync-status";

const { str } = socrataHelpers;

const DCA_URL =
  process.env.CITY_NJ_DCA_SOCRATA_URL?.trim() ||
  "https://data.nj.gov/resource/w9se-dmra.json";

/** Default window once dataset-as-of is known. */
export const NJ_DCA_WINDOW_DAYS = 180;

/** Soft budget for web/serverless invocations (parcel joins are slow). */
export const NJ_WEB_BUDGET_MS = 12_000;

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

export function njCountyForCityCode(city: string): NjDcaCounty | null {
  const entry = Object.entries(COUNTY_TO_CITY).find(([, c]) => c === city);
  return (entry?.[0] as NjDcaCounty | undefined) ?? null;
}

function parseMoney(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysBefore(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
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
  const permitDate = str(row.permitdate);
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
    filingDate: permitDate,
    occupancy: str(row.usegroupdesc),
    buildingType: str(row.usegroup),
    sourceDataset: "nj-dca-w9se-dmra",
  };
}

/** Human label for NJ cards: "Permit issued Oct 2026". */
export function formatNjPermitIssued(iso: string | null | undefined): string | null {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return null;
    const label = new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(d);
    return `Permit issued ${label}`;
  } catch {
    return null;
  }
}

export type NjDcaFetchStats = {
  dcaRows: number;
  commercialRows: number;
  matched: number;
  matchRate: number;
  newestPermitDate: string | null;
  windowStart: string | null;
  partial: boolean;
  remaining: number;
};

/**
 * Newest permitdate that is not in the future (dataset has rare 209x typos).
 */
export async function getNjDatasetAsOf(
  county: NjDcaCounty,
): Promise<string | null> {
  const today = todayIso();
  const rows = await fetchSocrataRows(
    DCA_URL,
    {
      $select: "max(permitdate) as newest",
      $where: `county='${county}' AND permitdate<='${today}'`,
    },
    { limit: 1, tokenEnv: "NJ_SOCRATA_APP_TOKEN" },
  );
  const raw = rows[0]?.newest ?? rows[0]?.permitdate;
  if (!raw) return null;
  return String(raw).slice(0, 10);
}

async function fetchCountyDcaRows(
  county: NjDcaCounty,
  since: string,
  limit = 400,
): Promise<SocrataRow[]> {
  const where = [
    `county='${county}'`,
    `permitdate>='${since}'`,
    `permitdate<='${todayIso()}'`,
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

export type GeocodeOpts = {
  /** Soft deadline; when hit, return partial matches so far. */
  budgetMs?: number;
  concurrency?: number;
};

async function geocodeDcaRows(
  rows: SocrataRow[],
  opts: GeocodeOpts = {},
): Promise<{
  joined: NjDcaJoined[];
  stats: Omit<NjDcaFetchStats, "matchRate" | "newestPermitDate" | "windowStart">;
}> {
  const commercial = rows.filter(isNjDcaCommercialRow);
  const concurrency = opts.concurrency ?? 6;
  const deadline =
    opts.budgetMs != null ? Date.now() + Math.max(1_000, opts.budgetMs) : null;

  let remaining = 0;
  let partial = false;

  const results = await mapPool(commercial, concurrency, async (row) => {
    if (deadline && Date.now() > deadline) {
      partial = true;
      remaining += 1;
      return null;
    }
    const comu = str(row.comu);
    const treasury = str(row.treasurycode);
    const block = str(row.block);
    const lot = str(row.lot);
    if ((!comu && !treasury) || !block || !lot) return null;
    const hit = await lookupNjParcelCodes([comu, treasury], block, lot);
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
      partial,
      remaining,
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

export type NjDcaFetchResult = {
  projects: Project[];
  stats: NjDcaFetchStats;
};

/**
 * Fetch + geocode + persist one county. Prefer `budgetMs` on web requests;
 * omit it (or pass a large value) from CLI / GitHub Actions.
 */
export async function syncNjDcaCounty(
  opts: NjDcaSourceOpts,
  fetchOpts: DataSourceFetchOptions & GeocodeOpts = {},
): Promise<NjDcaFetchResult> {
  const windowDays = fetchOpts.days ?? NJ_DCA_WINDOW_DAYS;
  const asOf = (await getNjDatasetAsOf(opts.county)) ?? todayIso();
  const since = daysBefore(asOf, windowDays);
  const rows = await fetchCountyDcaRows(opts.county, since);
  const { joined, stats } = await geocodeDcaRows(rows, {
    budgetMs: fetchOpts.budgetMs,
    concurrency: fetchOpts.concurrency,
  });
  const matchRate =
    stats.commercialRows > 0 ? stats.matched / stats.commercialRows : 0;
  const fullStats: NjDcaFetchStats = {
    ...stats,
    matchRate,
    newestPermitDate: asOf,
    windowStart: since,
  };

  if (stats.commercialRows > 0 && matchRate < 0.6) {
    console.warn(
      `[nj-dca] ${opts.county} parcel match rate ${(matchRate * 100).toFixed(1)}% (limited)`,
      fullStats,
    );
  }

  const permits = joined
    .map((j) => mapNjDcaJoined(j, opts.id))
    .filter((p): p is RawCityPermit => p != null);
  const { projects, dropped } = buildScoredProjects(opts.id, permits, {
    dataAsOf: fullStats.newestPermitDate,
  });

  // Persist whatever we matched so a killed / partial run still leaves dots.
  if (projects.length > 0) {
    await replaceProjects(projects, [], { cities: [opts.id] });
  }

  await recordCitySync(opts.id, {
    ok: !fullStats.partial || projects.length > 0,
    count: projects.length,
    error: fullStats.partial
      ? `partial: ${fullStats.remaining} lookups remaining`
      : null,
    matchRate: fullStats.matchRate,
    newestPermitDate: fullStats.newestPermitDate,
    partial: fullStats.partial,
    remaining: fullStats.remaining,
    dropped,
  });

  return { projects, stats: fullStats };
}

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
      // Web/auto-sync: soft budget. CLI can pass days without budget via syncNjDcaCounty.
      const { projects, stats } = await syncNjDcaCounty(opts, {
        ...fetchOpts,
        days: fetchOpts.days ?? NJ_DCA_WINDOW_DAYS,
        budgetMs: NJ_WEB_BUDGET_MS,
      });
      if (stats.partial && projects.length === 0) {
        throw new Error(
          `NJ ${opts.county} sync timed out before any parcel matches (remaining=${stats.remaining})`,
        );
      }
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

export const NJ_DCA_SOURCES: Record<
  string,
  { source: DataSource; opts: NjDcaSourceOpts }
> = {
  bergen: {
    source: bergenSource,
    opts: {
      id: "bergen",
      name: "Bergen",
      county: "BERGEN",
      countyLabel: "Bergen County",
    },
  },
  hudson: {
    source: hudsonSource,
    opts: {
      id: "hudson",
      name: "Hudson",
      county: "HUDSON",
      countyLabel: "Hudson County",
    },
  },
  essex_nj: {
    source: essexNjSource,
    opts: {
      id: "essex_nj",
      name: "Essex",
      county: "ESSEX",
      countyLabel: "Essex County",
    },
  },
  passaic: {
    source: passaicSource,
    opts: {
      id: "passaic",
      name: "Passaic",
      county: "PASSAIC",
      countyLabel: "Passaic County",
    },
  },
  union_nj: {
    source: unionNjSource,
    opts: {
      id: "union_nj",
      name: "Union",
      county: "UNION",
      countyLabel: "Union County",
    },
  },
  middlesex_nj: {
    source: middlesexNjSource,
    opts: {
      id: "middlesex_nj",
      name: "Middlesex",
      county: "MIDDLESEX",
      countyLabel: "Middlesex County",
    },
  },
  morris: {
    source: morrisSource,
    opts: {
      id: "morris",
      name: "Morris",
      county: "MORRIS",
      countyLabel: "Morris County",
    },
  },
  monmouth: {
    source: monmouthSource,
    opts: {
      id: "monmouth",
      name: "Monmouth",
      county: "MONMOUTH",
      countyLabel: "Monmouth County",
    },
  },
  somerset: {
    source: somersetSource,
    opts: {
      id: "somerset",
      name: "Somerset",
      county: "SOMERSET",
      countyLabel: "Somerset County",
    },
  },
};

/** Exported for diagnostics / match-rate scripts. */
export async function diagnoseNjCounty(
  county: NjDcaCounty,
  days = NJ_DCA_WINDOW_DAYS,
): Promise<
  NjDcaFetchStats & {
    sample: NjDcaJoined | null;
    samples: NjDcaJoined[];
    counts: { d90: number; d180: number; d365: number };
  }
> {
  const asOf = (await getNjDatasetAsOf(county)) ?? todayIso();
  const since = daysBefore(asOf, days);
  const rows = await fetchCountyDcaRows(county, since, 80);
  const { joined, stats } = await geocodeDcaRows(rows, { concurrency: 4 });

  async function countSince(d: number): Promise<number> {
    const s = daysBefore(asOf, d);
    const r = await fetchSocrataRows(
      DCA_URL,
      {
        $select: "count(*) as c",
        $where: `county='${county}' AND permitdate>='${s}' AND permitdate<='${todayIso()}' AND constcost>'100000'`,
      },
      { limit: 1, tokenEnv: "NJ_SOCRATA_APP_TOKEN" },
    );
    return Number(r[0]?.c ?? r[0]?.count ?? 0);
  }

  const [d90, d180, d365] = await Promise.all([
    countSince(90),
    countSince(180),
    countSince(365),
  ]);

  return {
    ...stats,
    matchRate:
      stats.commercialRows > 0 ? stats.matched / stats.commercialRows : 0,
    newestPermitDate: asOf,
    windowStart: since,
    sample: joined[0] ?? null,
    samples: joined.slice(0, 3),
    counts: { d90, d180, d365 },
  };
}
