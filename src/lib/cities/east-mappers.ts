/**
 * RawCityPermit mappers for East Coast / Southeast city adapters.
 */

import type { RawCityPermit } from "./score-permits";
import {
  arcGisEpochToIso,
  polygonRingCentroid,
  type ArcGisFeature,
} from "./fetch";
import { socrataHelpers, type SocrataRow } from "@/lib/sources/socrata-generic";

const { str, num } = socrataHelpers;

function parseMoney(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function featureLatLng(feature: ArcGisFeature, attrs: SocrataRow) {
  const lat =
    num(attrs.LATITUDE) ??
    num(attrs.Latitude) ??
    num(attrs.latitude) ??
    num(attrs.latitude_perm) ??
    num(attrs.Lat) ??
    (feature.geometry?.y != null ? Number(feature.geometry.y) : null);
  const lng =
    num(attrs.LONGITUDE) ??
    num(attrs.Longitude) ??
    num(attrs.longitude) ??
    num(attrs.longitude_perm) ??
    num(attrs.Lon) ??
    (feature.geometry?.x != null ? Number(feature.geometry.x) : null);
  if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    return { lat, lng };
  }
  const c = polygonRingCentroid(
    feature.geometry as ArcGisFeature["geometry"] & { rings?: number[][][] },
  );
  return c ?? { lat: null, lng: null };
}

/** Open Data DC Building Permits (DCRA FeatureServer yearly layers). */
export function mapWashingtonDcFeature(
  feature: ArcGisFeature,
): RawCityPermit | null {
  const a = feature.attributes;
  const id = str(a.PERMIT_ID) || str(a.DCRAINTERNALNUMBER);
  const { lat, lng } = featureLatLng(feature, a);
  const address = str(a.FULL_ADDRESS);
  if (!id || !address || lat == null || lng == null) return null;
  const type = [
    str(a.PERMIT_TYPE_NAME),
    str(a.PERMIT_SUBTYPE_NAME),
    str(a.PERMIT_CATEGORY_NAME),
  ]
    .filter(Boolean)
    .join(" / ");
  const zoning = str(a.ZONING) || "";
  // DC zoning: C/MU/PDR/CM = commercial-ish; R/RF = residential.
  const occupancy = /^R(-|\d|$)|RF|RA/i.test(zoning)
    ? "Residential"
    : /^(C|MU|CM|PDR|D-|NC)/i.test(zoning) || /commercial|retail|office|hotel/i.test(type)
      ? "Commercial"
      : zoning || type || "Commercial";
  return {
    id: `dc-${id}`,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(a.ZIPCODE),
    borough: str(a.WARD) ? `Ward ${str(a.WARD)}` : "Washington DC",
    description: [str(a.DESC_OF_WORK), zoning ? `Zoning ${zoning}` : ""]
      .filter(Boolean)
      .join(" — "),
    permitType: type || "Building permit",
    workType: str(a.PERMIT_SUBTYPE_NAME) || str(a.PERMIT_TYPE_NAME),
    status: str(a.APPLICATION_STATUS_NAME),
    estimatedJobCost: parseMoney(a.FEES_PAID),
    filingDate: arcGisEpochToIso(a.ISSUE_DATE),
    occupancy,
    buildingType: str(a.PERMIT_TYPE_NAME),
    ownerName: str(a.OWNER_NAME),
    applicantName: str(a.PERMIT_APPLICANT),
    sourceDataset: "dc-dcra-building-permits",
  };
}

