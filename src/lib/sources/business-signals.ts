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
  flushParcelCache,
  lookupNyParcel,
} from "@/lib/sources/ny-parcels";
import { fetchSocrataRows } from "@/lib/cities/fetch";
import { socrataHelpers, type SocrataRow } from "@/lib/sources/socrata-generic";

const { str, num } = socrataHelpers;

export type SignalStats = {
  fetched: number;
  withCoords: number;
  geocoded: number;
  geocodeMiss: number;
  parcelKept: number;
  parcelDropped: number;
  parcelSkipped: number;
  kept: number;
};

const NY_SLA_URL = "https://data.ny.gov/resource/9s3h-dpkz.json";
const CT_LIQUOR_URL = "https://data.ct.gov/resource/gwv2-eswx.json";

function monthsAgoIso(months: number): string {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

function formatMonYear(iso: string | null | undefined): string {
  if (!iso) return "unknown date";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "unknown date";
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

export function mapNySlaRowToRaw(
  row: SocrataRow,
  city: CityCode,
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
    `Signal: NY State Liquor Authority license, issued ${formatMonYear(issued)}. Not a building permit.`,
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
  // CT dates are often MM/DD/YYYY
  let iso = issued;
  const m = issued?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    iso = `${m[3]}-${m[1]!.padStart(2, "0")}-${m[2]!.padStart(2, "0")}`;
  }
  const desc = [
    str(row.dba) || str(row.backer),
    str(row.credential),
    `Signal: CT liquor permit, issued ${formatMonYear(iso)}. Not a building permit.`,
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

/**
 * NY SLA active licenses for one county → scored signal projects.
 * Parcel join applied when the public NYS layer covers the county.
 * Nassau is absent from that extract — commercial licence class + classifyUse gate.
 */
export async function fetchNySlaSignals(
  city: "nassau" | "suffolk" | "westchester",
  opts?: { limit?: number; months?: number; skipNetworkParcel?: boolean },
): Promise<{ projects: Project[]; stats: SignalStats }> {
  const county =
    city === "nassau" ? "Nassau" : city === "suffolk" ? "Suffolk" : "Westchester";
  const months = opts?.months ?? 12;
  const since = monthsAgoIso(months);
  const limit = opts?.limit ?? 800;
  const stats: SignalStats = {
    fetched: 0,
    withCoords: 0,
    geocoded: 0,
    geocodeMiss: 0,
    parcelKept: 0,
    parcelDropped: 0,
    parcelSkipped: 0,
    kept: 0,
  };

  const rows = await fetchSocrataRows(
    NY_SLA_URL,
    {
      $order: "originalissuedate DESC",
      $where: `premisescounty='${county}' AND originalissuedate >= '${since}'`,
    },
    { limit },
  );
  stats.fetched = rows.length;

  // Resolve coords first (mostly already present on SLA rows)
  type Located = { row: SocrataRow; coords: { lat: number; lng: number } };
  const located: Located[] = [];
  for (const row of rows) {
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

  // Parcel commercial filter when layer covers the county (concurrent)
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
      if (!use.keep) continue;
      raw.push(mapped);
    }
  }

  await flushGeocodeCache();
  await flushParcelCache();

  const { projects } = buildScoredProjects(city, raw);
  // Force honest signal labeling on scored projects
  const labeled = projects.map((p) => ({
    ...p,
    jobType: "New business signal",
    scoreReasons: [
      `New liquor license issued at this commercial address on ${formatMonYear(p.filingDate)}`,
      "Signal: NY State Liquor Authority — not a building permit",
      ...p.scoreReasons.filter((r) => !/permit/i.test(r)).slice(0, 3),
    ],
    scoreConfidence: "low" as const,
    phase: "pre_construction" as const,
  }));
  stats.kept = labeled.length;
  return { projects: labeled, stats };
}

export async function fetchCtLiquorSignals(
  opts?: { limit?: number; city?: string },
): Promise<{ projects: Project[]; stats: SignalStats }> {
  const cityName = opts?.city ?? "Stamford";
  const limit = opts?.limit ?? 500;
  const stats: SignalStats = {
    fetched: 0,
    withCoords: 0,
    geocoded: 0,
    geocodeMiss: 0,
    parcelKept: 0,
    parcelDropped: 0,
    parcelSkipped: 0,
    kept: 0,
  };

  const rows = await fetchSocrataRows(
    CT_LIQUOR_URL,
    {
      $where: `upper(status)='ACTIVE' AND upper(permit_city) like '%${cityName.toUpperCase()}%'`,
    },
    { limit },
  );
  stats.fetched = rows.length;
  stats.parcelSkipped = rows.length; // CT parcel join not wired yet — geocode + commercial gate only

  const raw: RawCityPermit[] = [];
  for (const row of rows) {
    const street = str(row.permit_address) || str(row.backer_address) || "";
    // Skip obvious residential apartment mailing patterns when address is only unit
    if (/apt\b|unit\b|#\s*\d/i.test(street) && !/rd|ave|st|blvd|dr|way/i.test(street)) {
      continue;
    }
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
    if (!use.keep) continue;
    raw.push(mapped);
  }

  await flushGeocodeCache();
  const { projects } = buildScoredProjects("fairfield_ct", raw);
  const labeled = projects.map((p) => ({
    ...p,
    jobType: "New business signal",
    scoreReasons: [
      `New CT liquor permit at this address (${formatMonYear(p.filingDate)})`,
      "Signal: CT liquor permit — not a building permit",
      ...p.scoreReasons.filter((r) => !/permit/i.test(r)).slice(0, 3),
    ],
    scoreConfidence: "low" as const,
    phase: "pre_construction" as const,
  }));
  stats.kept = labeled.length;
  return { projects: labeled, stats };
}
