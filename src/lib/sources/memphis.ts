import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import {
  arcGisDateLiteral,
  fetchArcGisFeatures,
} from "@/lib/cities/fetch";
import { mapMemphisFeature } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Memphis TN — DPD Building Permits (ArcGIS).
 * Substitute for Fort Lauderdale: city BuildingPermits MapServer returned
 * "Service not started" during verification (Dec 2026).
 */
const LAYER =
  "https://services2.arcgis.com/saWmpKJIUAjyyNVc/arcgis/rest/services/DPD_Building_Permits/FeatureServer/0";

export class MemphisSource implements DataSource {
  meta = {
    id: "memphis" as const,
    name: "Memphis",
    county: "Shelby County",
    state: "TN",
    status: "live" as const,
    description:
      "Memphis DPD building permits. Stand-in while Fort Lauderdale GIS BuildingPermits service is down.",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 365;
    const since = arcGisDateLiteral(days);
    const features = await fetchArcGisFeatures(
      LAYER,
      {
        where: `Issued_Date >= ${since} AND Latitude IS NOT NULL AND Sub_Type <> 'Residential' AND (Sub_Type LIKE '%Commercial%' OR Sub_Type LIKE '%Multi%' OR Sub_Type LIKE '%Industrial%' OR Sub_Type LIKE '%Office%' OR Construction_Type LIKE '%Commercial%')`,
        orderByFields: "Issued_Date DESC",
      },
      { limit: 1200, pageSize: 1000, throwOnError: true },
    );
    if (!features.length) {
      // Broader commercialish pull if Sub_Type values differ
      const fallback = await fetchArcGisFeatures(
        LAYER,
        {
          where: `Issued_Date >= ${since} AND Latitude IS NOT NULL AND Sub_Type <> 'Residential'`,
          orderByFields: "Issued_Date DESC",
        },
        { limit: 1200, pageSize: 1000, throwOnError: true },
      );
      if (!fallback.length) {
        throw new Error("Memphis DPD returned 0 non-residential permits in window");
      }
      const permits = fallback
        .map(mapMemphisFeature)
        .filter((p): p is NonNullable<typeof p> => p != null);
      const { projects } = buildScoredProjects("memphis", permits);
      await replaceProjects(projects, [], { cities: ["memphis"] });
      return projects;
    }
    const permits = features
      .map(mapMemphisFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("memphis", permits);
    await replaceProjects(projects, [], { cities: ["memphis"] });
    return projects;
  }
}

export const memphisSource = new MemphisSource();