/** Baltimore Housing and Building Permits 2019–Present. */
export function mapBaltimoreFeature(
  feature: ArcGisFeature,
): RawCityPermit | null {
  const a = feature.attributes;
  const id = str(a.CaseNumber) || str(a.OBJECTID);
  const { lat, lng } = featureLatLng(feature, a);
  const address = str(a.Address);
  if (!id || !address || lat == null || lng == null) return null;
  const use = str(a.ProposedUse) || str(a.ExistingUse);
  return {
    id: `bal-${id}`,
    address,
    latitude: lat,
    longitude: lng,
    zip: null,
    borough: str(a.Neighborhood) || "Baltimore",
    description: str(a.Description) || str(a.PermitName),
    permitType: str(a.PermitName) || "Building permit",
    workType: use,
    status: null,
    estimatedJobCost: parseMoney(a.Cost),
    filingDate: arcGisEpochToIso(a.IssuedDate),
    occupancy: use,
    buildingType: use,
    sourceDataset: "baltimore-dhcd-building-permits",
  };
}

/** Durham NC Active Building Permits. */
export function mapDurhamFeature(
  feature: ArcGisFeature,
): RawCityPermit | null {
  const a = feature.attributes;
  const id = str(a.Permit_ID) || str(a.OBJECTID);
  const { lat, lng } = featureLatLng(feature, a);
  const address = str(a.SiteAdd);
  if (!id || !address || lat == null || lng == null) return null;
  const desc = str(a.P_Descript) || "";
  const type = str(a.P_Type) || "Building";
  // Heuristic occupancy from description (layer has no use class).
  // Non-residential BI_BLD rows default to Commercial so classifyUse can keep
  // them; residential keywords still drop.
  const occupancy = /single[-\s]?family|detached garage|residential|dwelling|adu\b|1[-\s]?family|2[-\s]?family|townhouse|condo/i.test(
    desc,
  )
    ? "Residential"
    : "Commercial";
  return {
    id: `dur-${id}`,
    address,
    latitude: lat,
    longitude: lng,
    zip: null,
    borough: str(a.BUILD_DIST) || "Durham",
    description: desc,
    permitType: type,
    workType: str(a.P_Activity),
    status: str(a.P_Status),
    estimatedJobCost: null,
    filingDate: null,
    occupancy,
    buildingType: type,
    sourceDataset: "durham-active-building-permits",
  };
}

/** City of Raleigh Building Permits (past 180 days / main layer). */
export function mapRaleighFeature(
  feature: ArcGisFeature,
): RawCityPermit | null {
  const a = feature.attributes;
  const id = str(a.permitnum) || str(a.OBJECTID);
  const lat = num(a.latitude_perm) ?? feature.geometry?.y ?? null;
  const lng = num(a.longitude_perm) ?? feature.geometry?.x ?? null;
  const address =
    str(a.originaladdress1) ||
    [str(a.streetnum), str(a.streetdirectionprefix), str(a.streetname), str(a.streettype)]
      .filter(Boolean)
      .join(" ");
  if (!id || !address || lat == null || lng == null) return null;
  const occupancy =
    str(a.permitclassmapped) ||
    str(a.proposeduse) ||
    str(a.occupancyclass) ||
    str(a.landusedescription);
  return {
    id: `ral-${id}`,
    address,
    latitude: Number(lat),
    longitude: Number(lng),
    zip: str(a.originalzip),
    borough: str(a.originalcity) || "Raleigh",
    description:
      str(a.proposedworkdescription) ||
      str(a.description) ||
      str(a.proposeduse),
    permitType: str(a.permittypemapped) || str(a.permittype),
    workType: str(a.workclassmapped) || str(a.workclass),
    status: str(a.statuscurrentmapped) || str(a.statuscurrent),
    estimatedJobCost: parseMoney(a.estprojectcost),
    filingDate: arcGisEpochToIso(a.issueddate) || arcGisEpochToIso(a.applieddate),
    occupancy,
    buildingType: str(a.permitclassmapped) || str(a.const_type),
    gcName: str(a.contractorcompanyname),
    ownerName: str(a.parcelownername),
    sourceDataset: "raleigh-building-permits",
  };
}

