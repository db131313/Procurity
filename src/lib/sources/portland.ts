import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import {
  arcGisDateLiteral,
  fetchArcGisFeatures,
  mapPortlandFeature,
} from "@/lib/cities/fetch";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Portland OR BDS commercial permits (portlandmaps ArcGIS).
 * Layers 1 (addition/alteration) + 2 (new commercial construction).
 */
export class PortlandSource implements DataSource {
  meta = {
    id: "portland" as const,
    name: "Portland",
    county: "Multnomah County",
    state: "OR",
    status: "live" as const,
    description:
      "Live Portland BDS commercial building permits via portlandmaps ArcGIS.",
  };

  layerBase() {
    return (
      process.env.CITY_PORTLAND_BDS_LAYER?.trim() ||
      "https://www.portlandmaps.com/arcgis/rest/services/Public/BDS_Permit/MapServer"
    );
  }

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 90;
    const sinceLit = arcGisDateLiteral(days);
    const where = `ISSUED >= ${sinceLit}`;
    const layers = [1, 2];
    const features = (
      await Promise.all(
        layers.map((id) =>
          fetchArcGisFeatures(`${this.layerBase()}/${id}`, { where }, {
            limit: 600,
          }),
        ),
      )
    ).flat();
    const permits = features
      .map(mapPortlandFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("portland", permits);
    await replaceProjects(projects, [], { cities: ["portland"] });
    return projects;
  }
}

export const portlandSource = new PortlandSource();
