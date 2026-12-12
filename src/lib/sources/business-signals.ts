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
  /** NY SLA renewals / temporary / parent drops before scoring. */
  renewalDropped: number;
  staleDropped: number;
  kept: number;
  monthsWindow: number;
  where: string;
  url: string;
  sampleRaw: SocrataRow[];
  /** Up to 10 kept rows for eyeballing (id, description, issue date). */
  sampleKept: {
    licensepermitid?: string;
    credential?: string;
    description: string;
    issueDate: string;
    address: string;
    score: number;
  }[];
  expectedFields: string[];
  missingFields: string[];
  /** Score bucket counts after signal scoring (for sync logs / PR). */
  scoreHistogram: Record<string, number>;
  /** CT: credential prefix → count (diagnose). */
  credentialPrefixCounts?: Record<string, number>;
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
  /restaurant|bar\b|hotel|motel|liquor\s*store|wine\s*store|grocery|food\s*&\s*beverage|club\b|drugstore|drug\s*store|tavern|brewery|winery|distiller|cabaret|night\s*club|stadium|arena|bowling|retail|deli|market/i;

const NASSAU_DROP_TYPES = /\bhome\b|\bfarm\b|residential|unknown/i;

/** Drop temporary / event / add-on / wholesale SLA rows (not new openings). */
const NY_SLA_DROP_DESC =
  /^(temporary|manufacturer'?s?\s+temporary|special\s+event|additional\s+bar)\b|wholesale|warehouse|storage/i;

/**
 * NY SLA `licensepermitid` middle segment is the application year
 * (`0081-26-162344` → 2026). New business only when id year matches issue year
 * (or issueYear-1 when issued Jan–Feb).
 */
export function isNySlaNewLicence(
  licensepermitid: string | null | undefined,
  originalissuedate: string | null | undefined,
): boolean {
  const id = String(licensepermitid || "");
  const m = id.match(/^\d{4}-(\d{2})-/);
  if (!m) return false;
  const idYear = 2000 + Number(m[1]);
  if (!Number.isFinite(idYear) || idYear < 1990 || idYear > 2100) return false;
  const iso = String(originalissuedate || "").slice(0, 10);
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return false;
  const issueYear = d.getUTCFullYear();
  const month = d.getUTCMonth(); // 0-based
  if (idYear === issueYear) return true;
  // Jan–Feb issue of a prior-year application still counts as new.
  if (idYear === issueYear - 1 && month <= 1) return true;
  return false;
}

export function shouldDropNySlaRow(row: SocrataRow): string | null {
  const desc = str(row.description) || "";
  if (NY_SLA_DROP_DESC.test(desc)) return `drop description: ${desc.slice(0, 40)}`;
  if (str(row.parentlicenseid)) return "parentlicenseid (add-on)";
  if (!isNySlaNewLicence(str(row.licensepermitid), str(row.originalissuedate))) {
    return "renewal (id year ≠ issue year)";
  }
  return null;
}

/**
 * CT liquor credential prefixes we keep for Stamford (on-prem / retail package).
 * Drop: LCT (caterer / temporary), manufacturer codes.
 * Documented in docs/tristate-portals.md.
 */
export const CT_KEEP_CREDENTIAL_PREFIXES = new Set([
  "LIR", // Restaurant
  "LRW", // Restaurant wine
  "LRC", // Restaurant / pub
  "LCA", // Cafe / restaurant-cafe
  "LCW", // Cafe wine / bakery on-prem
  "LIP", // Package store
  "LIW", // Wine package
  "LGB", // Grocery beer / package-style retail
  "LIC", // Club (on-premises)
  "LPC", // Club / nightlife
  "LIH", // Hotel
  "LTH", // Theatre (on-premises)
  "LCR", // Brewery taproom / craft
]);

export const CT_DROP_CREDENTIAL_PREFIXES = new Set([
  "LCT", // Caterer / liquor catering (not a fixed opening)
  "LMB", // Manufacturer brewing
  "LMS", // Manufacturer spirits
  "LWG", // Florist / non-venue
]);

export function ctCredentialPrefix(credential: string | null | undefined): string {
  const c = String(credential || "").trim().toUpperCase();
  const p = c.split(/[.\-\s]/)[0] || "";
  return p;
}

export function isCtKeepCredential(credential: string | null | undefined): boolean {
  const p = ctCredentialPrefix(credential);
  if (!p) return false;
  if (CT_DROP_CREDENTIAL_PREFIXES.has(p)) return false;
  if (/^LM|^MANUF|TEMP/i.test(p)) return false;
  return CT_KEEP_CREDENTIAL_PREFIXES.has(p);
}

function parseCtDate(raw: string | null | undefined): Date | null {
  const issued = String(raw || "");
  const m = issued.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = m
    ? `${m[3]}-${m[1]!.padStart(2, "0")}-${m[2]!.padStart(2, "0")}`
    : issued.slice(0, 10);
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d : null;
}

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
    renewalDropped: 0,
    staleDropped: 0,
    kept: 0,
    monthsWindow: months,
    where,
    url,
    sampleRaw: [],
    sampleKept: [],
    expectedFields: [],
    missingFields: [],
    scoreHistogram: scoreHistogram([]),
  };
}