/** Charlotte Land Development commercial projects (city GIS — not Meck Accela). */
export function mapCharlotteFeature(
  feature: ArcGisFeature,
): RawCityPermit | null {
  const a = feature.attributes;
  const id = str(a.ProjectNumber) || str(a.UID) || str(a.OBJECTID);
  const c = featureLatLng(feature, a);
  const address = str(a.Address);
  if (!id || !address || c.lat == null || c.lng == null) return null;
  return {
    id: `clt-${id}`,
    address,
    latitude: c.lat,
    longitude: c.lng,
    zip: null,
    borough: "Charlotte",
    description: str(a.ProjectName) || str(a.ProjectType),
    permitType: str(a.ProjectType) || "Commercial land development",
    workType: str(a.ProjectType),
    status: str(a.Status) || str(a.Category),
    estimatedJobCost: null,
    filingDate: arcGisEpochToIso(a.OpenDate) || arcGisEpochToIso(a.StatusDate),
    occupancy: "Commercial",
    buildingType: "Commercial",
    sourceDataset: "charlotte-landdev-commercial",
  };
}

/** Metro Nashville Building Permits Issued. */
export function mapNashvilleFeature(
  feature: ArcGisFeature,
): RawCityPermit | null {
  const a = feature.attributes;
  const id = str(a.Permit__) || str(a.IVR_Trk_) || str(a.ObjectId);
  const lat = num(a.Lat) ?? feature.geometry?.y ?? null;
  const lng = num(a.Lon) ?? feature.geometry?.x ?? null;
  const address = str(a.Address);
  if (!id || !address || lat == null || lng == null) return null;
  const type =
    str(a.Permit_Type_Description) || str(a.Permit_Subtype_Description);
  return {
    id: `nsh-${id}`,
    address,
    latitude: Number(lat),
    longitude: Number(lng),
    zip: str(a.ZIP),
    borough: str(a.City) || "Nashville",
    description: str(a.Purpose) || str(a.Permit_Subtype_Description),
    permitType: type,
    workType: str(a.Permit_Subtype_Description),
    status: null,
    estimatedJobCost: parseMoney(a.Const_Cost),
    filingDate: arcGisEpochToIso(a.Date_Issued) || arcGisEpochToIso(a.Date_Entered),
    occupancy: type,
    buildingType: type,
    gcName: str(a.Contact),
    sourceDataset: "nashville-building-permits-issued",
  };
}

/** Orlando Permit Applications (Socrata ryhf-m453). */
export function mapOrlandoRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permit_number);
  const address = str(row.permit_address);
  // `location` in this dataset is often a suite string, not a point.
  const loc =
    row.location && typeof row.location === "object"
      ? (row.location as { coordinates?: [number, number]; type?: string })
      : undefined;
  const geo = row.geocoded_column as
    | { coordinates?: [number, number]; latitude?: string; longitude?: string }
    | undefined;
  const lat =
    num(geo?.latitude) ??
    (geo?.coordinates ? num(geo.coordinates[1]) : null) ??
    (loc?.coordinates ? num(loc.coordinates[1]) : null);
  const lng =
    num(geo?.longitude) ??
    (geo?.coordinates ? num(geo.coordinates[0]) : null) ??
    (loc?.coordinates ? num(loc.coordinates[0]) : null);
  if (!id || !address) return null;
  if (lat == null || lng == null) return null;
  return {
    id: `orl-${id}`,
    address,
    latitude: lat,
    longitude: lng,
    zip: null,
    borough: str(row.neighborhood) || "Orlando",
    description: str(row.project_name) || str(row.worktype),
    permitType: str(row.application_type),
    workType: str(row.worktype),
    status: str(row.application_status),
    estimatedJobCost: parseMoney(row.estimated_cost),
    filingDate: str(row.issue_permit_date) || str(row.processed_date),
    occupancy: str(row.plan_review_type),
    buildingType: str(row.plan_review_type),
    gcName: str(row.contractor_name) || str(row.contractor),
    ownerName: str(row.property_owner_name) || str(row.parcel_owner_name),
    sourceDataset: "orlando-permit-applications",
  };
}

