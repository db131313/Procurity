/**
 * Honest "new business signal" rows from open licence / registry data.
 * Never labeled as building permits in score reasons or jobType.
 */

import type { CityCode, Project } from "@/lib/db/types";
import type { RawCityPermit } from "@/lib/cities/score-permits";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { classifyUse } from "@/lib/data/commercial-use";
import {
  geocodeAddress,
  flushGeocodeCache,
  type GeocodeInput,
} from "@/lib/geo/census-geocode";
import {
  assertNyParcelService,
  flushParcelCache,
  lookupNyParcel,
} from "@/lib/sources/ny-parcels";
import { fetchSocrataRows } from "@/lib/cities/fetch";
import { socrataHelpers, type SocrataRow } from "@/lib/sources/socrata-generic";
import {
  scoreHistogram,
  scoreSignalProject,
} from "@/lib/scoring/signal";

const { str, num } = socrataHelpers;

export type SignalStats = {
  fetched: number;
  withCoords: number;
  geocoded: number;
  geocodeMiss: number;
  parcelKept: number;
  parcelDropped: number;
  parcelSkipped: number;
  classifyDropped: number;
  staleDropped: number;
  kept: number;
  monthsWindow: number;
  where: string;
  url: string;
  sampleRaw: SocrataRow[];
  expectedFields: string[];
  missingFields: string[];
  /** Score bucket counts after signal scoring (for sync logs / PR). */
  scoreHistogram: Record<string, number>;
};

export const NY_SLA_URL = "https://data.ny.gov/resource/9s3h-dpkz.json";
export const CT_LIQUOR_URL = "https://data.ct.gov/resource/gwv2-eswx.json";

export const NY_SLA_EXPECTED_FIELDS = [
  "licensepermitid",
  "premisescounty",
  "actualaddressofpremises",
  "originalissuedate",
  "zipcode",
  "georeference",
  "description",
] as const;

export const CT_LIQUOR_EXPECTED_FIELDS = [
  "credential",
  "permit_address",
  "permit_city",
  "status",
  "effective_date",
] as const;

/** Commercial-by-nature SLA premise types (Nassau licence-class gate). */
const NASSAU_COMMERCIAL_TYPES =
  /restaurant|bar\b|hotel|motel|liquor\s*store|wine\s*store|grocery|food\s*&\s*beverage|club\b|catering|drugstore|drug\s*store|wholesale|importer|tavern|brewery|winery|distiller|cabaret|night\s*club|stadium|arena|bowling|retail|deli|market/i;

const NASSAU_DROP_TYPES = /\bhome\b|\bfarm\b|residential|unknown/i;

