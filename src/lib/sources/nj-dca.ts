/**
 * NJ DCA Construction Reporter (Socrata w9se-dmra) → projects via parcel join.
 *
 * DCA rows have municipality / block / lot / cost but no address or coordinates.
 * We geocode through the statewide cadastral parcel layer (see nj-parcels.ts).
 *
 * Window: last 365 days relative to the dataset's newest *non-future* permitdate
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
import { isValidStandardCoord } from "@/lib/data/standard";
import { replaceProjects } from "@/lib/db/store";
import { socrataHelpers, type SocrataRow } from "./socrata-generic";
import {
  flushNjParcelCache,
  lookupNjParcelsBatch,
  njMunicipalityCodeCandidates,
} from "./nj-parcels";
import { isCommercialProject } from "@/lib/marketing/commercial";
import { recordCitySync } from "@/lib/map/sync-status";

const { str } = socrataHelpers;

const DCA_URL =
  process.env.CITY_NJ_DCA_SOCRATA_URL?.trim() ||
  "https://data.nj.gov/resource/w9se-dmra.json";

/** Default window once dataset-as-of is known. */
export const NJ_DCA_WINDOW_DAYS = 365;

/** Cost floor — sign-relevant fit-outs often sit under $100K. */
export const NJ_DCA_MIN_COST = 25_000;

/** Per-county ingest cap (CLI / Actions have no serverless time limit). */
export const NJ_DCA_ROW_CAP = 2000;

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

/**
 * Keep non-residential groups (A B E F H I M S U) and mixed use.
 * Only drop R-3 / R-4 and one- / two-family stock.
 */
