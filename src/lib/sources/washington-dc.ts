import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import {
  arcGisDateLiteral,
  fetchArcGisFeatures,
} from "@/lib/cities/fetch";
import { mapWashingtonDcFeature } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Washington, DC — Open Data DC / DCRA Building Permits (yearly FeatureServer layers).
 * Layers 17 (2025) + 18 (2026). Licence: CC BY 4.0.
 */
const BASE =
  "https://maps2.dcgis.dc.gov/dcgis/rest/services/FEEDS/DCRA/FeatureServer";

export class WashingtonDcSource implements DataSource {
  meta = {
    id: "washington_dc" as const,
    name: "Washington, DC",
    county: "District of Columbia",
    state: "DC",
    status: "live" as const,
    description:
      "DC Department of Buildings permits via Open Data DC DCRA FeatureServer (current + prior year).",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 365;
    const since = arcGisDateLiteral(days);
    const layers = [18, 17]; // 2026 then 2025
    const features = [];
    for (const layer of layers) {
      let chunk = [];
      try {
        chunk = await fetchArcGisFeatures(
          `${BASE}/${layer}`,
          {
            where: `ISSUE_DATE >= ${since} AND LATITUDE IS NOT NULL`,
            orderByFields: "ISSUE_DATE DESC",
          },
          { limit: 600, pageSize: 600, throwOnError: true },
        );
      } catch {
        // Some DC layers 500 on date+order combos — fall back to plain pull.
        chunk = await fetchArcGisFeatures(
          `${BASE}/${layer}`,
          { where: "LATITUDE IS NOT NULL" },
          { limit: 600, pageSize: 600, throwOnError: true },
        );
      }
      features.push(...chunk);
    }
    if (!features.length) {
      throw new Error("Washington DC DCRA returned 0 geocoded permits in window");
    }
    const permits = features
      .map(mapWashingtonDcFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("washington_dc", permits);
    await replaceProjects(projects, [], { cities: ["washington_dc"] });
    return projects;
  }
}

export const washingtonDcSource = new WashingtonDcSource();
