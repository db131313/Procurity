/**
 * Standard project data contract — every adapter normalizes into this shape
 * before scoring. Keeps detail cards, filters, scoring, and exports consistent.
 */

import type { CityCode } from "@/lib/db/types";
import { PICKER_CITIES } from "@/lib/cities/picker";
import { isValidTeaserCoord } from "@/lib/cities/teaser-bounds";
import type { RawCityPermit } from "@/lib/cities/score-permits";
import { classifyUse } from "@/lib/data/commercial-use";
import { classifyRelevance } from "@/lib/data/commercial-relevance";

export const STANDARD_OCCUPANCY = [
  "commercial",
  "mixed",
  "institutional",
  "industrial",
  "residential",
  "unknown",
] as const;
export type StandardOccupancy = (typeof STANDARD_OCCUPANCY)[number];

export const STANDARD_PERMIT_TYPE = [
  "new_construction",
  "alteration",
  "tenant_fit_out",
  "addition",
  "demolition",
  "sign",
  "other",
] as const;
export type StandardPermitType = (typeof STANDARD_PERMIT_TYPE)[number];

export const STANDARD_STATUS = [
  "filed",
  "approved",
  "issued",
  "in_progress",
  "final",
  "unknown",
] as const;
export type StandardStatus = (typeof STANDARD_STATUS)[number];

export type StandardCurrency = "USD" | "CAD";

/** Required core fields every project must satisfy after normalize. */
export type StandardProject = {
  id: string;
  city: CityCode;
  sourceDataset: string;
  address: string;
  latitude: number;
  longitude: number;
  filingDate: string;
  permitType: StandardPermitType;
  workType: string;
  status: StandardStatus;
  occupancy: StandardOccupancy;
  estimatedJobCost: number | null;
  currency: StandardCurrency;
  description: string;
  sourceName: string;
  sourceUrl: string | null;
  permitIssuedAt: string | null;
  dataAsOf: string | null;
};

export type DropReason =
  | "missing_address"
  | "invalid_coordinates"
  | "out_of_bounds"
  | "missing_id"
  | "residential"
  | "unknown_use"
  | "not_relevant";

export type DropCounts = Partial<Record<DropReason, number>>;

export type NormalizeResult = {
  permits: RawCityPermit[];
  dropped: DropCounts;
  standards: StandardProject[];
};

/** Human source labels + URLs keyed by sourceDataset id. */
export const SOURCE_CATALOG: Record<
  string,
  { name: string; url: string | null; currency?: StandardCurrency }