export function isNjDcaCommercialRow(row: SocrataRow): boolean {
  const ug = str(row.usegroup) || "";
  const desc = str(row.usegroupdesc) || "";
  if (/^R-[34]\b/i.test(ug) || /^R-[34]/i.test(ug)) return false;
  if (/one[-\s]?family|two[-\s]?family|1[-\s]?family|2[-\s]?family/i.test(desc)) {
    return false;
  }
  // Explicit non-residential letter groups always keep
  if (/^[ABEFHIMSU]\b/i.test(ug) || /^[ABEFHIMSU]$/i.test(ug)) return true;
  if (/mixed/i.test(desc) || /mixed/i.test(ug)) return true;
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
  limit = NJ_DCA_ROW_CAP,
  minCost = NJ_DCA_MIN_COST,
): Promise<SocrataRow[]> {
  const where = [
    `county='${county}'`,
    `permitdate>='${since}'`,
    `permitdate<='${todayIso()}'`,
    `constcost>${minCost}`,
    // Drop only R-3 / R-4 at the SQL layer; R-2 multifamily can be sign-relevant.
    `upper(usegroup) not like 'R-3%'`,
    `upper(usegroup) not like 'R-4%'`,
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
  const deadline =
    opts.budgetMs != null ? Date.now() + Math.max(1_000, opts.budgetMs) : null;

  // Soft budget: only attempt a prefix so web requests still leave some dots.
  let slice = commercial;
  let remaining = 0;
  let partial = false;
  if (deadline) {
    // ~80 rows ≈ old per-row budget; batch is faster so allow more.
    const maxUnderBudget = 400;
    if (commercial.length > maxUnderBudget) {
      slice = commercial.slice(0, maxUnderBudget);
      remaining = commercial.length - maxUnderBudget;
      partial = true;
    }
  }

  const keys = slice.map((row) => {
    const comu = str(row.comu);
    const treasury = str(row.treasurycode);
    return {
      munCodes: njMunicipalityCodeCandidates(comu, treasury),
      block: str(row.block) || "",
      lot: str(row.lot) || "",
    };
  });

  const hits = await lookupNjParcelsBatch(keys);
  const joined: NjDcaJoined[] = [];
  for (let i = 0; i < slice.length; i++) {
    const hit = hits[i];
    if (!hit) continue;
    joined.push({
      row: slice[i]!,
      address: hit.address,
      lat: hit.lat,
      lng: hit.lng,
    });
  }

  await flushNjParcelCache();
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

export type NjFunnelStage = {
  stage: string;
  count: number;
};

/**
 * Count rows remaining after each filter stage (no persist).
 * Used by `npm run sync:cities -- --funnel`.
 */
export async function funnelNjCounty(
  county: NjDcaCounty,
  days = NJ_DCA_WINDOW_DAYS,
): Promise<{
  county: NjDcaCounty;
  newestPermitDate: string;
  windowStart: string;
  stages: NjFunnelStage[];
}> {
  const asOf = (await getNjDatasetAsOf(county)) ?? todayIso();
  const since = daysBefore(asOf, days);

  async function countWhere(extra: string): Promise<number> {
    const where = [
      `county='${county}'`,
      `permitdate>='${since}'`,
      `permitdate<='${todayIso()}'`,
      extra,
    ]
      .filter(Boolean)
      .join(" AND ");
    const r = await fetchSocrataRows(
      DCA_URL,
      { $select: "count(*) as c", $where: where },
      { limit: 1, tokenEnv: "NJ_SOCRATA_APP_TOKEN" },
    );
    return Number(r[0]?.c ?? r[0]?.count ?? 0);
  }

  const inWindow = await countWhere("");
  const afterCost = await countWhere(`constcost>${NJ_DCA_MIN_COST}`);
  const afterUseGroup = await countWhere(
    `constcost>${NJ_DCA_MIN_COST} AND upper(usegroup) not like 'R-3%' AND upper(usegroup) not like 'R-4%'`,
  );

  // Pull capped set; parcel stage samples commercial rows so --funnel stays fast.
  const rows = await fetchCountyDcaRows(county, since, NJ_DCA_ROW_CAP);
  const commercial = rows.filter(isNjDcaCommercialRow);
  const sample = commercial.slice(0, 250);
  const { joined } = await geocodeDcaRows(sample, { concurrency: 4 });
  // geocodeDcaRows re-filters commercial — pass sample that is already filtered
  // by overriding via raw rows that are the sample only:
  const city = COUNTY_TO_CITY[county];
  const inBounds = joined.filter((j) =>
    isValidStandardCoord(j.lat, j.lng, city),
  );
  const permits = inBounds
    .map((j) => mapNjDcaJoined(j, city))
    .filter((p): p is RawCityPermit => p != null);
  const { projects } = buildScoredProjects(city, permits, { dataAsOf: asOf });

  // Extrapolate parcel/final from sample match rate when we subsampled.
  const sampleRate =
    sample.length > 0 ? joined.length / sample.length : 0;
  const estParcel =
    commercial.length <= sample.length
      ? joined.length
      : Math.round(commercial.length * sampleRate);
  const sampleFinalRate =
    joined.length > 0 ? projects.length / joined.length : 0;
  const estFinal =
    commercial.length <= sample.length
      ? projects.length
      : Math.round(estParcel * sampleFinalRate);

  return {
    county,
    newestPermitDate: asOf,
    windowStart: since,
    stages: [
      { stage: "dca_in_window", count: inWindow },
      { stage: `after_cost_gt_${NJ_DCA_MIN_COST}`, count: afterCost },
      { stage: "after_use_group_sql", count: afterUseGroup },
      { stage: "fetched_capped", count: rows.length },
      { stage: "after_isNjDcaCommercialRow", count: commercial.length },
      {
        stage: "after_parcel_match",
        count: estParcel,
      },
      {
        stage: "after_bounds_check",
        count:
          commercial.length <= sample.length
            ? inBounds.length
            : Math.round(
                estParcel *
                  (joined.length > 0 ? inBounds.length / joined.length : 0),
              ),
      },
      { stage: "final_projects", count: estFinal },
    ],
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
        $where: `county='${county}' AND permitdate>='${s}' AND permitdate<='${todayIso()}' AND constcost>${NJ_DCA_MIN_COST}`,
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
