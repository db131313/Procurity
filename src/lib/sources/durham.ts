import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchArcGisFeatures } from "@/lib/cities/fetch";
import { mapDurhamFeature } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Durham NC — Active Building Permits (ArcGIS).
 * Substitute for Atlanta: no verified City of Atlanta open building-permit API
 * with commercial fields + coordinates (Dec 2026). Louisville Metro commercial
 * layer was also stale (newest ~2019), so Durham is the replacement.
 */
const LAYER =
  "https://services2.arcgis.com/G5vR3cOjh6g2Ed8E/arcgis/rest/services/Permits/FeatureServer/13";

export class DurhamSource implements DataSource {
  meta = {
    id: "durham" as const,
    name: "Durham",
    county: "Durham County",
    state: "NC",
    status: "live" as const,
    description:
      "Durham active building permits (city/county ArcGIS). Stand-in for Atlanta open API gap.",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const features = await fetchArcGisFeatures(
      LAYER,
      {
        where: `P_Status = 'ISS' OR P_Status = 'ISSUED' OR P_Status = 'ACT' OR P_Status IS NOT NULL`,
        orderByFields: "OBJECTID DESC",
      },
      { limit: 1200, pageSize: 1000, throwOnError: true },
    );
    if (!features.length) {
      throw new Error("Durham returned 0 active building permits");
    }
    const permits = features
      .map(mapDurhamFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("durham", permits);
    await replaceProjects(projects, [], { cities: ["durham"] });
    return projects;
  }
}

export const durhamSource = new DurhamSource();
