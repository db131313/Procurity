/**
 * Fetch + normalize helpers for multi-city open-data feeds.
 */

import type { CityCode } from "@/lib/db/types";
import { buildScoredProjects, type RawCityPermit } from "./score-permits";
import { socrataHelpers, type SocrataRow } from "@/lib/sources/socrata-generic";

const { str, num } = socrataHelpers;

export async function fetchSocrataRows(
  resourceUrl: string,
  params: Record<string, string> = {},
  opts?: {
    tokenEnv?: string;
    limit?: number;
    /** When true, HTTP / parse failures throw instead of returning []. */
    throwOnError?: boolean;
  },
): Promise<SocrataRow[]> {
  if (!resourceUrl) {
    if (opts?.throwOnError) throw new Error("Socrata resourceUrl is empty");
    return [];
  }
  // Keep literal `$limit` / `$where` keys — some city fronts (Orlando Akamai)
  // 403 when URLSearchParams encodes `$` as `%24`.
  const qsParts: string[] = [
    `$limit=${encodeURIComponent(String(opts?.limit ?? 800))}`,
  ];
  for (const [key, value] of Object.entries(params)) {
    qsParts.push(`${key}=${encodeURIComponent(value)}`);
  }
  const token =
    process.env[opts?.tokenEnv || "SOCRATA_APP_TOKEN"]?.trim() ||
    process.env.NYC_OPEN_DATA_APP_TOKEN?.trim();
  const url = `${resourceUrl}?${qsParts.join("&")}`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      // Some city Socrata fronts (e.g. Orlando) 403 bare bots without a UA.
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      ...(token ? { "X-App-Token": token } : {}),
    },
    next: { revalidate: 0 },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const msg = `[socrata] ${res.status} ${url} ${body.slice(0, 200)}`;
    if (opts?.throwOnError) throw new Error(msg);
    console.warn(msg);
    return [];
  }
  const rows = (await res.json()) as SocrataRow[];
  if (!Array.isArray(rows)) {
    if (opts?.throwOnError) {
      throw new Error(`[socrata] non-array JSON from ${url}`);
    }
    return [];
  }
  return rows;
}

export type ArcGisFeature = {
  attributes: SocrataRow;
  geometry?: {
    x?: number;
    y?: number;
    type?: string;
    coordinates?: [number, number];
  };
};