function addressKey(address: string, zip?: string | null): string {
  return `${address.toLowerCase().replace(/\s+/g, " ").trim()}|${zip ?? ""}`;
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
      isRelevant: true,
      workClass: "restaurant_retail",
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
    const dropReason = shouldDropNySlaRow(row);
    if (dropReason) {
      stats.renewalDropped += 1;
      continue;
    }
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

  // Collapse multiple licences at one address — keep newest issue date.
  const byAddr = new Map<string, Located>();
  const extrasByAddr = new Map<string, string[]>();
  for (const item of located) {
    const addr = str(item.row.actualaddressofpremises) || "";
    const zip = str(item.row.zipcode);
    const key = addressKey(addr, zip);
    const issued = str(item.row.originalissuedate) || "";
    const prev = byAddr.get(key);
    if (!prev) {
      byAddr.set(key, item);
      extrasByAddr.set(key, []);
      continue;
    }
    const prevIssued = str(prev.row.originalissuedate) || "";
    if (issued > prevIssued) {
      extrasByAddr.get(key)!.push(str(prev.row.licensepermitid) || "");
      byAddr.set(key, item);
    } else {
      extrasByAddr.get(key)!.push(str(item.row.licensepermitid) || "");
    }
  }

  const raw: RawCityPermit[] = [];
  const concurrency = 6;
  const locatedDeduped = [...byAddr.entries()];
  for (let i = 0; i < locatedDeduped.length; i += concurrency) {
    const chunk = locatedDeduped.slice(i, i + concurrency);
    const results = await Promise.all(
      chunk.map(async ([key, { row, coords }]) => {
        if (city === "nassau") {
          stats.parcelSkipped += 1;
          return { key, row, coords, keep: true as boolean };
        }
        const parcel = await lookupNyParcel(coords.lat, coords.lng, {
          skipNetwork: opts?.skipNetworkParcel,
          distanceMeters: 30,
        });
        if (!parcel || !parcel.commercial) {
          stats.parcelDropped += 1;
          return { key, row, coords, keep: false };
        }
        stats.parcelKept += 1;
        return { key, row, coords, keep: true };
      }),
    );
    for (const r of results) {
      if (!r.keep) continue;
      const mapped = mapNySlaRowToRaw(r.row, city, r.coords);
      if (!mapped) continue;
      const extras = (extrasByAddr.get(r.key) || []).filter(Boolean);
      if (extras.length) {
        mapped.description = `${mapped.description || ""} — Also at address: ${extras.slice(0, 5).join(", ")}`;
      }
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

  // If new-business filter leaves the area thin, widen to 24 months (already default)
  // and report — do not relax the new-licence test.
  if (raw.length < 25 && months < 24) {
    console.warn(
      `[${city}] only ${raw.length} new-licence signals in ${months}mo — widening to 24mo (new-business test kept)`,
    );
  }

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
  stats.sampleKept = scored.projects.slice(0, 10).map((p) => ({
    licensepermitid: (p.jobNumber || p.id || "").replace(/^.*ny-sla-/, ""),
    description: p.buildingType || p.occupancy || "",
    issueDate: (p.filingDate || "").slice(0, 10),
    address: p.address,
    score: p.score,
  }));
  console.log(
    `[${city}] signal score histogram`,
    JSON.stringify(scored.histogram),
    `staleDropped=${scored.staleDropped}`,
    `renewalDropped=${stats.renewalDropped}`,
    `kept=${stats.kept}`,
  );
  console.log(`[${city}] sampleKept`, JSON.stringify(stats.sampleKept, null, 2));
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

  const prefixCounts = new Map<string, number>();
  for (const row of rows) {
    const p = ctCredentialPrefix(str(row.credential));
    if (p) prefixCounts.set(p, (prefixCounts.get(p) ?? 0) + 1);
  }
  stats.credentialPrefixCounts = Object.fromEntries(
    [...prefixCounts.entries()].sort((a, b) => b[1] - a[1]),
  );
  console.log(
    `[fairfield_ct] credential prefixes`,
    JSON.stringify(stats.credentialPrefixCounts),
  );

  const now = new Date();
  // One pin per address — keep newest effective date among keep-credential rows.
  type Cand = { row: SocrataRow; street: string; issued: Date };
  const byStreet = new Map<string, Cand>();
  for (const row of rows) {
    const cred = str(row.credential) || "";
    if (!isCtKeepCredential(cred)) {
      stats.renewalDropped += 1;
      continue;
    }
    const issued = parseCtDate(str(row.effective_date));
    if (!issued) {
      stats.classifyDropped += 1;
      continue;
    }
    // Future effective_date = renewal term, not an opening.
    if (issued.getTime() > now.getTime()) {
      stats.renewalDropped += 1;
      continue;
    }
    const street = str(row.permit_address) || str(row.backer_address) || "";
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
    // MURPHYS TOWNHOUSE-style residential names
    const dba = `${str(row.dba)} ${str(row.backer)}`;
    if (/\btownhouse\b|\bapartment\b|\bcondo\b|\bresiden/i.test(dba)) {
      stats.classifyDropped += 1;
      continue;
    }
    const key = street.toUpperCase().replace(/\s+/g, " ").trim();
    const prev = byStreet.get(key);
    if (!prev || issued > prev.issued) {
      byStreet.set(key, { row, street, issued });
    }
  }

  const raw: RawCityPermit[] = [];
  for (const { row, street } of byStreet.values()) {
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
  stats.sampleKept = scored.projects.slice(0, 10).map((p) => ({
    credential: (p.jobNumber || p.id || "").replace(/^.*ct-liq-/, ""),
    description: p.buildingType || p.occupancy || "",
    issueDate: (p.filingDate || "").slice(0, 10),
    address: p.address,
    score: p.score,
  }));
  console.log(
    `[fairfield_ct] signal score histogram`,
    JSON.stringify(scored.histogram),
    `staleDropped=${scored.staleDropped}`,
    `renewalDropped=${stats.renewalDropped}`,
    `kept=${stats.kept}`,
  );
  console.log(
    `[fairfield_ct] sampleKept`,
    JSON.stringify(stats.sampleKept, null, 2),
  );
  return { projects: scored.projects, stats };
}