function monthsAgoIso(months: number): string {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

function formatMonYear(iso: string | null | undefined): string {
  if (!iso) return "unknown date";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) {
    const m = String(iso).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
      return formatMonYear(
        `${m[3]}-${m[1]!.padStart(2, "0")}-${m[2]!.padStart(2, "0")}`,
      );
    }
    return "unknown date";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function coordsFromGeoreference(row: SocrataRow): { lat: number; lng: number } | null {
  const geo = row.georeference as
    | { type?: string; coordinates?: [number, number] }
    | undefined;
  const lng = num(geo?.coordinates?.[0]);
  const lat = num(geo?.coordinates?.[1]);
  if (lat == null || lng == null) return null;
  return { lat, lng };
}

function missingFields(
  rows: SocrataRow[],
  expected: readonly string[],
): string[] {
  if (!rows.length) return [...expected];
  const keys = new Set(Object.keys(rows[0]!));
  return expected.filter((f) => !keys.has(f));
}

export function isNassauCommercialLicense(description: string | null | undefined): boolean {
  const d = String(description || "");
  if (!d.trim()) return false;
  // Home / farm / residential always lose — even if "winery" etc. also matches.
  if (NASSAU_DROP_TYPES.test(d)) return false;
  return NASSAU_COMMERCIAL_TYPES.test(d);
}

export function mapNySlaRowToRaw(
  row: SocrataRow,
  _city: CityCode,
  coords: { lat: number; lng: number },
): RawCityPermit | null {
  const id = str(row.licensepermitid) || str(row.legacyserialnumber);
  const address = str(row.actualaddressofpremises);
  if (!id || !address) return null;
  const issued =
    str(row.originalissuedate) ||
    str(row.lastissuedate) ||
    str(row.effectivedate);
  const desc = [
    str(row.dba) || str(row.legalname),
    str(row.description),
    `Signal: NY State Liquor Authority license, licensed ${formatMonYear(issued)}. Not a building permit.`,
  ]
    .filter(Boolean)
    .join(" — ");
  return {
    id: `ny-sla-${id}`,
    address,
    latitude: coords.lat,
    longitude: coords.lng,
    zip: str(row.zipcode),
    borough: str(row.city) || str(row.premisescounty),
    description: desc,
    permitType: "New business signal",
    workType: str(row.description) || "Liquor license",
    status: "Active",
    estimatedJobCost: null,
    filingDate: issued,
    occupancy: "Commercial",
    buildingType: str(row.description) || "Commercial",
    ownerName: str(row.legalname),
    sourceDataset: "ny-sla-licenses",
  };
}

export function mapCtLiquorRowToRaw(
  row: SocrataRow,
  coords: { lat: number; lng: number },
): RawCityPermit | null {
  const id = str(row.credential);
  const address = str(row.permit_address) || str(row.backer_address);
  if (!id || !address) return null;
  const issued = str(row.effective_date);
  let iso = issued;
  const m = issued?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    iso = `${m[3]}-${m[1]!.padStart(2, "0")}-${m[2]!.padStart(2, "0")}`;
  }
  const desc = [
    str(row.dba) || str(row.backer),
    str(row.credential),
    `Signal: CT liquor permit, licensed ${formatMonYear(iso)}. Not a building permit.`,
  ]
    .filter(Boolean)
    .join(" — ");
  return {
    id: `ct-liq-${id}`,
    address,
    latitude: coords.lat,
    longitude: coords.lng,
    zip: str(row.permit_zip) || str(row.backer_zip),
    borough: str(row.permit_city) || "Stamford",
    description: desc,
    permitType: "New business signal",
    workType: "Liquor permit",
    status: str(row.status) || "Active",
    estimatedJobCost: null,
    filingDate: iso,
    occupancy: "Commercial",
    buildingType: "Commercial",
    ownerName: str(row.backer),
    sourceDataset: "ct-liquor-permits",
  };
}

async function resolveCoords(
  rowCoords: { lat: number; lng: number } | null,
  geoInput: GeocodeInput,
  stats: SignalStats,
): Promise<{ lat: number; lng: number } | null> {
  if (rowCoords) {
    stats.withCoords += 1;
    return rowCoords;
  }
  const hit = await geocodeAddress(geoInput);
  if (!hit) {
    stats.geocodeMiss += 1;
    return null;
  }
  stats.geocoded += 1;
  return { lat: hit.lat, lng: hit.lng };
}

function emptyStats(url: string, where: string, months: number): SignalStats {
  return {
    fetched: 0,
    withCoords: 0,
    geocoded: 0,
    geocodeMiss: 0,
    parcelKept: 0,
    parcelDropped: 0,
    parcelSkipped: 0,
    classifyDropped: 0,
    staleDropped: 0,
    kept: 0,
    monthsWindow: months,
    where,
    url,
    sampleRaw: [],
    expectedFields: [],
    missingFields: [],
    scoreHistogram: scoreHistogram([]),
  };
}

/**
 * Re-score buildScoredProjects output with the signal model (age → phase,
 * licence-class occupancy, 90+ cap). Drops licences older than 180 days.
 */
export function applySignalScores(
  projects: Project[],
  opts: {
    hasCommercialParcelMatch?: boolean;
    leadReason: (p: Project) => string;
    secondaryReason: string;
  },
): { projects: Project[]; staleDropped: number; histogram: Record<string, number> } {
  const out: Project[] = [];
  const scores: number[] = [];
  let staleDropped = 0;
  for (const p of projects) {
    const licenceDescription =
      p.buildingType ||
      p.occupancy ||
      p.description ||
      "";
    const scored = scoreSignalProject({
      issuedAt: p.filingDate || p.lastActivityAt,
      licenceDescription,
      hasCommercialParcelMatch: opts.hasCommercialParcelMatch,
    });
    if (scored.droppedStale) {
      staleDropped += 1;
      continue;
    }
    scores.push(scored.score);
    out.push({
      ...p,
      jobType: "New business signal",
      phase: scored.phase,
      phaseConfidence: scored.phaseConfidence,
      score: scored.score,
      scoreConfidence: scored.scoreConfidence,
      estValueLow: scored.estValueLow,
      estValueHigh: scored.estValueHigh,
      buyingWindowEstimate: scored.buyingWindowEstimate,
      scoreReasons: [
        opts.leadReason(p),
        opts.secondaryReason,
        ...scored.scoreReasons,
      ],
      isCommercial: true,
      useClass: "commercial",
    });
  }
  return {
    projects: out,
    staleDropped,
    histogram: scoreHistogram(scores),
  };
}