> = {
  "nj-dca-w9se-dmra": {
    name: "NJ DCA Construction Reporter via NJ parcels",
    url: "https://data.nj.gov/resource/w9se-dmra",
  },
  "chicago-building-permits": {
    name: "Chicago Building Permits (Socrata)",
    url: "https://data.cityofchicago.org/resource/ydr8-5enu",
  },
  "la-building-permits": {
    name: "Los Angeles Building Permits",
    url: "https://data.lacity.org/resource/pi9x-tg5x",
  },
  "sf-building-permits": {
    name: "San Francisco Building Permits",
    url: "https://data.sfgov.org/resource/p4e4-a5a7",
  },
  "seattle-building-permits": {
    name: "Seattle Building Permits",
    url: "https://data.seattle.gov/resource/76t5-zqzr",
  },
  "boston-approved-building-permits": {
    name: "Boston Approved Building Permits",
    url: null,
  },
  "fort-worth-civic-permits": {
    name: "Fort Worth Civic Permits (ArcGIS)",
    url: null,
  },
  "miami-dade-county-building-permits": {
    name: "Miami-Dade County Building Permits (ArcGIS)",
    url: null,
  },
  "miami-building-permits": {
    name: "Miami Building Permits",
    url: null,
  },
  "austin-issued-construction-permits": {
    name: "Austin Issued Construction Permits",
    url: "https://data.austintexas.gov",
  },
  "vancouver-issued-building-permits-cad": {
    name: "Vancouver Issued Building Permits",
    url: null,
    currency: "CAD",
  },
  "philadelphia-li-permits-carto": {
    name: "Philadelphia L&I Permits (CARTO)",
    url: null,
  },
  "new-orleans-permits-rcm3-fn58": {
    name: "New Orleans Building Permits",
    url: null,
  },
  "portland-bds-permit": {
    name: "Portland BDS Permits (ArcGIS)",
    url: null,
  },
  "nyc-dob": {
    name: "NYC Department of Buildings",
    url: "https://data.cityofnewyork.us",
  },
  "ny-sla-licenses": {
    name: "NY State Liquor Authority Active Licenses (signal)",
    url: "https://data.ny.gov/resource/9s3h-dpkz",
  },
  "ct-liquor-permits": {
    name: "Connecticut Liquor Permits (signal)",
    url: "https://data.ct.gov/resource/gwv2-eswx",
  },
  "dc-dcra-building-permits": {
    name: "Washington DC DCRA Building Permits",
    url: "https://maps2.dcgis.dc.gov/dcgis/rest/services/FEEDS/DCRA/FeatureServer",
  },
  "baltimore-dhcd-building-permits": {
    name: "Baltimore DHCD Housing and Building Permits",
    url: "https://baltegis.baltimorecity.gov/mapping/rest/services/Housing/DHCD_Open_Baltimore_Datasets/FeatureServer/3",
  },
  "durham-active-building-permits": {
    name: "Durham Active Building Permits",
    url: "https://services2.arcgis.com/G5vR3cOjh6g2Ed8E/arcgis/rest/services/Permits/FeatureServer/13",
  },
  "raleigh-building-permits": {
    name: "Raleigh Building Permits",
    url: "https://services.arcgis.com/v400IkDOw1ad7Yad/arcgis/rest/services/Building_Permits_Issued_Past_180_Days/FeatureServer/0",
  },
  "charlotte-landdev-commercial": {
    name: "Charlotte Land Development Commercial Projects",
    url: "https://gis.charlottenc.gov/arcgis/rest/services/PLN/LandDevCommercialProjects/MapServer/0",
  },
  "nashville-building-permits-issued": {
    name: "Nashville Building Permits Issued",
    url: "https://services2.arcgis.com/HdTo6HJqh92wn4D8/arcgis/rest/services/Building_Permits_Issued_2/FeatureServer/0",
  },
  "orlando-permit-applications": {
    name: "Orlando Permit Applications",
    url: "https://data.cityoforlando.net/resource/ryhf-m453",
  },
  "hillsborough-issued-permits": {
    name: "Hillsborough Residential/Commercial Issued Permits",
    url: "https://maps.hillsboroughcounty.org/arcgis/rest/services/PermitsPlus/ResidentialCommericalIssuedPermitsCertOccMapService/MapServer/0",
  },
  "memphis-dpd-building-permits": {
    name: "Memphis DPD Building Permits",
    url: "https://services2.arcgis.com/saWmpKJIUAjyyNVc/arcgis/rest/services/DPD_Building_Permits/FeatureServer/0",
  },
  "pittsburgh-pli-permits-wprdc": {
    name: "Pittsburgh PLI Permits (WPRDC)",
    url: "https://data.wprdc.org/dataset/pli-permits",
  },
};

export function sourceLabel(sourceDataset: string | null | undefined): string {
  if (!sourceDataset) return "Open permit feed";
  return SOURCE_CATALOG[sourceDataset]?.name ?? sourceDataset;
}

export function sourceUrlFor(
  sourceDataset: string | null | undefined,
): string | null {
  if (!sourceDataset) return null;
  return SOURCE_CATALOG[sourceDataset]?.url ?? null;
}

/** Parse dates (ISO, US, epoch ms/s) → ISO date string (YYYY-MM-DD or full ISO). */
export function normalizeDate(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return Number.isFinite(d.getTime()) ? d.toISOString() : null;
  }
  const s = String(raw).trim();
  if (!s) return null;
  // Already ISO-ish
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const d = new Date(s);
    return Number.isFinite(d.getTime()) ? d.toISOString() : s.slice(0, 10);
  }
  // MM/DD/YYYY
  const mdy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (mdy) {
    const iso = `${mdy[3]}-${mdy[1]!.padStart(2, "0")}-${mdy[2]!.padStart(2, "0")}`;
    const d = new Date(`${iso}T00:00:00.000Z`);
    return Number.isFinite(d.getTime()) ? d.toISOString() : null;
  }
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