/** Hillsborough / Tampa issued commercial permits. */
export function mapTampaFeature(feature: ArcGisFeature): RawCityPermit | null {
  const a = feature.attributes;
  const id = str(a.PERMIT__) || str(a.OBJECTID);
  const { lat, lng } = featureLatLng(feature, a);
  const address = str(a.ADDRESS);
  if (!id || !address || lat == null || lng == null) return null;
  return {
    id: `tpa-${id}`,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(a.CITY_1)?.match(/\d{5}/)?.[0] ?? null,
    borough: str(a.CITY_1) || "Tampa",
    description: str(a.JOB_TITLE) || str(a.OCC_TYPE_DESC),
    permitType: str(a.PERMIT_TYPE) || str(a.COMP_TYPE),
    workType: str(a.OCC_TYPE_DESC) || str(a.OCC_CLASS_DESC),
    status: str(a.STATUS_1),
    estimatedJobCost: parseMoney(a.VAL_TOTAL),
    filingDate: arcGisEpochToIso(a.Issued),
    occupancy: str(a.PERMIT_TYPE) || str(a.OCC_CLASS_DESC),
    buildingType: str(a.OCC_CLASS_DESC),
    sourceDataset: "hillsborough-issued-permits",
  };
}

/** Memphis DPD Building Permits (substitute for Fort Lauderdale — FTL MapServer down). */
export function mapMemphisFeature(
  feature: ArcGisFeature,
): RawCityPermit | null {
  const a = feature.attributes;
  const id = str(a.Record_ID) || str(a.ObjectId);
  const lat = num(a.Latitude) ?? feature.geometry?.y ?? null;
  const lng = num(a.Longitude) ?? feature.geometry?.x ?? null;
  const address = str(a.Address);
  if (!id || !address || lat == null || lng == null) return null;
  return {
    id: `mem-${id}`,
    address,
    latitude: Number(lat),
    longitude: Number(lng),
    zip: str(a.ZIP_Code),
    borough: str(a.City) || "Memphis",
    description: str(a.Description),
    permitType: str(a.Sub_Type) || str(a.Construction_Type),
    workType: str(a.Construction_Type),
    status: null,
    estimatedJobCost: parseMoney(a.Valuation),
    filingDate: arcGisEpochToIso(a.Issued_Date),
    occupancy: (() => {
      const s = str(a.Sub_Type) || "";
      if (/^COM$/i.test(s) || /commercial/i.test(s)) return "Commercial";
      if (/^RES$/i.test(s) || /residential/i.test(s)) return "Residential";
      return s || null;
    })(),
    buildingType: str(a.Sub_Type),
    sourceDataset: "memphis-dpd-building-permits",
  };
}

/** Pittsburgh PLI Permits via WPRDC CKAN datastore. */
export function mapPittsburghRow(row: SocrataRow): RawCityPermit | null {
  const id = str(row.permit_id) || str(row._id);
  const lat = num(row.latitude);
  const lng = num(row.longitude);
  const address = str(row.address);
  if (!id || !address || lat == null || lng == null) return null;
  return {
    id: `pit-${id}`,
    address,
    latitude: lat,
    longitude: lng,
    zip: str(row.zip_code),
    borough: str(row.neighborhood) || "Pittsburgh",
    description: str(row.work_description),
    permitType: str(row.permit_type) || str(row.work_type),
    workType: str(row.work_type),
    status: str(row.status),
    estimatedJobCost: parseMoney(row.total_project_value),
    filingDate: str(row.issue_date),
    occupancy: str(row.commercial_or_residential),
    buildingType: str(row.commercial_or_residential),
    gcName: str(row.contractor_name),
    ownerName: str(row.owner_name),
    sourceDataset: "pittsburgh-pli-permits-wprdc",
  };
}