/**
 * NY SLA active licenses for one county → scored signal projects.
 */
export async function fetchNySlaSignals(
  city: "nassau" | "suffolk" | "westchester",
  opts?: {
    limit?: number;
    months?: number;
    skipNetworkParcel?: boolean;
    diagnose?: boolean;
  },
): Promise<{ projects: Project[]; stats: SignalStats }> {
  const county =
    city === "nassau" ? "Nassau" : city === "suffolk" ? "Suffolk" : "Westchester";
  let months = opts?.months ?? 24;
  let since = monthsAgoIso(months);
  let where = `premisescounty='${county}' AND originalissuedate >= '${since}'`;
  const limit = opts?.limit ?? 800;
  const stats = emptyStats(NY_SLA_URL, where, months);
  stats.expectedFields = [...NY_SLA_EXPECTED_FIELDS];

  let rows = await fetchSocrataRows(
    NY_SLA_URL,
    { $order: "originalissuedate DESC", $where: where },
    { limit, throwOnError: true },
  );

  // If 12-month default was used and too thin, callers may widen; we default 24.
  if (rows.length < 25 && months < 24) {
    months = 24;
    since = monthsAgoIso(months);
    where = `premisescounty='${county}' AND originalissuedate >= '${since}'`;
    stats.monthsWindow = months;
    stats.where = where;
    rows = await fetchSocrataRows(
      NY_SLA_URL,
      { $order: "originalissuedate DESC", $where: where },
      { limit, throwOnError: true },
    );
  }

  stats.fetched = rows.length;
  stats.sampleRaw = rows.slice(0, 3);
  stats.missingFields = missingFields(rows, NY_SLA_EXPECTED_FIELDS);
  if (rows.length === 0) {
    throw new Error(
      `NY SLA returned 0 rows for ${county} where=${where} url=${NY_SLA_URL}`,
    );
  }
  if (stats.missingFields.length) {
    throw new Error(
      `NY SLA missing expected fields: ${stats.missingFields.join(", ")}`,
    );
  }

  if (city !== "nassau" && !opts?.skipNetworkParcel) {
    await assertNyParcelService();
  }

  type Located = { row: SocrataRow; coords: { lat: number; lng: number } };
  const located: Located[] = [];
  for (const row of rows) {
    if (city === "nassau" && !isNassauCommercialLicense(str(row.description))) {
      stats.classifyDropped += 1;
      continue;
    }
    const existing = coordsFromGeoreference(row);
    const coords = await resolveCoords(
      existing,
      {
        street: str(row.actualaddressofpremises) || "",
        city: str(row.city),
        state: "NY",
        zip: str(row.zipcode),
      },
      stats,
    );
    if (!coords) continue;
    located.push({ row, coords });
  }

  const raw: RawCityPermit[] = [];
  const concurrency = 6;
  for (let i = 0; i < located.length; i += concurrency) {
    const chunk = located.slice(i, i + concurrency);
    const results = await Promise.all(
      chunk.map(async ({ row, coords }) => {
        if (city === "nassau") {
          stats.parcelSkipped += 1;
          return { row, coords, keep: true as boolean };
        }
        const parcel = await lookupNyParcel(coords.lat, coords.lng, {
          skipNetwork: opts?.skipNetworkParcel,
          distanceMeters: 30,
        });
        if (!parcel || !parcel.commercial) {
          stats.parcelDropped += 1;
          return { row, coords, keep: false };
        }
        stats.parcelKept += 1;
        return { row, coords, keep: true };
      }),
    );
    for (const r of results) {
      if (!r.keep) continue;
      const mapped = mapNySlaRowToRaw(r.row, city, r.coords);
      if (!mapped) continue;
      const use = classifyUse({
        occupancy: mapped.occupancy,
        buildingType: mapped.buildingType,
        description: mapped.description,
        permitType: mapped.permitType,
        workType: mapped.workType,
      });
      if (!use.keep) {
        stats.classifyDropped += 1;
        continue;
      }
      raw.push(mapped);
    }
  }

  await flushGeocodeCache();
  await flushParcelCache();

  const { projects } = buildScoredProjects(city, raw);
  // Suffolk/Westchester require a commercial parcel hit; Nassau uses licence class only.
  const hasParcel = city !== "nassau";
  const scored = applySignalScores(projects, {
    hasCommercialParcelMatch: hasParcel,
    leadReason: (p) =>
      `New liquor license licensed at this commercial address on ${formatMonYear(p.filingDate)}`,
    secondaryReason:
      "Signal: NY State Liquor Authority — not a building permit",
  });
  stats.staleDropped = scored.staleDropped;
  stats.scoreHistogram = scored.histogram;
  stats.kept = scored.projects.length;
  console.log(
    `[${city}] signal score histogram`,
    JSON.stringify(scored.histogram),
    `staleDropped=${scored.staleDropped}`,
  );
  return { projects: scored.projects, stats };
}