/** Money strings / numbers → finite number or null. */
export function normalizeMoney(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  const n = Number(String(raw).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

const SUITE_RE =
  /\b(?:suite|ste|unit|apt|apartment|#)\s*[\w-]+\b\.?/gi;

/** Title Case address; strip suite/unit tokens. */
export function normalizeAddress(raw: unknown): string | null {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/\s+/g, " ");
  if (!s) return null;
  s = s.replace(SUITE_RE, "").replace(/,\s*,/g, ",").replace(/\s+,/g, ",").trim();
  s = s.replace(/^[,\s]+|[,\s]+$/g, "");
  if (!s) return null;
  // Avoid yelling ALL CAPS — title-case words
  s = s
    .toLowerCase()
    .split(" ")
    .map((w) => {
      if (!w) return w;
      // Keep short directionals / ordinals style
      if (/^\d+(st|nd|rd|th)$/i.test(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ")
    .replace(/\b(Ne|Nw|Se|Sw)\b/g, (m) => m.toUpperCase());
  return s;
}

export function normalizeOccupancy(raw: unknown): StandardOccupancy {
  const s = String(raw ?? "").toLowerCase();
  if (!s) return "unknown";
  if (/mixed/.test(s)) return "mixed";
  if (/resident|r-|one.?family|two.?family|multi.?family|dwelling|condo|apartment/.test(s))
    return "residential";
  if (/industrial|factory|warehouse|manufactur|storage|f-|\bs\b|utility/.test(s))
    return "industrial";
  if (/institut|school|hospital|church|assembly|educational|\be\b|\bi\b|a-/.test(s))
    return "institutional";
  if (/commercial|office|retail|business|mercantile|b-|\bm\b|store|restaurant/.test(s))
    return "commercial";
  if (/commercial|business|office|retail/.test(s)) return "commercial";
  return "unknown";
}

export function normalizePermitType(raw: unknown): StandardPermitType {
  const s = String(raw ?? "").toLowerCase();
  if (!s) return "other";
  if (/sign/.test(s)) return "sign";
  if (/demol/.test(s)) return "demolition";
  if (/new\s*(bldg|building|construction)|new construction|nb\b/.test(s))
    return "new_construction";
  if (/tenant|fit.?out|tfo/.test(s)) return "tenant_fit_out";
  if (/addition|add-on|add on/.test(s)) return "addition";
  if (/alter|remodel|renovat|repair|revision/.test(s)) return "alteration";
  return "other";
}

export function normalizeStatus(raw: unknown): StandardStatus {
  const s = String(raw ?? "").toLowerCase();
  if (!s) return "unknown";
  if (/final|complete|closed|co\b|certificate/.test(s)) return "final";
  if (/in.?progress|active|under.?review|under construction/.test(s))
    return "in_progress";
  if (/issu/.test(s)) return "issued";
  if (/approv/.test(s)) return "approved";
  if (/fil|pend|open|submitted|application/.test(s)) return "filed";
  return "unknown";
}

export function assertStandardProject(
  value: unknown,
): asserts value is StandardProject {
  const p = value as StandardProject;
  if (!p || typeof p !== "object") throw new Error("not an object");
  if (!p.id) throw new Error("missing id");
  if (!p.city) throw new Error("missing city");
  if (!p.sourceDataset) throw new Error("missing sourceDataset");
  if (!p.address) throw new Error("missing address");
  if (!Number.isFinite(p.latitude) || !Number.isFinite(p.longitude)) {
    throw new Error("invalid coordinates");
  }
  if (!p.filingDate) throw new Error("missing filingDate");
  if (!STANDARD_PERMIT_TYPE.includes(p.permitType)) {
    throw new Error(`bad permitType ${p.permitType}`);
  }
  if (!STANDARD_STATUS.includes(p.status)) {
    throw new Error(`bad status ${p.status}`);
  }
  if (!STANDARD_OCCUPANCY.includes(p.occupancy)) {
    throw new Error(`bad occupancy ${p.occupancy}`);
  }
  if (p.currency !== "USD" && p.currency !== "CAD") {
    throw new Error(`bad currency ${p.currency}`);
  }
  if (typeof p.description !== "string") throw new Error("missing description");
  if (typeof p.sourceName !== "string" || !p.sourceName) {
    throw new Error("missing sourceName");
  }
}

function pickerForCity(city: CityCode) {
  return (
    PICKER_CITIES.find((c) => c.cityCode === city || c.id === city) ?? null
  );
}

export function isValidStandardCoord(
  lat: number,
  lng: number,
  city: CityCode,
): boolean {
  const picker = pickerForCity(city);
  if (picker) return isValidTeaserCoord(lat, lng, picker);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

function bump(dropped: DropCounts, reason: DropReason) {
  dropped[reason] = (dropped[reason] ?? 0) + 1;
}

/**
 * Validate + normalize raw permits for one city. Drops rows without a usable
 * address or in-bounds coordinates. Returns cleaned RawCityPermit list plus
 * StandardProject snapshots and drop tallies.
 */
export function normalizeProjects(
  city: CityCode,
  permits: RawCityPermit[],
  opts?: { dataAsOf?: string | null },
): NormalizeResult {
  const dropped: DropCounts = {};
  const cleaned: RawCityPermit[] = [];
  const standards: StandardProject[] = [];
  const dataAsOf = opts?.dataAsOf ?? null;

  for (const p of permits) {
    if (!p.id) {
      bump(dropped, "missing_id");
      continue;
    }
    const address = normalizeAddress(p.address);
    if (!address) {
      bump(dropped, "missing_address");
      continue;
    }
    const lat = Number(p.latitude);
    const lng = Number(p.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      bump(dropped, "invalid_coordinates");
      continue;
    }
    if (!isValidStandardCoord(lat, lng, city)) {
      bump(dropped, "out_of_bounds");
      continue;
    }

    const filingDate =
      normalizeDate(p.filingDate) ?? new Date().toISOString();
    const catalog = SOURCE_CATALOG[p.sourceDataset];
    const currency: StandardCurrency =
      catalog?.currency ??
      (/CAD/i.test(p.description || "") ? "CAD" : "USD");
    const classified = classifyUse({
      occupancy: p.occupancy,
      buildingType: p.buildingType,
      permitType: p.permitType,
      workType: p.workType,
      description: p.description,
      useGroup: p.occupancy,
      cost: p.estimatedJobCost ?? null,
    });
    if (!classified.keep) {
      bump(
        dropped,
        classified.use === "residential" ? "residential" : "unknown_use",
      );
      continue;
    }
    const relevance = classifyRelevance({
      occupancy: p.occupancy,
      buildingType: p.buildingType,
      permitType: p.permitType,
      workType: p.workType,
      description: p.description,
      jobType: p.permitType,
      isSignal: /new business signal/i.test(String(p.permitType || "")),
    });
    if (!relevance.keep) {
      bump(dropped, "not_relevant");
      continue;
    }

    const occupancy =
      classified.use === "unknown"
        ? normalizeOccupancy(p.occupancy ?? p.buildingType ?? p.permitType)
        : (classified.use as StandardOccupancy);
    const permitType = normalizePermitType(
      [p.permitType, p.workType, p.description].filter(Boolean).join(" "),
    );
    const status = normalizeStatus(p.status);
    const cost = normalizeMoney(p.estimatedJobCost);
    const sourceName = catalog?.name ?? p.sourceDataset;
    const sourceUrl = catalog?.url ?? null;
    const description =
      (p.description && String(p.description).trim()) ||
      [p.permitType, p.workType].filter(Boolean).join(" — ") ||
      "Permit filing";

    const standard: StandardProject = {
      id: p.id,
      city,
      sourceDataset: p.sourceDataset,
      address,
      latitude: lat,
      longitude: lng,
      filingDate,
      permitType,
      workType: p.workType ?? p.permitType ?? "",
      status,
      occupancy,
      estimatedJobCost: cost,
      currency,
      description,
      sourceName,
      sourceUrl,
      permitIssuedAt: filingDate,
      dataAsOf,
    };
    assertStandardProject(standard);
    standards.push(standard);

    cleaned.push({
      ...p,
      address,
      latitude: lat,
      longitude: lng,
      filingDate,
      estimatedJobCost: cost,
      // Prefer classified use so read-time listProjects filter stays consistent
      occupancy: occupancy,
      buildingType: p.buildingType ?? p.occupancy ?? occupancy,
      // Carry standard metadata for scoring → Project mapping
      sourceName,
      sourceUrl,
      permitIssuedAt: filingDate,
      dataAsOf,
      currency,
      standardPermitType: permitType,
      standardStatus: status,
      standardOccupancy: occupancy,
    } as RawCityPermit);
  }

  return { permits: cleaned, dropped, standards };
}

/** Detail-card line: "Source: … · permit issued Mon Year" */
export function formatSourceLine(opts: {
  sourceDataset?: string | null;
  sourceName?: string | null;
  permitIssuedAt?: string | null;
  filingDate?: string | null;
}): string {
  const name = opts.sourceName || sourceLabel(opts.sourceDataset);
  const issued = opts.permitIssuedAt || opts.filingDate;
  let issuedLabel: string | null = null;
  if (issued) {
    try {
      const d = new Date(issued);
      if (Number.isFinite(d.getTime())) {
        issuedLabel = new Intl.DateTimeFormat("en-US", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(d);
      }
    } catch {
      issuedLabel = null;
    }
  }
  if (issuedLabel) return `Source: ${name} · permit issued ${issuedLabel}`;
  return `Source: ${name}`;
}