/** Query an ArcGIS Feature/MapServer layer (`.../MapServer/N` or FeatureServer/N). */
export async function fetchArcGisFeatures(
  layerUrl: string,
  params: Record<string, string> = {},
  opts?: {
    limit?: number;
    /** Page with resultOffset until limit or empty page. */
    pageSize?: number;
    throwOnError?: boolean;
  },
): Promise<ArcGisFeature[]> {
  if (!layerUrl) {
    if (opts?.throwOnError) throw new Error("ArcGIS layerUrl is empty");
    return [];
  }
  const limit = opts?.limit ?? 800;
  const pageSize = Math.min(opts?.pageSize ?? Math.min(limit, 1000), limit);
  const base = layerUrl.replace(/\/$/, "");
  const out: ArcGisFeature[] = [];
  let offset = 0;
  while (out.length < limit) {
    const take = Math.min(pageSize, limit - out.length);
    const qs = new URLSearchParams({
      where: "1=1",
      outFields: "*",
      returnGeometry: "true",
      outSR: "4326",
      f: "json",
      resultRecordCount: String(take),
      ...params,
    });
    // Some servers (e.g. DC DCRA) 500 when resultOffset is present even as 0.
    if (offset > 0) qs.set("resultOffset", String(offset));
    const url = `${base}/query?${qs.toString()}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 0 },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      const msg = `[arcgis] ${res.status} ${url} ${body.slice(0, 200)}`;
      if (opts?.throwOnError) throw new Error(msg);
      console.warn(msg);
      break;
    }
    const body = (await res.json()) as {
      error?: { message?: string };
      features?: ArcGisFeature[];
      exceededTransferLimit?: boolean;
    };
    if (body.error) {
      const msg = `[arcgis] ${layerUrl} ${body.error.message}`;
      if (opts?.throwOnError) throw new Error(msg);
      console.warn(msg);
      break;
    }
    const features = Array.isArray(body.features) ? body.features : [];
    out.push(...features);
    if (features.length < take) break;
    offset += features.length;
    if (!body.exceededTransferLimit && features.length === 0) break;
  }
  return out;
}

/** Centroid of first polygon ring (lng/lat). */
export function polygonRingCentroid(
  geometry?: ArcGisFeature["geometry"] & { rings?: number[][][] },
): { lat: number; lng: number } | null {
  const rings = (geometry as { rings?: number[][][] } | undefined)?.rings;
  const ring = rings?.[0];
  if (!ring?.length) return null;
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const pt of ring) {
    const x = pt[0];
    const y = pt[1];
    if (typeof x !== "number" || typeof y !== "number") continue;
    sx += x;
    sy += y;
    n += 1;
  }
  if (!n) return null;
  return { lng: sx / n, lat: sy / n };
}

export function arcGisEpochToIso(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) {
    return v.slice(0, 10);
  }
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  // ArcGIS often uses ms since epoch; sometimes seconds
  const ms = n > 1e12 ? n : n > 1e9 ? n : n * 1000;
  try {
    return new Date(ms).toISOString();
  } catch {
    return null;
  }
}

/** ArcGIS SQL date literal for where clauses (`date'2026-05-22'`). */
export function arcGisDateLiteral(daysAgo = 90): string {
  const d = new Date(Date.now() - daysAgo * 86400000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `date'${yyyy}-${mm}-${dd}'`;
}

function geomLatLng(feature: ArcGisFeature, attrs: SocrataRow): {
  lat: number | null;
  lng: number | null;
} {
  const lat =
    num(attrs.Latitude) ??
    num(attrs.latitude) ??
    num(attrs.Y) ??
    (feature.geometry?.y != null ? Number(feature.geometry.y) : null);
  const lng =
    num(attrs.Longitude) ??
    num(attrs.longitude) ??
    num(attrs.X) ??
    (feature.geometry?.x != null ? Number(feature.geometry.x) : null);
  if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    return { lat, lng };
  }
  // GeoJSON-style
  const coords = feature.geometry?.coordinates;
  if (coords && coords.length >= 2) {
    return { lat: coords[1], lng: coords[0] };
  }
  return { lat: null, lng: null };
}

/** Boston CKAN DataStore (not Socrata). */
export async function fetchBostonCkanRows(limit = 800): Promise<SocrataRow[]> {
  const resourceId =
    process.env.CITY_BOSTON_CKAN_RESOURCE_ID?.trim() ||
    "6ddcd912-32a0-43df-9908-63574f8c7e77";
  const res = await fetch(
    "https://data.boston.gov/api/3/action/datastore_search",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        resource_id: resourceId,
        limit,
        sort: "issued_date desc",
      }),
      next: { revalidate: 0 },
    },
  );
  if (!res.ok) {
    console.warn("[boston-ckan]", res.status);
    return [];
  }
  const body = (await res.json()) as {
    success?: boolean;
    result?: { records?: SocrataRow[] };
  };
  if (!body.success) return [];
  return body.result?.records ?? [];
}

function parseMoney(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function mapChicagoRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permit_) || str(row.id);
  const lat = num(row.latitude);
  const lng = num(row.longitude);
  const street =
    [
      str(row.street_number),
      str(row.street_direction),
      str(row.street_name),
      str(row.suffix),
    ]
      .filter(Boolean)
      .join(" ") || str(row.work_description);
  if (!id || lat == null || lng == null || !street) return null;
  const permitType = str(row.permit_type) || str(row.review_type);
  const workType = str(row.work_type);
  const desc = str(row.work_description);
  // Chicago often omits land-use; treat new construction / renovation-alteration
  // as commercial evidence so rows are not all unknown.
  let occupancy =
    permitType || workType || null;
  if (
    /new\s+construction/i.test(`${permitType} ${workType} ${desc}`) ||
    /renovation|alteration/i.test(`${permitType} ${workType}`)
  ) {
    occupancy = "Commercial";
  }
  return {
    id,
    address: street,
    latitude: lat,
    longitude: lng,
    zip: str(row.zip_code) || str(row.contact_1_zipcode),
    borough: str(row.community_area) ? `Community ${str(row.community_area)}` : "Chicago",
    description: desc,
    permitType,
    workType,
    status: str(row.permit_status) || str(row.permit_milestone),
    estimatedJobCost: parseMoney(row.reported_cost),
    filingDate: str(row.issue_date) || str(row.application_start_date),
    occupancy,
    buildingType: workType || permitType,
    ownerName: str(row.contact_1_name),
    applicantName: str(row.contact_2_name),
    sourceDataset: "chicago-building-permits",
  };
}

export function mapLaRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.pcis_permit) || str(row.permit_nbr) || str(row.id);
  const loc = (row.location_1 || row.geolocation) as
    | { type?: string; coordinates?: [number, number] }
    | undefined;
  const lng =
    loc?.coordinates?.[0] ?? num(row.longitude) ?? num(row.lon);
  const lat =
    loc?.coordinates?.[1] ?? num(row.latitude) ?? num(row.lat);
  const address =
    [
      str(row.address_start),
      str(row.street_direction),
      str(row.street_name),
      str(row.street_suffix),
    ]
      .filter(Boolean)
      .join(" ") || str(row.primary_address);
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.zip_code),
    borough:
      str(row.initiating_office) ||
      str(row.apc) ||
      str(row.cpa) ||
      "Los Angeles",
    description: str(row.work_description) || str(row.work_desc),
    permitType: str(row.permit_type) || str(row.permit_group),
    workType: str(row.permit_sub_type) || str(row.use_desc),
    status: str(row.latest_status) || str(row.status_desc),
    estimatedJobCost: parseMoney(row.valuation),
    filingDate: str(row.issue_date) || str(row.status_date),
    buildingType: str(row.use_desc) || str(row.permit_sub_type),
    occupancy: str(row.use_desc) || str(row.permit_sub_type),
    gcName: str(row.contractors_business_name),
    applicantName: str(row.applicant_first_name),
    sourceDataset: "la-building-permits",
  };
}

export function mapMiamiRow(row: SocrataRow): RawCityPermit | null {
  const id =
    str(row.ApplicationNumber) ||
    str(row.permit_number) ||
    str(row.ID) ||
    str(row.id);
  const lat = num(row.Latitude) ?? num(row.latitude) ?? num(row.lat);
  const lng = num(row.Longitude) ?? num(row.longitude) ?? num(row.lng);
  const address =
    str(row.DeliveryAddress) ||
    str(row.address) ||
    str(row.site_address) ||
    str(row.location);
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.CompanyZip) || str(row.zip) || str(row.zipcode),
    borough: "Miami",
    description:
      str(row.WorkItems) ||
      str(row.description) ||
      str(row.BuildingPermitStatusDescription),
    permitType: str(row.RequiredCertificate) || str(row.permit_type),
    status:
      str(row.BuildingPermitStatusDescription) ||
      str(row.status),
    estimatedJobCost: parseMoney(row.valuation) ?? parseMoney(row.EstimatedValue),
    filingDate: str(row.IssuedDate) || str(row.issue_date) || str(row.PlanCreatedDate),
    gcName: str(row.CompanyName),
    applicantName: str(row.CompanyName),
    sourceDataset: "miami-building-permits",
  };
}

/** DataSF Building Permits (p4e4-a5a7) — GeoJSON `location` Point. */
export function mapSanFranciscoRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permit_number) || str(row.record_id) || str(row.id);
  const loc = row.location as
    | { type?: string; coordinates?: [number, number] }
    | undefined;
  const lng = loc?.coordinates?.[0] ?? num(row.longitude);
  const lat = loc?.coordinates?.[1] ?? num(row.latitude);
  const address = [
    str(row.street_number),
    str(row.street_name),
    str(row.street_suffix),
  ]
    .filter(Boolean)
    .join(" ");
  if (!id || lat == null || lng == null || !address) return null;
  const estimated = parseMoney(row.estimated_cost);
  const revised = parseMoney(row.revised_cost);
  const cost =
    revised != null && revised > 1
      ? revised
      : estimated != null && estimated > 0
        ? estimated
        : revised;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.zipcode),
    borough:
      str(row.neighborhoods_analysis_boundaries) || "San Francisco",
    description: [
      str(row.description),
      str(row.proposed_use) ? `Use: ${str(row.proposed_use)}` : null,
      str(row.proposed_occupancy)
        ? `Occupancy: ${str(row.proposed_occupancy)}`
        : null,
    ]
      .filter(Boolean)
      .join(" — "),
    permitType:
      str(row.permit_type_definition) || str(row.permit_type),
    workType: str(row.permit_type_definition),
    status: str(row.status),
    estimatedJobCost: cost,
    filingDate:
      str(row.filed_date) ||
      str(row.issued_date) ||
      str(row.permit_creation_date),
    // Confirmed live: proposed_occupancy (B, M, R-2, R-2,B, …) + proposed_use
    occupancy: str(row.proposed_occupancy) || str(row.existing_occupancy),
    buildingType:
      str(row.proposed_use) ||
      str(row.existing_use) ||
      str(row.proposed_construction_type_description),
    sourceDataset: "sf-building-permits",
  };
}

export function mapBostonRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permitnumber) || str(row._id) || str(row.id);
  const lat = num(row.y_latitude) ?? num(row.latitude);
  const lng = num(row.x_longitude) ?? num(row.longitude);
  const address = str(row.address);
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.zip)?.replace(/\D/g, "").slice(0, 5) || null,
    borough: str(row.city) || "Boston",
    description: [str(row.description), str(row.comments)].filter(Boolean).join(" — "),
    permitType: str(row.permittypedescr) || str(row.worktype),
    workType: str(row.worktype),
    status: str(row.status),
    estimatedJobCost: parseMoney(row.declared_valuation),
    filingDate: str(row.issued_date),
    occupancy: str(row.occupancytype),
    applicantName: str(row.applicant),
    sourceDataset: "boston-approved-building-permits",
  };
}

/** Seattle Building Permits — data.seattle.gov 76t5-zqzr */
export function mapSeattleRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permitnum) || str(row.id);
  const lat = num(row.latitude);
  const lng = num(row.longitude);
  const address = str(row.originaladdress1);
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.originalzip),
    borough: str(row.originalcity) || "Seattle",
    description: str(row.description),
    permitType:
      str(row.permittypedesc) ||
      str(row.permittypemapped) ||
      str(row.permitclass),
    workType: str(row.permitclass) || str(row.permitclassmapped),
    status: str(row.statuscurrent),
    estimatedJobCost: parseMoney(row.estprojectcost),
    filingDate: str(row.issueddate) || str(row.applieddate),
    occupancy: str(row.permitclassmapped) || str(row.housingcategory),
    buildingType: str(row.permitclass) || str(row.permittypemapped),
    gcName: str(row.contractorcompanyname),
    sourceDataset: "seattle-building-permits",
  };
}

/** Fort Worth CIVIC/Permits ArcGIS layer 0 */
export function mapFortWorthFeature(feature: ArcGisFeature): RawCityPermit | null {
  const row = feature.attributes;
  const id =
    str(row.Permit_No) ||
    str(row.Unique_ID) ||
    str(row.CAPID) ||
    str(row.OBJECTID);
  const { lat, lng } = geomLatLng(feature, row);
  const address =
    str(row.Address) ||
    [str(row.Addr_No), str(row.Direction), str(row.Street_Name), str(row.Street_Suffix)]
      .filter(Boolean)
      .join(" ");
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.Zip_Code),
    borough: "Fort Worth",
    description: str(row.B1_WORK_DESC) || str(row.Specific_Use),
    permitType:
      str(row.Permit_Type) ||
      str(row.Permit_SubType) ||
      str(row.Permit_Category),
    workType: str(row.Permit_SubType) || str(row.Use_Type),
    status: str(row.Current_Status),
    estimatedJobCost: parseMoney(row.JobValue),
    filingDate:
      arcGisEpochToIso(row.File_Date) || arcGisEpochToIso(row.Status_Date),
    occupancy: str(row.Use_Type),
    buildingType: str(row.Permit_Type),
    ownerName: str(row.Owner_Full_Name),
    sourceDataset: "fort-worth-civic-permits",
  };
}

/**
 * Miami-Dade County Building Permits (MD_LandInformation / layer 1).
 * No job-value field — estimatedJobCost stays null; Buy Score renormalizes.
 */
export function mapMiamiDadeFeature(feature: ArcGisFeature): RawCityPermit | null {
  const row = feature.attributes;
  const id =
    str(row.PROCNUM) ||
    (row.ID != null ? String(row.ID) : null) ||
    str(row.OBJECTID);
  const { lat, lng } = geomLatLng(feature, row);
  const address = str(row.ADDRESS)?.replace(/\s+/g, " ").trim() || null;
  if (!id || lat == null || lng == null || !address) return null;
  const descParts = [
    str(row.DESC1),
    str(row.DESC2),
    str(row.FFRMLINE),
  ]
    .filter(Boolean)
    .map((s) => s!.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const statusCode = str(row.BPSTATUS);
  const status =
    statusCode === "A"
      ? "Active"
      : statusCode === "E"
        ? "Expired"
        : statusCode === "F"
          ? "Finalized"
          : statusCode;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: null,
    borough: "Miami-Dade",
    description: descParts.join(" — ") || null,
    permitType: str(row.TYPE) || str(row.APPTYPE),
    workType: str(row.FFRMLINE) || str(row.TYPE),
    status,
    estimatedJobCost: null,
    filingDate: arcGisEpochToIso(row.ISSUDATE) || arcGisEpochToIso(row.LSTINSDT),
    occupancy: str(row.RESCOMM) === "C" ? "Commercial" : str(row.RESCOMM) === "R" ? "Residential" : str(row.PROPUSE),
    buildingType: str(row.TYPE),
    gcName: str(row.CONTRNAME)?.replace(/\s+/g, " ").trim() || null,
    sourceDataset: "miami-dade-county-building-permits",
  };
}

/** Austin Issued Construction Permits — data.austintexas.gov 3syk-w9eu */
export function mapAustinRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permit_number) || str(row.permit_num) || str(row.id);
  const lat = num(row.latitude);
  const lng = num(row.longitude);
  const address =
    str(row.permit_location) ||
    str(row.original_address1) ||
    str(row.address);
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.zip_code) || str(row.zipcode),
    borough: str(row.council_district)
      ? `Council ${str(row.council_district)}`
      : "Austin",
    description: str(row.description),
    permitType: str(row.permit_type_desc) || str(row.permittype),
    workType: str(row.work_class) || str(row.permit_class),
    status: str(row.status_current),
    estimatedJobCost:
      parseMoney(row.total_job_valuation) ??
      parseMoney(row.total_valuation_remodel) ??
      parseMoney(row.valuation),
    filingDate: str(row.issue_date) || str(row.applieddate),
    occupancy: str(row.permit_class_mapped) || str(row.permit_class),
    buildingType: str(row.permit_class) || str(row.work_class),
    sourceDataset: "austin-issued-construction-permits",
  };
}

/** Vancouver issued-building-permits (Opendatasoft Explore API v2.1). Costs are CAD. */
export function mapVancouverRecord(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permitnumber) || str(row.permit_number);
  const point = row.geo_point_2d as { lat?: number; lon?: number } | undefined;
  const geom = row.geom as
    | { geometry?: { coordinates?: [number, number] } }
    | undefined;
  const lat =
    num(point?.lat) ??
    (geom?.geometry?.coordinates ? num(geom.geometry.coordinates[1]) : null);
  const lng =
    num(point?.lon) ??
    (geom?.geometry?.coordinates ? num(geom.geometry.coordinates[0]) : null);
  const address = str(row.address);
  if (!id || lat == null || lng == null || !address) return null;
  const use = Array.isArray(row.propertyuse)
    ? (row.propertyuse as unknown[]).map(String).join(", ")
    : str(row.propertyuse);
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: null,
    borough: str(row.geolocalarea) || "Vancouver",
    description: [str(row.projectdescription), use ? `Use: ${use}` : null, "Value CAD"]
      .filter(Boolean)
      .join(" — "),
    permitType: str(row.typeofwork) || str(row.permitcategory),
    workType: str(row.permitcategory) || str(row.typeofwork),
    status: "Issued",
    estimatedJobCost: parseMoney(row.projectvalue),
    filingDate: str(row.issuedate),
    occupancy: use,
    buildingType: str(row.specificusecategory) || use,
    applicantName: str(row.applicant),
    gcName: str(row.buildingcontractor),
    sourceDataset: "vancouver-issued-building-permits-cad",
  };
}

/** Philadelphia L&I permits via CARTO SQL (`permits` table). */
export function mapPhiladelphiaCartoRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permitnumber) || str(row.cartodb_id);
  const lat = num(row.lat) ?? num(row.latitude);
  const lng = num(row.lng) ?? num(row.longitude);
  const address = str(row.address);
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.zip) || str(row.zipcode),
    borough: "Philadelphia",
    description: str(row.approvedscopeofwork) || str(row.permitdescription),
    permitType: str(row.permittype) || str(row.permitdescription),
    workType: str(row.typeofwork),
    status: str(row.status),
    estimatedJobCost: parseMoney(row.declaredvaluation) ?? parseMoney(row.valuation),
    filingDate: str(row.permitissuedate),
    occupancy: str(row.commercialorresidential),
    buildingType: str(row.typeofwork),
    gcName: str(row.contractorname),
    sourceDataset: "philadelphia-li-permits-carto",
  };
}

/** New Orleans permits — data.nola.gov rcm3-fn58 */
export function mapNewOrleansRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.numstring) || str(row.permitnum) || str(row.id);
  const loc = row.location_1 as
    | { latitude?: string | number; longitude?: string | number }
    | undefined;
  const lat = num(loc?.latitude) ?? num(row.latitude);
  const lng = num(loc?.longitude) ?? num(row.longitude);
  const address = str(row.address);
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: null,
    borough: str(row.councildist) ? `District ${str(row.councildist)}` : "New Orleans",
    description: str(row.description),
    permitType: str(row.type) || str(row.code),
    workType: str(row.division) || str(row.code),
    status: str(row.currentstatus),
    estimatedJobCost: parseMoney(row.constrval),
    filingDate: str(row.issuedate) || str(row.filingdate),
    occupancy: str(row.landuse) || str(row.landuseshort),
    buildingType: str(row.landuseshort) || str(row.type),
    applicantName: str(row.applicant),
    ownerName: str(row.owner),
    sourceDataset: "new-orleans-permits-rcm3-fn58",
  };
}

/** Portland BDS commercial permit ArcGIS layers. */
export function mapPortlandFeature(feature: ArcGisFeature): RawCityPermit | null {
  const row = feature.attributes;
  const id =
    str(row.APPLICATION) ||
    str(row.FOLDERKEY) ||
    (row.OBJECTID != null ? String(row.OBJECTID) : null);
  const { lat, lng } = geomLatLng(feature, row);
  const address = [
    str(row.HOUSE)?.trim(),
    str(row.DIRECTION),
    str(row.PROPSTREET),
    str(row.STREETTYPE),
  ]
    .filter(Boolean)
    .join(" ");
  if (!id || lat == null || lng == null || !address) return null;
  return {
    id,
    address,
    latitude: lat,
    longitude: lng,
    zip: null,
    borough: str(row.NEIGHBORHOOD) || str(row.CITY) || "Portland",
    description: str(row.WORK_DESCRIPTION) || str(row.DESCRIPTION),
    permitType: str(row.PERMIT) || str(row.FOLDERTYPE),
    workType: str(row.TYPE),
    status: str(row.STATUS),
    estimatedJobCost: null,
    filingDate: arcGisEpochToIso(row.ISSUED) || arcGisEpochToIso(row.INTAKECOMPLETEDATE),
    occupancy: str(row.TYPE),
    buildingType: str(row.PERMIT),
    sourceDataset: "portland-bds-permit",
  };
}

export async function ingestCity(
  city: CityCode,
  permits: RawCityPermit[],
) {
  return buildScoredProjects(city, permits).projects;
}