export async function fetchCtLiquorSignals(
  opts?: { limit?: number; city?: string },
): Promise<{ projects: Project[]; stats: SignalStats }> {
  const cityName = opts?.city ?? "Stamford";
  const limit = opts?.limit ?? 500;
  const where = `upper(status)='ACTIVE' AND upper(permit_city) like '%${cityName.toUpperCase()}%'`;
  const stats = emptyStats(CT_LIQUOR_URL, where, 0);
  stats.expectedFields = [...CT_LIQUOR_EXPECTED_FIELDS];

  const rows = await fetchSocrataRows(
    CT_LIQUOR_URL,
    { $where: where },
    { limit, throwOnError: true },
  );
  stats.fetched = rows.length;
  stats.sampleRaw = rows.slice(0, 3);
  stats.missingFields = missingFields(rows, CT_LIQUOR_EXPECTED_FIELDS);
  stats.parcelSkipped = rows.length;

  if (rows.length === 0) {
    throw new Error(
      `CT liquor returned 0 ACTIVE rows for ${cityName} where=${where}`,
    );
  }
  if (stats.missingFields.length) {
    throw new Error(
      `CT liquor missing expected fields: ${stats.missingFields.join(", ")}`,
    );
  }

  const raw: RawCityPermit[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const street = str(row.permit_address) || str(row.backer_address) || "";
    // Drop PO boxes / pure residential unit strings / registered-agent-looking lines
    if (!street || /\bpo\s*box\b|\bp\.?\s*o\.?\s*box\b/i.test(street)) {
      stats.classifyDropped += 1;
      continue;
    }
    if (
      /apt\b|unit\b|#\s*\d/i.test(street) &&
      !/rd|ave|st|blvd|dr|way|pl\b|ln\b/i.test(street)
    ) {
      stats.classifyDropped += 1;
      continue;
    }
    const cred = str(row.credential) || "";
    const dedupeKey = `${cred}|${street.toUpperCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const coords = await resolveCoords(
      null,
      {
        street,
        city: cityName,
        state: "CT",
        zip: str(row.permit_zip) || str(row.backer_zip),
      },
      stats,
    );
    if (!coords) continue;
    const mapped = mapCtLiquorRowToRaw(row, coords);
    if (!mapped) continue;
    const use = classifyUse({
      occupancy: mapped.occupancy,
      buildingType: mapped.buildingType,
      description: mapped.description,
      permitType: mapped.permitType,
    });
    if (!use.keep) {
      stats.classifyDropped += 1;
      continue;
    }
    raw.push(mapped);
  }

  await flushGeocodeCache();
  const { projects } = buildScoredProjects("fairfield_ct", raw);
  const scored = applySignalScores(projects, {
    hasCommercialParcelMatch: false,
    leadReason: (p) =>
      `CT liquor permit at this address (${formatMonYear(p.filingDate)})`,
    secondaryReason: "Signal: CT liquor permit — not a building permit",
  });
  stats.staleDropped = scored.staleDropped;
  stats.scoreHistogram = scored.histogram;
  stats.kept = scored.projects.length;
  console.log(
    `[fairfield_ct] signal score histogram`,
    JSON.stringify(scored.histogram),
    `staleDropped=${scored.staleDropped}`,
  );
  return { projects: scored.projects, stats };
}
