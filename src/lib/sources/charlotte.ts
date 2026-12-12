import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchArcGisFeatures } from "@/lib/cities/fetch";
import { mapCharlotteFeature } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Charlotte NC — City Land Development Commercial Projects only.
 * Mecklenburg County Accela FeatureServer metadata historically warns against
 * secondary redistribution, so we do NOT ingest that county feed.
 */
const LAYER =
  "https://gis.charlottenc.gov/arcgis/rest/services/PLN/LandDevCommercialProjects/MapServer/0";

export class CharlotteSource implements DataSource {
  meta = {
    id: "charlotte" as const,
    name: "Charlotte",
    county: "Mecklenburg County",
    state: "NC",
    status: "live" as const,
    description:
      "City of Charlotte land-development commercial projects (city GIS; not Meck Accela).",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const features = await fetchArcGisFeatures(
      LAYER,
      {
        where: `Category = 'Active' OR Status = 'Approved' OR Status = 'Under Review' OR ProjectType LIKE '%Commercial%'`,
        orderByFields: "OpenDate DESC",
      },
      { limit: 1000, pageSize: 500, throwOnError: true },
    );
    if (!features.length) {
      throw new Error("Charlotte LandDev commercial layer returned 0 projects");
    }
    const permits = features
      .map(mapCharlotteFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("charlotte", permits);
    await replaceProjects(projects, [], { cities: ["charlotte"] });
    return projects;
  }
}

export const charlotteSource = new CharlotteSource();
