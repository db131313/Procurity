import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import {
  arcGisDateLiteral,
  fetchArcGisFeatures,
} from "@/lib/cities/fetch";
import { mapRaleighFeature } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Raleigh NC — Building Permits Issued Past 180 Days (+ main layer fallback).
 * https://services.arcgis.com/v400IkDOw1ad7Yad/arcgis/rest/services/Building_Permits_Issued_Past_180_Days
 */
const PAST_180 =
  "https://services.arcgis.com/v400IkDOw1ad7Yad/arcgis/rest/services/Building_Permits_Issued_Past_180_Days/FeatureServer/0";
const MAIN =
  "https://services.arcgis.com/v400IkDOw1ad7Yad/arcgis/rest/services/Building_Permits/FeatureServer/0";

export class RaleighSource implements DataSource {
  meta = {
    id: "raleigh" as const,
    name: "Raleigh",
    county: "Wake County",
    state: "NC",
    status: "live" as const,
    description:
      "City of Raleigh building permits (Non-Residential / commercial occupancy).",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 180;
    const sinceMs = Date.now() - days * 86400000;
    let features = await fetchArcGisFeatures(
      PAST_180,
      {
        where: `permitclassmapped = 'Non-Residential' AND permittypemapped = 'Building' AND latitude_perm IS NOT NULL`,
        orderByFields: "issueddate DESC",
      },
      { limit: 1200, pageSize: 1000, throwOnError: true },
    );
    if (features.length < 25) {
      const since = arcGisDateLiteral(days);
      features = await fetchArcGisFeatures(
        MAIN,
        {
          where: `permitclassmapped = 'Non-Residential' AND permittypemapped = 'Building' AND issueddate >= ${since} AND latitude_perm IS NOT NULL`,
          orderByFields: "issueddate DESC",
        },
        { limit: 1200, pageSize: 1000, throwOnError: true },
      );
    }
    // Drop stale if layer ignores date
    features = features.filter((f) => {
      const d = f.attributes.issueddate;
      const n = typeof d === "number" ? d : Number(d);
      return !Number.isFinite(n) || n >= sinceMs;
    });
    if (!features.length) {
      throw new Error("Raleigh returned 0 Non-Residential building permits");
    }
    const permits = features
      .map(mapRaleighFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("raleigh", permits);
    await replaceProjects(projects, [], { cities: ["raleigh"] });
    return projects;
  }
}

export const raleighSource = new RaleighSource();
