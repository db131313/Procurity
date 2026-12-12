import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import {
  arcGisDateLiteral,
  fetchArcGisFeatures,
} from "@/lib/cities/fetch";
import { mapNashvilleFeature } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Nashville / Davidson — Building Permits Issued (ArcGIS FeatureServer).
 * https://services2.arcgis.com/HdTo6HJqh92wn4D8/.../Building_Permits_Issued_2
 */
const LAYER =
  "https://services2.arcgis.com/HdTo6HJqh92wn4D8/arcgis/rest/services/Building_Permits_Issued_2/FeatureServer/0";

export class NashvilleSource implements DataSource {
  meta = {
    id: "nashville" as const,
    name: "Nashville",
    county: "Davidson County",
    state: "TN",
    status: "live" as const,
    description:
      "Metro Nashville building permits issued (commercial / non-residential types).",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 365;
    const since = arcGisDateLiteral(days);
    const features = await fetchArcGisFeatures(
      LAYER,
      {
        where: `Date_Issued >= ${since} AND Lat IS NOT NULL AND (Permit_Type_Description LIKE '%Commercial%' OR Permit_Type_Description LIKE '%Building Commercial%' OR Permit_Type_Description LIKE '%Multi%' OR Permit_Type_Description LIKE '%Industrial%' OR Permit_Type_Description LIKE '%Hotel%' OR Permit_Type_Description LIKE '%Office%' OR Permit_Type_Description LIKE '%Retail%' OR Permit_Type_Description LIKE '%Institutional%')`,
        orderByFields: "Date_Issued DESC",
      },
      { limit: 1200, pageSize: 1000, throwOnError: true },
    );
    if (!features.length) {
      throw new Error("Nashville returned 0 commercial building permits in window");
    }
    const permits = features
      .map(mapNashvilleFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("nashville", permits);
    await replaceProjects(projects, [], { cities: ["nashville"] });
    return projects;
  }
}

export const nashvilleSource = new NashvilleSource();
